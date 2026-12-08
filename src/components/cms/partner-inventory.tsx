import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  CURRENCIES,
  INVENTORY_COLUMNS,
  ORDER_COLUMNS,
  formatAmount,
  inventorySchema,
  parsePartnerImport,
  partnerSchema,
  type ImportKind,
  type InventoryInput,
} from "@/lib/cms/operations/partner-data";
import { inciCatalogueKey, readInciCatalogue } from "@/lib/skin/inci-catalogue";
import {
  inciPriorities,
  inciSourceUrl,
  rankInciProducts,
  SKIN_TYPES,
  splitInci,
  type InciProduct,
} from "@/lib/skin/inci";
import { SIGNALS, SIGNAL_MAP, type SignalKey } from "@/lib/skin/signals";
import { useCustomerAccess } from "./customer-accounts";
import { PartnerFeedPanel } from "./partner-feed-panel";

type Partner = Tables<"partners">;
type Listing = Tables<"partner_inventory">;
const cardStyle = "mt-4 space-y-4 rounded-xl border bg-card p-4 sm:p-6";
const selectStyle = "w-full rounded-md border bg-background px-3 py-2 text-sm";
const partnersKey = ["cms", "partners"];
const inventoryKey = ["cms", "partner-inventory"];
const importKey = ["cms", "partner-imports"];
const PAGE_SIZE = 30;
const newPartner = { name: "", platform: "", website_url: "", active: true };
const newListing: InventoryInput = {
  sku: "",
  inci_product_id: "",
  quantity: "",
  price_minor: "",
  currency: "GBP",
  retailer_url: "",
  listed: "false",
};

export function PartnerInventory({ operatorId }: { operatorId: string }) {
  const [selected, setSelected] = useState("");
  const partners = useQuery({
    queryKey: [...partnersKey, operatorId],
    queryFn: async () => {
      const { data, error } = await supabase.from("partners").select("*").order("name").limit(1000);
      if (error) throw error;
      return data;
    },
  });
  const partner = partners.data?.find(({ id }) => id === selected);
  return (
    <>
      <h1 className="font-serif text-4xl">Partner inventory</h1>
      <label className="mt-5 grid max-w-md gap-2 text-sm font-medium">
        Partner
        <select
          className={selectStyle}
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
          disabled={partners.isPending || partners.isError}
        >
          <option value="">Add a partner</option>
          {partners.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.active ? "" : " (inactive)"}
            </option>
          ))}
        </select>
      </label>
      {partners.isPending && (
        <p role="status" className="mt-3 text-sm">
          Loading partners…
        </p>
      )}
      {partners.isError && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Could not load partners. Refresh to try again.
        </p>
      )}
      {partners.isSuccess && (
        <Tabs
          key={partner?.id ?? "new"}
          defaultValue={partner ? "inventory" : "profile"}
          className="mt-5"
        >
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="profile">Partner details</TabsTrigger>
            <TabsTrigger value="inventory" disabled={!partner}>
              Inventory
            </TabsTrigger>
            <TabsTrigger value="integrations" disabled={!partner}>
              Integrations
            </TabsTrigger>
          </TabsList>
          <TabsContent value="profile" className={cardStyle}>
            <PartnerEditor partner={partner} onSave={setSelected} />
          </TabsContent>
          {partner && (
            <TabsContent value="inventory">
              <InventoryEditor partner={partner} operatorId={operatorId} />
            </TabsContent>
          )}
          {partner && (
            <TabsContent value="integrations" className={cardStyle}>
              <PartnerFeedPanel partner={partner} operatorId={operatorId} />
              <PartnerImports partner={partner} operatorId={operatorId} />
            </TabsContent>
          )}
        </Tabs>
      )}
    </>
  );
}

function PartnerEditor({ partner, onSave }: { partner?: Partner; onSave: (id: string) => void }) {
  const cache = useQueryClient();
  const [value, setValue] = useState(
    partner
      ? {
          name: partner.name,
          platform: partner.platform,
          website_url: partner.website_url,
          active: partner.active,
        }
      : newPartner,
  );
  const [message, setMessage] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      const parsed = partnerSchema.safeParse(value);
      if (!parsed.success)
        throw new Error(
          parsed.error.issues.map((issue) => `${issue.path[0]}: ${issue.message}`).join(" "),
        );
      const query = partner
        ? supabase.from("partners").update(parsed.data).eq("id", partner.id)
        : supabase.from("partners").insert(parsed.data);
      const { data, error } = await query.select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (id) => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: partnersKey }),
        cache.invalidateQueries({ queryKey: ["partner-offers"] }),
      ]);
      setMessage("Partner saved.");
      onSave(id);
    },
    onError: (error) => setMessage(error.message || "Could not save the partner."),
  });
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setMessage("");
        save.mutate();
      }}
    >
      <h2 className="font-serif text-2xl">{partner ? "Partner details" : "New partner"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Partner name"
          value={value.name}
          onChange={(name) => setValue({ ...value, name })}
          max={140}
        />
        <TextField
          label="Source platform"
          value={value.platform}
          onChange={(platform) => setValue({ ...value, platform })}
          placeholder="e.g. Shopify, distributor, retail POS"
          max={100}
        />
        <TextField
          label="Website URL"
          value={value.website_url}
          onChange={(website_url) => setValue({ ...value, website_url })}
          max={2048}
          placeholder="https://"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={value.active}
            onChange={(event) => setValue({ ...value, active: event.target.checked })}
          />{" "}
          Active partner
        </label>
      </div>
      <Button type="submit" disabled={save.isPending}>
        {save.isPending ? "Saving…" : "Save partner"}
      </Button>
      <p role={save.isError ? "alert" : "status"} className="text-sm">
        {message}
      </p>
    </form>
  );
}

function InventoryEditor({ partner, operatorId }: { partner: Partner; operatorId: string }) {
  const cache = useQueryClient();
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Listing>();
  const [value, setValue] = useState<InventoryInput>(newListing);
  const [message, setMessage] = useState("");
  const [skuInput, setSkuInput] = useState("");
  const [skuQuery, setSkuQuery] = useState("");
  const catalogue = useQuery({
    queryKey: [...inciCatalogueKey, "admin", operatorId],
    queryFn: () => readInciCatalogue(false),
  });
  const inventory = useQuery({
    queryKey: [...inventoryKey, operatorId, partner.id, page, skuQuery],
    queryFn: async () => {
      const query = supabase.from("partner_inventory").select("*").eq("partner_id", partner.id);
      if (skuQuery) query.ilike("sku", `%${skuQuery.replace(/[\\%_]/g, "\\$&")}%`);
      const { data, error } = await query
        .order("sku")
        .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
      if (error) throw error;
      return data;
    },
  });
  const chosen = catalogue.data?.find(({ id }) => id === value.inci_product_id);
  const save = useMutation({
    mutationFn: async () => {
      const parsed = inventorySchema.safeParse(value);
      if (!parsed.success)
        throw new Error(
          parsed.error.issues.map((issue) => `${issue.path[0]}: ${issue.message}`).join(" "),
        );
      if (parsed.data.listed && (!parsed.data.retailer_url || chosen?.status !== "published")) {
        throw new Error(
          "A public listing needs a retailer URL and a published INCI catalogue product.",
        );
      }
      const query = editing
        ? supabase
            .from("partner_inventory")
            .update({ ...parsed.data, updated_at: new Date().toISOString() })
            .eq("id", editing.id)
            .eq("partner_id", partner.id)
        : supabase.from("partner_inventory").insert({ ...parsed.data, partner_id: partner.id });
      const { data, error } = await query.select("*").single();
      if (error) throw error;
      return data;
    },
    onSuccess: async (listing) => {
      setEditing(listing);
      setMessage("Inventory listing saved.");
      await Promise.all([
        cache.invalidateQueries({ queryKey: inventoryKey }),
        cache.invalidateQueries({ queryKey: ["partner-offers"] }),
      ]);
    },
    onError: (error) => setMessage(error.message || "Could not save this inventory listing."),
  });
  const select = (listing?: Listing) => {
    setEditing(listing);
    setMessage("");
    setValue(
      listing
        ? {
            sku: listing.sku,
            inci_product_id: listing.inci_product_id,
            quantity: listing.quantity?.toString() ?? "",
            price_minor: listing.price_minor?.toString() ?? "",
            currency: CURRENCIES.find((currency) => currency === listing.currency) ?? "GBP",
            retailer_url: listing.retailer_url,
            listed: listing.listed ? "true" : "false",
          }
        : newListing,
    );
  };
  return (
    <>
      <section className={cardStyle}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl">Listings for {partner.name}</h2>
          <Button
            type="button"
            variant="outline"
            onClick={() => select()}
            disabled={save.isPending}
          >
            New listing
          </Button>
        </div>
        <form
          className="flex max-w-sm items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(0);
            setSkuQuery(skuInput.trim());
          }}
        >
          <label className="grid flex-1 gap-2 text-sm">
            Find a SKU
            <Input
              value={skuInput}
              onChange={(event) => setSkuInput(event.target.value)}
              maxLength={100}
            />
          </label>
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
        {inventory.isPending && (
          <p role="status" className="text-sm">
            Loading inventory…
          </p>
        )}
        {inventory.isError && (
          <p role="alert" className="text-sm text-destructive">
            Could not load inventory.
          </p>
        )}
        {inventory.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">No matching inventory listings.</p>
        )}
        {!!inventory.data?.length && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="p-2">Product</th>
                  <th className="p-2">SKU</th>
                  <th className="p-2">Availability</th>
                  <th className="p-2">Listing</th>
                  <th className="p-2">Price</th>
                  <th className="p-2">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {inventory.data.slice(0, PAGE_SIZE).map((listing) => (
                  <tr key={listing.id}>
                    <td className="p-2">
                      {catalogue.data?.find(({ id }) => id === listing.inci_product_id)?.name ??
                        "Catalogue product"}
                    </td>
                    <td className="p-2 font-mono">{listing.sku}</td>
                    <td className="p-2">{availability(listing.quantity)}</td>
                    <td className="p-2">{listing.listed ? "Listed" : "Unlisted"}</td>
                    <td className="p-2">
                      {listing.price_minor === null
                        ? "—"
                        : formatAmount(listing.price_minor, listing.currency)}
                    </td>
                    <td className="p-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={save.isPending}
                        aria-label={`Edit ${listing.sku}`}
                        onClick={() => select(listing)}
                      >
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(page > 0 || (inventory.data?.length ?? 0) > PAGE_SIZE) && (
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={(inventory.data?.length ?? 0) <= PAGE_SIZE}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </section>
      <form
        className={cardStyle}
        onSubmit={(event) => {
          event.preventDefault();
          setMessage("");
          save.mutate();
        }}
      >
        <h2 className="font-serif text-2xl">{editing ? `Edit ${editing.sku}` : "New listing"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Partner SKU"
            value={value.sku}
            onChange={(sku) => setValue({ ...value, sku })}
            max={100}
            disabled={!!editing}
          />
          <label className="grid gap-2 text-sm font-medium">
            INCI catalogue product
            <select
              className={selectStyle}
              value={value.inci_product_id}
              onChange={(event) => setValue({ ...value, inci_product_id: event.target.value })}
            >
              <option value="">Choose a product</option>
              {catalogue.data?.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.brand} · {product.name} · {product.market} · {product.status}
                </option>
              ))}
            </select>
          </label>
          <TextField
            label="Stock quantity"
            value={value.quantity}
            onChange={(quantity) => setValue({ ...value, quantity })}
            numeric
            placeholder="Leave blank if unknown"
          />
          <TextField
            label="Price in minor units"
            value={value.price_minor}
            onChange={(price_minor) => setValue({ ...value, price_minor })}
            numeric
            placeholder="1299 = £12.99 in GBP"
          />
          <label className="grid gap-2 text-sm font-medium">
            Currency
            <select
              className={selectStyle}
              value={value.currency}
              onChange={(event) => {
                const currency = CURRENCIES.find((item) => item === event.target.value);
                if (currency) setValue({ ...value, currency });
              }}
            >
              {CURRENCIES.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          </label>
          <TextField
            label="Retailer product URL"
            value={value.retailer_url}
            onChange={(retailer_url) => setValue({ ...value, retailer_url })}
            max={2048}
            placeholder="https://"
          />
        </div>
        {catalogue.isError && (
          <p role="alert" className="text-sm text-destructive">
            Could not load the INCI catalogue.
          </p>
        )}
        {catalogue.data?.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Add the product and its label in Ingredient catalogue before creating a listing.
          </p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={value.listed === "true"}
            onChange={(event) =>
              setValue({ ...value, listed: event.target.checked ? "true" : "false" })
            }
          />{" "}
          List this offer on SkinGrad
        </label>
        <p className="text-xs text-muted-foreground">
          A listed offer appears with recommendations when the partner is active, the ingredient
          label is published, a retailer URL is set and stock is above zero.
        </p>
        <Button type="submit" disabled={save.isPending || !value.inci_product_id}>
          {save.isPending ? "Saving…" : "Save listing"}
        </Button>
        <p role={save.isError ? "alert" : "status"} className="text-sm">
          {message}
        </p>
      </form>
      {chosen && <IngredientBenefits key={chosen.id} product={chosen} />}
    </>
  );
}

function PartnerImports({ partner, operatorId }: { partner: Partner; operatorId: string }) {
  const cache = useQueryClient();
  const permission = useCustomerAccess(operatorId);
  const [kind, setKind] = useState<ImportKind>("inventory");
  const [file, setFile] = useState<File>();
  const [message, setMessage] = useState("");
  const history = useQuery({
    queryKey: [...importKey, operatorId, partner.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("partner_import_runs")
        .select("id, kind, row_count, created_at")
        .eq("partner_id", partner.id)
        .order("created_at", { ascending: false })
        .limit(25);
      if (error) throw error;
      return data;
    },
  });
  const catalogue = useQuery({
    queryKey: [...inciCatalogueKey, "admin", operatorId],
    queryFn: () => readInciCatalogue(false),
    enabled: kind === "inventory",
  });
  const importer = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose a CSV file.");
      if (file.size > 500000) throw new Error("Choose a CSV file under 500 KB.");
      const rows = parsePartnerImport(await file.text(), kind);
      if (kind === "inventory") {
        const labels = new Map(catalogue.data?.map((product) => [product.id, product]));
        for (const item of rows)
          if ("inci_product_id" in item) {
            const label = labels.get(item.inci_product_id);
            if (!label) throw new Error(`SKU ${item.sku} references an unknown INCI catalogue ID.`);
            if (item.listed && (!item.retailer_url || label.status !== "published")) {
              throw new Error(
                `SKU ${item.sku} needs a retailer URL and a published INCI product before it can be listed.`,
              );
            }
          }
      }
      const rpc =
        kind === "inventory" ? "cms_import_partner_inventory" : "cms_import_partner_purchases";
      const { data, error } = await supabase.rpc(rpc, { partner: partner.id, rows });
      if (error) throw error;
      return data;
    },
    onSuccess: async (count) => {
      setFile(undefined);
      setMessage(`Imported ${count} ${kind === "inventory" ? "inventory" : "purchase"} rows.`);
      await Promise.all([
        cache.invalidateQueries({ queryKey: inventoryKey }),
        cache.invalidateQueries({ queryKey: importKey }),
        cache.invalidateQueries({ queryKey: ["partner-offers"] }),
        cache.invalidateQueries({ queryKey: ["cms-customer-purchases"] }),
      ]);
    },
    onError: (error) => setMessage(error.message || "Could not complete the import."),
  });
  const columns = kind === "inventory" ? INVENTORY_COLUMNS : ORDER_COLUMNS;
  return (
    <>
      <h2 className="font-serif text-2xl">CSV integrations</h2>
      <p className="text-sm text-muted-foreground">
        Use a prepared inventory or purchase export from {partner.platform || partner.name}. Imports
        update existing SKUs or order lines using their partner references.
      </p>
      <label className="grid max-w-sm gap-2 text-sm font-medium">
        Import type
        <select
          className={selectStyle}
          value={kind}
          disabled={importer.isPending}
          onChange={(event) => {
            setKind(event.target.value === "orders" ? "orders" : "inventory");
            setFile(undefined);
            setMessage("");
          }}
        >
          <option value="inventory">Inventory and stock</option>
          <option value="orders">Customer purchases</option>
        </select>
      </label>
      {kind === "orders" && (
        <p className="text-sm text-muted-foreground">
          Use real order records, with a SkinGrad user ID and an existing partner SKU on each line.
          The purchase date must be ISO 8601 with a time zone. Customer data access is required for
          this import.
        </p>
      )}
      {kind === "inventory" && (
        <p className="text-sm text-muted-foreground">
          Use the INCI catalogue ID for each product. Set listed to true or false, and leave
          quantity blank if stock is unknown.
        </p>
      )}
      <details className="space-y-2 text-sm">
        <summary className="cursor-pointer font-medium">CSV template and field names</summary>
        <code className="block break-all rounded bg-muted p-3 text-xs">{columns.join(",")}</code>
        <Button
          variant="outline"
          size="sm"
          type="button"
          onClick={() => downloadCsv(`skingrad-${kind}-template.csv`, columns.join(",") + "\n")}
        >
          Download template
        </Button>
        {kind === "inventory" && catalogue.data && (
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => {
              const headings = ["inci_product_id", "brand", "name", "market", "status"];
              const cells = catalogue.data.map((p) =>
                [p.id, p.brand, p.name, p.market, p.status].map(csvCell).join(","),
              );
              downloadCsv("skingrad-catalogue-ids.csv", [headings.join(","), ...cells].join("\n"));
            }}
          >
            Download INCI catalogue IDs
          </Button>
        )}
      </details>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setMessage("");
          importer.mutate();
        }}
      >
        <label className="grid max-w-sm gap-2 text-sm font-medium">
          CSV file
          <Input
            key={kind}
            type="file"
            accept=".csv,text/csv"
            disabled={importer.isPending || (kind === "orders" && permission.data !== true)}
            onChange={(event) => {
              setFile(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
        </label>
        <Button
          type="submit"
          disabled={
            !file ||
            importer.isPending ||
            (kind === "orders" ? permission.data !== true : !catalogue.isSuccess)
          }
        >
          {importer.isPending ? "Importing…" : "Import CSV"}
        </Button>
      </form>
      {file && <p className="text-xs text-muted-foreground">{file.name}</p>}
      <p role={importer.isError ? "alert" : "status"} className="text-sm">
        {message}
      </p>
      <h3 className="text-sm font-semibold">Recent imports</h3>
      {history.isPending && (
        <p className="text-sm text-muted-foreground">Loading import history…</p>
      )}
      {history.isError && (
        <p role="alert" className="text-sm text-destructive">
          Could not load import history.
        </p>
      )}
      {history.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">No imports yet.</p>
      )}
      <ul className="divide-y">
        {history.data?.map((run) => (
          <li key={run.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
            <span>
              {run.kind === "inventory" ? "Inventory" : "Purchase"} · {run.row_count} rows
            </span>
            <time className="text-muted-foreground" dateTime={run.created_at}>
              {new Date(run.created_at).toLocaleString()}
            </time>
          </li>
        ))}
      </ul>
    </>
  );
}

function IngredientBenefits({ product }: { product: InciProduct }) {
  const [signal, setSignal] = useState<SignalKey>("hydration");
  return (
    <section className={cardStyle}>
      <h2 className="font-serif text-2xl">INCI benefits for {product.name}</h2>
      <p className="text-sm text-muted-foreground">
        {product.brand} · {product.market} · {product.format} · Label reviewed {product.reviewed_on}
      </p>
      <details>
        <summary className="cursor-pointer text-sm font-medium">
          Full ingredient list ({splitInci(product.inci).length})
        </summary>
        <p className="mt-2 break-words text-sm text-muted-foreground">{product.inci}</p>
        {inciSourceUrl(product.source_url) && (
          <a
            className="mt-2 inline-block text-sm text-primary underline"
            href={inciSourceUrl(product.source_url)}
            target="_blank"
            rel="noreferrer"
          >
            View label source
          </a>
        )}
      </details>
      <h3 className="text-sm font-semibold">By skin type</h3>
      <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SKIN_TYPES.map((type) => {
          const match = rankInciProducts([product], inciPriorities(undefined, type), type)[0];
          return <BenefitCard key={type} title={type} match={match} />;
        })}
      </div>
      <h3 className="text-sm font-semibold">By SkinGrad signal score</h3>
      <label className="grid max-w-sm gap-2 text-sm">
        Signal
        <select
          value={signal}
          className={selectStyle}
          onChange={(event) => {
            const next = SIGNALS.find(({ key }) => key === event.target.value);
            if (next) setSignal(next.key);
          }}
        >
          {SIGNALS.map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid items-start gap-3 sm:grid-cols-3">
        {[
          ["Area to support", 40],
          ["Balanced", 65],
          ["Looking great", 85],
        ].map(([label, score]) => {
          const numeric = Number(score);
          return (
            <BenefitCard
              key={label}
              title={`${label} · ${numeric}/100`}
              match={
                rankInciProducts(
                  [product],
                  inciPriorities({ [signal]: numeric }, undefined),
                  undefined,
                )[0]
              }
            />
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Score examples show how the existing cosmetic matching rules apply. Ingredient presence
        alone cannot predict a product’s effect.
      </p>
    </section>
  );
}

function BenefitCard({
  title,
  match,
}: {
  title: string;
  match?: ReturnType<typeof rankInciProducts>[number];
}) {
  return (
    <article className="rounded-lg border p-3 text-sm">
      <h4 className="font-semibold">{title}</h4>
      {!match ? (
        <p className="mt-2 text-xs text-muted-foreground">
          No match from the current ingredient rules.
        </p>
      ) : (
        <>
          <ul className="mt-2 space-y-2">
            {match.reasons.map((reason) => (
              <li key={reason.label}>
                <strong>{reason.label}</strong>
                <p className="text-xs text-muted-foreground">{reason.role}</p>
                <p className="text-xs text-primary">
                  {reason.matches.map((signal) => SIGNAL_MAP[signal].short).join(", ")}
                </p>
              </li>
            ))}
          </ul>
          {match.fragrance && (
            <p className="mt-2 text-xs text-warn">The ingredient label lists fragrance.</p>
          )}
        </>
      )}
    </article>
  );
}

function TextField({
  label,
  value,
  onChange,
  max = 10,
  numeric,
  placeholder,
  disabled,
}: {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  max?: number;
  numeric?: boolean;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={max}
        inputMode={numeric ? "numeric" : undefined}
        placeholder={placeholder}
        disabled={disabled}
      />
    </label>
  );
}

function availability(quantity: number | null) {
  return quantity === null ? "Unknown" : quantity === 0 ? "Out of stock" : `In stock · ${quantity}`;
}

function csvCell(value: string) {
  const safe = /^[=+\-@\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function downloadCsv(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
