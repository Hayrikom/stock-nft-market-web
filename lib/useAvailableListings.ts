"use client";

import type { Address } from "viem";
import { useReadContracts } from "wagmi";
import { nftAbi } from "../config/abis";
import type { Listing } from "./useActiveListings";

// Verilen ilanlardan hangileri hala gecerli? (NFT saticida duruyor ve pazar yerine izin verilmis)
// Taban fiyat gibi sayilarin eski ilanlarla bozulmamasi icin kullanilir.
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

  const checking =
    enabled &&
    (owners.isLoading || approved.isLoading || approvedAll.isLoading);

  const available = listings.filter((listing, index) => {
    const owner = owners.data?.[index];
    const single = approved.data?.[index];
    const all = approvedAll.data?.[index];

    const ownerOk =
      owner?.status === "success" &&
      owner.result.toLowerCase() === listing.seller.toLowerCase();
    const approvalOk =
      (single?.status === "success" &&
        single.result.toLowerCase() === marketplace.toLowerCase()) ||
      (all?.status === "success" && all.result === true);

    return ownerOk && approvalOk;
  });

  return { available, checking };
}
