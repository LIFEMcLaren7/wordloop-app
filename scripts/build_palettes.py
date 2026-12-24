"""Run after build_decks.py. Derive frame colors from the WebP clues."""
from collections import Counter
from colorsys import rgb_to_hsv
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
# Hue anchors in degrees. Snap to bright arcade tones instead of using muddy photo colors.
PALETTE = {
    0: "#ff405f", 25: "#ff7629", 50: "#ffbf18", 95: "#79dc26",
    150: "#00c889", 185: "#08cde8", 225: "#253fff", 267: "#8541ff", 322: "#ff49b2",
}


def swatch(path):
    with Image.open(path) as image:
        pixels = image.convert("RGB").resize((24, 24), Image.Resampling.BOX)
    weights = Counter()
    samples = list(pixels.get_flattened_data() if hasattr(pixels, "get_flattened_data") else pixels.getdata())
    for r, g, b in samples:
        hue, saturation, value = rgb_to_hsv(r / 255, g / 255, b / 255)
        if saturation < 0.12 or value < 0.13:
            continue
        bucket = min(PALETTE, key=lambda h: abs((h - hue * 360 + 180) % 360 - 180))
        weights[bucket] += saturation ** 1.5 * value
    if sum(weights.values()) >= 18:
        return weights.most_common(1)[0][0]
    # Neutral shots use cool high-contrast tones selected by mean luminance.
    light = sum(0.2126*r + 0.7152*g + 0.0722*b for r, g, b in samples) / len(samples)
    return 267 if light < 95 else 185 if light > 180 else 225


if __name__ == "__main__":
    frames = {}
    for path in sorted((ROOT / "assets/images").glob("*/*.webp")):
        frames[f"{path.parent.name}/{path.stem}"] = PALETTE[swatch(path)]
    print(Counter(frames.values()))
    (ROOT / "src/data/frames.json").write_text(json.dumps(frames, indent=2) + "\n")
