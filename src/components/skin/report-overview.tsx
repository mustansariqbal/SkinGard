import type { ReactNode } from "react";
import { reportLenses, reportOverview } from "@/lib/skin/report-presentation";
import { colourFindingsLimit, type ScanReport } from "@/lib/skin/scan-report";
import { bandLabel } from "@/lib/skin/signals";
import { ReportPhoto } from "./report-photo";
import { SpectralFace } from "./spectral-explorer";
import { ScoreRing } from "./ui";

const colourClass = {
  teal: "bg-primary",
  coral: "bg-[#e46a58]",
  gold: "bg-[#bb8233]",
};

export function ReportOverview({
  report,
  photo,
  actions,
  mainHeading = false,
}: {
  report: ScanReport;
  photo?: string;
  actions?: ReactNode;
  mainHeading?: boolean;
}) {
  const digest = reportOverview(report);
  const Heading = mainHeading ? "h1" : "h2";
  return (
    <section aria-label="SkinGrad report overview" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div>
          <p className="label-mono text-primary">SkinGrad skin report</p>
          <p className="mt-1 text-xs text-muted-foreground">
            No. {report.id.slice(0, 8).toUpperCase()} · {report.dateLabel}
          </p>
        </div>
        {report.sample && (
          <span className="rounded border px-2 py-1 text-xs">Demonstration data</span>
        )}
      </div>
      <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] lg:grid-cols-[auto_minmax(0,1fr)_10rem] lg:items-center">
        <div className="flex items-center justify-center sm:justify-start">
          <ScoreRing score={report.overall} size={152} />
        </div>
        <div className="min-w-0">
          <p className="label-mono text-primary">
            {report.sample ? "Example grade" : bandLabel(report.overall)}
          </p>
          <Heading className="mt-1 text-3xl sm:text-4xl">
            {report.sample ? "Demonstration skin report" : "Your SkinGrad Score"}
          </Heading>
          <p className="mt-2 text-sm text-muted-foreground">{report.assessment}</p>
          <p className="mt-2 text-sm text-muted-foreground">{report.overallExplanation}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            {[
              ["Skin type", report.skinType ?? (report.onDevice ? "Uncertain" : "Not set")],
              ["Focus", digest.focus ?? "Unmeasured"],
              ["Signals", `${digest.measured} / ${report.signals.length}`],
              ["Image confidence", digest.confidence],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="label-mono text-muted-foreground">{label}</dt>
                <dd className="mt-1 capitalize">{value}</dd>
              </div>
            ))}
          </dl>
          {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
        </div>
        {photo && (
          <div className="w-full max-w-40 sm:col-span-2 lg:col-span-1">
            <ReportPhoto photo={photo} evidence={report.evidence} />
          </div>
        )}
      </div>
      <div className="rounded-lg border bg-secondary/40 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="label-mono text-primary">Six dimensions</p>
            <h3 className="mt-1 text-2xl">Report overview</h3>
          </div>
          {digest.strongest && (
            <p className="text-xs text-muted-foreground">Strongest · {digest.strongest}</p>
          )}
        </div>
        <ul className="mt-4 grid gap-px overflow-hidden rounded border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {digest.dimensions.map(({ label, colour, score, grade }) => (
            <li key={label} className="min-w-0 space-y-2 bg-card p-3">
              <div className="flex items-center justify-between gap-2 text-sm font-medium">
                {label}
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${colourClass[colour]}`}
                />
              </div>
              <div className="text-2xl tabular-nums">
                {score ?? "—"}{" "}
                {score !== undefined && (
                  <span className="text-xs text-muted-foreground">/ 100</span>
                )}
              </div>
              <div aria-hidden="true" className="h-1 bg-secondary">
                <div
                  className={`h-full ${colourClass[colour]}`}
                  style={{ width: `${score ?? 0}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">{grade}</p>
            </li>
          ))}
        </ul>
      </div>
      {report.colourFindings.length > 0 && (
        <section
          aria-label="Visible redness, pigmentation and dark spots"
          className="rounded-lg border bg-card p-4 sm:p-5"
        >
          <h3 className="text-2xl">Visible redness, pigmentation and dark spots</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Lower scores indicate stronger visible variation in these cosmetic signals.
          </p>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {report.colourFindings.map(({ key, label, score, grade, description, region }) => (
              <li key={key} className="rounded-md border bg-background p-3">
                <h4 className="font-medium">{label}</h4>
                <p className="mt-1 text-sm tabular-nums">
                  <strong>{score}/100</strong> · {grade}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">{description}</p>
                {region && key !== "spots" && (
                  <p className="mt-2 text-sm">Strongest contrast among sampled zones · {region}</p>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">{colourFindingsLimit}</p>
        </section>
      )}
    </section>
  );
}

export function ReportLensStrip({ photo }: { photo: string }) {
  return (
    <section aria-label="Five light views" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-mono text-primary">Five light views</p>
          <h2 className="mt-1 text-2xl">One face, five perspectives</h2>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          Standard light shows the capture. The four other views are simulations generated from the
          same RGB image.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {reportLenses.map(({ key, label, caption }) => (
          <figure key={key} className="min-w-0">
            <SpectralFace image={photo} modeId={key} />
            <figcaption className="mt-2 text-sm">
              <span className="block font-medium">{label}</span>
              <span className="text-xs text-muted-foreground">{caption}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
