import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function ResearchPreference({ userId }: { userId: string }) {
  const client = useQueryClient();
  const key = ["research-preference", userId] as const;
  const preference = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("insights_consent").eq("id", userId).single();
      if (error) throw error;
      return data.insights_consent;
    },
  });
  const change = useMutation({
    mutationFn: async (optIn: boolean) => {
      const { data, error } = await supabase.from("profiles").update({ insights_consent: optIn })
        .eq("id", userId).select("insights_consent").single();
      if (error) throw error;
      return data.insights_consent;
    },
    onSuccess: (optIn) => client.setQueryData(key, optIn),
  });
  return (
    <section className="mt-6 rounded-lg border bg-card p-4">
      <h2 className="font-serif text-2xl">Research preference</h2>
      <label className="mt-3 flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-1 accent-primary" checked={preference.data ?? false}
          disabled={!preference.isSuccess || change.isPending} onChange={(event) => change.mutate(event.target.checked)} />
        Contribute future texture and tone scores to anonymous research totals
      </label>
      <p className="mt-2 text-sm text-muted-foreground">
        Contributions are counted in score bands without photos, individual scores, account IDs or dates. You can stop future contributions here.
      </p>
      {preference.isError && <p className="mt-2 text-sm text-destructive" role="alert">Could not load your research preference.</p>}
      {change.isError && <p className="mt-2 text-sm text-destructive" role="alert">Could not save your research preference. Try again.</p>}
      {change.isSuccess && <p className="mt-2 text-sm" role="status">Research preference saved.</p>}
    </section>
  );
}
