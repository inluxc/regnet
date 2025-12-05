# Solana Support

Solana blockchain support has been added to the Crypto Regnet Control System.

## What's New

### Configuration
- New Solana configuration file: `config/solana.json`
- Default RPC port: 8899
- Default WebSocket port: 8900
- Configurable slots per epoch (default: 32)
- Support for pre-funded initial accounts

### Adapter
- New `SolanaAdapter` class in `src/adapters/SolanaAdapter.ts`
- Implements the `ChainAdapter` interface
- Uses `solanalabs/solana:stable` Docker image
- Runs `solana-test-validator` for local development

### CLI Support
- Start Solana: `regnet start solana` or `regnet start sol`
- Stop Solana: `regnet stop solana`
- Check status: `regnet status solana`
- View logs: `regnet logs solana`
- Reset state: `regnet reset solana`

## Configuration Example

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

## Usage

### Starting Solana Test Validator

```bash
# Start with default configuration
regnet start solana

# Output:
# Starting solana regnet...
# ✓ solana regnet started successfully
# RPC endpoint: http://127.0.0.1:8899
# WebSocket: ws://127.0.0.1:8900
```

### Interacting with Solana

```bash
# Configure Solana CLI to use local validator
solana config set --url http://127.0.0.1:8899

# Check cluster version
solana cluster-version

# Get current slot
solana slot

# Airdrop SOL
solana airdrop 10

# Deploy a program
solana program deploy target/deploy/my_program.so
```

### Using with Anchor

```bash
# Start the validator
regnet start solana

# In your Anchor project, update Anchor.toml:
# [provider]
# cluster = "localnet"

# Run tests (skip Anchor's built-in validator)
anchor test --skip-local-validator
```

## Technical Details

### Endpoints
- **RPC**: `http://127.0.0.1:8899`
- **WebSocket**: `ws://127.0.0.1:8900`

### Docker Container
- Image: `solanalabs/solana:stable`
- Container name: `regnet-solana`
- Ledger data: Stored in configured `dataDir`

### RPC Methods Supported
The adapter supports all standard Solana JSON-RPC methods, including:
- `getHealth` - Health check
- `getSlot` - Get current slot (block height)
- `getBalance` - Get account balance
- `sendTransaction` - Submit transactions
- And all other standard Solana RPC methods

## Files Modified/Added

### New Files
- `config/solana.json` - Default Solana configuration
- `src/adapters/SolanaAdapter.ts` - Solana adapter implementation
- `src/adapters/SolanaAdapter.test.ts` - Unit tests for Solana adapter

### Modified Files
- `src/types/index.ts` - Added `ChainType.SOLANA` and `SolanaConfig` interface
- `src/controller/RegnetController.ts` - Added Solana support to controller
- `src/config/ConfigurationManager.ts` - Added Solana configuration validation
- `src/cli.ts` - Added Solana CLI command parsing
- `README.md` - Updated to mention Solana support
- `EXAMPLES.md` - Added Solana usage examples

## Testing

Run the Solana adapter tests:

```bash
npm test -- --testPathPattern=SolanaAdapter
```

All tests should pass, validating:
- Configuration validation
- Port validation
- Account configuration
- Slots per epoch configuration
