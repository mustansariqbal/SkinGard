import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { decomposeRGB, estimateRGBSignals } from "../../../src/lib/skinVision.ts";

const input = process.argv[2];
if (!input) throw new Error("Provide the benchmark fixture directory.");
const labels = (await readFile(join(input, "labels.tsv"), "utf8")).trim().split("\n");
const methods = ["still-like", "video-like"];
const totals = Object.fromEntries(methods.map((mode) => [mode, { errors: [], red: 0, dark: 0 }]));
const highest = (zones, metric) => [...zones].sort((a, b) => b[metric] - a[metric])[0]?.zone;

async function analyse(name, method) {
  const data = new Uint8ClampedArray(await readFile(join(input, `${name}.${method}.rgba`)));
  const rgb = decomposeRGB({ data, width: 267, height: 320 });
  return { zones: rgb.zones, scores: estimateRGBSignals(rgb) };
}

for (const label of labels) {
  const [name, red, dark] = label.split("\t");
  const reference = await analyse(name, "reference");
  for (const method of methods) {
    const trial = await analyse(name, method);
    for (const key of Object.keys(reference.scores)) {
      totals[method].errors.push(Math.abs(reference.scores[key] - trial.scores[key]));
    }
    totals[method].red += Number(highest(trial.zones, "redness") === red);
    totals[method].dark += Number(highest(trial.zones, "pigment") === dark);
  }
}
for (const [method, { errors, red, dark }] of Object.entries(totals)) {
  const mean = errors.reduce((sum, value) => sum + value, 0) / errors.length;
  console.log(`${method}: mean deviation ${mean.toFixed(2)}/100 across ${errors.length} comparisons; redness ${red}/${labels.length}; darker contrast ${dark}/${labels.length}`);
}
