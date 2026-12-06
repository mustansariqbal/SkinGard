import { isMeasuredAnalysis } from "@/lib/skin/appearance-evidence";
import { CmsSections, CmsText } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, Cloud, LogOut, ScanFace, Smartphone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SiteFooter, SiteHeader } from "@/components/skin/site-chrome";
import { SignalBar } from "@/components/skin/ui";
import { ResearchPreference } from "@/components/skin/research-preference";
import { SIGNALS } from "@/lib/skin/signals";
import { useDeleteScan, useHistory, useMoveDeviceScans } from "@/lib/skin/history";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import { CMS_ORIGIN } from "@/lib/skin/site-origins";
import { cn } from "@/lib/utils";

const REMINDER_KEY = "skingrad.rescan-reminder.v1";

export const Route = createFileRoute("/progress")({
  ...cmsRoute("/progress", "My scans & progress — SkinGrad", "Compare your SkinGrad scans over time, track skin signals and manage your data.", "My scans & progress — SkinGrad", "Track visible changes by skin signal over time."),
  component: ProgressPage,
});

function ProgressPage() {
  const { scans, loading, error, signedIn, deviceScanCount } = useHistory();
  const moveScans = useMoveDeviceScans();
  const { user, isAdmin } = useAuth();
  const del = useDeleteScan();
  const configured = isCloudConfigured();
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reminder, setReminder] = useState<number | null>(null);
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);

  const measured = scans.filter((scan) => isMeasuredAnalysis(scan.result.provider));
  const latest = measured[b];
  const prev = measured[a];
  const chrono = [...measured].reverse();
  const change = latest && prev && latest.id !== prev.id
    ? SIGNALS.flatMap(({ key, label }) => {
        const current = latest.result.signals[key];
        const previous = prev.result.signals[key];
        return current === undefined || previous === undefined || current === previous
          ? []
          : [{ label, difference: current - previous }];
      }).sort((first, second) => Math.abs(second.difference) - Math.abs(first.difference))[0]
    : undefined;

  useEffect(() => {
    try {
      const due = Number(localStorage.getItem(REMINDER_KEY));
      if (Number.isFinite(due) && due > 0) setReminder(due);
    } catch {
      // Browsing scan history works without a reminder.
    }
  }, []);

  function toggleReminder() {
    try {
      if (reminder) {
        localStorage.removeItem(REMINDER_KEY);
        setReminder(null);
        return;
      }
      const due = new Date();
      due.setDate(due.getDate() + 14);
      localStorage.setItem(REMINDER_KEY, String(due.getTime()));
      setReminder(due.getTime());
    } catch {
      toast.error("Could not update the reminder on this device.");
    }
  }

  async function confirmDelete() {
    if (!toDelete || deleting) return;
    setDeleting(true);
    try {
      await del(toDelete);
      setA(1);
      setB(0);
      setToDelete(null);
      toast.success("Scan deleted");
    } catch {
      toast.error("Could not confirm the scan was deleted. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="label-mono text-primary">Progress</div>
            <h1 className="mt-2 font-serif text-5xl"><CmsText field="my-scans">My scans</CmsText></h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && <Button asChild variant="outline"><a href={CMS_ORIGIN}>Admin dashboard</a></Button>}
            {user ? (
              <Button variant="ghost" onClick={() => supabase.auth.signOut()}><LogOut /> Sign out</Button>
            ) : configured ? (
              <Button asChild variant="outline"><Link to="/auth">Sign in to sync</Link></Button>
            ) : null}
            <Button asChild variant="scan"><Link to={configured ? "/scan" : "/demo"}><ScanFace /> New scan</Link></Button>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-md border border-border p-4 text-sm text-muted-foreground">
          {signedIn ? <Cloud className="mt-0.5 size-4 shrink-0 text-primary" /> : <Smartphone className="mt-0.5 size-4 shrink-0 text-accent" />}
          {signedIn ? `${user?.email ? `Signed in as ${user.email}. ` : "Signed in. "}New scans are saved to your account.` : configured ? "Sign in with a registered account to save new scans." : "This installation saves reports on this device when you choose to keep them."}
        </div>

        {signedIn && user && <ResearchPreference key={user.id} userId={user.id} />}
        {signedIn && deviceScanCount > 0 && (
          <section aria-label="Guest scans on this device" className="mt-4 rounded-md border border-border p-4 text-sm">
            <p>{deviceScanCount} guest {deviceScanCount === 1 ? "scan is" : "scans are"} saved on this device. Move them only if they belong to you.</p>
            <Button type="button" variant="outline" className="mt-3" disabled={moveScans.isPending}
              onClick={() => moveScans.mutate(undefined, {
                onSuccess: (count) => toast.success(`Moved ${count} ${count === 1 ? "scan" : "scans"} to your account.`),
                onError: () => toast.error("Some scans could not be moved. Remaining scans are still on this device."),
              })}>{moveScans.isPending ? "Moving scans…" : "Move scans to my account"}</Button>
          </section>
        )}

        {error && <p role="alert" className="mt-4 text-sm text-destructive"><CmsText field="could-not-load-scans-from-your">Could not load scans from your account. Refresh to try again.</CmsText></p>}
        {loading ? (
          <p className="py-24 text-center text-muted-foreground"><CmsText field="loading">Loading…</CmsText></p>
        ) : error && scans.length === 0 ? null : scans.length === 0 ? (
          <div className="py-24 text-center">
            <h2 className="font-serif text-3xl"><CmsText field="no-scans-yet">No scans yet</CmsText></h2>
            <p className="mt-2 text-muted-foreground"><CmsText field="your-first-scan-sets-the-baseline">Your first scan sets the baseline for tracking progress.</CmsText></p>
            <Button asChild variant="scan" className="mt-6"><Link to={configured ? "/scan" : "/demo"}>Start your first scan</Link></Button>
          </div>
        ) : (
          <>
            {chrono.length > 1 && (
              <section className="mt-10 rounded-lg border border-border bg-card p-6">
                <div className="label-mono mb-4 text-muted-foreground">SkinGrad Score over time</div>
                <ScoreChart values={chrono.map((s) => s.result.overall)} />
              </section>
            )}

            {measured.length > 1 && latest && prev && (
              <section className="mt-10">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-serif text-3xl"><CmsText field="compare">Compare</CmsText></h2>
                  <ScanSelect scans={measured} value={a} onChange={setA} label="From" />
                  <ScanSelect scans={measured} value={b} onChange={setB} label="To" />
                </div>
                 <div className="mt-6 grid grid-cols-2 gap-4">{[prev, latest].map((scan, i) => <figure key={`${scan.id}-${i}`}>{scan.thumbnail ? <img src={scan.thumbnail} alt={i === 0 ? "Starting scan" : "Comparison scan"} className="aspect-square w-full max-w-64 rounded-md bg-secondary object-contain" /> : <p className="text-sm text-muted-foreground">Photo unavailable</p>}<figcaption className="mt-2 text-xs text-muted-foreground">{new Date(scan.createdAt).toLocaleDateString()} · {scan.quality?.overall ?? "Unverified"} image quality</figcaption></figure>)}</div>
                 {change && <p className="mt-4 text-sm"><strong>Largest recorded difference</strong> · {change.label} is {Math.abs(change.difference)} points {change.difference > 0 ? "higher" : "lower"} in the comparison scan. Look for the same pattern in photos with similar lighting and angle.</p>}
                 <label className="mt-5 block text-xs text-muted-foreground">Scan date<input aria-label="Scan date scrubber" type="range" min="0" max={measured.length-1} value={b} onChange={(e)=>setB(Number(e.target.value))} className="mt-2 w-full accent-primary" /></label>
                 <ul className="mt-6 grid gap-x-10 gap-y-4 sm:grid-cols-2">
                  {SIGNALS.map((s) => {
                    const current = latest.result.signals[s.key];
                     const previous = prev.result.signals[s.key];
                     const d = current !== undefined && previous !== undefined ? current - previous : null;
                    return (
                      <li key={s.key} className="grid grid-cols-[1fr_auto] items-center gap-2">
                        <div>
                          <div className="mb-1 text-sm">{s.label}</div>
                           {current === undefined ? <p className="text-xs text-muted-foreground"><CmsText field="not-captured">Not captured</CmsText></p> : <SignalBar value={current} />}
                        </div>
                        <span className={cn("w-14 text-right font-mono text-sm", d !== null && d > 0 ? "text-signal" : d !== null && d < 0 ? "text-accent" : "text-muted-foreground")}>{d !== null && d > 0 ? "+" : ""}{d ?? "—"}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-4 text-xs text-muted-foreground"><CmsText field="differences-in-lighting-camera-quality-angle">Differences in lighting, camera quality, angle and skincare may affect results. Small visual changes are not clinically significant. Spectral layers are illustrative; historical signals not captured are shown as —.</CmsText></p>
              </section>
            )}

            <section className="mt-10 flex items-start gap-3 rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
              <Bell className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <div className="font-medium">Rescan reminder</div>
                <p className="text-muted-foreground"><CmsText field="for-comparable-results-rescan-every-2">For comparable results, rescan every 2–4 weeks at a similar time of day, in the same spot and light, with clean skin.</CmsText></p>
                <div aria-live="polite">
                  {reminder && <p className="text-sm text-muted-foreground">{reminder <= Date.now() ? "Your next scan is due." : `Next scan due ${new Date(reminder).toLocaleDateString(undefined, { dateStyle: "medium" })}. This reminder appears here on this device.`}</p>}
                  <Button variant="link" className="h-auto p-0" onClick={toggleReminder}>{reminder ? "Clear reminder" : "Set a 2-week reminder on this device"}</Button>
                </div>
              </div>
            </section>

            <section className="mt-10">
              <h2 className="font-serif text-3xl"><CmsText field="history">History</CmsText></h2>
              <ul className="mt-4 divide-y divide-border border-y border-border">
                {scans.map((s) => (
                  <li key={s.id} className="flex items-center gap-4 py-4">
                    {s.thumbnail ? <img src={s.thumbnail} alt="" className="size-14 rounded-md object-cover" /> : <div className="size-14 rounded-md bg-secondary" />}
                    {isMeasuredAnalysis(s.result.provider) ? <Link to="/results/$id" params={{ id: s.id }} className="flex-1 hover:text-primary">
                      <div className="font-medium">{new Date(s.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</div>
                      <div className="text-xs text-muted-foreground">Confidence: {s.result.confidence}</div>
                    </Link> : <div className="flex-1">
                      <div className="font-medium">{new Date(s.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</div>
                      <div className="text-xs text-muted-foreground">Demonstration record</div>
                    </div>}
                    {isMeasuredAnalysis(s.result.provider) && <span className="font-serif text-3xl">{s.result.overall}</span>}
                    <Button variant="ghost" size="icon" aria-label="Delete scan" onClick={() => setToDelete(s.id)}><Trash2 /></Button>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      <CmsSections /></main>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => { if (!o && !deleting) setToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this scan?</AlertDialogTitle>
            <AlertDialogDescription>The photo thumbnail and results will be permanently removed. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={confirmDelete}>{deleting ? "Deleting…" : "Delete"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SiteFooter />
    </div>
  );
}

function ScanSelect({ scans, value, onChange, label }: { scans: { id: string; createdAt: string; result: { overall: number } }[]; value: number; onChange: (n: number) => void; label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm text-muted-foreground">
      {label}
      <select value={value} onChange={(e) => onChange(+e.target.value)} className="h-8 rounded-md border border-input bg-transparent px-2 text-foreground">
        {scans.map((s, i) => <option key={s.id} value={i} className="bg-popover">{new Date(s.createdAt).toLocaleDateString()} · {s.result.overall}</option>)}
      </select>
    </label>
  );
}

function ScoreChart({ values }: { values: number[] }) {
  const w = 600, h = 140;
  const pts = values.map((v, i) => [values.length === 1 ? w / 2 : (i / (values.length - 1)) * w, h - (v / 100) * h] as const);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-40 w-full" role="img" aria-label="Score trend">
      {[25, 50, 75].map((g) => <line key={g} x1={0} x2={w} y1={h - (g / 100) * h} y2={h - (g / 100) * h} stroke="var(--border)" />)}
      <path d={pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth={2} />
      {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={4} fill="var(--signal)" />)}
    </svg>
  );
}
