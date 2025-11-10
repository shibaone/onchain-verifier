# On-Chain Verifier Frontend

React + TypeScript + Vite frontend for interacting with the UniversalVerifier and TokenGatedMinter contracts.

## Features

- 🔌 MetaMask wallet integration
- 👤 Role-based UI (Owner vs User)
- 🔐 ZKP proof submission (demo mode)
- 🎁 Token-gated claiming
- 📊 Real-time stats and status
- 🎨 Clean, responsive UI

## Quick Start

```bash
# Install dependencies
pnpm install

# Copy environment config
cp .env.example .env

# Edit .env with your contract addresses
# (Get these from deployment output)

# Start dev server
pnpm dev
```

Visit http://localhost:3000

## Environment Variables

Create `.env` file:

```bash
# RPC endpoint
VITE_RPC_URL=http://127.0.0.1:8545

# Contract addresses (from deployment)
VITE_UV_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
VITE_CLIENT_ADDRESS=0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512

# Verification request ID
VITE_REQUEST_ID=1

# Chain ID (31337=Hardhat, 157=Puppynet, 109=Shibarium)
VITE_CHAIN_ID=31337
```

## Project Structure

```
frontend/
├── src/
│   ├── hooks/
│   │   └── useVerifier.ts       # Main contract interaction hook
│   ├── lib/
│   │   ├── abi.ts               # Contract ABIs
│   │   └── queryCodec.ts        # Query encoding (mirrors Solidity)
│   ├── App.tsx                  # Main UI component
│   ├── App.css                  # Styles
│   ├── main.tsx                 # Entry point
│   └── vite-env.d.ts            # TypeScript definitions
├── index.html
├── package.json
├── vite.config.ts
└── tsconfig.json
```

## Key Components

### useVerifier Hook

Main React hook for all contract interactions:

```typescript
import { useVerifier } from './hooks/useVerifier';

function MyComponent() {
  const verifier = useVerifier();

  const handleConnect = async () => {
    await verifier.connect();
  };

  const handleClaim = async () => {
    await verifier.claim();
  };

  return (
    <div>
      <button onClick={handleConnect}>Connect</button>
      {verifier.isVerified && (
        <button onClick={handleClaim}>Claim</button>
      )}
    </div>
  );
}
```

**Available methods:**
- `connect()` - Connect MetaMask wallet
- `setRequest(requestId, validator, queryBytes)` - Set verification request (owner only)
- `submitProof(requestId, proofBytes)` - Submit ZK proof
- `getStatus(requestId, user)` - Get verification status
- `claim()` - Execute gated claim
- `claimMultiple(amount)` - Batch claim
- `refreshStatus()` - Refresh user state

**Available state:**
- `account` - Connected wallet address
- `isConnected` - Wallet connection status
- `isVerified` - User verification status
- `canClaim` - Whether user can claim
- `claimedCount` - Number of times user claimed
- `remainingClaims` - Claims left
- `totalClaimed` - Total claims across all users
- `maxClaimsPerUser` - Claim limit
- `isOwner` - Whether user is contract owner
- `loading` - Transaction in progress
- `error` - Error message if any

### Query Encoding

Build verification queries in TypeScript:

```typescript
import { buildQuery } from './lib/queryCodec';

// Simple age check
const query1 = buildQuery({
  minAge: 18
});

// Age + country restrictions
const query2 = buildQuery({
  minAge: 21,
  allowedCountries: ['US', 'GB', 'DE']
});

// Full query with multiple constraints
const query3 = buildQuery({
  minAge: 18,
  maxAge: 65,
  allowedCountries: ['IN', 'US'],
  minExpiration: Math.floor(Date.now() / 1000) + 86400 // 24 hours from now
});
```

**Supported constraints:**
- `minAge` - Minimum age (≥)
- `maxAge` - Maximum age (≤)
- `allowedCountries` - Country whitelist (ISO alpha-2 codes)
- `blockedCountries` - Country blacklist
- `minExpiration` - Minimum expiration timestamp (>)

### Contract ABIs

Minimal ABIs for gas-efficient interactions:

```typescript
import { UniversalVerifierABI, TokenGatedMinterABI } from './lib/abi';
import { ethers } from 'ethers';

// Create contract instance
const uv = new ethers.Contract(UV_ADDRESS, UniversalVerifierABI, signer);
const client = new ethers.Contract(CLIENT_ADDRESS, TokenGatedMinterABI, signer);

// Call functions
await uv.submitZKPResponse(requestId, proofBytes);
const verified = await client.isVerified(requestId, userAddress);
```

## User Flows

### Owner Flow

1. Connect wallet (see "Owner" badge)
2. Configure verification request:
   - Set minimum age
   - Select allowed countries
   - Enter validator address
   - Click "Set Request"
3. Transaction confirmed → Request active

### User Flow

1. Connect wallet
2. Submit proof:
   - Toggle Pass/Fail (demo mode)
   - Click "Submit Proof"
   - Wait for confirmation
3. Verification badge updates to "✓ Verified"
4. Claim gated action:
   - Click "Claim"
   - Transaction confirmed
   - Claim counter increments

## Demo Mode

The frontend includes a **demo mode** for testing without real ZK proofs:

- **Pass Proof**: `0x01` - Simulates successful verification
- **Fail Proof**: `0x00` - Simulates failed verification

In production, replace this with real wallet integration (Privado ID, Masca, etc.).

## Production Integration

### Integrating with Privado ID Wallet

```typescript
// Replace demo proof submission with real wallet call
const handleSubmitProof = async () => {
  try {
    // Request proof from wallet
    const proofResponse = await window.privadoID.requestProof({
      circuitId: 'credentialAtomicQuerySigV2',
      query: {
        // Your query parameters
      }
    });

    // Submit to contract
    await verifier.submitProof(requestId, proofResponse.proof);
  } catch (error) {
    console.error('Proof generation failed:', error);
  }
};
```

### QR Code Generation

For mobile wallet scanning (future feature):

```typescript
import QRCode from 'qrcode';

const generateQR = async (requestUrl: string) => {
  const qrDataUrl = await QRCode.toDataURL(requestUrl);
  return qrDataUrl; // Display in <img src={qrDataUrl} />
};
```

## Styling

The app uses vanilla CSS with:
- CSS Grid for responsive layouts
- CSS Variables for theming
- Mobile-first responsive design
- Gradient backgrounds
- Card-based UI components

To customize:
- Edit `App.css`
- Modify color variables
- Adjust breakpoints for different screen sizes

## Development

```bash
# Start dev server with hot reload
pnpm dev

# Build for production
pnpm build

# Preview production build
pnpm preview

# Lint code
pnpm lint
```

## Deployment

### Static Hosting

```bash
# Build
pnpm build

# Upload dist/ folder to:
# - Vercel
# - Netlify
# - GitHub Pages
# - IPFS
```

### Environment Variables in Production

Configure environment variables in your hosting platform:

**Vercel:**
- Dashboard → Project → Settings → Environment Variables

**Netlify:**
- Dashboard → Site → Site settings → Build & deploy → Environment

**GitHub Pages:**
- Use `.env.production` file (committed to repo)

## Troubleshooting

### MetaMask Not Detected

```
Error: MetaMask not installed
```

**Solution**: Install MetaMask browser extension

### Wrong Network

```
Error: Please switch to the correct network
```

**Solution**:
1. Check `VITE_CHAIN_ID` in `.env`
2. Switch network in MetaMask
3. For Hardhat local: Add custom RPC (see QUICKSTART.md)

### Contract Addresses Invalid

```
Error: call revert exception
```

**Solution**:
1. Verify contract addresses in `.env`
2. Ensure contracts are deployed
3. Check you're on correct network

### Transaction Failures

```
Error: execution reverted: NotVerified
```

**Solution**:
1. Submit a valid proof first (0x01 in demo mode)
2. Check verification status
3. Ensure claim limit not reached

## Browser Support

- Chrome/Edge (recommended)
- Firefox
- Brave
- Safari (limited MetaMask support)

## Contributing

See main [README.md](../README.md) for contribution guidelines.

## License

MIT
