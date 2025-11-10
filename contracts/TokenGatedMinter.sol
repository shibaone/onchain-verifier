// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {VerifierClientBase} from "./VerifierClientBase.sol";

/**
 * @title TokenGatedMinter
 * @notice Example dApp that gates minting/claiming behind ZKP verification
 * @dev Users must submit a valid ZKP proof to the UniversalVerifier before they can claim
 *
 * Use cases:
 *  - Age-gated NFT minting (must prove age >= 18)
 *  - Geographic restrictions (must prove country in allowed list)
 *  - KYC-gated token claims
 *  - Sybil-resistant airdrops (prove unique human)
 *
 * This is a minimal example. For production:
 *  - Consider using ERC721/ERC1155 for actual NFT minting
 *  - Add claim limits, expiration, merkle proofs, etc.
 *  - Implement proper access control for administrative functions
 */
contract TokenGatedMinter is VerifierClientBase {
    /*//////////////////////////////////////////////////////////////
                                 ERRORS
    //////////////////////////////////////////////////////////////*/

    error AlreadyClaimed();
    error ClaimLimitReached();
    error InvalidAmount();

    /*//////////////////////////////////////////////////////////////
                                 EVENTS
    //////////////////////////////////////////////////////////////*/

    event Claimed(
        address indexed user,
        uint256 amount,
        uint64 indexed requestId
    );

    event ClaimLimitUpdated(uint256 newLimit);

    /*//////////////////////////////////////////////////////////////
                                STORAGE
    //////////////////////////////////////////////////////////////*/

    /// @notice The request ID used for gating claims
    uint64 public immutable gatingRequestId;

    /// @notice Track how many times each address has claimed
    mapping(address => uint256) public claimed;

    /// @notice Maximum claims per user (0 = unlimited)
    uint256 public maxClaimsPerUser;

    /// @notice Total claims across all users
    uint256 public totalClaimed;

    /*//////////////////////////////////////////////////////////////
                              CONSTRUCTOR
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Deploy a new TokenGatedMinter
     * @param uv Address of the UniversalVerifier contract
     * @param _requestId The verification request ID required for claiming
     * @param _maxClaimsPerUser Maximum claims per user (0 for unlimited)
     */
    constructor(
        address uv,
        uint64 _requestId,
        uint256 _maxClaimsPerUser
    ) VerifierClientBase(uv) {
        gatingRequestId = _requestId;
        maxClaimsPerUser = _maxClaimsPerUser;
    }

    /*//////////////////////////////////////////////////////////////
                            ADMIN FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Update maximum claims per user
     * @param newLimit New maximum (0 for unlimited)
     */
    function setMaxClaimsPerUser(uint256 newLimit) external onlyOwner {
        maxClaimsPerUser = newLimit;
        emit ClaimLimitUpdated(newLimit);
    }

    /*//////////////////////////////////////////////////////////////
                            CLAIM FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Claim tokens/NFTs (requires valid ZKP verification)
     * @dev User must have already submitted a valid proof to UniversalVerifier
     *      for the gatingRequestId before calling this function
     */
    function claim() external {
        // Check ZKP verification status
        _requireVerified(gatingRequestId, msg.sender);

        // Check claim limits
        if (maxClaimsPerUser > 0 && claimed[msg.sender] >= maxClaimsPerUser) {
            revert ClaimLimitReached();
        }

        // Update state
        claimed[msg.sender] += 1;
        totalClaimed += 1;

        // Emit event
        emit Claimed(msg.sender, 1, gatingRequestId);

        // TODO: In production, mint actual tokens here
        // Examples:
        //   _mint(msg.sender, tokenId);  // ERC721
        //   _mint(msg.sender, amount);   // ERC20
        //   IERC20(token).transfer(msg.sender, amount);  // Transfer from contract balance
    }

    /**
     * @notice Claim multiple times in one transaction (if allowed)
     * @param amount Number of claims to execute
     */
    function claimMultiple(uint256 amount) external {
        if (amount == 0) revert InvalidAmount();

        _requireVerified(gatingRequestId, msg.sender);

        uint256 newClaimCount = claimed[msg.sender] + amount;

        if (maxClaimsPerUser > 0 && newClaimCount > maxClaimsPerUser) {
            revert ClaimLimitReached();
        }

        claimed[msg.sender] = newClaimCount;
        totalClaimed += amount;

        emit Claimed(msg.sender, amount, gatingRequestId);
    }

    /*//////////////////////////////////////////////////////////////
                            VIEW FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Check if a user can claim
     * @param user Address to check
     * @return canClaim True if user is verified and hasn't exceeded claim limit
     */
    function canClaim(address user) external view returns (bool) {
        // Check verification
        if (!_isVerified(gatingRequestId, user)) {
            return false;
        }

        // Check claim limit
        if (maxClaimsPerUser > 0 && claimed[user] >= maxClaimsPerUser) {
            return false;
        }

        return true;
    }

    /**
     * @notice Get remaining claims for a user
     * @param user Address to check
     * @return remaining Number of remaining claims (type(uint256).max if unlimited)
     */
    function remainingClaims(address user) external view returns (uint256) {
        if (maxClaimsPerUser == 0) {
            return type(uint256).max; // Unlimited
        }

        uint256 userClaimed = claimed[user];
        if (userClaimed >= maxClaimsPerUser) {
            return 0;
        }

        return maxClaimsPerUser - userClaimed;
    }
}
