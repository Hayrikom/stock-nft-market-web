import { getSql } from "../../../../../lib/studio/db";
import { errorResponse } from "../../../../../lib/studio/http";
import { getApplication } from "../../../../../lib/studio/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// NFT metadata (standart ERC-721 metadata JSON'u). Koleksiyon kontratinin tokenURI'si bu adresi gosterir.
// Gorsel IPFS'te (ipfs://<cid>) durur ve degismez. Metadata JSON'unun kendisi bizim sunucumuzda durur;
// mainnet'ten once bunu da IPFS'e tasima karari runbook'ta.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return errorResponse(400, "Invalid id.");

  try {
    const application = await getApplication(getSql(), id);
    if (!application || application.status === "rejected") return errorResponse(404, "Not found.");

    const metadata: Record<string, unknown> = {
      name: application.name,
      description: application.description,
      attributes: [],
    };
    if (application.imageUrl) metadata.image = application.imageUrl;

    return new Response(JSON.stringify(metadata), {
      status: 200,
      headers: {
        "content-type": "application/json",
        "cache-control": "public, max-age=300",
        "access-control-allow-origin": "*",
      },
    });
  } catch {
    return errorResponse(503, "Service unavailable.");
  }
}
