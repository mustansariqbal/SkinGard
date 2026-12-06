import { render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CameraStep } from "@/routes/scan";

it("keeps one camera stream open through review and retakes", async () => {
  const stop = vi.fn();
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
  const onError = vi.fn();
  const onCapture = vi.fn();
  const onBack = vi.fn();
  const previousDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  try {
    const view = render(
      <CameraStep attempt={1} onError={onError} onCapture={onCapture} onBack={onBack} />,
    );
    await waitFor(() =>
      expect(screen.getByRole<HTMLButtonElement>("button", { name: "Capture" }).disabled).toBe(
        false,
      ),
    );
    view.rerender(
      <CameraStep
        attempt={1}
        preview="data:image/jpeg;base64,example"
        onError={onError}
        onCapture={onCapture}
        onBack={onBack}
      />,
    );
    expect(screen.getByRole("img", { name: "Captured photo preview" })).toBeTruthy();
    view.rerender(
      <CameraStep attempt={2} onError={onError} onCapture={onCapture} onBack={onBack} />,
    );
    expect(screen.getByText("Photo 2 of up to 3")).toBeTruthy();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(stop).not.toHaveBeenCalled();
    view.unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  } finally {
    play.mockRestore();
    canvas.mockRestore();
    if (previousDevices) Object.defineProperty(navigator, "mediaDevices", previousDevices);
    else Reflect.deleteProperty(navigator, "mediaDevices");
  }
});
