import { useEffect, useState } from "react";
import faceHero from "@/assets/face-hero.jpg";
import { Corners, SignalBar } from "./ui";

// Normalised landmark points (x,y in %) roughly following the portrait's face.
const PTS: [number, number][] = [
  [50, 18], [38, 22], [62, 22], [30, 32], [70, 32], [36, 38], [64, 38], [44, 39], [56, 39],
  [50, 46], [46, 52], [54, 52], [27, 46], [73, 46], [33, 58], [67, 58], [42, 61], [58, 61],
  [50, 62], [50, 68], [38, 70], [62, 70], [50, 76],
];
const TRI: [number, number, number][] = [
  [0, 1, 2], [1, 3, 5], [2, 4, 6], [1, 5, 7], [2, 6, 8], [7, 8, 9], [1, 7, 0], [2, 8, 0],
  [5, 7, 10], [6, 8, 11], [9, 10, 11], [3, 12, 5], [4, 13, 6], [12, 14, 5], [13, 15, 6],
  [10, 16, 14], [11, 17, 15], [16, 18, 17], [18, 19, 16], [18, 19, 17], [14, 20, 16], [15, 21, 17],
  [20, 22, 19], [21, 22, 19],
];

const READOUTS = [
  { k: "Hydration", v: 78 },
  { k: "Texture", v: 71 },
  { k: "Radiance", v: 84 },
  { k: "Tone", v: 69 },
];
const STAGES = ["Mapping face", "Checking light", "Reviewing visible signals", "Calculating score"];

export function HeroScan() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((x) => (x + 1) % 400), 50);
    return () => clearInterval(id);
  }, []);
  const progress = Math.min(1, (t % 200) / 140);
  const stage = STAGES[Math.min(STAGES.length - 1, Math.floor(progress * STAGES.length))];
  const score = Math.round(76 * progress);

  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg border border-border bg-card">
        <img src={faceHero} alt="Person being scanned by SkinGrad" width={1024} height={1280} className="absolute inset-0 h-full w-full object-cover opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-background/20" />
        <div className="grid-lines absolute inset-0 opacity-40" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          {TRI.map(([a, b, c], i) => (
            <polygon
              key={i}
              points={`${PTS[a][0]},${PTS[a][1]} ${PTS[b][0]},${PTS[b][1]} ${PTS[c][0]},${PTS[c][1]}`}
              fill="none"
              stroke="var(--primary)"
              strokeWidth={0.15}
              opacity={progress > i / TRI.length ? 0.55 : 0}
              style={{ transition: "opacity .4s" }}
            />
          ))}
          {PTS.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={0.55} fill="var(--signal)" opacity={progress > i / PTS.length ? 1 : 0.15} />
          ))}
          <ellipse cx="50" cy="46" rx="27" ry="35" fill="none" stroke="var(--bone)" strokeOpacity={0.35} strokeWidth={0.25} strokeDasharray="1 1.2" />
        </svg>
        <div className="scan-beam animate-scan absolute inset-x-0 h-0.5" />
        <Corners className="m-4" />

        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-md border border-border bg-background/70 px-2.5 py-1.5 backdrop-blur">
          <span className="size-1.5 animate-blink rounded-full bg-signal" />
          <span className="label-mono text-foreground">Live demo</span>
        </div>
        <div className="absolute right-4 top-4 rounded-md border border-border bg-background/70 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground backdrop-blur">
          LIGHT <span className="text-signal">GOOD</span> · DIST <span className="text-signal">OK</span>
        </div>

        <div className="absolute inset-x-4 bottom-4 grid grid-cols-[auto_1fr] gap-4 rounded-md border border-border bg-background/75 p-4 backdrop-blur-md">
          <div className="border-r border-border pr-4">
            <div className="label-mono text-muted-foreground">SkinGrad</div>
            <div className="font-serif text-5xl leading-none tabular-nums">{score}</div>
          </div>
          <div className="space-y-2">
            <div className="label-mono flex items-center justify-between text-primary">
              <span>{stage}…</span>
              <span className="tabular-nums">{Math.round(progress * 100)}%</span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {READOUTS.map((r) => (
                <div key={r.k}>
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>{r.k}</span>
                    <span className="font-mono text-foreground">{Math.round(r.v * progress)}</span>
                  </div>
                  <SignalBar value={r.v * progress} className="h-1" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
