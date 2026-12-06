import { render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Route } from "@/routes/mobile-analysis";
import { assessQuality, demoQuality } from "./quality";
import { getAnalysisProvider } from "./analysis";

vi.mock("./quality", async (load) => {
  const original = await load<typeof import("./quality")>();
  return { ...original, assessQuality: vi.fn() };
});
vi.mock("./analysis", async (load) => {
  const original = await load<typeof import("./analysis")>();
  return { ...original, getAnalysisProvider: vi.fn() };
});

type NativeWindow = Window & {
  ReactNativeWebView?: { postMessage(message: string): void };
  skinGradAnalyse?: (message: unknown) => void;
};
const bridge = window as NativeWindow;
const photo = "data:image/jpeg;base64,/9j/abcd";
const firstId = "12345678-1234-4abc-a123-123456789abc";
const secondId = "12345678-1234-4abc-a123-123456789abd";

it("returns a quality-only retake and one cropped report in the native protocol", async () => {
  const postMessage = vi.fn();
  bridge.ReactNativeWebView = { postMessage };
  const quality = demoQuality();
  const analyze = vi.fn().mockResolvedValue({
    overall: 72,
    signals: { tone: 72 },
    confidence: "medium",
    provider: "on-device",
    analyzedAt: "2026-12-06T22:00:00Z",
    photo,
    evidence: { version: 1, tone: "Tone", texture: "Texture", markers: [], skinType: null },
  });
  vi.mocked(assessQuality)
    .mockResolvedValueOnce({ ...quality, overall: "poor", blocking: "blurred" })
    .mockResolvedValueOnce(quality);
  vi.mocked(getAnalysisProvider).mockReturnValue({ name: "on-device", analyze });
  const BridgePage = Route.options.component!;
  const view = render(<BridgePage />);
  try {
    expect(JSON.parse(postMessage.mock.calls[0][0])).toEqual({ kind: "ready", version: 1 });
    bridge.skinGradAnalyse?.({ id: firstId, attempt: 1, image: "https://other.example/photo" });
    expect(assessQuality).not.toHaveBeenCalled();

    bridge.skinGradAnalyse?.({ id: firstId, attempt: 1, image: photo });
    await waitFor(() => expect(postMessage).toHaveBeenCalledTimes(2));
    expect(JSON.parse(postMessage.mock.calls[1][0])).toMatchObject({
      kind: "retake",
      id: firstId,
      restart: false,
    });
    expect(analyze).not.toHaveBeenCalled();

    bridge.skinGradAnalyse?.({ id: secondId, attempt: 2, image: photo });
    await waitFor(() => expect(postMessage).toHaveBeenCalledTimes(3));
    expect(JSON.parse(postMessage.mock.calls[2][0])).toMatchObject({
      id: secondId,
      kind: "result",
      photo,
      signals: { tone: 72 },
      evidence: { captures: 1 },
    });
    expect(JSON.parse(postMessage.mock.calls[2][0])).not.toHaveProperty("image");
  } finally {
    view.unmount();
    delete bridge.ReactNativeWebView;
  }
});
