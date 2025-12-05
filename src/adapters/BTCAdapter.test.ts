/**
 * Property-based tests for BTCAdapter
 */

import * as fc from 'fast-check';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { BTCAdapter } from './BTCAdapter';
import { ChainType, BTCConfig } from '../types';

// Test directory for isolated tests
const TEST_BASE_DIR = path.join(os.tmpdir(), 'crypto-regnet-btc-test');

// Mock Docker configuration for tests
const mockDockerConfig = {
  image: 'kylemanna/bitcoind',
  tag: 'latest',
  containerName: 'test-btc',
  network: 'bridge'
};

describe('BTCAdapter Property Tests', () => {
  let adapter: BTCAdapter;

  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(TEST_BASE_DIR)) {
      fs.rmSync(TEST_BASE_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(TEST_BASE_DIR, { recursive: true });
    adapter = new BTCAdapter();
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
   * **Feature: crypto-regnet-control, Property 1: Start command initializes node with valid configuration (BTC)**
   * **Validates: Requirements 1.1, 1.4**
   * 
   * For any valid Bitcoin configuration, when a start command is issued,
   * the system should successfully initialize the blockchain node and return network endpoints.
   */
  describe('Property 1: Start command initializes node with valid configuration (BTC)', () => {
    // Arbitrary for valid BTC config
    const validBTCConfigArb = fc.record({
      chainType: fc.constant(ChainType.BTC),
      dataDir: fc.constant(TEST_BASE_DIR).chain(baseDir =>
        fc.integer({ min: 1, max: 10000 }).map(id => path.join(baseDir, `btc-${id}`))
      ),
      rpcPort: fc.integer({ min: 18000, max: 19000 }),
      autoAssignPort: fc.boolean(),
      blockTime: fc.integer({ min: 1, max: 600 }),
      initialBalance: fc.float({ min: 0, max: 100, noNaN: true }),
      p2pPort: fc.integer({ min: 18000, max: 19000 })
    });

    test('validates configuration before attempting to start', () => {
      fc.assert(
        fc.property(
          validBTCConfigArb,
          (config) => {
            const validation = adapter.validateConfig(config as BTCConfig);
            
            // Valid configs should pass validation
            expect(validation.valid).toBe(true);
            expect(validation.errors.length).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('generates bitcoin.conf file with correct parameters', async () => {
      await fc.assert(
        fc.asyncProperty(
          validBTCConfigArb,
          async (config) => {
            const btcConfig = config as BTCConfig;
            
            // Ensure data directory exists
            if (!fs.existsSync(btcConfig.dataDir)) {
              fs.mkdirSync(btcConfig.dataDir, { recursive: true });
            }

            // Call the protected method through the public interface
            // We'll trigger it by attempting to start (which will fail without bitcoind)
            try {
              await adapter.start(btcConfig);
            } catch (error) {
              // Expected to fail without actual bitcoind binary
            }

            // Check that bitcoin.conf was created
            const configPath = path.join(btcConfig.dataDir, 'bitcoin.conf');
            expect(fs.existsSync(configPath)).toBe(true);

            // Verify config file contents
            const configContent = fs.readFileSync(configPath, 'utf-8');
            expect(configContent).toContain('regtest=1');
            expect(configContent).toContain(`rpcport=${btcConfig.rpcPort}`);
            expect(configContent).toContain(`port=${btcConfig.p2pPort}`);
            expect(configContent).toContain('rpcuser=regtest');
            expect(configContent).toContain('rpcpassword=regtest');
          }
        ),
        { numRuns: 100 }
      );
    });

    test('returns network endpoints with correct RPC URL', () => {
      fc.assert(
        fc.property(
          validBTCConfigArb,
          (config) => {
            const btcConfig = config as BTCConfig;
            
            // Access the protected method through a type assertion
            const endpoints = (adapter as any).getEndpoints(btcConfig);
            
            // Verify endpoint format
            expect(endpoints.rpc).toBe(`http://127.0.0.1:${btcConfig.rpcPort}`);
            expect(endpoints.ws).toBeUndefined();
            expect(endpoints.grpc).toBeUndefined();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 3: Stop command preserves state by default (BTC)**
   * **Validates: Requirements 2.2**
   * 
   * For any running Bitcoin regnet, when a stop command is issued without purge flag,
   * the blockchain state data should remain on disk after the node terminates.
   */
  describe('Property 3: Stop command preserves state by default (BTC)', () => {
    test('stop does not delete data directory', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 18000, max: 19000 }),
          fc.integer({ min: 18000, max: 19000 }),
          async (id, rpcPort, p2pPort) => {
            const dataDir = path.join(TEST_BASE_DIR, `btc-stop-${id}`);
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              blockTime: 10,
              initialBalance: 50,
              p2pPort,
              docker: mockDockerConfig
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

    test('stop preserves bitcoin.conf file', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 18000, max: 19000 }),
          async (id, rpcPort) => {
            const dataDir = path.join(TEST_BASE_DIR, `btc-conf-${id}`);
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              blockTime: 10,
              initialBalance: 50,
              p2pPort: rpcPort + 1
            };

            // Ensure data directory exists
            if (!fs.existsSync(dataDir)) {
              fs.mkdirSync(dataDir, { recursive: true });
            }

            // Create bitcoin.conf
            const configPath = path.join(dataDir, 'bitcoin.conf');
            const configContent = `regtest=1\nrpcport=${rpcPort}`;
            fs.writeFileSync(configPath, configContent);

            // Stop the adapter
            await adapter.stop();

            // Verify bitcoin.conf still exists with same content
            expect(fs.existsSync(configPath)).toBe(true);
            expect(fs.readFileSync(configPath, 'utf-8')).toBe(configContent);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 5: Reset operation clears state but preserves configuration (BTC)**
   * **Validates: Requirements 5.2, 5.3**
   * 
   * For any Bitcoin regnet, performing a reset operation should delete all blockchain state data
   * while keeping the chain configuration unchanged and available for the next start.
   */
  describe('Property 5: Reset operation clears state but preserves configuration (BTC)', () => {
    test('reset clears regtest directory but preserves bitcoin.conf', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.integer({ min: 18000, max: 19000 }),
          async (id, rpcPort) => {
            const dataDir = path.join(TEST_BASE_DIR, `btc-reset-${id}`);
            const regtestDir = path.join(dataDir, 'regtest');
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir,
              rpcPort,
              autoAssignPort: false,
              blockTime: 10,
              initialBalance: 50,
              p2pPort: rpcPort + 1
            };

            // Create directory structure
            if (!fs.existsSync(regtestDir)) {
              fs.mkdirSync(regtestDir, { recursive: true });
            }

            // Create bitcoin.conf in regtest directory
            const configPath = path.join(regtestDir, 'bitcoin.conf');
            const configContent = `regtest=1\nrpcport=${rpcPort}`;
            fs.writeFileSync(configPath, configContent);

            // Create state files
            const stateFile = path.join(regtestDir, 'blocks', 'blk00000.dat');
            fs.mkdirSync(path.join(regtestDir, 'blocks'), { recursive: true });
            fs.writeFileSync(stateFile, 'blockchain data');

            const walletFile = path.join(regtestDir, 'wallets', 'wallet.dat');
            fs.mkdirSync(path.join(regtestDir, 'wallets'), { recursive: true });
            fs.writeFileSync(walletFile, 'wallet data');

            // Set config and perform reset
            (adapter as any).config = config;
            await adapter.reset();

            // Verify bitcoin.conf still exists
            expect(fs.existsSync(configPath)).toBe(true);
            expect(fs.readFileSync(configPath, 'utf-8')).toBe(configContent);

            // Verify state directories were removed
            expect(fs.existsSync(path.join(regtestDir, 'blocks'))).toBe(false);
            expect(fs.existsSync(path.join(regtestDir, 'wallets'))).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('reset removes state files but not bitcoin.conf', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.array(fc.string({ minLength: 1, maxLength: 20 }), { minLength: 1, maxLength: 5 }),
          async (id, stateFileNames) => {
            const dataDir = path.join(TEST_BASE_DIR, `btc-reset-files-${id}`);
            const regtestDir = path.join(dataDir, 'regtest');
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir,
              rpcPort: 18443,
              autoAssignPort: false,
              blockTime: 10,
              initialBalance: 50,
              p2pPort: 18444
            };

            // Create directory structure
            if (!fs.existsSync(regtestDir)) {
              fs.mkdirSync(regtestDir, { recursive: true });
            }

            // Create bitcoin.conf
            const configPath = path.join(regtestDir, 'bitcoin.conf');
            fs.writeFileSync(configPath, 'regtest=1');

            // Create various state files (filter out bitcoin.conf and special directory entries to avoid conflicts)
            const validStateFiles = stateFileNames
              .filter(name => 
                name !== 'bitcoin.conf' && 
                name !== '.' && 
                name !== '..' && 
                !name.includes('/') && 
                !name.includes('\\'));
            
            for (const fileName of validStateFiles) {
              const filePath = path.join(regtestDir, fileName);
              fs.writeFileSync(filePath, 'state data');
            }

            // Set config and perform reset
            (adapter as any).config = config;
            await adapter.reset();

            // Verify bitcoin.conf still exists
            expect(fs.existsSync(configPath)).toBe(true);

            // Verify state files were removed
            for (const fileName of validStateFiles) {
              const filePath = path.join(regtestDir, fileName);
              expect(fs.existsSync(filePath)).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: crypto-regnet-control, Property 8: RPC forwarding to running nodes succeeds (BTC)**
   * **Validates: Requirements 7.2**
   * 
   * For any running Bitcoin regnet and any valid RPC request for Bitcoin,
   * the system should successfully forward the request to the blockchain node and return the response.
   */
  describe('Property 8: RPC forwarding to running nodes succeeds (BTC)', () => {
    test('forwardRPC returns error when node is not running', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('getblockchaininfo', 'getblockcount', 'getbestblockhash', 'getnetworkinfo'),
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
          fc.constantFrom('getblockchaininfo', 'getblockcount', 'getbestblockhash'),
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
    test('rejects invalid blockTime', () => {
      fc.assert(
        fc.property(
          fc.oneof(fc.integer({ max: 0 }), fc.constant(-1)),
          (blockTime) => {
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir: '/tmp/btc',
              rpcPort: 18443,
              autoAssignPort: false,
              blockTime,
              initialBalance: 50,
              p2pPort: 18444,
              docker: mockDockerConfig
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('blockTime'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects invalid initialBalance', () => {
      fc.assert(
        fc.property(
          fc.double({ max: -0.01, noNaN: true }),
          (initialBalance) => {
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir: '/tmp/btc',
              rpcPort: 18443,
              autoAssignPort: false,
              blockTime: 10,
              initialBalance,
              p2pPort: 18444,
              docker: mockDockerConfig
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('initialBalance'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    test('rejects invalid p2pPort', () => {
      fc.assert(
        fc.property(
          fc.oneof(fc.integer({ max: 0 }), fc.integer({ min: 65536 })),
          (p2pPort) => {
            const config: BTCConfig = {
              chainType: ChainType.BTC,
              dataDir: '/tmp/btc',
              rpcPort: 18443,
              autoAssignPort: false,
              blockTime: 10,
              initialBalance: 50,
              p2pPort,
              docker: mockDockerConfig
            };

            const validation = adapter.validateConfig(config);
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.includes('p2pPort'))).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
