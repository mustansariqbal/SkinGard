import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { specialCaptureModes, type ScanReport } from "./scan-report";
import { describeCaptureEvidence } from "./appearance-evidence";

const width = 595.28;
const height = 841.89;
const margin = 46;
const contentWidth = width - margin * 2;
const ink = rgb(0.12, 0.19, 0.17);
const muted = rgb(0.29, 0.36, 0.34);
const green = rgb(0.04, 0.37, 0.29);

export async function createScanReportPdf(report: ScanReport, photo?: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle("SkinGrad scan report");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([width, height]);
  let y = height - margin;

  function line(
    text: string,
    options: { size?: number; heading?: boolean; color?: typeof ink } = {},
  ) {
    const { size = 11, heading = false, color = ink } = options;
    const font = heading ? bold : regular;
    const safe = Array.from(text.normalize("NFC").replace(/[–—‑]/g, "-"), (character) => {
      try {
        font.encodeText(character);
        return character;
      } catch {
        return "?";
      }
    }).join("");
    const lines: string[] = [];
    let current = "";
    for (const word of safe.trim().split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && font.widthOfTextAtSize(candidate, size) > contentWidth) {
        lines.push(current);
        current = "";
      }
      if (font.widthOfTextAtSize(word, size) > contentWidth) {
        for (const character of word) {
          if (font.widthOfTextAtSize(current + character, size) > contentWidth) {
            lines.push(current);
            current = "";
          }
          current += character;
        }
      } else {
        current += current ? " " + word : word;
      }
    }
    lines.push(current);
    for (const value of lines) {
      if (y < margin + size + 14) {
        page = pdf.addPage([width, height]);
        y = height - margin;
        page.drawText("SkinGrad / Scan report", {
          x: margin,
          y,
          size: 10,
          font: bold,
          color: green,
        });
        y -= 26;
      }
      page.drawText(value, { x: margin, y, size, font, color });
      y -= size + 5;
    }
  }

  function heading(text: string) {
    y -= 12;
    if (y < margin + 65) y = margin;
    line(text, { size: 15, heading: true, color: green });
  }

  line("SKINGRAD", { size: 11, heading: true, color: green });
  y -= 12;
  line(report.sample ? "Demonstration scan report" : "Skin scan report", {
    size: 25,
    heading: true,
  });
  line(report.dateLabel + " (UK time)", { color: muted });
  line(report.assessment);
  heading("Overall grade");
  line(
    `${report.overall}/100 - ${report.sample ? "Example score" : "Assessment confidence: " + report.confidence}`,
    { heading: true },
  );
  line(report.overallExplanation, { color: muted });
  if (photo && photo.length <= 500_000 && /^data:image\/jpeg;base64,/i.test(photo)) {
    try {
      const preview = await pdf.embedJpg(photo);
      const image = preview.scaleToFit(108, 108);
      heading(report.evidence ? "Findings on your scan photo" : "Standard-light photo");
      const bottom = y - image.height + 6;
      page.drawImage(preview, { x: margin, y: bottom, ...image });
      for (const marker of report.evidence?.markers ?? []) {
        page.drawEllipse({
          x: margin + marker.x * image.width,
          y: bottom + (1 - marker.y) * image.height,
          xScale: marker.rx * image.width,
          yScale: marker.ry * image.height,
          borderWidth: 1.3,
          borderColor: marker.signal === "texture" ? rgb(0.94, 0.73, 0.3) : rgb(0.47, 0.88, 0.84),
          borderDashArray: marker.signal === "tone" ? [3, 2] : undefined,
        });
      }
      y -= image.height;
      for (const marker of report.evidence?.markers ?? []) {
        const label =
          marker.signal === "texture"
            ? "Solid outline: visible texture contrast"
            : "Dashed outline: local tone variation";
        line(label + " / " + marker.region, { size: 9, color: muted });
      }
    } catch {
      line("The saved photo preview could not be included.", { color: muted });
    }
  }
  heading("Skin signal breakdown");
  if (report.summary) line(report.summary, { color: muted });
  const scoreTrackWidth = 68;
  for (const signal of report.signals) {
    if (y < margin + 78) y = margin;
    line(
      `${signal.label}: ${signal.score === undefined ? signal.grade : `${signal.score}/100 - ${signal.grade}`}`,
    );
    if (signal.score !== undefined) {
      const x = width - margin - scoreTrackWidth;
      page.drawRectangle({
        x,
        y: y + 18,
        width: scoreTrackWidth,
        height: 4,
        color: rgb(0.89, 0.93, 0.91),
      });
      if (signal.score > 0)
        page.drawRectangle({
          x,
          y: y + 18,
          width: (scoreTrackWidth * signal.score) / 100,
          height: 4,
          color: green,
        });
    }
    line(signal.explanation, { size: 10, color: muted });
    if (signal.supportiveIngredients.length > 0) {
      line(`Ingredient families: ${signal.supportiveIngredients.join(", ")}`, {
        size: 9,
        color: green,
      });
    }
    y -= 5;
  }
  heading("Capture quality");
  if (report.evidence?.rgb) {
    const { confidence, glareCoverage, imbalance } = report.evidence.rgb;
    line(`RGB confidence: ${confidence}. Glare coverage: ${Math.round(glareCoverage * 100)}%. Left/right lighting difference: ${Math.round(imbalance * 100)}%.`);
  }
  if (!report.checks.length) line("Capture checks unavailable for this report.", { color: muted });
  for (const check of report.checks) line(`${check.label} (${check.status}): ${check.note}`);
  if (report.evidence?.rgb?.zones.length) {
    heading("RGB appearance by facial zone");
    for (const { zone, redness, pigment, texture, shine } of report.evidence.rgb.zones) {
      const percent = (value: number) => `${Math.round(value * 100)}%`;
      line(`${zone}: redness ${percent(redness)}, pigment contrast ${percent(pigment)}, texture ${percent(texture)}, shine ${percent(shine)}.`, { color: muted });
    }
  }
  heading("Capture modes");
  line("Standard light is the reference view for a phone capture.");
  line(`Dedicated equipment required: ${specialCaptureModes.join(", ")}.`, { color: muted });
  heading("Suggested products");
  line(
    (report.onDevice ? "Photo-estimated skin type: " : "Selected skin type: ") +
      (report.skinType ?? (report.onDevice ? "Uncertain" : "Not set")),
  );
  if (report.evidence?.skinTypeReason) line(report.evidence.skinTypeReason, { color: muted });
  const photos = report.evidence?.photos ?? [];
  if (photos.length > 1) {
    for (const [index, photo] of photos.entries()) {
      line(describeCaptureEvidence(photo, index), { color: muted });
    }
  }
  line(report.productBasis, { color: muted });
  if (!report.products.length) line("No ingredient matches are available for these inputs.");
  for (const { product, reasons, fragrance } of report.products) {
    y -= 6;
    line(`${product.name} / ${product.brand}`, { heading: true });
    for (const reason of reasons) line(`${reason.label}: ${reason.role}`, { color: muted });
    if (fragrance) line("The label lists fragrance.");
  }
  y -= 10;
  line("For cosmetic guidance only. Ingredient lists do not establish individual suitability.", {
    color: muted,
  });
  const pages = pdf.getPages();
  pages.forEach((entry, index) =>
    entry.drawText(`${index + 1} / ${pages.length}`, {
      x: width - margin - 30,
      y: 25,
      font: regular,
      size: 9,
      color: muted,
    }),
  );
  return pdf.save();
}
