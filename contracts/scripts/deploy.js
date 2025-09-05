const hre = require("hardhat");

async function main() {
  console.log("Deploying DocumentStorage contract...");

  // Get the ContractFactory and Signers here.
  const [deployer] = await hre.ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  console.log(
    "Account balance:",
    (await deployer.provider.getBalance(deployer.address)).toString()
  );

  // Deploy DocumentStorage contract
  const DocumentStorage = await hre.ethers.getContractFactory(
    "DocumentStorage"
  );
  const documentStorage = await DocumentStorage.deploy(deployer.address);

  await documentStorage.waitForDeployment();
  const contractAddress = await documentStorage.getAddress();

  console.log("DocumentStorage contract deployed to:", contractAddress);

  // Log deployment info
  console.log("\n=== Deployment Summary ===");
  console.log("Contract: DocumentStorage");
  console.log("Address:", contractAddress);
  console.log("Deployer:", deployer.address);
  console.log("Network:", hre.network.name);
  console.log(
    "Gas used: ",
    documentStorage.deploymentTransaction()?.gasLimit?.toString() || "N/A"
  );

  // Save deployment info
  const deploymentInfo = {
    contractName: "DocumentStorage",
    contractAddress: contractAddress,
    deployerAddress: deployer.address,
    network: hre.network.name,
    deploymentTime: new Date().toISOString(),
    blockNumber: documentStorage.deploymentTransaction()?.blockNumber || 0,
  };

  console.log("\n=== Contract ABI Info ===");
  console.log("Save this contract address in your frontend:");
  console.log(`CONTRACT_ADDRESS = "${contractAddress}"`);

  // Verify contract on Etherscan (if not local network)
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("\n=== Verifying contract on Etherscan ===");
    try {
      await hre.run("verify:verify", {
        address: contractAddress,
        constructorArguments: [],
      });
      console.log("Contract verified successfully");
    } catch (error) {
      console.log("Error verifying contract:", error.message);
    }
  }

  return deploymentInfo;
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main()
  .then((deploymentInfo) => {
    console.log("\n✅ Deployment completed successfully!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
