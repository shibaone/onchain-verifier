import { expect } from "chai";
import { ethers } from "hardhat";
import { MockUniversalVerifier, TokenGatedMinter } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("VerifierClient", function () {
  let mockUV: MockUniversalVerifier;
  let client: TokenGatedMinter;
  let owner: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;

  const REQUEST_ID = 1;
  const MAX_CLAIMS = 5;

  // Dummy validator address for testing (non-zero required by contract)
  const DUMMY_VALIDATOR = "0x0000000000000000000000000000000000000001";

  // Query encoding helpers (matching QueryCodec pattern)
  const CLAIM_PATH_AGE = 1;
  const CLAIM_PATH_COUNTRY = 2;
  const OP_GTE = 6;
  const OP_IN = 4;

  function encodeAgeGte(minAge: number): string {
    return ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint256", "uint256", "uint256"],
      [CLAIM_PATH_AGE, OP_GTE, minAge]
    );
  }

  function encodeCountryIn(countryCodes: number[]): string {
    return ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint256", "uint256", "uint256[]"],
      [CLAIM_PATH_COUNTRY, OP_IN, countryCodes]
    );
  }

  function combineQueries(queries: string[]): string {
    return ethers.AbiCoder.defaultAbiCoder().encode(["bytes[]"], [queries]);
  }

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    // Deploy MockUniversalVerifier
    const MockUV = await ethers.getContractFactory("MockUniversalVerifier");
    mockUV = await MockUV.deploy();
    await mockUV.waitForDeployment();

    // Deploy TokenGatedMinter
    const TokenGatedMinter = await ethers.getContractFactory("TokenGatedMinter");
    client = await TokenGatedMinter.deploy(
      await mockUV.getAddress(),
      REQUEST_ID,
      MAX_CLAIMS
    );
    await client.waitForDeployment();
  });

  describe("Deployment", function () {
    it("should set correct owner", async function () {
      expect(await client.owner()).to.equal(owner.address);
    });

    it("should set correct UV address", async function () {
      expect(await client.universalVerifier()).to.equal(await mockUV.getAddress());
    });

    it("should set correct gating request ID", async function () {
      expect(await client.gatingRequestId()).to.equal(REQUEST_ID);
    });

    it("should set correct max claims", async function () {
      expect(await client.maxClaimsPerUser()).to.equal(MAX_CLAIMS);
    });
  });

  describe("Request Management", function () {
    it("should allow owner to set ZKP request", async function () {
      const ageQuery = encodeAgeGte(18);
      const countryQuery = encodeCountryIn([356, 840]); // IN, US
      const query = combineQueries([ageQuery, countryQuery]);

      await expect(
        client.setZKPRequest(REQUEST_ID, DUMMY_VALIDATOR, query)
      )
        .to.emit(client, "ZKPRequestSet")
        .withArgs(REQUEST_ID, DUMMY_VALIDATOR, query);

      // Verify request was stored
      const [validator, storedQuery, exists] = await client.getRequest(REQUEST_ID);
      expect(validator).to.equal(DUMMY_VALIDATOR);
      expect(storedQuery).to.equal(query);
      expect(exists).to.be.true;
    });

    it("should revert if non-owner tries to set request", async function () {
      const query = encodeAgeGte(18);

      await expect(
        client.connect(user1).setZKPRequest(REQUEST_ID, DUMMY_VALIDATOR, query)
      ).to.be.revertedWithCustomError(client, "NotOwner");
    });

    it("should revert on invalid validator address", async function () {
      const query = encodeAgeGte(18);

      await expect(
        client.setZKPRequest(REQUEST_ID, ethers.ZeroAddress, query)
      ).to.be.revertedWithCustomError(client, "InvalidRequest");
    });

    it("should allow updating existing request", async function () {
      const query1 = encodeAgeGte(18);
      await client.setZKPRequest(REQUEST_ID, DUMMY_VALIDATOR, query1);

      const query2 = encodeAgeGte(21);
      await expect(
        client.updateZKPRequest(REQUEST_ID, DUMMY_VALIDATOR, query2)
      ).to.emit(client, "ZKPRequestSet");

      const [, storedQuery] = await client.getRequest(REQUEST_ID);
      expect(storedQuery).to.equal(query2);
    });
  });

  describe("Verification Flow", function () {
    beforeEach(async function () {
      // Set up request
      const ageQuery = encodeAgeGte(18);
      const countryQuery = encodeCountryIn([356, 840]);
      const query = combineQueries([ageQuery, countryQuery]);

      await client.setZKPRequest(REQUEST_ID, DUMMY_VALIDATOR, query);
    });

    it("should return false for unverified user", async function () {
      expect(await client.isVerified(REQUEST_ID, user1.address)).to.be.false;
    });

    it("should return true after user submits valid proof", async function () {
      // User submits valid proof (0x01 = pass in mock)
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      expect(await client.isVerified(REQUEST_ID, user1.address)).to.be.true;
    });

    it("should return false after user submits invalid proof", async function () {
      // User submits invalid proof (0x00 = fail in mock)
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x00");

      expect(await client.isVerified(REQUEST_ID, user1.address)).to.be.false;
    });

    it("should handle multiple users independently", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");
      await mockUV.connect(user2).submitZKPResponse(REQUEST_ID, "0x00");

      expect(await client.isVerified(REQUEST_ID, user1.address)).to.be.true;
      expect(await client.isVerified(REQUEST_ID, user2.address)).to.be.false;
    });

    it("should revert when checking non-existent request", async function () {
      await expect(
        client.isVerified(999, user1.address)
      ).to.be.revertedWithCustomError(client, "InvalidRequest");
    });
  });

  describe("Ownership Transfer", function () {
    it("should allow owner to transfer ownership", async function () {
      await expect(client.transferOwnership(user1.address))
        .to.emit(client, "OwnershipTransferred")
        .withArgs(owner.address, user1.address);

      expect(await client.owner()).to.equal(user1.address);
    });

    it("should revert if non-owner tries to transfer", async function () {
      await expect(
        client.connect(user1).transferOwnership(user2.address)
      ).to.be.revertedWithCustomError(client, "NotOwner");
    });

    it("should revert on zero address transfer", async function () {
      await expect(
        client.transferOwnership(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(client, "InvalidRequest");
    });
  });

  describe("Gas Optimization", function () {
    it("should use immutable UV address for gas savings", async function () {
      // This test just verifies the contract compiles with immutable
      // Actual gas savings would be measured in gas reporter
      const uvAddress = await client.universalVerifier();
      expect(uvAddress).to.not.equal(ethers.ZeroAddress);
    });

    it("should emit events for off-chain indexing", async function () {
      const query = encodeAgeGte(18);

      await expect(client.setZKPRequest(REQUEST_ID, DUMMY_VALIDATOR, query))
        .to.emit(client, "ZKPRequestSet")
        .withArgs(REQUEST_ID, DUMMY_VALIDATOR, query);
    });
  });
});
