import { useState } from "react";
import type { AppearanceEvidence } from "@/lib/skin/appearance-evidence";

export const markerStyles = {
  texture: { label: "Visible texture contrast", color: "#f0b94c" },
  tone: { label: "Local tone variation", color: "#77e0d5" },
};

export function ReportPhoto({
  photo,
  evidence,
  interactive = false,
  initialSignal = "all",
}: {
  photo: string;
  evidence?: AppearanceEvidence;
  interactive?: boolean;
  initialSignal?: keyof typeof markerStyles | "all";
}) {
  const markings = evidence?.markers ?? [];
  const [opacity, setOpacity] = useState(100);
  const [showOriginal, setShowOriginal] = useState(false);
  const [selectedSignal, setSelectedSignal] = useState<keyof typeof markerStyles | "all">(initialSignal);
  const availableSignals = [...new Set(markings.map(({ signal }) => signal))];
  const visibleMarkings = markings.filter(
    ({ signal }) => selectedSignal === "all" || signal === selectedSignal,
  );
  return (
    <div className="space-y-3">
      <figure className="space-y-2">
        <div className="relative inline-block max-w-64 overflow-hidden rounded-lg border">
          <img src={photo} alt="Saved cropped scan photo" className="block h-auto w-full" />
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 size-full"
            style={{ opacity: showOriginal ? 0 : opacity / 100 }}
          >
            {visibleMarkings.map(({ signal, region, x, y, rx, ry }) => (
              <ellipse
                key={signal + region}
                cx={x * 1000}
                cy={y * 1000}
                rx={rx * 1000}
                ry={ry * 1000}
                fill="none"
                stroke={markerStyles[signal].color}
                strokeWidth="3"
                strokeDasharray={signal === "tone" ? "5 4" : undefined}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        </div>
        <figcaption className="text-sm text-muted-foreground">
          {markings.length === 0 ? (
            "Standard-light photo"
          ) : (
            <ul className="space-y-1">
              {visibleMarkings.map(({ signal, region }) => (
                <li key={signal + region}>
                  <span
                    className="mr-2 inline-block size-2 rounded-full"
                    style={{ background: markerStyles[signal].color }}
                  />
                  {markerStyles[signal].label} · {region}
                </li>
              ))}
            </ul>
          )}
        </figcaption>
      </figure>
      {interactive && markings.length > 0 && (
        <div className="grid max-w-64 gap-3 rounded-lg border p-3 text-sm">
          <label className="grid gap-1">
            Highlighted finding
            <select
              className="rounded-md border bg-background p-2"
              value={selectedSignal}
              onChange={(event) => {
                const selected = availableSignals.find((signal) => signal === event.target.value);
                setSelectedSignal(selected ?? "all");
              }}
            >
              <option value="all">All findings</option>
              {availableSignals.map((signal) => (
                <option key={signal} value={signal}>
                  {markerStyles[signal].label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            Overlay opacity · {opacity}%
            <input
              type="range"
              min="0"
              max="100"
              aria-label="Overlay opacity"
              className="w-full accent-primary"
              value={opacity}
              onChange={(event) => setOpacity(Number(event.target.value))}
              disabled={showOriginal}
            />
          </label>
          <button
            type="button"
            className="rounded-md border px-3 py-2 text-left"
            aria-pressed={showOriginal}
            onClick={() => setShowOriginal(!showOriginal)}
          >
            Show photo without outlines
          </button>
        </div>
      )}
    </div>
  );
}
