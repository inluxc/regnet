/**
 * Core type definitions for the Crypto Regnet Control System
 */

/**
 * Supported blockchain types
 */
export enum ChainType {
  BTC = 'btc',
  ETH = 'eth',
  COSMOS = 'cosmos',
  SOLANA = 'solana'
}

/**
 * Network operational states
 */
export type NetworkStatus = 'stopped' | 'starting' | 'running' | 'error';

/**
 * Network endpoint information
 */
export interface NetworkEndpoints {
  rpc: string;
  ws?: string;
  grpc?: string;
  api?: string;
}

/**
 * Current state of a regnet
 */
export interface NetworkState {
  chainType: ChainType;
  status: NetworkStatus;
  endpoints: NetworkEndpoints;
  blockHeight?: number;
  error?: string;
  containerId?: string;
  containerName?: string;
  uptime?: number;
}

/**
 * Docker configuration for running blockchain nodes
 */
export interface DockerConfig {
  image: string;
  tag: string;
  containerName?: string;
  network?: string;
  volumes?: Record<string, string>;
  environment?: Record<string, string>;
}

/**
 * Base configuration for all chains
 */
export interface ChainConfig {
  chainType: ChainType;
  dataDir: string;
  rpcPort: number;
  autoAssignPort: boolean;
  docker: DockerConfig;
}

/**
 * Bitcoin-specific configuration
 */
export interface BTCConfig extends ChainConfig {
  chainType: ChainType.BTC;
  blockTime: number;  // seconds
  initialBalance: number;  // BTC
  p2pPort: number;
}

/**
 * Ethereum account configuration
 */
export interface Account {
  address: string;
  balance: string;  // in wei
  privateKey?: string;
}

/**
 * Ethereum-specific configuration
 */
export interface ETHConfig extends ChainConfig {
  chainType: ChainType.ETH;
  chainId: number;
  gasLimit: number;
  initialAccounts: Account[];
  wsPort: number;
}

/**
 * Cosmos validator configuration
 */
export interface ValidatorConfig {
  name: string;
  stake: string;
  moniker: string;
}

/**
 * Cosmos genesis account configuration
 */
export interface GenesisAccount {
  address: string;
  coins: string;
}

/**
 * Cosmos-specific configuration
 */
export interface CosmosConfig extends ChainConfig {
  chainType: ChainType.COSMOS;
  chainId: string;
  validators: ValidatorConfig[];
  genesisAccounts: GenesisAccount[];
  grpcPort: number;
  apiPort: number;
}

/**
 * Solana account configuration
 */
export interface SolanaAccount {
  pubkey: string;
  lamports: number;  // 1 SOL = 1,000,000,000 lamports
}

/**
 * Solana-specific configuration
 */
export interface SolanaConfig extends ChainConfig {
  chainType: ChainType.SOLANA;
  wsPort: number;
  initialAccounts: SolanaAccount[];
  slotsPerEpoch?: number;
}

/**
 * Network information returned after successful start
 */
export interface NetworkInfo {
  chainType: ChainType;
  endpoints: NetworkEndpoints;
  containerId: string;
  containerName: string;
  dataDir: string;
}

/**
 * Configuration validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * RPC request structure
 */
export interface RPCRequest {
  method: string;
  params?: any[];
  id?: string | number;
}

/**
 * RPC response structure
 */
export interface RPCResponse {
  result?: any;
  error?: {
    code: number;
    message: string;
  };
  id?: string | number;
}

/**
 * Log filtering options
 */
export interface LogOptions {
  level?: 'info' | 'warn' | 'error' | 'debug';
  startTime?: Date;
  endTime?: Date;
  limit?: number;
}

/**
 * Profile information
 */
export interface ProfileInfo {
  name: string;
  createdAt: Date;
  chains: ChainType[];
}
