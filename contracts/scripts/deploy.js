// Deploys CredentialRegistry and writes the address + ABI into the frontend.
//
//   npx hardhat run scripts/deploy.js --network sepolia
//   npx hardhat run scripts/deploy.js --network localhost
//
// Optional env:
//   ADMIN_ADDRESS        admin of the registry (defaults to the deployer)
//   INITIAL_ISSUER       address to register as the first issuer
//   INITIAL_ISSUER_NAME  display name for that issuer
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const { ethers, network } = hre;
  const [deployer] = await ethers.getSigners();
  const admin = process.env.ADMIN_ADDRESS || deployer.address;

  console.log(`Network:  ${network.name}`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Admin:    ${admin}`);

  const Registry = await ethers.getContractFactory("CredentialRegistry");
  const registry = await Registry.deploy(admin);
  const deployTx = registry.deploymentTransaction();
  const receipt = await deployTx.wait(network.name === "sepolia" ? 2 : 1);
  const address = await registry.getAddress();
  console.log(`CredentialRegistry deployed at ${address} (block ${receipt.blockNumber})`);

  if (process.env.INITIAL_ISSUER && admin.toLowerCase() === deployer.address.toLowerCase()) {
    const name = process.env.INITIAL_ISSUER_NAME || "Demo Issuer";
    const tx = await registry.addIssuer(process.env.INITIAL_ISSUER, name);
    await tx.wait();
    console.log(`Added issuer ${process.env.INITIAL_ISSUER} (${name})`);
  }

  const { chainId } = await ethers.provider.getNetwork();
  const outDir = path.join(__dirname, "..", "..", "frontend", "src", "contracts");
  fs.mkdirSync(outDir, { recursive: true });

  const deployments = path.join(outDir, "deployments.json");
  const all = fs.existsSync(deployments) ? JSON.parse(fs.readFileSync(deployments, "utf8")) : {};
  all[chainId.toString()] = {
    network: network.name,
    address,
    deployBlock: receipt.blockNumber,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(deployments, JSON.stringify(all, null, 2) + "\n");

  const artifact = await hre.artifacts.readArtifact("CredentialRegistry");
  fs.writeFileSync(
    path.join(outDir, "CredentialRegistry.abi.json"),
    JSON.stringify(artifact.abi, null, 2) + "\n"
  );
  console.log(`Wrote frontend/src/contracts/deployments.json and ABI`);

  if (network.name === "sepolia") {
    console.log(`\nEtherscan: https://sepolia.etherscan.io/address/${address}`);
    console.log(`Verify:    npx hardhat verify --network sepolia ${address} ${admin}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
