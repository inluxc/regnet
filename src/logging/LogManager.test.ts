/**
 * Unit tests for LogManager
 * Tests log filtering by level and time range
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { LogManager } from './LogManager';

const TEST_LOG_DIR = path.join(os.tmpdir(), 'crypto-regnet-log-test');

describe('LogManager', () => {
  let logManager: LogManager;

  beforeEach(() => {
    // Clean up test directory
    if (fs.existsSync(TEST_LOG_DIR)) {
      fs.rmSync(TEST_LOG_DIR, { recursive: true, force: true });
    }
    
    logManager = new LogManager({
      logDir: TEST_LOG_DIR,
      maxFileSize: 1024 * 1024, // 1MB for tests
      maxFiles: 3,
      inMemoryLimit: 100
    });
  });

  afterEach(() => {
    // Clean up after tests
    if (fs.existsSync(TEST_LOG_DIR)) {
      fs.rmSync(TEST_LOG_DIR, { recursive: true, force: true });
    }
  });

  describe('Log filtering by level', () => {
    test('filters info level logs', () => {
      // Add logs of different levels
      logManager.addLog('info', 'Info message 1');
      logManager.addLog('warn', 'Warning message');
      logManager.addLog('info', 'Info message 2');
      logManager.addLog('error', 'Error message');
      logManager.addLog('info', 'Info message 3');

      const infoLogs = logManager.getLogs({ level: 'info' });

      expect(infoLogs.length).toBe(3);
      expect(infoLogs[0]).toContain('Info message 1');
      expect(infoLogs[1]).toContain('Info message 2');
      expect(infoLogs[2]).toContain('Info message 3');
      expect(infoLogs.every(log => log.includes('[INFO]'))).toBe(true);
    });

    test('filters warn level logs', () => {
      logManager.addLog('info', 'Info message');
      logManager.addLog('warn', 'Warning message 1');
      logManager.addLog('warn', 'Warning message 2');
      logManager.addLog('error', 'Error message');

      const warnLogs = logManager.getLogs({ level: 'warn' });

      expect(warnLogs.length).toBe(2);
      expect(warnLogs[0]).toContain('Warning message 1');
      expect(warnLogs[1]).toContain('Warning message 2');
      expect(warnLogs.every(log => log.includes('[WARN]'))).toBe(true);
    });

    test('filters error level logs', () => {
      logManager.addLog('info', 'Info message');
      logManager.addLog('error', 'Error message 1');
      logManager.addLog('warn', 'Warning message');
      logManager.addLog('error', 'Error message 2');
      logManager.addLog('error', 'Error message 3');

      const errorLogs = logManager.getLogs({ level: 'error' });

      expect(errorLogs.length).toBe(3);
      expect(errorLogs[0]).toContain('Error message 1');
      expect(errorLogs[1]).toContain('Error message 2');
      expect(errorLogs[2]).toContain('Error message 3');
      expect(errorLogs.every(log => log.includes('[ERROR]'))).toBe(true);
    });

    test('filters debug level logs', () => {
      logManager.addLog('debug', 'Debug message 1');
      logManager.addLog('info', 'Info message');
      logManager.addLog('debug', 'Debug message 2');

      const debugLogs = logManager.getLogs({ level: 'debug' });

      expect(debugLogs.length).toBe(2);
      expect(debugLogs[0]).toContain('Debug message 1');
      expect(debugLogs[1]).toContain('Debug message 2');
      expect(debugLogs.every(log => log.includes('[DEBUG]'))).toBe(true);
    });

    test('returns empty array when no logs match level filter', () => {
      logManager.addLog('info', 'Info message');
      logManager.addLog('warn', 'Warning message');

      const errorLogs = logManager.getLogs({ level: 'error' });

      expect(errorLogs.length).toBe(0);
    });

    test('returns all logs when no level filter is specified', () => {
      logManager.addLog('info', 'Info message');
      logManager.addLog('warn', 'Warning message');
      logManager.addLog('error', 'Error message');
      logManager.addLog('debug', 'Debug message');

      const allLogs = logManager.getLogs();

      expect(allLogs.length).toBe(4);
    });
  });

  describe('Log filtering by time range', () => {
    test('filters logs by start time', () => {
      const startTime = new Date();
      
      logManager.addLog('info', 'Message before');
      
      // Wait a bit to ensure different timestamps
      const afterStartTime = new Date(startTime.getTime() + 100);
      
      // Manually add logs with specific timestamps for testing
      (logManager as any).logs.push({
        timestamp: afterStartTime,
        level: 'info',
        message: 'Message after'
      });

      const filteredLogs = logManager.getLogs({ startTime: afterStartTime });

      expect(filteredLogs.length).toBe(1);
      expect(filteredLogs[0]).toContain('Message after');
    });

    test('filters logs by end time', () => {
      const endTime = new Date(Date.now() + 1000);
      
      logManager.addLog('info', 'Message 1');
      logManager.addLog('info', 'Message 2');
      
      // Add a log with timestamp after endTime
      (logManager as any).logs.push({
        timestamp: new Date(endTime.getTime() + 1000),
        level: 'info',
        message: 'Message after end'
      });

      const filteredLogs = logManager.getLogs({ endTime });

      expect(filteredLogs.length).toBe(2);
      expect(filteredLogs[0]).toContain('Message 1');
      expect(filteredLogs[1]).toContain('Message 2');
    });

    test('filters logs by both start and end time', () => {
      const baseTime = new Date();
      
      // Add logs with specific timestamps
      (logManager as any).logs = [
        {
          timestamp: new Date(baseTime.getTime() - 2000),
          level: 'info',
          message: 'Too early'
        },
        {
          timestamp: new Date(baseTime.getTime()),
          level: 'info',
          message: 'In range 1'
        },
        {
          timestamp: new Date(baseTime.getTime() + 500),
          level: 'info',
          message: 'In range 2'
        },
        {
          timestamp: new Date(baseTime.getTime() + 2000),
          level: 'info',
          message: 'Too late'
        }
      ];

      const startTime = new Date(baseTime.getTime() - 100);
      const endTime = new Date(baseTime.getTime() + 1000);
      
      const filteredLogs = logManager.getLogs({ startTime, endTime });

      expect(filteredLogs.length).toBe(2);
      expect(filteredLogs[0]).toContain('In range 1');
      expect(filteredLogs[1]).toContain('In range 2');
    });

    test('returns empty array when no logs in time range', () => {
      logManager.addLog('info', 'Message 1');
      
      const futureStart = new Date(Date.now() + 10000);
      const futureEnd = new Date(Date.now() + 20000);
      
      const filteredLogs = logManager.getLogs({ startTime: futureStart, endTime: futureEnd });

      expect(filteredLogs.length).toBe(0);
    });
  });

  describe('Combined filtering', () => {
    test('filters by both level and time range', () => {
      const baseTime = new Date();
      
      // Add logs with specific timestamps and levels
      (logManager as any).logs = [
        {
          timestamp: new Date(baseTime.getTime()),
          level: 'info',
          message: 'Info in range'
        },
        {
          timestamp: new Date(baseTime.getTime() + 100),
          level: 'error',
          message: 'Error in range'
        },
        {
          timestamp: new Date(baseTime.getTime() + 200),
          level: 'info',
          message: 'Info in range 2'
        },
        {
          timestamp: new Date(baseTime.getTime() + 2000),
          level: 'info',
          message: 'Info out of range'
        }
      ];

      const startTime = new Date(baseTime.getTime() - 100);
      const endTime = new Date(baseTime.getTime() + 1000);
      
      const filteredLogs = logManager.getLogs({ 
        level: 'info', 
        startTime, 
        endTime 
      });

      expect(filteredLogs.length).toBe(2);
      expect(filteredLogs[0]).toContain('Info in range');
      expect(filteredLogs[1]).toContain('Info in range 2');
    });

    test('filters by level, time range, and limit', () => {
      const baseTime = new Date();
      
      // Add multiple logs
      for (let i = 0; i < 10; i++) {
        (logManager as any).logs.push({
          timestamp: new Date(baseTime.getTime() + i * 100),
          level: 'info',
          message: `Info message ${i}`
        });
      }

      const filteredLogs = logManager.getLogs({ 
        level: 'info',
        limit: 5
      });

      expect(filteredLogs.length).toBe(5);
      expect(filteredLogs[4]).toContain('Info message 9');
    });
  });

  describe('Log limit', () => {
    test('applies limit to returned logs', () => {
      for (let i = 0; i < 20; i++) {
        logManager.addLog('info', `Message ${i}`);
      }

      const limitedLogs = logManager.getLogs({ limit: 5 });

      expect(limitedLogs.length).toBe(5);
      // Should return the last 5 logs
      expect(limitedLogs[4]).toContain('Message 19');
    });

    test('returns all logs when limit is greater than log count', () => {
      logManager.addLog('info', 'Message 1');
      logManager.addLog('info', 'Message 2');

      const limitedLogs = logManager.getLogs({ limit: 10 });

      expect(limitedLogs.length).toBe(2);
    });
  });

  describe('Log persistence', () => {
    test('writes logs to disk', () => {
      logManager.addLog('info', 'Test message', 'btc');

      const logFile = path.join(TEST_LOG_DIR, 'btc.log');
      expect(fs.existsSync(logFile)).toBe(true);

      const content = fs.readFileSync(logFile, 'utf-8');
      expect(content).toContain('Test message');
      expect(content).toContain('[INFO]');
      expect(content).toContain('[btc]');
    });

    test('writes logs without chain type to system.log', () => {
      logManager.addLog('info', 'System message');

      const logFile = path.join(TEST_LOG_DIR, 'system.log');
      expect(fs.existsSync(logFile)).toBe(true);

      const content = fs.readFileSync(logFile, 'utf-8');
      expect(content).toContain('System message');
    });
  });

  describe('In-memory limit', () => {
    test('keeps only last N logs in memory', () => {
      const limit = 100;
      const logManagerWithLimit = new LogManager({
        logDir: TEST_LOG_DIR,
        inMemoryLimit: limit
      });

      // Add more logs than the limit
      for (let i = 0; i < limit + 50; i++) {
        logManagerWithLimit.addLog('info', `Message ${i}`);
      }

      const allLogs = logManagerWithLimit.getLogs();

      expect(allLogs.length).toBe(limit);
      // Should have the last 100 messages
      expect(allLogs[0]).toContain('Message 50');
      expect(allLogs[99]).toContain('Message 149');
    });
  });

  describe('Clear logs', () => {
    test('clears all in-memory logs', () => {
      logManager.addLog('info', 'Message 1');
      logManager.addLog('info', 'Message 2');
      logManager.addLog('info', 'Message 3');

      expect(logManager.getLogs().length).toBe(3);

      logManager.clearLogs();

      expect(logManager.getLogs().length).toBe(0);
    });
  });
});
