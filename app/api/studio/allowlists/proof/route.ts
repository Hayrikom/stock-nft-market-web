import { isAddress } from "viem";
import { getSql } from "../../../../../lib/studio/db";
import { errorResponse, jsonResponse } from "../../../../../lib/studio/http";
import { allowlistProof } from "../../../../../lib/studio/merkle";
import { getAllowlist } from "../../../../../lib/studio/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Kokune gore liste degismez; sunucu ornegi canli kaldikca son kullanilan listeler bellekte tutulur.
const cache = new Map<string, string[]>();
const CACHE_LIMIT = 20;

async function loadList(root: string): Promise<string[] | null> {
  const hit = cache.get(root);
  if (hit) return hit;
  const list = await getAllowlist(getSql(), root);
  if (list) {
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
    cache.set(root, list);
  }
  return list;
}

// Bir cuzdanin izin listesinde oldugunu gosteren kanit (proof). Herkese acik: listenin tamami donmez,
// sadece sorulan cuzdan icin kanit (ya da "listede degil") doner.
// GET /api/studio/allowlists/proof?root=0x...&address=0x...
export async function GET(req: Request) {
  const url = new URL(req.url);
  const root = (url.searchParams.get("root") ?? "").toLowerCase();
  const address = url.searchParams.get("address") ?? "";
  if (!/^0x[0-9a-f]{64}$/.test(root)) return errorResponse(400, "Invalid list.");
  if (!isAddress(address, { strict: false })) return errorResponse(400, "Invalid address.");

  try {
    const list = await loadList(root);
    if (!list) return errorResponse(404, "List not found.");
    const proof = allowlistProof(list, address);
    return jsonResponse({ eligible: proof !== null, proof: proof ?? [] }, 200, { "cache-control": "private, max-age=60" });
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
