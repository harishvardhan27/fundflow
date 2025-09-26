const { ethers, upgrades } = require("hardhat");
const fs = require('fs');

async function main() {
  console.log("Deploying FundFlow contracts...");

  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await deployer.getBalance()).toString());

  // Deploy FundRegistry
  console.log("\nDeploying FundRegistry...");
  const FundRegistry = await ethers.getContractFactory("FundRegistry");
  const fundRegistry = await upgrades.deployProxy(FundRegistry, [], {
    initializer: 'initialize',
  });
  await fundRegistry.deployed();
  console.log("FundRegistry deployed to:", fundRegistry.address);

  // Deploy TenderContract
  console.log("\nDeploying TenderContract...");
  const TenderContract = await ethers.getContractFactory("TenderContract");
  const tenderContract = await upgrades.deployProxy(TenderContract, [], {
    initializer: 'initialize',
  });
  await tenderContract.deployed();
  console.log("TenderContract deployed to:", tenderContract.address);

  // Deploy HierarchicalFundFlow
  console.log("\nDeploying HierarchicalFundFlow...");
  const HierarchicalFundFlow = await ethers.getContractFactory("HierarchicalFundFlow");
  const hierarchicalFundFlow = await upgrades.deployProxy(HierarchicalFundFlow, [], {
    initializer: 'initialize',
  });
  await hierarchicalFundFlow.deployed();
  console.log("HierarchicalFundFlow deployed to:", hierarchicalFundFlow.address);

  // Save deployment addresses
  const deploymentInfo = {
    network: hre.network.name,
    deployer: deployer.address,
    contracts: {
      fundRegistry: fundRegistry.address,
      tenderContract: tenderContract.address,
      hierarchicalFundFlow: hierarchicalFundFlow.address,
    },
    deployedAt: new Date().toISOString(),
    blockNumber: await ethers.provider.getBlockNumber(),
  };

  const filename = `deployed-contracts-${hre.network.name}.json`;
  fs.writeFileSync(filename, JSON.stringify(deploymentInfo, null, 2));
  console.log(`\nDeployment info saved to ${filename}`);

  // Setup initial roles and permissions
  console.log("\nSetting up initial roles...");
  
  // Grant roles to deployer for testing
  await fundRegistry.grantRole(await fundRegistry.MINISTRY_ROLE(), deployer.address);
  await tenderContract.grantRole(await tenderContract.DEPARTMENT_ROLE(), deployer.address);
  await hierarchicalFundFlow.grantRole(await hierarchicalFundFlow.CENTRAL_MINISTRY_ROLE(), deployer.address);
  
  console.log("Initial roles granted to deployer");

  console.log("\n=== Deployment Summary ===");
  console.log("Network:", hre.network.name);
  console.log("Deployer:", deployer.address);
  console.log("FundRegistry:", fundRegistry.address);
  console.log("TenderContract:", tenderContract.address);
  console.log("HierarchicalFundFlow:", hierarchicalFundFlow.address);
  console.log("=========================");

  // Verify contracts on Etherscan/Polygonscan if not local network
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("\nWaiting for block confirmations...");
    await fundRegistry.deployTransaction.wait(5);
    await tenderContract.deployTransaction.wait(5);
    await hierarchicalFundFlow.deployTransaction.wait(5);

    console.log("Verifying contracts...");
    try {
      await hre.run("verify:verify", {
        address: fundRegistry.address,
        constructorArguments: [],
      });
      console.log("FundRegistry verified");
    } catch (error) {
      console.log("FundRegistry verification failed:", error.message);
    }

    try {
      await hre.run("verify:verify", {
        address: tenderContract.address,
        constructorArguments: [],
      });
      console.log("TenderContract verified");
    } catch (error) {
      console.log("TenderContract verification failed:", error.message);
    }

    try {
      await hre.run("verify:verify", {
        address: hierarchicalFundFlow.address,
        constructorArguments: [],
      });
      console.log("HierarchicalFundFlow verified");
    } catch (error) {
      console.log("HierarchicalFundFlow verification failed:", error.message);
    }
  }

  console.log("\nDeployment completed successfully!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });