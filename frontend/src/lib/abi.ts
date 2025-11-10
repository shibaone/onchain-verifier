/**
 * ABI definitions for contracts
 * These are minimal ABIs containing only the functions we need
 */

export const UniversalVerifierABI = [
  // Read functions
  "function getZKPResponse(uint64 requestId, address user) external view returns (bool)",
  "function validatorOf(uint64 requestId) external view returns (address)",
  "function queryOf(uint64 requestId) external view returns (bytes)",
  "function verified(uint64 requestId, address user) external view returns (bool)",

  // Write functions
  "function setZKPRequest(uint64 requestId, address validator, bytes calldata query) external",
  "function submitZKPResponse(uint64 requestId, bytes calldata proof) external",

  // Events
  "event SetReq(uint64 indexed id, address indexed validator, bytes query)",
  "event Submitted(uint64 indexed id, address indexed user, bool ok)",
] as const;

export const TokenGatedMinterABI = [
  // Read functions
  "function owner() external view returns (address)",
  "function universalVerifier() external view returns (address)",
  "function gatingRequestId() external view returns (uint64)",
  "function maxClaimsPerUser() external view returns (uint256)",
  "function claimed(address user) external view returns (uint256)",
  "function totalClaimed() external view returns (uint256)",
  "function isVerified(uint64 requestId, address user) external view returns (bool)",
  "function canClaim(address user) external view returns (bool)",
  "function remainingClaims(address user) external view returns (uint256)",
  "function getRequest(uint64 requestId) external view returns (address validator, bytes memory query, bool exists)",

  // Write functions
  "function claim() external",
  "function claimMultiple(uint256 amount) external",
  "function setZKPRequest(uint64 requestId, address validator, bytes calldata query) external",
  "function setMaxClaimsPerUser(uint256 newLimit) external",
  "function transferOwnership(address newOwner) external",

  // Events
  "event Claimed(address indexed user, uint256 amount, uint64 indexed requestId)",
  "event ZKPRequestSet(uint64 indexed requestId, address indexed validator, bytes query)",
  "event ClaimLimitUpdated(uint256 newLimit)",
] as const;
