# 🚀 Quickstart Guide

Get up and running in 5 minutes!

## Prerequisites

```bash
node --version  # v18 or higher
pnpm --version  # v8 or higher
```

If you don't have pnpm:
```bash
npm install -g pnpm
```

## Step 1: Install Dependencies

```bash
cd onchain-verifier
pnpm install
```

## Step 2: Start Local Blockchain

**Terminal 1:**
```bash
pnpm node
```

Leave this running. You should see:

```
Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/
```

## Step 3: Deploy Contracts

**Terminal 2:**
```bash
# Deploy all contracts and set up verification request
pnpm deploy:all
```

Expected output:
```
✅ MockUniversalVerifier deployed to: 0x5FbDB...
✅ TokenGatedMinter deployed to: 0xe7f17...
✅ Request set successfully
```

## Step 4: Run Tests (Optional)

```bash
pnpm test
```

You should see all tests passing ✓

## Step 5: Configure Frontend

```bash
cd frontend
cp .env.example .env
```

The default `.env.example` values should work for local development!

## Step 6: Install Frontend Dependencies

```bash
pnpm install
```

## Step 7: Start Frontend

```bash
pnpm dev
```

Visit: **http://localhost:3000**

## Step 8: Configure MetaMask

### Add Hardhat Network

- Network Name: `Hardhat Local`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency Symbol: `ETH`

### Import Test Account

Use Hardhat's first test account:

```
Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

This account has 10,000 ETH for testing.

## Step 9: Test the Flow

### As Owner:

1. Click "Connect Wallet" in the app
2. You should see an "Owner" badge
3. In "Set Verification Request" panel:
   - Min Age: `18`
   - Countries: Select `IN` and `US`
   - Click "Set Request"
   - Confirm transaction in MetaMask

### As User:

4. In "Submit ZK Proof" panel:
   - Select "✓ Pass (0x01)"
   - Click "Submit Proof"
   - Confirm transaction

5. You should now see "✓ Verified" badge

6. In "Claim Gated Action" panel:
   - Click "Claim"
   - Confirm transaction
   - Your claim counter increases!

### Test Failure:

7. Try submitting a failing proof:
   - Select "✗ Fail (0x00)"
   - Submit proof
   - Try to claim → Should fail with "NotVerified" error

## Step 10: Explore

- View your stats in the header
- Try claiming multiple times (limit: 5 by default)
- Check events in MetaMask activity
- Inspect contract state in Hardhat console

## Hardhat Console (Advanced)

```bash
pnpm hardhat console --network localhost
```

```javascript
// Get contracts
const UV = await ethers.getContractAt("MockUniversalVerifier", "0x5FbDB...");
const Client = await ethers.getContractAt("TokenGatedMinter", "0xe7f17...");

// Check verification
await UV.getZKPResponse(1, "0xYourAddress");

// Check claims
await Client.claimed("0xYourAddress");

// Manual proof submission
await UV.submitZKPResponse(1, "0x01");
```

## What's Next?

- **Read the full [README.md](./README.md)** for detailed documentation
- **Check [DEPLOYMENT.md](./DEPLOYMENT.md)** for testnet/mainnet deployment
- **Customize** query parameters in `script/02_set_request.ts`
- **Extend** contracts for your use case
- **Integrate** with real ZKP wallet (Privado ID, Masca)

## Common Issues

### "Cannot connect to the Docker daemon"
You don't need Docker for local dev! Just run `pnpm node`.

### "Nonce too high" in MetaMask
Reset account in MetaMask: Settings → Advanced → Clear activity tab data

### Frontend shows "Not Connected"
1. Ensure MetaMask is on Hardhat network (Chain ID 31337)
2. Check contract addresses in `frontend/.env` match deployment output
3. Refresh page

### Contracts not deployed
Run `pnpm deploy:all` again. Hardhat node is ephemeral - contracts disappear when you restart it.

## Help

- **Logs**: Check terminal outputs
- **Tests**: Run `pnpm test` to verify setup
- **Documentation**: See README.md
- **Issues**: Open a GitHub issue

---

**Enjoy building with ZKP verification! 🎉**
