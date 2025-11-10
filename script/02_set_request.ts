import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

dotenv.config();

/**
 * Set up a ZKP verification request
 *
 * This script:
 * 1. Encodes a verification query (age >= 18 AND country IN {IN, US})
 * 2. Calls setZKPRequest on TokenGatedMinter (which forwards to UV)
 * 3. Verifies the request was set correctly
 *
 * Usage:
 *   pnpm hardhat run script/02_set_request.ts --network localhost
 *
 * Environment variables:
 *   MIN_AGE - Minimum age required (default: 18)
 *   ALLOWED_COUNTRIES - Comma-separated country codes (default: "IN,US")
 *   VALIDATOR_ADDRESS - Validator contract address (default: 0x0...0 for mock)
 */
async function main() {
  console.log("\n🔧 Setting up ZKP Verification Request...\n");

  const [deployer] = await ethers.getSigners();
  console.log("Using account:", deployer.address);

  const network = await ethers.provider.getNetwork();

  // Load deployment info
  const deploymentsFile = path.join(__dirname, "..", "deployments", `${network.name}.json`);
  if (!fs.existsSync(deploymentsFile)) {
    throw new Error(
      `Deployments file not found: ${deploymentsFile}\n` +
      "Run 00_deploy_mocks.ts and 01_deploy_client.ts first"
    );
  }

  const deployments = JSON.parse(fs.readFileSync(deploymentsFile, "utf-8"));
  const minterAddress = deployments.contracts?.TokenGatedMinter?.address;
  const uvAddress = deployments.contracts?.MockUniversalVerifier?.address;

  if (!minterAddress || !uvAddress) {
    throw new Error("Contract addresses not found in deployments.json");
  }

  console.log("TokenGatedMinter:", minterAddress);
  console.log("UniversalVerifier:", uvAddress);
  console.log();

  // Get contract instances
  const TokenGatedMinter = await ethers.getContractFactory("TokenGatedMinter");
  const minter = TokenGatedMinter.attach(minterAddress);

  // Query configuration
  const minAge = process.env.MIN_AGE ? parseInt(process.env.MIN_AGE) : 18;
  const allowedCountriesStr = process.env.ALLOWED_COUNTRIES || "IN,US";
  const allowedCountryCodes = allowedCountriesStr.split(",").map((code) => {
    const trimmed = code.trim();
    // Map country alpha-2 codes to ISO 3166-1 numeric codes
    const numericMap: Record<string, number> = {
      IN: 356, // India
      US: 840, // United States
      GB: 826, // United Kingdom
      CN: 156, // China
      JP: 392, // Japan
    };
    return numericMap[trimmed] || 0;
  });

  console.log("📋 Query Configuration:");
  console.log("  Minimum Age:", minAge);
  console.log("  Allowed Countries:", allowedCountriesStr, "=>", allowedCountryCodes);
  console.log();

  // Encode query using QueryCodec pattern
  // Query structure: [claimPathKey, operator, value(s)]
  const CLAIM_PATH_AGE = 1;
  const CLAIM_PATH_COUNTRY = 2;
  const OP_GTE = 6;
  const OP_IN = 4;

  // Encode age >= minAge
  const ageQuery = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256", "uint256", "uint256"],
    [CLAIM_PATH_AGE, OP_GTE, minAge]
  );

  // Encode country IN allowedCountryCodes
  const countryQuery = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint256", "uint256", "uint256[]"],
    [CLAIM_PATH_COUNTRY, OP_IN, allowedCountryCodes]
  );

  // Combine queries (array of query bytes)
  const combinedQuery = ethers.AbiCoder.defaultAbiCoder().encode(
    ["bytes[]"],
    [[ageQuery, countryQuery]]
  );

  console.log("🔐 Encoded Query:");
  console.log("  Age query:", ageQuery);
  console.log("  Country query:", countryQuery);
  console.log("  Combined query:", combinedQuery.substring(0, 66) + "...");
  console.log();

  // Validator address
  // For MockUV: Use a dummy non-zero address (contract rejects address(0))
  // For production: Set VALIDATOR_ADDRESS env var to your deployed validator contract
  const validatorAddress = process.env.VALIDATOR_ADDRESS || "0x0000000000000000000000000000000000000001";

  const requestId = await minter.gatingRequestId();

  console.log("📝 Setting ZKP request...");
  console.log("  Request ID:", requestId);
  console.log("  Validator:", validatorAddress);
  console.log();

  const tx = await minter.setZKPRequest(
    requestId,
    validatorAddress,
    combinedQuery
  );

  console.log("⏳ Transaction sent:", tx.hash);
  const receipt = await tx.wait();
  console.log("✅ Transaction confirmed in block:", receipt?.blockNumber);

  // Verify request was set
  const [validator, query, exists] = await minter.getRequest(requestId);
  console.log("\n✨ Request verification:");
  console.log("  Validator:", validator);
  console.log("  Query length:", query.length, "bytes");
  console.log("  Exists:", exists);

  // Update deployments.json with request info
  deployments.contracts.TokenGatedMinter.request = {
    requestId: Number(requestId),
    validator: validatorAddress,
    minAge: minAge,
    allowedCountries: allowedCountriesStr,
    queryHash: ethers.keccak256(combinedQuery),
  };

  fs.writeFileSync(deploymentsFile, JSON.stringify(deployments, null, 2));

  console.log("\n🎉 Setup complete!");
  console.log("\nNext steps:");
  console.log("1. Run tests:");
  console.log("   pnpm test");
  console.log("\n2. Start frontend:");
  console.log("   cd frontend && pnpm dev");
  console.log("\n3. To submit a test proof (via Hardhat console):");
  console.log(`   const uv = await ethers.getContractAt("MockUniversalVerifier", "${uvAddress}");`);
  console.log(`   await uv.submitZKPResponse(${requestId}, "0x01"); // 0x01 = pass, 0x00 = fail`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
