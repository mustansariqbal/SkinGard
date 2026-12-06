import { isMeasuredAnalysis } from "@/lib/skin/appearance-evidence";
import { CmsSections, CmsText } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/skin/site-chrome";
import { Disclaimer } from "@/components/skin/ui";
import { ReportLensStrip, ReportOverview } from "@/components/skin/report-overview";
import { useScan } from "@/lib/skin/history";
import { AnalysisDashboard } from "@/components/skin/analysis-dashboard";
import { DownloadScanReport, ScanReportBody } from "@/components/skin/scan-report";
import { useAuth } from "@/hooks/use-auth";
import { useRecommendationSkinType } from "@/lib/skin/account-products";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import { inciCatalogueKey, readInciCatalogue } from "@/lib/skin/inci-catalogue";
import { SKIN_TYPES } from "@/lib/skin/inci";
import { makeScanReport } from "@/lib/skin/scan-report";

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

  if (configured && !authLoading && (!user || user.is_anonymous)) {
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

  if (!isMeasuredAnalysis(scan.result.provider)) {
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
      <section className="mx-auto max-w-6xl space-y-8 px-5 py-10 lg:px-8" aria-label="Report preview">
        <ReportOverview report={report} photo={scan.thumbnail || undefined} mainHeading actions={
          <>
            <DownloadScanReport report={report} photo={scan.thumbnail || undefined} disabled={matchesLoading || matchesError} />
            <Button asChild variant="scan"><Link to="/recommendations" search={{ scan: id }}>Explore ingredients <ArrowRight /></Link></Button>
          </>
        } />
        {scan.thumbnail && <ReportLensStrip photo={scan.thumbnail} />}
        {!report.onDevice && <label className="grid max-w-xs gap-2 text-sm font-medium">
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
        </label>}
        {scan.thumbnail && <AnalysisDashboard key={scan.id} image={scan.thumbnail} report={report} />}
        <ScanReportBody
          report={report}
          matchesLoading={matchesLoading}
          matchesError={matchesError}
        />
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
