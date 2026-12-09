import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { partnerFeed } from "@/lib/partner-feeds/actions";
import { inciCatalogueKey, readInciCatalogue } from "@/lib/skin/inci-catalogue";

const summarySchema = z.object({
  listings: z.number().int(),
  matched: z.number().int(),
  duplicates: z.number().int(),
  unmapped: z.array(
    z.object({
      sku: z.string(),
      title: z.string(),
      quantity: z.number().int().nullable(),
      available_for_sale: z.boolean().nullish(),
      retailer_url: z.string(),
    }),
  ),
});
const providerNames = { amazon: "Amazon", shopify: "Shopify" };

export function PartnerFeedPanel({
  partner,
  operatorId,
}: {
  partner: Tables<"partners">;
  operatorId: string;
}) {
  const cache = useQueryClient();
  const id = partner.id;
  const key = ["cms", "partner-feed", operatorId, id];
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [product, setProduct] = useState("");
  const [recentlyMapped, setRecentlyMapped] = useState<string[]>([]);
  const config = useQuery({
    queryKey: [...key, "configuration"],
    queryFn: () => partnerFeed({ partnerId: id, sync: false }),
  });
  const state = useQuery({
    queryKey: [...key, "summary"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("partner_feed_state")
        .select("provider,last_attempt_at,last_success_at,last_error,summary")
        .eq("partner_id", id)
        .maybeSingle();
      if (error?.code === "PGRST205") return { status: null, summary: null, needsMigration: true };
      if (error) throw error;
      const report = summarySchema.safeParse(data?.summary);
      return { status: data, summary: report.success ? report.data : null, needsMigration: false };
    },
  });
  const catalogue = useQuery({
    queryKey: [...inciCatalogueKey, "published"],
    queryFn: () => readInciCatalogue(true),
    enabled: Boolean(selected),
  });
  const sync = useMutation({
    mutationFn: async () => {
      const result = await partnerFeed({ partnerId: id, sync: true });
      if (result.connection !== "ready" || result.error)
        throw new Error(result.error ?? "The feed connection is unavailable.");
    },
    onSettled: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: ["cms", "partner-inventory"] }),
        cache.invalidateQueries({ queryKey: ["partner-offers"] }),
      ]),
  });
  const summary = state.data?.summary;
  const item = summary?.unmapped.find(({ sku }) => selected === sku);
  const map = useMutation({
    mutationFn: async () => {
      if (!item || !product) throw new Error("Select a listing and a published INCI product.");
      const { error } = await supabase.from("partner_inventory").insert({
        partner_id: id,
        inci_product_id: product,
        sku: item.sku,
        retailer_url: item.retailer_url,
        currency: "GBP",
        listed: Boolean(item.retailer_url),
        quantity: 0,
      });
      if (error)
        throw new Error(
          error.code === "23505"
            ? "This SKU is already mapped. Edit it in Inventory."
            : "Could not link the listing.",
        );
      return item.sku;
    },
    onSuccess: async (sku) => {
      setRecentlyMapped((current) => [...current, sku]);
      setSelected("");
      setProduct("");
      await cache.invalidateQueries({ queryKey: ["cms", "partner-inventory"] });
    },
  });
  const status = state.data?.status;
  const provider = config.data?.provider;
  const lastSuccess = status?.last_success_at;
  const stale = lastSuccess && Date.now() - new Date(lastSuccess).valueOf() >= 2 * 60 * 60 * 1000;
  const shownListings =
    summary?.unmapped.filter(
      (listing) =>
        !recentlyMapped.includes(listing.sku) &&
        `${listing.sku} ${listing.title}`.toLowerCase().includes(search.trim().toLowerCase()),
    ) ?? [];
  return (
    <section className="space-y-3 border-b pb-5" aria-labelledby="automatic-partner-feed">
      <h2 id="automatic-partner-feed" className="font-serif text-2xl">
        Automatic listing and stock sync
      </h2>
      {config.isPending && <p role="status">Checking feed connection…</p>}
      {config.isError && <p role="alert">{config.error.message}</p>}
      {config.data?.connection === "unconfigured" && (
        <p className="text-sm">
          Configure a public Shopify storefront or an authorised merchant feed on the Worker using
          this partner ID <code className="break-all">{id}</code>.
        </p>
      )}
      {config.data?.connection === "database-unconfigured" && (
        <p role="alert">
          The {provider && providerNames[provider]} connection is configured. The Worker database
          credential still needs setup.
        </p>
      )}
      {config.data?.connection === "error" && <p role="alert">{config.data.error}</p>}
      {config.data?.connection === "ready" && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">{provider && providerNames[provider]} feed configured</p>
          <Button
            type="button"
            variant="outline"
            disabled={
              !partner.active || state.isPending || state.data?.needsMigration || sync.isPending
            }
            onClick={() => sync.mutate()}
          >
            {sync.isPending ? "Syncing…" : "Sync now"}
          </Button>
        </div>
      )}
      {state.isError && <p role="alert">Could not load feed history.</p>}
      {state.data?.needsMigration && (
        <p role="status">The partner feed database migration has not been applied.</p>
      )}
      {lastSuccess && (
        <p className="text-sm">Last successful sync {new Date(lastSuccess).toLocaleString()}</p>
      )}
      {stale && (
        <p role="status" className="text-sm">
          Offers are hidden until a fresh stock update succeeds.
        </p>
      )}
      {sync.isError && (
        <p role="alert" className="text-sm">
          {sync.error.message}
        </p>
      )}
      {status?.last_error && !sync.isError && (
        <p role="alert" className="text-sm">
          {status.last_error}
        </p>
      )}
      {summary && (
        <>
          <p className="text-sm">
            {summary.listings} listings fetched · {summary.matched} matched by SKU ·{" "}
            {summary.duplicates} duplicate SKUs skipped
          </p>
          {summary.unmapped.length > 0 && (
            <div className="space-y-2">
              <label className="block max-w-md text-sm">
                Find an unmapped listing
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by SKU or title"
                />
              </label>
              <label className="grid max-w-md gap-1 text-sm">
                Listing to link to a published INCI product
                <select
                  className="rounded border bg-background p-2"
                  value={selected}
                  onChange={(event) => {
                    setSelected(event.target.value);
                    setProduct("");
                    map.reset();
                  }}
                >
                  <option value="">Select a listing</option>
                  {shownListings
                    .slice(0, 30)
                    .map(({ sku, title, quantity, available_for_sale }) => (
                      <option key={sku} value={sku}>
                        {title} · {sku} ·{" "}
                        {quantity === null
                          ? available_for_sale
                            ? "Available to order"
                            : "Unavailable"
                          : `${quantity} in stock`}
                      </option>
                    ))}
                  {item && !shownListings.slice(0, 30).includes(item) && (
                    <option value={item.sku}>
                      {item.title} · {item.sku}
                    </option>
                  )}
                </select>
              </label>
              {shownListings.length > 30 && (
                <p className="text-sm">Search to narrow {shownListings.length} listings.</p>
              )}
            </div>
          )}
          {item && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid max-w-md gap-1 text-sm">
                Published INCI product
                <select
                  className="rounded border bg-background p-2"
                  value={product}
                  onChange={(event) => setProduct(event.target.value)}
                >
                  <option value="">
                    {catalogue.isPending ? "Loading products…" : "Select a verified product"}
                  </option>
                  {catalogue.data?.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.brand} · {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                type="button"
                disabled={!product || map.isPending}
                onClick={() => map.mutate()}
              >
                Link SKU
              </Button>
            </div>
          )}
          {catalogue.isError && <p role="alert">Could not load the published INCI catalogue.</p>}
          {map.isError && (
            <p role="alert" className="text-sm">
              {map.error.message}
            </p>
          )}
          {map.isSuccess && (
            <p role="status" className="text-sm">
              SKU linked. The next successful sync confirms stock.
            </p>
          )}
        </>
      )}
    </section>
  );
}
