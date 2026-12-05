const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const Status = { NotFound: 0n, Valid: 1n, Revoked: 2n };
const h = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));

describe("CredentialRegistry", function () {
  async function deployFixture() {
    const [admin, issuer, issuer2, student, student2, outsider] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("CredentialRegistry");
    const registry = await Registry.deploy(admin.address);
    await registry.addIssuer(issuer.address, "Dept. of Computer Engineering");
    return { registry, admin, issuer, issuer2, student, student2, outsider };
  }

  describe("Deployment", function () {
    it("grants admin role to the constructor argument", async function () {
      const { registry, admin } = await loadFixture(deployFixture);
      expect(await registry.hasRole(await registry.DEFAULT_ADMIN_ROLE(), admin.address)).to.equal(true);
    });

    it("rejects a zero admin", async function () {
      const Registry = await ethers.getContractFactory("CredentialRegistry");
      await expect(Registry.deploy(ethers.ZeroAddress)).to.be.revertedWithCustomError(
        Registry,
        "ZeroAddress"
      );
    });
  });

  describe("Issuer management", function () {
    it("admin can add an issuer and the event is emitted", async function () {
      const { registry, issuer2 } = await loadFixture(deployFixture);
      await expect(registry.addIssuer(issuer2.address, "Registrar Office"))
        .to.emit(registry, "IssuerAdded")
        .withArgs(issuer2.address, "Registrar Office");
      expect(await registry.isIssuer(issuer2.address)).to.equal(true);
      expect(await registry.issuerName(issuer2.address)).to.equal("Registrar Office");
    });

    it("non-admin cannot add or remove issuers", async function () {
      const { registry, outsider, issuer } = await loadFixture(deployFixture);
      await expect(
        registry.connect(outsider).addIssuer(outsider.address, "Fake University")
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
      await expect(
        registry.connect(outsider).removeIssuer(issuer.address)
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    });

    it("rejects zero address and empty name", async function () {
      const { registry, issuer2 } = await loadFixture(deployFixture);
      await expect(registry.addIssuer(ethers.ZeroAddress, "X")).to.be.revertedWithCustomError(
        registry,
        "ZeroAddress"
      );
      await expect(registry.addIssuer(issuer2.address, "")).to.be.revertedWithCustomError(
        registry,
        "EmptyName"
      );
    });

    it("admin can remove an issuer, who then cannot issue", async function () {
      const { registry, issuer, student } = await loadFixture(deployFixture);
      await expect(registry.removeIssuer(issuer.address))
        .to.emit(registry, "IssuerRemoved")
        .withArgs(issuer.address);
      expect(await registry.isIssuer(issuer.address)).to.equal(false);
      await expect(
        registry.connect(issuer).issue(h("doc"), student.address, "")
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    });
  });

  describe("Issuing", function () {
    it("issuer can issue and verify returns Valid with full details", async function () {
      const { registry, issuer, student } = await loadFixture(deployFixture);
      const docHash = h("diploma-2026-001");
      await expect(registry.connect(issuer).issue(docHash, student.address, "ipfs://meta1"))
        .to.emit(registry, "CredentialIssued")
        .withArgs(docHash, issuer.address, student.address, "ipfs://meta1");

      const r = await registry.verify(docHash);
      expect(r.status).to.equal(Status.Valid);
      expect(r.issuer).to.equal(issuer.address);
      expect(r.issuerDisplayName).to.equal("Dept. of Computer Engineering");
      expect(r.issuerActive).to.equal(true);
      expect(r.recipient).to.equal(student.address);
      expect(r.issuedAt).to.equal(BigInt(await time.latest()));
      expect(r.revokedAt).to.equal(0n);
      expect(r.metadataURI).to.equal("ipfs://meta1");
      expect(await registry.totalIssued()).to.equal(1n);
    });

    it("getCredential returns the raw stored struct", async function () {
      const { registry, issuer, student } = await loadFixture(deployFixture);
      const docHash = h("raw");
      await registry.connect(issuer).issue(docHash, student.address, "ipfs://raw");
      const c = await registry.getCredential(docHash);
      expect(c.issuer).to.equal(issuer.address);
      expect(c.recipient).to.equal(student.address);
      expect(c.metadataURI).to.equal("ipfs://raw");
      expect((await registry.getCredential(h("none"))).issuedAt).to.equal(0n);
    });

    it("unknown hash returns NotFound", async function () {
      const { registry } = await loadFixture(deployFixture);
      const r = await registry.verify(h("never-issued"));
      expect(r.status).to.equal(Status.NotFound);
      expect(r.issuer).to.equal(ethers.ZeroAddress);
    });

    it("non-issuer cannot issue", async function () {
      const { registry, outsider, student } = await loadFixture(deployFixture);
      await expect(
        registry.connect(outsider).issue(h("forged"), student.address, "")
      ).to.be.revertedWithCustomError(registry, "AccessControlUnauthorizedAccount");
    });

    it("rejects duplicates, zero hash and zero recipient", async function () {
      const { registry, issuer, student } = await loadFixture(deployFixture);
      const docHash = h("dup");
      await registry.connect(issuer).issue(docHash, student.address, "");
      await expect(registry.connect(issuer).issue(docHash, student.address, ""))
        .to.be.revertedWithCustomError(registry, "AlreadyIssued")
        .withArgs(docHash);
      await expect(
        registry.connect(issuer).issue(ethers.ZeroHash, student.address, "")
      ).to.be.revertedWithCustomError(registry, "ZeroHash");
      await expect(
        registry.connect(issuer).issue(h("x"), ethers.ZeroAddress, "")
      ).to.be.revertedWithCustomError(registry, "ZeroAddress");
    });

    it("a second issuer cannot overwrite another issuer's credential", async function () {
      const { registry, issuer, issuer2, student, student2 } = await loadFixture(deployFixture);
      await registry.addIssuer(issuer2.address, "Other Dept");
      const docHash = h("owned");
      await registry.connect(issuer).issue(docHash, student.address, "");
      await expect(
        registry.connect(issuer2).issue(docHash, student2.address, "")
      ).to.be.revertedWithCustomError(registry, "AlreadyIssued");
      expect((await registry.verify(docHash)).recipient).to.equal(student.address);
    });

    it("credentials stay valid after their issuer is removed, flagged inactive", async function () {
      const { registry, issuer, student } = await loadFixture(deployFixture);
      const docHash = h("legacy");
      await registry.connect(issuer).issue(docHash, student.address, "");
      await registry.removeIssuer(issuer.address);
      const r = await registry.verify(docHash);
      expect(r.status).to.equal(Status.Valid);
      expect(r.issuerActive).to.equal(false);
      expect(r.issuerDisplayName).to.equal("Dept. of Computer Engineering");
    });
  });

  describe("Batch issuing", function () {
    it("issues many credentials in one transaction", async function () {
      const { registry, issuer, student, student2 } = await loadFixture(deployFixture);
      const hashes = [h("b1"), h("b2")];
      await expect(
        registry.connect(issuer).issueBatch(hashes, [student.address, student2.address], ["", ""])
      )
        .to.emit(registry, "CredentialIssued")
        .withArgs(hashes[1], issuer.address, student2.address, "");
      expect(await registry.totalIssued()).to.equal(2n);
      expect((await registry.verify(hashes[0])).status).to.equal(Status.Valid);
    });

    it("rejects mismatched lengths, empty and oversized batches", async function () {
      const { registry, issuer, student } = await loadFixture(deployFixture);
      await expect(
        registry.connect(issuer).issueBatch([h("a")], [], [""])
      ).to.be.revertedWithCustomError(registry, "BatchLengthMismatch");
      await expect(
        registry.connect(issuer).issueBatch([], [], [])
      ).to.be.revertedWithCustomError(registry, "BatchTooLarge");
      const n = 51;
      const hs = Array.from({ length: n }, (_, i) => h("big" + i));
      await expect(
        registry.connect(issuer).issueBatch(hs, Array(n).fill(student.address), Array(n).fill(""))
      )
        .to.be.revertedWithCustomError(registry, "BatchTooLarge")
        .withArgs(n);
    });

    it("whole batch reverts if one entry is a duplicate (atomic)", async function () {
      const { registry, issuer, student } = await loadFixture(deployFixture);
      await registry.connect(issuer).issue(h("existing"), student.address, "");
      await expect(
        registry
          .connect(issuer)
          .issueBatch([h("new"), h("existing")], [student.address, student.address], ["", ""])
      ).to.be.revertedWithCustomError(registry, "AlreadyIssued");
      expect((await registry.verify(h("new"))).status).to.equal(Status.NotFound);
    });
  });

  describe("Revoking", function () {
    async function issuedFixture() {
      const f = await deployFixture();
      const docHash = h("to-revoke");
      await f.registry.connect(f.issuer).issue(docHash, f.student.address, "");
      return { ...f, docHash };
    }

    it("original issuer can revoke; status becomes Revoked", async function () {
      const { registry, issuer, docHash } = await loadFixture(issuedFixture);
      await expect(registry.connect(issuer).revoke(docHash, "Issued in error"))
        .to.emit(registry, "CredentialRevoked")
        .withArgs(docHash, issuer.address, "Issued in error");
      const r = await registry.verify(docHash);
      expect(r.status).to.equal(Status.Revoked);
      expect(r.revokedAt).to.equal(BigInt(await time.latest()));
      expect(await registry.totalRevoked()).to.equal(1n);
    });

    it("admin can revoke any credential", async function () {
      const { registry, admin, docHash } = await loadFixture(issuedFixture);
      await expect(registry.connect(admin).revoke(docHash, "Fraud"))
        .to.emit(registry, "CredentialRevoked")
        .withArgs(docHash, admin.address, "Fraud");
    });

    it("other issuers, the student and outsiders cannot revoke", async function () {
      const { registry, issuer2, student, outsider, docHash } = await loadFixture(issuedFixture);
      await registry.addIssuer(issuer2.address, "Other Dept");
      for (const s of [issuer2, student, outsider]) {
        await expect(registry.connect(s).revoke(docHash, "nope"))
          .to.be.revertedWithCustomError(registry, "NotAuthorizedToRevoke")
          .withArgs(docHash, s.address);
      }
    });

    it("cannot revoke twice or revoke an unknown hash", async function () {
      const { registry, issuer, docHash } = await loadFixture(issuedFixture);
      await registry.connect(issuer).revoke(docHash, "first");
      await expect(registry.connect(issuer).revoke(docHash, "again"))
        .to.be.revertedWithCustomError(registry, "AlreadyRevoked")
        .withArgs(docHash);
      await expect(registry.connect(issuer).revoke(h("ghost"), "x"))
        .to.be.revertedWithCustomError(registry, "NotIssued");
    });

    it("a revoked hash cannot be re-issued", async function () {
      const { registry, issuer, student, docHash } = await loadFixture(issuedFixture);
      await registry.connect(issuer).revoke(docHash, "r");
      await expect(
        registry.connect(issuer).issue(docHash, student.address, "")
      ).to.be.revertedWithCustomError(registry, "AlreadyIssued");
    });

    it("a removed issuer can still revoke what it issued", async function () {
      const { registry, issuer, docHash } = await loadFixture(issuedFixture);
      await registry.removeIssuer(issuer.address);
      await expect(registry.connect(issuer).revoke(docHash, "cleanup")).to.emit(
        registry,
        "CredentialRevoked"
      );
    });
  });

  describe("Integration: hashing a real file", function () {
    it("keccak256 of file bytes matches what the frontend computes", async function () {
      const { registry, issuer, student } = await loadFixture(deployFixture);
      const fileBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // "%PDF-1.7"
      const docHash = ethers.keccak256(fileBytes);
      await registry.connect(issuer).issue(docHash, student.address, "");
      // Same bytes -> same hash -> Valid. One byte changed -> NotFound.
      expect((await registry.verify(ethers.keccak256(fileBytes))).status).to.equal(Status.Valid);
      const tampered = Uint8Array.from(fileBytes);
      tampered[7] = 0x38;
      expect((await registry.verify(ethers.keccak256(tampered))).status).to.equal(Status.NotFound);
    });
  });
});
