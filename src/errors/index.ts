/**
 * Structured error types for the Crypto Regnet Control System
 * Provides detailed error context and suggestions for common issues
 */

/**
 * Base error class for all regnet control errors
 */
export abstract class RegnetError extends Error {
  public readonly code: string;
  public readonly context: Record<string, any>;
  public readonly suggestions: string[];

  constructor(
    message: string,
    code: string,
    context: Record<string, any> = {},
    suggestions: string[] = []
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.context = context;
    this.suggestions = suggestions;
    
    // Maintains proper stack trace for where our error was thrown
    Error.captureStackTrace(this, this.constructor);
  }

  /**
   * Get a formatted error message with context and suggestions
   */
  toFormattedString(): string {
    let output = `${this.name} [${this.code}]: ${this.message}`;
    
    if (Object.keys(this.context).length > 0) {
      output += '\n\nContext:';
      for (const [key, value] of Object.entries(this.context)) {
        output += `\n  ${key}: ${JSON.stringify(value)}`;
      }
    }
    
    if (this.suggestions.length > 0) {
      output += '\n\nSuggestions:';
      for (const suggestion of this.suggestions) {
        output += `\n  - ${suggestion}`;
      }
    }
    
    return output;
  }
}

/**
 * Validation errors - configuration or input validation failures
 */
export class ValidationError extends RegnetError {
  constructor(
    message: string,
    context: Record<string, any> = {},
    suggestions: string[] = []
  ) {
    super(message, 'VALIDATION_ERROR', context, suggestions);
  }

  /**
   * Create a validation error for invalid configuration
   */
  static invalidConfig(
    chainType: string,
    errors: string[],
    config?: any
  ): ValidationError {
    return new ValidationError(
      `Invalid configuration for ${chainType}: ${errors.join(', ')}`,
      { chainType, validationErrors: errors, config },
      [
        'Check the configuration file for syntax errors',
        'Ensure all required fields are present',
        'Verify port numbers are between 1 and 65535',
        'Consult the documentation for valid configuration options'
      ]
    );
  }

  /**
   * Create a validation error for invalid port
   */
  static invalidPort(port: number, chainType?: string): ValidationError {
    return new ValidationError(
      `Invalid port number: ${port}`,
      { port, chainType },
      [
        'Port must be between 1 and 65535',
        'Ensure the port is not reserved by the system (avoid ports below 1024)',
        'Check if the port is already in use by another application'
      ]
    );
  }

  /**
   * Create a validation error for missing configuration
   */
  static missingConfig(chainType: string): ValidationError {
    return new ValidationError(
      `No configuration found for ${chainType}`,
      { chainType },
      [
        `Create a configuration file for ${chainType}`,
        'Use the config command to set up the chain',
        'Load a profile that includes this chain configuration'
      ]
    );
  }
}

/**
 * Startup errors - failures during node initialization
 */
export class StartupError extends RegnetError {
  constructor(
    message: string,
    context: Record<string, any> = {},
    suggestions: string[] = []
  ) {
    super(message, 'STARTUP_ERROR', context, suggestions);
  }

  /**
   * Create a startup error for process spawn failure
   */
  static processSpawnFailed(
    chainType: string,
    command: string,
    error: Error
  ): StartupError {
    return new StartupError(
      `Failed to spawn ${chainType} node process`,
      { chainType, command, originalError: error.message },
      [
        `Ensure the ${chainType} node binary is installed and in PATH`,
        'Check that the command is correct for your system',
        'Verify you have permission to execute the binary',
        'Check system logs for additional error details'
      ]
    );
  }

  /**
   * Create a startup error for timeout
   */
  static startupTimeout(
    chainType: string,
    timeoutMs: number
  ): StartupError {
    return new StartupError(
      `${chainType} node failed to start within ${timeoutMs}ms`,
      { chainType, timeoutMs },
      [
        'Increase the startup timeout in configuration',
        'Check if the node is experiencing resource constraints',
        'Review node logs for startup errors',
        'Ensure the data directory is accessible and not corrupted'
      ]
    );
  }

  /**
   * Create a startup error for already running node
   */
  static alreadyRunning(chainType: string, pidOrContainerId?: number | string): StartupError {
    return new StartupError(
      `${chainType} node is already running`,
      { chainType, pidOrContainerId },
      [
        'Stop the existing node before starting a new one',
        'Use the status command to check running nodes',
        'If the node is stuck, try force-stopping it'
      ]
    );
  }
}

/**
 * Runtime errors - failures during node operation
 */
export class RuntimeError extends RegnetError {
  constructor(
    message: string,
    context: Record<string, any> = {},
    suggestions: string[] = []
  ) {
    super(message, 'RUNTIME_ERROR', context, suggestions);
  }

  /**
   * Create a runtime error for unexpected process exit
   */
  static unexpectedExit(
    chainType: string,
    exitCode: number | null,
    signal: string | null
  ): RuntimeError {
    return new RuntimeError(
      `${chainType} node exited unexpectedly`,
      { chainType, exitCode, signal },
      [
        'Check node logs for error messages',
        'Verify the data directory is not corrupted',
        'Ensure sufficient system resources (CPU, memory, disk)',
        'Try resetting the node to clear corrupted state'
      ]
    );
  }

  /**
   * Create a runtime error for RPC failure
   */
  static rpcFailed(
    chainType: string,
    method: string,
    error: Error
  ): RuntimeError {
    return new RuntimeError(
      `RPC call to ${chainType} node failed: ${method}`,
      { chainType, method, originalError: error.message },
      [
        'Verify the node is running and responsive',
        'Check if the RPC endpoint is accessible',
        'Ensure the RPC method is supported by this node',
        'Review node logs for RPC-related errors'
      ]
    );
  }

  /**
   * Create a runtime error for node not running
   */
  static nodeNotRunning(chainType: string): RuntimeError {
    return new RuntimeError(
      `${chainType} node is not running`,
      { chainType },
      [
        'Start the node before attempting this operation',
        'Use the status command to verify node state',
        'Check if the node crashed - review logs for errors'
      ]
    );
  }

  /**
   * Create a runtime error for health check failure
   */
  static healthCheckFailed(chainType: string, reason: string): RuntimeError {
    return new RuntimeError(
      `${chainType} node health check failed: ${reason}`,
      { chainType, reason },
      [
        'Check if the node process is still running',
        'Verify the node is responsive to RPC calls',
        'Review node logs for errors or warnings',
        'Consider restarting the node if it appears stuck'
      ]
    );
  }
}

/**
 * Resource errors - port conflicts, disk space, permissions, etc.
 */
export class ResourceError extends RegnetError {
  constructor(
    message: string,
    context: Record<string, any> = {},
    suggestions: string[] = []
  ) {
    super(message, 'RESOURCE_ERROR', context, suggestions);
  }

  /**
   * Create a resource error for port conflict
   */
  static portInUse(
    port: number,
    chainType?: string
  ): ResourceError {
    return new ResourceError(
      `Port ${port} is already in use`,
      { port, chainType },
      [
        'Choose a different port in the configuration',
        'Enable autoAssignPort to automatically find available ports',
        'Stop the application using this port',
        `Use 'netstat -an | grep ${port}' to identify what's using the port`
      ]
    );
  }

  /**
   * Create a resource error for disk space
   */
  static insufficientDiskSpace(
    required: number,
    available: number,
    path: string
  ): ResourceError {
    return new ResourceError(
      `Insufficient disk space at ${path}`,
      { required, available, path },
      [
        'Free up disk space by removing unnecessary files',
        'Use a different data directory with more space',
        'Clean up old blockchain data from previous test runs'
      ]
    );
  }

  /**
   * Create a resource error for permission denied
   */
  static permissionDenied(
    path: string,
    operation: string
  ): ResourceError {
    return new ResourceError(
      `Permission denied: ${operation} at ${path}`,
      { path, operation },
      [
        'Check file/directory permissions',
        'Ensure you have write access to the data directory',
        'Run with appropriate user permissions',
        'Verify the path is not protected by the system'
      ]
    );
  }

  /**
   * Create a resource error for missing binary
   */
  static binaryNotFound(
    binary: string,
    chainType: string
  ): ResourceError {
    return new ResourceError(
      `Required binary not found: ${binary}`,
      { binary, chainType },
      [
        `Install the ${chainType} node software`,
        'Ensure the binary is in your system PATH',
        'Specify the full path to the binary in configuration',
        `Consult ${chainType} documentation for installation instructions`
      ]
    );
  }

  /**
   * Create a resource error for no available ports
   */
  static noAvailablePorts(
    startPort: number,
    endPort: number
  ): ResourceError {
    return new ResourceError(
      `No available ports found in range ${startPort}-${endPort}`,
      { startPort, endPort },
      [
        'Specify a different port range',
        'Close applications that are using many ports',
        'Restart your system to free up ports',
        'Manually specify available ports in configuration'
      ]
    );
  }
}

/**
 * Helper function to wrap unknown errors
 */
export function wrapError(error: unknown, defaultMessage: string): RegnetError {
  if (error instanceof RegnetError) {
    return error;
  }
  
  if (error instanceof Error) {
    return new RuntimeError(
      error.message || defaultMessage,
      { originalError: error.message, stack: error.stack }
    );
  }
  
  return new RuntimeError(
    defaultMessage,
    { originalError: String(error) }
  );
}

/**
 * Check if an error is a specific type of RegnetError
 */
export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}

export function isStartupError(error: unknown): error is StartupError {
  return error instanceof StartupError;
}

export function isRuntimeError(error: unknown): error is RuntimeError {
  return error instanceof RuntimeError;
}

export function isResourceError(error: unknown): error is ResourceError {
  return error instanceof ResourceError;
}
