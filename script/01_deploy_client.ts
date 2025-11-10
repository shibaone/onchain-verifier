import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

dotenv.config();

/**
 * Deploy TokenGatedMinter (client contract)
 *
 * This script:
 * 1. Reads UV address from deployments.json or .env
 * 2. Deploys TokenGatedMinter with specified requestId and claim limit
 * 3. Updates deployments.json
 *
 * Usage:
 *   pnpm hardhat run script/01_deploy_client.ts --network localhost
 *
 * Environment variables:
 *   UV_ADDRESS - UniversalVerifier contract address (optional if deployments.json exists)
 *   GATING_REQUEST_ID - Request ID for gating (default: 1)
 *   MAX_CLAIMS_PER_USER - Max claims per user (default: 5, 0 for unlimited)
 */
async function main() {
  console.log("\n🚀 Deploying TokenGatedMinter (Client Contract)...\n");

  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH\n");

  const network = await ethers.provider.getNetwork();

  // Get UV address from deployments.json or .env
  let uvAddress = process.env.UV_ADDRESS;

  if (!uvAddress) {
    const deploymentsFile = path.join(__dirname, "..", "deployments", `${network.name}.json`);
    if (fs.existsSync(deploymentsFile)) {
      const deployments = JSON.parse(fs.readFileSync(deploymentsFile, "utf-8"));
      uvAddress = deployments.contracts?.MockUniversalVerifier?.address;
      console.log("📖 Loaded UV address from deployments.json");
    }
  }

  if (!uvAddress) {
    throw new Error(
      "UV_ADDRESS not found. Either run 00_deploy_mocks.ts first or set UV_ADDRESS in .env"
    );
  }

  console.log("UniversalVerifier address:", uvAddress);

  // Configuration
  const requestId = process.env.GATING_REQUEST_ID
    ? parseInt(process.env.GATING_REQUEST_ID)
    : 1;
  const maxClaimsPerUser = process.env.MAX_CLAIMS_PER_USER
    ? parseInt(process.env.MAX_CLAIMS_PER_USER)
    : 5;

  console.log("Gating Request ID:", requestId);
  console.log("Max claims per user:", maxClaimsPerUser === 0 ? "unlimited" : maxClaimsPerUser);
  console.log();

  // Deploy TokenGatedMinter
  console.log("📝 Deploying TokenGatedMinter...");
  const TokenGatedMinter = await ethers.getContractFactory("TokenGatedMinter");
  const minter = await TokenGatedMinter.deploy(
    uvAddress,
    requestId,
    maxClaimsPerUser
  );
  await minter.waitForDeployment();
  const minterAddress = await minter.getAddress();

  console.log("✅ TokenGatedMinter deployed to:", minterAddress);
  console.log("   Owner:", await minter.owner());
  console.log("   UniversalVerifier:", await minter.universalVerifier());
  console.log("   Gating Request ID:", await minter.gatingRequestId());
  console.log("   Max Claims Per User:", await minter.maxClaimsPerUser());

  // Update deployments.json
  const deploymentsFile = path.join(__dirname, "..", "deployments", `${network.name}.json`);
  let deployments: any = {
    network: {
      name: network.name,
      chainId: Number(network.chainId),
    },
    timestamp: new Date().toISOString(),
    deployer: deployer.address,
    contracts: {},
  };

  if (fs.existsSync(deploymentsFile)) {
    deployments = JSON.parse(fs.readFileSync(deploymentsFile, "utf-8"));
    deployments.timestamp = new Date().toISOString();
  }

  deployments.contracts.TokenGatedMinter = {
    address: minterAddress,
    owner: await minter.owner(),
    universalVerifier: uvAddress,
    gatingRequestId: requestId,
    maxClaimsPerUser: maxClaimsPerUser,
  };

  fs.writeFileSync(deploymentsFile, JSON.stringify(deployments, null, 2));
  console.log("\n💾 Deployment info updated in:", deploymentsFile);

  console.log("\n✨ Deployment complete!");
  console.log("\nNext steps:");
  console.log("1. Set up verification request:");
  console.log(`   pnpm hardhat run script/02_set_request.ts --network ${network.name}`);
  console.log("\n📋 Copy these addresses to frontend/.env:");
  console.log(`VITE_UV_ADDRESS=${uvAddress}`);
  console.log(`VITE_CLIENT_ADDRESS=${minterAddress}`);
  console.log(`VITE_REQUEST_ID=${requestId}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
