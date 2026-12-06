import { describe, expect, it } from "vitest";
import { assessFaceAngle, assessFacePosition, faceBounds } from "./face-capture";

const rectangle = { x: 260, y: 130, width: 480, height: 520 };
const portrait = (angle: number, axis: "yaw" | "pitch" | "roll") => {
  const radians = (angle * Math.PI) / 180;
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  const rotations = {
    yaw: [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0],
    pitch: [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0],
    roll: [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0],
  };
  return { rows: 4, columns: 4, data: [...rotations[axis], 2, 5, -55, 1] };
};

describe("face capture checks", () => {
  it("checks face count, framing, size, and centring", () => {
    expect(assessFacePosition(1, rectangle, 1000, 800).status).toBe("pass");
    expect(assessFacePosition(0, undefined, 1000, 800).status).toBe("fail");
    expect(assessFacePosition(2, undefined, 1000, 800).status).toBe("fail");
    expect(assessFacePosition(1, { ...rectangle, x: -1 }, 1000, 800).note).toMatch(/edge/);
    expect(assessFacePosition(1, { ...rectangle, width: 100 }, 1000, 800).note).toMatch(/far away/);
    expect(assessFacePosition(1, { ...rectangle, x: 45 }, 1000, 800).note).toMatch(/off-centre/);
    expect(assessFacePosition(null, undefined, 1000, 800).status).toBe("unverified");
    expect(faceBounds([], 1000, 800)).toBeUndefined();
  });

  it("distinguishes frontal, marginal, and unusable head angles", () => {
    expect(assessFaceAngle(portrait(8, "yaw")).status).toBe("pass");
    expect(assessFaceAngle(portrait(20, "pitch"))).toMatchObject({
      status: "warn",
      note: expect.stringContaining("up/down tilt 20°"),
    });
    expect(assessFaceAngle(portrait(-32, "roll"))).toMatchObject({
      status: "fail",
      note: expect.stringContaining("sideways tilt 32°"),
    });
    expect(assessFaceAngle(portrait(35, "yaw")).status).toBe("fail");
    expect(assessFaceAngle(undefined).status).toBe("unverified");
  });
});
