import type { AppearanceEvidence } from "@/lib/skin/appearance-evidence";

export const markerStyles = {
  texture: { label: "Visible texture contrast", color: "#f0b94c" },
  tone: { label: "Local tone variation", color: "#77e0d5" },
};

export function ReportPhoto({ photo, evidence }: { photo: string; evidence?: AppearanceEvidence }) {
  const markings = evidence?.markers ?? [];
  return (
    <figure className="space-y-2">
      <div className="relative inline-block max-w-64 overflow-hidden rounded-lg border">
        <img src={photo} alt="Saved cropped scan photo" className="block h-auto w-full" />
        <svg
          aria-hidden="true"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full"
        >
          {markings.map(({ signal, region, x, y, rx, ry }) => (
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
            {markings.map(({ signal, region }) => (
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
  );
}
