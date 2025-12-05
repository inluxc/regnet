# Configuration Guide

This document provides detailed information about configuring the Crypto Regnet Control System.

## Table of Contents

- [Configuration Overview](#configuration-overview)
- [Configuration File Locations](#configuration-file-locations)
- [Bitcoin Configuration](#bitcoin-configuration)
- [Ethereum Configuration](#ethereum-configuration)
- [Cosmos Configuration](#cosmos-configuration)
- [Solana Configuration](#solana-configuration)
- [Global Settings](#global-settings)
- [Configuration Profiles](#configuration-profiles)
- [Advanced Configuration](#advanced-configuration)

## Configuration Overview

The Crypto Regnet Control System uses JSON configuration files to define how each blockchain regnet operates. Each blockchain type has its own configuration file with chain-specific options.

### Configuration Hierarchy

1. **Global Settings** (`generic.config.json`) - System-wide defaults
2. **Chain-Specific Configs** (`btc.json`, `eth.json`, `cosmos.json`, `solana.json`) - Per-chain settings
3. **Profiles** (`profiles/*.json`) - Saved configuration snapshots

## Configuration File Locations

All configuration files are stored in the `~/.crypto-regnet/` directory:

```
~/.crypto-regnet/
├── config/
│   ├── btc.json           # Bitcoin configuration
│   ├── eth.json           # Ethereum configuration
│   ├── cosmos.json        # Cosmos configuration
│   ├── solana.json        # Solana configuration
│   ├── generic.json       # Global settings
│   └── profiles/          # Saved profiles
│       ├── profile1.json
│       └── profile2.json
├── data/                  # Blockchain data directories
│   ├── btc/
│   ├── eth/
│   ├── cosmos/
│   └── solana/
└── logs/                  # Log files
    ├── btc.log
    ├── eth.log
    ├── cosmos.log
    └── solana.log
```

## Bitcoin Configuration

### Full Configuration Reference

File: `~/.crypto-regnet/config/btc.json`

```json
{
  "chainType": "btc",
  "enabled": true,
  
  "network": {
    "mode": "regtest",
    "blockTime": 10,
    "difficulty": 1
  },
  
  "node": {
    "binary": "bitcoind",
    "binaryPath": null,
    "dataDir": "~/.crypto-regnet/data/btc",
    "configFile": "bitcoin.conf"
  },
  
  "ports": {
    "rpc": 18443,
    "p2p": 18444,
    "autoAssign": true
  },
  
  "rpc": {
    "enabled": true,
    "host": "127.0.0.1",
    "user": "regnet",
    "password": "regnet123",
    "allowIp": ["127.0.0.1"],
    "timeout": 30
  },
  
  "mining": {
    "autoMine": true,
    "mineOnDemand": false,
    "blockTime": 10,
    "initialBlocks": 101
  },
  
  "wallet": {
    "createDefault": true,
    "defaultName": "regnet_wallet",
    "initialBalance": 50.0,
    "addresses": []
  },
  
  "advanced": {
    "txIndex": true,
    "addressIndex": false,
    "pruneMode": false,
    "maxConnections": 10,
    "customArgs": []
  }
}
```

### Bitcoin Configuration Options

#### Network Settings

- **`mode`** (string): Network mode
  - Default: `"regtest"`
  - Options: `"regtest"` (only regtest supported)

- **`blockTime`** (number): Target time between blocks in seconds
  - Default: `10`
  - Range: `1-3600`
  - Note: In regtest, blocks are mined on demand

- **`difficulty`** (number): Mining difficulty
  - Default: `1`
  - Range: `1-1000000`
  - Note: Keep low for regtest

#### Node Settings

- **`binary`** (string): Name of the Bitcoin binary
  - Default: `"bitcoind"`
  - Example: `"bitcoind"`, `"/usr/local/bin/bitcoind"`

- **`binaryPath`** (string|null): Full path to binary (overrides PATH lookup)
  - Default: `null` (uses PATH)
  - Example: `"/opt/bitcoin/bin/bitcoind"`

- **`dataDir`** (string): Directory for blockchain data
  - Default: `"~/.crypto-regnet/data/btc"`
  - Note: Tilde (~) expands to home directory

- **`configFile`** (string): Name of Bitcoin config file
  - Default: `"bitcoin.conf"`

#### Port Settings

- **`rpc`** (number): RPC port
  - Default: `18443` (standard regtest port)
  - Range: `1024-65535`

- **`p2p`** (number): P2P network port
  - Default: `18444`
  - Range: `1024-65535`

- **`autoAssign`** (boolean): Automatically find available ports if conflict
  - Default: `true`
  - Recommended: `true` for development

#### RPC Settings

- **`enabled`** (boolean): Enable RPC interface
  - Default: `true`
  - Note: Required for most operations

- **`host`** (string): RPC bind address
  - Default: `"127.0.0.1"`
  - Security: Keep as localhost for regtest

- **`user`** (string): RPC username
  - Default: `"regnet"`

- **`password`** (string): RPC password
  - Default: `"regnet123"`
  - Security: Change for shared environments

- **`allowIp`** (array): Allowed IP addresses
  - Default: `["127.0.0.1"]`
  - Security: Restrict to localhost

- **`timeout`** (number): RPC timeout in seconds
  - Default: `30`
  - Range: `5-300`

#### Mining Settings

- **`autoMine`** (boolean): Automatically mine initial blocks on start
  - Default: `true`

- **`mineOnDemand`** (boolean): Mine blocks only when transactions are pending
  - Default: `false`

- **`blockTime`** (number): Target block time in seconds
  - Default: `10`

- **`initialBlocks`** (number): Number of blocks to mine on startup
  - Default: `101`
  - Note: 101 blocks needed for coinbase maturity

#### Wallet Settings

- **`createDefault`** (boolean): Create default wallet on start
  - Default: `true`

- **`defaultName`** (string): Name of default wallet
  - Default: `"regnet_wallet"`

- **`initialBalance`** (number): Initial balance in BTC
  - Default: `50.0`
  - Note: Achieved by mining to wallet address

- **`addresses`** (array): Pre-generated addresses
  - Default: `[]`
  - Example: `["bcrt1q...", "bcrt1q..."]`

#### Advanced Settings

- **`txIndex`** (boolean): Enable transaction index
  - Default: `true`
  - Note: Required for `getrawtransaction` on non-wallet txs

- **`addressIndex`** (boolean): Enable address index
  - Default: `false`
  - Note: Increases disk usage

- **`pruneMode`** (boolean): Enable blockchain pruning
  - Default: `false`
  - Note: Not recommended for regtest

- **`maxConnections`** (number): Maximum peer connections
  - Default: `10`
  - Range: `0-125`

- **`customArgs`** (array): Additional bitcoind arguments
  - Default: `[]`
  - Example: `["-debug=net", "-debug=rpc"]`

### Common Bitcoin Configurations

#### Fast Testing (Instant Blocks)

```json
{
  "mining": {
    "autoMine": true,
    "blockTime": 0,
    "initialBlocks": 101
  }
}
```

#### Large Initial Balance

```json
{
  "mining": {
    "initialBlocks": 500
  },
  "wallet": {
    "initialBalance": 250.0
  }
}
```

#### Debug Mode

```json
{
  "advanced": {
    "customArgs": ["-debug=1", "-printtoconsole"]
  }
}
```

## Ethereum Configuration

### Full Configuration Reference

File: `~/.crypto-regnet/config/eth.json`

```json
{
  "chainType": "eth",
  "enabled": true,
  
  "network": {
    "mode": "dev",
    "chainId": 1337,
    "networkId": 1337,
    "consensus": "clique"
  },
  
  "node": {
    "binary": "geth",
    "binaryPath": null,
    "dataDir": "~/.crypto-regnet/data/eth",
    "genesisFile": "genesis.json"
  },
  
  "ports": {
    "rpc": 8545,
    "ws": 8546,
    "p2p": 30303,
    "autoAssign": true
  },
  
  "rpc": {
    "enabled": true,
    "host": "127.0.0.1",
    "cors": ["*"],
    "vhosts": ["*"],
    "apis": ["eth", "net", "web3", "personal", "miner", "debug", "txpool"],
    "timeout": 30
  },
  
  "ws": {
    "enabled": true,
    "host": "127.0.0.1",
    "origins": ["*"],
    "apis": ["eth", "net", "web3"]
  },
  
  "mining": {
    "autoMine": true,
    "mineOnDemand": false,
    "blockTime": 0,
    "etherbase": null
  },
  
  "genesis": {
    "gasLimit": "0x1fffffffffffff",
    "difficulty": "0x1",
    "initialBalance": "1000000000000000000000",
    "accounts": [],
    "allocations": {}
  },
  
  "advanced": {
    "gcMode": "archive",
    "syncMode": "full",
    "maxPeers": 10,
    "cache": 1024,
    "customArgs": []
  }
}
```

### Ethereum Configuration Options

#### Network Settings

- **`mode`** (string): Network mode
  - Default: `"dev"`
  - Options: `"dev"` (development mode)

- **`chainId`** (number): Chain ID
  - Default: `1337`
  - Range: `1-999999`
  - Note: Use unique ID to avoid conflicts

- **`networkId`** (number): Network ID
  - Default: `1337`
  - Note: Usually same as chainId

- **`consensus`** (string): Consensus mechanism
  - Default: `"clique"`
  - Options: `"clique"`, `"ethash"`

#### Port Settings

- **`rpc`** (number): HTTP RPC port
  - Default: `8545`

- **`ws`** (number): WebSocket port
  - Default: `8546`

- **`p2p`** (number): P2P network port
  - Default: `30303`

- **`autoAssign`** (boolean): Auto-assign ports on conflict
  - Default: `true`

#### RPC Settings

- **`enabled`** (boolean): Enable HTTP RPC
  - Default: `true`

- **`host`** (string): RPC bind address
  - Default: `"127.0.0.1"`

- **`cors`** (array): CORS allowed origins
  - Default: `["*"]`
  - Production: Restrict to specific origins

- **`vhosts`** (array): Allowed virtual hosts
  - Default: `["*"]`

- **`apis`** (array): Enabled RPC APIs
  - Default: `["eth", "net", "web3", "personal", "miner", "debug", "txpool"]`
  - Options: `"eth"`, `"net"`, `"web3"`, `"personal"`, `"miner"`, `"debug"`, `"txpool"`, `"admin"`

- **`timeout`** (number): RPC timeout in seconds
  - Default: `30`

#### WebSocket Settings

- **`enabled`** (boolean): Enable WebSocket
  - Default: `true`

- **`host`** (string): WebSocket bind address
  - Default: `"127.0.0.1"`

- **`origins`** (array): Allowed origins
  - Default: `["*"]`

- **`apis`** (array): Enabled WebSocket APIs
  - Default: `["eth", "net", "web3"]`

#### Mining Settings

- **`autoMine`** (boolean): Auto-mine blocks
  - Default: `true`

- **`mineOnDemand`** (boolean): Mine only when transactions pending
  - Default: `false`

- **`blockTime`** (number): Block time in seconds
  - Default: `0` (instant)
  - Range: `0-3600`

- **`etherbase`** (string|null): Mining reward address
  - Default: `null` (uses first account)
  - Example: `"0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb"`

#### Genesis Settings

- **`gasLimit`** (string): Block gas limit (hex)
  - Default: `"0x1fffffffffffff"` (very high)
  - Example: `"0x1c9c380"` (30M gas)

- **`difficulty`** (string): Initial difficulty (hex)
  - Default: `"0x1"`

- **`initialBalance`** (string): Initial balance for accounts (wei)
  - Default: `"1000000000000000000000"` (1000 ETH)

- **`accounts`** (array): Pre-funded accounts
  - Default: `[]`
  - Example:
    ```json
    [
      {
        "address": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb",
        "balance": "10000000000000000000000",
        "privateKey": "0x..."
      }
    ]
    ```

- **`allocations`** (object): Genesis allocations
  - Default: `{}`
  - Example:
    ```json
    {
      "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb": {
        "balance": "1000000000000000000000"
      }
    }
    ```

#### Advanced Settings

- **`gcMode`** (string): Garbage collection mode
  - Default: `"archive"`
  - Options: `"full"`, `"archive"`
  - Note: Use `"archive"` to keep all state

- **`syncMode`** (string): Sync mode
  - Default: `"full"`
  - Options: `"full"`, `"fast"`, `"light"`

- **`maxPeers`** (number): Maximum peers
  - Default: `10`

- **`cache`** (number): Cache size in MB
  - Default: `1024`
  - Range: `128-8192`

- **`customArgs`** (array): Additional geth arguments
  - Default: `[]`
  - Example: `["--verbosity=5", "--trace"]`

### Common Ethereum Configurations

#### Smart Contract Development

```json
{
  "network": {
    "chainId": 31337
  },
  "mining": {
    "blockTime": 0
  },
  "genesis": {
    "gasLimit": "0x1fffffffffffff",
    "initialBalance": "10000000000000000000000"
  },
  "rpc": {
    "apis": ["eth", "net", "web3", "debug"]
  }
}
```

#### Realistic Block Times

```json
{
  "mining": {
    "blockTime": 12
  }
}
```

#### Multiple Pre-funded Accounts

```json
{
  "genesis": {
    "accounts": [
      {
        "address": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb",
        "balance": "10000000000000000000000"
      },
      {
        "address": "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
        "balance": "10000000000000000000000"
      }
    ]
  }
}
```

## Cosmos Configuration

### Full Configuration Reference

File: `~/.crypto-regnet/config/cosmos.json`

```json
{
  "chainType": "cosmos",
  "enabled": true,
  
  "network": {
    "chainId": "regnet-1",
    "chainName": "Cosmos Regnet",
    "consensus": "tendermint",
    "blockTime": 5
  },
  
  "node": {
    "binary": "gaiad",
    "binaryPath": null,
    "dataDir": "~/.crypto-regnet/data/cosmos",
    "configDir": "config",
    "moniker": "regnet-node"
  },
  
  "ports": {
    "rpc": 26657,
    "grpc": 9090,
    "api": 1317,
    "p2p": 26656,
    "prometheus": 26660,
    "autoAssign": true
  },
  
  "rpc": {
    "enabled": true,
    "host": "127.0.0.1",
    "cors": ["*"],
    "maxOpenConnections": 900,
    "timeout": 30
  },
  
  "grpc": {
    "enabled": true,
    "host": "127.0.0.1",
    "maxRecvMsgSize": 10485760,
    "maxSendMsgSize": 2147483647
  },
  
  "api": {
    "enabled": true,
    "host": "127.0.0.1",
    "swagger": true,
    "enableUnsafeCors": true
  },
  
  "genesis": {
    "denom": "stake",
    "bondDenom": "stake",
    "mintDenom": "stake",
    "chainId": "regnet-1",
    "accounts": [
      {
        "name": "validator",
        "address": null,
        "mnemonic": null,
        "coins": "100000000000stake"
      }
    ],
    "validators": [
      {
        "name": "validator",
        "stake": "1000000000stake",
        "commission": {
          "rate": "0.1",
          "maxRate": "0.2",
          "maxChangeRate": "0.01"
        }
      }
    ]
  },
  
  "consensus": {
    "timeoutPropose": "3s",
    "timeoutPrevote": "1s",
    "timeoutPrecommit": "1s",
    "timeoutCommit": "5s",
    "createEmptyBlocks": true,
    "createEmptyBlocksInterval": "0s"
  },
  
  "staking": {
    "unbondingTime": "1814400s",
    "maxValidators": 100,
    "maxEntries": 7,
    "historicalEntries": 10000,
    "bondDenom": "stake"
  },
  
  "advanced": {
    "pruning": "default",
    "pruningKeepRecent": "0",
    "pruningInterval": "0",
    "minGasPrice": "0.001stake",
    "indexer": "kv",
    "customArgs": []
  }
}
```

### Cosmos Configuration Options

#### Network Settings

- **`chainId`** (string): Chain ID
  - Default: `"regnet-1"`
  - Format: `"name-number"`

- **`chainName`** (string): Human-readable chain name
  - Default: `"Cosmos Regnet"`

- **`consensus`** (string): Consensus mechanism
  - Default: `"tendermint"`

- **`blockTime`** (number): Target block time in seconds
  - Default: `5`
  - Range: `1-60`

#### Node Settings

- **`binary`** (string): Chain binary name
  - Default: `"gaiad"`
  - Examples: `"gaiad"`, `"osmosisd"`, `"junod"`

- **`binaryPath`** (string|null): Full path to binary
  - Default: `null`

- **`dataDir`** (string): Data directory
  - Default: `"~/.crypto-regnet/data/cosmos"`

- **`configDir`** (string): Config subdirectory
  - Default: `"config"`

- **`moniker`** (string): Node moniker
  - Default: `"regnet-node"`

#### Port Settings

- **`rpc`** (number): Tendermint RPC port
  - Default: `26657`

- **`grpc`** (number): gRPC port
  - Default: `9090`

- **`api`** (number): REST API port
  - Default: `1317`

- **`p2p`** (number): P2P port
  - Default: `26656`

- **`prometheus`** (number): Prometheus metrics port
  - Default: `26660`

- **`autoAssign`** (boolean): Auto-assign ports
  - Default: `true`

#### Genesis Settings

- **`denom`** (string): Base denomination
  - Default: `"stake"`

- **`bondDenom`** (string): Staking denomination
  - Default: `"stake"`

- **`accounts`** (array): Genesis accounts
  - Example:
    ```json
    [
      {
        "name": "alice",
        "address": "cosmos1...",
        "mnemonic": "word1 word2 ...",
        "coins": "100000000000stake"
      }
    ]
    ```

- **`validators`** (array): Genesis validators
  - Example:
    ```json
    [
      {
        "name": "validator",
        "stake": "1000000000stake",
        "commission": {
          "rate": "0.1",
          "maxRate": "0.2",
          "maxChangeRate": "0.01"
        }
      }
    ]
    ```

#### Consensus Settings

- **`timeoutPropose`** (string): Propose timeout
  - Default: `"3s"`

- **`timeoutPrevote`** (string): Prevote timeout
  - Default: `"1s"`

- **`timeoutPrecommit`** (string): Precommit timeout
  - Default: `"1s"`

- **`timeoutCommit`** (string): Commit timeout (block time)
  - Default: `"5s"`

- **`createEmptyBlocks`** (boolean): Create blocks without transactions
  - Default: `true`

### Common Cosmos Configurations

#### Fast Testing

```json
{
  "consensus": {
    "timeoutCommit": "1s"
  },
  "network": {
    "blockTime": 1
  }
}
```

#### Multiple Validators

```json
{
  "genesis": {
    "validators": [
      {
        "name": "validator1",
        "stake": "1000000000stake"
      },
      {
        "name": "validator2",
        "stake": "1000000000stake"
      }
    ]
  }
}
```

## Solana Configuration

### Full Configuration Reference

File: `~/.crypto-regnet/config/solana.json`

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

### Solana Configuration Options

#### Basic Settings

- **`chainType`** (string): Chain type identifier
  - Value: `"solana"`
  - Required: Yes

- **`dataDir`** (string): Directory for ledger data
  - Default: `"~/.crypto-regnet/data/solana"`
  - Note: Stores ledger and account data

- **`rpcPort`** (number): JSON-RPC HTTP port
  - Default: `8899`
  - Range: `1024-65535`
  - Note: Standard Solana RPC port

- **`wsPort`** (number): WebSocket port
  - Default: `8900`
  - Range: `1024-65535`
  - Note: For real-time subscriptions

- **`autoAssignPort`** (boolean): Auto-assign ports on conflict
  - Default: `true`
  - Recommended: `true` for development

#### Network Settings

- **`slotsPerEpoch`** (number): Number of slots per epoch
  - Default: `32`
  - Range: `8-432000`
  - Note: Lower values for faster epoch transitions in testing
  - Production: `432000` (approximately 2 days)

#### Account Settings

- **`initialAccounts`** (array): Pre-funded accounts
  - Default: One account with 500 SOL
  - Format:
    ```json
    [
      {
        "pubkey": "11111111111111111111111111111111",
        "lamports": 500000000000
      }
    ]
    ```
  - Note: 1 SOL = 1,000,000,000 lamports

**Account Properties:**

- **`pubkey`** (string): Account public key
  - Format: Base58 encoded string
  - Length: 32-44 characters

- **`lamports`** (number): Initial balance in lamports
  - Range: `0-18446744073709551615` (u64 max)
  - Example: `500000000000` = 500 SOL

#### Docker Settings

- **`docker.image`** (string): Docker image name
  - Default: `"solanalabs/solana"`
  - Official: `"solanalabs/solana"`

- **`docker.tag`** (string): Image tag/version
  - Default: `"stable"`
  - Options: `"stable"`, `"v1.18"`, `"latest"`
  - Recommended: Use specific version tags for reproducibility

- **`docker.containerName`** (string): Container name
  - Default: `"regnet-solana"`
  - Note: Must be unique per instance

- **`docker.network`** (string): Docker network mode
  - Default: `"bridge"`
  - Options: `"bridge"`, `"host"`

### Common Solana Configurations

#### Fast Epoch Transitions

```json
{
  "slotsPerEpoch": 8,
  "initialAccounts": [
    {
      "pubkey": "11111111111111111111111111111111",
      "lamports": 1000000000000
    }
  ]
}
```

#### Multiple Pre-funded Accounts

```json
{
  "initialAccounts": [
    {
      "pubkey": "11111111111111111111111111111111",
      "lamports": 500000000000
    },
    {
      "pubkey": "22222222222222222222222222222222",
      "lamports": 500000000000
    },
    {
      "pubkey": "33333333333333333333333333333333",
      "lamports": 500000000000
    }
  ]
}
```

#### Program Development

```json
{
  "slotsPerEpoch": 32,
  "initialAccounts": [
    {
      "pubkey": "YourWalletPublicKey",
      "lamports": 10000000000000
    }
  ]
}
```

#### Anchor Framework Testing

```json
{
  "rpcPort": 8899,
  "wsPort": 8900,
  "slotsPerEpoch": 32,
  "initialAccounts": [
    {
      "pubkey": "YourAnchorWalletPubkey",
      "lamports": 1000000000000
    }
  ]
}
```

### Solana RPC Methods

The test validator supports all standard Solana JSON-RPC methods:

**Common Methods:**
- `getHealth` - Health check
- `getSlot` - Get current slot
- `getBlockHeight` - Get current block height
- `getBalance` - Get account balance
- `getAccountInfo` - Get account data
- `sendTransaction` - Submit transaction
- `simulateTransaction` - Simulate transaction
- `getRecentBlockhash` - Get recent blockhash
- `getSignatureStatuses` - Get transaction statuses
- `requestAirdrop` - Request SOL airdrop

**Program Methods:**
- `getProgramAccounts` - Get program accounts
- `getMultipleAccounts` - Get multiple accounts

**Subscription Methods (WebSocket):**
- `accountSubscribe` - Subscribe to account changes
- `logsSubscribe` - Subscribe to transaction logs
- `signatureSubscribe` - Subscribe to transaction confirmations
- `slotSubscribe` - Subscribe to slot changes

### Connecting to Solana Test Validator

#### Using Solana CLI

```bash
# Configure CLI to use local validator
solana config set --url http://127.0.0.1:8899

# Verify connection
solana cluster-version

# Check balance
solana balance

# Airdrop SOL
solana airdrop 10
```

#### Using Anchor

Update `Anchor.toml`:

```toml
[provider]
cluster = "localnet"
wallet = "~/.config/solana/id.json"

[programs.localnet]
your_program = "YourProgramId"
```

#### Using JavaScript/TypeScript

```javascript
import { Connection, clusterApiUrl } from '@solana/web3.js';

// Connect to local validator
const connection = new Connection('http://127.0.0.1:8899', 'confirmed');

// Get slot
const slot = await connection.getSlot();
console.log('Current slot:', slot);
```

#### Using Rust

```rust
use solana_client::rpc_client::RpcClient;

let rpc_url = "http://127.0.0.1:8899";
let client = RpcClient::new(rpc_url.to_string());

let slot = client.get_slot()?;
println!("Current slot: {}", slot);
```

### Troubleshooting Solana Configuration

#### Port Already in Use

```json
{
  "autoAssignPort": true
}
```

Or manually specify different ports:

```json
{
  "rpcPort": 8999,
  "wsPort": 9000
}
```

#### Insufficient Initial Balance

Increase lamports for accounts:

```json
{
  "initialAccounts": [
    {
      "pubkey": "YourPubkey",
      "lamports": 10000000000000
    }
  ]
}
```

#### Slow Epoch Transitions

Reduce slots per epoch:

```json
{
  "slotsPerEpoch": 8
}
```

## Global Settings

File: `~/.crypto-regnet/config/generic.json`

```json
{
  "version": "1.0.0",
  "dataDir": "~/.crypto-regnet/data",
  "logsDir": "~/.crypto-regnet/logs",
  "configDir": "~/.crypto-regnet/config",
  "defaultProfile": "default",
  
  "settings": {
    "autoStart": false,
    "autoRestart": false,
    "logLevel": "info",
    "logRotation": {
      "enabled": true,
      "maxSize": "100MB",
      "maxFiles": 10
    },
    "healthCheck": {
      "enabled": true,
      "intervalSeconds": 30
    },
    "startup": {
      "timeoutSeconds": 120,
      "retries": 3
    }
  },
  
  "portRanges": {
    "btc": {
      "rpcStart": 18443,
      "p2pStart": 18444
    },
    "eth": {
      "rpcStart": 8545,
      "wsStart": 8546
    },
    "cosmos": {
      "rpcStart": 26657,
      "grpcStart": 9090,
      "apiStart": 1317
    },
    "solana": {
      "rpcStart": 8899,
      "wsStart": 8900
    }
  }
}
```

## Configuration Profiles

Profiles allow you to save and restore complete configuration sets.

### Creating a Profile

```bash
# Configure your chains
# Edit ~/.crypto-regnet/config/*.json

# Save as profile
regnet profile save my-profile
```

### Profile File Format

File: `~/.crypto-regnet/config/profiles/my-profile.json`

```json
{
  "name": "my-profile",
  "createdAt": "2024-01-15T10:30:00.000Z",
  "chains": {
    "btc": {
      // Full BTC configuration
    },
    "eth": {
      // Full ETH configuration
    },
    "cosmos": {
      // Full Cosmos configuration
    },
    "solana": {
      // Full Solana configuration
    }
  }
}
```

### Loading a Profile

```bash
regnet profile load my-profile
```

## Advanced Configuration

### Custom Binary Paths

If binaries are not in PATH:

```json
{
  "node": {
    "binaryPath": "/opt/bitcoin/bin/bitcoind"
  }
}
```

### Custom Data Directories

```json
{
  "node": {
    "dataDir": "/mnt/ssd/regnet-data/btc"
  }
}
```

### Debug Logging

```json
{
  "advanced": {
    "customArgs": ["-debug=1", "-printtoconsole"]
  }
}
```

### Resource Limits

```json
{
  "advanced": {
    "maxConnections": 5,
    "cache": 512
  }
}
```

## Configuration Validation

The system validates configurations on startup. Common validation errors:

- **Invalid port numbers**: Must be 1024-65535
- **Invalid chain IDs**: Must be positive integers (ETH) or valid format (Cosmos)
- **Missing binaries**: Binary must exist and be executable
- **Invalid paths**: Directories must be writable

To validate configuration:

```bash
regnet config btc --view
```

---

For more information, see [README.md](README.md) or [EXAMPLES.md](EXAMPLES.md).
