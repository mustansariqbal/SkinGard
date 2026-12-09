import { z, ZodError } from "zod";
import { feedConnection, loadPartnerListings } from "./providers.server";

const connectionsSchema = z
  .record(z.string().uuid(), feedConnection)
  .refine((connections) => Object.keys(connections).length <= 4);

export function partnerConnections(raw = process.env["PARTNER_FEED_CONNECTIONS"]) {
  if (!raw) return {};
  try {
    return connectionsSchema.parse(JSON.parse(raw));
  } catch {
    throw new Error("Partner connections are misconfigured in the server environment.");
  }
}

function errorSummary(error: unknown) {
  if (error instanceof ZodError) return "The provider returned an unexpected response.";
  if (error instanceof Error && /^(Shopify |Amazon |The partner )/.test(error.message))
    return error.message;
  return "The provider did not complete the sync.";
}

function writerSettings() {
  const base = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  const apiKey =
    process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  const secret = process.env["PARTNER_STOCK_WRITER_TOKEN"];
  if (!base || !apiKey || !secret || !/^[a-f0-9]{64}$/.test(secret)) return null;
  const headers = new Headers({
    "Content-Type": "application/json",
    apikey: apiKey,
    "x-partner-writer-token": secret,
  });
  if (!apiKey.startsWith("sb_publishable_")) headers.set("Authorization", `Bearer ${apiKey}`);
  return { endpoint: new URL("/rest/v1/rpc/submit_partner_stock_snapshot", base), secret, headers };
}

export function partnerWriterConfigured() {
  return Boolean(writerSettings());
}

export async function syncPartner(partnerId: string, connections = partnerConnections()) {
  const connection = connections[partnerId];
  if (!connection) throw new Error("No server connection is configured for this partner.");
  const writer = writerSettings();
  if (!writer) throw new Error("Configure the inventory writer before syncing.");
  const started = new Date().toISOString();

  const snapshot = await loadPartnerListings(connection).then(
    (data) => ({ data, error: null }),
    (error: unknown) => ({ data: null, error: errorSummary(error) }),
  );
  const response = await fetch(writer.endpoint, {
    method: "POST",
    headers: writer.headers,
    body: JSON.stringify({
      p_partner: partnerId,
      p_provider: connection.provider,
      p_started: started,
      p_rows: snapshot.data?.rows ?? null,
      p_duplicate_count: snapshot.data?.duplicates ?? 0,
      p_error: snapshot.error,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (response?.status !== 204) {
    if (response?.status === 401 || response?.status === 403) {
      throw new Error(
        "The inventory writer did not authorise this partner. Check the token and allowlist.",
      );
    }
    throw new Error("Could not save the partner inventory snapshot.");
  }
  return { error: snapshot.error };
}

export async function scheduledPartnerSync(scheduledTime: number, secret?: string) {
  const connections = partnerConnections(secret);
  const ids = Object.keys(connections).sort();
  if (ids.length === 0) return;
  // One partner per invocation keeps vendor and Worker request budgets bounded.
  const id = ids[Math.floor(scheduledTime / (15 * 60 * 1000)) % ids.length];
  const result = await syncPartner(id, connections);
  if (result.error) throw new Error(result.error);
}
