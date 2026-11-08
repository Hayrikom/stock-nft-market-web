"use client";

import type { Address } from "viem";
import { useReadContracts } from "wagmi";
import { marketplaceAbi, nftAbi } from "../config/abis";
import type { Listing } from "./useActiveListings";

// Verilen ilanlardan hangileri hala gecerli? (NFT saticida duruyor, pazar yerine izin verilmis
// ve koleksiyon onayli). Taban fiyat gibi sayilarin eski ilanlarla bozulmamasi icin kullanilir.
export function useAvailableListings(
  listings: Listing[],
  marketplace: Address
) {
  const enabled = listings.length > 0;

  const owners = useReadContracts({
    contracts: listings.map((listing) => ({
      address: listing.nftContract,
      abi: nftAbi,
      functionName: "ownerOf" as const,
      args: [listing.tokenId] as const,
    })),
    query: { enabled },
  });
  const approved = useReadContracts({
    contracts: listings.map((listing) => ({
      address: listing.nftContract,
      abi: nftAbi,
      functionName: "getApproved" as const,
      args: [listing.tokenId] as const,
    })),
    query: { enabled },
  });
  const approvedAll = useReadContracts({
    contracts: listings.map((listing) => ({
      address: listing.nftContract,
      abi: nftAbi,
      functionName: "isApprovedForAll" as const,
      args: [listing.seller, marketplace] as const,
    })),
    query: { enabled },
  });
  const collections = useReadContracts({
    contracts: listings.map((listing) => ({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: "approvedCollection" as const,
      args: [listing.nftContract] as const,
    })),
    query: { enabled },
  });

  const checking =
    enabled &&
    (owners.isLoading ||
      approved.isLoading ||
      approvedAll.isLoading ||
      collections.isLoading);

  const available = listings.filter((listing, index) => {
    const owner = owners.data?.[index];
    const single = approved.data?.[index];
    const all = approvedAll.data?.[index];
    const collection = collections.data?.[index];

    const ownerOk =
      owner?.status === "success" &&
      owner.result.toLowerCase() === listing.seller.toLowerCase();
    const approvalOk =
      (single?.status === "success" &&
        single.result.toLowerCase() === marketplace.toLowerCase()) ||
      (all?.status === "success" && all.result === true);
    const collectionOk =
      collection?.status === "success" && collection.result === true;

    return ownerOk && approvalOk && collectionOk;
  });

  return { available, checking };
}
