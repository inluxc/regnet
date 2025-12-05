# Error Handling Guide

## Overview

The Crypto Regnet Control System implements a structured error handling system with four main error types, each providing detailed context and actionable suggestions for resolution.

## Error Types

### 1. ValidationError

Used for configuration and input validation failures.

**Common scenarios:**
- Invalid configuration parameters
- Missing required fields
- Out-of-range port numbers
- Malformed data structures

**Example:**
```typescript
throw ValidationError.invalidConfig('btc', ['port is required'], config);
throw ValidationError.invalidPort(70000, 'eth');
throw ValidationError.missingConfig('cosmos');
```

### 2. StartupError

Used for failures during node initialization.

**Common scenarios:**
- Process spawn failures
- Startup timeouts
- Node already running
- Binary not found

**Example:**
```typescript
throw StartupError.processSpawnFailed('btc', 'bitcoind', error);
throw StartupError.startupTimeout('eth', 30000);
throw StartupError.alreadyRunning('cosmos', pid);
```

### 3. RuntimeError

Used for failures during node operation.

**Common scenarios:**
- Unexpected process exits
- RPC call failures
- Node not running
- Health check failures

**Example:**
```typescript
throw RuntimeError.unexpectedExit('btc', exitCode, signal);
throw RuntimeError.rpcFailed('eth', 'eth_blockNumber', error);
throw RuntimeError.nodeNotRunning('cosmos');
```

### 4. ResourceError

Used for system resource issues.

**Common scenarios:**
- Port conflicts
- Insufficient disk space
- Permission denied
- Binary not found
- No available ports

**Example:**
```typescript
throw ResourceError.portInUse(8545, 'eth');
throw ResourceError.permissionDenied('/etc/config', 'write');
throw ResourceError.binaryNotFound('bitcoind', 'btc');
```

## Error Structure

All errors extend the base `RegnetError` class and include:

- **message**: Human-readable error description
- **code**: Machine-readable error code (e.g., 'VALIDATION_ERROR')
- **context**: Object containing relevant error context (ports, paths, etc.)
- **suggestions**: Array of actionable suggestions for resolution

## Using Errors

### Throwing Errors

```typescript
// Use factory methods for common scenarios
throw ValidationError.invalidPort(port, chainType);

// Or create custom errors
throw new ValidationError(
  'Custom validation failed',
  { field: 'value' },
  ['Check the field value', 'Consult documentation']
);
```

### Catching Errors

```typescript
try {
  await controller.startChain('btc', config);
} catch (error) {
  if (isValidationError(error)) {
    console.error('Configuration error:', error.message);
    console.error('Suggestions:', error.suggestions);
  } else if (isStartupError(error)) {
    console.error('Startup failed:', error.message);
  } else {
    console.error('Unexpected error:', error);
  }
}
```

### Wrapping Unknown Errors

```typescript
try {
  // Some operation that might throw
} catch (error) {
  throw wrapError(error, 'Operation failed');
}
```

## Formatted Output

All errors support formatted output with context and suggestions:

```typescript
try {
  // operation
} catch (error) {
  if (error instanceof RegnetError) {
    console.error(error.toFormattedString());
  }
}
```

Output example:
```
ValidationError [VALIDATION_ERROR]: Invalid port number: 70000

Context:
  port: 70000
  chainType: "eth"

Suggestions:
  - Port must be between 1 and 65535
  - Ensure the port is not reserved by the system (avoid ports below 1024)
  - Check if the port is already in use by another application
```

## Timeout Handling

The system includes timeout handling for node startup operations:

```typescript
// Default timeout is 30 seconds
await adapter.start(config);

// Custom timeout
await adapter.start(config, 60000); // 60 seconds
```

If a node fails to start within the timeout period, a `StartupError.startupTimeout` is thrown.

## Graceful Degradation

The system implements graceful degradation for partial failures:

- **Port conflicts**: Automatically finds available ports when `autoAssignPort` is enabled
- **Start-all failures**: Continues starting other chains even if one fails
- **Resource cleanup**: Releases allocated resources (ports) on failure

## Best Practices

1. **Always use structured errors**: Don't throw generic `Error` objects
2. **Provide context**: Include relevant information in the context object
3. **Add suggestions**: Help users resolve issues with actionable suggestions
4. **Use type guards**: Check error types with `isValidationError()`, etc.
5. **Wrap unknown errors**: Use `wrapError()` for third-party errors
6. **Clean up resources**: Release ports and other resources in catch blocks

## Requirements Validation

This error handling system validates the following requirements:

- **1.4**: Configuration validation before node initialization
- **4.4**: Invalid configuration parameter rejection
- **6.3**: Graceful handling of individual failures in start-all
- **7.5**: Proper error responses for RPC requests to stopped nodes
- **9.2**: Descriptive errors for port conflicts
