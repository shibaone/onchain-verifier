# Deployment Guide

This guide covers deploying the on-chain verifier to various networks.

## Table of Contents

- [Local Development](#local-development)
- [Testnet Deployment (Puppynet)](#testnet-deployment-puppynet)
- [Mainnet Deployment (Shibarium)](#mainnet-deployment-shibarium)
- [Using a Real UniversalVerifier](#using-a-real-universalverifier)
- [Frontend Deployment](#frontend-deployment)

## Local Development

### 1. Start Local Node

```bash
pnpm node
```

Keep this running in a separate terminal.

### 2. Deploy Contracts

```bash
# Deploy MockUniversalVerifier
pnpm deploy:local

# Deploy TokenGatedMinter
pnpm deploy:client

# Set verification request
pnpm deploy:setup
```

Or run all at once:

```bash
pnpm deploy:all
```

### 3. Import Account to MetaMask

Import the first Hardhat account to MetaMask:

```
Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

### 4. Configure MetaMask Network

- Network Name: Hardhat Local
- RPC URL: http://127.0.0.1:8545
- Chain ID: 31337
- Currency Symbol: ETH

### 5. Update Frontend Config

Copy contract addresses from deployment output to `frontend/.env`:

```bash
cd frontend
cp .env.example .env
```

Edit `.env`:

```bash
VITE_RPC_URL=http://127.0.0.1:8545
VITE_UV_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
VITE_CLIENT_ADDRESS=0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
VITE_REQUEST_ID=1
VITE_CHAIN_ID=31337
```

### 6. Start Frontend

```bash
cd frontend
pnpm dev
```

## Testnet Deployment (Puppynet)

### 1. Configure Environment

Create `.env`:

```bash
PRIVATE_KEY=your_private_key_here
RPC_URL=https://puppynet.shibrpc.com

# If using a deployed UniversalVerifier (skip MockUV)
UV_ADDRESS=0xYourUniversalVerifierAddress

# Configuration
GATING_REQUEST_ID=1
MAX_CLAIMS_PER_USER=5
```

### 2. Get Test Tokens

Visit Puppynet faucet to get test BONE tokens.

### 3. Deploy Mock UV (if needed)

```bash
pnpm hardhat run script/00_deploy_mocks.ts --network puppynet
```

### 4. Deploy Client Contract

```bash
pnpm hardhat run script/01_deploy_client.ts --network puppynet
```

### 5. Set Verification Request

```bash
# Edit script/02_set_request.ts to configure your query
# Then run:
pnpm hardhat run script/02_set_request.ts --network puppynet
```

### 6. Verify Contracts (Optional)

Add Etherscan API key to `.env`:

```bash
ETHERSCAN_API_KEY=your_api_key
```

Then verify:

```bash
pnpm hardhat verify --network puppynet DEPLOYED_ADDRESS
```

### 7. Configure Frontend

Update `frontend/.env`:

```bash
VITE_RPC_URL=https://puppynet.shibrpc.com
VITE_UV_ADDRESS=0xDeployedUVAddress
VITE_CLIENT_ADDRESS=0xDeployedClientAddress
VITE_REQUEST_ID=1
VITE_CHAIN_ID=157
```

## Mainnet Deployment (Shibarium)

### 1. Configure Environment

```bash
PRIVATE_KEY=your_mainnet_private_key
RPC_URL=https://www.shibrpc.com
UV_ADDRESS=0xMainnetUniversalVerifierAddress

GATING_REQUEST_ID=1
MAX_CLAIMS_PER_USER=5
```

### 2. Deploy Client Contract

```bash
# Review gas prices first
pnpm hardhat run script/01_deploy_client.ts --network shibarium
```

### 3. Set Verification Request

```bash
pnpm hardhat run script/02_set_request.ts --network shibarium
```

### 4. Verify Contracts

```bash
pnpm hardhat verify --network shibarium DEPLOYED_ADDRESS
```

## Using a Real UniversalVerifier

If your UV contract has a different interface, create an adapter:

### 1. Create Adapter Contract

```solidity
// contracts/adapters/UVAdapter.sol
pragma solidity ^0.8.20;

import {IUniversalVerifier} from "../interfaces/IUniversalVerifier.sol";
import {RealUV} from "./RealUV.sol"; // Your actual UV contract

contract UVAdapter is IUniversalVerifier {
    RealUV public immutable realUV;

    constructor(address _realUV) {
        realUV = RealUV(_realUV);
    }

    function setZKPRequest(
        uint64 requestId,
        address validator,
        bytes calldata query
    ) external override {
        // Map to real UV's interface
        // Example: realUV.createRequest(requestId, validator, query);
        realUV.setRequest(requestId, validator, query);
    }

    function submitZKPResponse(
        uint64 requestId,
        bytes calldata proof
    ) external override {
        // Map to real UV's proof submission
        realUV.submit(requestId, msg.sender, proof);
    }

    function getZKPResponse(
        uint64 requestId,
        address user
    ) external view override returns (bool) {
        // Map to real UV's verification check
        return realUV.isVerified(requestId, user);
    }
}
```

### 2. Deploy Adapter

```bash
pnpm hardhat run script/deploy_adapter.ts --network puppynet
```

### 3. Use Adapter Address

Set `UV_ADDRESS` to the adapter contract address in `.env`.

## Frontend Deployment

### Option 1: Vercel (Recommended)

1. Push code to GitHub
2. Import project to Vercel
3. Configure environment variables in Vercel dashboard
4. Deploy

### Option 2: Static Hosting

Build frontend:

```bash
cd frontend
pnpm build
```

Upload `dist/` folder to:
- Netlify
- GitHub Pages
- IPFS
- Any static hosting service

### Option 3: Docker

```dockerfile
# frontend/Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN npm install -g pnpm && pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

Build and run:

```bash
docker build -t onchain-verifier-frontend ./frontend
docker run -p 80:80 onchain-verifier-frontend
```

## Post-Deployment Checklist

- [ ] Contracts deployed and verified
- [ ] Verification requests configured
- [ ] Frontend environment variables set
- [ ] MetaMask network configured
- [ ] Test full user flow (connect → verify → claim)
- [ ] Monitor events and transactions
- [ ] Set up monitoring/alerting
- [ ] Document contract addresses
- [ ] Transfer ownership if needed

## Security Notes

### Production Considerations

1. **Private Keys**: Never commit private keys. Use hardware wallets or secure key management.

2. **RPC Endpoints**: Use private RPC endpoints or rate-limited public ones.

3. **Gas Limits**: Set appropriate gas limits for each transaction.

4. **Access Control**: Ensure only authorized addresses can call admin functions.

5. **Upgradability**: Consider using proxy patterns if you need upgradability.

6. **Monitoring**: Set up event monitoring and alerting for critical operations.

7. **Audits**: Get contracts audited before mainnet deployment.

8. **Frontend Security**:
   - Enable HTTPS
   - Set CSP headers
   - Implement rate limiting
   - Validate all user inputs

## Troubleshooting

### Deployment Failed

- Check gas price and network congestion
- Ensure sufficient balance in deployer account
- Verify RPC endpoint is accessible

### Contract Not Verifying

- Ensure constructor arguments match
- Check Solidity compiler version matches
- Use `--constructor-args` flag if needed

### Frontend Can't Connect

- Verify contract addresses in `.env`
- Check network RPC URL is correct
- Ensure MetaMask is on correct network
- Clear browser cache and reload

## Support

For issues or questions:
- Open an issue on GitHub
- Check existing documentation
- Review test files for examples

---

**Last Updated**: 2025-10-01
