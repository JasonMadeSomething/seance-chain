import { expect } from "chai";
import { ethers } from "hardhat";
import { OuijaContract, OuijaNFT } from "../typechain-types";

describe("OuijaNFT", function () {
  let ouijaContract: OuijaContract;
  let ouijaNFT: OuijaNFT;
  let owner: any;
  let addr1: any;
  let addr2: any;
  const ouijaFee = ethers.parseEther("0.001");

  beforeEach(async () => {
    [owner, addr1, addr2] = await ethers.getSigners();
    
    // Deploy OuijaContract
    const OuijaContractFactory = await ethers.getContractFactory("OuijaContract");
    ouijaContract = (await OuijaContractFactory.deploy()) as OuijaContract;
    await ouijaContract.waitForDeployment();
    
    // Deploy OuijaNFT
    const OuijaNFTFactory = await ethers.getContractFactory("OuijaNFT");
    ouijaNFT = (await OuijaNFTFactory.deploy(await ouijaContract.getAddress())) as OuijaNFT;
    await ouijaNFT.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await ouijaNFT.owner()).to.equal(owner.address);
    });

    it("Should set the correct ouija contract address", async function () {
      expect(await ouijaNFT.ouijaContract()).to.equal(await ouijaContract.getAddress());
    });

    it("Should set the correct royalty fee", async function () {
      expect(await ouijaNFT.royaltyFee()).to.equal(250); // 2.5%
    });
  });

  describe("Minting NFTs", function () {
    beforeEach(async () => {
      // Start a ouija with addr1
      await ouijaContract.connect(addr1).startOuija("Is anybody there?", { value: ouijaFee });
      
      // Join with addr2
      await ouijaContract.connect(addr2).joinOuija(0, { value: ouijaFee });
      
      // Submit fragments
      await ouijaContract.connect(addr1).submitMessageFragment(0, "Hello from the other side", { value: ouijaFee });
      await ouijaContract.connect(addr2).submitMessageFragment(0, "We hear you", { value: ouijaFee });
      
      // Finalize the ouija
      await ouijaContract.finalizeOuija(0);
    });

    it("Should allow initiator to mint an NFT from a finalized ouija", async function () {
      const tokenURI = "ipfs://QmXyZ...";
      
      await expect(ouijaNFT.connect(addr1).mintOuijaNFT(0, tokenURI))
        .to.emit(ouijaNFT, "OuijaNFTMinted")
        .withArgs(0, 1, addr1.address);

      expect(await ouijaNFT.ownerOf(1)).to.equal(addr1.address);
      expect(await ouijaNFT.tokenURI(1)).to.equal(tokenURI);
      expect(await ouijaNFT.ouijaToToken(0)).to.equal(1);
    });

    it("Should fail if ouija is not finalized", async function () {
      // Start a new ouija but don't finalize it
      await ouijaContract.connect(addr1).startOuija("Another question?", { value: ouijaFee });
      
      await expect(
        ouijaNFT.connect(addr1).mintOuijaNFT(1, "ipfs://QmXyZ...")
      ).to.be.revertedWith("Ouija session must be finalized before minting NFT");
    });

    it("Should fail if caller is not the ouija initiator", async function () {
      await expect(
        ouijaNFT.connect(addr2).mintOuijaNFT(0, "ipfs://QmXyZ...")
      ).to.be.revertedWith("Only the ouija session initiator can mint the NFT");
    });

    it("Should fail if NFT has already been minted for the ouija", async function () {
      await ouijaNFT.connect(addr1).mintOuijaNFT(0, "ipfs://QmXyZ...");
      
      await expect(
        ouijaNFT.connect(addr1).mintOuijaNFT(0, "ipfs://QmXyZ...")
      ).to.be.revertedWith("NFT already minted for this ouija session");
    });
  });

  describe("Royalty functions", function () {
    it("Should return correct royalty info", async function () {
      // Start, join, submit, finalize, and mint
      await ouijaContract.connect(addr1).startOuija("Is anybody there?", { value: ouijaFee });
      await ouijaContract.connect(addr2).joinOuija(0, { value: ouijaFee });
      await ouijaContract.connect(addr1).submitMessageFragment(0, "Hello", { value: ouijaFee });
      await ouijaContract.connect(addr2).submitMessageFragment(0, "Hi", { value: ouijaFee });
      await ouijaContract.finalizeOuija(0);
      await ouijaNFT.connect(addr1).mintOuijaNFT(0, "ipfs://QmXyZ...");
      
      const salePrice = ethers.parseEther("1"); // 1 ETH
      const [receiver, royaltyAmount] = await ouijaNFT.royaltyInfo(1, salePrice);
      
      expect(receiver).to.equal(owner.address);
      expect(royaltyAmount).to.equal(salePrice * 250n / 10000n); // 2.5% of sale price
    });

    it("Should allow owner to update royalty fee", async function () {
      const newFee = 500; // 5%
      await ouijaNFT.connect(owner).setRoyaltyFee(newFee);
      expect(await ouijaNFT.royaltyFee()).to.equal(newFee);
    });

    it("Should fail if non-owner tries to update royalty fee", async function () {
      await expect(
        ouijaNFT.connect(addr1).setRoyaltyFee(500)
      ).to.be.reverted; // Ownable: caller is not the owner
    });

    it("Should fail if royalty fee exceeds 10%", async function () {
      await expect(
        ouijaNFT.connect(owner).setRoyaltyFee(1100) // 11%
      ).to.be.revertedWith("Royalty fee cannot exceed 10%");
    });
  });

  describe("ERC165 interface support", function () {
    it("Should support ERC721 interface", async function () {
      const ERC721InterfaceId = "0x80ac58cd";
      expect(await ouijaNFT.supportsInterface(ERC721InterfaceId)).to.equal(true);
    });

    it("Should support ERC2981 interface", async function () {
      const ERC2981InterfaceId = "0x2a55205a";
      expect(await ouijaNFT.supportsInterface(ERC2981InterfaceId)).to.equal(true);
    });
  });
});
