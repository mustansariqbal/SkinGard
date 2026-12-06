import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SitePageEditor, SiteSettingsEditor } from "@/components/cms/site-cms";
import { DashboardTotals } from "@/components/cms/dashboard-totals";
import { CustomerAccounts } from "@/components/cms/customer-accounts";
import { PartnerInventory } from "@/components/cms/partner-inventory";
import { MediaLibrary } from "@/components/cms/media-library";
import { AdminNavigation, AdminNavigationDrawer, parseAdminSearch, type AdminSearch } from "@/components/cms/admin-navigation";
import { InciCms } from "@/components/skin/inci-cms";
import { Logo, SignalBar } from "@/components/skin/ui";
import { SIGNALS, type SignalKey } from "@/lib/skin/signals";
import { PRODUCTS, BRAND_MAP } from "@/lib/skin/catalog";
import { SITE_ORIGIN } from "@/lib/skin/site-origins";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin")({
  validateSearch: parseAdminSearch,
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Admin dashboard — SkinGrad" },
      { name: "description", content: "Aggregated scan trends and product engagement." },
      { property: "og:title", content: "Admin dashboard — SkinGrad" },
      { property: "og:description", content: "Aggregated SkinGrad insights." },
      { name: "robots", content: "noindex" },
    ],
  }),
  ssr: false,
  component: AdminPage,
});

function AdminPage() {
  const { user, isAdmin, loading } = useAuth();
  const view = Route.useSearch();
  if (loading) return <Wrap><p className="py-24 text-center text-muted-foreground">Loading…</p></Wrap>;
  if (!isAdmin || !user) {
    return (
      <Wrap signedIn={!!user}>
        <div className="py-24 text-center">
          <Lock className="mx-auto size-8 text-muted-foreground" />
          <h1 className="mt-4 font-serif text-4xl">Admins only</h1>
          <p className="mt-2 text-muted-foreground">{user ? "Your account doesn't have admin access." : "Sign in with an admin account to view this page."}</p>
          {!user && <Button asChild variant="scan" className="mt-6"><Link to="/cms-login">Sign in</Link></Button>}
        </div>
      </Wrap>
    );
  }
  return (
    <Wrap signedIn view={view}>
      {view.section === "pages" && <SitePageEditor page={view.page} userId={user.id} />}
      {view.section === "media" && (
        <>
          <h1 className="mb-6 font-serif text-4xl">Media library</h1>
          <div className="rounded-xl border bg-card p-4 sm:p-6"><MediaLibrary /></div>
        </>
      )}
      {view.section === "settings" && <SiteSettingsEditor userId={user.id} />}
      {view.section === "catalogue" && (
        <>
          <h1 className="font-serif text-4xl">Product catalogue</h1>
          <InciCms userId={user.id} />
        </>
      )}
      {view.section === "users" && <CustomerAccounts operatorId={user.id} />}
      {view.section === "partners" && <PartnerInventory operatorId={user.id} />}
      {view.section === "dashboard" && <AdminOverview userId={user.id} />}
    </Wrap>
  );
}

function AdminOverview({ userId }: { userId: string }) {
  const q = useQuery({
    queryKey: ["admin", userId],
    queryFn: async () => {
      const [ins, ev, dr] = await Promise.all([
        supabase.from("scan_insights").select("overall, signals, created_at").order("created_at", { ascending: false }).limit(1000),
        supabase.from("product_events").select("product_id, event").limit(5000),
        supabase.from("demo_requests").select("*").order("created_at", { ascending: false }).limit(20),
      ]);
      return { insights: ins.data ?? [], events: ev.data ?? [], demos: dr.data ?? [] };
    },
  });

  const { insights = [], events = [], demos = [] } = q.data ?? {};
  const avg = insights.length ? Math.round(insights.reduce((a, b) => a + b.overall, 0) / insights.length) : 0;
  const sigAvg = Object.fromEntries(
    SIGNALS.map((s) => [s.key, insights.length ? Math.round(insights.reduce((a, b) => a + ((b.signals as Record<SignalKey, number>)[s.key] ?? 0), 0) / insights.length) : 0]),
  );
  const byDay = new Map<string, number>();
  insights.forEach((i) => { const d = i.created_at.slice(0, 10); byDay.set(d, (byDay.get(d) ?? 0) + 1); });
  const days = [...byDay.entries()].sort().slice(-14);
  const maxDay = Math.max(1, ...days.map((d) => d[1]));
  const engagement = PRODUCTS.map((p) => {
    const e = events.filter((x) => x.product_id === p.id);
    return { p, saves: e.filter((x) => x.event === "save").length, clicks: e.filter((x) => x.event === "click").length, compares: e.filter((x) => x.event === "compare").length, total: e.length };
  }).sort((a, b) => b.total - a.total);

  return (
    <>
      <h1 className="font-serif text-4xl">Admin dashboard</h1>
      <nav aria-label="Dashboard shortcuts" className="mt-4 flex flex-wrap gap-3 text-sm">
        <Link to="/admin" search={{section:"pages",page:"/"}} className="underline">Pages</Link>
        <Link to="/admin" search={{section:"media"}} className="underline">Media library</Link>
        <Link to="/admin" search={{section:"catalogue"}} className="underline">Ingredient catalogue</Link>
        <Link to="/admin" search={{section:"users"}} className="underline">Users</Link>
        <Link to="/admin" search={{section:"partners"}} className="underline">Partners</Link>
        <Link to="/admin" search={{section:"settings"}} className="underline">Master settings</Link>
      </nav>
      <DashboardTotals operatorId={userId} />
      <h2 className="mt-8 font-serif text-2xl">Historical insights</h2>
      <p className="mt-2 text-sm text-muted-foreground">New scans are stored with their accounts. These aggregate scan figures reflect historical opt-in records.</p>
      <dl className="mt-8 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4">
        {[["Opted-in scans", insights.length], ["Avg. SkinGrad Score", avg], ["Product interactions", events.length], ["Demo requests", demos.length]].map(([k, v]) => (
          <div key={k as string} className="bg-card p-5"><dt className="label-mono text-muted-foreground"><a className="block hover:underline" href={k === "Demo requests" ? "#demo-requests" : k === "Product interactions" ? "#product-engagement" : "#scan-insights"}>{k}</a></dt><dd className="mt-2 font-serif text-4xl">{v}</dd></div>
        ))}
      </dl>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section id="scan-insights" className="scroll-mt-28">
          <h2 className="label-mono mb-4 text-muted-foreground">Average signal scores</h2>
          <ul className="space-y-3">
            {SIGNALS.map((s) => (
              <li key={s.key}><div className="mb-1 flex justify-between text-sm"><span>{s.label}</span><span className="font-mono">{sigAvg[s.key]}</span></div><SignalBar value={sigAvg[s.key] as number} /></li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="label-mono mb-4 text-muted-foreground">Scans per day (last 14 active days)</h2>
          {days.length === 0 ? <p className="text-sm text-muted-foreground">No opted-in scans yet.</p> : (
            <div className="flex h-48 items-end gap-2">
              {days.map(([d, n]) => (
                <div key={d} className="flex flex-1 flex-col items-center gap-1">
                  <div className="w-full rounded-t-sm bg-gradient-signal" style={{ height: `${(n / maxDay) * 100}%` }} title={`${d}: ${n}`} />
                  <span className="text-[10px] text-muted-foreground">{d.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section id="product-engagement" className="mt-12 scroll-mt-28">
        <h2 className="label-mono mb-4 text-muted-foreground">Product engagement</h2>
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-card text-left text-muted-foreground"><tr><th className="p-3 font-normal">Product</th><th className="p-3 font-normal">Brand</th><th className="p-3 text-right font-normal">Saves</th><th className="p-3 text-right font-normal">Compares</th><th className="p-3 text-right font-normal">Clicks</th></tr></thead>
            <tbody>
              {engagement.map(({ p, saves, compares, clicks }) => (
                <tr key={p.id} className="border-t border-border"><td className="p-3">{p.name}{p.sponsored && <span className="ml-2 text-[10px] text-warn">SPONSORED</span>}</td><td className="p-3 text-muted-foreground">{BRAND_MAP[p.brand]}</td><td className="p-3 text-right font-mono">{saves}</td><td className="p-3 text-right font-mono">{compares}</td><td className="p-3 text-right font-mono">{clicks}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="demo-requests" className="mt-12 scroll-mt-28">
        <h2 className="label-mono mb-4 text-muted-foreground">Latest demo requests</h2>
        {demos.length === 0 ? <p className="text-sm text-muted-foreground">No requests yet.</p> : (
          <ul className="divide-y divide-border border-y border-border">
            {demos.map((d) => (
              <li key={d.id} className="grid gap-1 py-3 text-sm sm:grid-cols-4">
                <span className="font-medium">{d.full_name}</span><span>{d.business_name} · {d.business_type}</span><span className="text-muted-foreground">{d.work_email}</span><span className="text-muted-foreground sm:text-right">{new Date(d.created_at).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Wrap({ children, signedIn, view }: {
  children: React.ReactNode;
  signedIn?: boolean;
  view?: AdminSearch;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            {view && <AdminNavigationDrawer view={view} />}
            <Link to="/admin" search={{ section: "dashboard" }} aria-label="SkinGrad CMS"><Logo /></Link>
          </div>
          <nav aria-label="CMS account" className="flex items-center gap-4 text-sm">
            <a href={SITE_ORIGIN} className="text-muted-foreground hover:text-foreground">Visit SkinGrad</a>
            {signedIn && <Button variant="outline" size="sm" onClick={() => void supabase.auth.signOut()}>Sign out</Button>}
          </nav>
        </div>
      </header>
      {view ? (
        <div className="mx-auto grid max-w-7xl md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)]">
          <aside className="sticky top-[73px] hidden max-h-[calc(100dvh-73px)] self-start overflow-y-auto border-r px-3 py-7 md:block lg:px-4">
            <AdminNavigation view={view} />
          </aside>
          <main className="min-w-0 px-5 py-8 sm:px-8 lg:py-10">{children}</main>
        </div>
      ) : (
        <main className="mx-auto max-w-7xl px-5 py-12 lg:px-8">{children}</main>
      )}
    </div>
  );
}
