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
  return (
    <div className="space-y-7">
      {report.summary && <section className="rounded-lg border bg-card p-4">
        <h3 className="font-serif text-2xl">What to focus on</h3>
        <p className="mt-2 text-sm text-muted-foreground">{report.summary}</p>
      </section>}
      <section>
        <h3 className="font-serif text-2xl">Skin signal breakdown</h3>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {report.signals.map(
            ({ key, label, score, grade, explanation, supportiveIngredients }) => (
              <li key={key} className="rounded-lg border p-3">
                <p className="text-sm font-medium">
                  {label} · {score === undefined ? grade : `${score}/100 · ${grade}`}
                </p>
                {score !== undefined && <SignalBar value={score} className="mt-2" />}
                <p className="mt-2 text-sm text-muted-foreground">{explanation}</p>
                {supportiveIngredients.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    <strong>Ingredient families</strong> · {supportiveIngredients.join(", ")}
                  </p>
                )}
              </li>
            ),
          )}
        </ul>
      </section>
      <section>
        <h3 className="font-serif text-2xl">Capture quality</h3>
        {report.evidence?.rgb && <details className="mt-3 rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer font-medium">RGB image metrics · {report.evidence.rgb.confidence} confidence</summary>
          <p className="mt-2 text-muted-foreground">Glare coverage {Math.round(report.evidence.rgb.glareCoverage * 100)}% · Left/right lighting difference {Math.round(report.evidence.rgb.imbalance * 100)}%</p>
          <p className="mt-2 text-muted-foreground">Use even, soft light. Turn off the flash and photograph bare skin when practical.</p>
          <div className="mt-2 overflow-x-auto"><table className="min-w-full text-left text-xs">
            <thead><tr>{["Zone", "Redness", "Pigment contrast", "Texture", "Shine"].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}</tr></thead>
            <tbody>{report.evidence.rgb.zones.map(({ zone, redness, pigment, texture, shine }) => <tr key={zone} className="border-t"><th scope="row" className="p-2 font-medium">{zone}</th>{[redness, pigment, texture, shine].map((value, index) => <td key={index} className="p-2">{Math.round(value * 100)}%</td>)}</tr>)}</tbody>
          </table></div>
        </details>}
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
        <h3 className="font-serif text-2xl">Suggested products</h3>
        <p className="mt-2 text-sm">{report.onDevice ? "Photo-estimated skin type" : "Selected skin type"}: {report.skinType ?? (report.onDevice ? "Uncertain" : "Not set")}</p>
        {report.evidence?.skinTypeReason && <p className="mt-1 text-sm text-muted-foreground">{report.evidence.skinTypeReason}</p>}
        {!!report.evidence?.photos?.length && report.evidence.photos.length > 1 && (
          <ul aria-label="Evidence from each photo" className="my-3 space-y-1 text-sm text-muted-foreground">
            {report.evidence.photos.map((photo, index) => {
              const description = describeCaptureEvidence(photo, index);
              return <li key={description}>{description}</li>;
            })}
          </ul>
        )}
        <p className="mt-1 text-sm text-muted-foreground">{report.productBasis}</p>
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
        {!matchesLoading && !matchesError && !report.products.length && (
          <p className="mt-3 text-sm text-muted-foreground">
            No ingredient matches are available for these inputs.
          </p>
        )}
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {report.products.map(({ product, reasons, fragrance }) => {
            const url = inciSourceUrl(product.source_url);
            return (
              <li key={product.id} className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">
                  {product.brand} · {product.kind}
                </p>
                <h4 className="font-medium">{product.name}</h4>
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
