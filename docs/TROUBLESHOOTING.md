# Troubleshooting Guide

This guide helps you diagnose and resolve common issues with the Crypto Regnet Control System.

## Table of Contents

- [Quick Diagnostics](#quick-diagnostics)
- [Installation Issues](#installation-issues)
- [Startup Issues](#startup-issues)
- [Runtime Issues](#runtime-issues)
- [Configuration Issues](#configuration-issues)
- [Network Issues](#network-issues)
- [Performance Issues](#performance-issues)
- [Chain-Specific Issues](#chain-specific-issues)
- [Getting Help](#getting-help)

## Quick Diagnostics

When encountering issues, run these commands first:

```bash
# Check status of all chains
regnet status

# View recent logs with errors
regnet logs btc --level error --lines 50
regnet logs eth --level error --lines 50
regnet logs cosmos --level error --lines 50
regnet logs solana --level error --lines 50

# Verify configuration
regnet config btc --view
regnet config eth --view
regnet config cosmos --view
regnet config solana --view

# Check Docker images
docker images | grep -E "bitcoind|client-go|gaia|solana"
```

## Installation Issues

### Issue: npm install fails

**Symptoms:**
```
npm ERR! code EACCES
npm ERR! syscall access
```

**Solutions:**

1. **Fix npm permissions:**
```bash
# Option 1: Use nvm (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install node

# Option 2: Fix global directory
mkdir ~/.npm-global
npm config set prefix '~/.npm-global'
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.bashrc
source ~/.bashrc
```

2. **Use sudo (not recommended):**
```bash
sudo npm install -g
```

### Issue: TypeScript compilation fails

**Symptoms:**
```
error TS2307: Cannot find module
```

**Solutions:**

1. **Clean and reinstall:**
```bash
rm -rf node_modules package-lock.json
npm install
npm run build
```

2. **Check Node.js version:**
```bash
node --version  # Should be v16 or higher
npm --version
```

3. **Update TypeScript:**
```bash
npm install -D typescript@latest
```

### Issue: Binary not found after installation

**Symptoms:**
```
regnet: command not found
```

**Solutions:**

1. **Link the package:**
```bash
npm link
```

2. **Add to PATH:**
```bash
export PATH="$PATH:$(pwd)/dist"
```

3. **Use npx:**
```bash
npx regnet start btc
```

## Startup Issues

### Issue: Chain won't start

**Symptoms:**
```
✗ Failed to start btc: Startup timeout
```

**Diagnostic Steps:**

1. **Check logs:**
```bash
regnet logs btc --level error
```

2. **Verify binary exists:**
```bash
which bitcoind
bitcoind --version
```

3. **Check port availability:**
```bash
# macOS/Linux
lsof -i :18443

# Windows
netstat -ano | findstr :18443
```

4. **Test binary directly:**
```bash
bitcoind -regtest -datadir=/tmp/test-btc
# Press Ctrl+C to stop
```

**Solutions:**

1. **Reset and retry:**
```bash
regnet reset btc
regnet start btc
```

2. **Check configuration:**
```bash
regnet config btc --view
# Look for invalid values
```

3. **Enable auto port assignment:**
Edit `~/.crypto-regnet/config/btc.json`:
```json
{
  "ports": {
    "autoAssign": true
  }
}
```

4. **Increase timeout:**
Edit `~/.crypto-regnet/config/generic.json`:
```json
{
  "settings": {
    "startup": {
      "timeoutSeconds": 180
    }
  }
}
```

### Issue: Port already in use

**Symptoms:**
```
✗ Failed to start eth: Port 8545 already in use
```

**Solutions:**

1. **Find what's using the port:**
```bash
# macOS/Linux
lsof -i :8545
kill <PID>

# Windows
netstat -ano | findstr :8545
taskkill /PID <PID> /F
```

2. **Change port in config:**
Edit `~/.crypto-regnet/config/eth.json`:
```json
{
  "ports": {
    "rpc": 8645
  }
}
```

3. **Enable auto-assignment:**
```json
{
  "ports": {
    "autoAssign": true
  }
}
```

### Issue: Permission denied

**Symptoms:**
```
✗ Failed to start btc: EACCES: permission denied
```

**Solutions:**

1. **Fix directory permissions:**
```bash
chmod -R 755 ~/.crypto-regnet/
chown -R $USER ~/.crypto-regnet/
```

2. **Check binary permissions:**
```bash
ls -l $(which bitcoind)
# Should be executable (x flag)
```

3. **Run with correct user:**
```bash
# Don't use sudo with regnet
regnet start btc  # Correct
sudo regnet start btc  # Wrong
```

### Issue: Binary not found

**Symptoms:**
```
✗ Failed to start btc: bitcoind not found
```

**Solutions:**

1. **Install the binary:**
```bash
# Bitcoin
brew install bitcoin  # macOS
sudo apt-get install bitcoind  # Ubuntu

# Ethereum
brew install ethereum  # macOS
sudo apt-get install ethereum  # Ubuntu
```

2. **Specify full path:**
Edit config:
```json
{
  "node": {
    "binaryPath": "/usr/local/bin/bitcoind"
  }
}
```

3. **Add to PATH:**
```bash
export PATH="/usr/local/bin:$PATH"
echo 'export PATH="/usr/local/bin:$PATH"' >> ~/.bashrc
```

## Runtime Issues

### Issue: Chain stops unexpectedly

**Symptoms:**
- Status shows "stopped" but you didn't stop it
- Logs show crash or error

**Diagnostic Steps:**

1. **Check logs for crash:**
```bash
regnet logs btc --lines 200
```

2. **Look for common errors:**
- Out of memory
- Disk full
- Segmentation fault
- Database corruption

**Solutions:**

1. **Out of memory:**
```bash
# Check memory usage
free -h  # Linux
vm_stat  # macOS

# Reduce cache size
# Edit config:
{
  "advanced": {
    "cache": 512  # Reduce from 1024
  }
}
```

2. **Disk full:**
```bash
# Check disk space
df -h

# Clean up old data
regnet stop-all
regnet reset btc
regnet reset eth
```

3. **Database corruption:**
```bash
# Reset and start fresh
regnet reset btc
regnet start btc
```

### Issue: RPC not responding

**Symptoms:**
```
Error: connect ECONNREFUSED 127.0.0.1:18443
```

**Diagnostic Steps:**

1. **Verify chain is running:**
```bash
regnet status btc
```

2. **Check if port is listening:**
```bash
# macOS/Linux
netstat -an | grep 18443

# Windows
netstat -an | findstr 18443
```

3. **Test RPC directly:**
```bash
# Bitcoin
curl --user regnet:regnet123 \
  --data-binary '{"jsonrpc":"1.0","id":"test","method":"getblockchaininfo","params":[]}' \
  http://127.0.0.1:18443

# Ethereum
curl -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

**Solutions:**

1. **Wait for RPC to be ready:**
```bash
# RPC may take a few seconds after start
sleep 5
# Try again
```

2. **Check RPC is enabled:**
```json
{
  "rpc": {
    "enabled": true
  }
}
```

3. **Verify credentials (Bitcoin):**
```json
{
  "rpc": {
    "user": "regnet",
    "password": "regnet123"
  }
}
```

4. **Restart the chain:**
```bash
regnet stop btc
regnet start btc
```

### Issue: Slow block production

**Symptoms:**
- Blocks take too long to be mined
- Transactions not confirming

**Solutions:**

1. **Reduce block time:**
```json
{
  "mining": {
    "blockTime": 0  # Instant blocks
  }
}
```

2. **Enable auto-mining:**
```json
{
  "mining": {
    "autoMine": true
  }
}
```

3. **Mine manually (Bitcoin):**
```bash
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 \
  generatetoaddress 1 <address>
```

## Configuration Issues

### Issue: Invalid configuration

**Symptoms:**
```
✗ Failed to start: Invalid configuration
```

**Solutions:**

1. **Validate JSON syntax:**
```bash
# Use a JSON validator
cat ~/.crypto-regnet/config/btc.json | python -m json.tool
```

2. **Check for common errors:**
- Missing commas
- Trailing commas
- Unquoted strings
- Invalid values

3. **Use default configuration:**
```bash
# Backup current config
mv ~/.crypto-regnet/config/btc.json ~/.crypto-regnet/config/btc.json.backup

# Copy example config
cp config/btc.config.json ~/.crypto-regnet/config/btc.json

# Try starting
regnet start btc
```

### Issue: Configuration not loading

**Symptoms:**
- Changes to config don't take effect
- Using old configuration

**Solutions:**

1. **Restart the chain:**
```bash
regnet stop btc
regnet start btc
```

2. **Verify config location:**
```bash
ls -la ~/.crypto-regnet/config/
```

3. **Check file permissions:**
```bash
chmod 644 ~/.crypto-regnet/config/*.json
```

### Issue: Profile won't load

**Symptoms:**
```
✗ Failed to load profile: Profile not found
```

**Solutions:**

1. **List available profiles:**
```bash
regnet profile list
```

2. **Check profile exists:**
```bash
ls ~/.crypto-regnet/config/profiles/
```

3. **Verify profile name:**
```bash
# Profile names are case-sensitive
regnet profile load my-profile  # Correct
regnet profile load My-Profile  # Wrong if saved as lowercase
```

## Network Issues

### Issue: Cannot connect to regnet

**Symptoms:**
- Connection refused
- Timeout errors

**Solutions:**

1. **Check firewall:**
```bash
# macOS
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate

# Linux (ufw)
sudo ufw status

# Allow localhost connections (should be default)
```

2. **Verify binding address:**
```json
{
  "rpc": {
    "host": "127.0.0.1"  # Should be localhost
  }
}
```

3. **Check VPN/proxy:**
- Disable VPN temporarily
- Check proxy settings

### Issue: Multiple chains conflict

**Symptoms:**
```
✗ Failed to start eth: Port conflict with btc
```

**Solutions:**

1. **Enable auto port assignment:**
```json
{
  "ports": {
    "autoAssign": true
  }
}
```

2. **Use different ports:**
```json
// btc.json
{
  "ports": {
    "rpc": 18443
  }
}

// eth.json
{
  "ports": {
    "rpc": 8545  # Different from BTC
  }
}
```

## Performance Issues

### Issue: High CPU usage

**Symptoms:**
- System slow
- Fan running constantly

**Solutions:**

1. **Reduce mining frequency:**
```json
{
  "mining": {
    "blockTime": 10  # Slower blocks
  }
}
```

2. **Limit connections:**
```json
{
  "advanced": {
    "maxConnections": 5
  }
}
```

3. **Stop unused chains:**
```bash
regnet stop eth
regnet stop cosmos
```

### Issue: High memory usage

**Symptoms:**
- System running out of memory
- Swap usage high

**Solutions:**

1. **Reduce cache:**
```json
{
  "advanced": {
    "cache": 256  # Reduce from default
  }
}
```

2. **Enable pruning (Bitcoin):**
```json
{
  "advanced": {
    "pruneMode": true
  }
}
```

3. **Use light mode (Ethereum):**
```json
{
  "advanced": {
    "syncMode": "light"
  }
}
```

### Issue: Disk space filling up

**Symptoms:**
```
✗ Failed to start: No space left on device
```

**Solutions:**

1. **Check disk usage:**
```bash
du -sh ~/.crypto-regnet/data/*
du -sh ~/.crypto-regnet/logs/*
```

2. **Clean up logs:**
```bash
rm ~/.crypto-regnet/logs/*.log
```

3. **Reset chains:**
```bash
regnet stop-all
regnet reset btc
regnet reset eth
regnet reset cosmos
```

4. **Enable log rotation:**
```json
{
  "settings": {
    "logRotation": {
      "enabled": true,
      "maxSize": "50MB",
      "maxFiles": 5
    }
  }
}
```

## Chain-Specific Issues

### Bitcoin Issues

#### Issue: Coinbase not mature

**Symptoms:**
```
Error: Insufficient funds (coinbase not mature)
```

**Solution:**
```bash
# Mine 100 more blocks for coinbase maturity
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 \
  generatetoaddress 100 <address>
```

#### Issue: Wallet not found

**Symptoms:**
```
Error: Wallet not found
```

**Solution:**
```bash
# Create wallet
bitcoin-cli -regtest -rpcuser=regnet -rpcpassword=regnet123 \
  createwallet "regnet_wallet"
```

### Ethereum Issues

#### Issue: Nonce too low

**Symptoms:**
```
Error: nonce too low
```

**Solution:**
```javascript
// Get current nonce
const nonce = await provider.getTransactionCount(address);

// Use correct nonce
const tx = {
  nonce: nonce,
  // ... other tx fields
};
```

#### Issue: Gas limit exceeded

**Symptoms:**
```
Error: exceeds block gas limit
```

**Solution:**
```json
{
  "genesis": {
    "gasLimit": "0x1fffffffffffff"  # Very high limit
  }
}
```

### Cosmos Issues

#### Issue: Account not found

**Symptoms:**
```
Error: account not found
```

**Solution:**
```bash
# Fund the account first
gaiad tx bank send validator <address> 1000stake \
  --chain-id regnet-1 \
  --node http://127.0.0.1:26657 \
  --yes
```

#### Issue: Validator not found

**Symptoms:**
```
Error: validator does not exist
```

**Solution:**
```bash
# Check validator status
gaiad query staking validators --node http://127.0.0.1:26657

# Ensure validator is in genesis config
```

### Solana Issues

#### Issue: Insufficient funds for transaction

**Symptoms:**
```
Error: Attempt to debit an account but found no record of a prior credit
```

**Solution:**
```bash
# Request airdrop
solana airdrop 10

# Or increase initial account balance in config/solana.json
{
  "initialAccounts": [
    {
      "pubkey": "YourPubkey",
      "lamports": 10000000000000
    }
  ]
}
```

#### Issue: Blockhash not found

**Symptoms:**
```
Error: Blockhash not found
```

**Solution:**
```bash
# Get a fresh blockhash
solana cluster-version

# Ensure validator is running
regnet status solana

# Check recent slot
curl -X POST -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"getSlot"}' \
  http://127.0.0.1:8899
```

#### Issue: Program deployment fails

**Symptoms:**
```
Error: Program deployment failed
```

**Solution:**
```bash
# Ensure sufficient balance
solana balance

# Check program size limits
ls -lh target/deploy/*.so

# Increase compute budget if needed
solana program deploy --max-len 200000 target/deploy/program.so

# Reset validator for clean state
regnet reset solana
regnet start solana
```

#### Issue: Epoch not advancing

**Symptoms:**
- Epoch stays at 0
- Staking operations fail

**Solution:**

Reduce slots per epoch in `config/solana.json`:
```json
{
  "slotsPerEpoch": 8
}
```

Then restart:
```bash
regnet reset solana
regnet start solana
```

#### Issue: WebSocket connection fails

**Symptoms:**
```
Error: WebSocket connection failed
```

**Solution:**
```bash
# Check WebSocket port
regnet status solana

# Test WebSocket connection
wscat -c ws://127.0.0.1:8900

# Ensure port is not blocked
netstat -an | grep 8900

# Try different port in config
{
  "wsPort": 8901
}
```

## Getting Help

If you've tried the solutions above and still have issues:

### 1. Gather Information

```bash
# System info
uname -a
node --version
npm --version

# Chain status
regnet status

# Recent logs
regnet logs btc --lines 100 > btc-logs.txt
regnet logs eth --lines 100 > eth-logs.txt

# Configuration
regnet config btc --view > btc-config.txt
```

### 2. Check Documentation

- [README.md](README.md) - Main documentation
- [EXAMPLES.md](EXAMPLES.md) - Usage examples
- [CONFIGURATION.md](CONFIGURATION.md) - Configuration reference

### 3. Search Issues

Check if someone else has had the same problem:
- GitHub Issues: [github.com/yourusername/crypto-regnet-control/issues](https://github.com/yourusername/crypto-regnet-control/issues)

### 4. Open an Issue

If you can't find a solution, open a new issue with:

**Title:** Brief description of the problem

**Description:**
```
## Environment
- OS: [e.g., macOS 13.0, Ubuntu 22.04]
- Node.js version: [e.g., v18.0.0]
- Chain: [e.g., Bitcoin, Ethereum]

## Problem
[Describe what you're trying to do and what's happening]

## Steps to Reproduce
1. [First step]
2. [Second step]
3. [...]

## Expected Behavior
[What you expected to happen]

## Actual Behavior
[What actually happened]

## Logs
```
[Paste relevant logs]
```

## Configuration
```json
[Paste relevant config]
```

## Additional Context
[Any other information that might be helpful]
```

### 5. Community Support

- GitHub Discussions
- Discord/Slack (if available)
- Stack Overflow (tag: crypto-regnet-control)

## Common Error Messages

| Error | Meaning | Solution |
|-------|---------|----------|
| `ECONNREFUSED` | Cannot connect to RPC | Check chain is running, verify port |
| `EACCES` | Permission denied | Fix file/directory permissions |
| `EADDRINUSE` | Port already in use | Change port or enable auto-assign |
| `ENOENT` | File/binary not found | Install binary or fix path |
| `ETIMEDOUT` | Operation timed out | Increase timeout, check network |
| `Insufficient funds` | Not enough balance | Mine blocks or fund account |
| `Nonce too low` | Transaction nonce issue | Get current nonce and retry |
| `Gas limit exceeded` | Transaction too expensive | Increase gas limit in config |

---

**Still stuck?** Don't hesitate to ask for help! The community is here to support you.
