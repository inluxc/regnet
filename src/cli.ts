#!/usr/bin/env node
/**
 * CLI Interface for Crypto Regnet Control System
 * Provides command-line interface for managing blockchain regnets
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { RegnetController } from './controller/RegnetController';
import { ConfigurationManager } from './config/ConfigurationManager';
import { LogManager } from './logging/LogManager';
import { ChainType, ChainConfig, BTCConfig, ETHConfig, CosmosConfig } from './types';
import * as path from 'path';
import * as os from 'os';

// For development, use project config directory; for production, use user home
const isDev = process.env.NODE_ENV !== 'production';
// Use current working directory as project root in dev mode
const configBaseDir = isDev ? process.cwd() : undefined;
const configManager = new ConfigurationManager(configBaseDir);

const program = new Command();
const controller = new RegnetController(configManager);
const logManager = new LogManager();

/**
 * Parse chain type from string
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
    case 'sol':
    case 'solana':
      return ChainType.SOLANA;
    default:
      throw new Error(`Unknown chain type: ${chain}. Valid options: btc, eth, cosmos, solana`);
  }
}

/**
 * Format network status for display
 */
function formatStatus(status: any): string {
  const lines: string[] = [];
  
  lines.push(chalk.bold(`\n${status.chainType.toUpperCase()} Network`));
  lines.push(chalk.gray('─'.repeat(50)));
  
  // Status with color
  let statusColor = chalk.gray;
  switch (status.status) {
    case 'running':
      statusColor = chalk.green;
      break;
    case 'starting':
      statusColor = chalk.yellow;
      break;
    case 'error':
      statusColor = chalk.red;
      break;
    case 'stopped':
      statusColor = chalk.gray;
      break;
  }
  lines.push(`Status: ${statusColor(status.status)}`);
  
  // Only show endpoints if the network is running
  if (status.status === 'running' && status.endpoints) {
    lines.push(`\nEndpoints:`);
    if (status.endpoints.rpc) {
      lines.push(`  RPC:  ${chalk.cyan(status.endpoints.rpc)}`);
    }
    if (status.endpoints.ws) {
      lines.push(`  WS:   ${chalk.cyan(status.endpoints.ws)}`);
    }
    if (status.endpoints.grpc) {
      lines.push(`  gRPC: ${chalk.cyan(status.endpoints.grpc)}`);
    }
    if (status.endpoints.api) {
      lines.push(`  API:  ${chalk.cyan(status.endpoints.api)}`);
    }
  }
  
  // Additional info
  if (status.blockHeight !== undefined) {
    lines.push(`Block Height: ${chalk.yellow(status.blockHeight)}`);
  }
  if (status.pid) {
    lines.push(`Process ID: ${status.pid}`);
  }
  if (status.uptime) {
    lines.push(`Uptime: ${Math.floor(status.uptime / 1000)}s`);
  }
  if (status.error) {
    lines.push(chalk.red(`Error: ${status.error}`));
  }
  
  return lines.join('\n');
}

// Configure CLI
program
  .name('regnet')
  .description('Unified management system for blockchain regression test networks')
  .version('1.0.0');

// Start command
program
  .command('start <chain>')
  .description('Start a blockchain regnet')
  .action(async (chain: string) => {
    try {
      const chainType = parseChainType(chain);
      console.log(chalk.blue(`Starting ${chainType} regnet...`));
      
      const networkInfo = await controller.startChain(chainType);
      
      console.log(chalk.green(`✓ ${chainType} regnet started successfully`));
      console.log(chalk.gray(`RPC endpoint: ${networkInfo.endpoints.rpc}`));
      if (networkInfo.endpoints.ws) {
        console.log(chalk.gray(`WS endpoint: ${networkInfo.endpoints.ws}`));
      }
      if (networkInfo.endpoints.grpc) {
        console.log(chalk.gray(`gRPC endpoint: ${networkInfo.endpoints.grpc}`));
      }
      if (networkInfo.endpoints.api) {
        console.log(chalk.gray(`API endpoint: ${networkInfo.endpoints.api}`));
      }
    } catch (error) {
      console.error(chalk.red(`✗ Failed to start ${chain}: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Stop command
program
  .command('stop <chain>')
  .description('Stop a running blockchain regnet')
  .action(async (chain: string) => {
    try {
      const chainType = parseChainType(chain);
      console.log(chalk.blue(`Stopping ${chainType} regnet...`));
      
      await controller.stopChain(chainType);
      
      console.log(chalk.green(`✓ ${chainType} regnet stopped successfully`));
    } catch (error) {
      console.error(chalk.red(`✗ Failed to stop ${chain}: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Start-all command
program
  .command('start-all')
  .description('Start all configured blockchain regnets')
  .action(async () => {
    try {
      console.log(chalk.blue('Starting all configured regnets...'));
      
      const results = await controller.startAll();
      
      let successCount = 0;
      let failCount = 0;
      
      for (const [chainType, result] of results.entries()) {
        if (result instanceof Error) {
          console.log(chalk.red(`✗ ${chainType}: ${result.message}`));
          failCount++;
        } else {
          console.log(chalk.green(`✓ ${chainType}: Started at ${result.endpoints.rpc}`));
          successCount++;
        }
      }
      
      console.log(chalk.bold(`\nSummary: ${chalk.green(successCount + ' succeeded')}, ${chalk.red(failCount + ' failed')}`));
      
      if (failCount > 0) {
        process.exit(1);
      }
    } catch (error) {
      console.error(chalk.red(`✗ Failed to start regnets: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Stop-all command
program
  .command('stop-all')
  .description('Stop all running blockchain regnets')
  .action(async () => {
    try {
      console.log(chalk.blue('Stopping all regnets...'));
      
      await controller.stopAll();
      
      console.log(chalk.green('✓ All regnets stopped successfully'));
    } catch (error) {
      console.error(chalk.red(`✗ Failed to stop regnets: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Reset command
program
  .command('reset <chain>')
  .description('Reset a blockchain regnet to initial state')
  .action(async (chain: string) => {
    try {
      const chainType = parseChainType(chain);
      console.log(chalk.yellow(`Resetting ${chainType} regnet...`));
      console.log(chalk.gray('This will delete all blockchain state data.'));
      
      await controller.resetChain(chainType);
      
      console.log(chalk.green(`✓ ${chainType} regnet reset successfully`));
    } catch (error) {
      console.error(chalk.red(`✗ Failed to reset ${chain}: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Status command
program
  .command('status [chain]')
  .description('Get status of blockchain regnets')
  .action(async (chain?: string) => {
    try {
      let statuses;
      
      if (chain) {
        const chainType = parseChainType(chain);
        statuses = await controller.getStatus(chainType);
      } else {
        statuses = await controller.getStatus();
      }
      
      if (statuses.length === 0) {
        console.log(chalk.yellow('No regnets configured'));
        return;
      }
      
      for (const status of statuses) {
        console.log(formatStatus(status));
      }
    } catch (error) {
      console.error(chalk.red(`✗ Failed to get status: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Config command
program
  .command('config <chain>')
  .description('View or edit configuration for a blockchain')
  .option('-s, --set <key=value>', 'Set a configuration value')
  .option('-v, --view', 'View current configuration')
  .action(async (chain: string, options: any) => {
    try {
      const chainType = parseChainType(chain);
      const configManager = new ConfigurationManager();
      
      if (options.view) {
        const config = configManager.loadConfig(chainType);
        if (!config) {
          console.log(chalk.yellow(`No configuration found for ${chainType}`));
          return;
        }
        console.log(chalk.bold(`\n${chainType.toUpperCase()} Configuration:`));
        console.log(chalk.gray('─'.repeat(50)));
        console.log(JSON.stringify(config, null, 2));
      } else {
        console.log(chalk.yellow('Configuration editing not yet implemented'));
        console.log(chalk.gray(`Edit configuration file at: ~/.crypto-regnet/config/${chainType}.json`));
      }
    } catch (error) {
      console.error(chalk.red(`✗ Failed to access config: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Logs command
program
  .command('logs <chain>')
  .description('View logs from a blockchain regnet')
  .option('-l, --level <level>', 'Filter by log level (info, warn, error, debug)')
  .option('-n, --lines <number>', 'Number of lines to show', '50')
  .action(async (chain: string, options: any) => {
    try {
      const chainType = parseChainType(chain);
      const limit = parseInt(options.lines, 10);
      
      const logs = await logManager.getLogsFromDisk(chainType, {
        level: options.level,
        limit: limit
      });
      
      if (logs.length === 0) {
        console.log(chalk.yellow(`No logs found for ${chainType}`));
        return;
      }
      
      console.log(chalk.bold(`\n${chainType.toUpperCase()} Logs (last ${logs.length} entries):`));
      console.log(chalk.gray('─'.repeat(50)));
      
      for (const log of logs) {
        // Colorize based on log level
        if (log.includes('[ERROR]')) {
          console.log(chalk.red(log));
        } else if (log.includes('[WARN]')) {
          console.log(chalk.yellow(log));
        } else if (log.includes('[INFO]')) {
          console.log(chalk.blue(log));
        } else {
          console.log(chalk.gray(log));
        }
      }
    } catch (error) {
      console.error(chalk.red(`✗ Failed to get logs: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Profile save command
program
  .command('profile save <name>')
  .description('Save current configurations as a profile')
  .action(async (name: string) => {
    try {
      console.log(chalk.blue(`Saving profile "${name}"...`));
      
      await controller.saveProfile(name);
      
      console.log(chalk.green(`✓ Profile "${name}" saved successfully`));
    } catch (error) {
      console.error(chalk.red(`✗ Failed to save profile: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Profile load command
program
  .command('profile load <name>')
  .description('Load configurations from a profile')
  .action(async (name: string) => {
    try {
      console.log(chalk.blue(`Loading profile "${name}"...`));
      
      await controller.loadProfile(name);
      
      console.log(chalk.green(`✓ Profile "${name}" loaded successfully`));
    } catch (error) {
      console.error(chalk.red(`✗ Failed to load profile: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Profile list command
program
  .command('profile list')
  .description('List all available configuration profiles')
  .action(async () => {
    try {
      const profiles = await controller.listProfiles();
      
      if (profiles.length === 0) {
        console.log(chalk.yellow('No profiles found'));
        return;
      }
      
      console.log(chalk.bold('\nAvailable Profiles:'));
      console.log(chalk.gray('─'.repeat(50)));
      
      for (const profile of profiles) {
        console.log(chalk.cyan(`\n${profile.name}`));
        console.log(chalk.gray(`  Created: ${profile.createdAt.toLocaleString()}`));
        console.log(chalk.gray(`  Chains: ${profile.chains.join(', ')}`));
      }
    } catch (error) {
      console.error(chalk.red(`✗ Failed to list profiles: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// Parse arguments
program.parse(process.argv);

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
