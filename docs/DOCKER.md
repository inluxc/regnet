# Docker Usage Guide

This document provides detailed information about using Docker with the Crypto Regnet Control System.

## Overview

The system uses Docker containers to run blockchain nodes, eliminating the need to install blockchain binaries directly on your system. Each blockchain type uses a specific Docker image:

- **Bitcoin**: `kylemanna/bitcoind`
- **Ethereum**: `ethereum/client-go` (official Geth client)
- **Cosmos**: `ghcr.io/cosmos/gaia` (Cosmos Hub)
- **Solana**: `solanalabs/solana` (official Solana Labs image)

## Docker Configuration

Each chain configuration includes a `docker` section:

```json
{
  "docker": {
    "image": "ethereum/client-go",
    "tag": "latest",
    "containerName": "regnet-eth",
    "network": "bridge"
  }
}
```

### Configuration Options

- **image**: Docker image name (e.g., `ethereum/client-go`)
- **tag**: Image version tag (e.g., `latest`, `v1.13.0`, `stable`)
- **containerName**: Custom name for the container (optional, auto-generated if not specified)
- **network**: Docker network mode (default: `bridge`)

## Common Docker Commands

### View Running Containers

```bash
# List all running containers
docker ps

# List all containers (including stopped)
docker ps -a

# Filter for regnet containers only
docker ps -a | grep regnet
```

### View Container Logs

```bash
# View logs from a specific container
docker logs regnet-btc

# Follow logs in real-time
docker logs -f regnet-eth

# View last 100 lines
docker logs --tail 100 regnet-cosmos
```

### Inspect Container

```bash
# View detailed container information
docker inspect regnet-btc

# View container resource usage
docker stats regnet-eth

# View container processes
docker top regnet-cosmos
```

### Execute Commands in Container

```bash
# Access container shell
docker exec -it regnet-btc sh

# Run a specific command
docker exec regnet-eth geth version

# Run bitcoin-cli inside container
docker exec regnet-btc bitcoin-cli -regtest getblockchaininfo
```

### Manage Containers

```bash
# Stop a container
docker stop regnet-btc

# Start a stopped container
docker start regnet-btc

# Restart a container
docker restart regnet-eth

# Remove a container
docker rm regnet-cosmos

# Force remove a running container
docker rm -f regnet-btc
```

### Manage Images

```bash
# List downloaded images
docker images

# Pull a specific image
docker pull ethereum/client-go:latest

# Remove an image
docker rmi ethereum/client-go:latest

# Remove unused images
docker image prune
```

## Troubleshooting

### Container Won't Start

1. Check if the port is already in use:
   ```bash
   # On Linux/macOS
   lsof -i :8545
   
   # On Windows
   netstat -ano | findstr :8545
   ```

2. Check Docker logs for errors:
   ```bash
   docker logs regnet-eth
   ```

3. Verify the image exists:
   ```bash
   docker images | grep ethereum
   ```

### Container Stops Unexpectedly

1. Check container exit code:
   ```bash
   docker inspect regnet-btc --format='{{.State.ExitCode}}'
   ```

2. View container logs:
   ```bash
   docker logs regnet-btc
   ```

3. Check system resources:
   ```bash
   docker stats
   ```

### Image Pull Fails

1. Check internet connection
2. Verify Docker Hub access:
   ```bash
   docker pull hello-world
   ```

3. Try pulling manually:
   ```bash
   docker pull kylemanna/bitcoind:latest
   ```

4. Check if behind a proxy (configure Docker proxy settings)

### Permission Denied

On Linux, if you get permission errors:

```bash
# Add your user to the docker group
sudo usermod -aG docker $USER

# Log out and log back in, or run:
newgrp docker

# Verify
docker ps
```

## Advanced Usage

### Custom Docker Networks

Create a custom network for your regnets:

```bash
# Create a network
docker network create regnet-network

# Update configuration to use custom network
# Edit config file and set: "network": "regnet-network"

# Start containers on the custom network
regnet start-all

# Containers can now communicate with each other by name
```

### Volume Management

Data is persisted in volumes mounted from your host:

```bash
# List volumes
docker volume ls

# Inspect a volume
docker volume inspect <volume-name>

# Clean up unused volumes
docker volume prune
```

### Resource Limits

Set resource limits in Docker run command (requires modifying adapter code):

```bash
# Example: Limit memory and CPU
docker run -d \
  --name regnet-eth \
  --memory="2g" \
  --cpus="1.5" \
  -p 8545:8545 \
  ethereum/client-go --dev
```

### Docker Compose (Future Enhancement)

For managing multiple containers, consider using Docker Compose:

```yaml
version: '3.8'
services:
  bitcoin:
    image: kylemanna/bitcoind:latest
    container_name: regnet-btc
    ports:
      - "18443:18443"
    volumes:
      - ./data/btc:/data
    command: -regtest -rpcport=18443
  
  ethereum:
    image: ethereum/client-go:latest
    container_name: regnet-eth
    ports:
      - "8545:8545"
    volumes:
      - ./data/eth:/data
    command: --dev --http --http.addr=0.0.0.0
```

## Best Practices

1. **Use Specific Tags**: Instead of `latest`, use specific version tags for reproducibility
   ```json
   {
     "docker": {
       "image": "ethereum/client-go",
       "tag": "v1.13.0"
     }
   }
   ```

2. **Clean Up Regularly**: Remove stopped containers and unused images
   ```bash
   docker container prune
   docker image prune
   ```

3. **Monitor Resources**: Keep an eye on container resource usage
   ```bash
   docker stats
   ```

4. **Backup Data**: The data directories are mounted from your host system, so back them up regularly

5. **Network Isolation**: Use custom networks for better isolation between different test environments

6. **Log Rotation**: Docker logs can grow large; configure log rotation:
   ```bash
   # Add to /etc/docker/daemon.json
   {
     "log-driver": "json-file",
     "log-opts": {
       "max-size": "10m",
       "max-file": "3"
     }
   }
   ```

## Security Considerations

1. **Don't Expose Ports Publicly**: Only bind to localhost (127.0.0.1) for development
2. **Use Strong RPC Passwords**: Even in development, use strong passwords
3. **Keep Images Updated**: Regularly update Docker images for security patches
4. **Limit Resources**: Set memory and CPU limits to prevent resource exhaustion
5. **Clean Up**: Remove containers and images when no longer needed

## Performance Tips

1. **Use SSD Storage**: Mount data directories on SSD for better performance
2. **Allocate Sufficient Memory**: Ensure Docker has enough memory allocated (especially on macOS/Windows)
3. **Use Local Networks**: Keep containers on the same Docker network for faster communication
4. **Prune Regularly**: Remove unused containers, images, and volumes to free up space

## References

- [Docker Documentation](https://docs.docker.com/)
- [Bitcoin Core Docker Image](https://hub.docker.com/r/kylemanna/bitcoind)
- [Geth Docker Image](https://hub.docker.com/r/ethereum/client-go)
- [Cosmos Gaia Docker Image](https://github.com/cosmos/gaia/pkgs/container/gaia)
