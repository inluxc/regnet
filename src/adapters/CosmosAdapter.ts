/**
 * Cosmos Adapter - Manages Cosmos SDK chain nodes
 */

import * as fs from 'fs';
import * as path from 'path';
import * as http from 'http';
import { exec } from 'child_process';
import { promisify } from 'util';
import { ChainAdapter } from './ChainAdapter';
import { CosmosConfig, ValidationResult, RPCRequest, RPCResponse, NetworkEndpoints } from '../types';

const execAsync = promisify(exec);

/**
 * CosmosAdapter manages Cosmos SDK nodes running in test mode
 */
export class CosmosAdapter extends ChainAdapter {
  /**
   * Initialize Cosmos chain if not already initialized
   */
  private async initializeChainIfNeeded(config: CosmosConfig): Promise<void> {
    // Expand tilde in dataDir
    const dataDir = config.dataDir.replace(/^~/, require('os').homedir());
    const resolvedDataDir = path.resolve(dataDir);
    const genesisPath = path.join(resolvedDataDir, 'config', 'genesis.json');
    
    // Check if already initialized (check for config directory instead of genesis file to avoid permission issues)
    const configDir = path.join(resolvedDataDir, 'config');
    if (fs.existsSync(configDir)) {
      console.log('✓ Cosmos chain already initialized');
      return; // Already initialized
    }

    const image = `${config.docker.image}:${config.docker.tag}`;
    
    // Ensure data directory exists
    if (!fs.existsSync(resolvedDataDir)) {
      fs.mkdirSync(resolvedDataDir, { recursive: true });
    }

    console.log('Initializing Cosmos chain...');
    
    try {
      // Step 1: Initialize the chain
      console.log('  Step 1/6: Initializing chain...');
      await execAsync(
        `docker run --rm --user root -v ${resolvedDataDir}:/root/.gaia ${image} ` +
        `gaiad init ${config.validators[0]?.moniker || 'regnet-node'} --chain-id ${config.chainId}`
      );

      // Step 2: Add a key for the validator (using test keyring backend)
      console.log('  Step 2/6: Creating validator key...');
      await execAsync(
        `docker run --rm --user root -v ${resolvedDataDir}:/root/.gaia ${image} ` +
        `gaiad keys add validator --keyring-backend test --output json`
      );

      // Step 3: Get the validator address
      console.log('  Step 3/6: Getting validator address...');
      const { stdout: addrOutput } = await execAsync(
        `docker run --rm --user root -v ${resolvedDataDir}:/root/.gaia ${image} ` +
        `gaiad keys show validator -a --keyring-backend test`
      );
      const validatorAddress = addrOutput.trim();

      // Step 4: Add genesis account
      console.log('  Step 4/6: Adding genesis account...');
      const coins = config.genesisAccounts[0]?.coins || '100000000000stake';
      await execAsync(
        `docker run --rm --user root -v ${resolvedDataDir}:/root/.gaia ${image} ` +
        `gaiad add-genesis-account ${validatorAddress} ${coins} --keyring-backend test`
      );

      // Step 5: Create genesis transaction
      console.log('  Step 5/6: Creating genesis transaction...');
      const stake = config.validators[0]?.stake || '1000000000stake';
      await execAsync(
        `docker run --rm --user root -v ${resolvedDataDir}:/root/.gaia ${image} ` +
        `gaiad gentx validator ${stake} --chain-id ${config.chainId} --keyring-backend test`
      );

      // Step 6: Collect genesis transactions
      console.log('  Step 6/6: Collecting genesis transactions...');
      await execAsync(
        `docker run --rm --user root -v ${resolvedDataDir}:/root/.gaia ${image} ` +
        `gaiad collect-gentxs`
      );

      console.log('✓ Cosmos chain initialized successfully');
    } catch (error: any) {
      throw new Error(`Failed to initialize Cosmos chain: ${error.message}\nStderr: ${error.stderr || 'N/A'}`);
    }
  }
  /**
   * Generate genesis.json and config.toml configuration files
   */
  protected async generateConfigFiles(config: CosmosConfig): Promise<void> {
    const cosmosConfig = config as CosmosConfig;
    
    // Initialize the chain if needed (this creates the genesis and config files)
    await this.initializeChainIfNeeded(cosmosConfig);
    
    // The initialization already creates genesis.json and config.toml
    // We just need to ensure the config directory exists
    const configDir = path.join(config.dataDir, 'config');
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
  }

  /**
   * Generate genesis.json file
   */
  private async generateGenesisFile(config: CosmosConfig, configDir: string): Promise<void> {
    const genesisPath = path.join(configDir, 'genesis.json');

    // Build accounts array
    const accounts = config.genesisAccounts.map(account => ({
      address: account.address,
      coins: [{ denom: 'stake', amount: account.coins }]
    }));

    // Build validators array
    const validators = config.validators.map(validator => ({
      name: validator.name,
      power: validator.stake,
      pub_key: {
        type: 'tendermint/PubKeyEd25519',
        value: Buffer.from('mock-pubkey').toString('base64')
      }
    }));

    const genesis = {
      genesis_time: new Date().toISOString(),
      chain_id: config.chainId,
      initial_height: '1',
      consensus_params: {
        block: {
          max_bytes: '22020096',
          max_gas: '-1',
          time_iota_ms: '1000'
        },
        evidence: {
          max_age_num_blocks: '100000',
          max_age_duration: '172800000000000',
          max_bytes: '1048576'
        },
        validator: {
          pub_key_types: ['ed25519']
        },
        version: {}
      },
      app_hash: '',
      app_state: {
        auth: {
          accounts
        },
        bank: {
          balances: accounts.map(acc => ({
            address: acc.address,
            coins: acc.coins
          }))
        },
        staking: {
          validators
        }
      }
    };

    fs.writeFileSync(genesisPath, JSON.stringify(genesis, null, 2));
  }

  /**
   * Generate config.toml file
   */
  private async generateConfigToml(config: CosmosConfig, configDir: string): Promise<void> {
    const configPath = path.join(configDir, 'config.toml');

    const configContent = [
      '# Cosmos SDK configuration',
      '',
      '[rpc]',
      `laddr = "tcp://127.0.0.1:${config.rpcPort}"`,
      'cors_allowed_origins = []',
      'cors_allowed_methods = ["HEAD", "GET", "POST"]',
      'cors_allowed_headers = ["Origin", "Accept", "Content-Type", "X-Requested-With", "X-Server-Time"]',
      '',
      '[p2p]',
      'laddr = "tcp://127.0.0.1:26656"',
      'persistent_peers = ""',
      'addr_book_strict = false',
      '',
      '[mempool]',
      'recheck = true',
      'broadcast = true',
      'size = 5000',
      '',
      '[consensus]',
      'timeout_propose = "3s"',
      'timeout_propose_delta = "500ms"',
      'timeout_prevote = "1s"',
      'timeout_prevote_delta = "500ms"',
      'timeout_precommit = "1s"',
      'timeout_precommit_delta = "500ms"',
      'timeout_commit = "1s"',
      ''
    ].join('\n');

    fs.writeFileSync(configPath, configContent);
  }

  /**
   * Get Docker run command for Cosmos SDK chain
   */
  protected getDockerRunCommand(config: CosmosConfig): string {
    const cosmosConfig = config as CosmosConfig;
    const containerName = cosmosConfig.docker.containerName || `regnet-cosmos-${Date.now()}`;
    const image = `${cosmosConfig.docker.image}:${cosmosConfig.docker.tag}`;
    
    // Expand tilde in dataDir
    const dataDir = config.dataDir.replace(/^~/, require('os').homedir());
    const volumes = `-v ${path.resolve(dataDir)}:/root/.gaia`;
    const ports = `-p ${cosmosConfig.rpcPort}:${cosmosConfig.rpcPort} ` +
                  `-p ${cosmosConfig.grpcPort}:${cosmosConfig.grpcPort} ` +
                  `-p ${cosmosConfig.apiPort}:${cosmosConfig.apiPort}`;
    
    return `docker run -d --user root --name ${containerName} ${ports} ${volumes} ${image} ` +
           `gaiad start --rpc.laddr=tcp://0.0.0.0:${cosmosConfig.rpcPort} ` +
           `--grpc.address=0.0.0.0:${cosmosConfig.grpcPort} ` +
           `--minimum-gas-prices=0stake`;
  }

  /**
   * Get network endpoints for Cosmos node
   */
  protected getEndpoints(config: CosmosConfig): NetworkEndpoints {
    const cosmosConfig = config as CosmosConfig;
    return {
      rpc: `http://127.0.0.1:${cosmosConfig.rpcPort}`,
      grpc: `127.0.0.1:${cosmosConfig.grpcPort}`,
      api: `http://127.0.0.1:${cosmosConfig.apiPort}`
    };
  }

  /**
   * Wait for Cosmos node to be ready
   */
  protected async waitForReady(): Promise<void> {
    const maxAttempts = 30;
    const delayMs = 1000;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const response = await this.executeRPC({
          method: 'status',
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

    throw new Error('Cosmos node failed to become ready within timeout');
  }

  /**
   * Execute RPC request against Cosmos node (Tendermint RPC)
   */
  protected async executeRPC(request: RPCRequest): Promise<RPCResponse> {
    const cosmosConfig = this.config as CosmosConfig;
    
    return new Promise((resolve, reject) => {
      // Tendermint RPC uses GET requests with query parameters for most methods
      const params = request.params ? `?${new URLSearchParams(request.params as any).toString()}` : '';
      const path = `/${request.method}${params}`;

      const options = {
        hostname: '127.0.0.1',
        port: cosmosConfig.rpcPort,
        path,
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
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
            
            // Tendermint RPC returns results in a different format
            if (response.error) {
              resolve({
                error: {
                  code: response.error.code || -1,
                  message: response.error.message || 'Unknown error'
                },
                id: request.id
              });
            } else {
              resolve({
                result: response.result,
                id: request.id
              });
            }
          } catch (error) {
            reject(new Error(`Failed to parse RPC response: ${error}`));
          }
        });
      });

      req.on('error', (error) => {
        reject(new Error(`RPC request failed: ${error.message}`));
      });

      req.end();
    });
  }

  /**
   * Get current block height from Cosmos node
   */
  protected async getBlockHeight(): Promise<number> {
    const response = await this.executeRPC({
      method: 'status',
      id: 'blockheight'
    });

    if (response.error) {
      throw new Error(`Failed to get block height: ${response.error.message}`);
    }

    // Tendermint status returns sync_info.latest_block_height
    const result = response.result as any;
    return parseInt(result.sync_info?.latest_block_height || '0', 10);
  }

  /**
   * Clear blockchain state data while preserving configuration
   */
  protected async clearStateData(dataDir: string): Promise<void> {
    const dataSubDir = path.join(dataDir, 'data');
    
    if (fs.existsSync(dataSubDir)) {
      // Remove data directory completely
      fs.rmSync(dataSubDir, { recursive: true, force: true });
    }

    // Remove other state files but preserve config directory
    const entries = fs.readdirSync(dataDir);
    
    for (const entry of entries) {
      if (entry === 'config') {
        continue;
      }
      
      const entryPath = path.join(dataDir, entry);
      const stat = fs.statSync(entryPath);
      
      if (stat.isDirectory()) {
        fs.rmSync(entryPath, { recursive: true, force: true });
      } else if (stat.isFile() && !entry.endsWith('.json') && !entry.endsWith('.toml')) {
        fs.unlinkSync(entryPath);
      }
    }
  }

  /**
   * Validate Cosmos-specific configuration
   */
  validateConfig(config: CosmosConfig): ValidationResult {
    const baseValidation = super.validateConfig(config);
    const errors = [...baseValidation.errors];

    const cosmosConfig = config as CosmosConfig;

    if (!cosmosConfig.chainId || typeof cosmosConfig.chainId !== 'string') {
      errors.push('chainId is required and must be a string');
    }

    if (!Array.isArray(cosmosConfig.validators)) {
      errors.push('validators must be an array');
    } else if (cosmosConfig.validators.length === 0) {
      errors.push('validators must contain at least one validator');
    } else {
      for (let i = 0; i < cosmosConfig.validators.length; i++) {
        const validator = cosmosConfig.validators[i];
        if (!validator.name || typeof validator.name !== 'string') {
          errors.push(`validators[${i}].name is required and must be a string`);
        }
        if (!validator.stake || typeof validator.stake !== 'string') {
          errors.push(`validators[${i}].stake is required and must be a string`);
        }
        if (!validator.moniker || typeof validator.moniker !== 'string') {
          errors.push(`validators[${i}].moniker is required and must be a string`);
        }
      }
    }

    if (!Array.isArray(cosmosConfig.genesisAccounts)) {
      errors.push('genesisAccounts must be an array');
    } else if (cosmosConfig.genesisAccounts.length === 0) {
      errors.push('genesisAccounts must contain at least one account');
    } else {
      for (let i = 0; i < cosmosConfig.genesisAccounts.length; i++) {
        const account = cosmosConfig.genesisAccounts[i];
        if (!account.address || typeof account.address !== 'string') {
          errors.push(`genesisAccounts[${i}].address is required and must be a string`);
        }
        if (!account.coins || typeof account.coins !== 'string') {
          errors.push(`genesisAccounts[${i}].coins is required and must be a string`);
        }
      }
    }

    if (typeof cosmosConfig.grpcPort !== 'number' || cosmosConfig.grpcPort < 1 || cosmosConfig.grpcPort > 65535) {
      errors.push('grpcPort must be between 1 and 65535');
    }

    if (typeof cosmosConfig.apiPort !== 'number' || cosmosConfig.apiPort < 1 || cosmosConfig.apiPort > 65535) {
      errors.push('apiPort must be between 1 and 65535');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
