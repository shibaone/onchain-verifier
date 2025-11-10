import { expect } from "chai";
import { ethers } from "hardhat";
import { MockUniversalVerifier, TokenGatedMinter } from "../typechain-types";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("TokenGating", function () {
  let mockUV: MockUniversalVerifier;
  let minter: TokenGatedMinter;
  let owner: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;
  let user3: SignerWithAddress;

  const REQUEST_ID = 1;
  const MAX_CLAIMS = 3;

  // Dummy validator address for testing (non-zero required by contract)
  const DUMMY_VALIDATOR = "0x0000000000000000000000000000000000000001";

  // Query encoding helpers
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

  async function deployFixture() {
    const [owner, user1, user2, user3] = await ethers.getSigners();

    const MockUV = await ethers.getContractFactory("MockUniversalVerifier");
    const mockUV = await MockUV.deploy();

    const TokenGatedMinter = await ethers.getContractFactory("TokenGatedMinter");
    const minter = await TokenGatedMinter.deploy(
      await mockUV.getAddress(),
      REQUEST_ID,
      MAX_CLAIMS
    );

    // Set up request
    const ageQuery = encodeAgeGte(18);
    const countryQuery = encodeCountryIn([356, 840]); // IN, US
    const query = combineQueries([ageQuery, countryQuery]);
    await minter.setZKPRequest(REQUEST_ID, DUMMY_VALIDATOR, query);

    return { mockUV, minter, owner, user1, user2, user3 };
  }

  beforeEach(async function () {
    const fixture = await loadFixture(deployFixture);
    mockUV = fixture.mockUV;
    minter = fixture.minter;
    owner = fixture.owner;
    user1 = fixture.user1;
    user2 = fixture.user2;
    user3 = fixture.user3;
  });

  describe("Claim Gating", function () {
    it("should revert claim before verification", async function () {
      await expect(
        minter.connect(user1).claim()
      ).to.be.revertedWithCustomError(minter, "NotVerified");
    });

    it("should allow claim after valid proof submission", async function () {
      // Submit valid proof
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      // Claim should succeed
      await expect(minter.connect(user1).claim())
        .to.emit(minter, "Claimed")
        .withArgs(user1.address, 1, REQUEST_ID);

      expect(await minter.claimed(user1.address)).to.equal(1);
      expect(await minter.totalClaimed()).to.equal(1);
    });

    it("should revert claim after invalid proof submission", async function () {
      // Submit invalid proof
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x00");

      // Claim should fail
      await expect(
        minter.connect(user1).claim()
      ).to.be.revertedWithCustomError(minter, "NotVerified");
    });

    it("should allow multiple claims up to limit", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      // Claim 3 times (max limit)
      for (let i = 0; i < MAX_CLAIMS; i++) {
        await expect(minter.connect(user1).claim())
          .to.emit(minter, "Claimed")
          .withArgs(user1.address, 1, REQUEST_ID);
      }

      expect(await minter.claimed(user1.address)).to.equal(MAX_CLAIMS);
    });

    it("should revert when exceeding claim limit", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      // Claim max times
      for (let i = 0; i < MAX_CLAIMS; i++) {
        await minter.connect(user1).claim();
      }

      // Next claim should fail
      await expect(
        minter.connect(user1).claim()
      ).to.be.revertedWithCustomError(minter, "ClaimLimitReached");
    });

    it("should handle multiple users independently", async function () {
      // User1 verified
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");
      await minter.connect(user1).claim();

      // User2 not verified
      await expect(
        minter.connect(user2).claim()
      ).to.be.revertedWithCustomError(minter, "NotVerified");

      expect(await minter.claimed(user1.address)).to.equal(1);
      expect(await minter.claimed(user2.address)).to.equal(0);
    });
  });

  describe("Revocation Scenario", function () {
    it("should fail claim after verification is revoked", async function () {
      // User gets verified
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");
      expect(await minter.isVerified(REQUEST_ID, user1.address)).to.be.true;

      // Claim once
      await minter.connect(user1).claim();
      expect(await minter.claimed(user1.address)).to.equal(1);

      // Admin revokes verification (simulates credential revocation)
      await mockUV.revokeVerification(REQUEST_ID, user1.address);

      // Verification status should be false
      expect(await minter.isVerified(REQUEST_ID, user1.address)).to.be.false;

      // Further claims should fail
      await expect(
        minter.connect(user1).claim()
      ).to.be.revertedWithCustomError(minter, "NotVerified");
    });

    it("should handle revocation with 0xFF proof byte", async function () {
      // User gets verified
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");
      await minter.connect(user1).claim();

      // User submits revocation proof (0xFF = explicit revocation in mock)
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0xFF");

      // Should now be unverified
      expect(await minter.isVerified(REQUEST_ID, user1.address)).to.be.false;

      await expect(
        minter.connect(user1).claim()
      ).to.be.revertedWithCustomError(minter, "NotVerified");
    });
  });

  describe("Claim Limits", function () {
    it("should allow unlimited claims when max is 0", async function () {
      // Deploy with unlimited claims
      const TokenGatedMinter = await ethers.getContractFactory("TokenGatedMinter");
      const unlimitedMinter = await TokenGatedMinter.deploy(
        await mockUV.getAddress(),
        REQUEST_ID,
        0 // unlimited
      );

      const query = combineQueries([encodeAgeGte(18)]);
      await unlimitedMinter.setZKPRequest(REQUEST_ID, DUMMY_VALIDATOR, query);

      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      // Claim many times
      for (let i = 0; i < 10; i++) {
        await unlimitedMinter.connect(user1).claim();
      }

      expect(await unlimitedMinter.claimed(user1.address)).to.equal(10);
    });

    it("should allow owner to update claim limit", async function () {
      await expect(minter.setMaxClaimsPerUser(10))
        .to.emit(minter, "ClaimLimitUpdated")
        .withArgs(10);

      expect(await minter.maxClaimsPerUser()).to.equal(10);
    });

    it("should revert if non-owner tries to update limit", async function () {
      await expect(
        minter.connect(user1).setMaxClaimsPerUser(10)
      ).to.be.revertedWithCustomError(minter, "NotOwner");
    });
  });

  describe("Batch Claims", function () {
    it("should allow claiming multiple times in one transaction", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      await expect(minter.connect(user1).claimMultiple(MAX_CLAIMS))
        .to.emit(minter, "Claimed")
        .withArgs(user1.address, MAX_CLAIMS, REQUEST_ID);

      expect(await minter.claimed(user1.address)).to.equal(MAX_CLAIMS);
    });

    it("should revert batch claim exceeding limit", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      await expect(
        minter.connect(user1).claimMultiple(MAX_CLAIMS + 1)
      ).to.be.revertedWithCustomError(minter, "ClaimLimitReached");
    });

    it("should revert on zero amount", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      await expect(
        minter.connect(user1).claimMultiple(0)
      ).to.be.revertedWithCustomError(minter, "InvalidAmount");
    });
  });

  describe("View Functions", function () {
    it("canClaim should return true for verified user", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");
      expect(await minter.canClaim(user1.address)).to.be.true;
    });

    it("canClaim should return false for unverified user", async function () {
      expect(await minter.canClaim(user1.address)).to.be.false;
    });

    it("canClaim should return false when limit reached", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      for (let i = 0; i < MAX_CLAIMS; i++) {
        await minter.connect(user1).claim();
      }

      expect(await minter.canClaim(user1.address)).to.be.false;
    });

    it("remainingClaims should return correct count", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      expect(await minter.remainingClaims(user1.address)).to.equal(MAX_CLAIMS);

      await minter.connect(user1).claim();
      expect(await minter.remainingClaims(user1.address)).to.equal(MAX_CLAIMS - 1);

      await minter.connect(user1).claim();
      expect(await minter.remainingClaims(user1.address)).to.equal(MAX_CLAIMS - 2);
    });

    it("remainingClaims should return max uint256 for unlimited", async function () {
      const TokenGatedMinter = await ethers.getContractFactory("TokenGatedMinter");
      const unlimitedMinter = await TokenGatedMinter.deploy(
        await mockUV.getAddress(),
        REQUEST_ID,
        0
      );

      expect(await unlimitedMinter.remainingClaims(user1.address)).to.equal(
        ethers.MaxUint256
      );
    });
  });

  describe("Gas Reporting", function () {
    it("should measure gas for claim", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      const tx = await minter.connect(user1).claim();
      const receipt = await tx.wait();

      console.log("      Gas used for claim:", receipt?.gasUsed.toString());
    });

    it("should measure gas for batch claim", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");

      const tx = await minter.connect(user1).claimMultiple(MAX_CLAIMS);
      const receipt = await tx.wait();

      console.log("      Gas used for batch claim:", receipt?.gasUsed.toString());
    });

    it("should measure gas for setZKPRequest", async function () {
      const query = combineQueries([encodeAgeGte(21)]);

      const tx = await minter.setZKPRequest(2, DUMMY_VALIDATOR, query);
      const receipt = await tx.wait();

      console.log("      Gas used for setZKPRequest:", receipt?.gasUsed.toString());
    });
  });

  describe("Edge Cases", function () {
    it("should handle empty proof bytes", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x");

      expect(await minter.isVerified(REQUEST_ID, user1.address)).to.be.false;
    });

    it("should handle re-verification after failed proof", async function () {
      // Submit invalid proof
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x00");
      expect(await minter.isVerified(REQUEST_ID, user1.address)).to.be.false;

      // Submit valid proof
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");
      expect(await minter.isVerified(REQUEST_ID, user1.address)).to.be.true;

      // Should now be able to claim
      await expect(minter.connect(user1).claim()).to.not.be.reverted;
    });

    it("should track total claims correctly", async function () {
      await mockUV.connect(user1).submitZKPResponse(REQUEST_ID, "0x01");
      await mockUV.connect(user2).submitZKPResponse(REQUEST_ID, "0x01");

      await minter.connect(user1).claim();
      await minter.connect(user2).claimMultiple(2);

      expect(await minter.totalClaimed()).to.equal(3);
    });
  });
});
