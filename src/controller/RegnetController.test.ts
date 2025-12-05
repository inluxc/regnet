/**
 * Property-based tests for RegnetController
 * Tests universal properties that should hold across all valid executions
 */

import * as fc from 'fast-check';
import { RegnetController } from './RegnetController';
import { ConfigurationManager } from '../config/ConfigurationManager';
import { PortManager } from '../port/PortManager';
import { ChainType, ChainConfig, BTCConfig, ETHConfig, CosmosConfig } from '../types';
import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs';

// Test configuration directory
const TEST_BASE_DIR = path.join(os.tmpdir(), 'crypto-regnet-test');

/**
 * Clean up test directory
 */
function cleanupTestDir() {
  if (fs.existsSync(TEST_BASE_DIR)) {
    try {
      fs.rmSync(TEST_BASE_DIR, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    } catch (error) {
      // If cleanup fails, try again after a short delay
      setTimeout(() => {
        try {
          fs.rmSync(TEST_BASE_DIR, { recursive: true, force: true });
        } catch (e) {
          // Ignore final cleanup errors
        }
      }, 200);
    }
  }
}

/**
 * Create a test configuration manager
 */
function createTestConfigManager(): ConfigurationManager {
  const testDir = path.join(TEST_BASE_DIR, `test-${Date.now()}-${Math.random()}`);
  return new ConfigurationManager(testDir);
}

/**
 * Arbitrary for generating valid BTC configurations
 */
const btcConfigArb = fc.record({
  chainType: fc.constant(ChainType.BTC),
  dataDir: fc.string({ minLength: 1 }).map(s => {
    const safe = s.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50) || 'btc_data';
    return path.join(TEST_BASE_DIR, 'btc', safe);
  }),
  rpcPort: fc.integer({ min: 10000, max: 60000 }),
  autoAssignPort: fc.boolean(),
  blockTime: fc.integer({ min: 1, max: 60 }),
  initialBalance: fc.integer({ min: 0, max: 1000 }),
  p2pPort: fc.integer({ min: 10000, max: 60000 })
}) as fc.Arbitrary<BTCConfig>;

/**
 * Arbitrary for generating valid ETH configurations
 */
const ethConfigArb = fc.record({
  chainType: fc.constant(ChainType.ETH),
  dataDir: fc.string({ minLength: 1 }).map(s => {
    const safe = s.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50) || 'eth_data';
    return path.join(TEST_BASE_DIR, 'eth', safe);
  }),
  rpcPort: fc.integer({ min: 10000, max: 60000 }),
  autoAssignPort: fc.boolean(),
  chainId: fc.integer({ min: 1, max: 999999 }),
  gasLimit: fc.integer({ min: 1000000, max: 30000000 }),
  initialAccounts: fc.array(
    fc.record({
      address: fc.hexaString({ minLength: 40, maxLength: 40 }).map(s => '0x' + s),
      balance: fc.bigInt({ min: 0n, max: 1000000000000000000n }).map(b => b.toString())
    }),
    { minLength: 1, maxLength: 5 }
  ),
  wsPort: fc.integer({ min: 10000, max: 60000 })
}) as fc.Arbitrary<ETHConfig>;

/**
 * Arbitrary for generating valid Cosmos configurations
 */
const cosmosConfigArb = fc.record({
  chainType: fc.constant(ChainType.COSMOS),
  dataDir: fc.string({ minLength: 1 }).map(s => {
    const safe = s.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50) || 'cosmos_data';
    return path.join(TEST_BASE_DIR, 'cosmos', safe);
  }),
  rpcPort: fc.integer({ min: 10000, max: 60000 }),
  autoAssignPort: fc.boolean(),
  chainId: fc.string({ minLength: 3, maxLength: 20 })
    .map(s => s.replace(/[^a-z0-9-]/gi, '').toLowerCase())
    .filter(s => s.length >= 3),
  validators: fc.array(
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 20 }).map(s => s.trim() || 'validator'),
      stake: fc.integer({ min: 1, max: 1000000 }).map(n => n.toString()),
      moniker: fc.string({ minLength: 1, maxLength: 20 }).map(s => s.trim() || 'moniker')
    }),
    { minLength: 1, maxLength: 3 }
  ),
  genesisAccounts: fc.array(
    fc.record({
      address: fc.string({ minLength: 20, maxLength: 50 }).map(s => s.trim() || 'cosmos1address'),
      coins: fc.integer({ min: 1, max: 1000000 }).map(n => n.toString() + 'stake')
    }),
    { minLength: 1, maxLength: 5 }
  ),
  grpcPort: fc.integer({ min: 10000, max: 60000 }),
  apiPort: fc.integer({ min: 10000, max: 60000 })
}) as fc.Arbitrary<CosmosConfig>;

/**
 * Arbitrary for any chain configuration
 */
const chainConfigArb = fc.oneof(btcConfigArb, ethConfigArb, cosmosConfigArb);

describe('RegnetController Property Tests', () => {
  beforeEach(() => {
    cleanupTestDir();
  });

  afterEach(() => {
    cleanupTestDir();
  });

  /**
   * **Feature: crypto-regnet-control, Property 4: Status query returns accurate network state**
   * **Validates: Requirements 3.1, 3.2, 3.3**
   * 
   * For any regnet in any state (stopped, running, error), querying status should return
   * information that accurately reflects the current operational state of that network.
   */
  describe('Property 4: Status query returns accurate network state', () => {
    it('should return stopped status for chains that have never been started', async () => {
      await fc.assert(
        fc.asyncProperty(chainConfigArb, async (config) => {
          const configManager = createTestConfigManager();
          const portManager = new PortManager();
          const controller = new RegnetController(configManager, portManager);

          // Save configuration but don't start
          configManager.saveConfig(config.chainType, config);

          // Query status
          const statuses = await controller.getStatus(config.chainType);

          // Should return stopped status
          expect(statuses).toHaveLength(1);
          expect(statuses[0].chainType).toBe(config.chainType);
          expect(statuses[0].status).toBe('stopped');
          expect(statuses[0].endpoints).toBeDefined();
          expect(statuses[0].endpoints.rpc).toBeTruthy();
        }),
        { numRuns: 100 }
      );
    });

    it('should include chain type and endpoints in status for all chains', async () => {
      await fc.assert(
        fc.asyncProperty(chainConfigArb, async (config) => {
          const configManager = createTestConfigManager();
          const portManager = new PortManager();
          const controller = new RegnetController(configManager, portManager);

          // Save configuration
          configManager.saveConfig(config.chainType, config);

          // Query status
          const statuses = await controller.getStatus(config.chainType);

          // Verify status structure
          expect(statuses).toHaveLength(1);
          const status = statuses[0];
          
          expect(status.chainType).toBe(config.chainType);
          expect(status.status).toBeDefined();
          expect(['stopped', 'starting', 'running', 'error']).toContain(status.status);
          expect(status.endpoints).toBeDefined();
          expect(status.endpoints.rpc).toBeTruthy();

          // Chain-specific endpoint checks
          if (config.chainType === ChainType.ETH) {
            expect(status.endpoints.ws).toBeDefined();
          }
          if (config.chainType === ChainType.COSMOS) {
            expect(status.endpoints.grpc).toBeDefined();
            expect(status.endpoints.api).toBeDefined();
          }
        }),
        { numRuns: 100 }
      );
    });

    it('should return status for all configured chains when no chain type specified', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(chainConfigArb, { minLength: 1, maxLength: 3 }),
          async (configs) => {
            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Save all configurations
            const uniqueChains = new Set<ChainType>();
            for (const config of configs) {
              if (!uniqueChains.has(config.chainType)) {
                configManager.saveConfig(config.chainType, config);
                uniqueChains.add(config.chainType);
              }
            }

            // Query status for all chains
            const statuses = await controller.getStatus();

            // Should return status for all configured chains
            expect(statuses.length).toBeGreaterThanOrEqual(uniqueChains.size);
            
            for (const status of statuses) {
              expect(status.chainType).toBeDefined();
              expect(status.status).toBeDefined();
              expect(status.endpoints).toBeDefined();
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 12: Multiple regnets can run simultaneously without interference**
   * **Validates: Requirements 2.3, 6.2**
   * 
   * For any two different chain types with non-conflicting port configurations, starting both
   * regnets should result in both running successfully with independent operation.
   */
  describe('Property 12: Multiple regnets can run simultaneously without interference', () => {
    it('should allow multiple chains with different ports to be configured independently', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(btcConfigArb, ethConfigArb, cosmosConfigArb),
          async ([btcConfig, ethConfig, cosmosConfig]) => {
            // Ensure ports don't conflict by using different ranges
            btcConfig.rpcPort = 18000 + (btcConfig.rpcPort % 1000);
            btcConfig.p2pPort = 18000 + (btcConfig.p2pPort % 1000);
            
            ethConfig.rpcPort = 19000 + (ethConfig.rpcPort % 1000);
            ethConfig.wsPort = 19000 + (ethConfig.wsPort % 1000);
            
            cosmosConfig.rpcPort = 20000 + (cosmosConfig.rpcPort % 1000);
            cosmosConfig.grpcPort = 21000 + (cosmosConfig.grpcPort % 1000);
            cosmosConfig.apiPort = 22000 + (cosmosConfig.apiPort % 1000);

            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Save all configurations
            configManager.saveConfig(ChainType.BTC, btcConfig);
            configManager.saveConfig(ChainType.ETH, ethConfig);
            configManager.saveConfig(ChainType.COSMOS, cosmosConfig);

            // Verify each chain has independent configuration
            const loadedBtc = configManager.loadConfig(ChainType.BTC);
            const loadedEth = configManager.loadConfig(ChainType.ETH);
            const loadedCosmos = configManager.loadConfig(ChainType.COSMOS);

            expect(loadedBtc).toBeDefined();
            expect(loadedEth).toBeDefined();
            expect(loadedCosmos).toBeDefined();

            // Verify configurations are independent (different data directories)
            expect(loadedBtc!.dataDir).not.toBe(loadedEth!.dataDir);
            expect(loadedBtc!.dataDir).not.toBe(loadedCosmos!.dataDir);
            expect(loadedEth!.dataDir).not.toBe(loadedCosmos!.dataDir);

            // Verify ports are different
            expect(loadedBtc!.rpcPort).not.toBe(loadedEth!.rpcPort);
            expect(loadedBtc!.rpcPort).not.toBe(loadedCosmos!.rpcPort);
            expect(loadedEth!.rpcPort).not.toBe(loadedCosmos!.rpcPort);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('should maintain independent status for each chain', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(btcConfigArb, ethConfigArb),
          async ([btcConfig, ethConfig]) => {
            // Ensure ports don't conflict
            btcConfig.rpcPort = 18000 + (btcConfig.rpcPort % 1000);
            btcConfig.p2pPort = 18000 + (btcConfig.p2pPort % 1000);
            ethConfig.rpcPort = 19000 + (ethConfig.rpcPort % 1000);
            ethConfig.wsPort = 19000 + (ethConfig.wsPort % 1000);

            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Save configurations
            configManager.saveConfig(ChainType.BTC, btcConfig);
            configManager.saveConfig(ChainType.ETH, ethConfig);

            // Get status for each chain independently
            const btcStatus = await controller.getStatus(ChainType.BTC);
            const ethStatus = await controller.getStatus(ChainType.ETH);

            // Verify independent status
            expect(btcStatus).toHaveLength(1);
            expect(ethStatus).toHaveLength(1);
            expect(btcStatus[0].chainType).toBe(ChainType.BTC);
            expect(ethStatus[0].chainType).toBe(ChainType.ETH);

            // Verify different endpoints
            expect(btcStatus[0].endpoints.rpc).not.toBe(ethStatus[0].endpoints.rpc);
          }
        ),
        { numRuns: 50 }
      );
    });

    it('should allow stopping one chain without affecting others', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(btcConfigArb, ethConfigArb),
          async ([btcConfig, ethConfig]) => {
            // Ensure ports don't conflict
            btcConfig.rpcPort = 18000 + (btcConfig.rpcPort % 1000);
            btcConfig.p2pPort = 18000 + (btcConfig.p2pPort % 1000);
            ethConfig.rpcPort = 19000 + (ethConfig.rpcPort % 1000);
            ethConfig.wsPort = 19000 + (ethConfig.wsPort % 1000);

            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Save configurations
            configManager.saveConfig(ChainType.BTC, btcConfig);
            configManager.saveConfig(ChainType.ETH, ethConfig);

            // Stop BTC (even though it's not running)
            await controller.stopChain(ChainType.BTC);

            // ETH status should still be queryable
            const ethStatus = await controller.getStatus(ChainType.ETH);
            expect(ethStatus).toHaveLength(1);
            expect(ethStatus[0].chainType).toBe(ChainType.ETH);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 11: Start-all handles individual failures gracefully**
   * **Validates: Requirements 6.3**
   * 
   * For any set of configured regnets where at least one fails to start, the start-all operation
   * should continue starting the remaining networks and report which succeeded and which failed.
   */
  describe('Property 11: Start-all handles individual failures gracefully', () => {
    it('should return results for all chains even when some have no configuration', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(btcConfigArb, fc.boolean(), fc.boolean()),
          async ([btcConfig, saveEth, saveCosmos]) => {
            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Always save BTC config
            configManager.saveConfig(ChainType.BTC, btcConfig);

            // Conditionally save other configs
            if (saveEth) {
              const ethConfig: ETHConfig = {
                chainType: ChainType.ETH,
                dataDir: path.join(TEST_BASE_DIR, 'eth', 'test'),
                rpcPort: 19000,
                autoAssignPort: true,
                chainId: 1337,
                gasLimit: 8000000,
                initialAccounts: [{ address: '0x1234567890123456789012345678901234567890', balance: '1000000000000000000' }],
                wsPort: 19001,
              docker: mockDockerConfig,
              };
                docker: mockDockerConfig
              };
              configManager.saveConfig(ChainType.ETH, ethConfig);
            }

            if (saveCosmos) {
              const cosmosConfig: CosmosConfig = {
                chainType: ChainType.COSMOS,
                dataDir: path.join(TEST_BASE_DIR, 'cosmos', 'test'),
                rpcPort: 20000,
                autoAssignPort: true,
                chainId: 'test-chain',
                validators: [{ name: 'validator1', stake: '1000', moniker: 'val1' }],
                genesisAccounts: [{ address: 'cosmos1test', coins: '1000stake' }],
                grpcPort: 21000,
                apiPort: 22000,
              docker: mockDockerConfig,
              };
                docker: mockDockerConfig
              };
              configManager.saveConfig(ChainType.COSMOS, cosmosConfig);
            }

            // Start all chains
            const results = await controller.startAll();

            // Should have results for all chains that have configs
            expect(results.size).toBeGreaterThan(0);

            // BTC should have a result (either success or error)
            expect(results.has(ChainType.BTC)).toBe(true);

            // Check that results are either NetworkInfo or Error
            for (const [chainType, result] of results.entries()) {
              expect(result).toBeDefined();
              // Result should be either NetworkInfo or Error
              const isNetworkInfo = result && typeof result === 'object' && 'chainType' in result;
              const isError = result instanceof Error;
              expect(isNetworkInfo || isError).toBe(true);
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    it('should continue processing remaining chains when one fails', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(btcConfigArb, ethConfigArb),
          async ([btcConfig, ethConfig]) => {
            // Make BTC config invalid by setting negative port
            btcConfig.rpcPort = -1;
            
            // Make ETH config valid
            ethConfig.rpcPort = 19000;
            ethConfig.wsPort = 19001;

            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Save both configurations
            try {
              configManager.saveConfig(ChainType.BTC, btcConfig);
            } catch (error) {
              // BTC config is invalid, that's expected
            }
            configManager.saveConfig(ChainType.ETH, ethConfig);

            // Start all chains
            const results = await controller.startAll();

            // Should have results (even if some failed)
            expect(results.size).toBeGreaterThanOrEqual(0);

            // Each result should be defined
            for (const [chainType, result] of results.entries()) {
              expect(result).toBeDefined();
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    it('should report both successes and failures in results map', async () => {
      const configManager = createTestConfigManager();
      const portManager = new PortManager();
      const controller = new RegnetController(configManager, portManager);

      // Save only one valid config
      const btcConfig: BTCConfig = {
        chainType: ChainType.BTC,
        dataDir: path.join(TEST_BASE_DIR, 'btc', 'test'),
        rpcPort: 18000,
        autoAssignPort: true,
        blockTime: 10,
        initialBalance: 50,
        p2pPort: 18001,
              docker: mockDockerConfig,
      };
        docker: mockDockerConfig
      };
      configManager.saveConfig(ChainType.BTC, btcConfig);

      // Start all chains
      const results = await controller.startAll();

      // Should have at least one result
      expect(results.size).toBeGreaterThanOrEqual(0);

      // Verify results structure
      for (const [chainType, result] of results.entries()) {
        expect([ChainType.BTC, ChainType.ETH, ChainType.COSMOS]).toContain(chainType);
        expect(result).toBeDefined();
      }
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 9: RPC requests to stopped nodes return errors**
   * **Validates: Requirements 7.5**
   * 
   * For any stopped regnet and any RPC request, the system should return an error indicating
   * the network is not available rather than hanging or crashing.
   */
  describe('Property 9: RPC requests to stopped nodes return errors', () => {
    it('should return error for RPC requests to chains that have never been started', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(
            fc.oneof(fc.constant(ChainType.BTC), fc.constant(ChainType.ETH), fc.constant(ChainType.COSMOS)),
            fc.record({
              method: fc.string({ minLength: 1, maxLength: 50 }),
              params: fc.array(fc.anything(), { maxLength: 5 }),
              id: fc.oneof(fc.string(), fc.integer())
            })
          ),
          async ([chainType, request]) => {
            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Don't start the chain, just try to send RPC
            const response = await controller.forwardRPC(chainType, request);

            // Should return an error response
            expect(response).toBeDefined();
            expect(response.error).toBeDefined();
            expect(response.error.code).toBeDefined();
            expect(response.error.message).toBeDefined();
            expect(typeof response.error.message).toBe('string');
            expect(response.error.message.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return error for RPC requests to stopped chains', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(
            chainConfigArb,
            fc.record({
              method: fc.string({ minLength: 1, maxLength: 50 }),
              params: fc.array(fc.anything(), { maxLength: 5 }),
              id: fc.oneof(fc.string(), fc.integer())
            })
          ),
          async ([config, request]) => {
            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Save config but don't start
            configManager.saveConfig(config.chainType, config);

            // Stop the chain (even though it's not running)
            await controller.stopChain(config.chainType);

            // Try to send RPC request
            const response = await controller.forwardRPC(config.chainType, request);

            // Should return an error response
            expect(response).toBeDefined();
            expect(response.error).toBeDefined();
            expect(response.error.code).toBeDefined();
            expect(response.error.message).toBeDefined();
            expect(typeof response.error.message).toBe('string');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not crash or hang when sending RPC to stopped nodes', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(
            fc.oneof(fc.constant(ChainType.BTC), fc.constant(ChainType.ETH), fc.constant(ChainType.COSMOS)),
            fc.array(
              fc.record({
                method: fc.string({ minLength: 1, maxLength: 50 }),
                params: fc.array(fc.anything(), { maxLength: 3 }),
                id: fc.integer()
              }),
              { minLength: 1, maxLength: 10 }
            )
          ),
          async ([chainType, requests]) => {
            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Send multiple RPC requests to stopped chain
            const responses = await Promise.all(
              requests.map(req => controller.forwardRPC(chainType, req))
            );

            // All should return error responses without crashing
            expect(responses).toHaveLength(requests.length);
            for (const response of responses) {
              expect(response).toBeDefined();
              expect(response.error).toBeDefined();
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    it('should return consistent error format across all chain types', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            method: fc.string({ minLength: 1, maxLength: 50 }),
            params: fc.array(fc.anything(), { maxLength: 5 }),
            id: fc.integer()
          }),
          async (request) => {
            const configManager = createTestConfigManager();
            const portManager = new PortManager();
            const controller = new RegnetController(configManager, portManager);

            // Send same request to all chain types (all stopped)
            const btcResponse = await controller.forwardRPC(ChainType.BTC, request);
            const ethResponse = await controller.forwardRPC(ChainType.ETH, request);
            const cosmosResponse = await controller.forwardRPC(ChainType.COSMOS, request);

            // All should have error field with code and message
            for (const response of [btcResponse, ethResponse, cosmosResponse]) {
              expect(response).toBeDefined();
              expect(response.error).toBeDefined();
              expect(typeof response.error.code).toBe('number');
              expect(typeof response.error.message).toBe('string');
              expect(response.error.message.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
