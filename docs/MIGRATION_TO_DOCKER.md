# Migration to Docker-Based Architecture

## Summary

The Crypto Regnet Control System has been successfully refactored to use Docker containers instead of local blockchain binaries. This provides better isolation, easier setup, and consistent environments across different operating systems.

## Changes Made

### 1. Core Architecture Changes

#### Type Definitions (`src/types/index.ts`)
- Added `DockerConfig` interface with image, tag, containerName, and network settings
- Updated `ChainConfig` to include required `docker` property
- Changed `NetworkInfo` to use `containerId` and `containerName` instead of `pid`
- Updated `NetworkState` to track container information instead of process ID

#### Base Adapter (`src/adapters/ChainAdapter.ts`)
- Replaced `ChildProcess` with Docker container management
- Changed from `spawn()` to Docker CLI commands (`docker run`, `docker stop`, `docker rm`)
- Updated `start()` method to:
  - Check for Docker availability
  - Start containers using `docker run`
  - Stream logs using `docker logs -f`
- Updated `stop()` method to gracefully stop and remove containers
- Modified health monitoring to check container status via `docker inspect`
- Added `ensureDockerAvailable()` to verify Docker is installed
- Changed abstract method from `getStartCommand()` to `getDockerRunCommand()`

#### Chain-Specific Adapters
- **BTCAdapter** (`src/adapters/BTCAdapter.ts`):
  - Implemented `getDockerRunCommand()` to build Docker run command for Bitcoin
  - Uses `kylemanna/bitcoind` image by default
  - Maps ports and volumes for Bitcoin regtest mode

- **ETHAdapter** (`src/adapters/ETHAdapter.ts`):
  - Implemented `getDockerRunCommand()` for Ethereum/Geth
  - Uses `ethereum/client-go` official image
  - Configures HTTP and WebSocket endpoints

- **CosmosAdapter** (`src/adapters/CosmosAdapter.ts`):
  - Implemented `getDockerRunCommand()` for Cosmos SDK chains
  - Uses `ghcr.io/cosmos/gaia` image by default
  - Configures RPC, gRPC, and REST API endpoints

### 2. Configuration Updates

All configuration files in `config/` directory now include Docker settings:

```json
{
  "docker": {
    "image": "kylemanna/bitcoind",
    "tag": "latest",
    "containerName": "regnet-btc",
    "network": "bridge"
  }
}
```

- **btc.config.json**: Uses `kylemanna/bitcoind`
- **eth.config.json**: Uses `ethereum/client-go`
- **cosmos.config.json**: Uses `ghcr.io/cosmos/gaia`

### 3. Documentation Updates

#### README.md
- Updated Prerequisites section to require Docker instead of blockchain binaries
- Added Docker installation instructions for macOS, Linux, and Windows
- Updated all configuration examples to include Docker settings
- Added new troubleshooting sections for Docker-specific issues
- Added examples for using custom Docker images and managing containers
- Added Docker Benefits section highlighting advantages

#### New Documentation
- **DOCKER.md**: Comprehensive guide for Docker usage including:
  - Configuration options
  - Common Docker commands
  - Troubleshooting guide
  - Advanced usage patterns
  - Best practices
  - Security considerations
  - Performance tips

### 4. Error Handling

Updated `src/errors/index.ts`:
- Modified `alreadyRunning()` to accept either PID or container ID
- Error messages now reference containers instead of processes

## Benefits of Docker-Based Approach

1. **No Binary Installation**: Users don't need to install blockchain binaries
2. **Isolation**: Each regnet runs in its own container
3. **Consistency**: Same environment across all operating systems
4. **Easy Cleanup**: Remove containers without affecting the system
5. **Version Control**: Easily switch between blockchain versions using different image tags
6. **Resource Management**: Docker provides built-in resource limits and monitoring

## Breaking Changes

### For Users
- **Docker Required**: Users must have Docker installed (v20.10+)
- **Configuration Format**: All configs must include `docker` section
- **Status Output**: Shows container ID instead of process ID

### For Developers
- **ChainAdapter Interface**: `getStartCommand()` replaced with `getDockerRunCommand()`
- **NetworkInfo Type**: Uses `containerId`/`containerName` instead of `pid`
- **Process Management**: All process-related code replaced with Docker commands

## Migration Guide for Existing Users

1. **Install Docker**:
   ```bash
   # macOS
   brew install --cask docker
   
   # Linux
   curl -fsSL https://get.docker.com -o get-docker.sh
   sudo sh get-docker.sh
   
   # Windows
   # Download Docker Desktop from docker.com
   ```

2. **Update Configuration Files**:
   Add Docker section to each chain config:
   ```json
   {
     "docker": {
       "image": "appropriate-image",
       "tag": "latest",
       "containerName": "regnet-chain",
       "network": "bridge"
     }
   }
   ```

3. **Pull Docker Images** (optional, will auto-pull on first start):
   ```bash
   docker pull kylemanna/bitcoind:latest
   docker pull ethereum/client-go:latest
   docker pull ghcr.io/cosmos/gaia:latest
   ```

4. **Start Using the System**:
   ```bash
   regnet start btc
   regnet status btc
   ```

## Testing Status

### Passing Tests
- Error handling tests
- Type definition tests
- CLI tests
- Logging tests
- Port manager tests

### Tests Requiring Updates
The following test files need Docker configuration added to test fixtures:
- `src/adapters/BTCAdapter.test.ts`
- `src/adapters/ETHAdapter.test.ts`
- `src/adapters/CosmosAdapter.test.ts`
- `src/controller/RegnetController.test.ts`
- `src/config/ConfigurationManager.test.ts`

Each test config object needs:
```typescript
const mockDockerConfig = {
  image: 'test-image',
  tag: 'latest',
  containerName: 'test-container',
  network: 'bridge'
};

// Add to each config:
const config: BTCConfig = {
  // ... existing properties
  docker: mockDockerConfig
};
```

## Next Steps

1. **Update Test Fixtures**: Add Docker config to all test files
2. **Integration Testing**: Test with actual Docker containers
3. **CI/CD Updates**: Update CI pipeline to include Docker
4. **Performance Testing**: Benchmark Docker vs native performance
5. **Documentation**: Add video tutorials for Docker setup

## Rollback Plan

If issues arise, the previous version can be restored from git history:
```bash
git log --oneline | grep "before docker migration"
git checkout <commit-hash>
```

## Support

For issues or questions:
1. Check DOCKER.md for Docker-specific guidance
2. Check TROUBLESHOOTING.md for common issues
3. Open an issue on GitHub with Docker logs

## Conclusion

The migration to Docker-based architecture significantly improves the developer experience by eliminating the need for blockchain binary installation while providing better isolation and consistency. The system is now more portable and easier to set up across different environments.
