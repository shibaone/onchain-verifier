/**
 * Query encoding utilities (mirrors Solidity QueryCodec.sol)
 * Used to build verification queries in the frontend
 */

import { ethers } from "ethers";

// Operator constants (must match QueryCodec.sol)
export const OP_NOOP = 0;
export const OP_EQ = 1;
export const OP_LT = 2;
export const OP_GT = 3;
export const OP_IN = 4;
export const OP_NIN = 5;
export const OP_GTE = 6;
export const OP_LTE = 7;

// Claim path keys (must match QueryCodec.sol)
export const CLAIM_PATH_AGE = 1;
export const CLAIM_PATH_COUNTRY = 2;
export const CLAIM_PATH_EXPIRATION = 3;

// Country code mappings (ISO 3166-1 alpha-2 to numeric)
export const COUNTRY_CODES: Record<string, number> = {
  IN: 356,  // India
  US: 840,  // United States
  GB: 826,  // United Kingdom
  CN: 156,  // China
  JP: 392,  // Japan
  DE: 276,  // Germany
  FR: 250,  // France
  IT: 380,  // Italy
  CA: 124,  // Canada
  AU: 36,   // Australia
};

/**
 * Encode age >= minAge query
 */
export function encodeAgeGte(minAge: number): string {
  return ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256", "uint256", "uint256"],
    [CLAIM_PATH_AGE, OP_GTE, minAge]
  );
}

/**
 * Encode age <= maxAge query
 */
export function encodeAgeLte(maxAge: number): string {
  return ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256", "uint256", "uint256"],
    [CLAIM_PATH_AGE, OP_LTE, maxAge]
  );
}

/**
 * Encode age == exactAge query
 */
export function encodeAgeEq(exactAge: number): string {
  return ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256", "uint256", "uint256"],
    [CLAIM_PATH_AGE, OP_EQ, exactAge]
  );
}

/**
 * Encode country IN {allowed countries} query
 */
export function encodeCountryIn(countryCodes: number[]): string {
  return ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256", "uint256", "uint256[]"],
    [CLAIM_PATH_COUNTRY, OP_IN, countryCodes]
  );
}

/**
 * Encode country NOT IN {blocked countries} query
 */
export function encodeCountryNotIn(countryCodes: number[]): string {
  return ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256", "uint256", "uint256[]"],
    [CLAIM_PATH_COUNTRY, OP_NIN, countryCodes]
  );
}

/**
 * Encode expiration > timestamp query
 */
export function encodeExpirationGt(minTimestamp: number): string {
  return ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256", "uint256", "uint256"],
    [CLAIM_PATH_EXPIRATION, OP_GT, minTimestamp]
  );
}

/**
 * Combine multiple query constraints
 * The validator will apply AND logic across all constraints
 */
export function combineQueries(queries: string[]): string {
  return ethers.AbiCoder.defaultAbiCoder().encode(
    ["bytes[]"],
    [queries]
  );
}

/**
 * Helper to convert country alpha-2 codes to numeric codes
 */
export function countryAlpha2ToNumeric(alpha2: string): number {
  const code = COUNTRY_CODES[alpha2.toUpperCase()];
  if (!code) {
    throw new Error(`Unknown country code: ${alpha2}`);
  }
  return code;
}

/**
 * Helper to convert multiple country codes
 */
export function countryAlpha2ArrayToNumeric(alpha2Codes: string[]): number[] {
  return alpha2Codes.map(countryAlpha2ToNumeric);
}

/**
 * Build a complete query from user inputs
 */
export interface QueryBuilderParams {
  minAge?: number;
  maxAge?: number;
  allowedCountries?: string[]; // alpha-2 codes
  blockedCountries?: string[]; // alpha-2 codes
  minExpiration?: number; // unix timestamp
}

export function buildQuery(params: QueryBuilderParams): string {
  const queries: string[] = [];

  if (params.minAge !== undefined) {
    queries.push(encodeAgeGte(params.minAge));
  }

  if (params.maxAge !== undefined) {
    queries.push(encodeAgeLte(params.maxAge));
  }

  if (params.allowedCountries && params.allowedCountries.length > 0) {
    const codes = countryAlpha2ArrayToNumeric(params.allowedCountries);
    queries.push(encodeCountryIn(codes));
  }

  if (params.blockedCountries && params.blockedCountries.length > 0) {
    const codes = countryAlpha2ArrayToNumeric(params.blockedCountries);
    queries.push(encodeCountryNotIn(codes));
  }

  if (params.minExpiration !== undefined) {
    queries.push(encodeExpirationGt(params.minExpiration));
  }

  if (queries.length === 0) {
    throw new Error("At least one query constraint is required");
  }

  return combineQueries(queries);
}
