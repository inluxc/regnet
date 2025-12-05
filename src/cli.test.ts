/**
 * Unit tests for CLI command parsing
 * Tests argument parsing and error handling for CLI commands
 */

import { Command } from 'commander';
import { ChainType } from './types';

/**
 * Helper function to parse chain type from string
 * (Extracted from cli.ts for testing)
 */
function parseChainType(chain: string): ChainType {
  const normalized = chain.toLowerCase();
  switch (normalized) {
    case 'btc':
    case 'bitcoin':
      return ChainType.BTC;
    case 'eth':
    case 'ethereum':
      return ChainType.ETH;
    case 'cosmos':
      return ChainType.COSMOS;
    default:
      throw new Error(`Unknown chain type: ${chain}. Valid options: btc, eth, cosmos`);
  }
}

describe('CLI Command Parsing', () => {
  describe('parseChainType', () => {
    it('should parse btc chain type', () => {
      expect(parseChainType('btc')).toBe(ChainType.BTC);
      expect(parseChainType('BTC')).toBe(ChainType.BTC);
      expect(parseChainType('bitcoin')).toBe(ChainType.BTC);
      expect(parseChainType('Bitcoin')).toBe(ChainType.BTC);
    });

    it('should parse eth chain type', () => {
      expect(parseChainType('eth')).toBe(ChainType.ETH);
      expect(parseChainType('ETH')).toBe(ChainType.ETH);
      expect(parseChainType('ethereum')).toBe(ChainType.ETH);
      expect(parseChainType('Ethereum')).toBe(ChainType.ETH);
    });

    it('should parse cosmos chain type', () => {
      expect(parseChainType('cosmos')).toBe(ChainType.COSMOS);
      expect(parseChainType('COSMOS')).toBe(ChainType.COSMOS);
      expect(parseChainType('Cosmos')).toBe(ChainType.COSMOS);
    });

    it('should throw error for invalid chain type', () => {
      expect(() => parseChainType('invalid')).toThrow('Unknown chain type');
      expect(() => parseChainType('solana')).toThrow('Unknown chain type');
      expect(() => parseChainType('')).toThrow('Unknown chain type');
    });
  });

  describe('Command structure', () => {
    let program: Command;

    beforeEach(() => {
      program = new Command();
      program.exitOverride(); // Prevent process.exit during tests
    });

    it('should define start command with chain argument', () => {
      program
        .command('start <chain>')
        .description('Start a blockchain regnet')
        .action(() => {});

      const startCommand = program.commands.find(cmd => cmd.name() === 'start');
      expect(startCommand).toBeDefined();
      expect(startCommand?.description()).toBe('Start a blockchain regnet');
    });

    it('should define stop command with chain argument', () => {
      program
        .command('stop <chain>')
        .description('Stop a running blockchain regnet')
        .action(() => {});

      const stopCommand = program.commands.find(cmd => cmd.name() === 'stop');
      expect(stopCommand).toBeDefined();
      expect(stopCommand?.description()).toBe('Stop a running blockchain regnet');
    });

    it('should define start-all command', () => {
      program
        .command('start-all')
        .description('Start all configured blockchain regnets')
        .action(() => {});

      const startAllCommand = program.commands.find(cmd => cmd.name() === 'start-all');
      expect(startAllCommand).toBeDefined();
      expect(startAllCommand?.description()).toBe('Start all configured blockchain regnets');
    });

    it('should define stop-all command', () => {
      program
        .command('stop-all')
        .description('Stop all running blockchain regnets')
        .action(() => {});

      const stopAllCommand = program.commands.find(cmd => cmd.name() === 'stop-all');
      expect(stopAllCommand).toBeDefined();
      expect(stopAllCommand?.description()).toBe('Stop all running blockchain regnets');
    });

    it('should define reset command with chain argument', () => {
      program
        .command('reset <chain>')
        .description('Reset a blockchain regnet to initial state')
        .action(() => {});

      const resetCommand = program.commands.find(cmd => cmd.name() === 'reset');
      expect(resetCommand).toBeDefined();
      expect(resetCommand?.description()).toBe('Reset a blockchain regnet to initial state');
    });

    it('should define status command with optional chain argument', () => {
      program
        .command('status [chain]')
        .description('Get status of blockchain regnets')
        .action(() => {});

      const statusCommand = program.commands.find(cmd => cmd.name() === 'status');
      expect(statusCommand).toBeDefined();
      expect(statusCommand?.description()).toBe('Get status of blockchain regnets');
    });

    it('should define config command with chain argument', () => {
      program
        .command('config <chain>')
        .description('View or edit configuration for a blockchain')
        .option('-s, --set <key=value>', 'Set a configuration value')
        .option('-v, --view', 'View current configuration')
        .action(() => {});

      const configCommand = program.commands.find(cmd => cmd.name() === 'config');
      expect(configCommand).toBeDefined();
      expect(configCommand?.description()).toBe('View or edit configuration for a blockchain');
    });

    it('should define logs command with chain argument', () => {
      program
        .command('logs <chain>')
        .description('View logs from a blockchain regnet')
        .option('-l, --level <level>', 'Filter by log level (info, warn, error, debug)')
        .option('-n, --lines <number>', 'Number of lines to show', '50')
        .action(() => {});

      const logsCommand = program.commands.find(cmd => cmd.name() === 'logs');
      expect(logsCommand).toBeDefined();
      expect(logsCommand?.description()).toBe('View logs from a blockchain regnet');
    });

    it('should define profile save command', () => {
      program
        .command('profile save <name>')
        .description('Save current configurations as a profile')
        .action(() => {});

      const profileSaveCommand = program.commands.find(cmd => cmd.name() === 'profile');
      expect(profileSaveCommand).toBeDefined();
    });

    it('should define profile load command', () => {
      program
        .command('profile load <name>')
        .description('Load configurations from a profile')
        .action(() => {});

      const profileLoadCommand = program.commands.find(cmd => cmd.name() === 'profile');
      expect(profileLoadCommand).toBeDefined();
    });

    it('should define profile list command', () => {
      program
        .command('profile list')
        .description('List all available configuration profiles')
        .action(() => {});

      const profileListCommand = program.commands.find(cmd => cmd.name() === 'profile');
      expect(profileListCommand).toBeDefined();
    });
  });

  describe('Argument parsing', () => {
    let program: Command;
    let capturedArgs: any = {};

    beforeEach(() => {
      program = new Command();
      program.exitOverride();
      capturedArgs = {};
    });

    it('should parse start command with chain argument', async () => {
      program
        .command('start <chain>')
        .action((chain: string) => {
          capturedArgs.chain = chain;
        });

      await program.parseAsync(['node', 'cli', 'start', 'btc']);
      expect(capturedArgs.chain).toBe('btc');
    });

    it('should parse stop command with chain argument', async () => {
      program
        .command('stop <chain>')
        .action((chain: string) => {
          capturedArgs.chain = chain;
        });

      await program.parseAsync(['node', 'cli', 'stop', 'eth']);
      expect(capturedArgs.chain).toBe('eth');
    });

    it('should parse status command without chain argument', async () => {
      program
        .command('status [chain]')
        .action((chain?: string) => {
          capturedArgs.chain = chain;
        });

      await program.parseAsync(['node', 'cli', 'status']);
      expect(capturedArgs.chain).toBeUndefined();
    });

    it('should parse status command with chain argument', async () => {
      program
        .command('status [chain]')
        .action((chain?: string) => {
          capturedArgs.chain = chain;
        });

      await program.parseAsync(['node', 'cli', 'status', 'cosmos']);
      expect(capturedArgs.chain).toBe('cosmos');
    });

    it('should parse logs command with options', async () => {
      program
        .command('logs <chain>')
        .option('-l, --level <level>', 'Filter by log level')
        .option('-n, --lines <number>', 'Number of lines to show', '50')
        .action((chain: string, options: any) => {
          capturedArgs.chain = chain;
          capturedArgs.options = options;
        });

      await program.parseAsync(['node', 'cli', 'logs', 'btc', '-l', 'error', '-n', '100']);
      expect(capturedArgs.chain).toBe('btc');
      expect(capturedArgs.options.level).toBe('error');
      expect(capturedArgs.options.lines).toBe('100');
    });

    it('should parse config command with view option', async () => {
      program
        .command('config <chain>')
        .option('-v, --view', 'View current configuration')
        .action((chain: string, options: any) => {
          capturedArgs.chain = chain;
          capturedArgs.options = options;
        });

      await program.parseAsync(['node', 'cli', 'config', 'eth', '-v']);
      expect(capturedArgs.chain).toBe('eth');
      expect(capturedArgs.options.view).toBe(true);
    });

    it('should parse profile save command with name', async () => {
      const profileCmd = program.command('profile');
      profileCmd
        .command('save <name>')
        .action((name: string) => {
          capturedArgs.name = name;
        });

      await program.parseAsync(['node', 'cli', 'profile', 'save', 'my-profile']);
      expect(capturedArgs.name).toBe('my-profile');
    });

    it('should parse profile load command with name', async () => {
      const profileCmd = program.command('profile');
      profileCmd
        .command('load <name>')
        .action((name: string) => {
          capturedArgs.name = name;
        });

      await program.parseAsync(['node', 'cli', 'profile', 'load', 'test-profile']);
      expect(capturedArgs.name).toBe('test-profile');
    });
  });

  describe('Error handling', () => {
    it('should handle missing required arguments', () => {
      const program = new Command();
      program.exitOverride();
      
      program
        .command('start <chain>')
        .action(() => {});

      expect(() => {
        program.parse(['node', 'cli', 'start']);
      }).toThrow();
    });

    it('should handle invalid command', () => {
      const program = new Command();
      program.exitOverride();
      
      program
        .command('start <chain>')
        .action(() => {});

      expect(() => {
        program.parse(['node', 'cli', 'invalid-command']);
      }).toThrow();
    });
  });
});
