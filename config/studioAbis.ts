import { parseAbi } from "viem";

// Studio fabrikasi (CollectionFactory) arayuzu
export const studioFactoryAbi = parseAbi([
  "function owner() view returns (address)",
  "function collectionsCount() view returns (uint256)",
  "function collectionAt(uint256 index) view returns (address)",
  "function isCollection(address collection) view returns (bool)",
  "function createCollection((string name, string symbol, string metadataURI, address creator, address paymentToken, uint256 price, uint256 maxSupply) p) returns (address collection)",
  "event CollectionCreated(address indexed collection, address indexed creator, address indexed paymentToken, uint256 price, uint256 maxSupply, uint256 feeBps, string metadataURI)",
]);

// Marketplace'in yonetici islemleri (koleksiyon onayi)
export const marketplaceAdminAbi = parseAbi([
  "function owner() view returns (address)",
  "function approvedCollection(address collection) view returns (bool)",
  "function setCollectionApproved(address collection, bool approved)",
]);

// Studio koleksiyonu (EditionCollection). Hata tanimlari, simulasyonda nedeni cozebilmek icin eklendi.
export const studioCollectionAbi = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function creator() view returns (address)",
  "function paymentToken() view returns (address)",
  "function price() view returns (uint256)",
  "function maxSupply() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function feeBps() view returns (uint256)",
  "function mintPaused() view returns (bool)",
  "function MAX_MINT_PER_TX() view returns (uint256)",
  "function balanceOf(address owner) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function mint(uint256 quantity)",
  "error ZeroQuantity()",
  "error TooManyPerTransaction()",
  "error SoldOut()",
  "error MintIsPaused()",
]);
