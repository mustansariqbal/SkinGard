import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { getAnalysisProvider } from "@/lib/skin/analysis";
import { combineCaptures } from "@/lib/skin/combine-captures";
import { assessQuality, captureDisposition } from "@/lib/skin/quality";
import {
  nativeAnalysisReply,
  nativeAnalysisRequest,
  nativeCaptureLimit,
} from "@/lib/skin/mobile-analysis-contract";

export const Route = createFileRoute("/mobile-analysis")({
  head: () => ({
    meta: [{ title: "SkinGrad mobile analyser" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: MobileAnalysis,
});

type BridgeWindow = Window & {
  ReactNativeWebView?: { postMessage(message: string): void };
  skinGradAnalyse?: (message: unknown) => void;
};

function MobileAnalysis() {
  useEffect(() => {
    const bridge = window as BridgeWindow;
    if (!bridge.ReactNativeWebView) return;
    let active = true;
    let processing = false;
    function send(value: unknown) {
      const result = nativeAnalysisReply.safeParse(value);
      if (active && result.success)
        bridge.ReactNativeWebView?.postMessage(JSON.stringify(result.data));
    }
    bridge.skinGradAnalyse = (raw) => {
      const input = nativeAnalysisRequest.safeParse(raw);
      if (!input.success || processing) return;
      const { id, image, attempt } = input.data;
      processing = true;
      void (async () => {
        try {
          const quality = await assessQuality(image);
          const disposition = captureDisposition(quality, attempt, nativeCaptureLimit);
          if (disposition !== "accept") {
            send({ kind: "retake", id, quality, restart: disposition === "restart" });
            return;
          }
          const capture = await getAnalysisProvider().analyze({ imageDataUrl: image, quality });
          const report = combineCaptures([capture], capture);
          send({ kind: "result", id, quality, ...report });
        } catch {
          send({ kind: "unavailable", id });
        } finally {
          processing = false;
        }
      })();
    };
    send({ kind: "ready", version: 1 });
    return () => {
      active = false;
      delete bridge.skinGradAnalyse;
    };
  }, []);

  return (
    <main>
      <h1>SkinGrad mobile analyser</h1>
      <p>Open the SkinGrad app to use the native camera.</p>
    </main>
  );
}
