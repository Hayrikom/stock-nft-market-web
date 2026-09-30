import { parseAbi } from "viem";

// Marketplace contract'inin (StockNFTMarketplace) arayuzu
export const marketplaceAbi = parseAbi([
  "function nextListingId() view returns (uint256)",
  "function feeBps() view returns (uint256)",
  "function supportedPaymentToken(address token) view returns (bool)",
  "function listings(uint256 listingId) view returns (address seller, address nftContract, uint256 tokenId, address paymentToken, uint256 price, bool active)",
  "function list(address nftContract, uint256 tokenId, address paymentToken, uint256 price) returns (uint256 listingId)",
  "function cancel(uint256 listingId)",
  "function buy(uint256 listingId)",
  "event Listed(uint256 indexed listingId, address indexed seller, address indexed nftContract, uint256 tokenId, address paymentToken, uint256 price)",
  "event Cancelled(uint256 indexed listingId)",
  "event Sold(uint256 indexed listingId, address indexed buyer, address indexed seller, uint256 price, uint256 fee)",
]);

// ERC-721 arayuzu (MockNFT ve ileride gercek koleksiyonlar icin)
export const nftAbi = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function balanceOf(address owner) view returns (uint256)",
  "function getApproved(uint256 tokenId) view returns (address)",
  "function isApprovedForAll(address owner, address operator) view returns (bool)",
  "function approve(address to, uint256 tokenId)",
  "function setApprovalForAll(address operator, bool approved)",
  "function nextTokenId() view returns (uint256)",
  "function mint(address to) returns (uint256 tokenId)",
]);