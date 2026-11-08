"use client";

import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { marketplaceAbi, nftAbi } from "../config/abis";
import type { Listing } from "./useActiveListings";

// Ilan hala gecerli mi? NFT saticida duruyor, pazar yerine izin verilmis ve koleksiyon onayli mi?
export function useListingStatus(listing: Listing, marketplace: Address) {
  const name = useReadContract({
    address: listing.nftContract,
    abi: nftAbi,
    functionName: "name",
  });
  const nftOwner = useReadContract({
    address: listing.nftContract,
    abi: nftAbi,
    functionName: "ownerOf",
    args: [listing.tokenId],
  });
  const approvedAddress = useReadContract({
    address: listing.nftContract,
    abi: nftAbi,
    functionName: "getApproved",
    args: [listing.tokenId],
  });
  const approvedForAll = useReadContract({
    address: listing.nftContract,
    abi: nftAbi,
    functionName: "isApprovedForAll",
    args: [listing.seller, marketplace],
  });
  // Kontrat sadece onayli koleksiyonlarin listelenmesine ve satin alinmasina izin verir.
  const collectionApproved = useReadContract({
    address: marketplace,
    abi: marketplaceAbi,
    functionName: "approvedCollection",
    args: [listing.nftContract],
  });

  const checking =
    nftOwner.isLoading ||
    approvedAddress.isLoading ||
    approvedForAll.isLoading ||
    collectionApproved.isLoading;
  const ownerOk =
    nftOwner.data !== undefined &&
    nftOwner.data.toLowerCase() === listing.seller.toLowerCase();
  const approvalOk =
    approvedAddress.data?.toLowerCase() === marketplace.toLowerCase() ||
    approvedForAll.data === true;

  return {
    name: name.data,
    checking,
    available: ownerOk && approvalOk && collectionApproved.data === true,
  };
}
