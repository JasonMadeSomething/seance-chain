//SPDX-License-Identifier: MIT
pragma solidity >=0.8.0 <0.9.0;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/interfaces/IERC2981.sol";
import "./OuijaContract.sol";

/**
 * @title OuijaNFT
 * @dev NFT contract for minting finalized ouija board messages
 * @dev Gas optimized version
 */
contract OuijaNFT is ERC721URIStorage, IERC2981, Ownable {
    // State Variables
    uint256 private _tokenIds;
    OuijaContract public immutable ouijaContract; // immutable saves gas
    uint96 public royaltyFee = 250; // 2.5% royalty fee (out of 10000)
    
    // Mapping from ouija ID to token ID
    mapping(uint256 => uint256) public ouijaToToken;
    
    // Events
    event OuijaNFTMinted(uint256 indexed ouijaId, uint256 indexed tokenId, address indexed owner);
    
    constructor(address _ouijaContract) ERC721("OuijaNFT", "OUIJA") Ownable(msg.sender) {
        ouijaContract = OuijaContract(payable(_ouijaContract));
    }
    
    /**
     * @dev Mint a new NFT from a finalized ouija board session
     * @param _ouijaId The ID of the finalized ouija session
     * @param _tokenURI The metadata URI for the NFT
     * @return The new token ID
     */
    function mintOuijaNFT(uint256 _ouijaId, string memory _tokenURI) public returns (uint256) {
        // Get ouija details - use local variables to save gas on multiple accesses
        (
            ,
            address initiator,
            ,
            ,
            bool finalized,
            
        ) = ouijaContract.getOuijaDetails(_ouijaId);
        
        // Check if ouija session is finalized
        require(finalized, "Ouija session must be finalized before minting NFT");
        
        // Check if NFT has already been minted for this ouija session
        require(ouijaToToken[_ouijaId] == 0, "NFT already minted for this ouija session");
        
        // Check if caller is the ouija session initiator
        require(msg.sender == initiator, "Only the ouija session initiator can mint the NFT");
        
        // Mint new NFT - increment first to save gas (one SSTORE instead of two)
        uint256 newTokenId = ++_tokenIds;
        
        _mint(msg.sender, newTokenId);
        _setTokenURI(newTokenId, _tokenURI);
        
        // Map ouija ID to token ID
        ouijaToToken[_ouijaId] = newTokenId;
        
        emit OuijaNFTMinted(_ouijaId, newTokenId, msg.sender);
        
        return newTokenId;
    }
    
    /**
     * @dev Set the royalty fee percentage (in basis points, 1/100 of a percent)
     * @param _feeNumerator The new royalty fee (out of 10000)
     */
    function setRoyaltyFee(uint96 _feeNumerator) public onlyOwner {
        require(_feeNumerator <= 1000, "Royalty fee cannot exceed 10%");
        royaltyFee = _feeNumerator;
    }
    
    /**
     * @dev EIP-2981 royalty standard implementation
     */
    function royaltyInfo(uint256 _tokenId, uint256 _salePrice) external view override returns (address receiver, uint256 royaltyAmount) {
        // Check if token exists by attempting to get its owner - will revert if token doesn't exist
        ownerOf(_tokenId); // This will revert with the appropriate error if token doesn't exist
        
        // Calculate royalty amount (royaltyFee is in basis points, i.e., 1/100 of a percent)
        // Use a single division operation to save gas
        return (owner(), (_salePrice * royaltyFee) / 10000);
    }
    
    /**
     * @dev See {IERC165-supportsInterface}.
     */
    function supportsInterface(bytes4 interfaceId) public view virtual override(ERC721URIStorage, IERC165) returns (bool) {
        return interfaceId == type(IERC2981).interfaceId || super.supportsInterface(interfaceId);
    }
}
