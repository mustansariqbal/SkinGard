import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { SkinPref } from "./catalog";
import { SKIN_TYPES } from "./inci";
import { scanStore, useSaved } from "./store";

export function useProductFavourites(
  userId: string | undefined,
  authLoading: boolean,
  source: "catalogue" | "inci",
) {
  const local = useSaved();
  const queryClient = useQueryClient();
  const key = ["customer-favourites", userId, source];
  const query = useQuery({
    queryKey: key,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customer_favourites")
        .select("product_key")
        .eq("user_id", userId!)
        .eq("source", source)
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data.map(({ product_key }) => product_key);
    },
  });
  const mutation = useMutation({
    mutationFn: async ({ product, remove }: { product: string; remove: boolean }) => {
      if (!userId) throw new Error("Sign in to save this product.");
      const request = remove
        ? supabase
            .from("customer_favourites")
            .delete()
            .eq("user_id", userId)
            .eq("source", source)
            .eq("product_key", product)
        : supabase
            .from("customer_favourites")
            .upsert({ user_id: userId, source, product_key: product }, { ignoreDuplicates: true });
      const { error } = await request;
      if (error) throw error;
    },
    onSuccess: (_, { product, remove }) => {
      queryClient.setQueryData<string[]>(key, (saved = []) =>
        remove ? saved.filter((id) => id !== product) : [...new Set([product, ...saved])],
      );
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const saved = userId
    ? (query.data ?? [])
    : local
        .filter((id) => (source === "inci" ? id.startsWith("inci:") : !id.startsWith("inci:")))
        .map((id) => (source === "inci" ? id.slice(5) : id));
  const busy =
    authLoading || (!!userId && (query.isPending || query.isError)) || mutation.isPending;
  return {
    saved,
    busy,
    failed: query.isError || mutation.isError,
    toggle(product: string) {
      if (busy) return;
      if (!userId) {
        scanStore.toggleSaved(source === "inci" ? `inci:${product}` : product);
        return;
      }
      mutation.mutate({ product, remove: saved.includes(product) });
    },
  };
}

export function useRecommendationSkinType(userId: string | undefined, authLoading: boolean) {
  const [guest, setGuest] = useState<SkinPref>();
  const cache = useQueryClient();
  const key = ["customer-skin-type", userId];
  const query = useQuery({
    enabled: !!userId,
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customer_preferences")
        .select("skin_type")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return SKIN_TYPES.find((type) => type === data?.skin_type) ?? null;
    },
  });
  const mutation = useMutation({
    mutationFn: async (type: SkinPref | undefined) => {
      if (!userId) return;
      const { error } = await supabase
        .from("customer_preferences")
        .upsert({ user_id: userId, skin_type: type ?? null });
      if (error) throw error;
    },
    onSuccess: (_, type) => {
      cache.setQueryData(key, type ?? null);
    },
  });
  return {
    skinType: userId ? (query.data ?? undefined) : guest,
    busy: authLoading || (!!userId && query.isPending) || mutation.isPending,
    failed: query.isError || mutation.isError,
    selectSkinType(type: SkinPref | undefined) {
      if (userId) mutation.mutate(type);
      else setGuest(type);
    },
  };
}
