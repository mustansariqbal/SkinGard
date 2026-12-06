import { describe, expect, it } from "vitest";
import { captureDisposition, demoQuality } from "./quality";

describe("quality-based capture retries", () => {
  it("accepts a good first photo without requiring a skin-type result", () => {
    expect(captureDisposition(demoQuality(), 1, 3)).toBe("accept");
  });

  it("allows two quality retries and accepts a usable third photo", () => {
    const photo = { ...demoQuality(), overall: "fair" } as const;
    expect(captureDisposition(photo, 1, 3)).toBe("retry");
    expect(captureDisposition(photo, 2, 3)).toBe("retry");
    expect(captureDisposition(photo, 3, 3)).toBe("accept");
  });

  it("never accepts a photo with an unverified face or blocking issue", () => {
    const good = demoQuality();
    expect(
      captureDisposition({ ...good, angle: { ...good.angle, status: "unverified" } }, 3, 3),
    ).toBe("restart");
    expect(captureDisposition({ ...good, blocking: "blurred" }, 2, 3)).toBe("retry");
    expect(captureDisposition({ ...good, blocking: "blurred" }, 3, 3)).toBe("restart");
  });
});
