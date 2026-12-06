import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import { inciSourceUrl, PRODUCT_KINDS, splitInci, type InciProduct } from "@/lib/skin/inci";
import { inciCatalogueKey, readInciCatalogue } from "@/lib/skin/inci-catalogue";

const STATUS_OPTIONS = ["draft", "published", "archived"] as const;

export function InciCms({ userId }: { userId: string }) {
  const [selected, setSelected] = useState("");
  const catalogue = useQuery({
    queryKey: [...inciCatalogueKey, "admin", userId],
    queryFn: () => readInciCatalogue(false),
  });
  const record = catalogue.data?.find(({ id }) => id === selected);

  return (
    <section
      aria-labelledby="inci-cms"
      className="mt-10 rounded-lg border border-border bg-card p-5 sm:p-7"
    >
      <h2 id="inci-cms" className="font-serif text-3xl">
        Ingredient catalogue
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Add a product from its full cosmetic ingredient list (INCI). Published products appear in
        recommendations.
      </p>
      {catalogue.isPending && (
        <p role="status" className="mt-5">
          Loading products…
        </p>
      )}
      {catalogue.isError && (
        <p role="alert" className="mt-5 text-destructive">
          Could not load the ingredient catalogue.
        </p>
      )}
      {catalogue.isSuccess && (
        <>
          <Label htmlFor="catalogue-product" className="mb-2 mt-6 block">
            Product to edit
          </Label>
          <select
            id="catalogue-product"
            className="h-10 w-full rounded-md border border-input bg-background px-3 sm:max-w-lg"
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
          >
            <option value="">Add a product</option>
            {catalogue.data.map(({ id, brand, name, status, market }) => (
              <option key={id} value={id}>
                {brand} · {name} · {market} ({status})
              </option>
            ))}
          </select>
          <ProductEditor key={selected} record={record} onSaved={setSelected} />
        </>
      )}
    </section>
  );
}

function ProductEditor({
  record,
  onSaved,
}: {
  record?: InciProduct;
  onSaved: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string }>();
  const [baseline, setBaseline] = useState(record?.updated_at);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setMessage(undefined);
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? "").trim();
    const source = inciSourceUrl(field("source"));
    const inci = field("inci");
    const slot = field("routine_slot");

    if (
      !source ||
      !splitInci(inci).length ||
      !field("name") ||
      !field("brand") ||
      field("market").length < 2
    ) {
      setMessage({
        error: true,
        text: "Enter the product details, full INCI list and an HTTPS source.",
      });
      return;
    }

    const changes: TablesInsert<"inci_products"> = {
      name: field("name"),
      brand: field("brand"),
      kind: field("kind"),
      format: field("format"),
      market: field("market"),
      inci,
      source_url: source,
      reviewed_on: field("reviewed"),
      status: field("status"),
      routine_slot: slot === "am" || slot === "pm" ? slot : "both",
    };
    setSaving(true);
    try {
      const result =
        record && baseline
          ? await supabase
              .from("inci_products")
              .update(changes)
              .eq("id", record.id)
              .eq("updated_at", baseline)
              .select("id, updated_at")
              .maybeSingle()
          : await supabase.from("inci_products").insert(changes).select("id, updated_at").single();
      if (result.error) {
        setMessage({
          error: true,
          text:
            result.error.code === "23505"
              ? "A product with this name, brand and market already exists."
              : "The catalogue could not be saved. Check your admin access and try again.",
        });
        return;
      }
      if (!result.data) {
        setMessage({
          error: true,
          text: "This product changed elsewhere. Reopen it before editing again.",
        });
        await queryClient.invalidateQueries({ queryKey: inciCatalogueKey });
        return;
      }
      setBaseline(result.data.updated_at);
      await queryClient.invalidateQueries({ queryKey: inciCatalogueKey });
      setMessage({ error: false, text: "Product saved." });
      onSaved(result.data.id);
    } catch {
      setMessage({ error: true, text: "The catalogue could not be saved. Try again." });
    } finally {
      setSaving(false);
    }
  }

  const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
  return (
    <form onSubmit={save} className="mt-5">
      <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-medium">
          Product name
          <Input name="name" defaultValue={record?.name} maxLength={120} required />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Brand
          <Input name="brand" defaultValue={record?.brand} maxLength={80} required />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Category
          <select name="kind" defaultValue={record?.kind} className={selectClass}>
            {PRODUCT_KINDS.map((kind) => (
              <option key={kind}>{kind}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Product format
          <select name="format" defaultValue={record?.format} className={selectClass}>
            <option value="leave-on">Leave-on</option>
            <option value="rinse-off">Rinse-off</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Market
          <Input
            name="market"
            defaultValue={record?.market ?? "United Kingdom"}
            minLength={2}
            maxLength={60}
            required
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Routine slot
          <select name="routine_slot" defaultValue={record?.routine_slot ?? "both"} className={selectClass}>
            <option value="both">Morning or evening</option>
            <option value="am">Morning</option>
            <option value="pm">Evening</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Label reviewed on
          <Input name="reviewed" type="date" defaultValue={record?.reviewed_on} required />
        </label>
        <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
          Label source URL
          <Input
            name="source"
            type="url"
            defaultValue={record?.source_url}
            maxLength={2048}
            required
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
          Full INCI list
          <Textarea name="inci" defaultValue={record?.inci} rows={5} maxLength={8000} required />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Status
          <select name="status" defaultValue={record?.status ?? "draft"} className={selectClass}>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end justify-start sm:justify-end">
          <Button type="submit" variant="scan">
            {saving ? "Saving…" : "Save product"}
          </Button>
        </div>
      </fieldset>
      {message && (
        <p
          role={message.error ? "alert" : "status"}
          className={`mt-3 text-sm ${message.error ? "text-destructive" : "text-primary"}`}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}
