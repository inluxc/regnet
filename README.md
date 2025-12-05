# Crypto Regnet Control System

A unified command-line tool and library for managing Bitcoin, Ethereum, Cosmos, and Solana blockchain regression test networks (regnets). Simplify your blockchain development workflow with a single interface to control multiple test networks.

## Supported Blockchains

- **Bitcoin** (BTC) - Regtest mode with instant mining
- **Ethereum** (ETH) - Development mode with Geth
- **Cosmos** (COSMOS) - Tendermint-based chains with Gaia
- **Solana** (SOL) - Test validator with configurable epochs ✨ NEW

## Features

- 🚀 Start, stop, and reset blockchain test networks with simple commands
- 🐳 Docker-based deployment for easy setup and isolation
- ⛓️ Support for Bitcoin (regtest), Ethereum (dev mode), Cosmos SDK, and Solana (test validator) chains
- � Uonified interface across different blockchain types
- � Configuuration profiles for quick environment switching
- � RoPC request forwarding to running nodes
- � ALog capture and filtering by level and time
- 🔍 Automatic port conflict detection and resolution
- 🧪 Property-based testing for correctness guarantees
- 🔒 Isolated environments with no binary installation required

## Table of Contents

- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [CLI Commands](#cli-commands)
- [Configuration](#configuration)
- [Examples](#examples)
- [Docker Usage](#docker-benefits)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Testing](#testing)
- [License](#license)

## Documentation

### Getting Started
- 🚀 [Quick Start Guide](docs/QUICKSTART.md) - Get started in 5 minutes
- ⚙️ [Configuration Guide](docs/CONFIGURATION.md) - Complete configuration reference
- 📚 [Examples](docs/EXAMPLES.md) - Usage examples and patterns

### Chain-Specific Guides
- 🌌 [Cosmos Setup](docs/COSMOS_SETUP.md) - Cosmos initialization guide
- ☀️ [Solana Support](docs/SOLANA_SUPPORT.md) - Solana test validator guide

### Advanced Topics
- 🐳 [Docker Guide](docs/DOCKER.md) - Detailed Docker usage and commands
- 📝 [Migration Guide](docs/MIGRATION_TO_DOCKER.md) - Migrating from binary-based setup
- ⚠️ [Error Handling](docs/ERROR_HANDLING.md) - Error handling and recovery
- 🔧 [Troubleshooting](docs/TROUBLESHOOTING.md) - Common issues and solutions

## Prerequisites

Before installing the Crypto Regnet Control System, ensure you have the following installed:

- **Node.js** (v16 or higher) and npm
- **Docker** (v20.10 or higher)

### Installing Docker

**macOS:**
```bash
# Download and install Docker Desktop from https://www.docker.com/products/docker-desktop
# Or using Homebrew
brew install --cask docker
```

**Ubuntu/Debian:**
```bash
# Install Docker Engine
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Add your user to the docker group (optional, to run without sudo)
sudo usermod -aG docker $USER
newgrp docker
```

**Windows:**
```bash
# Download and install Docker Desktop from https://www.docker.com/products/docker-desktop
```

### Verify Docker Installation

```bash
docker --version
docker run hello-world
```

The system will automatically pull the required blockchain Docker images when you start a regnet for the first time:
- **Bitcoin**: `kylemanna/bitcoind` ✅ Ready to use
- **Ethereum**: `ethereum/client-go` ✅ Ready to use
- **Cosmos**: `ghcr.io/cosmos/gaia` ⚠️ Requires manual initialization (see [docs/COSMOS_SETUP.md](docs/COSMOS_SETUP.md))
- **Solana**: `solanalabs/solana:stable` ✅ Ready to use

## Installation

### From Source

1. Clone the repository:
```bash
git clone https://github.com/yourusername/crypto-regnet-control.git
cd crypto-regnet-control
```

2. Install dependencies:
```bash
npm install
```

3. Build the project:
```bash
npm run build
```

4. Link the CLI globally (optional):
```bash
npm link
```

Now you can use the `regnet` command from anywhere in your terminal.

### Verify Installation

```bash
regnet --version
regnet --help
```

## Quick Start

1. **Start a Bitcoin regnet:**
```bash
regnet start btc
```

2. **Check the status:**
```bash
regnet status btc
```

3. **View logs:**
```bash
regnet logs btc
```

4. **Stop the regnet:**
```bash
regnet stop btc
```

5. **Start all configured chains:**
```bash
regnet start-all
```

## CLI Commands

### Network Management

**Start a blockchain regnet:**
```bash
regnet start <chain>
```
- `<chain>`: Chain type (btc, eth, cosmos, solana)
- Example: `regnet start eth` or `regnet start sol`

**Stop a running regnet:**
```bash
regnet stop <chain>
```
- Example: `regnet stop btc`

**Start all configured regnets:**
```bash
regnet start-all
```

**Stop all running regnets:**
```bash
regnet stop-all
```

**Reset a regnet to initial state:**
```bash
regnet reset <chain>
```
- Deletes all blockchain state data
- Preserves configuration
- Example: `regnet reset eth`

### Status and Monitoring

**Get status of regnets:**
```bash
regnet status [chain]
```
- Without `[chain]`: Shows status of all regnets
- With `[chain]`: Shows status of specific chain
- Example: `regnet status` or `regnet status btc`

**View logs:**
```bash
regnet logs <chain> [options]
```
Options:
- `-l, --level <level>`: Filter by log level (info, warn, error, debug)
- `-n, --lines <number>`: Number of lines to show (default: 50)
- Example: `regnet logs eth --level error --lines 100`

### Configuration

**View configuration:**
```bash
regnet config <chain> --view
```
- Example: `regnet config btc --view`

**Edit configuration:**
Configuration files are located at `~/.crypto-regnet/config/`
- Bitcoin: `~/.crypto-regnet/config/btc.json`
- Ethereum: `~/.crypto-regnet/config/eth.json`
- Cosmos: `~/.crypto-regnet/config/cosmos.json`
- Solana: `~/.crypto-regnet/config/solana.json`

### Profile Management

**Save current configurations as a profile:**
```bash
regnet profile save <name>
```
- Example: `regnet profile save my-test-env`

**Load configurations from a profile:**
```bash
regnet profile load <name>
```
- Example: `regnet profile load my-test-env`

**List all available profiles:**
```bash
regnet profile list
```

## Configuration

Configuration files are stored in `~/.crypto-regnet/config/` and use JSON format. Each blockchain type has its own configuration file with chain-specific options.

### Bitcoin Configuration

Key options in `btc.json`:

```json
{
  "chainType": "btc",
  "dataDir": "~/.crypto-regnet/data/btc",
  "rpcPort": 18443,
  "autoAssignPort": true,
  "blockTime": 10,
  "initialBalance": 50.0,
  "p2pPort": 18444,
  "docker": {
    "image": "kylemanna/bitcoind",
    "tag": "latest",
    "containerName": "regnet-btc",
    "network": "bridge"
  }
}
```

**Important settings:**
- `docker.image`: Docker image to use (default: kylemanna/bitcoind)
- `docker.tag`: Image tag/version (default: latest)
- `docker.containerName`: Custom container name (optional)
- `dataDir`: Directory for blockchain data
- `rpcPort`: RPC port (default: 18443)
- `p2pPort`: P2P port (default: 18444)
- `autoAssignPort`: Automatically find available port if conflict
- `blockTime`: Time between blocks in seconds
- `initialBalance`: Initial balance in BTC

### Ethereum Configuration

Key options in `eth.json`:

```json
{
  "chainType": "eth",
  "dataDir": "~/.crypto-regnet/data/eth",
  "rpcPort": 8545,
  "autoAssignPort": true,
  "chainId": 1337,
  "gasLimit": 8000000,
  "wsPort": 8546,
  "initialAccounts": [
    {
      "address": "0x0000000000000000000000000000000000000000",
      "balance": "1000000000000000000000"
    }
  ],
  "docker": {
    "image": "ethereum/client-go",
    "tag": "latest",
    "containerName": "regnet-eth",
    "network": "bridge"
  }
}
```

**Important settings:**
- `docker.image`: Docker image to use (default: ethereum/client-go)
- `docker.tag`: Image tag/version (default: latest)
- `docker.containerName`: Custom container name (optional)
- `dataDir`: Directory for blockchain data
- `chainId`: Chain ID for the network
- `rpcPort`: HTTP RPC port (default: 8545)
- `wsPort`: WebSocket port (default: 8546)
- `autoAssignPort`: Automatically find available port if conflict
- `gasLimit`: Block gas limit
- `initialAccounts`: Genesis accounts with initial balances (in wei)

### Cosmos Configuration

Key options in `cosmos.json`:

```json
{
  "chainType": "cosmos",
  "dataDir": "~/.crypto-regnet/data/cosmos",
  "rpcPort": 26657,
  "autoAssignPort": true,
  "chainId": "regnet-1",
  "grpcPort": 9090,
  "apiPort": 1317,
  "validators": [
    {
      "name": "validator",
      "stake": "1000000000stake",
      "moniker": "regnet-node"
    }
  ],
  "genesisAccounts": [
    {
      "address": "cosmos1...",
      "coins": "100000000000stake"
    }
  ],
  "docker": {
    "image": "ghcr.io/cosmos/gaia",
    "tag": "latest",
    "containerName": "regnet-cosmos",
    "network": "bridge"
  }
}
```

**Important settings:**
- `docker.image`: Docker image to use (default: ghcr.io/cosmos/gaia)
- `docker.tag`: Image tag/version (default: latest)
- `docker.containerName`: Custom container name (optional)
- `dataDir`: Directory for blockchain data
- `chainId`: Chain ID for the network
- `rpcPort`: Tendermint RPC port (default: 26657)
- `grpcPort`: gRPC port (default: 9090)
- `apiPort`: REST API port (default: 1317)
- `autoAssignPort`: Automatically find available port if conflict
- `validators`: Validator configuration with stake and moniker
- `genesisAccounts`: Genesis accounts with initial balances

### Solana Configuration

Key options in `solana.json`:

```json
{
  "chainType": "solana",
  "dataDir": "~/.crypto-regnet/data/solana",
  "rpcPort": 8899,
  "autoAssignPort": true,
  "wsPort": 8900,
  "slotsPerEpoch": 32,
  "initialAccounts": [
    {
      "pubkey": "11111111111111111111111111111111",
      "lamports": 500000000000
    }
  ],
  "docker": {
    "image": "solanalabs/solana",
    "tag": "stable",
    "containerName": "regnet-solana",
    "network": "bridge"
  }
}
```

**Important settings:**
- `docker.image`: Docker image to use (default: solanalabs/solana)
- `docker.tag`: Image tag/version (default: stable)
- `docker.containerName`: Custom container name (optional)
- `dataDir`: Directory for ledger data
- `rpcPort`: JSON-RPC HTTP port (default: 8899)
- `wsPort`: WebSocket port (default: 8900)
- `autoAssignPort`: Automatically find available port if conflict
- `slotsPerEpoch`: Number of slots per epoch (default: 32, lower for faster testing)
- `initialAccounts`: Pre-funded accounts with balances in lamports (1 SOL = 1,000,000,000 lamports)

## Examples

### Example 1: Quick Bitcoin Testing

Start a Bitcoin regnet for quick testing:

```bash
# Start Bitcoin regnet
regnet start btc

# Check status
regnet status btc

# The output shows RPC endpoint, e.g., http://127.0.0.1:18443
# Use bitcoin-cli or your application to interact:
# bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 getblockchaininfo

# Stop when done
regnet stop btc
```

### Example 2: Multi-Chain Development

Set up a complete multi-chain environment:

```bash
# Start all chains
regnet start-all

# Check status of all chains
regnet status

# Work with your application...

# Stop all chains when done
regnet stop-all
```

### Example 3: Testing with Fresh State

Reset and restart for clean testing:

```bash
# Reset Bitcoin regnet (clears all blocks and transactions)
regnet reset btc

# Start fresh
regnet start btc

# Now you have a clean regnet with only genesis block
```

### Example 4: Configuration Profiles

Save and switch between different test scenarios:

```bash
# Configure your chains for scenario 1
# Edit configs as needed...

# Save as profile
regnet profile save integration-tests

# Configure for scenario 2
# Edit configs differently...

# Save another profile
regnet profile save performance-tests

# Switch between profiles
regnet profile load integration-tests
regnet start-all

# Later...
regnet stop-all
regnet profile load performance-tests
regnet start-all
```

### Example 5: Debugging with Logs

Monitor and debug issues:

```bash
# Start Ethereum regnet
regnet start eth

# View recent logs
regnet logs eth

# View only errors
regnet logs eth --level error

# View more lines
regnet logs eth --lines 200

# In another terminal, watch logs in real-time:
tail -f ~/.crypto-regnet/logs/eth.log
```

### Example 6: Custom Port Configuration

Handle port conflicts:

```bash
# If default ports are in use, edit config:
# ~/.crypto-regnet/config/btc.json
# Change "rpc": 18443 to "rpc": 18543

# Or enable auto-assignment:
# Set "autoAssign": true in ports section

# Start with custom/auto-assigned ports
regnet start btc

# Check which ports were assigned
regnet status btc
```

### Example 7: Using Custom Docker Images

Use specific versions or custom images:

```bash
# Edit configuration file: ~/.crypto-regnet/config/eth.json
# Change Docker image settings:
# {
#   "docker": {
#     "image": "ethereum/client-go",
#     "tag": "v1.13.0",
#     "containerName": "my-custom-eth-node"
#   }
# }

# Start with custom image
regnet start eth

# View running containers
docker ps

# Access container directly if needed
docker exec -it my-custom-eth-node sh
```

### Example 8: Solana Development

Start Solana test validator for program development:

```bash
# Start Solana test validator
regnet start solana

# Check status
regnet status solana

# Configure Solana CLI
solana config set --url http://127.0.0.1:8899

# Request airdrop
solana airdrop 10

# Deploy a program
solana program deploy /path/to/program.so

# Run Anchor tests (without starting local validator)
anchor test --skip-local-validator

# Stop when done
regnet stop solana
```

### Example 9: Managing Docker Resources

Monitor and manage Docker resources:

```bash
# View all regnet containers
docker ps -a | grep regnet

# Check container logs directly
docker logs regnet-btc

# View container resource usage
docker stats regnet-btc

# Clean up stopped containers
docker container prune

# Remove all regnet containers
docker ps -a | grep regnet | awk '{print $1}' | xargs docker rm -f
```

## Latest Changes

### Version 1.0.0 (December 2024)

**New Features:**
- ✨ **Solana Support**: Full Solana test validator integration with Docker
  - Configurable RPC and WebSocket ports
  - Pre-funded accounts with customizable balances
  - Adjustable slots per epoch for testing
  - Compatible with Solana CLI, Anchor, and web3.js
  - See [docs/SOLANA_SUPPORT.md](docs/SOLANA_SUPPORT.md) for details

**Improvements:**
- 🐳 Enhanced Docker integration for all chains
- 📝 Comprehensive documentation updates
- ⚙️ Improved configuration validation
- 🔧 Better error handling and diagnostics
- 🧪 Expanded test coverage

**Documentation:**
- Added complete Solana configuration guide
- Updated quick start with Solana examples
- Enhanced troubleshooting section
- Added error handling documentation

## Troubleshooting

### Common Issues

#### 1. "Docker not found" Error

**Problem:** Docker is not installed or not in your PATH.

**Solution:**
- Verify Docker is installed: `docker --version`
- If not installed, follow the [Prerequisites](#prerequisites) section
- Ensure Docker daemon is running: `docker ps`
- On Linux, ensure your user has permission to run Docker commands (add to docker group)

#### 2. Port Already in Use

**Problem:** Error message indicates port conflict.

**Solution:**
- Check what's using the port: `lsof -i :18443` (macOS/Linux) or `netstat -ano | findstr :18443` (Windows)
- Stop the conflicting service or change the port in config
- Enable auto port assignment:
  ```json
  {
    "ports": {
      "autoAssign": true
    }
  }
  ```

#### 3. Regnet Won't Start

**Problem:** Start command fails or times out.

**Solution:**
- Check logs for details: `regnet logs <chain> --level error`
- Verify configuration is valid: `regnet config <chain> --view`
- Try resetting: `regnet reset <chain>` then `regnet start <chain>`
- Check disk space: `df -h` (ensure enough space in data directory)
- Verify binary works standalone: `bitcoind -version` or `geth version`

#### 4. RPC Connection Refused

**Problem:** Cannot connect to RPC endpoint.

**Solution:**
- Verify regnet is running: `regnet status <chain>`
- Check the RPC endpoint in status output
- Ensure firewall isn't blocking localhost connections
- Verify RPC credentials match config (for Bitcoin)
- Wait a few seconds after start for RPC to be ready

#### 5. "Permission Denied" Errors

**Problem:** Cannot write to data or config directories.

**Solution:**
- Check directory permissions: `ls -la ~/.crypto-regnet/`
- Fix permissions: `chmod -R 755 ~/.crypto-regnet/`
- Ensure you own the directory: `chown -R $USER ~/.crypto-regnet/`

#### 6. Container Crashes or Stops Unexpectedly

**Problem:** Container stops running without being stopped.

**Solution:**
- Check logs for crash details: `regnet logs <chain> --level error`
- Check Docker container logs: `docker logs <container-name>`
- Look for out-of-memory errors (increase Docker memory limits)
- Check for disk space issues
- Verify Docker image is not corrupted: `docker pull <image>` to re-download
- Try with default configuration to rule out config issues
- Check container status: `docker ps -a`

#### 7. Profile Load Fails

**Problem:** Cannot load saved profile.

**Solution:**
- List available profiles: `regnet profile list`
- Verify profile name is correct (case-sensitive)
- Check profile file exists: `ls ~/.crypto-regnet/config/profiles/`
- Ensure profile JSON is valid (not corrupted)

#### 8. Docker Image Pull Fails

**Problem:** Cannot download blockchain Docker images.

**Solution:**
- Check internet connection
- Verify Docker Hub access: `docker pull hello-world`
- Try pulling the image manually: `docker pull kylemanna/bitcoind:latest`
- Check if you're behind a proxy (configure Docker proxy settings)
- Try a different image tag in the configuration

#### 9. Container Name Conflicts

**Problem:** Error about container name already in use.

**Solution:**
- List existing containers: `docker ps -a`
- Remove old container: `docker rm <container-name>`
- Or use a different container name in the configuration
- The system will auto-generate unique names if not specified

### Getting Help

If you encounter issues not covered here:

1. Check the logs: `regnet logs <chain> --level error`
2. Verify your configuration: `regnet config <chain> --view`
3. Review [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) for detailed solutions
4. Check [docs/ERROR_HANDLING.md](docs/ERROR_HANDLING.md) for error recovery
5. Try with default configuration (backup and delete config file)
6. Check GitHub issues: [github.com/yourusername/crypto-regnet-control/issues](https://github.com/yourusername/crypto-regnet-control/issues)
7. Open a new issue with:
   - Error message
   - Output of `regnet status`
   - Relevant logs
   - Your OS and Node.js version

## Development

### Setup Development Environment

```bash
# Clone repository
git clone https://github.com/yourusername/crypto-regnet-control.git
cd crypto-regnet-control

# Install dependencies
npm install

# Run in development mode
npm run dev -- start btc
```

### Project Structure

```
.
├── src/
│   ├── adapters/          # Chain-specific adapter implementations
│   │   ├── ChainAdapter.ts      # Base adapter interface
│   │   ├── BTCAdapter.ts        # Bitcoin implementation
│   │   ├── ETHAdapter.ts        # Ethereum implementation
│   │   └── CosmosAdapter.ts     # Cosmos implementation
│   ├── config/            # Configuration management
│   │   └── ConfigurationManager.ts
│   ├── controller/        # Core business logic
│   │   └── RegnetController.ts
│   ├── logging/           # Log management
│   │   └── LogManager.ts
│   ├── port/              # Port conflict detection
│   │   └── PortManager.ts
│   ├── types/             # TypeScript type definitions
│   │   └── index.ts
│   ├── cli.ts             # CLI interface
│   └── index.ts           # Library entry point
├── config/                # Example configuration files
├── dist/                  # Compiled output
└── tests/                 # Test files
```

### Building

```bash
# Build TypeScript to JavaScript
npm run build

# Output will be in dist/ directory
```

## Testing

The project uses Jest for unit testing and fast-check for property-based testing to ensure correctness.

### Run All Tests

```bash
npm test
```

### Run Tests in Watch Mode

```bash
npm run test:watch
```

### Test Coverage

```bash
npm test -- --coverage
```

### Property-Based Testing

The system includes property-based tests that verify correctness properties across randomly generated inputs. These tests ensure:

- Configuration validation works for all valid/invalid inputs
- Port conflict detection is reliable
- State preservation works correctly
- RPC forwarding handles all request types
- Multi-chain isolation is maintained

Each property test runs 100+ iterations with random data to catch edge cases.

## Architecture

The system follows a layered architecture:

1. **CLI Layer**: User interface (commander.js)
2. **Controller Layer**: Business logic (RegnetController)
3. **Adapter Layer**: Chain-specific implementations (BTCAdapter, ETHAdapter, CosmosAdapter)
4. **Storage Layer**: Configuration and state persistence

This design allows easy extension to support additional blockchain types.

## Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create a feature branch
3. Make your changes with tests
4. Ensure all tests pass
5. Submit a pull request

## License

MIT

---

## Docker Benefits

Using Docker for blockchain regnets provides several advantages:

- **No Binary Installation**: No need to install blockchain binaries on your system
- **Isolation**: Each regnet runs in its own container, preventing conflicts
- **Consistency**: Same environment across different operating systems
- **Easy Cleanup**: Remove containers without affecting your system
- **Version Control**: Easily switch between different blockchain versions
- **Resource Management**: Docker provides built-in resource limits and monitoring

---

**Note:** This tool is for development and testing purposes only. Do not use regnets for production or with real funds.
