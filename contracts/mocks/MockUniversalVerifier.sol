// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MockUniversalVerifier
 * @notice Mock implementation of UniversalVerifier for local testing
 * @dev This contract simulates ZKP verification without actually verifying proofs
 *
 * Testing features:
 *  - First byte of proof determines pass (0x01) or fail (0x00)
 *  - Allows testing verification flows without real ZKP cryptography
 *  - Supports manual verification override for edge case testing
 *  - Emits events for debugging
 *
 * DO NOT USE IN PRODUCTION - This is for testing only!
 */
contract MockUniversalVerifier {
    /*//////////////////////////////////////////////////////////////
                                 EVENTS
    //////////////////////////////////////////////////////////////*/

    event SetReq(
        uint64 indexed id,
        address indexed validator,
        bytes query
    );

    event Submitted(
        uint64 indexed id,
        address indexed user,
        bool ok
    );

    event ManualOverride(
        uint64 indexed id,
        address indexed user,
        bool verified
    );

    /*//////////////////////////////////////////////////////////////
                                STORAGE
    //////////////////////////////////////////////////////////////*/

    /// @notice Validator contract for each request ID
    mapping(uint64 => address) public validatorOf;

    /// @notice Query parameters for each request ID
    mapping(uint64 => bytes) public queryOf;

    /// @notice Verification results: requestId => user => verified
    mapping(uint64 => mapping(address => bool)) public verified;

    /// @notice Track submission count per user per request
    mapping(uint64 => mapping(address => uint256)) public submissionCount;

    /// @notice Admin address that can manually override verification results
    address public admin;

    /*//////////////////////////////////////////////////////////////
                              CONSTRUCTOR
    //////////////////////////////////////////////////////////////*/

    constructor() {
        admin = msg.sender;
    }

    /*//////////////////////////////////////////////////////////////
                          REQUEST MANAGEMENT
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Set a ZKP verification request
     * @param id Request ID
     * @param validator Validator contract address
     * @param query ABI-encoded query parameters
     */
    function setZKPRequest(
        uint64 id,
        address validator,
        bytes calldata query
    ) external {
        validatorOf[id] = validator;
        queryOf[id] = query;
        emit SetReq(id, validator, query);
    }

    /*//////////////////////////////////////////////////////////////
                          PROOF SUBMISSION
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Submit a ZKP proof for verification
     * @param id Request ID
     * @param proof Proof bytes (first byte determines pass/fail in mock)
     * @dev Mock logic:
     *      - First byte == 0x01 => verification passes
     *      - First byte == 0x00 or empty => verification fails
     *      - First byte == 0xFF => simulate revocation (sets to false even if previously true)
     */
    function submitZKPResponse(uint64 id, bytes calldata proof) external {
        bool ok;

        if (proof.length == 0) {
            // Empty proof = fail
            ok = false;
        } else if (proof[0] == 0x01) {
            // 0x01 prefix = pass
            ok = true;
        } else if (proof[0] == 0xFF) {
            // 0xFF prefix = simulate revocation (explicitly set to false)
            ok = false;
        } else {
            // Any other value = fail
            ok = false;
        }

        verified[id][msg.sender] = ok;
        submissionCount[id][msg.sender] += 1;

        emit Submitted(id, msg.sender, ok);
    }

    /**
     * @notice Submit multiple proofs in batch (gas testing)
     * @param ids Array of request IDs
     * @param proofs Array of proof bytes
     */
    function submitZKPResponseBatch(
        uint64[] calldata ids,
        bytes[] calldata proofs
    ) external {
        require(ids.length == proofs.length, "Length mismatch");

        for (uint256 i = 0; i < ids.length; i++) {
            this.submitZKPResponse(ids[i], proofs[i]);
        }
    }

    /*//////////////////////////////////////////////////////////////
                          VERIFICATION CHECKS
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Get verification result for a user
     * @param id Request ID
     * @param user User address
     * @return True if user has submitted a valid proof
     */
    function getZKPResponse(uint64 id, address user)
        external
        view
        returns (bool)
    {
        return verified[id][user];
    }

    /*//////////////////////////////////////////////////////////////
                          ADMIN FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Manually override verification status (for testing edge cases)
     * @param id Request ID
     * @param user User address
     * @param status New verification status
     */
    function setVerificationStatus(
        uint64 id,
        address user,
        bool status
    ) external {
        require(msg.sender == admin, "Only admin");
        verified[id][user] = status;
        emit ManualOverride(id, user, status);
    }

    /**
     * @notice Simulate revocation by setting verification to false
     * @param id Request ID
     * @param user User address
     */
    function revokeVerification(uint64 id, address user) external {
        require(msg.sender == admin, "Only admin");
        verified[id][user] = false;
        emit ManualOverride(id, user, false);
    }

    /**
     * @notice Transfer admin role
     * @param newAdmin New admin address
     */
    function transferAdmin(address newAdmin) external {
        require(msg.sender == admin, "Only admin");
        admin = newAdmin;
    }

    /*//////////////////////////////////////////////////////////////
                          HELPER FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Get submission count for a user
     * @param id Request ID
     * @param user User address
     * @return count Number of times user submitted proof
     */
    function getSubmissionCount(uint64 id, address user)
        external
        view
        returns (uint256 count)
    {
        return submissionCount[id][user];
    }

    /**
     * @notice Check if request exists
     * @param id Request ID
     * @return exists True if request has been set
     */
    function requestExists(uint64 id) external view returns (bool exists) {
        return validatorOf[id] != address(0);
    }
}
