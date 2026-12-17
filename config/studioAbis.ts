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
  "error MintEnded()", // sadece drop koleksiyonlarinda
]);

// Drop fabrikasi (DropFactory): her NFT'si farkli, acilisli koleksiyonlar
export const dropFactoryAbi = parseAbi([
  "function owner() view returns (address)",
  "function collectionsCount() view returns (uint256)",
  "function collectionAt(uint256 index) view returns (address)",
  "function isCollection(address collection) view returns (bool)",
  "function createDrop((string name, string symbol, string baseURI, string hiddenURI, address creator, address paymentToken, uint256 price, uint256 maxSupply, uint256 mintEnd) p) returns (address collection)",
  "event DropCreated(address indexed collection, address indexed creator, address indexed paymentToken, uint256 price, uint256 maxSupply, uint256 mintEnd, uint256 feeBps, string baseURI, string hiddenURI)",
  "error InvalidMintEnd()",
  "error BaseURIMustEndWithSlash()",
  "error SupplyTooLow()",
  "error SupplyTooHigh()",
  "error UnsupportedPaymentToken()",
]);

// Drop koleksiyonu (DropCollection): mint arayuzu studioCollectionAbi ile ayni; burada ek alanlar var.
export const dropCollectionAbi = parseAbi([
  "function creator() view returns (address)",
  "function factory() view returns (address)",
  "function maxSupply() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function mintEnd() view returns (uint256)",
  "function soldOutAt() view returns (uint256)",
  "function revealReadyAt() view returns (uint256)",
  "function revealTargetBlock() view returns (uint256)",
  "function revealed() view returns (bool)",
  "function revealOffset() view returns (uint256)",
  "function REVEAL_GRACE() view returns (uint256)",
  "function BLOCKHASH_WINDOW() view returns (uint256)",
  "function baseURI() view returns (string)",
  "function hiddenURI() view returns (string)",
  "function tokenURI(uint256 tokenId) view returns (string)",
  "function requestReveal()",
  "function finalizeReveal()",
  "error MintEnded()",
  "error AlreadyRevealed()",
  "error RevealNotReady()",
  "error NotAllowedToReveal()",
  "error RevealAlreadyRequested()",
  "error RevealNotRequested()",
  "error TargetBlockNotReached()",
]);
