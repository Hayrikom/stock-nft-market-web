import { MAX_BODY_BYTES } from "./config";

export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers },
  });
}

export function errorResponse(status: number, message: string): Response {
  return jsonResponse({ error: message }, status);
}

// Istek govdesini okur. Cok buyukse ya da gecerli JSON degilse null doner.
// maxBytes: izin listesi gibi buyuk govdeler icin daha yuksek sinir verilebilir.
export async function readJsonBody(req: Request, maxBytes: number = MAX_BODY_BYTES): Promise<unknown | null> {
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
