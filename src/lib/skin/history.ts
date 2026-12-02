/**
 * Scan history: signed-in users are stored in Lovable Cloud; guests keep scans
 * on this device only. Anonymised insights are written only with opt-in consent.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
      provider: r.provider as "simulated",
      analyzedAt: r.created_at,
    },
  };
}

export async function saveScan(scan: StoredScan): Promise<string> {
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) {
    scanStore.add(scan);
    return scan.id;
  }
  const { data, error } = await supabase
    .from("scans")
    .insert({
      user_id: user.id,
      overall: scan.result.overall,
      signals: scan.result.signals as unknown as NonNullable<Json>,
      confidence: scan.result.confidence,
      provider: scan.result.provider,
      quality: scan.quality as unknown as Json,
      thumbnail: scan.thumbnail,
    })
    .select("id")
    .single();
  if (error || !data) {
    scanStore.add(scan);
    return scan.id;
  }
  const { data: profile } = await supabase.from("profiles").select("insights_consent").eq("id", user.id).maybeSingle();
  if (profile?.insights_consent) {
    await supabase.from("scan_insights").insert({ overall: scan.result.overall, signals: scan.result.signals as unknown as NonNullable<Json> });
  }
  return data.id;
}

export function useHistory() {
  const { user, loading } = useAuth();
  const local = useScans();
  const q = useQuery({
    queryKey: ["scans", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("scans").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return (data as Row[]).map(fromRow);
    },
  });
  const cloud = q.data ?? [];
  const all = [...cloud, ...local].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { scans: all, loading: loading || (!!user && q.isLoading), signedIn: !!user };
}

export function useDeleteScan() {
  const qc = useQueryClient();
  return async (id: string) => {
    if (scanStore.get(id)) scanStore.remove(id);
    else await supabase.from("scans").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["scans"] });
  };
}

export function useScan(id: string) {
  const { scans, loading } = useHistory();
  return { scan: scans.find((s) => s.id === id) ?? null, loading };
}

export function logProductEvent(productId: string, event: "view" | "save" | "compare" | "click") {
  void supabase.from("product_events").insert({ product_id: productId, event });
}
