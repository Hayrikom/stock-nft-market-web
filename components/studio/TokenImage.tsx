"use client";

import type { ReactNode } from "react";
import type { Address } from "viem";
import { useReadContract } from "wagmi";
import { dropCollectionAbi } from "../../config/studioAbis";
import { gatewayImgCrossOrigin } from "../../lib/studio/ipfs";
import { useTokenMetadata } from "../../lib/studio/tokenMetadata";
import { useCollectionInfo } from "../../lib/studio/useCollectionInfo";
import { CollectionImage } from "./CollectionImage";

// Tek bir NFT'nin gorseli. Drop koleksiyonlarinda acilistan sonra NFT'nin kendi gorseli gosterilir;
// acilistan once ve tek gorselli koleksiyonlarda koleksiyon gorseli (CollectionImage) gosterilir.
export function TokenImage({
  address,
  tokenId,
  alt,
  className,
  fallback,
}: {
  address: Address;
  tokenId: bigint;
  alt: string;
  className?: string;
  fallback: ReactNode;
}) {
  const info = useCollectionInfo(address);
  const isDrop = info.data?.kind === "drop";

  const revealed = useReadContract({
    address,
    abi: dropCollectionAbi,
    functionName: "revealed",
    query: { enabled: isDrop, staleTime: 30_000 },
  });
  const uri = useReadContract({
    address,
    abi: dropCollectionAbi,
    functionName: "tokenURI",
    args: [tokenId],
    query: { enabled: isDrop && revealed.data === true, staleTime: Infinity },
  });
  const meta = useTokenMetadata(isDrop && revealed.data === true ? uri.data : null);

  if (isDrop && revealed.data === true && meta.data?.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={meta.data.image}
        alt={alt}
        loading="lazy"
        className={className}
        crossOrigin={gatewayImgCrossOrigin(meta.data.image)}
      />
    );
  }
  return <CollectionImage address={address} alt={alt} className={className} fallback={fallback} />;
}
