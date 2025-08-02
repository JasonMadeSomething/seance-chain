import { expect } from "chai";
import { ethers } from "hardhat";
// Import the correct type from the generated typechain-types
import { OuijaContract } from "../typechain-types/contracts/OuijaContract";

describe("OuijaContract", function () {
  let ouijaContract: OuijaContract;
  let owner: any;
  let addr1: any;
  let addr2: any;
  let addr3: any;
  const ouijaFee = ethers.parseEther("0.001");

  beforeEach(async () => {
    [owner, addr1, addr2, addr3] = await ethers.getSigners();
    const OuijaContractFactory = await ethers.getContractFactory("OuijaContract");
    ouijaContract = (await OuijaContractFactory.deploy()) as OuijaContract;
    await ouijaContract.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await ouijaContract.owner()).to.equal(owner.address);
    });

    it("Should have zero ouija sessions initially", async function () {
      expect(await ouijaContract.ouijaCounter()).to.equal(0);
    });

    it("Should set the correct ouija fee", async function () {
      expect(await ouijaContract.ouijaFee()).to.equal(ouijaFee);
    });
  });

  describe("Starting an ouija session", function () {
    it("Should allow a user to start an ouija session", async function () {
      // Using the question directly in the function call
      
      await expect(ouijaContract.connect(addr1).startOuija("Is anybody there?", { value: ouijaFee }))
        .to.emit(ouijaContract, "OuijaStarted")
        .withArgs(0, addr1.address, "Is anybody there?");

      const ouijaDetails = await ouijaContract.getOuijaDetails(0);
      expect(ouijaDetails.question).to.equal("Is anybody there?");
      expect(ouijaDetails.initiator).to.equal(addr1.address);
      expect(ouijaDetails.participantCount).to.equal(1);
      expect(ouijaDetails.fragmentCount).to.equal(0);
      expect(ouijaDetails.finalized).to.equal(false);
    });

    it("Should fail if insufficient fee is provided", async function () {
      // Question is used directly in the function call
      const insufficientFee = ethers.parseEther("0.0005");
      
      await expect(ouijaContract.connect(addr1).startOuija("Is anybody there?", { value: insufficientFee }))
        .to.be.revertedWith("Insufficient fee to start ouija session");
    });
  });

  describe("Joining an ouija session", function () {
    beforeEach(async () => {
      // Start an ouija session first
      await ouijaContract.connect(addr1).startOuija("Is anybody there?", { value: ouijaFee });
    });

    it("Should allow a new participant to join", async function () {
      await expect(ouijaContract.connect(addr2).joinOuija(0, { value: ouijaFee }))
        .to.emit(ouijaContract, "ParticipantJoined")
        .withArgs(0, addr2.address);

      const ouijaDetails = await ouijaContract.getOuijaDetails(0);
      expect(ouijaDetails.participantCount).to.equal(2);
      expect(await ouijaContract.hasJoinedOuija(0, addr2.address)).to.equal(true);
    });

    it("Should fail if participant has already joined", async function () {
      await ouijaContract.connect(addr2).joinOuija(0, { value: ouijaFee });
      
      await expect(
        ouijaContract.connect(addr2).joinOuija(0, { value: ouijaFee })
      ).to.be.revertedWith("Already joined this ouija session");
    });

    it("Should fail if insufficient fee is provided", async function () {
      const insufficientFee = ethers.parseEther("0.0005");
      
      await expect(
        ouijaContract.connect(addr2).joinOuija(0, { value: insufficientFee })
      ).to.be.revertedWith("Insufficient fee to join ouija session");
    });
  });

  describe("Submitting message fragments", function () {
    beforeEach(async () => {
      // Start an ouija session and join with addr2
      await ouijaContract.connect(addr1).startOuija("Is anybody there?", { value: ouijaFee });
      await ouijaContract.connect(addr2).joinOuija(0, { value: ouijaFee });
    });

    it("Should allow participants to submit fragments", async function () {
      const fragment1 = "Hello from the other side";
      const fragment2 = "We hear you";
      
      await expect(ouijaContract.connect(addr1).submitMessageFragment(0, fragment1, { value: ouijaFee }))
        .to.emit(ouijaContract, "FragmentSubmitted")
        .withArgs(0, addr1.address, fragment1);

      await expect(ouijaContract.connect(addr2).submitMessageFragment(0, fragment2, { value: ouijaFee }))
        .to.emit(ouijaContract, "FragmentSubmitted")
        .withArgs(0, addr2.address, fragment2);

      const ouijaDetails = await ouijaContract.getOuijaDetails(0);
      expect(ouijaDetails.fragmentCount).to.equal(2);
      expect(await ouijaContract.hasSubmittedFragment(0, addr1.address)).to.equal(true);
      expect(await ouijaContract.hasSubmittedFragment(0, addr2.address)).to.equal(true);
    });

    it("Should fail if participant has not joined", async function () {
      await expect(
        ouijaContract.connect(addr3).submitMessageFragment(0, "Fragment", { value: ouijaFee })
      ).to.be.revertedWith("Must join ouija session first");
    });

    it("Should fail if participant has already submitted", async function () {
      await ouijaContract.connect(addr1).submitMessageFragment(0, "Fragment", { value: ouijaFee });
      
      await expect(
        ouijaContract.connect(addr1).submitMessageFragment(0, "Another fragment", { value: ouijaFee })
      ).to.be.revertedWith("Already submitted a fragment");
    });
  });

  describe("Finalizing an ouija session", function () {
    beforeEach(async () => {
      // Start an ouija session and join with addr2
      await ouijaContract.connect(addr1).startOuija("Is anybody there?", { value: ouijaFee });
      await ouijaContract.connect(addr2).joinOuija(0, { value: ouijaFee });
      
      // Submit fragments
      await ouijaContract.connect(addr1).submitMessageFragment(0, "Hello from the other side", { value: ouijaFee });
      await ouijaContract.connect(addr2).submitMessageFragment(0, "We hear you", { value: ouijaFee });
    });

    it("Should finalize the ouija session when all participants have submitted", async function () {
      await expect(ouijaContract.finalizeOuija(0))
        .to.emit(ouijaContract, "OuijaFinalized");

      const ouijaDetails = await ouijaContract.getOuijaDetails(0);
      expect(ouijaDetails.finalized).to.equal(true);

      const finalMessage = await ouijaContract.combineFragments(0);
      expect(finalMessage).to.equal("Hello from the other side We hear you");
    });

    it("Should fail if ouija session is already finalized", async function () {
      await ouijaContract.finalizeOuija(0);
      
      await expect(
        ouijaContract.finalizeOuija(0)
      ).to.be.revertedWith("Ouija session already finalized");
    });
  });

  describe("Admin functions", function () {
    it("Should allow owner to withdraw fees", async function () {
      // Start a seance to add some fees
      await ouijaContract.connect(addr1).startOuija("Is anybody there?", { value: ouijaFee });
      
      const initialBalance = await ethers.provider.getBalance(owner.address);
      const contractBalance = await ethers.provider.getBalance(await ouijaContract.getAddress());
      
      const tx = await ouijaContract.connect(owner).withdraw();
      const receipt = await tx.wait();
      const gasUsed = receipt ? receipt.gasUsed * receipt.gasPrice : 0n;
      
      const finalBalance = await ethers.provider.getBalance(owner.address);
      
      // Allow for small rounding errors in gas calculations
      expect(finalBalance).to.be.closeTo(
        initialBalance + contractBalance - gasUsed,
        ethers.parseEther("0.0001")
      );
    });

    it("Should allow owner to update ouija fee", async function () {
      const newFee = ethers.parseEther("0.002");
      await ouijaContract.connect(owner).updateOuijaFee(newFee);
      expect(await ouijaContract.ouijaFee()).to.equal(newFee);
    });

    it("Should allow owner to update max participants", async function () {
      const newMax = 20;
      await ouijaContract.connect(owner).updateMaxParticipants(newMax);
      expect(await ouijaContract.maxParticipants()).to.equal(newMax);
    });

    it("Should allow owner to update ouija timeout", async function () {
      const newTimeout = 2 * 24 * 60 * 60; // 2 days
      await ouijaContract.connect(owner).updateOuijaTimeout(newTimeout);
      expect(await ouijaContract.ouijaTimeout()).to.equal(newTimeout);
    });
  });
});
