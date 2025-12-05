/**
 * Property-based tests for ConfigurationManager
 */

import * as fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ConfigurationManager } from './ConfigurationManager';
import {
  ChainType,
  BTCConfig,
  ETHConfig,
  CosmosConfig,
  ChainConfig,
  Account,
  ValidatorConfig,
  GenesisAccount
} from '../types';

// Test directory for isolated tests
const TEST_BASE_DIR = path.join(os.tmpdir(), 'crypto-regnet-test');

// Helper function for robust directory cleanup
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

describe('ConfigurationManager Property Tests', () => {
  let configManager: ConfigurationManager;

  beforeEach(() => {
    // Clean up test directory
    cleanupTestDir();
    configManager = new ConfigurationManager(TEST_BASE_DIR);
  });

  afterEach(() => {
    // Clean up after tests
    cleanupTestDir();
  });

  /**
   * **Feature: crypto-regnet-control, Property 2: Configuration validation rejects invalid parameters**
   * **Validates: Requirements 4.4**
   * 
   * For any chain configuration with invalid parameters (negative ports, invalid chain IDs, etc.),
   * the validation function should reject the configuration and return descriptive errors.
   */
  describe('Property 2: Configuration validation rejects invalid parameters', () => {
    
    // Arbitrary for valid port numbers
    const validPort = fc.integer({ min: 1, max: 65535 });
    
    // Arbitrary for invalid port numbers (excluding NaN/Infinity as they fail typeof check)
    const invalidPort = fc.oneof(
      fc.integer({ max: 0 }),
      fc.integer({ min: 65536 })
    );

    test('rejects BTC configs with invalid ports', () => {
      fc.assert(
        fc.property(
          invalidPort,
          fc.integer({ min: 1, max: 3600 }),
          fc.float({ min: 0, max: 1000000 }),
          validPort,
          (rpcPort, blockTime, initialBalance, p2pPort) => {
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir: '/tmp/btc',
              rpcPort,
              autoAssignPort: false,
              blockTime,
              initialBalance,
              p2pPort
            };

            const result = configManager.validateConfig(config);
            
            // Should be invalid
            expect(result.valid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
            expect(result.errors.some(e => e.includes('rpcPort'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects BTC configs with negative blockTime', () => {
      fc.assert(
        fc.property(
          validPort,
          fc.oneof(fc.integer({ max: 0 }), fc.constant(-1), fc.constant(-100)),
          fc.float({ min: 0, max: 1000000 }),
          validPort,
          (rpcPort, blockTime, initialBalance, p2pPort) => {
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir: '/tmp/btc',
              rpcPort,
              autoAssignPort: true,
              blockTime,
              initialBalance,
              p2pPort
            };

            const result = configManager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('blockTime'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects BTC configs with negative initialBalance', () => {
      fc.assert(
        fc.property(
          validPort,
          fc.integer({ min: 1, max: 3600 }),
          fc.double({ max: -0.01, noNaN: true }),
          validPort,
          (rpcPort, blockTime, initialBalance, p2pPort) => {
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir: '/tmp/btc',
              rpcPort,
              autoAssignPort: true,
              blockTime,
              initialBalance,
              p2pPort
            };

            const result = configManager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('initialBalance'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects ETH configs with invalid chainId', () => {
      fc.assert(
        fc.property(
          validPort,
          fc.oneof(fc.integer({ max: 0 }), fc.constant(-1)),
          fc.integer({ min: 1, max: 1000000000 }),
          validPort,
          (rpcPort, chainId, gasLimit, wsPort) => {
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir: '/tmp/eth',
              rpcPort,
              autoAssignPort: false,
              chainId,
              gasLimit,
              initialAccounts: [],
              wsPort
            };

            const result = configManager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('chainId'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects ETH configs with invalid gasLimit', () => {
      fc.assert(
        fc.property(
          validPort,
          fc.integer({ min: 1, max: 999999 }),
          fc.oneof(fc.integer({ max: 0 }), fc.constant(-1)),
          validPort,
          (rpcPort, chainId, gasLimit, wsPort) => {
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir: '/tmp/eth',
              rpcPort,
              autoAssignPort: true,
              chainId,
              gasLimit,
              initialAccounts: [],
              wsPort
            };

            const result = configManager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('gasLimit'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects ETH configs with malformed accounts', () => {
      fc.assert(
        fc.property(
          validPort,
          fc.integer({ min: 1, max: 999999 }),
          fc.integer({ min: 1, max: 1000000000 }),
          validPort,
          (rpcPort, chainId, gasLimit, wsPort) => {
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir: '/tmp/eth',
              rpcPort,
              autoAssignPort: true,
              chainId,
              gasLimit,
              initialAccounts: [
                { address: '', balance: '1000' } // Empty address
              ],
              wsPort
            };

            const result = configManager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('address'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects Cosmos configs with empty chainId', () => {
      fc.assert(
        fc.property(
          validPort,
          validPort,
          validPort,
          (rpcPort, grpcPort, apiPort) => {
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir: '/tmp/cosmos',
              rpcPort,
              autoAssignPort: false,
              chainId: '', // Empty chainId
              validators: [],
              genesisAccounts: [],
              grpcPort,
              apiPort
            };

            const result = configManager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('chainId'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects Cosmos configs with malformed validators', () => {
      fc.assert(
        fc.property(
          validPort,
          fc.string({ minLength: 1, maxLength: 20 }),
          validPort,
          validPort,
          (rpcPort, chainId, grpcPort, apiPort) => {
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir: '/tmp/cosmos',
              rpcPort,
              autoAssignPort: true,
              chainId,
              validators: [
                { name: '', stake: '1000stake', moniker: 'test' } // Empty name
              ],
              genesisAccounts: [],
              grpcPort,
              apiPort
            };

            const result = configManager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('validators'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects configs with missing required fields', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(ChainType.BTC, ChainType.ETH, ChainType.COSMOS),
          (chainType) => {
            const config: any = {
              chainType,
              // Missing dataDir, rpcPort, autoAssignPort
            };

            const result = configManager.validateConfig(config);
            
            expect(result.valid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 10: Profile save and load round-trip preserves configuration**
   * **Validates: Requirements 10.1, 10.2**
   * 
   * For any set of regnet configurations, saving them as a profile and then loading that profile
   * should restore configurations that are equivalent to the original configurations.
   */
  describe('Property 10: Profile save and load round-trip preserves configuration', () => {
    
    // Arbitrary for valid BTC config
    const btcConfigArb = fc.record({
      chainType: fc.constant(ChainType.BTC),
      dataDir: fc.string({ minLength: 1, maxLength: 100 }),
      rpcPort: fc.integer({ min: 1, max: 65535 }),
      autoAssignPort: fc.boolean(),
      blockTime: fc.integer({ min: 1, max: 3600 }),
      initialBalance: fc.float({ min: 0, max: 1000000, noNaN: true }),
      p2pPort: fc.integer({ min: 1, max: 65535 })
    });

    // Arbitrary for valid ETH config
    const ethConfigArb = fc.record({
      chainType: fc.constant(ChainType.ETH),
      dataDir: fc.string({ minLength: 1, maxLength: 100 }),
      rpcPort: fc.integer({ min: 1, max: 65535 }),
      autoAssignPort: fc.boolean(),
      chainId: fc.integer({ min: 1, max: 999999 }),
      gasLimit: fc.integer({ min: 1, max: 1000000000 }),
      initialAccounts: fc.array(
        fc.record({
          address: fc.hexaString({ minLength: 40, maxLength: 40 }).map(s => '0x' + s),
          balance: fc.bigInt({ min: 0n, max: 1000000000000000000n }).map(n => n.toString())
        }),
        { maxLength: 5 }
      ),
      wsPort: fc.integer({ min: 1, max: 65535 })
    });

    // Arbitrary for valid Cosmos config
    const cosmosConfigArb = fc.record({
      chainType: fc.constant(ChainType.COSMOS),
      dataDir: fc.string({ minLength: 1, maxLength: 100 }),
      rpcPort: fc.integer({ min: 1, max: 65535 }),
      autoAssignPort: fc.boolean(),
      chainId: fc.string({ minLength: 1, maxLength: 50 }),
      validators: fc.array(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 20 }),
          stake: fc.string({ minLength: 1, maxLength: 20 }),
          moniker: fc.string({ minLength: 1, maxLength: 20 })
        }),
        { minLength: 1, maxLength: 3 }
      ),
      genesisAccounts: fc.array(
        fc.record({
          address: fc.string({ minLength: 1, maxLength: 50 }),
          coins: fc.string({ minLength: 1, maxLength: 30 })
        }),
        { maxLength: 5 }
      ),
      grpcPort: fc.integer({ min: 1, max: 65535 }),
      apiPort: fc.integer({ min: 1, max: 65535 })
    });

    test('round-trip preserves BTC configuration', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('/') && !s.includes('\\') && s.trim().length > 0),
          btcConfigArb,
          (profileName, btcConfig) => {
            const configs = new Map<ChainType, ChainConfig>();
            configs.set(ChainType.BTC, btcConfig as BTCConfig);

            // Save profile
            configManager.saveProfile(profileName, configs);

            // Load profile
            const loadedConfigs = configManager.loadProfile(profileName);

            // Verify round-trip
            expect(loadedConfigs.size).toBe(1);
            expect(loadedConfigs.has(ChainType.BTC)).toBe(true);
            
            const loadedBtc = loadedConfigs.get(ChainType.BTC) as BTCConfig;
            expect(loadedBtc.chainType).toBe(btcConfig.chainType);
            expect(loadedBtc.dataDir).toBe(btcConfig.dataDir);
            expect(loadedBtc.rpcPort).toBe(btcConfig.rpcPort);
            expect(loadedBtc.autoAssignPort).toBe(btcConfig.autoAssignPort);
            expect(loadedBtc.blockTime).toBe(btcConfig.blockTime);
            expect(loadedBtc.initialBalance).toBe(btcConfig.initialBalance);
            expect(loadedBtc.p2pPort).toBe(btcConfig.p2pPort);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('round-trip preserves ETH configuration', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('/') && !s.includes('\\') && s.trim().length > 0),
          ethConfigArb,
          (profileName, ethConfig) => {
            const configs = new Map<ChainType, ChainConfig>();
            configs.set(ChainType.ETH, ethConfig as ETHConfig);

            // Save profile
            configManager.saveProfile(profileName, configs);

            // Load profile
            const loadedConfigs = configManager.loadProfile(profileName);

            // Verify round-trip
            expect(loadedConfigs.size).toBe(1);
            expect(loadedConfigs.has(ChainType.ETH)).toBe(true);
            
            const loadedEth = loadedConfigs.get(ChainType.ETH) as ETHConfig;
            expect(loadedEth.chainType).toBe(ethConfig.chainType);
            expect(loadedEth.dataDir).toBe(ethConfig.dataDir);
            expect(loadedEth.rpcPort).toBe(ethConfig.rpcPort);
            expect(loadedEth.autoAssignPort).toBe(ethConfig.autoAssignPort);
            expect(loadedEth.chainId).toBe(ethConfig.chainId);
            expect(loadedEth.gasLimit).toBe(ethConfig.gasLimit);
            expect(loadedEth.wsPort).toBe(ethConfig.wsPort);
            expect(loadedEth.initialAccounts).toEqual(ethConfig.initialAccounts);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('round-trip preserves Cosmos configuration', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('/') && !s.includes('\\') && s.trim().length > 0),
          cosmosConfigArb,
          (profileName, cosmosConfig) => {
            const configs = new Map<ChainType, ChainConfig>();
            configs.set(ChainType.COSMOS, cosmosConfig as CosmosConfig);

            // Save profile
            configManager.saveProfile(profileName, configs);

            // Load profile
            const loadedConfigs = configManager.loadProfile(profileName);

            // Verify round-trip
            expect(loadedConfigs.size).toBe(1);
            expect(loadedConfigs.has(ChainType.COSMOS)).toBe(true);
            
            const loadedCosmos = loadedConfigs.get(ChainType.COSMOS) as CosmosConfig;
            expect(loadedCosmos.chainType).toBe(cosmosConfig.chainType);
            expect(loadedCosmos.dataDir).toBe(cosmosConfig.dataDir);
            expect(loadedCosmos.rpcPort).toBe(cosmosConfig.rpcPort);
            expect(loadedCosmos.autoAssignPort).toBe(cosmosConfig.autoAssignPort);
            expect(loadedCosmos.chainId).toBe(cosmosConfig.chainId);
            expect(loadedCosmos.grpcPort).toBe(cosmosConfig.grpcPort);
            expect(loadedCosmos.apiPort).toBe(cosmosConfig.apiPort);
            expect(loadedCosmos.validators).toEqual(cosmosConfig.validators);
            expect(loadedCosmos.genesisAccounts).toEqual(cosmosConfig.genesisAccounts);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('round-trip preserves multi-chain configuration', () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('/') && !s.includes('\\') && s.trim().length > 0),
          btcConfigArb,
          ethConfigArb,
          cosmosConfigArb,
          (profileName, btcConfig, ethConfig, cosmosConfig) => {
            const configs = new Map<ChainType, ChainConfig>();
            configs.set(ChainType.BTC, btcConfig as BTCConfig);
            configs.set(ChainType.ETH, ethConfig as ETHConfig);
            configs.set(ChainType.COSMOS, cosmosConfig as CosmosConfig);

            // Save profile
            configManager.saveProfile(profileName, configs);

            // Load profile
            const loadedConfigs = configManager.loadProfile(profileName);

            // Verify all chains are present
            expect(loadedConfigs.size).toBe(3);
            expect(loadedConfigs.has(ChainType.BTC)).toBe(true);
            expect(loadedConfigs.has(ChainType.ETH)).toBe(true);
            expect(loadedConfigs.has(ChainType.COSMOS)).toBe(true);
            
            // Verify BTC
            const loadedBtc = loadedConfigs.get(ChainType.BTC) as BTCConfig;
            expect(loadedBtc.chainType).toBe(btcConfig.chainType);
            expect(loadedBtc.rpcPort).toBe(btcConfig.rpcPort);
            
            // Verify ETH
            const loadedEth = loadedConfigs.get(ChainType.ETH) as ETHConfig;
            expect(loadedEth.chainType).toBe(ethConfig.chainType);
            expect(loadedEth.chainId).toBe(ethConfig.chainId);
            
            // Verify Cosmos
            const loadedCosmos = loadedConfigs.get(ChainType.COSMOS) as CosmosConfig;
            expect(loadedCosmos.chainType).toBe(cosmosConfig.chainType);
            expect(loadedCosmos.chainId).toBe(cosmosConfig.chainId);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('listProfiles returns saved profiles with correct metadata', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.string({ minLength: 1, maxLength: 50 }).filter(s => !s.includes('/') && !s.includes('\\') && s.trim().length > 0),
            { minLength: 1, maxLength: 5 }
          ).map(arr => [...new Set(arr)]), // Ensure unique profile names
          btcConfigArb,
          (profileNames, btcConfig) => {
            // Save multiple profiles
            for (const name of profileNames) {
              const configs = new Map<ChainType, ChainConfig>();
              configs.set(ChainType.BTC, btcConfig as BTCConfig);
              configManager.saveProfile(name, configs);
            }

            // List profiles
            const profiles = configManager.listProfiles();

            // Verify count matches or exceeds (in case of leftover profiles)
            expect(profiles.length).toBeGreaterThanOrEqual(profileNames.length);

            // Verify that all saved profiles are in the list
            const profileNamesInList = profiles.map(p => p.name);
            for (const name of profileNames) {
              expect(profileNamesInList).toContain(name);
            }

            // Verify each profile has correct structure
            for (const profile of profiles) {
              expect(profile.name).toBeDefined();
              expect(profile.createdAt).toBeInstanceOf(Date);
              expect(Array.isArray(profile.chains)).toBe(true);
              expect(profile.chains.length).toBeGreaterThan(0);
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});
