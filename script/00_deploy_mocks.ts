import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/**
 * Deploy MockUniversalVerifier for local testing
 *
 * This script:
 * 1. Deploys MockUniversalVerifier contract
 * 2. Saves deployment addresses to deployments.json
 * 3. Displays deployment information
 *
 * Usage:
 *   pnpm hardhat run script/00_deploy_mocks.ts --network localhost
 */
async function main() {
  console.log("\n🚀 Deploying Mock UniversalVerifier...\n");

  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH\n");

  // Deploy MockUniversalVerifier
  console.log("📝 Deploying MockUniversalVerifier...");
  const MockUV = await ethers.getContractFactory("MockUniversalVerifier");
  const mockUV = await MockUV.deploy();
  await mockUV.waitForDeployment();
  const mockUVAddress = await mockUV.getAddress();

  console.log("✅ MockUniversalVerifier deployed to:", mockUVAddress);
  console.log("   Admin:", await mockUV.admin());

  // Save deployment info
  const network = await ethers.provider.getNetwork();
  const deployments = {
    network: {
      name: network.name,
      chainId: Number(network.chainId),
    },
    timestamp: new Date().toISOString(),
    deployer: deployer.address,
    contracts: {
      MockUniversalVerifier: {
        address: mockUVAddress,
        admin: await mockUV.admin(),
      },
    },
  };

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir);
  }

  const deploymentsFile = path.join(deploymentsDir, `${network.name}.json`);
  fs.writeFileSync(deploymentsFile, JSON.stringify(deployments, null, 2));

  console.log("\n💾 Deployment info saved to:", deploymentsFile);

  console.log("\n✨ Deployment complete!");
  console.log("\nNext steps:");
  console.log("1. Deploy client contract:");
  console.log(`   pnpm hardhat run script/01_deploy_client.ts --network ${network.name}`);
  console.log("\n2. Set up verification request:");
  console.log(`   pnpm hardhat run script/02_set_request.ts --network ${network.name}`);
  console.log("\n📋 Copy these addresses to your .env:");
  console.log(`UV_ADDRESS=${mockUVAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
