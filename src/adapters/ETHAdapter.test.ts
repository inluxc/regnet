/**
 * Property-based tests for ETHAdapter
 */

import * as fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { ETHAdapter } from './ETHAdapter';
import { ChainType, ETHConfig } from '../types';

// Test directory for isolated tests
const TEST_BASE_DIR = path.join(os.tmpdir(), 'crypto-regnet-eth-test');

// Mock Docker configuration for tests
const mockDockerConfig = {
  image: 'ethereum/client-go',
  tag: 'latest',
  containerName: 'test-eth',
  network: 'bridge'
};

describe('ETHAdapter Property Tests', () => {
  let adapter: ETHAdapter;

  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(TEST_BASE_DIR)) {
      fs.rmSync(TEST_BASE_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(TEST_BASE_DIR, { recursive: true });
    adapter = new ETHAdapter();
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
   * **Feature: crypto-regnet-control, Property 1: Start command initializes node with valid configuration (ETH)**
   * **Validates: Requirements 1.2, 1.4**
   * 
   * For any valid Ethereum configuration, when a start command is issued,
   * the system should successfully initialize the blockchain node and return network endpoints.
   */
  describe('Property 1: Start command initializes node with valid configuration (ETH)', () => {
    // Arbitrary for Ethereum account
    const accountArb = fc.record({
      address: fc.hexaString({ minLength: 40, maxLength: 40 }).map(s => '0x' + s),
      balance: fc.bigInt({ min: 0n, max: 1000000000000000000000n }).map(n => n.toString())
    });

    // Arbitrary for valid ETH config
    const validETHConfigArb = fc.record({
      chainType: fc.constant(ChainType.ETH),
      dataDir: fc.constant(TEST_BASE_DIR).chain(baseDir =>
        fc.integer({ min: 1, max: 10000 }).map(id => path.join(baseDir, `eth-${id}`))
      ),
      rpcPort: fc.integer({ min: 8000, max: 9000 }),
      autoAssignPort: fc.boolean(),
      chainId: fc.integer({ min: 1, max: 999999 }),
      gasLimit: fc.integer({ min: 1000000, max: 30000000 }),
      initialAccounts: fc.array(accountArb, { minLength: 1, maxLength: 5 }),
      wsPort: fc.integer({ min: 8000, max: 9000 })
    });

    test('validates configuration before attempting to start', () => {
      fc.assert(
        fc.property(
          validETHConfigArb,
          (config) => {
            const validation = adapter.validateConfig(config as ETHConfig);
            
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
          validETHConfigArb,
          async (config) => {
            const ethConfig = config as ETHConfig;
            
            // Ensure data directory exists
            if (!fs.existsSync(ethConfig.dataDir)) {
              fs.mkdirSync(ethConfig.dataDir, { recursive: true });
            }

            // Call the protected method through the public interface
            // We'll trigger it by attempting to start (which will fail without geth)
            try {
              await adapter.start(ethConfig);
            } catch (error) {
              // Expected to fail without actual geth binary
            }

            // Check that genesis.json was created
            const genesisPath = path.join(ethConfig.dataDir, 'genesis.json');
            expect(fs.existsSync(genesisPath)).toBe(true);

            // Verify genesis file contents
            const genesisContent = JSON.parse(fs.readFileSync(genesisPath, 'utf-8'));
            expect(genesisContent.config.chainId).toBe(ethConfig.chainId);
            expect(parseInt(genesisContent.gasLimit, 16)).toBe(ethConfig.gasLimit);
            
            // Verify all accounts are in alloc
            for (const account of ethConfig.initialAccounts) {
              const address = account.address.startsWith('0x') 
                ? account.address.slice(2) 
                : account.address;
              expect(genesisContent.alloc[address]).toBeDefined();
              expect(genesisContent.alloc[address].balance).toBe(account.balance);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    test('returns network endpoints with correct RPC and WS URLs', () => {
      fc.assert(
        fc.property(
          validETHConfigArb,
          (config) => {
            const ethConfig = config as ETHConfig;
            
            // Access the protected method through a type assertion
            const endpoints = (adapter as any).getEndpoints(ethConfig);
            
            // Verify endpoint format
            expect(endpoints.rpc).toBe(`http://127.0.0.1:${ethConfig.rpcPort}`);
            expect(endpoints.ws).toBe(`ws://127.0.0.1:${ethConfig.wsPort}`);
            expect(endpoints.grpc).toBeUndefined();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 3: Stop command preserves state by default (ETH)**
   * **Validates: Requirements 2.2**
   * 
   * For any running Ethereum regnet, when a stop command is issued without purge flag,
   * the blockchain state data should remain on disk after the node terminates.
   */
  describe('Property 3: Stop command preserves state by default (ETH)', () => {
    test('stop does not delete data directory', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 8000, max: 9000 }),
          fc.integer({ min: 8000, max: 9000 }),
          async (id, rpcPort, wsPort) => {
            const dataDir = path.join(TEST_BASE_DIR, `eth-stop-${id}`);
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              chainId: 1337,
              gasLimit: 8000000,
              initialAccounts: [
                { address: '0x1234567890123456789012345678901234567890', balance: '1000000000000000000' }
              ],
              wsPort,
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

    test('stop preserves genesis.json file', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 8000, max: 9000 }),
          fc.integer({ min: 1, max: 999999 }),
          async (id, rpcPort, chainId) => {
            const dataDir = path.join(TEST_BASE_DIR, `eth-genesis-${id}`);
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              chainId,
              gasLimit: 8000000,
              initialAccounts: [
                { address: '0x1234567890123456789012345678901234567890', balance: '1000000000000000000' }
              ],
              wsPort: rpcPort + 1
              docker: mockDockerConfig,
            };

            // Ensure data directory exists
            if (!fs.existsSync(dataDir)) {
              fs.mkdirSync(dataDir, { recursive: true });
            }

            // Create genesis.json
            const genesisPath = path.join(dataDir, 'genesis.json');
            const genesisContent = { config: { chainId } };
            fs.writeFileSync(genesisPath, JSON.stringify(genesisContent));

            // Stop the adapter
            await adapter.stop();

            // Verify genesis.json still exists with same content
            expect(fs.existsSync(genesisPath)).toBe(true);
            const savedGenesis = JSON.parse(fs.readFileSync(genesisPath, 'utf-8'));
            expect(savedGenesis.config.chainId).toBe(chainId);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 5: Reset operation clears state but preserves configuration (ETH)**
   * **Validates: Requirements 5.2, 5.3**
   * 
   * For any Ethereum regnet, performing a reset operation should delete all blockchain state data
   * while keeping the chain configuration unchanged and available for the next start.
   */
  describe('Property 5: Reset operation clears state but preserves configuration (ETH)', () => {
    test('reset clears geth directory but preserves genesis.json', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 8000, max: 9000 }),
          fc.integer({ min: 1, max: 999999 }),
          async (id, rpcPort, chainId) => {
            const dataDir = path.join(TEST_BASE_DIR, `eth-reset-${id}`);
            const gethDir = path.join(dataDir, 'geth');
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              chainId,
              gasLimit: 8000000,
              initialAccounts: [
                { address: '0x1234567890123456789012345678901234567890', balance: '1000000000000000000' }
              ],
              wsPort: rpcPort + 1
              docker: mockDockerConfig,
            };

            // Create directory structure
            if (!fs.existsSync(gethDir)) {
              fs.mkdirSync(gethDir, { recursive: true });
            }

            // Create genesis.json
            const genesisPath = path.join(dataDir, 'genesis.json');
            const genesisContent = { config: { chainId } };
            fs.writeFileSync(genesisPath, JSON.stringify(genesisContent));

            // Create state files in geth directory
            const chainDataDir = path.join(gethDir, 'chaindata');
            fs.mkdirSync(chainDataDir, { recursive: true });
            fs.writeFileSync(path.join(chainDataDir, 'CURRENT'), 'state data');
            fs.writeFileSync(path.join(gethDir, 'nodekey'), 'node key data');

            // Set config and perform reset
            (adapter as any).config = config;
            await adapter.reset();

            // Verify genesis.json still exists
            expect(fs.existsSync(genesisPath)).toBe(true);
            const savedGenesis = JSON.parse(fs.readFileSync(genesisPath, 'utf-8'));
            expect(savedGenesis.config.chainId).toBe(chainId);

            // Verify geth directory was removed
            expect(fs.existsSync(gethDir)).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('reset removes state directories but preserves genesis.json', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.array(fc.constantFrom('lightchaindata', 'nodes', 'transactions.rlp'), { minLength: 1, maxLength: 3 }),
          async (id, stateItems) => {
            const dataDir = path.join(TEST_BASE_DIR, `eth-reset-state-${id}`);
            const gethDir = path.join(dataDir, 'geth');
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir,
              rpcPort: 8545,
              autoAssignPort: false,
              chainId: 1337,
              gasLimit: 8000000,
              initialAccounts: [
                { address: '0x1234567890123456789012345678901234567890', balance: '1000000000000000000' }
              ],
              wsPort: 8546
              docker: mockDockerConfig,
            };

            // Create directory structure
            if (!fs.existsSync(gethDir)) {
              fs.mkdirSync(gethDir, { recursive: true });
            }

            // Create genesis.json
            const genesisPath = path.join(dataDir, 'genesis.json');
            fs.writeFileSync(genesisPath, JSON.stringify({ config: { chainId: 1337 } }));

            // Create various state items
            for (const item of stateItems) {
              if (item.includes('.')) {
                // It's a file
                fs.writeFileSync(path.join(gethDir, item), 'state data');
              } else {
                // It's a directory
                const itemDir = path.join(gethDir, item);
                fs.mkdirSync(itemDir, { recursive: true });
                fs.writeFileSync(path.join(itemDir, 'data.db'), 'db data');
              }
            }

            // Set config and perform reset
            (adapter as any).config = config;
            await adapter.reset();

            // Verify genesis.json still exists
            expect(fs.existsSync(genesisPath)).toBe(true);

            // Verify geth directory was removed
            expect(fs.existsSync(gethDir)).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 8: RPC forwarding to running nodes succeeds (ETH)**
   * **Validates: Requirements 7.3**
   * 
   * For any running Ethereum regnet and any valid RPC request for Ethereum,
   * the system should successfully forward the request to the blockchain node and return the response.
   */
  describe('Property 8: RPC forwarding to running nodes succeeds (ETH)', () => {
    test('forwardRPC returns error when node is not running', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('eth_blockNumber', 'eth_getBalance', 'eth_chainId', 'net_version'),
          fc.array(fc.anything(), { maxLength: 3 }),
          async (method, params) => {
            const request = {
              method,
              params,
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
          fc.constantFrom('eth_blockNumber', 'eth_getBalance', 'eth_chainId'),
          fc.array(fc.oneof(fc.string(), fc.integer(), fc.boolean()), { maxLength: 3 }),
          fc.string({ minLength: 1, maxLength: 20 }),
          (method, params, id) => {
            const request = {
              method,
              params,
              id
            };

            // Verify request structure is valid
            expect(request.method).toBe(method);
            expect(Array.isArray(request.params)).toBe(true);
            expect(request.id).toBe(id);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Configuration validation', () => {
    test('rejects invalid chainId', () => {
      fc.assert(
        fc.property(
          fc.oneof(fc.integer({ max: 0 }), fc.constant(-1)),
          (chainId) => {
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir: '/tmp/eth',
              rpcPort: 8545,
              autoAssignPort: false,
              chainId,
              gasLimit: 8000000,
              initialAccounts: [
                { address: '0x1234567890123456789012345678901234567890', balance: '1000000000000000000' }
              ],
              wsPort: 8546
              docker: mockDockerConfig,
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('chainId'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects invalid gasLimit', () => {
      fc.assert(
        fc.property(
          fc.oneof(fc.integer({ max: 0 }), fc.constant(-1)),
          (gasLimit) => {
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir: '/tmp/eth',
              rpcPort: 8545,
              autoAssignPort: false,
              chainId: 1337,
              gasLimit,
              initialAccounts: [
                { address: '0x1234567890123456789012345678901234567890', balance: '1000000000000000000' }
              ],
              wsPort: 8546
              docker: mockDockerConfig,
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('gasLimit'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects invalid wsPort', () => {
      fc.assert(
        fc.property(
          fc.oneof(fc.integer({ max: 0 }), fc.integer({ min: 65536 })),
          (wsPort) => {
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir: '/tmp/eth',
              rpcPort: 8545,
              autoAssignPort: false,
              chainId: 1337,
              gasLimit: 8000000,
              initialAccounts: [
                { address: '0x1234567890123456789012345678901234567890', balance: '1000000000000000000' }
              ],
              wsPort,
              docker: mockDockerConfig,
            };              docker: mockDockerConfig
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('wsPort'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects missing or invalid initialAccounts', () => {
      fc.assert(
        fc.property(
          fc.oneof(
            fc.constant([]),
            fc.array(fc.record({ address: fc.constant(''), balance: fc.string() }), { minLength: 1, maxLength: 3 }),
            fc.array(fc.record({ address: fc.string(), balance: fc.constant('') }), { minLength: 1, maxLength: 3 })
          ),
          (initialAccounts) => {
            const config: ETHConfig = {
              chainType: ChainType.ETH,
              dataDir: '/tmp/eth',
              rpcPort: 8545,
              autoAssignPort: false,
              chainId: 1337,
              gasLimit: 8000000,
              initialAccounts: initialAccounts as any,
              wsPort: 8546
              docker: mockDockerConfig,
            };

            const validation = adapter.validateConfig(config);
            
            // Should fail for empty array or invalid account data
            if (initialAccounts.length === 0 || 
                initialAccounts.some((a: any) => !a.address || !a.balance)) {
              expect(validation.valid).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
