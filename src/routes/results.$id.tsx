import { CmsSections, CmsText } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/skin/site-chrome";
import { Disclaimer, ScoreRing } from "@/components/skin/ui";
import { bandLabel } from "@/lib/skin/signals";
import { useScan } from "@/lib/skin/history";
import { SignalMap } from "@/components/skin/signal-map";
import { DownloadScanReport, ScanReportBody } from "@/components/skin/scan-report";
import { useAuth } from "@/hooks/use-auth";
import { useRecommendationSkinType } from "@/lib/skin/account-products";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import { inciCatalogueKey, readInciCatalogue } from "@/lib/skin/inci-catalogue";
import { SKIN_TYPES } from "@/lib/skin/inci";
import { makeScanReport, specialCaptureModes } from "@/lib/skin/scan-report";

export const Route = createFileRoute("/results/$id")({
  ...cmsRoute(
    "/results/$id",
    "Your SkinGrad results",
    "Your SkinGrad Score and cosmetic skin-signal breakdown.",
    "Your SkinGrad results",
    "SkinGrad Score, skin signals and ingredient matches.",
  ),
  component: ResultsPage,
});

function ResultsPage() {
  const { id } = Route.useParams();
  const { scan, loading, error } = useScan(id);
  const { user, loading: authLoading } = useAuth();
  const preference = useRecommendationSkinType(user?.id, authLoading);
  const configured = isCloudConfigured();
  const catalogue = useQuery({
    queryKey: [...inciCatalogueKey, "published"],
    queryFn: () => readInciCatalogue(true),
    enabled: configured && !!scan,
  });

  if (!authLoading && (!user || user.is_anonymous)) {
    return (
      <Shell>
        <div className="px-5 py-24 text-center">
          <h1 className="font-serif text-4xl">Sign in to view your report</h1>
          <p className="mt-3 text-muted-foreground">
            Reports are available to the account that saved the scan.
          </p>
          <Button asChild variant="scan" className="mt-5">
            <Link to="/auth">Sign in</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  if (authLoading || loading)
    return (
      <Shell>
        <p className="py-32 text-center text-muted-foreground">
          <CmsText field="loading-your-results">Loading your results…</CmsText>
        </p>
      </Shell>
    );
  if (!scan)
    return (
      <Shell>
        <div className="py-32 text-center">
          <h1 className="font-serif text-4xl">
            {error ? "Scan history unavailable" : "Scan not found"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {error
              ? "Refresh this page to try loading your saved scan again."
              : "It may have been deleted, or saved on another device."}
          </p>
          <Button asChild variant="scan" className="mt-6">
            <Link to="/scan">Start a new scan</Link>
          </Button>
        </div>
      </Shell>
    );

  if (scan.result.provider !== "api") {
    return (
      <Shell>
        <div className="px-5 py-24 text-center">
          <h1 className="font-serif text-4xl">No skin assessment for this scan</h1>
          <p className="mt-3 text-muted-foreground">
            This scan was saved during demonstration testing.
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link to="/progress">My scans</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  const report = makeScanReport(
    { ...scan.result, date: scan.createdAt, id: scan.id, quality: scan.quality },
    preference.skinType,
    catalogue.data ?? [],
  );
  const matchesLoading = preference.busy || (configured && catalogue.isPending);
  const matchesError = preference.failed || catalogue.isError;

  return (
    <Shell>
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:grid-cols-[auto_1fr] sm:items-center lg:px-8">
          <ScoreRing score={report.overall} size={188} />
          <div>
            <p className="label-mono text-primary">
              {report.sample ? "Example grade" : bandLabel(report.overall)}
            </p>
            <h1 className="mt-2 font-serif text-4xl sm:text-5xl">
              {report.sample ? "Demonstration scan report" : "Your skin scan report"}
            </h1>
            <p className="mt-3 text-muted-foreground">{report.assessment}</p>
            <p className="mt-2 text-sm text-muted-foreground">{report.overallExplanation}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              {report.dateLabel} ·{" "}
              {report.sample ? "Sample scores" : `Assessment confidence: ${report.confidence}`}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <DownloadScanReport
                report={report}
                photo={scan.thumbnail || undefined}
                disabled={matchesLoading || matchesError}
              />
              <Button asChild variant="scan">
                <Link to="/recommendations" search={{ scan: id }}>
                  Explore ingredients <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
      <section
        className="mx-auto max-w-5xl space-y-8 px-5 py-10 lg:px-8"
        aria-label="Report preview"
      >
        <label className="grid max-w-xs gap-2 text-sm font-medium">
          Skin type
          <select
            className="h-10 rounded-md border border-input bg-background px-3"
            value={preference.skinType ?? ""}
            disabled={preference.busy}
            onChange={(event) =>
              preference.selectSkinType(SKIN_TYPES.find((type) => type === event.target.value))
            }
          >
            <option value="">Choose your skin type</option>
            {SKIN_TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        <ScanReportBody
          report={report}
          matchesLoading={matchesLoading}
          matchesError={matchesError}
        />
        <section aria-labelledby="capture-views">
          <h2 id="capture-views" className="font-serif text-2xl">
            Capture views
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(100px,145px)_1fr]">
            {scan.thumbnail && (
              <figure>
                <img
                  src={scan.thumbnail}
                  alt="Your standard-light scan photo"
                  className="aspect-[3/4] w-full max-w-40 rounded-lg border object-cover"
                />
                <figcaption className="mt-2 text-sm text-muted-foreground">
                  Standard-light photo
                </figcaption>
              </figure>
            )}
            <div className="rounded-lg border bg-card p-4">
              <p className="text-sm text-muted-foreground">
                {scan.thumbnail
                  ? "The saved photo is the standard-light reference."
                  : "There is no photo attached to this report."}{" "}
                The other capture modes require dedicated equipment.
              </p>
              <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                {specialCaptureModes.map((mode) => (
                  <li key={mode} className="rounded-md border px-3 py-2">
                    {mode}{" "}
                    <span className="block text-xs text-muted-foreground">
                      Unavailable for phone scans
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <details className="mt-4">
            <summary className="cursor-pointer font-medium">
              Illustrative comparison preview
            </summary>
            <p className="my-3 text-sm text-muted-foreground">
              These overlays are illustrations. They do not show detected findings.
            </p>
            <SignalMap
              signals={scan.result.signals}
              overall={scan.result.overall}
              image={report.sample ? undefined : scan.thumbnail || undefined}
              confidence={report.sample ? "Sample" : report.confidence}
            />
          </details>
        </section>
        <Disclaimer />
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link to="/progress">
              <ShieldCheck /> My scans & progress
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/scan">
              <RefreshCw /> Rescan
            </Link>
          </Button>
        </div>
      </section>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        {children}
        <CmsSections />
      </main>
      <SiteFooter />
    </div>
  );
}
