import { readAppearanceEvidence } from "@/lib/skin/appearance-evidence";
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { ReportPhoto } from "@/components/skin/report-photo";
import { DownloadScanReport, ScanReportBody } from "@/components/skin/scan-report";
import { makeScanReport, personalScanSignals, reportPriorities } from "@/lib/skin/scan-report";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { formatAmount } from "@/lib/cms/operations/partner-data";
import { BRAND_MAP, PRODUCTS, matchProducts } from "@/lib/skin/catalog";
import { inciCatalogueKey, readInciCatalogue } from "@/lib/skin/inci-catalogue";
import { rankInciProducts, SKIN_TYPES } from "@/lib/skin/inci";
import { bandLabel, SIGNALS, type SignalKey } from "@/lib/skin/signals";

type Customer = Database["public"]["Functions"]["cms_list_customers"]["Returns"][number];
const pageSize = 25;
const panelClass = "mt-5 rounded-xl border bg-card p-4 sm:p-6";

export function useCustomerAccess(operatorId: string) {
  return useQuery({
    queryKey: ["cms-customer-access", operatorId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("cms_can_read_customers", {});
      if (error) throw error;
      return data;
    },
    staleTime: 0,
  });
}

export function CustomerAccounts({ operatorId }: { operatorId: string }) {
  const permission = useCustomerAccess(operatorId);
  const [selected, setSelected] = useState<Customer>();
  if (permission.isPending) return <p role="status">Checking customer data access…</p>;
  if (permission.isError)
    return (
      <p role="alert" className="text-destructive">
        Could not check customer data access.
      </p>
    );
  if (!permission.data)
    return (
      <>
        <h1 className="font-serif text-4xl">Users</h1>
        <div className={panelClass}>
          <LockKeyhole className="mb-3 size-5 text-primary" aria-hidden />
          <h2 className="font-medium">Customer data access required</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            This workspace contains account details, scan scores and purchase records. Access is
            granted separately from CMS editing.
          </p>
        </div>
      </>
    );
  if (selected)
    return (
      <CustomerDetail
        key={selected.id}
        operatorId={operatorId}
        customer={selected}
        onBack={() => setSelected(undefined)}
      />
    );
  return <CustomerDirectory operatorId={operatorId} onSelect={setSelected} />;
}

function CustomerDirectory({
  operatorId,
  onSelect,
}: {
  operatorId: string;
  onSelect: (customer: Customer) => void;
}) {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const directory = useQuery({
    queryKey: ["cms-customers", operatorId, search, page],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("cms_list_customers", {
        search_text: search,
        page_offset: page * pageSize,
      });
      if (error) throw error;
      return data;
    },
  });

  return (
    <>
      <h1 className="font-serif text-4xl">Users</h1>
      <form
        className="mt-5 flex max-w-lg flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(input.trim());
          setPage(0);
        }}
      >
        <label className="grid w-full gap-2 text-sm font-medium">
          Search by name or email
          <Input value={input} onChange={(event) => setInput(event.target.value)} maxLength={160} />
        </label>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>
      <div className={panelClass}>
        <LoadState
          pending={directory.isPending}
          error={directory.isError}
          empty={directory.data?.length === 0}
          emptyMessage="No matching registered users."
        >
          <ul className="divide-y">
            {directory.data?.slice(0, pageSize).map((customer) => (
              <li key={customer.id}>
                <button
                  type="button"
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-2 py-3 text-left hover:bg-muted"
                  onClick={() => onSelect(customer)}
                >
                  <span className="min-w-0 break-words text-sm">
                    <strong className="block">{customer.display_name || "Unnamed account"}</strong>
                    <span className="text-muted-foreground">
                      {customer.email || "No email on record"}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Joined {formatDate(customer.registered_at)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </LoadState>
        <Pager page={page} setPage={setPage} next={(directory.data?.length ?? 0) > pageSize} />
      </div>
    </>
  );
}

function CustomerDetail({
  operatorId,
  customer,
  onBack,
}: {
  operatorId: string;
  customer: Customer;
  onBack: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState("");
  const customerId = customer.id;
  return (
    <>
      <Button variant="ghost" onClick={onBack} className="mb-3 -ml-3">
        <ArrowLeft /> All users
      </Button>
      <h1 className="break-words font-serif text-4xl">
        {customer.display_name || customer.email || "Account"}
      </h1>
      <dl className={`${panelClass} grid gap-4 text-sm sm:grid-cols-2`}>
        <Detail label="Email">{customer.email || "No email on record"}</Detail>
        <Detail label="Email verified">{formatDate(customer.confirmed_at)}</Detail>
        <Detail label="Registered">{formatDate(customer.registered_at)}</Detail>
        <Detail label="Last sign-in">{formatDate(customer.last_sign_in_at)}</Detail>
        <Detail label="SkinGrad user ID">
          <code className="break-all text-xs">{customer.id}</code>
          <Button
            type="button"
            className="mt-2 block"
            size="sm"
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(customer.id).then(
                () => setCopyStatus("User ID copied."),
                () => setCopyStatus("Could not copy the user ID."),
              );
            }}
          >
            Copy user ID
          </Button>
          <span role="status">{copyStatus}</span>
        </Detail>
      </dl>
      <Tabs defaultValue="scans" className="mt-6">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="scans">Scans</TabsTrigger>
          <TabsTrigger value="favourites">Favourites</TabsTrigger>
          <TabsTrigger value="suggestions">Suggested products</TabsTrigger>
          <TabsTrigger value="purchases">Purchases</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="scans" className={panelClass}>
          <CustomerScans operatorId={operatorId} customerId={customerId} />
        </TabsContent>
        <TabsContent value="favourites" className={panelClass}>
          <CustomerFavourites operatorId={operatorId} customerId={customerId} />
        </TabsContent>
        <TabsContent value="suggestions" className={panelClass}>
          <CustomerSuggestions operatorId={operatorId} customerId={customerId} />
        </TabsContent>
        <TabsContent value="purchases" className={panelClass}>
          <CustomerPurchases operatorId={operatorId} customerId={customerId} />
        </TabsContent>
        <TabsContent value="activity" className={panelClass}>
          <CustomerActivity operatorId={operatorId} customer={customer} />
        </TabsContent>
      </Tabs>
    </>
  );
}

type DetailProps = { operatorId: string; customerId: string };

async function fetchScans(customerId: string, page: number) {
  const { data, error } = await supabase.rpc("cms_customer_scans", {
    customer_id: customerId,
    page_offset: page * pageSize,
  });
  if (error) throw error;
  return data;
}

function CustomerActivity({ operatorId, customer }: { operatorId: string; customer: Customer }) {
  const activity = useQuery({
    queryKey: ["cms-customer-activity", operatorId, customer.id],
    queryFn: async () => {
      const [scans, favourites, purchases] = await Promise.all([
        fetchScans(customer.id, 0),
        supabase
          .from("customer_favourites")
          .select("created_at,source,product_key")
          .eq("user_id", customer.id)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("customer_purchases")
          .select("id,purchased_at,product_name")
          .eq("user_id", customer.id)
          .order("purchased_at", { ascending: false })
          .limit(20),
      ]);
      if (favourites.error) throw favourites.error;
      if (purchases.error) throw purchases.error;
      return [
        ...(customer.registered_at
          ? [{ id: "registered", date: customer.registered_at, label: "Account registered" }]
          : []),
        ...(customer.last_sign_in_at
          ? [{ id: "signed-in", date: customer.last_sign_in_at, label: "Last sign-in" }]
          : []),
        ...scans.map((scan) => ({
          id: scan.id,
          date: scan.created_at,
          label: scan.provider === "simulated" ? "Demonstration scan saved" : "Face scan saved",
        })),
        ...favourites.data.map((entry) => ({
          id: entry.source + entry.product_key,
          date: entry.created_at,
          label: "Product added to favourites",
        })),
        ...purchases.data.map((purchase) => ({
          id: purchase.id,
          date: purchase.purchased_at,
          label: "Partner purchase · " + purchase.product_name,
        })),
      ]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 25);
    },
  });
  return (
    <>
      <h2 className="font-serif text-2xl">Recent account activity</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Based on the account’s saved records. Removed favourites and device-only history do not
        appear.
      </p>
      <LoadState
        pending={activity.isPending}
        error={activity.isError}
        empty={activity.data?.length === 0}
        emptyMessage="No recorded activity."
      >
        <ul className="mt-3 divide-y">
          {activity.data?.map((entry) => (
            <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
              <span>{entry.label}</span>
              <time dateTime={entry.date} className="text-muted-foreground">
                {formatDate(entry.date)}
              </time>
            </li>
          ))}
        </ul>
      </LoadState>
    </>
  );
}

function CustomerScans({ operatorId, customerId }: DetailProps) {
  const [page, setPage] = useState(0);
  const [openScan, setOpenScan] = useState<string>();
  const quality = useQuery({
    queryKey: ["cms-scan-quality", operatorId, customerId, openScan],
    enabled: !!openScan,
    queryFn: async () => {
      if (!openScan) return null;
      const { data, error } = await supabase.rpc("cms_scan_report_quality", {
        customer_id: customerId,
        scan_id: openScan,
      });
      if (error) throw error;
      return data;
    },
  });
  const scans = useQuery({
    queryKey: ["cms-customer-scans", operatorId, customerId, page],
    queryFn: () => fetchScans(customerId, page),
  });
  const preference = useQuery({
    queryKey: ["cms-scan-skin-type", operatorId, customerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customer_preferences")
        .select("skin_type")
        .eq("user_id", customerId)
        .maybeSingle();
      if (error) throw error;
      return SKIN_TYPES.find((type) => type === data?.skin_type) ?? null;
    },
  });
  const catalogue = useQuery({
    queryKey: [...inciCatalogueKey, "published"],
    queryFn: () => readInciCatalogue(true),
  });
  const photoValue =
    quality.data && typeof quality.data === "object" && !Array.isArray(quality.data)
      ? quality.data["photo"]
      : undefined;
  const reportPhoto =
    typeof photoValue === "string" &&
    photoValue.length <= 500_000 &&
    /^data:image\/jpeg;base64,/.test(photoValue)
      ? photoValue
      : undefined;
  const matchesLoading = preference.isPending || catalogue.isPending;
  const matchesError = preference.isError || catalogue.isError;
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">
        Account scans with stored scores and signals. Photos appear here only when shared by the
        customer.
      </p>
      <LoadState
        pending={scans.isPending}
        error={scans.isError}
        empty={scans.data?.length === 0}
        emptyMessage="No scans saved to this account."
      >
        <div className="divide-y">
          {scans.data?.slice(0, pageSize).map((scan) => {
            const report = makeScanReport(
              {
                ...scan,
                date: scan.created_at,
                signals: readScores(scan.signals),
                quality: openScan === scan.id ? quality.data : null,
              },
              preference.data ?? undefined,
              catalogue.data ?? [],
            );
            return (
              <details key={scan.id} className="py-4" open={openScan === scan.id}>
                <summary
                  className="cursor-pointer font-medium"
                  onClick={(event) => {
                    event.preventDefault();
                    setOpenScan((current) => (current === scan.id ? undefined : scan.id));
                  }}
                >
                  {formatDate(scan.created_at)} · {scan.overall}/100 ·{" "}
                  {report.sample ? "Demonstration" : bandLabel(scan.overall)}
                </summary>
                <div className="mt-4 space-y-4">
                  <p className="text-sm text-muted-foreground">{report.assessment}</p>
                  <p className="text-sm text-muted-foreground">{report.overallExplanation}</p>
                  {!report.sample && (
                    <p className="text-sm">Assessment confidence: {report.confidence}</p>
                  )}
                  {openScan === scan.id && quality.isPending && (
                    <p role="status" className="text-sm">
                      Loading capture checks…
                    </p>
                  )}
                  {openScan === scan.id && quality.isError && (
                    <p role="alert" className="text-sm">
                      Could not load capture checks.{" "}
                      <button className="underline" onClick={() => void quality.refetch()}>
                        Retry
                      </button>
                    </p>
                  )}
                  {openScan === scan.id && reportPhoto && (
                    <ReportPhoto photo={reportPhoto} evidence={report.evidence} />
                  )}
                  <DownloadScanReport
                    photo={openScan === scan.id ? reportPhoto : undefined}
                    report={report}
                    disabled={
                      matchesLoading || matchesError || quality.isPending || quality.isError
                    }
                  />
                  <ScanReportBody
                    report={report}
                    matchesLoading={matchesLoading}
                    matchesError={matchesError}
                  />
                </div>
              </details>
            );
          })}
        </div>
      </LoadState>
      <Pager
        page={page}
        setPage={(next) => {
          setOpenScan(undefined);
          setPage(next);
        }}
        next={(scans.data?.length ?? 0) > pageSize}
      />
    </>
  );
}

function CustomerFavourites({ operatorId, customerId }: DetailProps) {
  const [page, setPage] = useState(0);
  const favourites = useQuery({
    queryKey: ["cms-customer-favourites", operatorId, customerId, page],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customer_favourites")
        .select("created_at, product_key, source")
        .eq("user_id", customerId)
        .order("created_at", { ascending: false })
        .order("product_key")
        .range(page * pageSize, page * pageSize + pageSize);
      if (error) throw error;
      const keys = data
        .filter(({ source }) => source === "inci")
        .map(({ product_key }) => product_key);
      const inci = keys.length
        ? await supabase.from("inci_products").select("id, name, brand").in("id", keys)
        : null;
      if (inci?.error) throw inci.error;
      return data.map((row) => {
        const product =
          row.source === "inci"
            ? inci?.data?.find(({ id }) => id === row.product_key)
            : PRODUCTS.find(({ id }) => id === row.product_key);
        return {
          ...row,
          name: product?.name || "Product unavailable",
          brand: product && (row.source === "inci" ? product.brand : BRAND_MAP[product.brand]),
        };
      });
    },
  });
  return (
    <>
      <LoadState
        pending={favourites.isPending}
        error={favourites.isError}
        empty={favourites.data?.length === 0}
        emptyMessage="No favourites saved to this account."
      >
        <ul className="divide-y">
          {favourites.data?.slice(0, pageSize).map((product) => (
            <li key={`${product.source}:${product.product_key}`} className="py-3 text-sm">
              <strong>{product.name}</strong>{" "}
              {product.brand && <span className="text-muted-foreground">· {product.brand}</span>}
              <p className="text-xs text-muted-foreground">
                Saved {formatDate(product.created_at)}
              </p>
            </li>
          ))}
        </ul>
      </LoadState>
      <Pager page={page} setPage={setPage} next={(favourites.data?.length ?? 0) > pageSize} />
    </>
  );
}

function CustomerSuggestions({ operatorId, customerId }: DetailProps) {
  const suggestions = useQuery({
    queryKey: ["cms-customer-suggestions", operatorId, customerId, ...inciCatalogueKey],
    queryFn: async () => {
      const [scans, preference, catalogue] = await Promise.all([
        fetchScans(customerId, 0),
        supabase
          .from("customer_preferences")
          .select("skin_type")
          .eq("user_id", customerId)
          .maybeSingle(),
        readInciCatalogue(true),
      ]);
      if (preference.error) throw preference.error;
      const latest = scans[0];
      const scores = latest
        ? (personalScanSignals({
            provider: latest.provider,
            signals: readScores(latest.signals),
          }) ?? {})
        : {};
      const storedPreference = SKIN_TYPES.find((type) => type === preference.data?.skin_type);
      const quality =
        latest?.provider === "on-device"
          ? await supabase.rpc("cms_scan_report_quality", {
              customer_id: customerId,
              scan_id: latest.id,
            })
          : null;
      if (quality?.error) throw quality.error;
      const skinType =
        latest?.provider === "on-device"
          ? (readAppearanceEvidence(quality?.data)?.skinType ?? undefined)
          : storedPreference;
      const priorities = reportPriorities(
        latest ? { provider: latest.provider, signals: scores } : undefined,
        skinType,
      );
      const ranks = rankInciProducts(catalogue, priorities, skinType).slice(0, 10);
      const legacy = Object.keys(scores).length
        ? matchProducts(scores)
            .filter((item) => item.match > 0)
            .slice(0, 6)
        : [];
      return { latest, skinType, ranks, legacy };
    },
  });
  const result = suggestions.data;
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">
        Current matches use the latest saved scan and the account’s selected skin type. They update
        when the catalogue or scan changes. Demonstration scores are excluded.
      </p>
      <LoadState
        pending={suggestions.isPending}
        error={suggestions.isError}
        empty={!!result && !result.ranks.length && !result.legacy.length}
        emptyMessage="No matches yet. A saved scan or skin-type preference can supply matching priorities."
      >
        {result && (
          <>
            <p className="text-xs text-muted-foreground">
              {result.skinType || "Skin type not set"} ·{" "}
              {result.latest
                ? `Latest scan ${formatDate(result.latest.created_at)}`
                : "No saved scan"}
            </p>
            <ul className="divide-y">
              {result.ranks.map(({ product, reasons, fragrance }) => (
                <li key={product.id} className="py-3 text-sm">
                  <strong>{product.name}</strong> · {product.brand}
                  <p className="mt-1 text-muted-foreground">
                    {reasons.map(({ label }) => label).join(", ")}
                  </p>
                  {fragrance && <p className="text-warn">The label lists fragrance.</p>}
                </li>
              ))}
            </ul>
            {result.legacy.length > 0 && (
              <>
                <h3 className="mt-5 text-sm font-semibold">Product matching catalogue</h3>
                <ul className="mt-2 grid gap-2">
                  {result.legacy.map(({ product, match }) => (
                    <li key={product.id} className="text-sm">
                      {product.name} · {match}%
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </LoadState>
    </>
  );
}

function CustomerPurchases({ operatorId, customerId }: DetailProps) {
  const [page, setPage] = useState(0);
  const purchases = useQuery({
    queryKey: ["cms-customer-purchases", operatorId, customerId, page],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customer_purchases")
        .select(
          "id, partner_id, product_name, product_brand, external_order_id, purchased_at, quantity, amount_minor, currency, status",
        )
        .eq("user_id", customerId)
        .order("purchased_at", { ascending: false })
        .order("id")
        .range(page * pageSize, page * pageSize + pageSize);
      if (error) throw error;
      if (!data.length) return [];
      const partners = await supabase
        .from("partners")
        .select("id, name")
        .in("id", [...new Set(data.map(({ partner_id }) => partner_id))]);
      if (partners.error) throw partners.error;
      return data.map((order) => ({
        ...order,
        partner: partners.data.find(({ id }) => id === order.partner_id)?.name,
      }));
    },
  });
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">
        Purchase lines imported from a partner and matched to this SkinGrad user ID.
      </p>
      <LoadState
        pending={purchases.isPending}
        error={purchases.isError}
        empty={purchases.data?.length === 0}
        emptyMessage="No partner purchases have been imported for this account."
      >
        <ul className="divide-y">
          {purchases.data?.slice(0, pageSize).map((line) => (
            <li key={line.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm">
              <div>
                <strong>{line.product_name}</strong> · {line.product_brand}
                <p className="text-muted-foreground">
                  {line.partner || "Partner"} · Order {line.external_order_id} ·{" "}
                  {formatDate(line.purchased_at)}
                </p>
              </div>
              <div>
                <strong>{formatAmount(line.amount_minor, line.currency)}</strong>
                <p className="capitalize">
                  {line.quantity} × · {line.status}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </LoadState>
      <Pager page={page} setPage={setPage} next={(purchases.data?.length ?? 0) > pageSize} />
    </>
  );
}

function readScores(signals?: Json): Partial<Record<SignalKey, number>> {
  if (!signals || typeof signals !== "object" || Array.isArray(signals)) return {};
  return Object.fromEntries(
    SIGNALS.flatMap(({ key }) => {
      const score = signals[key];
      return typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 100
        ? [[key, score]]
        : [];
    }),
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words">{children}</dd>
    </div>
  );
}

function formatDate(value?: string | null) {
  return value
    ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "Not recorded";
}

function LoadState({
  pending,
  error,
  empty,
  emptyMessage,
  children,
}: {
  pending: boolean;
  error: boolean;
  empty?: boolean;
  emptyMessage: string;
  children: ReactNode;
}) {
  if (pending)
    return (
      <p role="status" className="text-sm">
        Loading…
      </p>
    );
  if (error)
    return (
      <p role="alert" className="text-sm text-destructive">
        Could not load customer records. Refresh to try again.
      </p>
    );
  if (empty) return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
  return children;
}

function Pager({
  page,
  setPage,
  next,
}: {
  page: number;
  setPage: (page: number) => void;
  next: boolean;
}) {
  if (!page && !next) return null;
  return (
    <div className="mt-3 flex gap-2">
      <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
        Previous
      </Button>
      <Button size="sm" variant="outline" disabled={!next} onClick={() => setPage(page + 1)}>
        Next
      </Button>
    </div>
  );
}
