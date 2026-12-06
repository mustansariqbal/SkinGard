"""Generate controlled pairs for the SkinGrad RGB engine. Requires Pillow."""
from io import BytesIO
from pathlib import Path
from random import Random
import sys

from PIL import Image, ImageDraw, ImageFilter

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
rng = Random(2417)
width = 640
height = 768

cases = [
    ("warm-light", (171, 127, 103), (0.25, 0.57), (0.75, 0.57), "Left cheek", "Right cheek"),
    ("warm-mid", (140, 100, 78), (0.75, 0.57), (0.50, 0.22), "Right cheek", "Forehead"),
    ("warm-deep", (104, 72, 54), (0.50, 0.22), (0.50, 0.82), "Forehead", "Chin"),
    ("cool-light", (179, 139, 124), (0.50, 0.82), (0.25, 0.57), "Chin", "Left cheek"),
    ("cool-mid", (133, 101, 87), (0.25, 0.57), (0.75, 0.57), "Left cheek", "Right cheek"),
    ("cool-deep", (95, 72, 62), (0.75, 0.57), (0.50, 0.22), "Right cheek", "Forehead"),
]

def encoded(image, short_width, blur, jpeg):
    copy = image.resize((short_width, round(height * short_width / width)), Image.Resampling.LANCZOS)
    if blur:
        copy = copy.filter(ImageFilter.GaussianBlur(blur))
    buf = BytesIO()
    copy.save(buf, format="JPEG", quality=jpeg)
    buf.seek(0)
    return Image.open(buf).convert("RGB")

labels = []
for name, colour, red_area, dark_area, red_zone, dark_zone in cases:
    labels.append(f"{name}\t{red_zone}\t{dark_zone}")
    surface = Image.new("RGB", (width, height))
    pixels = surface.load()
    for y in range(height):
        for x in range(width):
            brightness = 1 + 0.10 * (x / width - 0.5) - 0.04 * (y / height - 0.2)
            texture = rng.uniform(-9, 9)
            pixels[x, y] = tuple(round(c * brightness + texture) for c in colour)
    overlays = Image.new("RGB", surface.size)
    draw = ImageDraw.Draw(overlays)
    for (x, y), delta, rx, ry in [
        (red_area, (58, -39, -12), 11, 14),
        (dark_area, (-58, -45, -36), 11, 13),
    ]:
        for i in range(16):
            cx = x * width + rng.randrange(-35, 36)
            cy = y * height + rng.randrange(-42, 43)
            target = tuple(max(0, min(255, c + d)) for c, d in zip(colour, delta))
            draw.ellipse((cx-rx, cy-ry, cx+rx, cy+ry), fill=target)
    mask = overlays.convert("L").point(lambda value: 255 if value else 0)
    surface.paste(overlays, mask=mask)
    traces = {
        "reference": surface,
        "still-like": encoded(surface, 545, 0.12, 96),
        "video-like": encoded(surface, 198, 1.04, 72),
    }
    for variant, image in traces.items():
        frame = image.resize((267, 320), Image.Resampling.LANCZOS).convert("RGBA")
        (out / f"{name}.{variant}.rgba").write_bytes(frame.tobytes())

(out / "labels.tsv").write_text("\n".join(labels) + "\n", encoding="utf-8")
