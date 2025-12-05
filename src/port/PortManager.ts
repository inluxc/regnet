import * as net from 'net';
import { ChainType } from '../types';
import { ResourceError, ValidationError } from '../errors';

/**
 * Manages port allocations for blockchain regnets to prevent conflicts
 */
export class PortManager {
  private allocations: Map<ChainType, Set<number>>;

  constructor() {
    this.allocations = new Map();
  }

  /**
   * Check if a port is available on the system
   * @param port Port number to check
   * @returns Promise that resolves to true if port is available
   */
  async isPortAvailable(port: number): Promise<boolean> {
    // Validate port number
    if (port < 1 || port > 65535) {
      throw ValidationError.invalidPort(port);
    }

    return new Promise((resolve) => {
      const server = net.createServer();
      
      server.once('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') {
          resolve(false);
        } else {
          resolve(false);
        }
      });

      server.once('listening', () => {
        server.close();
        resolve(true);
      });

      server.listen(port, '127.0.0.1');
    });
  }

  /**
   * Find an available port starting from a given port number
   * @param startPort Port to start searching from
   * @param maxAttempts Maximum number of ports to try (default: 100)
   * @returns Promise that resolves to an available port number
   * @throws ResourceError if no available port found within maxAttempts
   */
  async findAvailablePort(startPort: number, maxAttempts: number = 100): Promise<number> {
    // Validate port range
    if (startPort < 1 || startPort > 65535) {
      throw ValidationError.invalidPort(startPort);
    }

    const endPort = Math.min(startPort + maxAttempts - 1, 65535);
    
    for (let i = 0; i < maxAttempts && (startPort + i) <= 65535; i++) {
      const port = startPort + i;
      if (await this.isPortAvailable(port)) {
        return port;
      }
    }
    
    throw ResourceError.noAvailablePorts(startPort, endPort);
  }

  /**
   * Reserve a port for a specific chain
   * @param chainType Chain type reserving the port
   * @param port Port number to reserve
   */
  reservePort(chainType: ChainType, port: number): void {
    if (!this.allocations.has(chainType)) {
      this.allocations.set(chainType, new Set());
    }
    this.allocations.get(chainType)!.add(port);
  }

  /**
   * Release all ports for a specific chain
   * @param chainType Chain type to release ports for
   */
  releasePort(chainType: ChainType): void {
    this.allocations.delete(chainType);
  }

  /**
   * Get all ports currently allocated to a chain
   * @param chainType Chain type to query
   * @returns Set of allocated port numbers
   */
  getAllocatedPorts(chainType: ChainType): Set<number> {
    return this.allocations.get(chainType) || new Set();
  }

  /**
   * Check if a port is already allocated to any chain
   * @param port Port number to check
   * @returns True if port is allocated
   */
  isPortAllocated(port: number): boolean {
    for (const ports of this.allocations.values()) {
      if (ports.has(port)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Clear all port allocations
   */
  clearAll(): void {
    this.allocations.clear();
  }
}
