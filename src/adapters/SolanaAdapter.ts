/**
 * Solana Adapter - Manages Solana test validator nodes
 */

import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import { ChainAdapter } from './ChainAdapter';
import { SolanaConfig, ValidationResult, RPCRequest, RPCResponse, NetworkEndpoints } from '../types';

/**
 * SolanaAdapter manages Solana test validator nodes
 */
export class SolanaAdapter extends ChainAdapter {
  /**
   * Generate Solana configuration files
   */
  protected async generateConfigFiles(config: SolanaConfig): Promise<void> {
    const solanaConfig = config as SolanaConfig;
    
    // Create accounts configuration file
    const accountsPath = path.join(config.dataDir, 'accounts.json');
    const accounts = solanaConfig.initialAccounts.map(acc => ({
      pubkey: acc.pubkey,
      lamports: acc.lamports
    }));
    
    fs.writeFileSync(accountsPath, JSON.stringify(accounts, null, 2));
  }

  /**
   * Get Docker run command for Solana test validator
   */
  protected getDockerRunCommand(config: SolanaConfig): string {
    const solanaConfig = config as SolanaConfig;
    const containerName = solanaConfig.docker.containerName || `regnet-solana-${Date.now()}`;
    const image = `${solanaConfig.docker.image}:${solanaConfig.docker.tag}`;
    
    const volumes = `-v ${path.resolve(config.dataDir)}:/data`;
    const ports = `-p ${solanaConfig.rpcPort}:${solanaConfig.rpcPort} -p ${solanaConfig.wsPort}:${solanaConfig.wsPort}`;
    
    // Build account funding arguments
    let accountArgs = '';
    for (const account of solanaConfig.initialAccounts) {
      accountArgs += ` --account ${account.pubkey} /data/accounts.json`;
    }
    
    return `docker run -d --name ${containerName} ${ports} ${volumes} ${image} ` +
           `solana-test-validator --ledger /data/ledger ` +
           `--rpc-port ${solanaConfig.rpcPort} ` +
           `--rpc-bind-address 0.0.0.0 ` +
           `--dynamic-port-range 8000-8020 ` +
           `--gossip-port 8001 ` +
           `--faucet-port 9900 ` +
           `--slots-per-epoch ${solanaConfig.slotsPerEpoch || 32} ` +
           `--reset --quiet`;
  }

  /**
   * Get network endpoints for Solana node
   */
  protected getEndpoints(config: SolanaConfig): NetworkEndpoints {
    const solanaConfig = config as SolanaConfig;
    return {
      rpc: `http://127.0.0.1:${solanaConfig.rpcPort}`,
      ws: `ws://127.0.0.1:${solanaConfig.wsPort}`
    };
  }

  /**
   * Wait for Solana node to be ready
   */
  protected async waitForReady(): Promise<void> {
    const maxAttempts = 60;
    const delayMs = 1000;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const response = await this.executeRPC({
          method: 'getHealth',
          id: 'ready-check'
        });

        if (response.result === 'ok') {
          return;
        }
      } catch (error) {
        // Node not ready yet, continue waiting
      }

      await new Promise(resolve => setTimeout(resolve, delayMs));
    }

    throw new Error('Solana node failed to become ready within timeout');
  }

  /**
   * Execute RPC request against Solana node
   */
  protected async executeRPC(request: RPCRequest): Promise<RPCResponse> {
    const solanaConfig = this.config as SolanaConfig;
    
    return new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        jsonrpc: '2.0',
        id: request.id || 'solana-rpc',
        method: request.method,
        params: request.params || []
      });

      const options = {
        hostname: '127.0.0.1',
        port: solanaConfig.rpcPort,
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
   * Get current block height (slot) from Solana node
   */
  protected async getBlockHeight(): Promise<number> {
    const response = await this.executeRPC({
      method: 'getSlot',
      id: 'blockheight'
    });

    if (response.error) {
      throw new Error(`Failed to get slot: ${response.error.message}`);
    }

    return response.result as number;
  }

  /**
   * Clear blockchain state data while preserving configuration
   */
  protected async clearStateData(dataDir: string): Promise<void> {
    const ledgerDir = path.join(dataDir, 'ledger');
    
    if (fs.existsSync(ledgerDir)) {
      // Remove ledger directory completely
      fs.rmSync(ledgerDir, { recursive: true, force: true });
    }

    // Remove other state files but preserve accounts.json
    const entries = fs.readdirSync(dataDir);
    
    for (const entry of entries) {
      if (entry === 'accounts.json') {
        continue;
      }
      
      const entryPath = path.join(dataDir, entry);
      const stat = fs.statSync(entryPath);
      
      if (stat.isDirectory()) {
        fs.rmSync(entryPath, { recursive: true, force: true });
      } else if (stat.isFile() && !entry.endsWith('.json')) {
        fs.unlinkSync(entryPath);
      }
    }
  }

  /**
   * Validate Solana-specific configuration
   */
  validateConfig(config: SolanaConfig): ValidationResult {
    const baseValidation = super.validateConfig(config);
    const errors = [...baseValidation.errors];

    const solanaConfig = config as SolanaConfig;

    if (typeof solanaConfig.wsPort !== 'number' || solanaConfig.wsPort < 1 || solanaConfig.wsPort > 65535) {
      errors.push('wsPort must be between 1 and 65535');
    }

    if (!Array.isArray(solanaConfig.initialAccounts)) {
      errors.push('initialAccounts must be an array');
    } else {
      for (let i = 0; i < solanaConfig.initialAccounts.length; i++) {
        const account = solanaConfig.initialAccounts[i];
        if (!account.pubkey || typeof account.pubkey !== 'string') {
          errors.push(`initialAccounts[${i}].pubkey is required and must be a string`);
        }
        if (typeof account.lamports !== 'number' || account.lamports < 0) {
          errors.push(`initialAccounts[${i}].lamports must be a non-negative number`);
        }
      }
    }

    if (solanaConfig.slotsPerEpoch !== undefined) {
      if (typeof solanaConfig.slotsPerEpoch !== 'number' || solanaConfig.slotsPerEpoch <= 0) {
        errors.push('slotsPerEpoch must be a positive number');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
