import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { CameraCapturedPicture } from "expo-camera";
import { maximumNativeJpegLength } from "../../../src/lib/skin/mobile-analysis-contract";

export function choosePictureSize(available: string[]) {
  const sizes = available.flatMap((value) => {
    const match = /^(\d+)x(\d+)$/.exec(value);
    if (!match) return [];
    const width = Number(match[1]);
    const height = Number(match[2]);
    return [
      { value, area: width * height, aspect: Math.max(width, height) / Math.min(width, height) },
    ];
  });
  const preferred = sizes.filter(
    ({ aspect, area }) => Math.abs(aspect - 4 / 3) <= 0.1 && area <= 14_000_000,
  );
  const usable = preferred.length ? preferred : sizes.filter(({ area }) => area <= 14_000_000);
  return usable.sort((a, b) => b.area - a.area)[0]?.value;
}

function clearCache(uri?: string) {
  if (!uri) return;
  try {
    new File(uri).delete();
  } catch {
    // A failed cleanup must not mask the capture result.
  }
}

export async function prepareNativeStill(picture: CameraCapturedPicture) {
  let resizedUri: string | undefined;
  try {
    const longest = Math.max(picture.width, picture.height);
    let jpeg: string;
    if (longest <= 2400 && new File(picture.uri).size <= 2_500_000) {
      jpeg = await new File(picture.uri).base64();
    } else {
      const image = await ImageManipulator.manipulate(picture.uri)
        .resize(
          picture.width >= picture.height
            ? { width: Math.min(longest, 2400) }
            : { height: Math.min(longest, 2400) },
        )
        .renderAsync();
      const processed = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.96,
        base64: true,
      });
      resizedUri = processed.uri;
      if (!processed.base64) throw new Error("Could not read the camera photo.");
      jpeg = processed.base64;
    }
    const image = `data:image/jpeg;base64,${jpeg}`;
    if (image.length > maximumNativeJpegLength)
      throw new Error("This photo exceeds the local analyser limit. Try again in even light.");
    return image;
  } finally {
    clearCache(resizedUri);
    clearCache(picture.uri);
  }
}
