# On-Chain ZKP Verifier Demo

A complete, production-lean demonstration of on-chain zero-knowledge proof (ZKP) verification using a pre-deployed UniversalVerifier contract. This project showcases how to build dApps that gate functionality behind ZKP verification for use cases like age verification, geographic restrictions, and KYC-gated token claims.

## 🏗️ Architecture

### Overview

```
┌─────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   Wallet    │────────▶│ UniversalVerifier│◀────────│ Client Contract │
│ (User/dApp) │         │    Contract      │         │ (TokenGated)    │
└─────────────┘         └──────────────────┘         └─────────────────┘
      │                         │                            │
      │ submitZKPResponse()     │                            │
      └────────────────────────▶│                            │
                                │                            │
                          ┌─────▼────────┐                  │
                          │  Validator   │                  │
                          │  Contract    │                  │
                          └──────────────┘                  │
                                                             │
      ┌──────────────────────────────────────────────────────┘
      │ _requireVerified()
      │ claim() / mint() / etc.
      ▼
┌─────────────────┐
│ Business Logic  │
│ (Gated Actions) │
└─────────────────┘
```

### Components

1. **UniversalVerifier (UV)**: Central contract that stores verification requests and proof results
2. **Validator**: Contract that performs actual ZKP verification (or validates proof structure)
3. **VerifierClientBase**: Abstract base contract for dApps that need verification
4. **TokenGatedMinter**: Example dApp that gates minting/claiming behind verification
5. **Frontend**: React app for user interaction with MetaMask integration

### Flow

1. **Setup** (Owner/Admin):
   - Client contract owner calls `setZKPRequest(requestId, validator, query)`
   - This forwards to UV and stores the request configuration

2. **Verification** (User):
   - User wallet generates ZK proof based on credentials and query
   - User calls `UV.submitZKPResponse(requestId, proof)`
   - UV/Validator verifies the proof and stores result

3. **Gated Action** (User):
   - User calls client contract's gated function (e.g., `claim()`)
   - Client checks `UV.getZKPResponse(requestId, user)` → must return `true`
   - If verified, business logic executes

## 📁 Project Structure

```
onchain-verifier/
├── contracts/
│   ├── interfaces/
│   │   └── IUniversalVerifier.sol      # UV interface (adapt if real UV differs)
│   ├── libs/
│   │   └── QueryCodec.sol              # Query encoding helpers
│   ├── VerifierClientBase.sol          # Base contract for client dApps
│   ├── TokenGatedMinter.sol            # Example: claim gating
│   └── mocks/
│       └── MockUniversalVerifier.sol   # For local testing
├── script/
│   ├── 00_deploy_mocks.ts              # Deploy MockUV
│   ├── 01_deploy_client.ts             # Deploy TokenGatedMinter
│   └── 02_set_request.ts               # Set verification request
├── test/
│   ├── verifier.client.spec.ts         # Client contract tests
│   └── token.gating.spec.ts            # Gating logic tests
├── frontend/
│   ├── src/
│   │   ├── hooks/useVerifier.ts        # React hook for contract interaction
│   │   ├── lib/
│   │   │   ├── abi.ts                  # Contract ABIs
│   │   │   └── queryCodec.ts           # JS query encoding (mirrors Solidity)
│   │   ├── App.tsx                     # Main UI
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
├── hardhat.config.ts
├── package.json
└── README.md
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and pnpm
- MetaMask or compatible wallet
- Git

### Installation

```bash
# Clone the repository
cd onchain-verifier

# Install dependencies
pnpm install

# Copy environment file
cp .env.example .env
```

### Local Development

**Terminal 1: Start Hardhat Node**

```bash
pnpm node
```

**Terminal 2: Deploy Contracts**

```bash
# Deploy MockUniversalVerifier
pnpm deploy:local

# Deploy TokenGatedMinter
pnpm deploy:client

# Set verification request (age >= 18, country IN {IN, US})
pnpm deploy:setup
```

After deployment, you'll see contract addresses. Copy them to `frontend/.env`:

```bash
cd frontend
cp .env.example .env
# Edit .env with your contract addresses
```

**Terminal 3: Run Tests**

```bash
pnpm test

# With gas reporting
pnpm test:gas
```

**Terminal 4: Start Frontend**

```bash
cd frontend
pnpm install
pnpm dev
```

Visit http://localhost:3000

### Quick Deploy All

```bash
pnpm deploy:all
```

## 🧪 Testing

### Run All Tests

```bash
pnpm test
```

### Test Coverage

```
✓ Deployment (4 tests)
✓ Request Management (4 tests)
✓ Verification Flow (5 tests)
✓ Ownership Transfer (3 tests)
✓ Claim Gating (6 tests)
✓ Revocation Scenario (2 tests)
✓ Claim Limits (3 tests)
✓ Batch Claims (3 tests)
✓ View Functions (4 tests)
✓ Gas Reporting (3 tests)
✓ Edge Cases (3 tests)
```

### Key Test Scenarios

**Success Flow**:
```typescript
// User submits valid proof (0x01 = pass in mock)
await mockUV.connect(user).submitZKPResponse(REQUEST_ID, "0x01");

// User can now claim
await minter.connect(user).claim(); // ✓ Success
```

**Failure Flow**:
```typescript
// User submits invalid proof
await mockUV.connect(user).submitZKPResponse(REQUEST_ID, "0x00");

// Claim reverts
await minter.connect(user).claim(); // ✗ Reverts: NotVerified
```

**Revocation Flow**:
```typescript
// User gets verified and claims
await mockUV.connect(user).submitZKPResponse(REQUEST_ID, "0x01");
await minter.connect(user).claim(); // ✓ Success

// Admin revokes verification
await mockUV.revokeVerification(REQUEST_ID, user.address);

// Further claims fail
await minter.connect(user).claim(); // ✗ Reverts: NotVerified
```

## 📝 Smart Contracts

### IUniversalVerifier

```solidity
interface IUniversalVerifier {
    function setZKPRequest(uint64 requestId, address validator, bytes calldata query) external;
    function submitZKPResponse(uint64 requestId, bytes calldata proof) external;
    function getZKPResponse(uint64 requestId, address user) external view returns (bool);
}
```

**Note**: If your real UV has a different interface, create an adapter contract that wraps it and implements this interface.

### QueryCodec

Helper library for encoding verification queries:

```solidity
// Age >= 18
bytes memory ageQuery = QueryCodec.encodeAgeGte(18);

// Country IN {IN, US}
uint256[] memory countries = [356, 840]; // India, USA
bytes memory countryQuery = QueryCodec.encodeCountryIn(countries);

// Combine queries (AND logic)
bytes[] memory queries = [ageQuery, countryQuery];
bytes memory combinedQuery = QueryCodec.combineQueries(queries);
```

**Frontend equivalent**:

```typescript
import { buildQuery } from './lib/queryCodec';

const query = buildQuery({
  minAge: 18,
  allowedCountries: ['IN', 'US']
});
```

### VerifierClientBase

Base contract for building verification-gated dApps:

```solidity
abstract contract VerifierClientBase {
    address public immutable universalVerifier;

    // Owner sets verification request
    function setZKPRequest(uint64 requestId, address validator, bytes calldata query) public onlyOwner;

    // Check if user is verified
    function _isVerified(uint64 requestId, address user) internal view returns (bool);

    // Require verification or revert
    function _requireVerified(uint64 requestId, address user) internal view;
}
```

**Usage**:

```solidity
contract MyDApp is VerifierClientBase {
    function gatedFunction() external {
        _requireVerified(REQUEST_ID, msg.sender);
        // Your business logic here
    }
}
```

### TokenGatedMinter

Example implementation with claim limits:

```solidity
contract TokenGatedMinter is VerifierClientBase {
    uint64 public immutable gatingRequestId;
    mapping(address => uint256) public claimed;
    uint256 public maxClaimsPerUser;

    function claim() external {
        _requireVerified(gatingRequestId, msg.sender);
        // ... claim logic
    }
}
```

## 🎨 Frontend

### useVerifier Hook

React hook for contract interaction:

```typescript
const verifier = useVerifier();

// Connect wallet
await verifier.connect();

// Set request (owner only)
await verifier.setRequest(requestId, validatorAddress, queryBytes);

// Submit proof
await verifier.submitProof(requestId, proofBytes);

// Claim gated action
await verifier.claim();

// Check status
const isVerified = await verifier.getStatus(requestId, userAddress);
```

### Features

- **MetaMask Integration**: Connect wallet, switch networks
- **Owner Panel**: Set verification requests with visual query builder
- **User Panel**: Submit proofs (demo mode with pass/fail toggle)
- **Claim Panel**: Execute gated actions with real-time status
- **Live Stats**: Track claims, verification status, limits

## 🔧 Configuration

### Environment Variables

**Root `.env`**:
```bash
PRIVATE_KEY=0x...              # Deployer private key
RPC_URL=http://127.0.0.1:8545  # Network RPC
UV_ADDRESS=0x...               # UniversalVerifier address (if not using mock)
```

**Frontend `.env`**:
```bash
VITE_RPC_URL=http://127.0.0.1:8545
VITE_UV_ADDRESS=0x...
VITE_CLIENT_ADDRESS=0x...
VITE_REQUEST_ID=1
VITE_CHAIN_ID=31337
```

### Network Configuration

Edit `hardhat.config.ts`:

```typescript
networks: {
  puppynet: {
    url: "https://puppynet.shibrpc.com",
    chainId: 157,
  },
  shibarium: {
    url: "https://www.shibrpc.com",
    chainId: 109,
  },
}
```

### Using a Real UniversalVerifier

1. Deploy your contracts to the network
2. Set `UV_ADDRESS` in `.env` to the real UV address
3. Skip `00_deploy_mocks.ts`
4. Run `01_deploy_client.ts` and `02_set_request.ts`

If the real UV interface differs:

```solidity
// Create adapter contract
contract UniversalVerifierAdapter is IUniversalVerifier {
    RealUniversalVerifier public immutable realUV;

    function setZKPRequest(...) external override {
        // Map to real UV's interface
        realUV.setRequest(...);
    }

    // ... implement other functions
}
```

## 🔐 Security Considerations

### On-Chain Verification

- **State Root Validation**: Ensure your UV validates state roots against on-chain GIST (Global Identity State Tree)
- **Revocation Checks**: UV or validator should check credential revocation status via RHS
- **Replay Protection**: Include nonces or timestamps in queries to prevent proof reuse
- **Expiration**: Add expiration constraints to queries where applicable

### Contract Security

- **Access Control**: Only owner can set verification requests
- **Immutable References**: UV address is immutable for gas savings and security
- **Custom Errors**: Use custom errors instead of strings for gas efficiency
- **Reentrancy**: Consider using OpenZeppelin's ReentrancyGuard for complex claim logic

### Production Checklist

- [ ] Replace MockUniversalVerifier with real UV contract
- [ ] Implement actual ZKP proof generation in wallet integration
- [ ] Add query expiration and nonce management
- [ ] Configure proper validator contract addresses
- [ ] Enable revocation checking via RHS integration
- [ ] Audit smart contracts
- [ ] Set up monitoring and event indexing
- [ ] Implement rate limiting on frontend
- [ ] Add HTTPS and CSP headers
- [ ] Configure proper gas limits and error handling

## ⛽ Gas Optimization

The contracts are optimized for gas efficiency:

- **Immutable Variables**: `universalVerifier` address is immutable
- **Custom Errors**: Instead of string reverts (saves ~1000 gas per revert)
- **Minimal Storage**: Only essential data stored on-chain
- **Batch Operations**: Support for batch claims
- **View Functions**: Free to call, used for status checks

**Gas Report** (approximate):

| Function | Gas Cost |
|----------|----------|
| `setZKPRequest` | ~85,000 |
| `submitZKPResponse` | ~45,000 |
| `claim` | ~55,000 |
| `claimMultiple(3)` | ~65,000 |
| `isVerified` (view) | 0 (read-only) |

## 🛠️ Development

### Project Commands

```bash
# Hardhat
pnpm compile          # Compile contracts
pnpm test            # Run tests
pnpm test:gas        # Run tests with gas reporting
pnpm node            # Start local node
pnpm clean           # Clean artifacts

# Deployment
pnpm deploy:local    # Deploy MockUV
pnpm deploy:client   # Deploy client contract
pnpm deploy:setup    # Set verification request
pnpm deploy:all      # Run all deployment steps

# Frontend
cd frontend
pnpm dev             # Start dev server
pnpm build           # Build for production
pnpm preview         # Preview production build
```

### Adding New Query Types

**1. Add to QueryCodec.sol**:

```solidity
uint256 constant CLAIM_PATH_NEW_FIELD = 4;

function encodeNewFieldGte(uint256 value) internal pure returns (bytes memory) {
    return abi.encode(CLAIM_PATH_NEW_FIELD, OP_GTE, value);
}
```

**2. Add to frontend queryCodec.ts**:

```typescript
export const CLAIM_PATH_NEW_FIELD = 4;

export function encodeNewFieldGte(value: number): string {
    return ethers.AbiCoder.defaultAbiCoder().encode(
        ["uint256", "uint256", "uint256"],
        [CLAIM_PATH_NEW_FIELD, OP_GTE, value]
    );
}
```

**3. Update buildQuery()**:

```typescript
if (params.newField !== undefined) {
    queries.push(encodeNewFieldGte(params.newField));
}
```

### Extending VerifierClientBase

```solidity
contract MyCustomDApp is VerifierClientBase {
    constructor(address uv) VerifierClientBase(uv) {}

    function customGatedFunction(uint64 requestId) external {
        _requireVerified(requestId, msg.sender);

        // Your custom logic here
        // e.g., mint NFT, transfer tokens, grant access, etc.
    }
}
```

## 📊 Monitoring & Events

All contracts emit events for off-chain indexing:

```solidity
// VerifierClientBase
event ZKPRequestSet(uint64 indexed requestId, address indexed validator, bytes query);
event ZKPChecked(uint64 indexed requestId, address indexed user, bool ok);

// TokenGatedMinter
event Claimed(address indexed user, uint256 amount, uint64 indexed requestId);
event ClaimLimitUpdated(uint256 newLimit);

// MockUniversalVerifier
event SetReq(uint64 indexed id, address indexed validator, bytes query);
event Submitted(uint64 indexed id, address indexed user, bool ok);
```

**Use The Graph or similar indexer to track**:
- Verification requests created
- Proofs submitted per request
- Claim activity per user
- Revocation events

## 🐛 Troubleshooting

### Common Issues

**1. "NotVerified" error when claiming**

- Ensure you've submitted a valid proof: `UV.submitZKPResponse(requestId, "0x01")`
- Check verification status: `client.isVerified(requestId, user)`
- In MockUV: `0x01` = pass, `0x00` = fail

**2. "InvalidRequest" error**

- Request hasn't been set up yet
- Run `02_set_request.ts` or call `client.setZKPRequest(...)`

**3. Frontend can't connect to contracts**

- Check contract addresses in `frontend/.env`
- Ensure MetaMask is on correct network (chain ID 31337 for localhost)
- Restart Hardhat node if contracts were redeployed

**4. "ClaimLimitReached" error**

- User has reached `maxClaimsPerUser`
- Owner can increase limit: `client.setMaxClaimsPerUser(newLimit)`
- Or deploy new instance with higher limit

### Debug Mode

```typescript
// In frontend useVerifier.ts
console.log('UV address:', UV_ADDRESS);
console.log('Client address:', CLIENT_ADDRESS);
console.log('Verification status:', await uvContract.getZKPResponse(requestId, user));
```

## 📚 Additional Resources

- [Polygon ID Documentation](https://docs.polygon.technology/polygon-id/)
- [Privado ID](https://docs.privado.id/)
- [iden3 Specification](https://docs.iden3.io/)
- [Hardhat Documentation](https://hardhat.org/docs)
- [ethers.js Documentation](https://docs.ethers.org/v6/)

## 📄 License

MIT

## 🤝 Contributing

Contributions welcome! Please open an issue or PR.

---

**Built with ❤️ for the Shibarium ecosystem**
