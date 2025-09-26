const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("FundRegistry", function () {
  let fundRegistry;
  let owner, ministry, recipient;

  beforeEach(async function () {
    [owner, ministry, recipient] = await ethers.getSigners();
    
    const FundRegistry = await ethers.getContractFactory("FundRegistry");
    fundRegistry = await FundRegistry.deploy();
    await fundRegistry.deployed();

    // Grant ministry role
    await fundRegistry.grantRole(await fundRegistry.MINISTRY_ROLE(), ministry.address);
  });

  describe("Fund Creation", function () {
    it("Should create a fund successfully", async function () {
      const name = "Test Fund";
      const purpose = "Testing purposes";
      const amount = ethers.utils.parseEther("1000");
      const deadline = Math.floor(Date.now() / 1000) + 86400; // 1 day from now
      const ipfsHash = "QmTest123";

      await expect(
        fundRegistry.connect(ministry).createFund(name, purpose, amount, deadline, ipfsHash)
      ).to.emit(fundRegistry, "FundCreated");

      const fund = await fundRegistry.getFund(1);
      expect(fund.name).to.equal(name);
      expect(fund.purpose).to.equal(purpose);
      expect(fund.totalAmount).to.equal(amount);
      expect(fund.ministry).to.equal(ministry.address);
    });

    it("Should fail if not called by ministry", async function () {
      const name = "Test Fund";
      const purpose = "Testing purposes";
      const amount = ethers.utils.parseEther("1000");
      const deadline = Math.floor(Date.now() / 1000) + 86400;
      const ipfsHash = "QmTest123";

      await expect(
        fundRegistry.connect(recipient).createFund(name, purpose, amount, deadline, ipfsHash)
      ).to.be.revertedWith("Not authorized ministry");
    });
  });

  describe("Fund Allocation", function () {
    beforeEach(async function () {
      const name = "Test Fund";
      const purpose = "Testing purposes";
      const amount = ethers.utils.parseEther("1000");
      const deadline = Math.floor(Date.now() / 1000) + 86400;
      const ipfsHash = "QmTest123";

      await fundRegistry.connect(ministry).createFund(name, purpose, amount, deadline, ipfsHash);
    });

    it("Should allocate funds successfully", async function () {
      const allocAmount = ethers.utils.parseEther("100");
      const purpose = "Allocation test";

      await expect(
        fundRegistry.connect(ministry).allocateFund(1, recipient.address, allocAmount, purpose)
      ).to.emit(fundRegistry, "FundAllocated");

      const fund = await fundRegistry.getFund(1);
      expect(fund.allocatedAmount).to.equal(allocAmount);
    });

    it("Should fail if allocation exceeds total amount", async function () {
      const allocAmount = ethers.utils.parseEther("2000"); // More than total
      const purpose = "Allocation test";

      await expect(
        fundRegistry.connect(ministry).allocateFund(1, recipient.address, allocAmount, purpose)
      ).to.be.revertedWith("Insufficient fund balance");
    });
  });

  describe("Fund Utilization", function () {
    beforeEach(async function () {
      const name = "Test Fund";
      const purpose = "Testing purposes";
      const amount = ethers.utils.parseEther("1000");
      const deadline = Math.floor(Date.now() / 1000) + 86400;
      const ipfsHash = "QmTest123";

      await fundRegistry.connect(ministry).createFund(name, purpose, amount, deadline, ipfsHash);
      
      const allocAmount = ethers.utils.parseEther("100");
      await fundRegistry.connect(ministry).allocateFund(1, recipient.address, allocAmount, "Allocation");
    });

    it("Should record utilization successfully", async function () {
      const utilAmount = ethers.utils.parseEther("50");
      const purpose = "Utilization test";

      await expect(
        fundRegistry.connect(recipient).recordUtilization(1, utilAmount, purpose)
      ).to.emit(fundRegistry, "FundUtilized");

      const fund = await fundRegistry.getFund(1);
      expect(fund.utilizedAmount).to.equal(utilAmount);
    });

    it("Should fail if utilization exceeds allocated amount", async function () {
      const utilAmount = ethers.utils.parseEther("200"); // More than allocated
      const purpose = "Utilization test";

      await expect(
        fundRegistry.connect(recipient).recordUtilization(1, utilAmount, purpose)
      ).to.be.revertedWith("Exceeds allocated amount");
    });
  });
});