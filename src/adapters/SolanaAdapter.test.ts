/**
 * Tests for SolanaAdapter
 */

import { SolanaAdapter } from './SolanaAdapter';
import { ChainType } from '../types';

describe('SolanaAdapter', () => {
  let adapter: SolanaAdapter;

  beforeEach(() => {
    adapter = new SolanaAdapter();
  });

  describe('validateConfig', () => {
    it('should validate a valid Solana configuration', () => {
      const config = {
        chainType: ChainType.SOLANA as ChainType.SOLANA,
        dataDir: '/tmp/solana-test',
        rpcPort: 8899,
        wsPort: 8900,
        autoAssignPort: true,
        initialAccounts: [
          {
            pubkey: '11111111111111111111111111111111',
            lamports: 1000000000
          }
        ],
        docker: {
          image: 'solanalabs/solana',
          tag: 'stable',
          containerName: 'test-solana'
        }
      };

      const result = adapter.validateConfig(config);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject invalid wsPort', () => {
      const config = {
        chainType: ChainType.SOLANA as ChainType.SOLANA,
        dataDir: '/tmp/solana-test',
        rpcPort: 8899,
        wsPort: 99999,
        autoAssignPort: true,
        initialAccounts: [],
        docker: {
          image: 'solanalabs/solana',
          tag: 'stable'
        }
      };

      const result = adapter.validateConfig(config);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('wsPort must be between 1 and 65535');
    });

    it('should reject invalid initialAccounts', () => {
      const config = {
        chainType: ChainType.SOLANA as ChainType.SOLANA,
        dataDir: '/tmp/solana-test',
        rpcPort: 8899,
        wsPort: 8900,
        autoAssignPort: true,
        initialAccounts: [
          {
            pubkey: '',
            lamports: -100
          }
        ],
        docker: {
          image: 'solanalabs/solana',
          tag: 'stable'
        }
      };

      const result = adapter.validateConfig(config);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject invalid slotsPerEpoch', () => {
      const config = {
        chainType: ChainType.SOLANA as ChainType.SOLANA,
        dataDir: '/tmp/solana-test',
        rpcPort: 8899,
        wsPort: 8900,
        autoAssignPort: true,
        slotsPerEpoch: -10,
        initialAccounts: [],
        docker: {
          image: 'solanalabs/solana',
          tag: 'stable'
        }
      };

      const result = adapter.validateConfig(config);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('slotsPerEpoch must be a positive number');
    });
  });
});
