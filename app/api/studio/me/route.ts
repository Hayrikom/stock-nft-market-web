import { getSessionAddress, isAdminAddress } from "../../../../lib/studio/auth";
import { jsonResponse } from "../../../../lib/studio/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Giris yapmis mi? Giris yoksa address null doner.
export async function GET(req: Request) {
  const address = await getSessionAddress(req);
  return jsonResponse({ address, isAdmin: isAdminAddress(address) });
}
