/**
 * RegnetController - Manages multiple blockchain regnet adapters
 * Coordinates lifecycle operations across different chain types
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import { ChainAdapter } from '../adapters/ChainAdapter';
import { BTCAdapter } from '../adapters/BTCAdapter';
import { ETHAdapter } from '../adapters/ETHAdapter';
import { CosmosAdapter } from '../adapters/CosmosAdapter';
import { SolanaAdapter } from '../adapters/SolanaAdapter';
import { ConfigurationManager } from '../config/ConfigurationManager';
import { PortManager } from '../port/PortManager';
import {
  ChainType,
  ChainConfig,
  NetworkInfo,
  NetworkState,
  ProfileInfo
} from '../types';
import {
  ValidationError,
  ResourceError,
  wrapError
} from '../errors';

const execAsync = promisify(exec);

/**
 * RegnetController manages multiple chain adapters and coordinates operations
 */
export class RegnetController {
  private adapters: Map<ChainType, ChainAdapter>;
  private configManager: ConfigurationManager;
  private portManager: PortManager;

  constructor(configManager?: ConfigurationManager, portManager?: PortManager) {
    this.adapters = new Map();
    this.configManager = configManager || new ConfigurationManager();
    this.portManager = portManager || new PortManager();
  }

  /**
   * Get or create an adapter for a specific chain type
   */
  private getAdapter(chainType: ChainType): ChainAdapter {
    if (!this.adapters.has(chainType)) {
      let adapter: ChainAdapter;
      
      switch (chainType) {
        case ChainType.BTC:
          adapter = new BTCAdapter();
          break;
        case ChainType.ETH:
          adapter = new ETHAdapter();
          break;
        case ChainType.COSMOS:
          adapter = new CosmosAdapter();
          break;
        case ChainType.SOLANA:
          adapter = new SolanaAdapter();
          break;
        default:
          throw new Error(`Unsupported chain type: ${chainType}`);
      }
      
      this.adapters.set(chainType, adapter);
    }
    
    return this.adapters.get(chainType)!;
  }

  /**
   * Start a blockchain regnet with the given configuration
   * @param chainType Type of blockchain to start
   * @param config Optional configuration (uses saved config if not provided)
   * @param timeoutMs Optional startup timeout in milliseconds
   * @returns Network information including endpoints and process ID
   */
  async startChain(chainType: ChainType, config?: ChainConfig, timeoutMs?: number): Promise<NetworkInfo> {
    // Load config if not provided
    if (!config) {
      const loadedConfig = this.configManager.loadConfig(chainType);
      if (!loadedConfig) {
        throw ValidationError.missingConfig(chainType);
      }
      config = loadedConfig;
    }

    // Validate configuration
    const validation = this.configManager.validateConfig(config);
    if (!validation.valid) {
      throw ValidationError.invalidConfig(chainType, validation.errors, config);
    }

    // Check port availability
    const portsToCheck = this.getPortsFromConfig(config);
    for (const port of portsToCheck) {
      const isAvailable = await this.portManager.isPortAvailable(port);
      
      if (!isAvailable) {
        if (config.autoAssignPort) {
          // Find and assign available port
          const newPort = await this.portManager.findAvailablePort(port);
          config = this.reassignPort(config, port, newPort);
        } else {
          throw ResourceError.portInUse(port, chainType);
        }
      }
    }

    // Reserve ports
    for (const port of this.getPortsFromConfig(config)) {
      this.portManager.reservePort(chainType, port);
    }

    try {
      // Get adapter and start the chain
      const adapter = this.getAdapter(chainType);
      const networkInfo = await adapter.start(config, timeoutMs);

      // Save configuration
      this.configManager.saveConfig(chainType, config);

      return networkInfo;
    } catch (error) {
      // Release ports on failure (graceful degradation)
      this.portManager.releasePort(chainType);
      
      // Re-throw structured errors as-is
      if (error instanceof ValidationError || error instanceof ResourceError) {
        throw error;
      }
      throw wrapError(error, `Failed to start ${chainType} chain`);
    }
  }

  /**
   * Stop a running blockchain regnet
   * @param chainType Type of blockchain to stop
   */
  async stopChain(chainType: ChainType): Promise<void> {
    const adapter = this.adapters.get(chainType);
    
    if (adapter) {
      // Use the adapter if we have one
      await adapter.stop();
      this.portManager.releasePort(chainType);
    } else {
      // No adapter, but container might be running - stop it directly
      const config = this.configManager.loadConfig(chainType);
      if (config) {
        const containerStatus = await this.checkContainerStatus(config);
        if (containerStatus.isRunning && containerStatus.containerId) {
          try {
            await execAsync(`docker stop ${containerStatus.containerId}`);
            await execAsync(`docker rm ${containerStatus.containerId}`);
          } catch (error) {
            // Try force remove if graceful stop fails
            try {
              await execAsync(`docker rm -f ${containerStatus.containerId}`);
            } catch (e) {
              // Container might already be removed
            }
          }
        }
      }
    }
  }

  /**
   * Start all configured blockchain regnets in parallel
   * @returns Map of chain types to network info or errors
   */
  async startAll(): Promise<Map<ChainType, NetworkInfo | Error>> {
    const results = new Map<ChainType, NetworkInfo | Error>();
    const chainTypes = [ChainType.BTC, ChainType.ETH, ChainType.COSMOS, ChainType.SOLANA];

    // Start all chains in parallel
    const promises = chainTypes.map(async (chainType) => {
      try {
        const config = this.configManager.loadConfig(chainType);
        if (config) {
          const networkInfo = await this.startChain(chainType, config);
          results.set(chainType, networkInfo);
        }
      } catch (error) {
        results.set(chainType, error as Error);
      }
    });

    await Promise.all(promises);

    return results;
  }

  /**
   * Stop all running blockchain regnets
   */
  async stopAll(): Promise<void> {
    const stopPromises: Promise<void>[] = [];
    const chainTypes = [ChainType.BTC, ChainType.ETH, ChainType.COSMOS, ChainType.SOLANA];

    // Check all chain types for running containers
    for (const chainType of chainTypes) {
      const config = this.configManager.loadConfig(chainType);
      if (config) {
        const containerStatus = await this.checkContainerStatus(config);
        if (containerStatus.isRunning) {
          stopPromises.push(this.stopChain(chainType));
        }
      }
    }

    await Promise.all(stopPromises);
  }

  /**
   * Reset a blockchain regnet to initial state
   * @param chainType Type of blockchain to reset
   */
  async resetChain(chainType: ChainType): Promise<void> {
    const adapter = this.getAdapter(chainType);
    await adapter.reset();
  }

  /**
   * Get status of one or all blockchain regnets
   * @param chainType Optional chain type (returns all if not specified)
   * @returns Array of network states
   */
  async getStatus(chainType?: ChainType): Promise<NetworkState[]> {
    if (chainType) {
      // Get status for specific chain
      const config = this.configManager.loadConfig(chainType);
      if (!config) {
        return [{
          chainType,
          status: 'stopped',
          endpoints: { rpc: '' }
        }];
      }

      // Check if container is running
      const containerStatus = await this.checkContainerStatus(config);
      
      return [{
        chainType,
        status: containerStatus.isRunning ? 'running' : 'stopped',
        endpoints: this.getEndpointsFromConfig(config),
        containerId: containerStatus.containerId,
        containerName: containerStatus.containerName
      }];
    } else {
      // Get status for all chains
      const statuses: NetworkState[] = [];
      const chainTypes = [ChainType.BTC, ChainType.ETH, ChainType.COSMOS, ChainType.SOLANA];

      for (const type of chainTypes) {
        const config = this.configManager.loadConfig(type);
        if (config) {
          // Check if container is running
          const containerStatus = await this.checkContainerStatus(config);
          
          statuses.push({
            chainType: type,
            status: containerStatus.isRunning ? 'running' : 'stopped',
            endpoints: this.getEndpointsFromConfig(config),
            containerId: containerStatus.containerId,
            containerName: containerStatus.containerName
          });
        }
      }

      return statuses;
    }
  }

  /**
   * Check if a Docker container is running for a given config
   */
  private async checkContainerStatus(config: ChainConfig): Promise<{ isRunning: boolean; containerId?: string; containerName?: string }> {
    try {
      const containerName = config.docker.containerName || `regnet-${config.chainType}`;
      
      // Check if container exists and is running
      const { stdout } = await execAsync(`docker ps --filter "name=${containerName}" --format "{{.ID}}\t{{.Names}}\t{{.State}}"`);
      
      if (stdout.trim()) {
        const [containerId, name, state] = stdout.trim().split('\t');
        return {
          isRunning: state === 'running',
          containerId,
          containerName: name
        };
      }
      
      return { isRunning: false };
    } catch (error) {
      // If docker command fails, assume not running
      return { isRunning: false };
    }
  }

  /**
   * Save current configurations as a profile
   * @param name Profile name
   */
  async saveProfile(name: string): Promise<void> {
    const configs = new Map<ChainType, ChainConfig>();
    const chainTypes = [ChainType.BTC, ChainType.ETH, ChainType.COSMOS, ChainType.SOLANA];

    for (const chainType of chainTypes) {
      const config = this.configManager.loadConfig(chainType);
      if (config) {
        configs.set(chainType, config);
      }
    }

    if (configs.size === 0) {
      throw new ValidationError(
        'No configurations to save',
        { availableChains: chainTypes },
        [
          'Configure at least one chain before saving a profile',
          'Use the config command to set up chain configurations'
        ]
      );
    }

    this.configManager.saveProfile(name, configs);
  }

  /**
   * Load configurations from a profile
   * @param name Profile name
   */
  async loadProfile(name: string): Promise<void> {
    const configs = this.configManager.loadProfile(name);

    for (const [chainType, config] of configs.entries()) {
      this.configManager.saveConfig(chainType, config);
    }
  }

  /**
   * List all available profiles
   * @returns Array of profile information
   */
  async listProfiles(): Promise<ProfileInfo[]> {
    return this.configManager.listProfiles();
  }

  /**
   * Forward an RPC request to a specific chain
   * @param chainType Type of blockchain to forward request to
   * @param request RPC request to forward
   * @returns RPC response from the blockchain node
   */
  async forwardRPC(chainType: ChainType, request: any): Promise<any> {
    const adapter = this.adapters.get(chainType);
    
    if (!adapter) {
      return {
        error: {
          code: -1,
          message: `Chain ${chainType} has not been initialized`
        },
        id: request.id
      };
    }

    return adapter.forwardRPC(request);
  }

  /**
   * Extract all ports from a configuration
   */
  private getPortsFromConfig(config: ChainConfig): number[] {
    const ports: number[] = [config.rpcPort];

    switch (config.chainType) {
      case ChainType.BTC:
        const btcConfig = config as any;
        if (btcConfig.p2pPort) {
          ports.push(btcConfig.p2pPort);
        }
        break;
      case ChainType.ETH:
        const ethConfig = config as any;
        if (ethConfig.wsPort) {
          ports.push(ethConfig.wsPort);
        }
        break;
      case ChainType.COSMOS:
        const cosmosConfig = config as any;
        if (cosmosConfig.grpcPort) {
          ports.push(cosmosConfig.grpcPort);
        }
        if (cosmosConfig.apiPort) {
          ports.push(cosmosConfig.apiPort);
        }
        break;
      case ChainType.SOLANA:
        const solanaConfig = config as any;
        if (solanaConfig.wsPort) {
          ports.push(solanaConfig.wsPort);
        }
        break;
    }

    return ports;
  }

  /**
   * Reassign a port in a configuration
   */
  private reassignPort(config: ChainConfig, oldPort: number, newPort: number): ChainConfig {
    const newConfig = { ...config };

    if (config.rpcPort === oldPort) {
      newConfig.rpcPort = newPort;
    }

    switch (config.chainType) {
      case ChainType.BTC:
        const btcConfig = newConfig as any;
        if (btcConfig.p2pPort === oldPort) {
          btcConfig.p2pPort = newPort;
        }
        break;
      case ChainType.ETH:
        const ethConfig = newConfig as any;
        if (ethConfig.wsPort === oldPort) {
          ethConfig.wsPort = newPort;
        }
        break;
      case ChainType.COSMOS:
        const cosmosConfig = newConfig as any;
        if (cosmosConfig.grpcPort === oldPort) {
          cosmosConfig.grpcPort = newPort;
        }
        if (cosmosConfig.apiPort === oldPort) {
          cosmosConfig.apiPort = newPort;
        }
        break;
      case ChainType.SOLANA:
        const solanaConfig = newConfig as any;
        if (solanaConfig.wsPort === oldPort) {
          solanaConfig.wsPort = newPort;
        }
        break;
    }

    return newConfig;
  }

  /**
   * Get endpoints from a configuration
   */
  private getEndpointsFromConfig(config: ChainConfig): { rpc: string; ws?: string; grpc?: string; api?: string } {
    const endpoints: any = {
      rpc: `http://127.0.0.1:${config.rpcPort}`
    };

    switch (config.chainType) {
      case ChainType.ETH:
        const ethConfig = config as any;
        if (ethConfig.wsPort) {
          endpoints.ws = `ws://127.0.0.1:${ethConfig.wsPort}`;
        }
        break;
      case ChainType.COSMOS:
        const cosmosConfig = config as any;
        if (cosmosConfig.grpcPort) {
          endpoints.grpc = `http://127.0.0.1:${cosmosConfig.grpcPort}`;
        }
        if (cosmosConfig.apiPort) {
          endpoints.api = `http://127.0.0.1:${cosmosConfig.apiPort}`;
        }
        break;
      case ChainType.SOLANA:
        const solanaConfig = config as any;
        if (solanaConfig.wsPort) {
          endpoints.ws = `ws://127.0.0.1:${solanaConfig.wsPort}`;
        }
        break;
    }

    return endpoints;
  }
}
