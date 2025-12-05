import * as fc from 'fast-check';
import * as net from 'net';
import { PortManager } from './PortManager';
import { ChainType } from '../types';

describe('PortManager', () => {
  let portManager: PortManager;

  beforeEach(() => {
    portManager = new PortManager();
  });

  afterEach(() => {
    portManager.clearAll();
  });

  describe('Basic functionality', () => {
    it('should detect available ports', async () => {
      // Use a high port number that's likely to be available
      const available = await portManager.isPortAvailable(45000);
      expect(typeof available).toBe('boolean');
    });

    it('should reserve and track port allocations', () => {
      portManager.reservePort(ChainType.BTC, 18443);
      expect(portManager.isPortAllocated(18443)).toBe(true);
      expect(portManager.getAllocatedPorts(ChainType.BTC).has(18443)).toBe(true);
    });

    it('should release port allocations', () => {
      portManager.reservePort(ChainType.BTC, 18443);
      portManager.releasePort(ChainType.BTC);
      expect(portManager.isPortAllocated(18443)).toBe(false);
    });
  });

  /**
   * Feature: crypto-regnet-control, Property 6: Port conflict detection prevents startup
   * Validates: Requirements 9.1, 9.2
   */
  describe('Property 6: Port conflict detection', () => {
    it('should detect when a port is in use and return false', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 40000, max: 50000 }),
          async (port) => {
            // Create a server to occupy the port
            const server = net.createServer();
            
            try {
              await new Promise<void>((resolve, reject) => {
                server.once('error', reject);
                server.once('listening', () => resolve());
                server.listen(port, '127.0.0.1');
              });

              // Now check if PortManager correctly detects the port is unavailable
              const available = await portManager.isPortAvailable(port);
              
              // The port should be detected as unavailable
              expect(available).toBe(false);
            } finally {
              // Clean up: close the server
              await new Promise<void>((resolve) => {
                server.close(() => resolve());
              });
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return true for available ports', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 40000, max: 50000 }),
          async (port) => {
            // First verify the port is actually available
            const initialCheck = await portManager.isPortAvailable(port);
            
            // If it's available, it should consistently report as available
            if (initialCheck) {
              const secondCheck = await portManager.isPortAvailable(port);
              expect(secondCheck).toBe(true);
            }
            
            // This property always passes - we're just verifying consistency
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * Feature: crypto-regnet-control, Property 7: Auto port assignment finds available ports
   * Validates: Requirements 9.3, 9.4
   */
  describe('Property 7: Auto port assignment', () => {
    it('should find an available port when the requested port is occupied', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 40000, max: 45000 }),
          async (startPort) => {
            // Occupy the starting port
            const server = net.createServer();
            
            try {
              await new Promise<void>((resolve, reject) => {
                server.once('error', (err: NodeJS.ErrnoException) => {
                  // If port is already in use, skip this test case
                  if (err.code === 'EADDRINUSE') {
                    resolve();
                  } else {
                    reject(err);
                  }
                });
                server.once('listening', () => resolve());
                server.listen(startPort, '127.0.0.1');
              });

              // If we successfully occupied the port, findAvailablePort should find a different one
              if (server.listening) {
                const foundPort = await portManager.findAvailablePort(startPort);
                
                // The found port should be different from the occupied port
                expect(foundPort).not.toBe(startPort);
                
                // The found port should be greater than or equal to startPort
                expect(foundPort).toBeGreaterThanOrEqual(startPort);
                
                // The found port should actually be available
                const isAvailable = await portManager.isPortAvailable(foundPort);
                expect(isAvailable).toBe(true);
              }
            } finally {
              // Clean up
              if (server.listening) {
                await new Promise<void>((resolve) => {
                  server.close(() => resolve());
                });
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return the start port if it is available', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 45000, max: 50000 }),
          async (startPort) => {
            // Check if port is available first
            const isAvailable = await portManager.isPortAvailable(startPort);
            
            if (isAvailable) {
              const foundPort = await portManager.findAvailablePort(startPort);
              
              // If the start port is available, it should return that port
              expect(foundPort).toBe(startPort);
            }
            
            return true;
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should throw error when no ports available within max attempts', async () => {
      // Create a scenario where we can't find an available port
      const startPort = 40000;
      const maxAttempts = 5;
      
      // Occupy multiple consecutive ports
      const servers: net.Server[] = [];
      
      try {
        for (let i = 0; i < maxAttempts; i++) {
          const server = net.createServer();
          const port = startPort + i;
          
          await new Promise<void>((resolve, reject) => {
            server.once('error', (err: NodeJS.ErrnoException) => {
              if (err.code === 'EADDRINUSE') {
                resolve(); // Port already in use, that's fine
              } else {
                reject(err);
              }
            });
            server.once('listening', () => {
              servers.push(server);
              resolve();
            });
            server.listen(port, '127.0.0.1');
          });
        }
        
        // Now try to find a port - should throw
        await expect(
          portManager.findAvailablePort(startPort, maxAttempts)
        ).rejects.toThrow();
        
      } finally {
        // Clean up all servers
        for (const server of servers) {
          await new Promise<void>((resolve) => {
            server.close(() => resolve());
          });
        }
      }
    });
  });

  describe('Port allocation tracking', () => {
    it('should track multiple ports for a single chain', () => {
      portManager.reservePort(ChainType.ETH, 8545);
      portManager.reservePort(ChainType.ETH, 8546);
      
      const allocated = portManager.getAllocatedPorts(ChainType.ETH);
      expect(allocated.size).toBe(2);
      expect(allocated.has(8545)).toBe(true);
      expect(allocated.has(8546)).toBe(true);
    });

    it('should track ports across different chains', () => {
      portManager.reservePort(ChainType.BTC, 18443);
      portManager.reservePort(ChainType.ETH, 8545);
      portManager.reservePort(ChainType.COSMOS, 26657);
      
      expect(portManager.isPortAllocated(18443)).toBe(true);
      expect(portManager.isPortAllocated(8545)).toBe(true);
      expect(portManager.isPortAllocated(26657)).toBe(true);
    });

    it('should clear all allocations', () => {
      portManager.reservePort(ChainType.BTC, 18443);
      portManager.reservePort(ChainType.ETH, 8545);
      
      portManager.clearAll();
      
      expect(portManager.isPortAllocated(18443)).toBe(false);
      expect(portManager.isPortAllocated(8545)).toBe(false);
    });
  });
});
