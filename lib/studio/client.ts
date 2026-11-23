// Tarayici tarafinda Studio API'sini cagiran kucuk yardimcilar.

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; details?: string[] };

export type Session = { address: string | null; isAdmin: boolean };

async function request<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: { "content-type": "application/json" },
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as {
      error?: unknown;
      details?: unknown;
    };
    if (!res.ok) {
      return {
        ok: false,
        error: typeof json.error === "string" ? json.error : "Something went wrong.",
        details: Array.isArray(json.details)
          ? json.details.filter((d): d is string => typeof d === "string")
          : undefined,
      };
    }
    return { ok: true, data: json as T };
  } catch {
    return { ok: false, error: "Network error. Please try again." };
  }
}

export function apiGet<T>(url: string): Promise<ApiResult<T>> {
  return request<T>(url);
}

export function apiPost<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  return request<T>(url, { method: "POST", body: JSON.stringify(body) });
}

// Cuzdan hatalarini (ozellikle "kullanici reddetti") sade bir metne cevirir.
export function walletErrorText(error: unknown): string {
  const text =
    error instanceof Error
      ? "shortMessage" in error && typeof error.shortMessage === "string"
        ? error.shortMessage
        : error.message
      : String(error);
  if (/reject|denied|cancel/i.test(text)) return "You rejected the request in your wallet. Nothing was sent.";
  return text.length > 200 ? text.slice(0, 200) + "..." : text;
}
