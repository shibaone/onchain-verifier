// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title QueryCodec
 * @notice Helper library to encode verification queries for the validator
 * @dev The encoding format here is simplified for demonstration.
 *      In production, the query structure must match what your validator contract expects.
 *
 * Common query patterns:
 *  - Age >= minAge
 *  - Country IN [allowed countries]
 *  - Credential expiration > timestamp
 *  - Combination of multiple constraints
 *
 * TODO: Adjust encoding to match your actual validator's query ABI.
 *       For example, if using Polygon ID validators, you may need to encode
 *       query using their specific schema (CircuitID, operator codes, values).
 *
 * Example validator query structure (adjust as needed):
 *   struct Query {
 *     uint256 schema;        // Schema ID or hash
 *     uint256 claimPathKey;  // Which claim field to check
 *     uint256 operator;      // Comparison operator (1=EQ, 2=LT, 3=GT, etc.)
 *     uint256[] values;      // Values to compare against
 *   }
 */
library QueryCodec {
    // Operator constants (example - adjust to your validator)
    uint256 constant OP_NOOP = 0;
    uint256 constant OP_EQ = 1;
    uint256 constant OP_LT = 2;
    uint256 constant OP_GT = 3;
    uint256 constant OP_IN = 4;
    uint256 constant OP_NIN = 5;
    uint256 constant OP_GTE = 6;
    uint256 constant OP_LTE = 7;

    // Claim path keys (example - these are validator-specific)
    uint256 constant CLAIM_PATH_AGE = 1;
    uint256 constant CLAIM_PATH_COUNTRY = 2;
    uint256 constant CLAIM_PATH_EXPIRATION = 3;

    /**
     * @notice Encode a simple age >= minAge query
     * @param minAge Minimum age required
     * @return Encoded query bytes
     */
    function encodeAgeGte(uint256 minAge) internal pure returns (bytes memory) {
        // Simple encoding: [claimPathKey, operator, value]
        // TODO: Replace with actual validator query encoding
        return abi.encode(CLAIM_PATH_AGE, OP_GTE, minAge);
    }

    /**
     * @notice Encode a country IN {allowed countries} query
     * @param allowed Array of ISO 3166-1 numeric country codes
     * @return Encoded query bytes
     */
    function encodeCountryIn(uint256[] memory allowed) internal pure returns (bytes memory) {
        // Encoding: [claimPathKey, operator, values[]]
        return abi.encode(CLAIM_PATH_COUNTRY, OP_IN, allowed);
    }

    /**
     * @notice Encode an expiration > timestamp query
     * @param minTimestamp Minimum expiration timestamp
     * @return Encoded query bytes
     */
    function encodeExpirationGt(uint256 minTimestamp) internal pure returns (bytes memory) {
        return abi.encode(CLAIM_PATH_EXPIRATION, OP_GT, minTimestamp);
    }

    /**
     * @notice Concatenate multiple query constraints
     * @dev This creates a compound query (AND logic by default)
     * @param queries Array of encoded query bytes
     * @return Combined query bytes
     *
     * TODO: If your validator supports complex logic (AND/OR), encode accordingly.
     *       For example, you might need to encode as:
     *       struct CompoundQuery {
     *         uint8 logicOp;  // 0=AND, 1=OR
     *         bytes[] queries;
     *       }
     */
    function combineQueries(bytes[] memory queries) internal pure returns (bytes memory) {
        // Simple concatenation - validator must know how to parse this
        // In production, use proper ABI encoding with structure
        return abi.encode(queries);
    }

    /**
     * @notice Concatenate two query byte arrays (legacy helper)
     * @param a First query
     * @param b Second query
     * @return Concatenated result
     */
    function concat(bytes memory a, bytes memory b) internal pure returns (bytes memory) {
        bytes[] memory parts = new bytes[](2);
        parts[0] = a;
        parts[1] = b;
        return combineQueries(parts);
    }

    /**
     * @notice Encode a complete query with schema and multiple constraints
     * @param schema Schema ID or hash
     * @param constraints Array of encoded constraint queries
     * @return Full query bytes ready for validator
     */
    function encodeFullQuery(
        uint256 schema,
        bytes[] memory constraints
    ) internal pure returns (bytes memory) {
        // Example structure - adjust to your validator
        return abi.encode(schema, constraints);
    }

    /**
     * @notice Helper to convert ISO 3166-1 alpha-2 codes to numeric codes
     * @dev This is a simplified example; in production, use a complete mapping or off-chain conversion
     * @param alpha2 Two-letter country code (e.g., "IN", "US")
     * @return numeric ISO 3166-1 numeric code
     */
    function countryAlpha2ToNumeric(bytes2 alpha2) internal pure returns (uint256 numeric) {
        // Example mappings (incomplete - add more as needed)
        if (alpha2 == "IN") return 356; // India
        if (alpha2 == "US") return 840; // United States
        if (alpha2 == "GB") return 826; // United Kingdom
        if (alpha2 == "CN") return 156; // China
        if (alpha2 == "JP") return 392; // Japan
        revert("Unknown country code");
    }
}
