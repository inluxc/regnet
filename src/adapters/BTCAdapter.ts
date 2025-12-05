/**
 * Bitcoin Adapter - Manages Bitcoin regtest nodes
 */

import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import { ChainAdapter } from './ChainAdapter';
import { BTCConfig, ValidationResult, RPCRequest, RPCResponse, NetworkEndpoints } from '../types';

/**
 * BTCAdapter manages Bitcoin nodes running in regtest mode
 */
export class BTCAdapter extends ChainAdapter {
  /**
   * Generate bitcoin.conf configuration file
   */
  protected async generateConfigFiles(config: BTCConfig): Promise<void> {
    const btcConfig = config as BTCConfig;
    const configPath = path.join(config.dataDir, 'bitcoin.conf');

    const configContent = [
      '# Bitcoin regtest configuration',
      'regtest=1',
      `rpcport=${btcConfig.rpcPort}`,
      `port=${btcConfig.p2pPort}`,
      'rpcuser=regtest',
      'rpcpassword=regtest',
      'rpcallowip=127.0.0.1',
      'server=1',
      'txindex=1',
      'fallbackfee=0.00001',
      ''
    ].join('\n');

    fs.writeFileSync(configPath, configContent, { mode: 0o600 });
  }

  /**
   * Get Docker run command for bitcoind
   */
  protected getDockerRunCommand(config: BTCConfig): string {
    const btcConfig = config as BTCConfig;
    const containerName = btcConfig.docker.containerName || `regnet-btc-${Date.now()}`;
    const image = `${btcConfig.docker.image}:${btcConfig.docker.tag}`;
    
    const volumes = `-v ${path.resolve(config.dataDir)}:/data`;
    const ports = `-p ${btcConfig.rpcPort}:${btcConfig.rpcPort} -p ${btcConfig.p2pPort}:${btcConfig.p2pPort}`;
    
    return `docker run -d --name ${containerName} ${ports} ${volumes} ${image} ` +
           `-datadir=/data -regtest -rpcport=${btcConfig.rpcPort} -port=${btcConfig.p2pPort} ` +
           `-rpcbind=0.0.0.0 -rpcallowip=0.0.0.0/0`;
  }

  /**
   * Get network endpoints for Bitcoin node
   */
  protected getEndpoints(config: BTCConfig): NetworkEndpoints {
    return {
      rpc: `http://127.0.0.1:${config.rpcPort}`
    };
  }

  /**
   * Wait for Bitcoin node to be ready
   */
  protected async waitForReady(): Promise<void> {
    const maxAttempts = 30;
    const delayMs = 1000;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const response = await this.executeRPC({
          method: 'getblockchaininfo',
          id: 'ready-check'
        });

        if (response.result) {
          return;
        }
      } catch (error) {
        // Node not ready yet, continue waiting
      }

      await new Promise(resolve => setTimeout(resolve, delayMs));
    }

    throw new Error('Bitcoin node failed to become ready within timeout');
  }

  /**
   * Execute RPC request against Bitcoin node
   */
  protected async executeRPC(request: RPCRequest): Promise<RPCResponse> {
    const btcConfig = this.config as BTCConfig;
    
    return new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        jsonrpc: '1.0',
        id: request.id || 'btc-rpc',
        method: request.method,
        params: request.params || []
      });

      const options = {
        hostname: '127.0.0.1',
        port: btcConfig.rpcPort,
        path: '/',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'Authorization': 'Basic ' + Buffer.from('regtest:regtest').toString('base64')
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
   * Get current block height from Bitcoin node
   */
  protected async getBlockHeight(): Promise<number> {
    const response = await this.executeRPC({
      method: 'getblockcount',
      id: 'blockheight'
    });

    if (response.error) {
      throw new Error(`Failed to get block height: ${response.error.message}`);
    }

    return response.result as number;
  }

  /**
   * Clear blockchain state data while preserving configuration
   */
  protected async clearStateData(dataDir: string): Promise<void> {
    const regtestDir = path.join(dataDir, 'regtest');
    
    if (fs.existsSync(regtestDir)) {
      // Remove regtest directory contents but preserve bitcoin.conf
      const entries = fs.readdirSync(regtestDir);
      
      for (const entry of entries) {
        const entryPath = path.join(regtestDir, entry);
        const stat = fs.statSync(entryPath);
        
        if (stat.isDirectory()) {
          fs.rmSync(entryPath, { recursive: true, force: true });
        } else if (entry !== 'bitcoin.conf') {
          fs.unlinkSync(entryPath);
        }
      }
    }
  }

  /**
   * Validate Bitcoin-specific configuration
   */
  validateConfig(config: BTCConfig): ValidationResult {
    const baseValidation = super.validateConfig(config);
    const errors = [...baseValidation.errors];

    const btcConfig = config as BTCConfig;

    if (typeof btcConfig.blockTime !== 'number' || btcConfig.blockTime <= 0) {
      errors.push('blockTime must be a positive number');
    }

    if (typeof btcConfig.initialBalance !== 'number' || btcConfig.initialBalance < 0) {
      errors.push('initialBalance must be a non-negative number');
    }

    if (typeof btcConfig.p2pPort !== 'number' || btcConfig.p2pPort < 1 || btcConfig.p2pPort > 65535) {
      errors.push('p2pPort must be between 1 and 65535');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
