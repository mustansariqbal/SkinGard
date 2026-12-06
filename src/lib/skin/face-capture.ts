import type { Matrix } from "@mediapipe/tasks-vision";
import type { CheckStatus } from "./quality";

type Point = { x: number; y: number };
export type FaceBounds = { x: number; y: number; width: number; height: number };
type CaptureCheck = { status: CheckStatus; note: string };

export function faceBounds(
  points: readonly Point[],
  width: number,
  height: number,
): FaceBounds | undefined {
  if (
    points.length < 468 ||
    !points.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))
  ) {
    return undefined;
  }
  const left = Math.min(...points.map(({ x }) => x));
  const right = Math.max(...points.map(({ x }) => x));
  const top = Math.min(...points.map(({ y }) => y));
  const bottom = Math.max(...points.map(({ y }) => y));
  if (left >= right || top >= bottom) return undefined;
  return {
    x: left * width,
    y: top * height,
    width: (right - left) * width,
    height: (bottom - top) * height,
  };
}

export function assessFacePosition(
  faces: number | null,
  bounds: FaceBounds | undefined,
  width: number,
  height: number,
): CaptureCheck & { faces: number | null } {
  if (faces === null || (faces === 1 && !bounds)) {
    return {
      status: "unverified",
      note: "The browser could not verify face positioning. Check that your whole face is centred.",
      faces,
    };
  }
  if (faces === 0)
    return {
      status: "fail",
      note: "No face detected. Move into the light and face the camera.",
      faces,
    };
  if (faces > 1)
    return { status: "fail", note: "Multiple faces detected. Scan one person at a time.", faces };

  const { x, y, width: faceWidth, height: faceHeight } = bounds!;
  if (
    x < width * 0.015 ||
    y < height * 0.015 ||
    x + faceWidth > width * 0.985 ||
    y + faceHeight > height * 0.985
  ) {
    return {
      status: "fail",
      note: "Part of the face is near or beyond the image edge. Move back so your whole face is visible.",
      faces,
    };
  }
  if (faceWidth / width < 0.2 || faceHeight / height < 0.25) {
    return {
      status: "fail",
      note: "The face is too far away. Move closer while keeping your whole face visible.",
      faces,
    };
  }
  if (
    Math.abs((x + faceWidth / 2) / width - 0.5) > 0.19 ||
    Math.abs((y + faceHeight / 2) / height - 0.5) > 0.21
  ) {
    return {
      status: "fail",
      note: "The face is off-centre. Align your face with the centre of the image.",
      faces,
    };
  }
  return { status: "pass", note: "One face detected, centred and fully inside the image.", faces };
}

export function assessFaceAngle(matrix: Matrix | undefined): CaptureCheck {
  const data = matrix?.data;
  if (
    matrix?.rows !== 4 ||
    matrix.columns !== 4 ||
    !data ||
    data.length !== 16 ||
    !data.every(Number.isFinite) ||
    Math.hypot(data[8], data[9], data[10]) < 1e-6 ||
    Math.hypot(data[0], data[1]) < 1e-6 ||
    data[10] <= 0
  ) {
    return {
      status: "unverified",
      note: "The browser could not estimate the head angle. Look straight ahead and hold the camera at eye level.",
    };
  }

  // The canonical face transform is column-major. The third column is the
  // face's forward direction and the first column gives its horizontal axis.
  const degrees = (radians: number) => Math.abs((radians * 180) / Math.PI);
  const turn = degrees(Math.atan2(data[8], data[10]));
  const tilt = degrees(Math.atan2(data[9], Math.hypot(data[8], data[10])));
  const roll = degrees(Math.atan2(data[1], data[0]));
  const estimate = `Estimated turn ${Math.round(turn)}°, up/down tilt ${Math.round(tilt)}°, sideways tilt ${Math.round(roll)}°.`;
  if (turn > 30 || tilt > 28 || roll > 25) {
    return {
      status: "fail",
      note: `${estimate} Retake with your head straight and the camera at eye level.`,
    };
  }
  if (turn > 16 || tilt > 18 || roll > 12) {
    return {
      status: "warn",
      note: `${estimate} Look straight ahead and keep your head level for a more consistent scan.`,
    };
  }
  return { status: "pass", note: `${estimate} Your face is close to front-facing.` };
}
