import { PDFDocument, StandardFonts, rgb, type PDFImage } from "pdf-lib";
import { buildLens, decomposeRGB } from "../skinVision";
import { describeCaptureEvidence } from "./appearance-evidence";
import { reportLenses, reportOverview } from "./report-presentation";
import { colourFindingsLimit, specialCaptureModes, type ScanReport } from "./scan-report";
import { bandLabel } from "./signals";

const width = 841.89;
const height = 595.28;
const margin = 28;
const inner = width - 2 * margin;
const ink = rgb(0.09, 0.13, 0.13);
const muted = rgb(0.37, 0.43, 0.42);
const teal = rgb(0.04, 0.42, 0.4);
const coral = rgb(0.87, 0.37, 0.32);
const gold = rgb(0.73, 0.48, 0.16);
const rule = rgb(0.86, 0.89, 0.87);
const paper = rgb(0.965, 0.97, 0.953);
const white = rgb(1, 1, 1);
const accents = { teal, coral, gold };

async function exportLensImages(photo: string) {
  if (typeof document === "undefined") return [];
  const source = new Image();
  source.src = photo;
  await source.decode();
  const canvas = document.createElement("canvas");
  const factor = Math.min(1, 330 / Math.max(source.width, source.height));
  canvas.width = Math.max(1, Math.round(source.width * factor));
  canvas.height = Math.max(1, Math.round(source.height * factor));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return [];
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const original = context.getImageData(0, 0, canvas.width, canvas.height);
  const metrics = decomposeRGB(original);
  return reportLenses.slice(1).map(({ key }) => {
    const frame = context.createImageData(canvas.width, canvas.height);
    frame.data.set(buildLens(original, metrics, key));
    context.putImageData(frame, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.86);
  });
}

export async function createScanReportPdf(report: ScanReport, photo?: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle("SkinGrad skin report");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.Courier);
  const digest = reportOverview(report);
  let page = pdf.addPage([width, height]);
  let preview: PDFImage | undefined;
  let previews: PDFImage[] = [];
  if (photo && photo.length <= 500_000 && /^data:image\/jpeg;base64,/i.test(photo)) {
    try {
      preview = await pdf.embedJpg(photo);
      const lenses = await exportLensImages(photo);
      previews = await Promise.all(lenses.map((image) => pdf.embedJpg(image)));
    } catch {
      // Even if the local browser cannot render the simulated tiles, retain the standard capture.
    }
  }
  type TextStyle = { size?: number; font?: typeof regular; color?: typeof ink; maxWidth?: number };
  function wrap(value: string, font: typeof regular, size: number, maxWidth: number) {
    const safe = Array.from(value.normalize("NFC").replace(/[–—‑]/g, "-"), (character) => {
      try {
        font.encodeText(character);
        return character;
      } catch {
        return "?";
      }
    }).join("");
    const lines: string[] = [];
    let line = "";
    for (const word of safe.trim().split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const character of word) {
        if (font.widthOfTextAtSize(line + character, size) > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function write(value: string, x: number, y: number, options: TextStyle = {}) {
    const { size = 10, font = regular, color = ink, maxWidth = width - margin - x } = options;
    for (const line of wrap(value, font, size, maxWidth)) {
      page.drawText(line, { x, y, size, font, color });
      y -= size + 3;
    }
    return y;
  }

  function tag(value: string, x: number, y: number, color = teal) {
    write(value.toUpperCase(), x, y, { size: 8, font: mono, color });
  }
  function divider(y: number) {
    page.drawLine({
      start: { x: margin, y },
      end: { x: width - margin, y },
      color: rule,
      thickness: 0.7,
    });
  }
  function header() {
    page.drawRectangle({ x: 0, y: height - 48, width, height: 48, color: paper });
    page.drawRectangle({
      x: margin,
      y: height - 33,
      width: 16,
      height: 16,
      borderColor: teal,
      borderWidth: 0.7,
    });
    page.drawCircle({ x: margin + 8, y: height - 25, size: 3, color: teal });
    write("SkinGrad", margin + 24, height - 29, { size: 15, font: bold, color: teal });
    tag("Skin report", width - 107, height - 27);
    divider(height - 48);
  }
  function section(label: string, title: string, nextPage = true) {
    if (nextPage) {
      page = pdf.addPage([width, height]);
      header();
    }
    tag(label, margin, height - 80);
    write(title, margin, height - 110, { size: 29 });
    return height - 135;
  }
  function bar(x: number, y: number, length: number, score: number | undefined, color = teal) {
    page.drawRectangle({ x, y, width: length, height: 3, color: rule });
    if (score) page.drawRectangle({ x, y, width: (length * score) / 100, height: 3, color });
  }
  function centered(text: string, x: number, y: number, size: number, font = regular, color = ink) {
    write(text, x - font.widthOfTextAtSize(text, size) / 2, y, { size, font, color });
  }
  function ring(x: number, y: number) {
    const radius = 61;
    page.drawCircle({ x, y, size: radius, borderWidth: 6, borderColor: rule });
    for (let index = 0; index < 100; index++) {
      const a = (index * 2 * Math.PI) / 100 + Math.PI / 2;
      const b = ((index + 1.08) * 2 * Math.PI) / 100 + Math.PI / 2;
      if (index < report.overall)
        page.drawLine({
          start: { x: x + radius * Math.cos(a), y: y + radius * Math.sin(a) },
          end: { x: x + radius * Math.cos(b), y: y + radius * Math.sin(b) },
          color: teal,
          thickness: 6,
        });
      if (index % 2 === 0)
        page.drawLine({
          start: { x: x + 67 * Math.cos(a), y: y + 67 * Math.sin(a) },
          end: { x: x + 70 * Math.cos(a), y: y + 70 * Math.sin(a) },
          color: rule,
          thickness: 0.6,
        });
    }
    centered(String(report.overall), x, y - 7, 47, bold);
    centered("/ 100", x, y - 31, 10, mono, muted);
  }
  function image(
    tile: PDFImage,
    x: number,
    top: number,
    maxW: number,
    maxH: number,
    markers = false,
  ) {
    const size = tile.scaleToFit(maxW, maxH);
    const left = x + (maxW - size.width) / 2;
    const bottom = top - size.height;
    page.drawImage(tile, { x: left, y: bottom, ...size });
    if (markers)
      for (const marker of report.evidence?.markers ?? []) {
        page.drawEllipse({
          x: left + marker.x * size.width,
          y: bottom + (1 - marker.y) * size.height,
          xScale: marker.rx * size.width,
          yScale: marker.ry * size.height,
          borderWidth: 1.4,
          borderColor: marker.signal === "texture" ? gold : rgb(0.42, 0.86, 0.78),
          borderDashArray: marker.signal === "tone" ? [3, 2] : undefined,
        });
      }
    return bottom;
  }

  header();
  tag("SkinGrad skin report", margin, 520);
  write(`No. ${report.id.slice(0, 8).toUpperCase()} · ${report.dateLabel} (UK time)`, margin, 504, {
    size: 9,
    font: mono,
    color: muted,
  });
  if (report.sample) tag("Demonstration data", width - 137, 520);
  divider(491);
  ring(98, 393);
  tag(report.sample ? "Example grade" : bandLabel(report.overall), 192, 461);
  write(report.sample ? "Demonstration skin report" : "Your SkinGrad Score", 192, 430, {
    size: 33,
  });
  let y = write(report.assessment, 192, 405, {
    size: 11,
    color: muted,
    maxWidth: preview ? 431 : 605,
  });
  y = write(report.overallExplanation, 192, y - 4, {
    size: 10,
    color: muted,
    maxWidth: preview ? 431 : 605,
  });
  for (const [index, [key, value]] of [
    ["Skin type", report.skinType ?? (report.onDevice ? "Uncertain" : "Not set")],
    ["Focus", digest.focus ?? "Unmeasured"],
    ["Signals", `${digest.measured} / ${report.signals.length}`],
    ["Image confidence", digest.confidence],
  ].entries()) {
    const x = 192 + (preview ? 108 : 145) * index;
    tag(key, x, y - 14, muted);
    write(value, x, y - 30, {
      size: 10,
      color: key === "Image confidence" ? teal : ink,
      maxWidth: preview ? 102 : 139,
    });
  }
  if (preview) image(preview, width - margin - 153, 474, 153, 170, true);
  page.drawRectangle({ x: 0, y: 45, width, height: 256, color: paper });
  divider(301);
  tag("Six dimensions", margin, 277);
  write("Report overview", margin, 252, { size: 24 });
  if (digest.strongest)
    write(`Strongest · ${digest.strongest}`, width - margin - 235, 254, { size: 9, color: muted });
  const cardWidth = inner / 3;
  digest.dimensions.forEach(({ label, colour, score, grade }, index) => {
    const x = margin + (index % 3) * cardWidth;
    const top = 232 - Math.floor(index / 3) * 85;
    const accent = accents[colour];
    page.drawRectangle({
      x,
      y: top - 85,
      width: cardWidth,
      height: 85,
      color: white,
      borderColor: rule,
      borderWidth: 0.6,
    });
    tag(String(index + 1).padStart(2, "0"), x + 13, top - 15, muted);
    page.drawCircle({ x: x + cardWidth - 15, y: top - 13, size: 2.6, color: accent });
    write(label, x + 13, top - 32, { size: 11 });
    write(score === undefined ? "Unmeasured" : `${score} / 100`, x + 13, top - 51, {
      size: score === undefined ? 12 : 17,
      font: bold,
    });
    bar(x + 13, top - 64, cardWidth - 26, score, accent);
    write(grade, x + 13, top - 77, { size: 8, color: muted });
  });

  y = section("Five light views", "One face, five perspectives");
  y = write(
    "Standard light shows the saved capture. The four other views are simulations from the same RGB image.",
    margin,
    y,
    { color: muted },
  );
  const tiles = preview ? [preview, ...previews] : [];
  if (tiles.length) {
    const tileWidth = (inner - 4 * 10) / 5;
    tiles.forEach((tile, index) => {
      const x = margin + index * (tileWidth + 10);
      const top = y - 9;
      page.drawRectangle({ x, y: top - 166, width: tileWidth, height: 166, color: paper });
      image(tile, x, top, tileWidth, 166);
      write(reportLenses[index].label, x, top - 182, { size: 10, font: bold });
      write(reportLenses[index].caption, x, top - 196, { size: 8, color: muted });
    });
    y -= 221;
    for (const marker of report.evidence?.markers ?? []) {
      y = write(
        `Marked on the cover photo · ${marker.signal === "texture" ? "Visible texture contrast" : "Local tone variation"} · ${marker.region}`,
        margin,
        y,
        { size: 9, color: muted },
      );
    }
  } else {
    y = write("The cropped scan photo is unavailable in this export.", margin, y - 7, {
      color: muted,
    });
  }
  y = write(
    `Dedicated equipment is required for actual ${specialCaptureModes.join(", ")} captures.`,
    margin,
    y - 4,
    { size: 9, color: muted },
  );
  divider(y - 5);
  const rgbMetrics = report.evidence?.rgb;
  if (rgbMetrics) {
    const xPositions = [margin + 8, 230, 365, 515, 662];
    y -= 23;
    write("RGB appearance by facial zone", margin, y, { size: 16 });
    y -= 19;
    ["Facial zone", "Redness", "Pigment contrast", "Texture", "Shine"].forEach((label, index) =>
      tag(label, xPositions[index], y, muted),
    );
    y -= 11;
    for (const [index, { zone, redness, pigment, texture, shine }] of rgbMetrics.zones.entries()) {
      page.drawRectangle({
        x: margin,
        y: y - 15,
        width: inner,
        height: 17,
        color: index % 2 === 0 ? paper : white,
      });
      const values = [
        zone,
        ...[redness, pigment, texture, shine].map((value) => `${Math.round(value * 100)}%`),
      ];
      values.forEach((value, column) =>
        write(value, xPositions[column], y - 9, { size: 9, font: column === 0 ? bold : regular }),
      );
      y -= 17;
    }
  }

  y = section("Twelve signals", "Skin-signal breakdown");
  if (report.colourFindings.length) {
    y = write("Visible redness, pigmentation and dark spots", margin, y, {
      size: 15,
      font: bold,
      color: teal,
    });
    for (const { key, label, score, grade, description, region } of report.colourFindings) {
      y = write(`${label} · ${score}/100 · ${grade}`, margin, y - 1, { size: 10, font: bold });
      const location =
        region && key !== "spots" ? ` Strongest contrast among sampled zones: ${region}.` : "";
      y = write(description + location, margin, y, { size: 9, color: muted });
    }
    y = write(colourFindingsLimit, margin, y - 2, { size: 9, color: muted });
    y -= 11;
  }
  if (report.summary) y = write(report.summary, margin, y, { size: 9, color: muted });
  y -= 5;
  for (const signal of report.signals) {
    if (y < 68) y = section("Twelve signals", "Skin-signal breakdown continued");
    divider(y + 3);
    write(signal.label, margin, y - 11, { size: 10, font: bold, maxWidth: 206 });
    bar(235, y - 10, width - 420, signal.score);
    tag(signal.grade, width - 165, y - 10, muted);
    if (signal.score !== undefined)
      write(`${signal.score}/100`, width - margin - 38, y - 11, { font: bold });
    const detailY = y - 21;
    const noteEnd = write(signal.explanation, margin, detailY, {
      size: 8.5,
      color: muted,
      maxWidth: 474,
    });
    const ingredientsEnd = signal.supportiveIngredients.length
      ? write(`Ingredient families · ${signal.supportiveIngredients.join(", ")}`, 522, detailY, {
          size: 8,
          color: teal,
        })
      : detailY;
    y = Math.min(noteEnd, ingredientsEnd);
  }

  y = section("Ingredient-led skincare", "Your matched routine");
  y = write(report.productBasis, margin, y, { color: muted });
  if (report.sunburnAdvice) {
    y = write(report.sunburnAdvice.text, margin, y - 3, { size: 9, color: muted });
    if (report.sunburnAdvice.petrolatum)
      y = write(report.sunburnAdvice.petrolatum, margin, y, { size: 9, color: muted });
    y = write(report.sunburnAdvice.url, margin, y, { size: 9, color: teal });
  }
  y = write(
    `${report.onDevice ? "Photo-estimated skin type" : "Selected skin type"} · ${report.skinType ?? (report.onDevice ? "Uncertain" : "Not set")}`,
    margin,
    y - 5,
    { font: bold },
  );
  if (report.evidence?.skinTypeReason)
    y = write(report.evidence.skinTypeReason, margin, y, { size: 9, color: muted });
  y -= 7;
  if (!report.products.length)
    y = write("No ingredient matches are available for these inputs.", margin, y, { color: muted });
  const colWidth = (inner - 12) / 2;
  for (let i = 0; i < report.products.length; i += 2) {
    const cards = report.products.slice(i, i + 2);
    const names = cards.map(({ product }) => wrap(product.name, bold, 12, colWidth - 22).length);
    const reasonLines = cards.map(({ reasons }) =>
      reasons.reduce(
        (total, { label, role }) =>
          total + wrap(`${label} · ${role}`, regular, 8.4, colWidth - 22).length,
        0,
      ),
    );
    const cardHeight =
      52 + Math.max(...names.map((lines, index) => (lines - 1) * 15 + reasonLines[index] * 11.4));
    if (y - cardHeight < 55)
      y = section("Ingredient-led skincare", "Your matched routine continued");
    cards.forEach(({ product, reasons, fragrance }, index) => {
      const x = margin + index * (colWidth + 12);
      page.drawRectangle({
        x,
        y: y - cardHeight,
        width: colWidth,
        height: cardHeight,
        color: paper,
        borderColor: rule,
        borderWidth: 0.7,
      });
      const slot =
        product.routine_slot === "am"
          ? "Morning"
          : product.routine_slot === "pm"
            ? "Evening"
            : "AM / PM";
      write(`${product.brand} · ${product.kind} · ${slot}`, x + 10, y - 13, {
        size: 8,
        color: teal,
        font: mono,
        maxWidth: colWidth - 22,
      });
      let top = write(product.name, x + 10, y - 31, {
        size: 12,
        font: bold,
        maxWidth: colWidth - 22,
      });
      for (const reason of reasons)
        top = write(`${reason.label} · ${reason.role}`, x + 10, top, {
          size: 8.4,
          color: muted,
          maxWidth: colWidth - 22,
        });
      if (fragrance)
        write("The label lists fragrance.", x + 10, top, {
          size: 8,
          color: muted,
          maxWidth: colWidth - 22,
        });
    });
    y -= cardHeight + 9;
  }

  if (y < 183) y = section("Capture evidence", "Capture checks and photo evidence");
  else {
    y -= 9;
    divider(y + 8);
    y = write("Capture checks and photo evidence", margin, y - 9, { size: 16 });
  }
  if (rgbMetrics) {
    const { confidence, glareCoverage, imbalance } = rgbMetrics;
    y = write(
      `RGB confidence: ${confidence}. Glare coverage: ${Math.round(glareCoverage * 100)}%. Left/right lighting difference: ${Math.round(imbalance * 100)}%.`,
      margin,
      y - 2,
      { size: 9 },
    );
  }
  for (const check of report.checks)
    y = write(`${check.label} (${check.status}): ${check.note}`, margin, y, {
      size: 9,
      color: muted,
    });
  if (!report.checks.length)
    y = write("Capture checks unavailable for this report.", margin, y, { size: 9, color: muted });
  for (const [index, item] of (report.evidence?.photos ?? []).entries()) {
    y = write(describeCaptureEvidence(item, index), margin, y, { size: 9, color: muted });
  }
  write(
    "For cosmetic guidance only. Ingredient lists do not establish individual suitability.",
    margin,
    Math.max(y - 6, 41),
    { size: 8, color: muted },
  );

  const pages = pdf.getPages();
  pages.forEach((entry, index) => {
    entry.drawLine({
      start: { x: margin, y: 34 },
      end: { x: width - margin, y: 34 },
      color: rule,
      thickness: 0.6,
    });
    entry.drawText("SKINGRAD  /  COSMETIC APPEARANCE REPORT", {
      x: margin,
      y: 20,
      size: 7.5,
      font: mono,
      color: muted,
    });
    entry.drawText(`${index + 1} / ${pages.length}`, {
      x: width - margin - 22,
      y: 20,
      size: 8.5,
      font: regular,
      color: muted,
    });
  });
  return pdf.save();
}
