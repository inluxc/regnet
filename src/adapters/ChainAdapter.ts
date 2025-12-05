/**
 * ChainAdapter - Base abstract class for blockchain adapters
 * Provides common functionality for process management, logging, and health monitoring
 */

import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import {
  ChainConfig,
  NetworkInfo,
  NetworkState,
  NetworkStatus,
  ValidationResult,
  RPCRequest,
  RPCResponse,
  LogOptions
} from '../types';
import { LogManager, LogEntry } from '../logging/LogManager';
import {
  ValidationError,
  StartupError,
  RuntimeError,
  ResourceError,
  wrapError
} from '../errors';

const execAsync = promisify(exec);

/**
 * Abstract base class for blockchain chain adapters
 * Provides common functionality for process spawning, log capture, and health monitoring
 */
export abstract class ChainAdapter {
  protected containerId?: string;
  protected containerName?: string;
  protected config?: ChainConfig;
  protected logManager: LogManager;
  protected status: NetworkStatus = 'stopped';
  protected startTime?: Date;
  protected healthCheckInterval?: NodeJS.Timeout;
  protected logStreamProcess?: ReturnType<typeof spawn>;

  constructor(logManager?: LogManager) {
    this.logManager = logManager || new LogManager();
  }

  /**
   * Start the blockchain node with the given configuration
   * @param config - Chain-specific configuration
   * @param timeoutMs - Startup timeout in milliseconds (default: 30000)
   * @returns Network information including endpoints and container ID
   */
  async start(config: ChainConfig, timeoutMs: number = 30000): Promise<NetworkInfo> {
    // Validate configuration first
    const validation = this.validateConfig(config);
    if (!validation.valid) {
      throw ValidationError.invalidConfig(
        config.chainType,
        validation.errors,
        config
      );
    }

    // Check if already running
    if (this.containerId && this.status === 'running') {
      throw StartupError.alreadyRunning(config.chainType, this.containerId);
    }

    this.config = config;
    this.status = 'starting';

    try {
      // Ensure Docker is available
      await this.ensureDockerAvailable();

      // Ensure data directory exists
      await this.ensureDataDirectory(config.dataDir);

      // Generate chain-specific configuration files
      await this.generateConfigFiles(config);

      // Get Docker run command
      const dockerCommand = this.getDockerRunCommand(config);

      // Start the Docker container
      const { containerId, containerName } = await this.startDockerContainer(dockerCommand);
      this.containerId = containerId;
      this.containerName = containerName;

      // Set up log capture from container
      this.setupLogCapture();

      // Start health monitoring
      this.startHealthMonitoring();

      // Wait for node to be ready with timeout
      await this.waitForReadyWithTimeout(timeoutMs);

      this.status = 'running';
      this.startTime = new Date();

      return {
        chainType: config.chainType,
        endpoints: this.getEndpoints(config),
        containerId: this.containerId,
        containerName: this.containerName,
        dataDir: config.dataDir
      };
    } catch (error) {
      this.status = 'error';
      this.cleanup();
      
      // Wrap unknown errors
      if (error instanceof StartupError || error instanceof ValidationError || error instanceof ResourceError) {
        throw error;
      }
      throw wrapError(error, `Failed to start ${config.chainType} node`);
    }
  }

  /**
   * Stop the running blockchain node gracefully
   */
  async stop(): Promise<void> {
    if (!this.containerId || this.status === 'stopped') {
      return;
    }

    this.stopHealthMonitoring();

    try {
      // Stop the Docker container gracefully
      await execAsync(`docker stop ${this.containerId}`);
      
      // Remove the container
      await execAsync(`docker rm ${this.containerId}`);
    } catch (error) {
      // Force remove if graceful stop fails
      try {
        await execAsync(`docker rm -f ${this.containerId}`);
      } catch (e) {
        // Container might already be removed
      }
    } finally {
      this.cleanup();
      this.status = 'stopped';
    }
  }

  /**
   * Reset the blockchain to initial state
   */
  async reset(): Promise<void> {
    // Stop if running
    if (this.status === 'running') {
      await this.stop();
    }

    // Clear blockchain state data
    if (this.config) {
      await this.clearStateData(this.config.dataDir);
    }
  }

  /**
   * Get current status of the blockchain node
   */
  async getStatus(): Promise<NetworkState> {
    const state: NetworkState = {
      chainType: this.config?.chainType!,
      status: this.status,
      endpoints: this.config ? this.getEndpoints(this.config) : { rpc: '' },
      containerId: this.containerId,
      containerName: this.containerName,
      uptime: this.startTime ? Date.now() - this.startTime.getTime() : undefined
    };

    // Try to get block height if running
    if (this.status === 'running') {
      try {
        state.blockHeight = await this.getBlockHeight();
      } catch (error) {
        // Block height retrieval is optional
      }
    }

    return state;
  }

  /**
   * Retrieve logs from the blockchain node
   */
  async getLogs(options: LogOptions = {}): Promise<string[]> {
    return this.logManager.getLogs(options);
  }

  /**
   * Forward an RPC request to the running blockchain node
   */
  async forwardRPC(request: RPCRequest): Promise<RPCResponse> {
    if (this.status !== 'running') {
      const error = RuntimeError.nodeNotRunning(this.config?.chainType || 'unknown');
      return {
        error: {
          code: -1,
          message: error.message
        },
        id: request.id
      };
    }

    try {
      return await this.executeRPC(request);
    } catch (error) {
      const rpcError = RuntimeError.rpcFailed(
        this.config!.chainType,
        request.method,
        error as Error
      );
      
      return {
        error: {
          code: -32603,
          message: rpcError.message
        },
        id: request.id
      };
    }
  }

  /**
   * Validate a chain configuration
   * Base validation - subclasses should override to add chain-specific validation
   */
  validateConfig(config: ChainConfig): ValidationResult {
    const errors: string[] = [];

    if (!config.dataDir) {
      errors.push('dataDir is required');
    }

    if (!config.rpcPort || config.rpcPort < 1 || config.rpcPort > 65535) {
      errors.push('rpcPort must be between 1 and 65535');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  // Protected methods for subclasses to implement

  /**
   * Generate chain-specific configuration files
   * Must be implemented by subclasses
   */
  protected abstract generateConfigFiles(config: ChainConfig): Promise<void>;

  /**
   * Get the Docker run command for the blockchain node
   * Must be implemented by subclasses
   */
  protected abstract getDockerRunCommand(config: ChainConfig): string;

  /**
   * Get network endpoints for the running node
   * Must be implemented by subclasses
   */
  protected abstract getEndpoints(config: ChainConfig): { rpc: string; ws?: string; grpc?: string; api?: string };

  /**
   * Wait for the node to be ready to accept connections
   * Must be implemented by subclasses
   */
  protected abstract waitForReady(): Promise<void>;

  /**
   * Execute an RPC request against the blockchain node
   * Must be implemented by subclasses
   */
  protected abstract executeRPC(request: RPCRequest): Promise<RPCResponse>;

  /**
   * Get current block height from the node
   * Must be implemented by subclasses
   */
  protected abstract getBlockHeight(): Promise<number>;

  /**
   * Clear blockchain state data while preserving configuration
   * Must be implemented by subclasses
   */
  protected abstract clearStateData(dataDir: string): Promise<void>;

  // Private helper methods

  /**
   * Ensure Docker is available on the system
   */
  private async ensureDockerAvailable(): Promise<void> {
    try {
      await execAsync('docker --version');
    } catch (error) {
      throw ResourceError.binaryNotFound('docker', this.config!.chainType);
    }
  }

  /**
   * Wait for node to be ready with timeout
   */
  private async waitForReadyWithTimeout(timeoutMs: number): Promise<void> {
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(StartupError.startupTimeout(this.config!.chainType, timeoutMs));
      }, timeoutMs);
    });

    try {
      await Promise.race([
        this.waitForReady(),
        timeoutPromise
      ]);
    } catch (error) {
      if (error instanceof StartupError) {
        throw error;
      }
      throw wrapError(error, `Failed to wait for ${this.config!.chainType} node to be ready`);
    }
  }

  /**
   * Ensure data directory exists
   */
  private async ensureDataDirectory(dataDir: string): Promise<void> {
    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
    } catch (error: any) {
      if (error.code === 'EACCES') {
        throw ResourceError.permissionDenied(dataDir, 'create directory');
      }
      throw wrapError(error, `Failed to create data directory: ${dataDir}`);
    }
  }

  /**
   * Start a Docker container
   */
  private async startDockerContainer(dockerCommand: string): Promise<{ containerId: string; containerName: string }> {
    try {
      console.log('Docker command:', dockerCommand);
      const { stdout, stderr } = await execAsync(dockerCommand);
      const containerId = stdout.trim();
      
      if (!containerId) {
        throw new Error(`Docker command produced no output. Stderr: ${stderr}`);
      }
      
      // Get container name
      const { stdout: nameOutput } = await execAsync(`docker inspect --format='{{.Name}}' ${containerId}`);
      const containerName = nameOutput.trim().replace(/^\//, '');
      
      return { containerId, containerName };
    } catch (error: any) {
      if (error.message.includes('not found')) {
        throw ResourceError.binaryNotFound('docker', this.config!.chainType);
      }
      // Include stderr in error message for better debugging
      const errorMsg = error.stderr ? `${error.message}\nDocker stderr: ${error.stderr}` : error.message;
      throw new Error(errorMsg);
    }
  }

  /**
   * Set up log capture from Docker container
   */
  private setupLogCapture(): void {
    if (!this.containerId) return;

    // Stream logs from the container
    this.logStreamProcess = spawn('docker', ['logs', '-f', this.containerId], {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    // Capture stdout
    this.logStreamProcess.stdout?.on('data', (data: Buffer) => {
      const message = data.toString().trim();
      if (message) {
        this.addLog('info', message);
      }
    });

    // Capture stderr
    this.logStreamProcess.stderr?.on('data', (data: Buffer) => {
      const message = data.toString().trim();
      if (message) {
        this.addLog('error', message);
      }
    });
  }

  /**
   * Add a log entry
   */
  private addLog(level: 'info' | 'warn' | 'error' | 'debug', message: string): void {
    this.logManager.addLog(level, message, this.config?.chainType);
  }

  /**
   * Start health monitoring
   */
  private startHealthMonitoring(): void {
    this.healthCheckInterval = setInterval(async () => {
      if (this.containerId && this.status === 'running') {
        // Check if container is still running
        try {
          const { stdout } = await execAsync(`docker inspect --format='{{.State.Running}}' ${this.containerId}`);
          const isRunning = stdout.trim() === 'true';
          
          if (!isRunning) {
            this.status = 'error';
            const healthError = RuntimeError.healthCheckFailed(
              this.config!.chainType,
              'container stopped unexpectedly'
            );
            this.addLog('error', healthError.message);
            this.stopHealthMonitoring();
          }
        } catch (error) {
          this.status = 'error';
          const healthError = RuntimeError.healthCheckFailed(
            this.config!.chainType,
            'container not found'
          );
          this.addLog('error', healthError.message);
          this.stopHealthMonitoring();
        }
      }
    }, 5000); // Check every 5 seconds
  }

  /**
   * Stop health monitoring
   */
  private stopHealthMonitoring(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = undefined;
    }
  }

  /**
   * Clean up resources
   */
  private cleanup(): void {
    this.containerId = undefined;
    this.containerName = undefined;
    this.stopHealthMonitoring();
    
    // Stop log streaming
    if (this.logStreamProcess) {
      this.logStreamProcess.kill();
      this.logStreamProcess = undefined;
    }
  }
}
