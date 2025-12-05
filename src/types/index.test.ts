/**
 * Basic tests to verify testing framework setup
 */

import * as fc from 'fast-check';
import { ChainType, ValidationResult } from './index';

describe('Core Types', () => {
  describe('ChainType enum', () => {
    it('should have correct values', () => {
      expect(ChainType.BTC).toBe('btc');
      expect(ChainType.ETH).toBe('eth');
      expect(ChainType.COSMOS).toBe('cosmos');
    });
  });

  describe('ValidationResult', () => {
    it('should allow valid result structure', () => {
      const result: ValidationResult = {
        valid: true,
        errors: []
      };
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should allow invalid result with errors', () => {
      const result: ValidationResult = {
        valid: false,
        errors: ['Error 1', 'Error 2']
      };
      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(2);
    });
  });
});

describe('Property-Based Testing Setup', () => {
  it('should run property tests with fast-check', () => {
    fc.assert(
      fc.property(fc.integer(), (n) => {
        return n + 0 === n;
      }),
      { numRuns: 100 }
    );
  });

  it('should generate chain types', () => {
    const chainTypeArb = fc.constantFrom(
      ChainType.BTC,
      ChainType.ETH,
      ChainType.COSMOS
    );

    fc.assert(
      fc.property(chainTypeArb, (chainType) => {
        return Object.values(ChainType).includes(chainType);
      }),
      { numRuns: 100 }
    );
  });
});
