// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IUniversalVerifier} from "./interfaces/IUniversalVerifier.sol";

/**
 * @title VerifierClientBase
 * @notice Base contract for dApps that want to gate functionality behind ZKP verification
 * @dev Inheriting contracts can use _isVerified() and _requireVerified() to check user verification status
 *
 * Features:
 *  - Owns verification request configuration (requestId => Request mapping)
 *  - Only owner/admin can set request parameters
 *  - Reads verification results from UniversalVerifier contract
 *  - Emits events for auditability
 *
 * Gas optimizations:
 *  - Uses immutable for UV address
 *  - Custom errors instead of string reverts
 *  - Minimal storage writes
 */
abstract contract VerifierClientBase {
    /*//////////////////////////////////////////////////////////////
                                 ERRORS
    //////////////////////////////////////////////////////////////*/

    error NotOwner();
    error InvalidRequest();
    error NotVerified();
    error RequestAlreadyExists();

    /*//////////////////////////////////////////////////////////////
                                 EVENTS
    //////////////////////////////////////////////////////////////*/

    event ZKPRequestSet(
        uint64 indexed requestId,
        address indexed validator,
        bytes query
    );

    event ZKPChecked(
        uint64 indexed requestId,
        address indexed user,
        bool ok
    );

    event OwnershipTransferred(
        address indexed previousOwner,
        address indexed newOwner
    );

    /*//////////////////////////////////////////////////////////////
                                STORAGE
    //////////////////////////////////////////////////////////////*/

    /// @notice Address of the UniversalVerifier contract (immutable for gas savings)
    address public immutable universalVerifier;

    /// @notice Current owner of this contract
    address private _owner;

    /// @notice Request configuration storage
    struct Request {
        address validator;  // Validator contract address
        bytes query;        // ABI-encoded query parameters
        bool exists;        // Whether this request has been configured
    }

    mapping(uint64 => Request) internal requests;

    /*//////////////////////////////////////////////////////////////
                               MODIFIERS
    //////////////////////////////////////////////////////////////*/

    modifier onlyOwner() {
        if (msg.sender != _owner) revert NotOwner();
        _;
    }

    /*//////////////////////////////////////////////////////////////
                              CONSTRUCTOR
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Initialize the verifier client
     * @param _uv Address of the UniversalVerifier contract
     */
    constructor(address _uv) {
        if (_uv == address(0)) revert InvalidRequest();
        universalVerifier = _uv;
        _owner = msg.sender;
        emit OwnershipTransferred(address(0), msg.sender);
    }

    /*//////////////////////////////////////////////////////////////
                            OWNER FUNCTIONS
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Get current owner
     * @return Current owner address
     */
    function owner() public view returns (address) {
        return _owner;
    }

    /**
     * @notice Transfer ownership to a new address
     * @param newOwner Address of the new owner
     */
    function transferOwnership(address newOwner) public onlyOwner {
        if (newOwner == address(0)) revert InvalidRequest();
        address oldOwner = _owner;
        _owner = newOwner;
        emit OwnershipTransferred(oldOwner, newOwner);
    }

    /**
     * @notice Set a ZKP verification request configuration
     * @param requestId Unique identifier for this verification request
     * @param validator Address of the validator contract
     * @param query ABI-encoded query parameters
     * @dev This forwards the request to the UniversalVerifier contract
     */
    function setZKPRequest(
        uint64 requestId,
        address validator,
        bytes calldata query
    ) public onlyOwner {
        if (validator == address(0)) revert InvalidRequest();
        if (query.length == 0) revert InvalidRequest();

        // Store request configuration locally
        requests[requestId] = Request({
            validator: validator,
            query: query,
            exists: true
        });

        // Forward to UniversalVerifier
        IUniversalVerifier(universalVerifier).setZKPRequest(
            requestId,
            validator,
            query
        );

        emit ZKPRequestSet(requestId, validator, query);
    }

    /**
     * @notice Update an existing ZKP request
     * @param requestId Request to update
     * @param validator New validator address
     * @param query New query parameters
     */
    function updateZKPRequest(
        uint64 requestId,
        address validator,
        bytes calldata query
    ) public onlyOwner {
        if (!requests[requestId].exists) revert InvalidRequest();
        setZKPRequest(requestId, validator, query);
    }

    /*//////////////////////////////////////////////////////////////
                         VERIFICATION CHECKS
    //////////////////////////////////////////////////////////////*/

    /**
     * @notice Check if a user has been verified for a specific request
     * @param requestId The request ID to check
     * @param user The user address to check
     * @return verified True if user has successfully submitted a valid proof
     */
    function _isVerified(uint64 requestId, address user)
        internal
        view
        returns (bool verified)
    {
        Request memory r = requests[requestId];
        if (!r.exists) revert InvalidRequest();

        bool ok = IUniversalVerifier(universalVerifier).getZKPResponse(
            requestId,
            user
        );

        return ok;
    }

    /**
     * @notice Require that a user is verified, revert if not
     * @param requestId The request ID to check
     * @param user The user address to check
     */
    function _requireVerified(uint64 requestId, address user) internal view {
        if (!_isVerified(requestId, user)) revert NotVerified();
    }

    /**
     * @notice Public view function to check verification status
     * @param requestId The request ID to check
     * @param user The user address to check
     * @return verified True if verified
     */
    function isVerified(uint64 requestId, address user)
        public
        view
        returns (bool verified)
    {
        return _isVerified(requestId, user);
    }

    /**
     * @notice Get request configuration
     * @param requestId The request ID to query
     * @return validator Validator contract address
     * @return query Encoded query parameters
     * @return exists Whether the request exists
     */
    function getRequest(uint64 requestId)
        public
        view
        returns (
            address validator,
            bytes memory query,
            bool exists
        )
    {
        Request memory r = requests[requestId];
        return (r.validator, r.query, r.exists);
    }
}
