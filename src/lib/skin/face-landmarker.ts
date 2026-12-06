import { FaceLandmarker } from "@mediapipe/tasks-vision";
import wasmLoaderPath from "../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url&no-inline";
import wasmBinaryPath from "../../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url&no-inline";

const modelAssetPath =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
let landmarker: Promise<FaceLandmarker> | undefined;

export async function detectFaceLandmarks(image: HTMLImageElement) {
  landmarker ??= FaceLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    {
      baseOptions: { modelAssetPath, delegate: "CPU" },
      runningMode: "IMAGE",
      numFaces: 2,
      outputFacialTransformationMatrixes: true,
    },
  ).catch((error: unknown) => {
    landmarker = undefined;
    throw error;
  });
  return (await landmarker).detect(image);
}
