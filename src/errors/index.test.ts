/**
 * Tests for structured error types
 */

import {
  RegnetError,
  ValidationError,
  StartupError,
  RuntimeError,
  ResourceError,
  wrapError,
  isValidationError,
  isStartupError,
  isRuntimeError,
  isResourceError
} from './index';

describe('Structured Error Types', () => {
  describe('ValidationError', () => {
    it('should create validation error with context and suggestions', () => {
      const error = new ValidationError(
        'Invalid port',
        { port: -1 },
        ['Use a port between 1 and 65535']
      );

      expect(error.message).toBe('Invalid port');
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.context.port).toBe(-1);
      expect(error.suggestions).toHaveLength(1);
      expect(error.name).toBe('ValidationError');
    });

    it('should create invalid config error', () => {
      const error = ValidationError.invalidConfig('btc', ['port is required'], { chainType: 'btc' });
      
      expect(error.message).toContain('Invalid configuration for btc');
      expect(error.context.chainType).toBe('btc');
      expect(error.suggestions.length).toBeGreaterThan(0);
    });

    it('should create invalid port error', () => {
      const error = ValidationError.invalidPort(70000, 'eth');
      
      expect(error.message).toContain('70000');
      expect(error.context.port).toBe(70000);
      expect(error.context.chainType).toBe('eth');
    });

    it('should create missing config error', () => {
      const error = ValidationError.missingConfig('cosmos');
      
      expect(error.message).toContain('cosmos');
      expect(error.suggestions.length).toBeGreaterThan(0);
    });
  });

  describe('StartupError', () => {
    it('should create process spawn failed error', () => {
      const originalError = new Error('Command not found');
      const error = StartupError.processSpawnFailed('btc', 'bitcoind', originalError);
      
      expect(error.message).toContain('btc');
      expect(error.context.command).toBe('bitcoind');
      expect(error.suggestions.length).toBeGreaterThan(0);
    });

    it('should create startup timeout error', () => {
      const error = StartupError.startupTimeout('eth', 30000);
      
      expect(error.message).toContain('30000');
      expect(error.context.timeoutMs).toBe(30000);
    });

    it('should create already running error', () => {
      const error = StartupError.alreadyRunning('cosmos', 12345);
      
      expect(error.message).toContain('already running');
      expect(error.context.pid).toBe(12345);
    });
  });

  describe('RuntimeError', () => {
    it('should create unexpected exit error', () => {
      const error = RuntimeError.unexpectedExit('btc', 1, 'SIGTERM');
      
      expect(error.message).toContain('exited unexpectedly');
      expect(error.context.exitCode).toBe(1);
      expect(error.context.signal).toBe('SIGTERM');
    });

    it('should create RPC failed error', () => {
      const originalError = new Error('Connection refused');
      const error = RuntimeError.rpcFailed('eth', 'eth_blockNumber', originalError);
      
      expect(error.message).toContain('eth_blockNumber');
      expect(error.context.method).toBe('eth_blockNumber');
    });

    it('should create node not running error', () => {
      const error = RuntimeError.nodeNotRunning('cosmos');
      
      expect(error.message).toContain('not running');
      expect(error.context.chainType).toBe('cosmos');
    });

    it('should create health check failed error', () => {
      const error = RuntimeError.healthCheckFailed('btc', 'process not found');
      
      expect(error.message).toContain('health check failed');
      expect(error.context.reason).toBe('process not found');
    });
  });

  describe('ResourceError', () => {
    it('should create port in use error', () => {
      const error = ResourceError.portInUse(8545, 'eth');
      
      expect(error.message).toContain('8545');
      expect(error.context.port).toBe(8545);
      expect(error.suggestions.length).toBeGreaterThan(0);
    });

    it('should create insufficient disk space error', () => {
      const error = ResourceError.insufficientDiskSpace(1000000, 500000, '/tmp/data');
      
      expect(error.message).toContain('Insufficient disk space');
      expect(error.context.required).toBe(1000000);
      expect(error.context.available).toBe(500000);
    });

    it('should create permission denied error', () => {
      const error = ResourceError.permissionDenied('/etc/config', 'write');
      
      expect(error.message).toContain('Permission denied');
      expect(error.context.path).toBe('/etc/config');
      expect(error.context.operation).toBe('write');
    });

    it('should create binary not found error', () => {
      const error = ResourceError.binaryNotFound('bitcoind', 'btc');
      
      expect(error.message).toContain('bitcoind');
      expect(error.context.binary).toBe('bitcoind');
      expect(error.context.chainType).toBe('btc');
    });

    it('should create no available ports error', () => {
      const error = ResourceError.noAvailablePorts(8000, 8100);
      
      expect(error.message).toContain('8000-8100');
      expect(error.context.startPort).toBe(8000);
      expect(error.context.endPort).toBe(8100);
    });
  });

  describe('Error formatting', () => {
    it('should format error with context and suggestions', () => {
      const error = new ValidationError(
        'Test error',
        { key: 'value' },
        ['Suggestion 1', 'Suggestion 2']
      );

      const formatted = error.toFormattedString();
      
      expect(formatted).toContain('ValidationError');
      expect(formatted).toContain('Test error');
      expect(formatted).toContain('Context:');
      expect(formatted).toContain('key');
      expect(formatted).toContain('Suggestions:');
      expect(formatted).toContain('Suggestion 1');
    });
  });

  describe('Error wrapping', () => {
    it('should wrap RegnetError as-is', () => {
      const original = new ValidationError('Test');
      const wrapped = wrapError(original, 'Default message');
      
      expect(wrapped).toBe(original);
    });

    it('should wrap standard Error', () => {
      const original = new Error('Standard error');
      const wrapped = wrapError(original, 'Default message');
      
      expect(wrapped).toBeInstanceOf(RuntimeError);
      expect(wrapped.message).toBe('Standard error');
    });

    it('should wrap unknown error', () => {
      const wrapped = wrapError('string error', 'Default message');
      
      expect(wrapped).toBeInstanceOf(RuntimeError);
      expect(wrapped.message).toBe('Default message');
    });
  });

  describe('Type guards', () => {
    it('should identify ValidationError', () => {
      const error = new ValidationError('Test');
      expect(isValidationError(error)).toBe(true);
      expect(isStartupError(error)).toBe(false);
      expect(isRuntimeError(error)).toBe(false);
      expect(isResourceError(error)).toBe(false);
    });

    it('should identify StartupError', () => {
      const error = StartupError.startupTimeout('btc', 1000);
      expect(isValidationError(error)).toBe(false);
      expect(isStartupError(error)).toBe(true);
      expect(isRuntimeError(error)).toBe(false);
      expect(isResourceError(error)).toBe(false);
    });

    it('should identify RuntimeError', () => {
      const error = RuntimeError.nodeNotRunning('eth');
      expect(isValidationError(error)).toBe(false);
      expect(isStartupError(error)).toBe(false);
      expect(isRuntimeError(error)).toBe(true);
      expect(isResourceError(error)).toBe(false);
    });

    it('should identify ResourceError', () => {
      const error = ResourceError.portInUse(8545);
      expect(isValidationError(error)).toBe(false);
      expect(isStartupError(error)).toBe(false);
      expect(isRuntimeError(error)).toBe(false);
      expect(isResourceError(error)).toBe(true);
    });

    it('should return false for non-RegnetError', () => {
      const error = new Error('Standard error');
      expect(isValidationError(error)).toBe(false);
      expect(isStartupError(error)).toBe(false);
      expect(isRuntimeError(error)).toBe(false);
      expect(isResourceError(error)).toBe(false);
    });
  });
});
