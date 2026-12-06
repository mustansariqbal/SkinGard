/**
 * Scan history: signed-in users are stored in Lovable Cloud; guests keep scans
 * on this device only. Anonymised insights are written only with opt-in consent.
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import type { Json } from "@/integrations/supabase/types";
import { scanStore, useScans, type StoredScan } from "./store";
import type { SignalKey } from "./signals";
import { useAuth } from "@/hooks/use-auth";

type Row = {
  id: string;
  created_at: string;
  overall: number;
  signals: Json;
  confidence: string;
  provider: string;
  quality: Json | null;
  thumbnail: string | null;
};

function fromRow(r: Row): StoredScan {
  return {
    id: r.id,
    createdAt: r.created_at,
    thumbnail: r.thumbnail ?? "",
    quality: r.quality as unknown as StoredScan["quality"],
    result: {
      overall: r.overall,
      signals: r.signals as unknown as Record<SignalKey, number>,
      confidence: r.confidence as StoredScan["result"]["confidence"],
      provider: r.provider as StoredScan["result"]["provider"],
      analyzedAt: r.created_at,
    },
  };
}

async function signedInUserId() {
  if (!isCloudConfigured()) return undefined;
  const { data, error } = await supabase.auth.getUser();
  if (error && !isAuthSessionMissingError(error)) throw new Error("Could not verify your sign-in.");
  return data.user?.id;
}

async function insertAccountScan(scan: StoredScan, userId: string) {
  const { data, error } = await supabase
    .from("scans")
    .insert({
      id: scan.id,
      user_id: userId,
      created_at: scan.createdAt,
      overall: scan.result.overall,
      signals: scan.result.signals as unknown as NonNullable<Json>,
      confidence: scan.result.confidence,
      provider: scan.result.provider,
      quality: scan.quality as unknown as Json,
      thumbnail: scan.thumbnail,
    })
    .select("id")
    .single();
  if (!error && data) return { id: data.id, inserted: true };
  if (error?.code === "23505") {
    const { data: existing } = await supabase
      .from("scans")
      .select("id")
      .eq("user_id", userId)
      .eq("id", scan.id)
      .maybeSingle();
    if (existing) return { id: existing.id, inserted: false };
  }
  throw new Error("Could not confirm the scan was saved to your account.");
}

export async function saveScan(
  scan: StoredScan,
  queryClient: QueryClient,
  expectedUserId?: string | null,
): Promise<string> {
  const userId = await signedInUserId();
  if (expectedUserId !== undefined && (userId ?? null) !== expectedUserId) {
    throw new Error("Your sign-in changed. Sign in again before saving the scan.");
  }
  if (!userId) {
    scanStore.add(scan);
    return scan.id;
  }
  const { id, inserted } = await insertAccountScan(scan, userId);
  await queryClient.invalidateQueries({ queryKey: ["scans", userId] });
  if (inserted && scan.result.provider === "api")
    void recordOptedInInsight(userId, scan).catch(() => {
      // Optional sharing must not turn a saved scan into a failed scan.
    });
  return id;
}

export function useMoveDeviceScans() {
  const { user } = useAuth();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!user || (await signedInUserId()) !== user.id)
        throw new Error("Sign in again to move scans.");
      let moved = 0;
      try {
        for (const scan of scanStore.list()) {
          await insertAccountScan(scan, user.id);
          scanStore.remove(scan.id);
          moved++;
        }
        return moved;
      } finally {
        await client.invalidateQueries({ queryKey: ["scans", user.id] });
      }
    },
  });
}

async function recordOptedInInsight(userId: string, scan: StoredScan) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("insights_consent")
    .eq("id", userId)
    .maybeSingle();
  if (!profile?.insights_consent) return;
  await supabase.from("scan_insights").insert({
    overall: scan.result.overall,
    signals: scan.result.signals as unknown as NonNullable<Json>,
  });
}

export function useHistory() {
  const { user, loading } = useAuth();
  const local = useScans();
  const q = useQuery({
    queryKey: ["scans", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const scans: Row[] = [];
      const batchSize = 100;
      for (let offset = 0; ; offset += batchSize) {
        const { data, error } = await supabase
          .from("scans")
          .select("*")
          .eq("user_id", user!.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + batchSize - 1);
        if (error) throw error;
        scans.push(...data);
        if (data.length < batchSize) return scans.map(fromRow);
      }
    },
  });
  const all = (loading ? [] : user ? (q.data ?? []) : local)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    scans: all,
    deviceScanCount: local.length,
    loading: loading || (!!user && q.isLoading),
    refreshing: q.isFetching,
    error: q.isError,
    signedIn: !!user,
    userId: user?.id,
    authLoading: loading,
  };
}

export function useDeleteScan() {
  const qc = useQueryClient();
  const { user, loading } = useAuth();
  return async (id: string) => {
    if (!loading && !user && scanStore.get(id)) {
      scanStore.remove(id);
      return;
    }
    const { data, error } = await supabase
      .from("scans")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error || !data) throw new Error("Could not confirm the scan was deleted.");
    qc.setQueriesData<StoredScan[]>({ queryKey: ["scans"] }, (scans) =>
      scans?.filter((scan) => scan.id !== id),
    );
    await qc.invalidateQueries({ queryKey: ["scans"] });
  };
}

export function useScan(id: string) {
  const { scans, loading, refreshing, error } = useHistory();
  const scan = scans.find((s) => s.id === id) ?? null;
  return { scan, loading: !scan && (loading || refreshing), error };
}

export function logProductEvent(productId: string, event: "view" | "save" | "compare" | "click") {
  if (!isCloudConfigured()) return;
  void supabase
    .from("product_events")
    .insert({ product_id: productId, event })
    .then(undefined, () => {});
}
