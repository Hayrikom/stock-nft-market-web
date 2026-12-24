"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Address } from "viem";
import { useChains, useConfig, useConnection } from "wagmi";
import type { Config } from "wagmi";
import { readContract } from "wagmi/actions";
import { marketplaceAbi, nftAbi } from "../config/abis";
import {
  EXPECTED_CHAIN,
  findStockToken,
  isExpectedChain,
  networkConfig,
} from "../config/chains";
import { formatAmount } from "../lib/format";
import { gradientFor, lookFor, swayFor } from "../lib/look";
import { CollectionImage } from "./studio/CollectionImage";
import { TokenImage } from "./studio/TokenImage";
import { useActiveListings } from "../lib/useActiveListings";
import type { Listing } from "../lib/useActiveListings";
import { useStudioCollections } from "../lib/studio/useStudioCollections";
import { useTxFlow } from "../lib/useTxFlow";
import { FiatHint } from "./FiatHint";
import { ListNftForm, StatusLine, isBusy } from "./ListNftForm";
import { ProfileEmptyDoodle, ProfileNoteDoodle } from "./shell/PageDoodles";
import { Paper } from "./shell/Paper";
import { TabButton } from "./shell/TabButton";
import { WalletActivity } from "./WalletActivity";

// Basit tarama: bir koleksiyonda kullanicinin NFT'lerini bulmak icin numaralara sirayla bakariz.
// Kullanicinin elindeki adet (balanceOf) bulununca durur. Cok buyuk koleksiyonlarda bu yontem yavaslar;
// orada indexer (olay tarayici) gerekir (runbook).
const MAX_SCAN = 2000;
const CHUNK = 200;

const buttonClass =
  "rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-40";
const outlineClass =
  "rounded-lg border border-zinc-400 px-3 py-2 text-xs font-medium hover:bg-black/5 disabled:opacity-40";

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
    <div className="mt-2 flex flex-col gap-2 border-t border-zinc-300 pt-2 text-sm">
      <p className="text-xs text-zinc-600">Listed for sale</p>
      <p className="font-mono text-sm font-bold">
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
      className={`pin ${look.pin} relative bg-[#fdfcf8] p-2.5 pb-3 shadow-[0_8px_18px_rgba(15,35,65,0.32)] transition-transform hover:rotate-0 ${look.tilt}`}
    >
      <TokenImage
        address={nft}
        tokenId={id}
        alt={`${collectionName ?? "NFT"} #${id.toString()}`}
        className="aspect-square w-full object-cover"
        fallback={
          <div
            className={`flex aspect-square items-center justify-center bg-gradient-to-br text-xl font-semibold text-white ${gradientFor(
              id
            )}`}
          >
            #{id.toString()}
          </div>
        }
      />

      <div className="px-0.5 pt-2.5 text-sm">
        <p className="truncate font-mono text-sm font-bold">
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

type OwnedToken = { nft: Address; id: bigint; collectionName: string };

type OwnedGroup = { nft: Address; name: string; tokens: OwnedToken[]; listed: number };

// Profildeki koleksiyon karti: koleksiyon gorseli, adi ve sahip olunan adet.
// Birden fazla NFT varsa kart ust uste dizilmis gibi gorunur. Tiklayinca o koleksiyondaki NFT'ler acilir.
function OwnedCollectionCard({
  group,
  index,
  onOpen,
}: {
  group: OwnedGroup;
  index: number;
  onOpen: () => void;
}) {
  const look = lookFor(BigInt(index));
  const sway = swayFor(index);
  const count = group.tokens.length;
  const sheet = "absolute inset-0 bg-[#fdfcf8] shadow-[0_6px_14px_rgba(15,35,65,0.28)]";

  return (
    <li
      className={`relative isolate transition-transform hover:rotate-0 ${look.tilt} ${sway.className}`}
      style={sway.style}
    >
      {count > 1 && <div aria-hidden className={`${sheet} -z-10 translate-x-2 translate-y-2 rotate-3`} />}
      {count > 2 && <div aria-hidden className={`${sheet} -z-20 translate-x-4 translate-y-3 rotate-6`} />}
      <button
        type="button"
        onClick={onOpen}
        className={`pin ${look.pin} relative block w-full bg-[#fdfcf8] p-2.5 pb-3 text-left shadow-[0_8px_18px_rgba(15,35,65,0.32)]`}
      >
        <CollectionImage
          address={group.nft}
          alt={group.name}
          className="aspect-square w-full object-cover"
          fallback={
            <div
              className={`flex aspect-square items-center justify-center bg-gradient-to-br text-xl font-semibold text-white ${gradientFor(
                BigInt(index)
              )}`}
            >
              {group.name.slice(0, 2).toUpperCase()}
            </div>
          }
        />
        <p className="mt-2.5 truncate px-0.5 font-mono text-sm font-bold">{group.name}</p>
        <p className="mt-0.5 px-0.5 text-[11px] text-zinc-600">
          {count} {count === 1 ? "NFT" : "NFTs"}
          {group.listed > 0 ? ` · ${group.listed} listed` : ""}
        </p>
      </button>
    </li>
  );
}

// Bir koleksiyonda 'owner' adresine ait numaralari bulur (en fazla 'balance' adet).
async function findOwnedIds(
  config: Config,
  nft: Address,
  owner: Address,
  supply: number,
  balance: number
): Promise<bigint[]> {
  const found: bigint[] = [];
  for (let start = 1; start <= supply && found.length < balance; start += CHUNK) {
    const end = Math.min(start + CHUNK - 1, supply);
    const ids = Array.from({ length: end - start + 1 }, (_, i) => BigInt(start + i));
    const results = await Promise.all(
      ids.map((id) =>
        readContract(config, { address: nft, abi: nftAbi, functionName: "ownerOf", args: [id] }).then(
          (current) => (current.toLowerCase() === owner.toLowerCase() ? id : null),
          () => null
        )
      )
    );
    for (const id of results) if (id !== null) found.push(id);
  }
  return found.slice(0, balance);
}

function OwnedNfts({ owner, marketplace }: { owner: Address; marketplace: Address }) {
  const config = useConfig();
  const demo = networkConfig.demoNft;
  const studio = useStudioCollections(50);

  // Kullanicinin NFT'leri: test koleksiyonu (varsa) ve tum Studio koleksiyonlari
  const studioKey = (studio.data ?? []).map((c) => `${c.address}:${c.totalSupply}`).join(",");
  const owned = useQuery({
    queryKey: ["owned-nfts", owner, demo, studioKey],
    enabled: !studio.isLoading,
    queryFn: async (): Promise<OwnedToken[]> => {
      const sources: { address: Address; name: string; supply: number }[] = [];
      if (demo) {
        // Test koleksiyonu okunamazsa (ornegin kontrat yoksa) diger koleksiyonlari engellemesin.
        try {
          const [name, next] = await Promise.all([
            readContract(config, { address: demo, abi: nftAbi, functionName: "name" }),
            readContract(config, { address: demo, abi: nftAbi, functionName: "nextTokenId" }),
          ]);
          sources.push({ address: demo, name, supply: Number(next) - 1 });
        } catch {
          // atla
        }
      }
      for (const c of studio.data ?? []) {
        sources.push({ address: c.address, name: c.name, supply: Number(c.totalSupply) });
      }

      const perCollection = await Promise.all(
        sources.map(async (s): Promise<OwnedToken[]> => {
          try {
            const balance = Number(
              await readContract(config, { address: s.address, abi: nftAbi, functionName: "balanceOf", args: [owner] })
            );
            if (balance === 0) return [];
            const ids = await findOwnedIds(config, s.address, owner, Math.min(s.supply, MAX_SCAN), balance);
            return ids.map((id) => ({ nft: s.address, id, collectionName: s.name }));
          } catch {
            return []; // bir koleksiyon okunamazsa digerleri yine gosterilir
          }
        })
      );
      return perCollection.flat();
    },
  });

  // Aktif ilanlar: NFT saticida kaldigi icin listelenmis NFT de burada gorunur.
  const {
    listings,
    loading: listingsLoading,
    refresh: refreshListings,
  } = useActiveListings(marketplace);

  function listingFor(token: OwnedToken): Listing | undefined {
    return listings.find(
      (l) =>
        l.nftContract.toLowerCase() === token.nft.toLowerCase() &&
        l.tokenId === token.id &&
        l.seller.toLowerCase() === owner.toLowerCase()
    );
  }

  const { refetch: refetchOwned } = owned;
  const { refetch: refetchStudio } = studio;
  function refreshAll() {
    void refetchStudio();
    void refetchOwned();
    refreshListings();
  }

  // Ilanlar yuklenmeden kart gostermeyiz: yoksa listelenmis NFT bir an "List for sale" gibi gorunur.
  const loading = studio.isLoading || owned.isLoading || listingsLoading;
  const tokens = owned.data ?? [];

  // Koleksiyonlara gore grupla (bulunus sirasi korunur)
  const groups: OwnedGroup[] = [];
  for (const token of tokens) {
    let group = groups.find((g) => g.nft.toLowerCase() === token.nft.toLowerCase());
    if (!group) {
      group = { nft: token.nft, name: token.collectionName, tokens: [], listed: 0 };
      groups.push(group);
    }
    group.tokens.push(token);
    if (listingFor(token)) group.listed += 1;
  }

  const [tab, setTab] = useState<"nfts" | "activity">("nfts");
  const [openCollection, setOpenCollection] = useState<string | null>(null);
  const selected = openCollection
    ? groups.find((g) => g.nft.toLowerCase() === openCollection) ?? null
    : null;

  return (
    <div className="relative flex flex-col gap-6">
      <ProfileNoteDoodle />
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Your profile" className="flex gap-3">
          <TabButton active={tab === "nfts"} onClick={() => setTab("nfts")}>
            My NFTs{loading ? "" : ` (${tokens.length})`}
          </TabButton>
          <TabButton active={tab === "activity"} onClick={() => setTab("activity")}>
            Activity
          </TabButton>
        </div>
        {tab === "nfts" && (
          <button type="button" className="text-xs font-medium text-white underline" onClick={refreshAll}>
            Refresh
          </button>
        )}
      </div>

      {tab === "activity" && <WalletActivity owner={owner} />}

      {/* Gizlenir ama kaldirilmaz: suren bir listeleme islemi sekme degisince kaybolmasin */}
      <div className={tab === "nfts" ? "flex flex-col gap-6" : "hidden"}>
      {loading && <p className="text-sm text-white/90">Loading...</p>}

      {!loading && tokens.length === 0 && (
        <Paper className="max-w-md -rotate-1">
          <p className="text-sm text-zinc-700">
            You don&apos;t own any NFTs yet. Mint one from a launch on the{" "}
            <Link href="/" className="font-medium underline">
              home page
            </Link>
            .
          </p>
        </Paper>
      )}

      {!loading && selected && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <button
              type="button"
              className="font-hand text-2xl text-white/90 hover:underline"
              onClick={() => setOpenCollection(null)}
            >
              ← All collections
            </button>
            <p className="font-mono text-sm font-bold text-white">
              {selected.name} · {selected.tokens.length} {selected.tokens.length === 1 ? "NFT" : "NFTs"}
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            {selected.tokens.map((token) => (
              <NftCard
                key={`${token.nft}-${token.id.toString()}`}
                id={token.id}
                nft={token.nft}
                owner={owner}
                collectionName={token.collectionName}
                listing={listingFor(token)}
                onChanged={refreshAll}
              />
            ))}
          </ul>
        </div>
      )}

      {!loading && !selected && groups.length > 0 && (
        <ul className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {groups.map((group, index) => (
            <OwnedCollectionCard
              key={group.nft.toLowerCase()}
              group={group}
              index={index}
              onOpen={() => setOpenCollection(group.nft.toLowerCase())}
            />
          ))}
        </ul>
      )}
      </div>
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

  if (!mounted) return null;
  if (!connection.isConnected || !connection.address) return <ProfileEmptyDoodle />;

  const marketplace = networkConfig.marketplace;

  if (
    !marketplace ||
    (!networkConfig.demoNft &&
      !networkConfig.studioFactory &&
      !networkConfig.dropFactory &&
      !networkConfig.phasedEditionFactory &&
      !networkConfig.phasedDropFactory)
  ) {
    return (
      <Paper pin="yellow" className="max-w-md rotate-1">
        <h2 className="font-mono text-lg font-bold">My NFTs</h2>
        <p className="mt-2 text-sm text-zinc-700">
          No collections configured for this network yet.
        </p>
      </Paper>
    );
  }

  return <OwnedNfts owner={connection.address} marketplace={marketplace} />;
}
