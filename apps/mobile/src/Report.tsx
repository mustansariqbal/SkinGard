import { useEffect, useState } from "react";
import { Image, Linking, ScrollView, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import { isAvailableAsync, shareAsync } from "expo-sharing";
import { colourFindingsLimit, makeScanReport } from "../../../src/lib/skin/scan-report";
import { createScanReportPdf } from "../../../src/lib/skin/scan-report-pdf";
import { inciSourceUrl, type InciProduct } from "../../../src/lib/skin/inci";
import type { SignalKey } from "../../../src/lib/skin/signals";
import { publishedProducts, type ScanRow } from "./backend";
import { Action, Card, styles, theme } from "./ui";

export function Report({ scan, onBack }: { scan: ScanRow; onBack: () => void }) {
  const [catalogue, setCatalogue] = useState<InciProduct[]>();
  const [problem, setProblem] = useState("");
  const [retry, setRetry] = useState(0);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    let active = true;
    setProblem("");
    void publishedProducts().then(
      (products) => {
        if (active) setCatalogue(products);
      },
      (error: Error) => {
        if (active) setProblem(error.message);
      },
    );
    return () => {
      active = false;
    };
  }, [retry]);

  const report = makeScanReport(
    { ...scan, date: scan.created_at, signals: scan.signals as Partial<Record<SignalKey, number>> },
    undefined,
    catalogue ?? [],
  );

  async function exportPdf() {
    if (exporting) return;
    setExporting(true);
    setProblem("");
    try {
      if (!(await isAvailableAsync()))
        throw new Error("PDF sharing is unavailable on this device.");
      const pathname = new File(Paths.cache, `skingrad-report-${scan.id}.pdf`);
      pathname.create({ overwrite: true });
      try {
        pathname.write(await createScanReportPdf(report, scan.thumbnail ?? undefined));
        await shareAsync(pathname.uri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
          dialogTitle: "Share SkinGrad report",
        });
      } finally {
        try {
          pathname.delete();
        } catch {}
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Could not export the report.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.spread}>
        <Text style={styles.wordmark}>SkinGrad</Text>
        <Action title="My scans" onPress={onBack} quiet />
      </View>
      <Text style={styles.label}>SkinGrad skin report</Text>
      <Text style={styles.title}>Your SkinGrad Score</Text>
      <Text style={styles.text}>{report.dateLabel} UK time</Text>
      <Card>
        <View style={styles.spread}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ fontSize: 42, fontWeight: "800", color: theme.teal }}>
              {report.overall}
              <Text style={styles.text}> / 100</Text>
            </Text>
            <Text style={styles.strong}>{report.skinType ?? "Skin type uncertain"}</Text>
            <Text style={styles.text}>
              Image confidence: {report.evidence?.rgb?.confidence ?? report.confidence}
            </Text>
          </View>
          {!!scan.thumbnail && (
            <Image
              accessibilityLabel="Saved, cropped photo"
              source={{ uri: scan.thumbnail }}
              style={{ width: 105, height: 124, resizeMode: "contain", borderRadius: 10 }}
            />
          )}
        </View>
        <Text style={styles.text}>{report.assessment}</Text>
      </Card>
      {report.colourFindings.length > 0 && (
        <Card>
          <Text style={styles.heading}>Redness, pigmentation and dark spots</Text>
          {report.colourFindings.map(({ key, label, score, description, region }) => (
            <View key={key}>
              <Text style={styles.strong}>
                {label} · {score}/100
              </Text>
              <Text style={styles.text}>
                {description}
                {region && key !== "spots" ? ` Strongest contrast: ${region}.` : ""}
              </Text>
            </View>
          ))}
          <Text style={styles.text}>{colourFindingsLimit}</Text>
        </Card>
      )}
      <Card>
        <Text style={styles.heading}>Skin-signal breakdown</Text>
        {report.signals.map(({ key, label, score, grade, explanation }) => (
          <View key={key} style={{ paddingVertical: 7, gap: 4 }}>
            <View style={styles.spread}>
              <Text style={[styles.strong, { flex: 1 }]}>{label}</Text>
              <Text style={styles.strong}>{score === undefined ? grade : `${score}/100`}</Text>
            </View>
            <Text style={styles.text}>{explanation}</Text>
          </View>
        ))}
      </Card>
      {!!report.evidence?.rgb?.zones.length && (
        <Card>
          <Text style={styles.heading}>Facial-zone measurements</Text>
          {report.evidence.rgb.zones.map(({ zone, redness, pigment, texture, shine }) => (
            <View key={zone}>
              <Text style={styles.strong}>{zone}</Text>
              <Text style={styles.text}>
                {[
                  ["Redness", redness],
                  ["Pigment contrast", pigment],
                  ["Texture", texture],
                  ["Shine", shine],
                ]
                  .map(([label, value]) => `${label} ${Math.round(Number(value) * 100)}%`)
                  .join(" · ")}
              </Text>
            </View>
          ))}
        </Card>
      )}
      <Card>
        <Text style={styles.heading}>Capture quality</Text>
        {report.checks.map(({ label, status, note }) => (
          <View key={label}>
            <Text style={styles.strong}>
              {label} · {status}
            </Text>
            <Text style={styles.text}>{note}</Text>
          </View>
        ))}
      </Card>
      <Card>
        <Text style={styles.heading}>Ingredient suggestions</Text>
        {report.sunburnAdvice && (
          <Text style={styles.text}>
            {report.sunburnAdvice.text} {report.sunburnAdvice.petrolatum}
          </Text>
        )}
        {!catalogue && <Text style={styles.text}>Loading ingredient suggestions…</Text>}
        {catalogue && !report.products.length && (
          <Text style={styles.text}>No matching catalogue products for this scan.</Text>
        )}
        {report.products.map(({ product, reasons }) => {
          const url = inciSourceUrl(product.source_url);
          return (
            <View key={product.id} style={{ gap: 4 }}>
              <Text style={styles.strong}>
                {product.brand} {product.name}
              </Text>
              <Text style={styles.text}>
                {reasons.map(({ label, role }) => `${label} · ${role}`).join("\n")}
              </Text>
              {url && (
                <Text
                  accessibilityRole="link"
                  style={{ color: theme.teal }}
                  onPress={() => void Linking.openURL(url)}
                >
                  Ingredient source
                </Text>
              )}
            </View>
          );
        })}
      </Card>
      {!!problem && (
        <Card>
          <Text accessibilityRole="alert" style={styles.error}>
            {problem}
          </Text>
          {!catalogue && (
            <Action title="Reload ingredients" quiet onPress={() => setRetry(retry + 1)} />
          )}
        </Card>
      )}
      <Action
        title={exporting ? "Preparing PDF…" : "Download or share PDF"}
        onPress={() => void exportPdf()}
        disabled={exporting || !catalogue}
      />
      <Text style={styles.text}>
        For cosmetic guidance. A standard-light photo cannot diagnose skin conditions.
      </Text>
    </ScrollView>
  );
}
