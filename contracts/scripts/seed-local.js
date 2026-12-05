// Local demo data: makes Hardhat account #1 an issuer and issues two sample
// credentials (one valid, one revoked). Run after deploying to localhost:
//   npx hardhat run scripts/seed-local.js --network localhost
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const { ethers } = hre;
  const { chainId } = await ethers.provider.getNetwork();
  const deployments = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "..", "frontend", "src", "contracts", "deployments.json"),
      "utf8"
    )
  );
  const address = deployments[chainId.toString()]?.address;
  if (!address) throw new Error(`No deployment for chain ${chainId}. Run deploy.js first.`);

  const [admin, issuer, student] = await ethers.getSigners();
  const registry = await ethers.getContractAt("CredentialRegistry", address);

  if (!(await registry.isIssuer(issuer.address))) {
    await (await registry.addIssuer(issuer.address, "Dept. of Computer Engineering")).wait();
  }

  const samples = path.join(__dirname, "..", "..", "docs", "sample-credentials");
  fs.mkdirSync(samples, { recursive: true });
  const docs = [
    ["valid-diploma.txt", "CertiChain demo\nBachelor of Engineering\nStudent: Demo Student\nIssued: 2026"],
    ["revoked-certificate.txt", "CertiChain demo\nWorkshop certificate\nStudent: Demo Student\nIssued in error"],
  ];
  for (const [file, text] of docs) {
    fs.writeFileSync(path.join(samples, file), text);
    const docHash = ethers.keccak256(ethers.toUtf8Bytes(text));
    const status = (await registry.verify(docHash)).status;
    if (status === 0n) {
      await (await registry.connect(issuer).issue(docHash, student.address, "")).wait();
      console.log(`Issued ${file} -> ${docHash}`);
    }
  }
  const revokedHash = ethers.keccak256(ethers.toUtf8Bytes(docs[1][1]));
  if ((await registry.verify(revokedHash)).status === 1n) {
    await (await registry.connect(issuer).revoke(revokedHash, "Issued in error (demo)")).wait();
    console.log(`Revoked revoked-certificate.txt`);
  }
  console.log(`\nIssuer account (import into MetaMask from 'npx hardhat node' output): ${issuer.address}`);
  console.log(`Sample files written to docs/sample-credentials/`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
