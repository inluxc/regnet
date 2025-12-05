/**
 * Ethereum Adapter - Manages Ethereum development nodes
 */

import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import { ChainAdapter } from './ChainAdapter';
import { ETHConfig, ValidationResult, RPCRequest, RPCResponse, NetworkEndpoints } from '../types';

/**
 * ETHAdapter manages Ethereum nodes running in development mode
 */
export class ETHAdapter extends ChainAdapter {
  /**
   * Generate genesis.json configuration file
   */
  protected async generateConfigFiles(config: ETHConfig): Promise<void> {
    const ethConfig = config as ETHConfig;
    const genesisPath = path.join(config.dataDir, 'genesis.json');

    // Build alloc object from initial accounts
    const alloc: Record<string, { balance: string }> = {};
    for (const account of ethConfig.initialAccounts) {
      // Remove 0x prefix if present
      const address = account.address.startsWith('0x') 
        ? account.address.slice(2) 
        : account.address;
      alloc[address] = { balance: account.balance };
    }

    const genesis = {
      config: {
        chainId: ethConfig.chainId,
        homesteadBlock: 0,
        eip150Block: 0,
        eip155Block: 0,
        eip158Block: 0,
        byzantiumBlock: 0,
        constantinopleBlock: 0,
        petersburgBlock: 0,
        istanbulBlock: 0,
        berlinBlock: 0,
        londonBlock: 0
      },
      difficulty: '0x1',
      gasLimit: `0x${ethConfig.gasLimit.toString(16)}`,
      alloc
    };

    fs.writeFileSync(genesisPath, JSON.stringify(genesis, null, 2));
  }

  /**
   * Get Docker run command for geth
   */
  protected getDockerRunCommand(config: ETHConfig): string {
    const ethConfig = config as ETHConfig;
    const containerName = ethConfig.docker.containerName || `regnet-eth-${Date.now()}`;
    const image = `${ethConfig.docker.image}:${ethConfig.docker.tag}`;
    
    const volumes = `-v ${path.resolve(config.dataDir)}:/data`;
    const ports = `-p ${ethConfig.rpcPort}:${ethConfig.rpcPort} -p ${ethConfig.wsPort}:${ethConfig.wsPort}`;
    
    return `docker run -d --name ${containerName} ${ports} ${volumes} ${image} ` +
           `--datadir=/data --dev --http --http.port=${ethConfig.rpcPort} ` +
           `--http.addr=0.0.0.0 --http.api=eth,net,web3,personal,admin,debug ` +
           `--ws --ws.port=${ethConfig.wsPort} --ws.addr=0.0.0.0 ` +
           `--ws.api=eth,net,web3,personal,admin,debug --dev.period=0 ` +
           `--nodiscover --maxpeers=0 --http.corsdomain="*" --ws.origins="*"`;
  }

  /**
   * Get network endpoints for Ethereum node
   */
  protected getEndpoints(config: ETHConfig): NetworkEndpoints {
    const ethConfig = config as ETHConfig;
    return {
      rpc: `http://127.0.0.1:${ethConfig.rpcPort}`,
      ws: `ws://127.0.0.1:${ethConfig.wsPort}`
    };
  }

  /**
   * Wait for Ethereum node to be ready
   */
  protected async waitForReady(): Promise<void> {
    const maxAttempts = 30;
    const delayMs = 1000;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const response = await this.executeRPC({
          method: 'eth_blockNumber',
          id: 'ready-check'
        });

        if (response.result !== undefined) {
          return;
        }
      } catch (error) {
        // Node not ready yet, continue waiting
      }

      await new Promise(resolve => setTimeout(resolve, delayMs));
    }

    throw new Error('Ethereum node failed to become ready within timeout');
  }

  /**
   * Execute RPC request against Ethereum node
   */
  protected async executeRPC(request: RPCRequest): Promise<RPCResponse> {
    const ethConfig = this.config as ETHConfig;
    
    return new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        jsonrpc: '2.0',
        id: request.id || 'eth-rpc',
        method: request.method,
        params: request.params || []
      });

      const options = {
        hostname: '127.0.0.1',
        port: ethConfig.rpcPort,
        path: '/',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData)
        }
      };

      const req = http.request(options, (res) => {
        let data = '';

        res.on('data', (chunk) => {
          data += chunk;
        });

        res.on('end', () => {
          try {
            const response = JSON.parse(data);
            resolve({
              result: response.result,
              error: response.error,
              id: response.id
            });
          } catch (error) {
            reject(new Error(`Failed to parse RPC response: ${error}`));
          }
        });
      });

      req.on('error', (error) => {
        reject(new Error(`RPC request failed: ${error.message}`));
      });

      req.write(postData);
      req.end();
    });
  }

  /**
   * Get current block height from Ethereum node
   */
  protected async getBlockHeight(): Promise<number> {
    const response = await this.executeRPC({
      method: 'eth_blockNumber',
      id: 'blockheight'
    });

    if (response.error) {
      throw new Error(`Failed to get block height: ${response.error.message}`);
    }

    // Convert hex string to number
    return parseInt(response.result as string, 16);
  }

  /**
   * Clear blockchain state data while preserving configuration
   */
  protected async clearStateData(dataDir: string): Promise<void> {
    const gethDir = path.join(dataDir, 'geth');
    
    if (fs.existsSync(gethDir)) {
      // Remove geth directory completely
      fs.rmSync(gethDir, { recursive: true, force: true });
    }

    // Remove other state files but preserve genesis.json
    const entries = fs.readdirSync(dataDir);
    
    for (const entry of entries) {
      if (entry === 'genesis.json') {
        continue;
      }
      
      const entryPath = path.join(dataDir, entry);
      const stat = fs.statSync(entryPath);
      
      if (stat.isDirectory() && entry !== 'keystore') {
        fs.rmSync(entryPath, { recursive: true, force: true });
      } else if (stat.isFile() && !entry.endsWith('.json')) {
        fs.unlinkSync(entryPath);
      }
    }
  }

  /**
   * Validate Ethereum-specific configuration
   */
  validateConfig(config: ETHConfig): ValidationResult {
    const baseValidation = super.validateConfig(config);
    const errors = [...baseValidation.errors];

    const ethConfig = config as ETHConfig;

    if (typeof ethConfig.chainId !== 'number' || ethConfig.chainId <= 0) {
      errors.push('chainId must be a positive number');
    }

    if (typeof ethConfig.gasLimit !== 'number' || ethConfig.gasLimit <= 0) {
      errors.push('gasLimit must be a positive number');
    }

    if (!Array.isArray(ethConfig.initialAccounts)) {
      errors.push('initialAccounts must be an array');
    } else if (ethConfig.initialAccounts.length === 0) {
      errors.push('initialAccounts must contain at least one account');
    } else {
      for (let i = 0; i < ethConfig.initialAccounts.length; i++) {
        const account = ethConfig.initialAccounts[i];
        if (!account.address || typeof account.address !== 'string') {
          errors.push(`initialAccounts[${i}].address is required and must be a string`);
        }
        if (!account.balance || typeof account.balance !== 'string') {
          errors.push(`initialAccounts[${i}].balance is required and must be a string`);
        }
      }
    }

    if (typeof ethConfig.wsPort !== 'number' || ethConfig.wsPort < 1 || ethConfig.wsPort > 65535) {
      errors.push('wsPort must be between 1 and 65535');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
