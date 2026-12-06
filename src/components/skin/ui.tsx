import productsImg from "@/assets/products.jpg";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/skin/catalog";

export const DISCLAIMER =
  "SkinGrad provides cosmetic guidance based on the visible appearance of your skin. Results may be affected by lighting, positioning, camera quality, cosmetics and other factors. SkinGrad does not provide medical advice, diagnosis or treatment. Speak with a qualified healthcare professional about persistent or concerning skin changes.";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span aria-hidden className="relative grid size-6 place-items-center rounded-[4px] border border-primary/60">
        <span className="size-2 rounded-full bg-primary glow" />
        <span className="absolute inset-x-0 top-1/2 h-px bg-primary/50" />
      </span>
      <span className="text-[17px]">
        Skin<span className="text-primary">Grad</span>
      </span>
    </span>
  );
}

export function Disclaimer({ className }: { className?: string }) {
  return <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>{DISCLAIMER}</p>;
}

export function ScoreRing({
  score,
  size = 180,
  stroke = 10,
  label = "SkinGrad Score",
}: {
  score: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ticks = Array.from({ length: 48 });
  return (
    <div className="relative" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${score} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="sg-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--primary)" />
            <stop offset="100%" stopColor="var(--signal)" />
          </linearGradient>
        </defs>
        {ticks.map((_, i) => {
          const a = (i / ticks.length) * Math.PI * 2;
          const r1 = size / 2 - 1;
          const r2 = size / 2 - 5;
          const coordinate = (offset: number) => (size / 2 + offset).toFixed(4);
          return (
            <line
              key={i}
              x1={coordinate(Math.cos(a) * r1)}
              y1={coordinate(Math.sin(a) * r1)}
              x2={coordinate(Math.cos(a) * r2)}
              y2={coordinate(Math.sin(a) * r2)}
              stroke="var(--border)"
              strokeWidth={1}
            />
          );
        })}
        <circle cx={size / 2} cy={size / 2} r={r - 8} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r - 8}
          fill="none"
           stroke="var(--primary)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (score / 100) * c * ((r - 8) / r)}
           style={{ transition: "stroke-dashoffset 240ms ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="font-serif leading-none" style={{ fontSize: size * 0.36 }}>
            {score}
          </div>
          <div className="label-mono mt-1 text-muted-foreground">/ 100</div>
        </div>
      </div>
    </div>
  );
}

export function SignalBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("relative h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div
        className="absolute inset-y-0 left-0 rounded-full bg-gradient-signal"
         style={{ width: `${value}%`, transition: "width 240ms ease-out" }}
      />
    </div>
  );
}

const SLOT_X = [0, 14, 43, 68, 94, 100];
export function ProductImage({ product, className }: { product: Pick<Product, "image" | "name">; className?: string }) {
  return (
    <div
      role="img"
      aria-label={product.name}
      className={cn("aspect-square w-full rounded-md bg-secondary", className)}
      style={{
        backgroundImage: `url(${productsImg})`,
        backgroundSize: "300% 200%",
        backgroundPosition: `${SLOT_X[product.image]}% 54%`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

export function Corners({ className }: { className?: string }) {
  const base = "absolute size-5 border-primary";
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0", className)}>
      <span className={cn(base, "left-0 top-0 border-l-2 border-t-2")} />
      <span className={cn(base, "right-0 top-0 border-r-2 border-t-2")} />
      <span className={cn(base, "bottom-0 left-0 border-b-2 border-l-2")} />
      <span className={cn(base, "bottom-0 right-0 border-b-2 border-r-2")} />
    </div>
  );
}
