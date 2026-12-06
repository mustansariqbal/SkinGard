import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SignalBar } from "@/components/skin/ui";
import { inciSourceUrl } from "@/lib/skin/inci";
import { describeCaptureEvidence } from "@/lib/skin/appearance-evidence";
import type { ScanReport } from "@/lib/skin/scan-report";

export function ScanReportBody({
  report,
  matchesLoading,
  matchesError,
}: {
  report: ScanReport;
  matchesLoading?: boolean;
  matchesError?: boolean;
}) {
  const [period, setPeriod] = useState<"am" | "pm">("am");
  const scoped = report.products.filter(
    ({ product }) =>
      !product.routine_slot || product.routine_slot === "both" || product.routine_slot === period,
  );
  return (
    <div className="space-y-7">
      {report.summary && (
        <section className="rounded-lg border bg-card p-4">
          <h3 className="font-serif text-2xl">What to focus on</h3>
          <p className="mt-2 text-sm text-muted-foreground">{report.summary}</p>
        </section>
      )}
      <section>
        <p className="label-mono text-primary">Twelve signals</p>
        <h3 className="mt-1 text-2xl">Skin-signal breakdown</h3>
        <ul className="mt-3 divide-y border-y">
          {report.signals.map(
            ({ key, label, score, grade, explanation, supportiveIngredients }) => (
              <li key={key} className="py-2">
                <details>
                  <summary className="cursor-pointer">
                    <span className="inline-grid w-[calc(100%-1.25rem)] grid-cols-[1fr_auto] items-center gap-2 text-sm md:grid-cols-[minmax(9rem,0.7fr)_2fr_auto]">
                      <span className="font-medium">{label}</span>
                      {score !== undefined && (
                        <SignalBar value={score} className="hidden md:block" />
                      )}
                      <span className="justify-self-end text-xs tabular-nums text-muted-foreground">
                        {score === undefined ? grade : `${score}/100 · ${grade}`}
                      </span>
                    </span>
                  </summary>
                  <p className="mt-2 pl-4 text-sm text-muted-foreground">{explanation}</p>
                  {supportiveIngredients.length > 0 && (
                    <p className="mt-1 pl-4 text-xs text-primary">
                      Ingredient families · {supportiveIngredients.join(", ")}
                    </p>
                  )}
                </details>
              </li>
            ),
          )}
        </ul>
      </section>
      <section>
        <h3 className="font-serif text-2xl">Capture quality</h3>
        {report.evidence?.rgb && (
          <details className="mt-3 rounded-lg border p-3 text-sm">
            <summary className="cursor-pointer font-medium">
              RGB image metrics · {report.evidence.rgb.confidence} confidence
            </summary>
            <p className="mt-2 text-muted-foreground">
              Glare coverage {Math.round(report.evidence.rgb.glareCoverage * 100)}% · Left/right
              lighting difference {Math.round(report.evidence.rgb.imbalance * 100)}%
            </p>
            <p className="mt-2 text-muted-foreground">
              Use even, soft light. Turn off the flash and photograph bare skin when practical.
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr>
                    {["Zone", "Redness", "Pigment contrast", "Texture", "Shine"].map((label) => (
                      <th key={label} scope="col" className="p-2">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.evidence.rgb.zones.map(({ zone, redness, pigment, texture, shine }) => (
                    <tr key={zone} className="border-t">
                      <th scope="row" className="p-2 font-medium">
                        {zone}
                      </th>
                      {[redness, pigment, texture, shine].map((value, index) => (
                        <td key={index} className="p-2">
                          {Math.round(value * 100)}%
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
        {report.checks.length ? (
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            {report.checks.map(({ label, status, note }) => (
              <div key={label} className="rounded-lg border p-3">
                <dt className="font-medium capitalize">
                  {label} · {status}
                </dt>
                <dd className="mt-1 text-muted-foreground">{note}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Capture checks unavailable for this report.
          </p>
        )}
      </section>
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-2xl">Your matched routine</h3>
          <div className="flex gap-1 rounded-md border p-1" aria-label="Routine time">
            {(["am", "pm"] as const).map((slot) => (
              <Button
                key={slot}
                size="sm"
                variant={period === slot ? "secondary" : "ghost"}
                aria-pressed={period === slot}
                onClick={() => setPeriod(slot)}
              >
                {slot === "am" ? "Morning" : "Evening"}
              </Button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-sm">
          {report.onDevice ? "Photo-estimated skin type" : "Selected skin type"}:{" "}
          {report.skinType ?? (report.onDevice ? "Uncertain" : "Not set")}
        </p>
        {report.evidence?.skinTypeReason && (
          <p className="mt-1 text-sm text-muted-foreground">{report.evidence.skinTypeReason}</p>
        )}
        {!!report.evidence?.photos?.length && report.evidence.photos.length > 1 && (
          <ul
            aria-label="Evidence from each photo"
            className="my-3 space-y-1 text-sm text-muted-foreground"
          >
            {report.evidence.photos.map((photo, index) => {
              const description = describeCaptureEvidence(photo, index);
              return <li key={description}>{description}</li>;
            })}
          </ul>
        )}
        <p className="mt-1 text-sm text-muted-foreground">{report.productBasis}</p>
        {report.sunburnAdvice && (
          <div className="mt-3 rounded-md border bg-secondary/40 p-3 text-sm text-muted-foreground">
            <p>
              {report.sunburnAdvice.text}{" "}
              <a
                href={report.sunburnAdvice.url}
                className="text-primary underline"
                target="_blank"
                rel="noreferrer"
              >
                NHS sunburn guidance
              </a>
            </p>
            {report.sunburnAdvice.petrolatum && (
              <p className="mt-1">{report.sunburnAdvice.petrolatum}</p>
            )}
          </div>
        )}
        {matchesLoading && (
          <p role="status" className="mt-3 text-sm">
            Loading product matches…
          </p>
        )}
        {matchesError && (
          <p role="alert" className="mt-3 text-sm">
            Could not load ingredient matches. Refresh to retry.
          </p>
        )}
        {!matchesLoading && !matchesError && !scoped.length && (
          <p className="mt-3 text-sm text-muted-foreground">
            No ingredient matches are available for these inputs.
          </p>
        )}
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {scoped.map(({ product, reasons, fragrance }) => {
            const url = inciSourceUrl(product.source_url);
            return (
              <li key={product.id} className="rounded-lg border bg-card p-4">
                <p className="label-mono text-muted-foreground">
                  {product.brand} · {product.kind}
                </p>
                <h4 className="mt-2 font-medium">{product.name}</h4>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {reasons.map(({ label, role }) => (
                    <li key={label}>
                      <strong>{label}</strong> · {role}
                    </li>
                  ))}
                </ul>
                {fragrance && <p className="mt-2 text-sm text-warn">The label lists fragrance.</p>}
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-sm text-primary underline"
                  >
                    View ingredient source <ExternalLink className="size-3" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function DownloadScanReport({
  report,
  disabled,
  photo,
}: {
  report: ScanReport;
  disabled?: boolean;
  photo?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function download() {
    setBusy(true);
    setError(false);
    try {
      const { createScanReportPdf } = await import("@/lib/skin/scan-report-pdf");
      const bytes = await createScanReportPdf(report, photo);
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `skingrad-report-${report.id}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Button type="button" variant="outline" onClick={download} disabled={disabled || busy}>
        <Download /> {busy ? "Preparing PDF…" : "Download PDF"}
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-sm">
          Could not generate your PDF. Try again.
        </p>
      )}
    </div>
  );
}
