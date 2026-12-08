import { isIpfsUri } from "./ipfs";
import type { ImageType } from "./ipfs";

const EXTENSION: Record<ImageType, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif" };

// Gorseli Pinata'nin herkese acik IPFS agina yukler ve "ipfs://<cid>" doner. Sadece sunucuda calisir.
// PINATA_JWT yalnizca sunucu ortam degiskenidir; tarayiciya hicbir zaman gitmez.
export async function pinImage(bytes: Uint8Array, type: ImageType): Promise<string> {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) throw new Error("PINATA_JWT is not set.");

  const form = new FormData();
  form.append("network", "public");
  form.append("name", `studio-image.${EXTENSION[type]}`);
  form.append("file", new Blob([bytes as BlobPart], { type }), `image.${EXTENSION[type]}`);

  const res = await fetch("https://uploads.pinata.cloud/v3/files", {
    method: "POST",
    headers: { authorization: `Bearer ${jwt}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Pinata upload failed (${res.status}).`);
  const json = (await res.json().catch(() => null)) as { data?: { cid?: unknown } } | null;
  const cid = json?.data?.cid;
  const uri = typeof cid === "string" ? `ipfs://${cid}` : "";
  if (!isIpfsUri(uri)) throw new Error("Pinata returned an unexpected response.");
  return uri;
}
