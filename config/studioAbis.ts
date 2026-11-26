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
