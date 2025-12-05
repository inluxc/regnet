/**
 * LogManager - Handles log capture, storage, and rotation
 * Provides centralized logging functionality for blockchain adapters
 */

import * as fs from 'fs';
import * as path from 'path';
import { LogOptions } from '../types';

/**
 * Log entry with timestamp and level
 */
export interface LogEntry {
  timestamp: Date;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  chainType?: string;
}

/**
 * Log manager configuration
 */
export interface LogManagerConfig {
  logDir: string;
  maxFileSize: number;  // in bytes
  maxFiles: number;     // number of rotated files to keep
  inMemoryLimit: number; // max log entries to keep in memory
}

/**
 * LogManager class for handling log capture and storage
 */
export class LogManager {
  private logs: LogEntry[] = [];
  private config: LogManagerConfig;
  private currentLogFile?: string;
  private currentFileSize: number = 0;

  constructor(config: Partial<LogManagerConfig> = {}) {
    this.config = {
      logDir: config.logDir || path.join(process.env.HOME || process.env.USERPROFILE || '~', '.crypto-regnet', 'logs'),
      maxFileSize: config.maxFileSize || 10 * 1024 * 1024, // 10MB default
      maxFiles: config.maxFiles || 5,
      inMemoryLimit: config.inMemoryLimit || 1000
    };

    // Ensure log directory exists
    this.ensureLogDirectory();
  }

  /**
   * Add a log entry
   */
  addLog(level: 'info' | 'warn' | 'error' | 'debug', message: string, chainType?: string): void {
    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      message,
      chainType
    };

    // Add to in-memory logs
    this.logs.push(entry);

    // Trim in-memory logs if needed
    if (this.logs.length > this.config.inMemoryLimit) {
      this.logs = this.logs.slice(-this.config.inMemoryLimit);
    }

    // Write to disk
    this.writeLogToDisk(entry);
  }

  /**
   * Get logs with optional filtering
   */
  getLogs(options: LogOptions = {}): string[] {
    let filteredLogs = [...this.logs];

    // Filter by level
    if (options.level) {
      filteredLogs = filteredLogs.filter(log => log.level === options.level);
    }

    // Filter by time range
    if (options.startTime) {
      filteredLogs = filteredLogs.filter(log => log.timestamp >= options.startTime!);
    }
    if (options.endTime) {
      filteredLogs = filteredLogs.filter(log => log.timestamp <= options.endTime!);
    }

    // Apply limit
    if (options.limit) {
      filteredLogs = filteredLogs.slice(-options.limit);
    }

    // Format logs as strings
    return filteredLogs.map(log => this.formatLogEntry(log));
  }

  /**
   * Get logs from disk files with filtering
   */
  async getLogsFromDisk(chainType: string, options: LogOptions = {}): Promise<string[]> {
    const logFile = path.join(this.config.logDir, `${chainType}.log`);
    
    if (!fs.existsSync(logFile)) {
      return [];
    }

    const content = fs.readFileSync(logFile, 'utf-8');
    const lines = content.split('\n').filter(line => line.trim());

    let filteredLines = lines;

    // Parse and filter by level
    if (options.level) {
      filteredLines = filteredLines.filter(line => {
        const match = line.match(/\[(\w+)\]/);
        return match && match[1].toLowerCase() === options.level;
      });
    }

    // Parse and filter by time range
    if (options.startTime || options.endTime) {
      filteredLines = filteredLines.filter(line => {
        const match = line.match(/\[([\d-T:.Z]+)\]/);
        if (!match) return false;
        
        const timestamp = new Date(match[1]);
        if (options.startTime && timestamp < options.startTime) return false;
        if (options.endTime && timestamp > options.endTime) return false;
        return true;
      });
    }

    // Apply limit
    if (options.limit) {
      filteredLines = filteredLines.slice(-options.limit);
    }

    return filteredLines;
  }

  /**
   * Clear all in-memory logs
   */
  clearLogs(): void {
    this.logs = [];
  }

  /**
   * Rotate log file if it exceeds max size
   */
  private rotateLogFile(logFile: string): void {
    if (!fs.existsSync(logFile)) {
      return;
    }

    const stats = fs.statSync(logFile);
    if (stats.size < this.config.maxFileSize) {
      return;
    }

    // Rotate existing files
    for (let i = this.config.maxFiles - 1; i > 0; i--) {
      const oldFile = `${logFile}.${i}`;
      const newFile = `${logFile}.${i + 1}`;
      
      if (fs.existsSync(oldFile)) {
        if (i === this.config.maxFiles - 1) {
          // Delete oldest file
          fs.unlinkSync(oldFile);
        } else {
          fs.renameSync(oldFile, newFile);
        }
      }
    }

    // Rotate current log file
    fs.renameSync(logFile, `${logFile}.1`);
    this.currentFileSize = 0;
  }

  /**
   * Write log entry to disk
   */
  private writeLogToDisk(entry: LogEntry): void {
    const logFile = path.join(
      this.config.logDir,
      entry.chainType ? `${entry.chainType}.log` : 'system.log'
    );

    // Check if rotation is needed
    this.rotateLogFile(logFile);

    // Format and write log entry
    const formattedLog = this.formatLogEntry(entry) + '\n';
    
    try {
      fs.appendFileSync(logFile, formattedLog, 'utf-8');
      this.currentFileSize += Buffer.byteLength(formattedLog, 'utf-8');
    } catch (error) {
      // Silently fail if we can't write to disk
      console.error('Failed to write log to disk:', error);
    }
  }

  /**
   * Format a log entry as a string
   */
  private formatLogEntry(log: LogEntry): string {
    const timestamp = log.timestamp.toISOString();
    const level = log.level.toUpperCase();
    const chain = log.chainType ? `[${log.chainType}]` : '';
    return `[${timestamp}] [${level}] ${chain} ${log.message}`.trim();
  }

  /**
   * Ensure log directory exists
   */
  private ensureLogDirectory(): void {
    if (!fs.existsSync(this.config.logDir)) {
      fs.mkdirSync(this.config.logDir, { recursive: true });
    }
  }
}
