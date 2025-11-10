import { useState } from 'react';
import { useVerifier } from './hooks/useVerifier';
import { buildQuery, countryAlpha2ArrayToNumeric, COUNTRY_CODES } from './lib/queryCodec';
import { ethers } from 'ethers';
import './App.css';

function App() {
  const verifier = useVerifier();

  // Set Request form state
  const [minAge, setMinAge] = useState('18');
  const [selectedCountries, setSelectedCountries] = useState<string[]>(['IN', 'US']);
  const [validatorAddress, setValidatorAddress] = useState(ethers.ZeroAddress);

  // Proof submission state
  const [proofMode, setProofMode] = useState<'pass' | 'fail'>('pass');

  const handleConnect = async () => {
    try {
      await verifier.connect();
    } catch (error) {
      console.error('Failed to connect:', error);
    }
  };

  const handleSetRequest = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const queryBytes = buildQuery({
        minAge: parseInt(minAge),
        allowedCountries: selectedCountries,
      });

      await verifier.setRequest(verifier.requestId, validatorAddress, queryBytes);
      alert('Request set successfully!');
      await verifier.refreshStatus();
    } catch (error: any) {
      alert('Failed to set request: ' + error.message);
    }
  };

  const handleSubmitProof = async () => {
    try {
      // For demo: 0x01 = pass, 0x00 = fail
      // In production, the wallet (Privado ID/Masca) would generate real proof bytes
      const proofBytes = proofMode === 'pass' ? '0x01' : '0x00';

      await verifier.submitProof(verifier.requestId, proofBytes);
      alert(`Proof submitted (${proofMode})!`);
    } catch (error: any) {
      alert('Failed to submit proof: ' + error.message);
    }
  };

  const handleClaim = async () => {
    try {
      await verifier.claim();
      alert('Claimed successfully!');
    } catch (error: any) {
      alert('Failed to claim: ' + error.message);
    }
  };

  const handleCountryToggle = (code: string) => {
    if (selectedCountries.includes(code)) {
      setSelectedCountries(selectedCountries.filter(c => c !== code));
    } else {
      setSelectedCountries([...selectedCountries, code]);
    }
  };

  if (!verifier.isConnected) {
    return (
      <div className="app">
        <header>
          <h1>🔐 On-Chain ZKP Verifier Demo</h1>
          <p>Zero-Knowledge Proof verification with token gating</p>
        </header>

        <div className="card" style={{ maxWidth: '500px', margin: '0 auto' }}>
          <h2>Welcome</h2>
          <p style={{ marginBottom: '20px', color: '#6b7280' }}>
            This demo showcases on-chain ZKP verification using a UniversalVerifier contract.
            Connect your wallet to get started.
          </p>

          <div className="alert info">
            <strong>How it works:</strong>
            <ul style={{ marginTop: '8px', marginLeft: '20px' }}>
              <li>Owner sets verification requirements (age, country)</li>
              <li>Users submit ZK proofs to prove they meet criteria</li>
              <li>Verified users can claim gated tokens/NFTs</li>
            </ul>
          </div>

          <button className="connect-button" onClick={handleConnect}>
            Connect Wallet
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header>
        <h1>🔐 On-Chain ZKP Verifier Demo</h1>
        <p>Zero-Knowledge Proof verification with token gating</p>

        <div className="wallet-info">
          <div>
            <div className="wallet-address">{verifier.account}</div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {verifier.isOwner && <span className="badge owner">Owner</span>}
            {verifier.isVerified ? (
              <span className="badge verified">✓ Verified</span>
            ) : (
              <span className="badge unverified">✗ Not Verified</span>
            )}
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{verifier.claimedCount}</div>
            <div className="stat-label">Your Claims</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">
              {verifier.remainingClaims === ethers.MaxUint256.toString()
                ? '∞'
                : verifier.remainingClaims}
            </div>
            <div className="stat-label">Remaining</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{verifier.totalClaimed}</div>
            <div className="stat-label">Total Claims</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">
              {verifier.maxClaimsPerUser === '0' ? '∞' : verifier.maxClaimsPerUser}
            </div>
            <div className="stat-label">Max Per User</div>
          </div>
        </div>
      </header>

      {verifier.error && (
        <div className="alert error">
          <strong>Error:</strong> {verifier.error}
          <button
            onClick={verifier.clearError}
            style={{ marginLeft: '12px', padding: '4px 12px', width: 'auto' }}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="container">
        {/* Owner: Set Request */}
        {verifier.isOwner && (
          <div className="card">
            <h2>⚙️ Set Verification Request (Owner)</h2>
            <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '16px' }}>
              Configure the verification requirements for request ID{' '}
              <span className="code">{verifier.requestId}</span>
            </p>

            <form onSubmit={handleSetRequest}>
              <div className="form-group">
                <label>Minimum Age</label>
                <input
                  type="number"
                  value={minAge}
                  onChange={(e) => setMinAge(e.target.value)}
                  min="0"
                  max="150"
                  required
                />
                <div className="help-text">Users must prove they are at least this old</div>
              </div>

              <div className="form-group">
                <label>Allowed Countries</label>
                <div className="checkbox-group">
                  {Object.keys(COUNTRY_CODES).slice(0, 5).map((code) => (
                    <label key={code} className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={selectedCountries.includes(code)}
                        onChange={() => handleCountryToggle(code)}
                      />
                      {code}
                    </label>
                  ))}
                </div>
                <div className="help-text">
                  Selected: {selectedCountries.join(', ') || 'None'} (
                  {countryAlpha2ArrayToNumeric(selectedCountries).join(', ')})
                </div>
              </div>

              <div className="form-group">
                <label>Validator Address</label>
                <input
                  type="text"
                  value={validatorAddress}
                  onChange={(e) => setValidatorAddress(e.target.value)}
                  placeholder="0x0000000000000000000000000000000000000000"
                  required
                />
                <div className="help-text">
                  Use {ethers.ZeroAddress} for MockUniversalVerifier
                </div>
              </div>

              <button type="submit" disabled={verifier.loading}>
                {verifier.loading ? 'Setting Request...' : 'Set Request'}
              </button>
            </form>
          </div>
        )}

        {/* User: Submit Proof */}
        <div className="card">
          <h2>📝 Submit ZK Proof</h2>
          <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '16px' }}>
            Submit a zero-knowledge proof to verify you meet the requirements
          </p>

          <div className="alert info" style={{ marginBottom: '16px' }}>
            <strong>Demo Mode:</strong> Toggle pass/fail to simulate proof verification.
            In production, your wallet (Privado ID/Masca) would generate real ZK proofs.
          </div>

          <div className="form-group">
            <label>Proof Result</label>
            <div className="proof-toggle">
              <button
                type="button"
                className={proofMode === 'pass' ? 'active' : ''}
                onClick={() => setProofMode('pass')}
              >
                ✓ Pass (0x01)
              </button>
              <button
                type="button"
                className={proofMode === 'fail' ? 'active' : ''}
                onClick={() => setProofMode('fail')}
              >
                ✗ Fail (0x00)
              </button>
            </div>
            <div className="help-text">
              Pass = you meet requirements, Fail = you don't
            </div>
          </div>

          <button onClick={handleSubmitProof} disabled={verifier.loading}>
            {verifier.loading ? 'Submitting...' : 'Submit Proof'}
          </button>

          <div style={{ marginTop: '16px' }}>
            <button
              className="secondary"
              onClick={verifier.refreshStatus}
              disabled={verifier.loading}
            >
              🔄 Refresh Status
            </button>
          </div>
        </div>

        {/* User: Claim */}
        <div className="card">
          <h2>🎁 Claim Gated Action</h2>
          <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '16px' }}>
            Only verified users can claim. Each successful claim increments your counter.
          </p>

          <div className="info-grid">
            <div className="info-item">
              <span className="info-label">Verification Status</span>
              <span className="info-value">
                {verifier.isVerified ? (
                  <span style={{ color: '#059669' }}>✓ Verified</span>
                ) : (
                  <span style={{ color: '#dc2626' }}>✗ Not Verified</span>
                )}
              </span>
            </div>
            <div className="info-item">
              <span className="info-label">Can Claim?</span>
              <span className="info-value">
                {verifier.canClaim ? (
                  <span style={{ color: '#059669' }}>Yes</span>
                ) : (
                  <span style={{ color: '#dc2626' }}>No</span>
                )}
              </span>
            </div>
            <div className="info-item">
              <span className="info-label">Your Claims</span>
              <span className="info-value">{verifier.claimedCount}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Remaining</span>
              <span className="info-value">
                {verifier.remainingClaims === ethers.MaxUint256.toString()
                  ? 'Unlimited'
                  : verifier.remainingClaims}
              </span>
            </div>
          </div>

          {!verifier.isVerified && (
            <div className="alert error">
              You must submit a valid ZK proof before claiming.
            </div>
          )}

          {verifier.isVerified && !verifier.canClaim && (
            <div className="alert error">
              You have reached the maximum claim limit.
            </div>
          )}

          <button
            onClick={handleClaim}
            disabled={verifier.loading || !verifier.canClaim}
          >
            {verifier.loading ? 'Claiming...' : 'Claim'}
          </button>
        </div>
      </div>

      <footer style={{ textAlign: 'center', padding: '40px 20px', color: 'white' }}>
        <p>
          Built with Hardhat • Solidity • React • ethers.js
        </p>
        <p style={{ fontSize: '14px', opacity: 0.8, marginTop: '8px' }}>
          Request ID: {verifier.requestId} • MockUniversalVerifier Demo
        </p>
      </footer>
    </div>
  );
}

export default App;
