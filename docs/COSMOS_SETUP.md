# Cosmos Setup Guide

Cosmos SDK chains require initialization before they can start. This is different from Bitcoin and Ethereum which can start immediately.

## Current Limitation

The current Docker-based implementation doesn't automatically initialize Cosmos chains. This is a known limitation that will be addressed in a future update.

## Workaround Options

### Option 1: Use a Pre-Initialized Image

Create a custom Docker image with a pre-initialized chain:

```dockerfile
FROM tendermint/gaia:latest

# Initialize the chain
RUN gaiad init regnet-node --chain-id regnet-1

# Copy genesis file
COPY genesis.json /root/.gaia/config/genesis.json

# Expose ports
EXPOSE 26657 9090 1317

# Start command
CMD ["gaiad", "start"]
```

Build and use this image:
```bash
docker build -t my-cosmos-regnet .
```

Update `config/cosmos.json`:
```json
{
  "docker": {
    "image": "my-cosmos-regnet",
    "tag": "latest"
  }
}
```

### Option 2: Manual Initialization

Initialize the chain manually before starting:

```bash
# Create data directory
mkdir -p ~/.crypto-regnet/data/cosmos

# Run init in a temporary container
docker run --rm \
  -v ~/.crypto-regnet/data/cosmos:/root/.gaia \
  tendermint/gaia:latest \
  gaiad init regnet-node --chain-id regnet-1

# Add a validator key
docker run --rm \
  -v ~/.crypto-regnet/data/cosmos:/root/.gaia \
  tendermint/gaia:latest \
  gaiad keys add validator

# Create genesis account
docker run --rm \
  -v ~/.crypto-regnet/data/cosmos:/root/.gaia \
  tendermint/gaia:latest \
  gaiad add-genesis-account validator 100000000000stake

# Create genesis transaction
docker run --rm \
  -v ~/.crypto-regnet/data/cosmos:/root/.gaia \
  tendermint/gaia:latest \
  gaiad gentx validator 1000000000stake --chain-id regnet-1

# Collect genesis transactions
docker run --rm \
  -v ~/.crypto-regnet/data/cosmos:/root/.gaia \
  tendermint/gaia:latest \
  gaiad collect-gentxs

# Now you can start the chain
npm run dev -- start cosmos
```

### Option 3: Use Bitcoin and Ethereum Only

For now, you can use Bitcoin and Ethereum which work out of the box:

```bash
npm run dev -- start btc
npm run dev -- start eth
```

## Future Enhancement

A future update will add automatic initialization support that will:

1. Check if the chain is initialized
2. Run `gaiad init` if needed
3. Generate a default genesis file
4. Create validator keys
5. Set up genesis accounts and validators
6. Then start the chain

## Alternative: Use Ignite CLI

For Cosmos development, consider using [Ignite CLI](https://ignite.com/) which provides a complete development environment:

```bash
# Install Ignite
curl https://get.ignite.com/cli! | bash

# Create a new chain
ignite scaffold chain mychain

# Start the chain
ignite chain serve
```

## Docker Compose Alternative

You can also use Docker Compose for more control:

```yaml
version: '3.8'
services:
  cosmos:
    image: tendermint/gaia:latest
    container_name: regnet-cosmos
    ports:
      - "26657:26657"
      - "9090:9090"
      - "1317:1317"
    volumes:
      - ./data/cosmos:/root/.gaia
    command: >
      sh -c "
      if [ ! -f /root/.gaia/config/genesis.json ]; then
        gaiad init regnet-node --chain-id regnet-1 &&
        gaiad keys add validator --keyring-backend test &&
        gaiad add-genesis-account validator 100000000000stake --keyring-backend test &&
        gaiad gentx validator 1000000000stake --chain-id regnet-1 --keyring-backend test &&
        gaiad collect-gentxs
      fi &&
      gaiad start
      "
```

Start with:
```bash
docker-compose up -d
```

## Status

- ✅ Bitcoin: Fully supported
- ✅ Ethereum: Fully supported  
- ⚠️ Cosmos: Requires manual initialization (workaround available)

## Contributing

If you'd like to help implement automatic Cosmos initialization, please see the [Contributing Guide](CONTRIBUTING.md) or open an issue on GitHub.
