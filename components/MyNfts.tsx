"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Address } from "viem";
import {
  useChains,
  useConnection,
  useReadContract,
  useReadContracts,
} from "wagmi";
import { marketplaceAbi, nftAbi } from "../config/abis";
import {
  EXPECTED_CHAIN,
  findStockToken,
  isExpectedChain,
  networkConfig,
} from "../config/chains";
import { formatAmount } from "../lib/format";
import { gradientFor, lookFor } from "../lib/look";
import { useActiveListings } from "../lib/useActiveListings";
import type { Listing } from "../lib/useActiveListings";
import { useTxFlow } from "../lib/useTxFlow";
import { FiatHint } from "./FiatHint";
import { ListNftForm, StatusLine, isBusy } from "./ListNftForm";
import { Paper } from "./shell/Paper";

// Testnet icin basit tarama: MockNFT'nin 1..nextTokenId-1 numaralarina bakariz.
// Gercek koleksiyonlarda bu yontem calismaz; orada indexer (olay tarayici) gerekir.
const MAX_SCAN = 200;

const buttonClass =
  "rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-40";
const outlineClass =
  "rounded-lg border border-zinc-400 px-4 py-2 text-xs font-medium hover:bg-black/5 disabled:opacity-40";

// Listelenmis bir NFT'nin paneli: fiyat, "Edit listing" ve "Cancel listing".
// Kontratta fiyat guncelleme fonksiyonu yok: duzenlemek = iptal et + yeni fiyatla yeniden listele.
function ListedPanel({
  listing,
  onDone,
}: {
  listing: Listing;
  onDone: (forEdit: boolean) => void;
}) {
  const connection = useConnection();
  const [targetChain] = useChains();
  const marketplace = networkConfig.marketplace;
  const token = findStockToken(listing.paymentToken);

  const cancelTx = useTxFlow();
  const [intent, setIntent] = useState<"cancel" | "edit">("cancel");
  const [editing, setEditing] = useState(false);

  // Iptal onaylaninca ust bileseni haberdar et
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  });
  useEffect(() => {
    if (cancelTx.status === "confirmed") onDoneRef.current(intent === "edit");
  }, [cancelTx.status, intent]);

  const blocker = !connection.isConnected
    ? "Connect your wallet to continue."
    : !isExpectedChain(connection.chainId)
      ? `Wrong network. Switch to ${EXPECTED_CHAIN.name} first.`
      : marketplace === null
        ? "The marketplace is not deployed on this network."
        : null;
  const busy = isBusy(cancelTx.status);
  const done = cancelTx.status === "confirmed";

  function startCancel(forEdit: boolean) {
    if (blocker || marketplace === null) return;
    setIntent(forEdit ? "edit" : "cancel");
    cancelTx.write.mutate({
      address: marketplace,
      abi: marketplaceAbi,
      functionName: "cancel",
      args: [listing.id],
      chainId: targetChain.id,
    });
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-zinc-300 pt-3 text-sm">
      <p className="text-xs text-zinc-600">Listed for sale</p>
      <p className="font-mono text-base font-bold">
        {token
          ? `${formatAmount(listing.price, token.decimals)} ${token.symbol}`
          : "Unsupported token"}
      </p>
      {token && <FiatHint token={token} amount={listing.price} />}

      <div className="flex flex-wrap gap-2">
        <button
          className={buttonClass}
          disabled={busy || done}
          onClick={() => setEditing((value) => !value)}
        >
          Edit listing
        </button>
        <button
          className={outlineClass}
          disabled={blocker !== null || busy || done}
          onClick={() => startCancel(false)}
        >
          {done && intent === "cancel" ? "Cancelled" : "Cancel listing"}
        </button>
      </div>

      {editing && !done && (
        <div className="rounded-lg bg-black/5 p-3 text-xs text-zinc-700">
          <p>
            This marketplace cannot change a price in place. To edit, cancel
            this listing and list the NFT again with the new price. That takes
            2 transactions, so 2 network fees.
          </p>
          <button
            className={`${buttonClass} mt-2`}
            disabled={blocker !== null || busy}
            onClick={() => startCancel(true)}
          >
            Cancel and relist
          </button>
        </div>
      )}

      {blocker && <p className="text-xs text-amber-700">{blocker}</p>}
      <StatusLine
        status={cancelTx.status}
        message={cancelTx.message}
        explorerUrl={cancelTx.explorerUrl}
      />

      <Link
        href={`/nft/${listing.nftContract}/${listing.tokenId.toString()}`}
        className="self-start text-xs font-medium text-zinc-700 underline"
      >
        View on marketplace
      </Link>
    </div>
  );
}

// Profil sayfasindaki polaroid kart.
function NftCard({
  id,
  nft,
  owner,
  collectionName,
  listing,
  onChanged,
}: {
  id: bigint;
  nft: Address;
  owner: Address;
  collectionName: string | undefined;
  listing: Listing | undefined;
  onChanged: () => void;
}) {
  // "Edit listing" iptal edildikten sonra yeniden listeleme formu acik gelsin.
  const [relist, setRelist] = useState(false);
  const look = lookFor(id);

  return (
    <li
      className={`pin ${look.pin} relative bg-[#fdfcf8] p-3 pb-4 shadow-[0_10px_22px_rgba(15,35,65,0.35)] transition-transform hover:rotate-0 ${look.tilt}`}
    >
      <div
        className={`flex aspect-square items-center justify-center bg-gradient-to-br text-3xl font-semibold text-white ${gradientFor(
          id
        )}`}
      >
        #{id.toString()}
      </div>

      <div className="px-1 pt-3 text-sm">
        <p className="font-hand text-2xl leading-tight">
          {collectionName ?? "NFT"} #{id.toString()}
        </p>

        {listing ? (
          <ListedPanel
            listing={listing}
            onDone={(forEdit) => {
              setRelist(forEdit);
              onChanged();
            }}
          />
        ) : (
          <ListNftForm
            nft={nft}
            tokenId={id}
            owner={owner}
            startOpen={relist}
            onListed={() => {
              setRelist(false);
              onChanged();
            }}
          />
        )}
      </div>
    </li>
  );
}

function OwnedNfts({
  owner,
  nft,
  marketplace,
}: {
  owner: Address;
  nft: Address;
  marketplace: Address;
}) {
  const name = useReadContract({
    address: nft,
    abi: nftAbi,
    functionName: "name",
  });
  const next = useReadContract({
    address: nft,
    abi: nftAbi,
    functionName: "nextTokenId",
  });

  // Gecerli numaralar: 1 .. nextTokenId-1
  const count =
    next.data === undefined ? 0 : Math.min(Number(next.data) - 1, MAX_SCAN);
  const ids = Array.from({ length: Math.max(count, 0) }, (_, i) =>
    BigInt(i + 1)
  );

  // Her numara icin ownerOf(id); hepsi tek istekte okunur.
  const owners = useReadContracts({
    contracts: ids.map((id) => ({
      address: nft,
      abi: nftAbi,
      functionName: "ownerOf" as const,
      args: [id] as const,
    })),
    query: { enabled: ids.length > 0 },
  });

  const ownedIds = ids.filter((_, index) => {
    const entry = owners.data?.[index];
    return (
      entry?.status === "success" &&
      entry.result.toLowerCase() === owner.toLowerCase()
    );
  });

  // Aktif ilanlar: NFT saticida kaldigi icin listelenmis NFT de burada gorunur.
  const {
    listings,
    loading: listingsLoading,
    refresh: refreshListings,
  } = useActiveListings(marketplace);

  function listingFor(id: bigint): Listing | undefined {
    return listings.find(
      (l) =>
        l.nftContract.toLowerCase() === nft.toLowerCase() &&
        l.tokenId === id &&
        l.seller.toLowerCase() === owner.toLowerCase()
    );
  }

  function refreshAll() {
    next.refetch();
    owners.refetch();
    refreshListings();
  }

  // Ilanlar yuklenmeden kart gostermeyiz: yoksa listelenmis NFT bir an "List for sale" gibi gorunur.
  const loading = next.isLoading || owners.isLoading || listingsLoading;

  return (
    <div className="flex flex-col gap-6">
      <Paper
        pin="yellow"
        className="flex max-w-md rotate-1 items-center justify-between gap-3"
      >
        <div>
          <h2 className="font-mono text-lg font-bold">My NFTs</h2>
          <p className="text-xs text-zinc-600">
            {name.data ?? "Collection"} on {networkConfig.chain.name}
          </p>
        </div>
        <button
          className="rounded-lg border border-zinc-400 px-3 py-2 text-xs font-medium hover:bg-black/5"
          onClick={refreshAll}
        >
          Refresh
        </button>
      </Paper>

      {loading && <p className="text-sm text-white/90">Loading...</p>}

      {!loading && ownedIds.length === 0 && (
        <Paper className="max-w-md -rotate-1">
          <p className="text-sm text-zinc-700">
            You don&apos;t own any NFTs from this collection yet.
          </p>
        </Paper>
      )}

      {!loading && (
        <ul className="grid grid-cols-1 gap-8 sm:grid-cols-2">
          {ownedIds.map((id) => (
            <NftCard
              key={id.toString()}
              id={id}
              nft={nft}
              owner={owner}
              collectionName={name.data}
              listing={listingFor(id)}
              onChanged={refreshAll}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export function MyNfts() {
  // Sunucuda false, tarayicida true (cuzdan bilgisi sadece tarayicida bilinir).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const connection = useConnection();

  if (!mounted || !connection.isConnected || !connection.address) return null;

  const nft = networkConfig.demoNft;
  const marketplace = networkConfig.marketplace;

  if (!nft || !marketplace) {
    return (
      <Paper pin="yellow" className="max-w-md rotate-1">
        <h2 className="font-mono text-lg font-bold">My NFTs</h2>
        <p className="mt-2 text-sm text-zinc-700">
          No collections configured for this network yet.
        </p>
      </Paper>
    );
  }

  return (
    <OwnedNfts
      owner={connection.address}
      nft={nft}
      marketplace={marketplace}
    />
  );
}
