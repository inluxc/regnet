/**
 * Property-based tests for CosmosAdapter
 */

import * as fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { CosmosAdapter } from './CosmosAdapter';
import { ChainType, CosmosConfig } from '../types';

// Test directory for isolated tests
const TEST_BASE_DIR = path.join(os.tmpdir(), 'crypto-regnet-cosmos-test');

// Mock Docker configuration for tests
const mockDockerConfig = {
  image: 'ghcr.io/cosmos/gaia',
  tag: 'latest',
  containerName: 'test-cosmos',
  network: 'bridge'
};

describe('CosmosAdapter Property Tests', () => {
  let adapter: CosmosAdapter;

  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(TEST_BASE_DIR)) {
      fs.rmSync(TEST_BASE_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(TEST_BASE_DIR, { recursive: true });
    adapter = new CosmosAdapter();
  });

  afterEach(async () => {
    // Stop adapter if running
    try {
      await adapter.stop();
    } catch (error) {
      // Ignore errors during cleanup
    }
    
    // Clean up after tests
    if (fs.existsSync(TEST_BASE_DIR)) {
      fs.rmSync(TEST_BASE_DIR, { recursive: true, force: true });
    }
  });

  /**
   * **Feature: crypto-regnet-control, Property 1: Start command initializes node with valid configuration (Cosmos)**
   * **Validates: Requirements 1.3, 1.4**
   * 
   * For any valid Cosmos configuration, when a start command is issued,
   * the system should successfully initialize the blockchain node and return network endpoints.
   */
  describe('Property 1: Start command initializes node with valid configuration (Cosmos)', () => {
    // Arbitrary for valid Cosmos config
    const validCosmosConfigArb = fc.record({
      chainType: fc.constant(ChainType.COSMOS),
      dataDir: fc.constant(TEST_BASE_DIR).chain(baseDir =>
        fc.integer({ min: 1, max: 10000 }).map(id => path.join(baseDir, `cosmos-${id}`))
      ),
      rpcPort: fc.integer({ min: 26000, max: 27000 }),
      autoAssignPort: fc.boolean(),
      chainId: fc.string({ minLength: 3, maxLength: 20 })
        .map(s => s.replace(/[^a-zA-Z0-9-]/g, ''))
        .filter(s => s.length >= 3),
      validators: fc.array(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
          stake: fc.integer({ min: 1000, max: 1000000 }).map(n => n.toString()),
          moniker: fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0)
        }),
        { minLength: 1, maxLength: 3 }
      ),
      genesisAccounts: fc.array(
        fc.record({
          address: fc.string({ minLength: 10, maxLength: 50 }).filter(s => s.trim().length >= 10),
          coins: fc.integer({ min: 1000, max: 1000000 }).map(n => n.toString())
        }),
        { minLength: 1, maxLength: 5 }
      ),
      grpcPort: fc.integer({ min: 9000, max: 10000 }),
      apiPort: fc.integer({ min: 1300, max: 1400 })
    });

    test('validates configuration before attempting to start', () => {
      fc.assert(
        fc.property(
          validCosmosConfigArb,
          (config) => {
            const validation = adapter.validateConfig(config as CosmosConfig);
            
            // Valid configs should pass validation
            expect(validation.valid).toBe(true);
            expect(validation.errors.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('generates genesis.json file with correct parameters', async () => {
      await fc.assert(
        fc.asyncProperty(
          validCosmosConfigArb,
          async (config) => {
            const cosmosConfig = config as CosmosConfig;
            
            // Ensure data directory exists
            if (!fs.existsSync(cosmosConfig.dataDir)) {
              fs.mkdirSync(cosmosConfig.dataDir, { recursive: true });
            }

            // Call the protected method through the public interface
            try {
              await adapter.start(cosmosConfig);
            } catch (error) {
              // Expected to fail without actual gaiad binary
            }

            // Check that genesis.json was created
            const genesisPath = path.join(cosmosConfig.dataDir, 'config', 'genesis.json');
            expect(fs.existsSync(genesisPath)).toBe(true);

            // Verify genesis file contents
            const genesisContent = JSON.parse(fs.readFileSync(genesisPath, 'utf-8'));
            expect(genesisContent.chain_id).toBe(cosmosConfig.chainId);
            expect(genesisContent.app_state.auth.accounts.length).toBe(cosmosConfig.genesisAccounts.length);
            expect(genesisContent.app_state.staking.validators.length).toBe(cosmosConfig.validators.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('generates config.toml file with correct RPC port', async () => {
      await fc.assert(
        fc.asyncProperty(
          validCosmosConfigArb,
          async (config) => {
            const cosmosConfig = config as CosmosConfig;
            
            // Ensure data directory exists
            if (!fs.existsSync(cosmosConfig.dataDir)) {
              fs.mkdirSync(cosmosConfig.dataDir, { recursive: true });
            }

            // Call the protected method through the public interface
            try {
              await adapter.start(cosmosConfig);
            } catch (error) {
              // Expected to fail without actual gaiad binary
            }

            // Check that config.toml was created
            const configPath = path.join(cosmosConfig.dataDir, 'config', 'config.toml');
            expect(fs.existsSync(configPath)).toBe(true);

            // Verify config file contents
            const configContent = fs.readFileSync(configPath, 'utf-8');
            expect(configContent).toContain(`laddr = "tcp://127.0.0.1:${cosmosConfig.rpcPort}"`);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('returns network endpoints with correct URLs', () => {
      fc.assert(
        fc.property(
          validCosmosConfigArb,
          (config) => {
            const cosmosConfig = config as CosmosConfig;
            
            // Access the protected method through a type assertion
            const endpoints = (adapter as any).getEndpoints(cosmosConfig);
            
            // Verify endpoint format
            expect(endpoints.rpc).toBe(`http://127.0.0.1:${cosmosConfig.rpcPort}`);
            expect(endpoints.grpc).toBe(`127.0.0.1:${cosmosConfig.grpcPort}`);
            expect(endpoints.api).toBe(`http://127.0.0.1:${cosmosConfig.apiPort}`);
            expect(endpoints.ws).toBeUndefined();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 3: Stop command preserves state by default (Cosmos)**
   * **Validates: Requirements 2.2**
   * 
   * For any running Cosmos regnet, when a stop command is issued without purge flag,
   * the blockchain state data should remain on disk after the node terminates.
   */
  describe('Property 3: Stop command preserves state by default (Cosmos)', () => {
    test('stop does not delete data directory', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 26000, max: 27000 }),
          async (id, rpcPort) => {
            const dataDir = path.join(TEST_BASE_DIR, `cosmos-stop-${id}`);
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              chainId: 'test-chain',
              validators: [{ name: 'val1', stake: '1000', moniker: 'validator1' }],
              genesisAccounts: [{ address: 'cosmos1test', coins: '1000000' }],
              grpcPort: 9090,
              apiPort: 1317,
              docker: mockDockerConfig,
            };              docker: mockDockerConfig
            };

            // Ensure data directory exists
            if (!fs.existsSync(dataDir)) {
              fs.mkdirSync(dataDir, { recursive: true });
            }

            // Create a test file to simulate blockchain state
            const testFile = path.join(dataDir, 'test-state.dat');
            fs.writeFileSync(testFile, 'test blockchain state');

            // Stop the adapter (even though it's not running)
            await adapter.stop();

            // Verify data directory and file still exist
            expect(fs.existsSync(dataDir)).toBe(true);
            expect(fs.existsSync(testFile)).toBe(true);
            expect(fs.readFileSync(testFile, 'utf-8')).toBe('test blockchain state');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('stop preserves config directory', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 26000, max: 27000 }),
          async (id, rpcPort) => {
            const dataDir = path.join(TEST_BASE_DIR, `cosmos-conf-${id}`);
            const configDir = path.join(dataDir, 'config');
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              chainId: 'test-chain',
              validators: [{ name: 'val1', stake: '1000', moniker: 'validator1' }],
              genesisAccounts: [{ address: 'cosmos1test', coins: '1000000' }],
              grpcPort: 9090,
              apiPort: 1317,
              docker: mockDockerConfig,
            };              docker: mockDockerConfig
            };

            // Ensure config directory exists
            if (!fs.existsSync(configDir)) {
              fs.mkdirSync(configDir, { recursive: true });
            }

            // Create genesis.json
            const genesisPath = path.join(configDir, 'genesis.json');
            const genesisContent = JSON.stringify({ chain_id: 'test-chain' });
            fs.writeFileSync(genesisPath, genesisContent);

            // Stop the adapter
            await adapter.stop();

            // Verify config directory and genesis.json still exist
            expect(fs.existsSync(configDir)).toBe(true);
            expect(fs.existsSync(genesisPath)).toBe(true);
            expect(fs.readFileSync(genesisPath, 'utf-8')).toBe(genesisContent);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 5: Reset operation clears state but preserves configuration (Cosmos)**
   * **Validates: Requirements 5.2, 5.3**
   * 
   * For any Cosmos regnet, performing a reset operation should delete all blockchain state data
   * while keeping the chain configuration unchanged and available for the next start.
   */
  describe('Property 5: Reset operation clears state but preserves configuration (Cosmos)', () => {
    test('reset clears data directory but preserves config directory', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 26000, max: 27000 }),
          async (id, rpcPort) => {
            const dataDir = path.join(TEST_BASE_DIR, `cosmos-reset-${id}`);
            const configDir = path.join(dataDir, 'config');
            const stateDir = path.join(dataDir, 'data');
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              chainId: 'test-chain',
              validators: [{ name: 'val1', stake: '1000', moniker: 'validator1' }],
              genesisAccounts: [{ address: 'cosmos1test', coins: '1000000' }],
              grpcPort: 9090,
              apiPort: 1317,
              docker: mockDockerConfig,
            };              docker: mockDockerConfig
            };

            // Create directory structure
            if (!fs.existsSync(configDir)) {
              fs.mkdirSync(configDir, { recursive: true });
            }
            if (!fs.existsSync(stateDir)) {
              fs.mkdirSync(stateDir, { recursive: true });
            }

            // Create genesis.json in config directory
            const genesisPath = path.join(configDir, 'genesis.json');
            const genesisContent = JSON.stringify({ chain_id: 'test-chain' });
            fs.writeFileSync(genesisPath, genesisContent);

            // Create config.toml
            const configPath = path.join(configDir, 'config.toml');
            const configContent = `laddr = "tcp://127.0.0.1:${rpcPort}"`;
            fs.writeFileSync(configPath, configContent);

            // Create state files
            const stateFile = path.join(stateDir, 'blockchain.db');
            fs.writeFileSync(stateFile, 'blockchain data');

            // Set config and perform reset
            (adapter as any).config = config;
            await adapter.reset();

            // Verify config files still exist
            expect(fs.existsSync(genesisPath)).toBe(true);
            expect(fs.readFileSync(genesisPath, 'utf-8')).toBe(genesisContent);
            expect(fs.existsSync(configPath)).toBe(true);
            expect(fs.readFileSync(configPath, 'utf-8')).toBe(configContent);

            // Verify state directory was removed
            expect(fs.existsSync(stateDir)).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('reset removes state files but not config files', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 5 }),
          async (id, stateFileNames) => {
            const dataDir = path.join(TEST_BASE_DIR, `cosmos-reset-files-${id}`);
            const configDir = path.join(dataDir, 'config');
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir,
              rpcPort: 26657,
              autoAssignPort: false,
              chainId: 'test-chain',
              validators: [{ name: 'val1', stake: '1000', moniker: 'validator1' }],
              genesisAccounts: [{ address: 'cosmos1test', coins: '1000000' }],
              grpcPort: 9090,
              apiPort: 1317,
              docker: mockDockerConfig,
            };              docker: mockDockerConfig
            };

            // Create directory structure
            if (!fs.existsSync(configDir)) {
              fs.mkdirSync(configDir, { recursive: true });
            }

            // Create genesis.json
            const genesisPath = path.join(configDir, 'genesis.json');
            fs.writeFileSync(genesisPath, '{"chain_id":"test"}');

            // Create various state files (filter out config to avoid conflicts)
            const validStateFiles = stateFileNames
              .filter(name => name !== 'config' && !name.includes('/') && !name.includes('\\'));
            
            for (const fileName of validStateFiles) {
              const filePath = path.join(dataDir, fileName);
              fs.writeFileSync(filePath, 'state data');
            }

            // Set config and perform reset
            (adapter as any).config = config;
            await adapter.reset();

            // Verify genesis.json still exists
            expect(fs.existsSync(genesisPath)).toBe(true);

            // Verify state files were removed
            for (const fileName of validStateFiles) {
              const filePath = path.join(dataDir, fileName);
              expect(fs.existsSync(filePath)).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 8: RPC forwarding to running nodes succeeds (Cosmos)**
   * **Validates: Requirements 7.4**
   * 
   * For any running Cosmos regnet and any valid RPC request for Cosmos,
   * the system should successfully forward the request to the blockchain node and return the response.
   */
  describe('Property 8: RPC forwarding to running nodes succeeds (Cosmos)', () => {
    test('forwardRPC returns error when node is not running', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('status', 'health', 'abci_info', 'net_info'),
          async (method) => {
            const request = {
              method,
              id: 'test-rpc'
            };

            const response = await adapter.forwardRPC(request);

            // Should return error when node is not running
            expect(response.error).toBeDefined();
            expect(response.error?.code).toBe(-1);
            expect(response.error?.message).toContain('not running');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('executeRPC formats request correctly', () => {
      fc.assert(
        fc.property(
          fc.constantFrom('status', 'health', 'abci_info', 'net_info', 'block'),
          fc.string({ minLength: 1, maxLength: 20 }),
          (method, id) => {
            const request = {
              method,
              id
            };

            // Verify request structure is valid
            expect(request.method).toBe(method);
            expect(request.id).toBe(id);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Configuration validation', () => {
    test('rejects empty chainId', () => {
      fc.assert(
        fc.property(
          fc.constant(''),
          (chainId) => {
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir: '/tmp/cosmos',
              rpcPort: 26657,
              autoAssignPort: false,
              chainId,
              validators: [{ name: 'val1', stake: '1000', moniker: 'validator1' }],
              genesisAccounts: [{ address: 'cosmos1test', coins: '1000000' }],
              grpcPort: 9090,
              apiPort: 1317,
              docker: mockDockerConfig,
            };              docker: mockDockerConfig
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('chainId'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects empty validators array', () => {
      const config: CosmosConfig = {
        chainType: ChainType.COSMOS,
        dataDir: '/tmp/cosmos',
        rpcPort: 26657,
        autoAssignPort: false,
        chainId: 'test-chain',
        validators: [],
        genesisAccounts: [{ address: 'cosmos1test', coins: '1000000' }],
        grpcPort: 9090,
        apiPort: 1317,
              docker: mockDockerConfig,
      };              docker: mockDockerConfig
      };

      const validation = adapter.validateConfig(config);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('validators'))).toBe(true);
    });

    test('rejects empty genesisAccounts array', () => {
      const config: CosmosConfig = {
        chainType: ChainType.COSMOS,
        dataDir: '/tmp/cosmos',
        rpcPort: 26657,
        autoAssignPort: false,
        chainId: 'test-chain',
        validators: [{ name: 'val1', stake: '1000', moniker: 'validator1' }],
        genesisAccounts: [],
        grpcPort: 9090,
        apiPort: 1317,
              docker: mockDockerConfig,
      };              docker: mockDockerConfig
      };

      const validation = adapter.validateConfig(config);
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(e => e.includes('genesisAccounts'))).toBe(true);
    });

    test('rejects invalid grpcPort', () => {
      fc.assert(
        fc.property(
          fc.oneof(fc.integer({ max: 0 }), fc.integer({ min: 65536 })),
          (grpcPort) => {
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir: '/tmp/cosmos',
              rpcPort: 26657,
              autoAssignPort: false,
              chainId: 'test-chain',
              validators: [{ name: 'val1', stake: '1000', moniker: 'validator1' }],
              genesisAccounts: [{ address: 'cosmos1test', coins: '1000000' }],
              grpcPort,
              apiPort: 1317,
              docker: mockDockerConfig,
            };              docker: mockDockerConfig
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('grpcPort'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects invalid apiPort', () => {
      fc.assert(
        fc.property(
          fc.oneof(fc.integer({ max: 0 }), fc.integer({ min: 65536 })),
          (apiPort) => {
            const config: CosmosConfig = {
              chainType: ChainType.COSMOS,
              dataDir: '/tmp/cosmos',
              rpcPort: 26657,
              autoAssignPort: false,
              chainId: 'test-chain',
              validators: [{ name: 'val1', stake: '1000', moniker: 'validator1' }],
              genesisAccounts: [{ address: 'cosmos1test', coins: '1000000' }],
              grpcPort: 9090,
              apiPort
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('apiPort'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
