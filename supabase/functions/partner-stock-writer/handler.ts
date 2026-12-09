const secretPattern = /^[a-f0-9]{64}$/;
const partnerPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const sizeLimit = 2_000_000;

type EdgeSettings = (name: string) => string | undefined;

async function secretsMatch(expected: string, actual: string) {
  const bytes = new TextEncoder();
  const [a, b] = await Promise.all(
    [expected, actual].map((value) => crypto.subtle.digest("SHA-256", bytes.encode(value))),
  );
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}

async function readSnapshot(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  while (true) {
    const part = await reader.read();
    if (part.done) return JSON.parse(body + decoder.decode()) as Record<string, unknown> | null;
    size += part.value.byteLength;
    if (size > sizeLimit) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(part.value, { stream: true });
  }
}

const check = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function handlePartnerSnapshot(
  request: Request,
  setting: EdgeSettings,
  send: typeof fetch = fetch,
) {
  if (request.method !== "POST") return check(405);
  const sharedSecret = setting("PARTNER_STOCK_WRITER_TOKEN");
  const provided = request.headers.get("x-partner-writer-token") ?? "";
  if (!sharedSecret || !secretPattern.test(sharedSecret)) return check(503);
  if (!secretPattern.test(provided) || !(await secretsMatch(sharedSecret, provided)))
    return check(401);

  const payload = await readSnapshot(request).catch(() => null);
  if (!payload || Array.isArray(payload)) return check(400);
  const { p_partner, p_provider, p_started, p_rows, p_duplicate_count, p_error } = payload;
  if (
    typeof p_partner !== "string" ||
    !partnerPattern.test(p_partner) ||
    (p_provider !== "amazon" && p_provider !== "shopify") ||
    typeof p_started !== "string" ||
    !Number.isFinite(Date.parse(p_started)) ||
    Math.abs(Date.now() - Date.parse(p_started)) > 20 * 60 * 1000 ||
    (p_rows !== null && (!Array.isArray(p_rows) || p_rows.length > 2000)) ||
    typeof p_duplicate_count !== "number" ||
    !Number.isInteger(p_duplicate_count) ||
    p_duplicate_count < 0 ||
    p_duplicate_count > 2000 ||
    (p_rows === null ? typeof p_error !== "string" || p_error.length > 250 : p_error !== null)
  )
    return check(400);
  const allowed = new Set(
    setting("PARTNER_STOCK_WRITER_ALLOWLIST")
      ?.split(",")
      .map((id) => id.trim()),
  );
  if (!allowed.has(`${p_provider}:${p_partner}`)) return check(403);

  const base = setting("SUPABASE_URL");
  const key = setting("SUPABASE_SERVICE_ROLE_KEY");
  if (!base || !key) return check(503);
  const headers = new Headers({ apikey: key, "Content-Type": "application/json" });
  if (!key.startsWith("sb_secret_")) headers.set("Authorization", `Bearer ${key}`);
  try {
    const response = await send(new URL("/rest/v1/rpc/apply_partner_snapshot", base), {
      method: "POST",
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        p_partner,
        p_provider,
        p_started,
        p_rows,
        p_duplicate_count,
        p_error,
      }),
    });
    return check(response.ok ? 204 : 502);
  } catch {
    return check(502);
  }
}
