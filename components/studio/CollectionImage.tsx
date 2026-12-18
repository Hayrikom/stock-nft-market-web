"use client";

import type { ReactNode } from "react";
import type { Address } from "viem";
import { gatewayImgCrossOrigin, ipfsToHttp } from "../../lib/studio/ipfs";
import { useCollectionInfo } from "../../lib/studio/useCollectionInfo";

// Koleksiyonun gorselini gosterir; gorsel yoksa (ya da henuz yuklenmediyse) yedek icerigi gosterir.
export function CollectionImage({
  address,
  alt,
  className,
  fallback,
}: {
  address: Address;
  alt: string;
  className?: string;
  fallback: ReactNode;
}) {
  const info = useCollectionInfo(address);
  const src = ipfsToHttp(info.data?.imageUrl);
  if (!src) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className={className} crossOrigin={gatewayImgCrossOrigin(src)} />;
}
