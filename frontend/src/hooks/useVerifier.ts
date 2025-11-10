import { useState, useCallback, useEffect } from 'react';
import { ethers, BrowserProvider, Contract } from 'ethers';
import { UniversalVerifierABI, TokenGatedMinterABI } from '../lib/abi';

const UV_ADDRESS = import.meta.env.VITE_UV_ADDRESS;
const CLIENT_ADDRESS = import.meta.env.VITE_CLIENT_ADDRESS;
const RPC_URL = import.meta.env.VITE_RPC_URL;
const REQUEST_ID = parseInt(import.meta.env.VITE_REQUEST_ID || '1');

export interface VerifierState {
  account: string | null;
  isConnected: boolean;
  isVerified: boolean;
  canClaim: boolean;
  claimedCount: number;
  remainingClaims: string;
  totalClaimed: string;
  maxClaimsPerUser: string;
  isOwner: boolean;
  loading: boolean;
  error: string | null;
}

export function useVerifier() {
  const [state, setState] = useState<VerifierState>({
    account: null,
    isConnected: false,
    isVerified: false,
    canClaim: false,
    claimedCount: 0,
    remainingClaims: '0',
    totalClaimed: '0',
    maxClaimsPerUser: '0',
    isOwner: false,
    loading: false,
    error: null,
  });

  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [uvContract, setUvContract] = useState<Contract | null>(null);
  const [clientContract, setClientContract] = useState<Contract | null>(null);

  // Connect wallet
  const connect = useCallback(async () => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      if (!window.ethereum) {
        throw new Error('MetaMask not installed');
      }

      const browserProvider = new BrowserProvider(window.ethereum);

      // Check network
      const network = await browserProvider.getNetwork();
      const expectedChainId = import.meta.env.VITE_CHAIN_ID || '31337';
      if (network.chainId.toString() !== expectedChainId) {
        throw new Error(
          `Wrong network! Please switch MetaMask to chain ID ${expectedChainId}. ` +
          `Currently on chain ID ${network.chainId}`
        );
      }

      const accounts = await browserProvider.send('eth_requestAccounts', []);
      const signer = await browserProvider.getSigner();
      const account = accounts[0];

      setProvider(browserProvider);
      setSigner(signer);

      // Initialize contracts
      const uv = new Contract(UV_ADDRESS, UniversalVerifierABI, signer);
      const client = new Contract(CLIENT_ADDRESS, TokenGatedMinterABI, signer);

      setUvContract(uv);
      setClientContract(client);

      // Verify contract exists
      const clientCode = await browserProvider.getCode(CLIENT_ADDRESS);
      if (clientCode === '0x') {
        throw new Error(
          `Contract not found at ${CLIENT_ADDRESS}. ` +
          `Please deploy contracts first using: pnpm deploy:all`
        );
      }

      // Check if user is owner
      const owner = await client.owner();
      const isOwner = owner.toLowerCase() === account.toLowerCase();

      setState(prev => ({
        ...prev,
        account,
        isConnected: true,
        isOwner,
        loading: false,
      }));

      return account;
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to connect wallet',
      }));
      throw error;
    }
  }, []);

  // Refresh user status
  const refreshStatus = useCallback(async () => {
    if (!clientContract || !state.account) return;

    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      const [isVerified, canClaim, claimed, remaining, totalClaimed, maxClaims] = await Promise.all([
        clientContract.isVerified(REQUEST_ID, state.account),
        clientContract.canClaim(state.account),
        clientContract.claimed(state.account),
        clientContract.remainingClaims(state.account),
        clientContract.totalClaimed(),
        clientContract.maxClaimsPerUser(),
      ]);

      setState(prev => ({
        ...prev,
        isVerified,
        canClaim,
        claimedCount: Number(claimed),
        remainingClaims: remaining.toString(),
        totalClaimed: totalClaimed.toString(),
        maxClaimsPerUser: maxClaims.toString(),
        loading: false,
      }));
    } catch (error: any) {
      console.error('Error refreshing status:', error);
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to refresh status',
      }));
    }
  }, [clientContract, state.account]);

  // Auto-refresh status when connected
  useEffect(() => {
    if (state.isConnected && state.account) {
      refreshStatus();

      // Set up event listeners for real-time updates
      if (clientContract) {
        const claimedFilter = clientContract.filters.Claimed(state.account);
        clientContract.on(claimedFilter, refreshStatus);

        return () => {
          clientContract.off(claimedFilter, refreshStatus);
        };
      }
    }
  }, [state.isConnected, state.account, clientContract, refreshStatus]);

  // Set verification request (owner only)
  const setRequest = useCallback(async (
    requestId: number,
    validator: string,
    queryBytes: string
  ) => {
    if (!clientContract || !signer) {
      throw new Error('Not connected');
    }

    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      const tx = await clientContract.setZKPRequest(requestId, validator, queryBytes);
      await tx.wait();

      setState(prev => ({ ...prev, loading: false }));
      return tx;
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to set request',
      }));
      throw error;
    }
  }, [clientContract, signer]);

  // Submit proof
  const submitProof = useCallback(async (
    requestId: number,
    proofBytes: string
  ) => {
    if (!uvContract || !signer) {
      throw new Error('Not connected');
    }

    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      const tx = await uvContract.submitZKPResponse(requestId, proofBytes);
      await tx.wait();

      setState(prev => ({ ...prev, loading: false }));

      // Refresh status after proof submission
      await refreshStatus();

      return tx;
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to submit proof',
      }));
      throw error;
    }
  }, [uvContract, signer, refreshStatus]);

  // Get verification status
  const getStatus = useCallback(async (
    requestId: number,
    userAddress: string
  ): Promise<boolean> => {
    if (!uvContract) {
      throw new Error('Not connected');
    }

    try {
      const verified = await uvContract.getZKPResponse(requestId, userAddress);
      return verified;
    } catch (error: any) {
      console.error('Error getting status:', error);
      throw error;
    }
  }, [uvContract]);

  // Claim gated action
  const claim = useCallback(async () => {
    if (!clientContract || !signer) {
      throw new Error('Not connected');
    }

    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      const tx = await clientContract.claim();
      await tx.wait();

      setState(prev => ({ ...prev, loading: false }));

      // Refresh status after claim
      await refreshStatus();

      return tx;
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to claim',
      }));
      throw error;
    }
  }, [clientContract, signer, refreshStatus]);

  // Claim multiple
  const claimMultiple = useCallback(async (amount: number) => {
    if (!clientContract || !signer) {
      throw new Error('Not connected');
    }

    try {
      setState(prev => ({ ...prev, loading: true, error: null }));

      const tx = await clientContract.claimMultiple(amount);
      await tx.wait();

      setState(prev => ({ ...prev, loading: false }));
      await refreshStatus();

      return tx;
    } catch (error: any) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to claim multiple',
      }));
      throw error;
    }
  }, [clientContract, signer, refreshStatus]);

  // Clear error
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  return {
    ...state,
    connect,
    refreshStatus,
    setRequest,
    submitProof,
    getStatus,
    claim,
    claimMultiple,
    clearError,
    provider,
    signer,
    requestId: REQUEST_ID,
  };
}
