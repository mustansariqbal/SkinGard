import { z, ZodError } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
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

export async function syncPartner(partnerId: string, connections = partnerConnections()) {
  const connection = connections[partnerId];
  if (!connection) throw new Error("No server connection is configured for this partner.");
  const started = new Date().toISOString();
  const { data: partner, error: partnerError } = await supabaseAdmin
    .from("partners")
    .select("active")
    .eq("id", partnerId)
    .maybeSingle();
  if (partnerError) throw new Error("Could not check the partner record.");
  if (!partner?.active) throw new Error("Activate the partner before syncing.");

  const snapshot = await loadPartnerListings(connection).then(
    (data) => ({ data, error: null }),
    (error: unknown) => ({ data: null, error: errorSummary(error) }),
  );
  const { error } = await supabaseAdmin.rpc("apply_partner_snapshot", {
    p_partner: partnerId,
    p_provider: connection.provider,
    p_started: started,
    p_rows: snapshot.data?.rows ?? null,
    p_duplicate_count: snapshot.data?.duplicates ?? 0,
    p_error: snapshot.error,
  });
  if (error) throw new Error("Could not save the partner inventory snapshot.");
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
