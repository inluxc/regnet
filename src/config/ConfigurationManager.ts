/**
 * Configuration Management System
 * Handles loading, saving, and validating blockchain configurations
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import {
  ChainConfig,
  BTCConfig,
  ETHConfig,
  CosmosConfig,
  SolanaConfig,
  ChainType,
  ValidationResult,
  ProfileInfo
} from '../types';
import {
  ValidationError,
  ResourceError,
  wrapError
} from '../errors';

/**
 * Profile storage structure
 */
interface Profile {
  name: string;
  createdAt: string;
  configs: {
    btc?: BTCConfig;
    eth?: ETHConfig;
    cosmos?: CosmosConfig;
    solana?: SolanaConfig;
  };
}

/**
 * ConfigurationManager handles persistence and validation of blockchain configurations
 */
export class ConfigurationManager {
  private readonly baseDir: string;
  private readonly configDir: string;
  private readonly profileDir: string;

  constructor(baseDir?: string) {
    this.baseDir = baseDir || path.join(os.homedir(), '.crypto-regnet');
    this.configDir = path.join(this.baseDir, 'config');
    this.profileDir = path.join(this.configDir, 'profiles');
    
    this.ensureDirectories();
  }

  /**
   * Ensure required directories exist
   */
  private ensureDirectories(): void {
    const dirs = [this.baseDir, this.configDir, this.profileDir];
    for (const dir of dirs) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      }
    }
  }

  /**
   * Get the file path for a chain configuration
   */
  private getConfigPath(chainType: ChainType): string {
    return path.join(this.configDir, `${chainType}.json`);
  }

  /**
   * Get the file path for a profile
   */
  private getProfilePath(name: string): string {
    return path.join(this.profileDir, `${name}.json`);
  }

  /**
   * Load configuration for a specific chain
   */
  loadConfig(chainType: ChainType): ChainConfig | null {
    const configPath = this.getConfigPath(chainType);
    
    try {
      if (!fs.existsSync(configPath)) {
        return null;
      }

      const data = fs.readFileSync(configPath, 'utf-8');
      const config = JSON.parse(data);
      return config as ChainConfig;
    } catch (error: any) {
      // If file doesn't exist, return null (not an error)
      if (error.code === 'ENOENT') {
        return null;
      }
      if (error.code === 'EACCES') {
        throw ResourceError.permissionDenied(configPath, 'read configuration');
      }
      throw wrapError(error, `Failed to load config for ${chainType}`);
    }
  }

  /**
   * Save configuration for a specific chain
   */
  saveConfig(chainType: ChainType, config: ChainConfig): void {
    const validation = this.validateConfig(config);
    if (!validation.valid) {
      throw ValidationError.invalidConfig(chainType, validation.errors, config);
    }

    const configPath = this.getConfigPath(chainType);
    
    try {
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2), { mode: 0o600 });
    } catch (error: any) {
      if (error.code === 'EACCES') {
        throw ResourceError.permissionDenied(configPath, 'write configuration');
      }
      throw wrapError(error, `Failed to save config for ${chainType}`);
    }
  }

  /**
   * Validate a chain configuration
   */
  validateConfig(config: ChainConfig): ValidationResult {
    const errors: string[] = [];

    // Basic validation
    if (!config.chainType) {
      errors.push('chainType is required');
    }

    if (!config.dataDir || typeof config.dataDir !== 'string') {
      errors.push('dataDir must be a non-empty string');
    }

    if (typeof config.rpcPort !== 'number' || config.rpcPort < 1 || config.rpcPort > 65535) {
      errors.push('rpcPort must be a number between 1 and 65535');
    }

    if (typeof config.autoAssignPort !== 'boolean') {
      errors.push('autoAssignPort must be a boolean');
    }

    // Chain-specific validation
    switch (config.chainType) {
      case ChainType.BTC:
        this.validateBTCConfig(config as BTCConfig, errors);
        break;
      case ChainType.ETH:
        this.validateETHConfig(config as ETHConfig, errors);
        break;
      case ChainType.COSMOS:
        this.validateCosmosConfig(config as CosmosConfig, errors);
        break;
      case ChainType.SOLANA:
        this.validateSolanaConfig(config as SolanaConfig, errors);
        break;
      default:
        errors.push(`Unknown chain type: ${config.chainType}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate Bitcoin-specific configuration
   */
  private validateBTCConfig(config: BTCConfig, errors: string[]): void {
    if (typeof config.blockTime !== 'number' || config.blockTime <= 0) {
      errors.push('blockTime must be a positive number');
    }

    if (typeof config.initialBalance !== 'number' || config.initialBalance < 0) {
      errors.push('initialBalance must be a non-negative number');
    }

    if (typeof config.p2pPort !== 'number' || config.p2pPort < 1 || config.p2pPort > 65535) {
      errors.push('p2pPort must be a number between 1 and 65535');
    }
  }

  /**
   * Validate Ethereum-specific configuration
   */
  private validateETHConfig(config: ETHConfig, errors: string[]): void {
    if (typeof config.chainId !== 'number' || config.chainId < 1) {
      errors.push('chainId must be a positive number');
    }

    if (typeof config.gasLimit !== 'number' || config.gasLimit <= 0) {
      errors.push('gasLimit must be a positive number');
    }

    if (!Array.isArray(config.initialAccounts)) {
      errors.push('initialAccounts must be an array');
    } else {
      config.initialAccounts.forEach((account, index) => {
        if (!account.address || typeof account.address !== 'string') {
          errors.push(`initialAccounts[${index}].address must be a non-empty string`);
        }
        if (!account.balance || typeof account.balance !== 'string') {
          errors.push(`initialAccounts[${index}].balance must be a non-empty string`);
        }
      });
    }

    if (typeof config.wsPort !== 'number' || config.wsPort < 1 || config.wsPort > 65535) {
      errors.push('wsPort must be a number between 1 and 65535');
    }
  }

  /**
   * Validate Cosmos-specific configuration
   */
  private validateCosmosConfig(config: CosmosConfig, errors: string[]): void {
    if (!config.chainId || typeof config.chainId !== 'string') {
      errors.push('chainId must be a non-empty string');
    }

    if (!Array.isArray(config.validators)) {
      errors.push('validators must be an array');
    } else {
      config.validators.forEach((validator, index) => {
        if (!validator.name || typeof validator.name !== 'string') {
          errors.push(`validators[${index}].name must be a non-empty string`);
        }
        if (!validator.stake || typeof validator.stake !== 'string') {
          errors.push(`validators[${index}].stake must be a non-empty string`);
        }
        if (!validator.moniker || typeof validator.moniker !== 'string') {
          errors.push(`validators[${index}].moniker must be a non-empty string`);
        }
      });
    }

    if (!Array.isArray(config.genesisAccounts)) {
      errors.push('genesisAccounts must be an array');
    } else {
      config.genesisAccounts.forEach((account, index) => {
        if (!account.address || typeof account.address !== 'string') {
          errors.push(`genesisAccounts[${index}].address must be a non-empty string`);
        }
        if (!account.coins || typeof account.coins !== 'string') {
          errors.push(`genesisAccounts[${index}].coins must be a non-empty string`);
        }
      });
    }

    if (typeof config.grpcPort !== 'number' || config.grpcPort < 1 || config.grpcPort > 65535) {
      errors.push('grpcPort must be a number between 1 and 65535');
    }

    if (typeof config.apiPort !== 'number' || config.apiPort < 1 || config.apiPort > 65535) {
      errors.push('apiPort must be a number between 1 and 65535');
    }
  }

  /**
   * Validate Solana-specific configuration
   */
  private validateSolanaConfig(config: SolanaConfig, errors: string[]): void {
    if (typeof config.wsPort !== 'number' || config.wsPort < 1 || config.wsPort > 65535) {
      errors.push('wsPort must be a number between 1 and 65535');
    }

    if (!Array.isArray(config.initialAccounts)) {
      errors.push('initialAccounts must be an array');
    } else {
      config.initialAccounts.forEach((account, index) => {
        if (!account.pubkey || typeof account.pubkey !== 'string') {
          errors.push(`initialAccounts[${index}].pubkey must be a non-empty string`);
        }
        if (typeof account.lamports !== 'number' || account.lamports < 0) {
          errors.push(`initialAccounts[${index}].lamports must be a non-negative number`);
        }
      });
    }

    if (config.slotsPerEpoch !== undefined) {
      if (typeof config.slotsPerEpoch !== 'number' || config.slotsPerEpoch <= 0) {
        errors.push('slotsPerEpoch must be a positive number');
      }
    }
  }

  /**
   * Save a configuration profile
   */
  saveProfile(name: string, configs: Map<ChainType, ChainConfig>): void {
    if (!name || typeof name !== 'string') {
      throw new ValidationError(
        'Profile name must be a non-empty string',
        { name },
        ['Provide a valid profile name']
      );
    }

    // Ensure profile directory exists
    this.ensureDirectories();

    const profile: Profile = {
      name,
      createdAt: new Date().toISOString(),
      configs: {}
    };

    // Validate all configs before saving
    for (const [chainType, config] of configs.entries()) {
      const validation = this.validateConfig(config);
      if (!validation.valid) {
        throw ValidationError.invalidConfig(chainType, validation.errors, config);
      }

      switch (chainType) {
        case ChainType.BTC:
          profile.configs.btc = config as BTCConfig;
          break;
        case ChainType.ETH:
          profile.configs.eth = config as ETHConfig;
          break;
        case ChainType.COSMOS:
          profile.configs.cosmos = config as CosmosConfig;
          break;
        case ChainType.SOLANA:
          profile.configs.solana = config as SolanaConfig;
          break;
      }
    }

    const profilePath = this.getProfilePath(name);
    
    try {
      fs.writeFileSync(profilePath, JSON.stringify(profile, null, 2), { mode: 0o600 });
    } catch (error: any) {
      if (error.code === 'EACCES') {
        throw ResourceError.permissionDenied(profilePath, 'write profile');
      }
      throw wrapError(error, `Failed to save profile ${name}`);
    }
  }

  /**
   * Load a configuration profile
   */
  loadProfile(name: string): Map<ChainType, ChainConfig> {
    const profilePath = this.getProfilePath(name);
    
    if (!fs.existsSync(profilePath)) {
      throw new ValidationError(
        `Profile ${name} not found`,
        { name, profilePath },
        [
          'Check the profile name for typos',
          'Use the list command to see available profiles',
          'Create the profile first using the save command'
        ]
      );
    }

    try {
      const data = fs.readFileSync(profilePath, 'utf-8');
      const profile: Profile = JSON.parse(data);
      
      const configs = new Map<ChainType, ChainConfig>();
      
      if (profile.configs.btc) {
        configs.set(ChainType.BTC, profile.configs.btc);
      }
      if (profile.configs.eth) {
        configs.set(ChainType.ETH, profile.configs.eth);
      }
      if (profile.configs.cosmos) {
        configs.set(ChainType.COSMOS, profile.configs.cosmos);
      }
      if (profile.configs.solana) {
        configs.set(ChainType.SOLANA, profile.configs.solana);
      }
      
      return configs;
    } catch (error: any) {
      if (error instanceof ValidationError) {
        throw error;
      }
      if (error.code === 'EACCES') {
        throw ResourceError.permissionDenied(profilePath, 'read profile');
      }
      throw wrapError(error, `Failed to load profile ${name}`);
    }
  }

  /**
   * List all available profiles
   */
  listProfiles(): ProfileInfo[] {
    if (!fs.existsSync(this.profileDir)) {
      return [];
    }

    try {
      const files = fs.readdirSync(this.profileDir);
      const profiles: ProfileInfo[] = [];

      for (const file of files) {
        if (file.endsWith('.json')) {
          const profilePath = path.join(this.profileDir, file);
          const data = fs.readFileSync(profilePath, 'utf-8');
          const profile: Profile = JSON.parse(data);
          
          const chains: ChainType[] = [];
          if (profile.configs.btc) chains.push(ChainType.BTC);
          if (profile.configs.eth) chains.push(ChainType.ETH);
          if (profile.configs.cosmos) chains.push(ChainType.COSMOS);
          if (profile.configs.solana) chains.push(ChainType.SOLANA);

          profiles.push({
            name: profile.name,
            createdAt: new Date(profile.createdAt),
            chains
          });
        }
      }

      return profiles;
    } catch (error: any) {
      if (error.code === 'EACCES') {
        throw ResourceError.permissionDenied(this.profileDir, 'list profiles');
      }
      throw wrapError(error, 'Failed to list profiles');
    }
  }
}
