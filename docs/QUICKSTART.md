# Quick Start Guide

Get up and running with the Crypto Regnet Control System in minutes!

## Prerequisites

1. **Docker** (v20.10 or higher)
   ```bash
   docker --version
   ```

2. **Node.js** (v16 or higher)
   ```bash
   node --version
   ```

## Installation

1. **Clone and install dependencies:**
   ```bash
   git clone <repository-url>
   cd regnet
   npm install
   ```

2. **Verify Docker is running:**
   ```bash
   docker ps
   ```

## Basic Usage

### View Status

Check the status of all configured networks:

```bash
npm run dev -- status
```

Output:
```
BTC Network
──────────────────────────────────────────────────
Status: stopped
Endpoints:
  RPC:  http://127.0.0.1:18443

ETH Network
──────────────────────────────────────────────────
Status: stopped
Endpoints:
  RPC:  http://127.0.0.1:8545
  WS:   ws://127.0.0.1:8546

COSMOS Network
──────────────────────────────────────────────────
Status: stopped
Endpoints:
  RPC:  http://127.0.0.1:26657
  gRPC: http://127.0.0.1:9090
  API:  http://127.0.0.1:1317

SOLANA Network
──────────────────────────────────────────────────
Status: stopped
Endpoints:
  RPC:  http://127.0.0.1:8899
  WS:   ws://127.0.0.1:8900
```

### Start a Single Network

Start Bitcoin regtest:

```bash
npm run dev -- start btc
```

The system will:
1. Pull the Docker image (if not already downloaded)
2. Create a container
3. Start the Bitcoin node in regtest mode
4. Display the RPC endpoint

### Start All Networks

Start all configured blockchain networks:

```bash
npm run dev -- start-all
```

### Check Running Containers

View Docker containers:

```bash
docker ps
```

You should see containers like:
- `regnet-btc`
- `regnet-eth`
- `regnet-cosmos`
- `regnet-solana`

### Stop a Network

Stop Bitcoin regtest:

```bash
npm run dev -- stop btc
```

This will:
1. Gracefully stop the container
2. Remove the container
3. Preserve blockchain data in the data directory

### Stop All Networks

```bash
npm run dev -- stop-all
```

### View Logs

View logs from a running network:

```bash
npm run dev -- logs btc
```

With options:
```bash
npm run dev -- logs eth --level error --lines 100
```

### Reset a Network

Clear blockchain state but keep configuration:

```bash
npm run dev -- reset btc
```

## Configuration

Configuration files are located in `config/`:
- `config/btc.json` - Bitcoin configuration
- `config/eth.json` - Ethereum configuration
- `config/cosmos.json` - Cosmos configuration
- `config/solana.json` - Solana configuration

### Example: Change Bitcoin RPC Port

Edit `config/btc.json`:

```json
{
  "chainType": "btc",
  "dataDir": "~/.crypto-regnet/data/btc",
  "rpcPort": 18543,  // Changed from 18443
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

### Example: Use Specific Docker Image Version

Edit `config/eth.json`:

```json
{
  "docker": {
    "image": "ethereum/client-go",
    "tag": "v1.13.0",  // Specific version instead of "latest"
    "containerName": "regnet-eth",
    "network": "bridge"
  }
}
```

## Common Tasks

### Connect to Bitcoin RPC

Using bitcoin-cli:
```bash
docker exec regnet-btc bitcoin-cli -regtest getblockchaininfo
```

Using curl:
```bash
curl --user regtest:regtest \
  --data-binary '{"jsonrpc":"1.0","id":"test","method":"getblockchaininfo","params":[]}' \
  -H 'content-type: text/plain;' \
  http://127.0.0.1:18443/
```

### Connect to Ethereum RPC

Using curl:
```bash
curl -X POST \
  -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
  http://127.0.0.1:8545
```

Using Web3.js:
```javascript
const Web3 = require('web3');
const web3 = new Web3('http://127.0.0.1:8545');

async function getBlockNumber() {
  const blockNumber = await web3.eth.getBlockNumber();
  console.log('Current block:', blockNumber);
}
```

### Connect to Cosmos RPC

Using curl:
```bash
curl http://127.0.0.1:26657/status
```

Using cosmjs:
```javascript
const { StargateClient } = require('@cosmjs/stargate');

async function getStatus() {
  const client = await StargateClient.connect('http://127.0.0.1:26657');
  const height = await client.getHeight();
  console.log('Current height:', height);
}
```

### Connect to Solana RPC

Using curl:
```bash
curl -X POST \
  -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","id":1,"method":"getHealth"}' \
  http://127.0.0.1:8899
```

Using Solana CLI:
```bash
# Configure CLI
solana config set --url http://127.0.0.1:8899

# Get cluster info
solana cluster-version

# Get current slot
solana slot

# Request airdrop
solana airdrop 10
```

Using @solana/web3.js:
```javascript
const { Connection } = require('@solana/web3.js');

async function getSlot() {
  const connection = new Connection('http://127.0.0.1:8899', 'confirmed');
  const slot = await connection.getSlot();
  console.log('Current slot:', slot);
}
```

## Troubleshooting

### Docker Not Found

```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
```

### Port Already in Use

If you see "port already in use" errors:

1. Check what's using the port:
   ```bash
   lsof -i :18443  # On Linux/macOS
   ```

2. Either stop the conflicting service or change the port in the config

3. Or enable auto port assignment:
   ```json
   {
     "autoAssignPort": true
   }
   ```

### Container Won't Start

Check Docker logs:
```bash
docker logs regnet-btc
```

Remove and restart:
```bash
docker rm -f regnet-btc
npm run dev -- start btc
```

### Image Pull Fails

Manually pull the image:
```bash
docker pull kylemanna/bitcoind:latest
docker pull ethereum/client-go:latest
docker pull ghcr.io/cosmos/gaia:latest
docker pull solanalabs/solana:stable
```

## Next Steps

- Read [README.md](README.md) for complete documentation
- Check [DOCKER.md](DOCKER.md) for Docker-specific guidance
- See [EXAMPLES.md](EXAMPLES.md) for usage examples
- Review [TROUBLESHOOTING.md](TROUBLESHOOTING.md) for common issues

## Development

### Build the Project

```bash
npm run build
```

### Run Tests

```bash
npm test
```

### Link CLI Globally

```bash
npm link
regnet status  # Now works from anywhere
```

## Support

For issues or questions:
1. Check the documentation in this repository
2. Review Docker logs: `docker logs <container-name>`
3. Open an issue on GitHub

---

Happy testing! 🚀
