import { createClient, processLock, type User, type SupabaseClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { z } from "zod";
import type { Database } from "../../../src/integrations/supabase/types";
import type { NativeAnalysisResult } from "../../../src/lib/skin/mobile-analysis-contract";

export const site = "https://www.skingrad.com";
type Backend = SupabaseClient<Database>;
export type ScanRow = Database["public"]["Tables"]["scans"]["Row"];
const configSchema = z.object({ url: z.string().url(), publishableKey: z.string().min(15) });
const cryptoOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
let client: Promise<Backend> | undefined;

async function configure() {
  const local = configSchema.safeParse({
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  const config = local.success
    ? local.data
    : await (async () => {
        const response = await fetch(`${site}/api/mobile-config`, {
          signal: AbortSignal.timeout(12_000),
        });
        if (!response.ok) throw new Error("Mobile sign-in is unavailable. Try again.");
        return configSchema.parse(await response.json());
      })();
  if (new URL(config.url).protocol !== "https:" || config.publishableKey.startsWith("sb_secret_")) {
    throw new Error("Mobile database configuration is invalid.");
  }
  return createClient<Database>(config.url, config.publishableKey, {
    auth: {
      storage: {
        getItem: (key) => SecureStore.getItemAsync(key, cryptoOptions),
        setItem: (key, value) => SecureStore.setItemAsync(key, value, cryptoOptions),
        removeItem: (key) => SecureStore.deleteItemAsync(key, cryptoOptions),
      },
      flowType: "pkce",
      persistSession: true,
      detectSessionInUrl: false,
      autoRefreshToken: true,
      lock: processLock,
    },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
        if (
          config.publishableKey.startsWith("sb_publishable_") &&
          headers.get("Authorization") === `Bearer ${config.publishableKey}`
        )
          headers.delete("Authorization");
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export function getBackend() {
  client ??= configure().catch((error: unknown) => {
    client = undefined;
    throw error;
  });
  return client;
}

export async function verifiedOwner(backend: Backend, expected?: string): Promise<User> {
  const { data, error } = await backend.auth.getUser();
  const user = data.user;
  if (error || !user || user.is_anonymous || (expected !== undefined && user.id !== expected)) {
    throw new Error("Sign in with the account that started this scan.");
  }
  return user;
}

export async function saveNativeScan(
  result: NativeAnalysisResult,
  userId: string,
  sharePhoto: boolean,
) {
  const backend = await getBackend();
  await verifiedOwner(backend, userId);
  const { data, error } = await backend
    .from("scans")
    .insert({
      id: result.id,
      user_id: userId,
      created_at: result.analyzedAt,
      overall: result.overall,
      signals: result.signals,
      confidence: result.confidence,
      provider: "on-device",
      quality: { ...result.quality, evidence: result.evidence, report_photo_shared: sharePhoto },
      thumbnail: result.photo,
    })
    .select("*")
    .single();
  if (data && !error) return data as ScanRow;
  if (error?.code === "23505") {
    const existing = await backend
      .from("scans")
      .select("*")
      .eq("user_id", userId)
      .eq("id", result.id)
      .maybeSingle();
    if (!existing.error && existing.data) return existing.data as ScanRow;
  }
  throw new Error(
    "The report has not been confirmed as saved. Check your connection and try again.",
  );
}

export async function accountScans(userId: string, offset: number) {
  const backend = await getBackend();
  const { data, error } = await backend
    .from("scans")
    .select("*")
    .eq("user_id", userId)
    .in("provider", ["on-device", "api"])
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + 19);
  if (error) throw new Error("Could not load your scan history.");
  return data as ScanRow[];
}

export async function publishedProducts() {
  const backend = await getBackend();
  const { data, error } = await backend.from("inci_products").select("*").eq("status", "published");
  if (error) throw new Error("Ingredient suggestions are unavailable. Try reloading the report.");
  return data;
}
