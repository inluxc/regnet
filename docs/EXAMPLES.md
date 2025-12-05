# Crypto Regnet Control - Usage Examples

This document provides detailed examples and use cases for the Crypto Regnet Control System.

## Table of Contents

- [Basic Usage](#basic-usage)
- [Bitcoin Examples](#bitcoin-examples)
- [Ethereum Examples](#ethereum-examples)
- [Cosmos Examples](#cosmos-examples)
- [Solana Examples](#solana-examples)
- [Multi-Chain Examples](#multi-chain-examples)
- [Advanced Scenarios](#advanced-scenarios)

## Basic Usage

### Starting Your First Regnet

```bash
# Start a Bitcoin regnet
regnet start btc

# Output:
# Starting btc regnet...
# ✓ btc regnet started successfully
# RPC endpoint: http://127.0.0.1:18443
```

### Checking Status

```bash
# Check status of all regnets
regnet status

# Check status of specific chain
regnet status eth
```

### Viewing Logs

```bash
# View last 50 lines of logs
regnet logs btc

# View last 100 lines
regnet logs btc --lines 100

# View only errors
regnet logs eth --level error
```

## Bitcoin Examples

### Example 1: Basic Bitcoin Testing

```bash
# Start Bitcoin regnet
regnet start btc

# The regnet starts with 101 pre-mined blocks (coinbase maturity)
# RPC is available at http://127.0.0.1:18443

# Use bitcoin-cli to interact
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 getblockchaininfo

# Get wallet balance
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 getbalance

# Generate new address
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 getnewaddress

# Mine blocks
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 generatetoaddress 10 <address>

# Stop when done
regnet stop btc
```

### Example 2: Testing Bitcoin Transactions

```bash
# Start fresh Bitcoin regnet
regnet reset btc
regnet start btc

# Create two addresses
ADDR1=$(bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 getnewaddress)
ADDR2=$(bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 getnewaddress)

# Mine blocks to first address
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 generatetoaddress 101 $ADDR1

# Check balance
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 getbalance

# Send transaction
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 sendtoaddress $ADDR2 1.5

# Mine block to confirm
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 generatetoaddress 1 $ADDR1

# Verify transaction
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 listunspent
```

### Example 3: Custom Bitcoin Configuration

Edit `~/.crypto-regnet/config/btc.json`:

```json
{
  "network": {
    "blockTime": 5
  },
  "mining": {
    "autoMine": true,
    "blockTime": 5,
    "initialBlocks": 200
  },
  "wallet": {
    "initialBalance": 100.0
  }
}
```

```bash
# Start with custom config
regnet start btc

# Now you have 200 initial blocks and faster block time
```

## Ethereum Examples

### Example 1: Basic Ethereum Testing

```bash
# Start Ethereum regnet
regnet start eth

# RPC is available at http://127.0.0.1:8545
# WebSocket at ws://127.0.0.1:8546

# Use curl to test RPC
curl -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# Get chain ID
curl -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'

# List accounts
curl -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_accounts","params":[],"id":1}'
```

### Example 2: Deploying Smart Contracts

```bash
# Start Ethereum regnet
regnet start eth

# Use web3.js or ethers.js in your application
```

JavaScript example with ethers.js:

```javascript
const { ethers } = require('ethers');

// Connect to regnet
const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');

// Get accounts
const accounts = await provider.listAccounts();
console.log('Accounts:', accounts);

// Get balance
const balance = await provider.getBalance(accounts[0]);
console.log('Balance:', ethers.formatEther(balance), 'ETH');

// Deploy contract
const signer = await provider.getSigner(0);
const factory = new ethers.ContractFactory(abi, bytecode, signer);
const contract = await factory.deploy();
await contract.waitForDeployment();
console.log('Contract deployed at:', await contract.getAddress());
```

### Example 3: Custom Ethereum Configuration

Edit `~/.crypto-regnet/config/eth.json`:

```json
{
  "network": {
    "chainId": 31337,
    "networkId": 31337
  },
  "genesis": {
    "gasLimit": "0x1fffffffffffff",
    "initialBalance": "10000000000000000000000",
    "accounts": [
      {
        "address": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb",
        "balance": "10000000000000000000000"
      }
    ]
  },
  "mining": {
    "blockTime": 2
  }
}
```

```bash
# Start with custom config
regnet start eth

# Now you have custom chain ID and pre-funded accounts
```

## Cosmos Examples

### Example 1: Basic Cosmos Testing

```bash
# Start Cosmos regnet
regnet start cosmos

# RPC is available at http://127.0.0.1:26657
# gRPC at localhost:9090
# REST API at http://127.0.0.1:1317

# Query node status
curl http://127.0.0.1:26657/status

# Query account balance
curl http://127.0.0.1:1317/cosmos/bank/v1beta1/balances/<address>

# Use the chain binary directly
gaiad query bank balances <address> --node http://127.0.0.1:26657
```

### Example 2: Cosmos Transactions

```bash
# Start Cosmos regnet
regnet start cosmos

# The validator account is pre-funded
# Get validator address from logs or config

# Send tokens
gaiad tx bank send <from-address> <to-address> 1000stake \
  --chain-id regnet-1 \
  --node http://127.0.0.1:26657 \
  --keyring-backend test \
  --yes

# Query transaction
gaiad query tx <tx-hash> --node http://127.0.0.1:26657

# Query block
gaiad query block --node http://127.0.0.1:26657
```

### Example 3: Custom Cosmos Configuration

Edit `~/.crypto-regnet/config/cosmos.json`:

```json
{
  "network": {
    "chainId": "test-chain-1",
    "blockTime": 3
  },
  "genesis": {
    "denom": "utest",
    "accounts": [
      {
        "name": "validator",
        "coins": "100000000000utest"
      },
      {
        "name": "alice",
        "coins": "50000000000utest"
      },
      {
        "name": "bob",
        "coins": "50000000000utest"
      }
    ]
  },
  "consensus": {
    "timeoutCommit": "3s"
  }
}
```

```bash
# Start with custom config
regnet start cosmos

# Now you have custom chain ID and multiple pre-funded accounts
```

## Solana Examples

### Example 1: Basic Solana Testing

```bash
# Start Solana test validator
regnet start solana

# The test validator starts with pre-funded accounts
# RPC is available at http://127.0.0.1:8899
# WebSocket at ws://127.0.0.1:8900

# Use solana CLI to interact
solana config set --url http://127.0.0.1:8899

# Check cluster info
solana cluster-version

# Get slot (block height)
solana slot

# Check balance
solana balance

# Stop when done
regnet stop solana
```

### Example 2: Deploying Solana Programs

```bash
# Start Solana regnet
regnet start solana

# Configure solana CLI
solana config set --url http://127.0.0.1:8899

# Create a new keypair
solana-keygen new --outfile ~/my-keypair.json

# Airdrop SOL for testing
solana airdrop 10

# Build your program
cargo build-bpf

# Deploy program
solana program deploy target/deploy/my_program.so

# View logs
regnet logs solana

# Reset for clean state
regnet reset solana
regnet start solana
```

### Example 3: Testing with Anchor Framework

```bash
# Start Solana test validator
regnet start solana

# In your Anchor project directory
# Update Anchor.toml to use local validator
# [provider]
# cluster = "localnet"
# wallet = "~/.config/solana/id.json"

# Run Anchor tests
anchor test --skip-local-validator

# The tests will use your running regnet instance
# View transaction logs
regnet logs solana --lines 200
```

## Multi-Chain Examples

### Example 1: Cross-Chain Development Environment

```bash
# Start all chains
regnet start-all

# Output shows status of each chain:
# ✓ btc: Started at http://127.0.0.1:18443
# ✓ eth: Started at http://127.0.0.1:8545
# ✓ cosmos: Started at http://127.0.0.1:26657

# Check status of all
regnet status

# Now you can test cross-chain applications
# Each chain runs independently on different ports
```

### Example 2: Testing Bridge Applications

```bash
# Start Bitcoin and Ethereum
regnet start btc
regnet start eth

# Run your bridge application that connects both chains
# Test deposits, withdrawals, and cross-chain transfers

# Monitor both chains
regnet logs btc --lines 20
regnet logs eth --lines 20

# Stop both when done
regnet stop btc
regnet stop eth
```

### Example 3: Multi-Chain Integration Tests

```bash
# Create profile for integration tests
regnet profile save integration-env

# Start all chains
regnet start-all

# Run your integration test suite
npm run test:integration

# Reset all chains for next test run
regnet stop-all
regnet reset btc
regnet reset eth
regnet reset cosmos

# Start fresh
regnet start-all
```

## Advanced Scenarios

### Scenario 1: Automated Testing Pipeline

```bash
#!/bin/bash
# test-pipeline.sh

# Start fresh environment
regnet reset btc
regnet reset eth
regnet start btc
regnet start eth

# Wait for chains to be ready
sleep 5

# Run tests
npm run test:e2e

# Capture exit code
TEST_EXIT=$?

# Collect logs
regnet logs btc --lines 1000 > logs/btc-test.log
regnet logs eth --lines 1000 > logs/eth-test.log

# Cleanup
regnet stop-all

# Exit with test result
exit $TEST_EXIT
```

### Scenario 2: Development with Hot Reload

```bash
# Terminal 1: Start regnets
regnet start-all

# Terminal 2: Run your app with hot reload
npm run dev

# Terminal 3: Monitor logs
watch -n 2 'regnet status'

# Terminal 4: Watch specific chain logs
tail -f ~/.crypto-regnet/logs/eth.log
```

### Scenario 3: Performance Testing

```bash
# Configure for performance testing
# Edit configs to optimize for speed:
# - Reduce block times
# - Increase gas limits
# - Disable unnecessary features

# Start chains
regnet start-all

# Run performance tests
npm run test:performance

# Monitor resource usage
regnet status

# Check logs for any issues
regnet logs btc --level warn
regnet logs eth --level warn
```

### Scenario 4: Debugging Failed Transactions

```bash
# Start Ethereum with debug APIs enabled
# Edit ~/.crypto-regnet/config/eth.json:
# "apis": ["eth", "net", "web3", "debug", "txpool"]

regnet start eth

# Send a transaction that might fail
# ...

# Debug the transaction
curl -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"debug_traceTransaction","params":["<tx-hash>"],"id":1}'

# Check transaction pool
curl -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"txpool_status","params":[],"id":1}'

# View detailed logs
regnet logs eth --level debug --lines 500
```

### Scenario 5: State Snapshots with Profiles

```bash
# Set up initial state
regnet start btc
# ... perform setup transactions ...

# Save this state as a profile
regnet profile save btc-with-transactions

# Later, restore this exact state
regnet stop btc
regnet profile load btc-with-transactions
regnet start btc

# Now you're back to the saved state
```

### Scenario 6: Port Conflict Resolution

```bash
# If you have port conflicts, enable auto-assignment
# Edit all configs to set "autoAssign": true

# Start chains - they'll find available ports
regnet start-all

# Check which ports were assigned
regnet status

# Output shows actual ports used:
# BTC: http://127.0.0.1:18543 (auto-assigned from 18443)
# ETH: http://127.0.0.1:8545 (default was available)
```

## Tips and Best Practices

### 1. Always Reset Between Test Runs

```bash
# For deterministic tests, always start fresh
regnet reset btc
regnet start btc
# Run tests
regnet stop btc
```

### 2. Use Profiles for Different Scenarios

```bash
# Create profiles for different test scenarios
regnet profile save quick-test      # Fast, minimal setup
regnet profile save full-test       # Complete setup
regnet profile save performance     # Optimized for speed
```

### 3. Monitor Logs During Development

```bash
# Keep a terminal open with logs
tail -f ~/.crypto-regnet/logs/eth.log | grep ERROR
```

### 4. Check Status Before Operations

```bash
# Always verify chain is running
regnet status eth
# Then perform operations
```

### 5. Clean Up After Testing

```bash
# Stop all chains when done
regnet stop-all

# Or use a cleanup script
trap "regnet stop-all" EXIT
```

## Troubleshooting Examples

### Example: Chain Won't Start

```bash
# Check logs for errors
regnet logs btc --level error

# Try resetting
regnet reset btc

# Check configuration
regnet config btc --view

# Try with default config
mv ~/.crypto-regnet/config/btc.json ~/.crypto-regnet/config/btc.json.backup
regnet start btc
```

### Example: RPC Not Responding

```bash
# Check if chain is actually running
regnet status eth

# Check if port is correct
netstat -an | grep 8545

# Try restarting
regnet stop eth
regnet start eth

# Check logs for RPC errors
regnet logs eth --level error
```

### Example: Out of Disk Space

```bash
# Check disk usage
du -sh ~/.crypto-regnet/data/*

# Clean up old data
regnet stop-all
regnet reset btc
regnet reset eth
regnet reset cosmos

# Or manually clean
rm -rf ~/.crypto-regnet/data/*/
```

---

For more information, see the main [README.md](README.md) or open an issue on GitHub.
