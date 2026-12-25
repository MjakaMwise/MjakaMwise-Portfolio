"""Draw the hero portrait as a dot matrix: one dot per cell of a grid, bigger where the photo is darker.

    pip install pillow numpy
    python scripts/portrait-dots.py app/assets/Mash001.png app/assets/Mash001-depth.png app/assets/Mash001-dots

It writes two files:
  Mash001-dots.svg  the picture, which the page shows until the 3D version takes over, or instead of it
  Mash001-dots.png  one pixel per cell for the 3D version: red is the dot's size, green how near the
                    cell is, blue how much of it the person covers

Behind the dots the person is filled in with the colour of the page, so that nothing shows through
the gaps: PAPER here and `paper` in app/MyUI/portrait-scene.ts must both match the hero's background.

The photo must be a cut-out (a PNG with a transparent background). Its depth map comes from
scripts/portrait-depth.py.
"""
import math
import sys

import numpy as np
from PIL import Image

COLUMNS = 76  # dots across the photo
INK = "#15130f"
PAPER = "#ffc400"
LEVELS = (35, 200)  # photo brightness, 0 to 255, that gets the biggest dot and no dot at all
EVEN = 0.85  # how far to spread the tones evenly over that range; 0 leaves them as photographed
LOCAL = (0.4, 5)  # extra contrast against the surroundings, and how far "surroundings" reaches, px
GAMMA = 1.25  # above 1 shrinks the mid-tone dots, which sets features apart from skin
SMALLEST = 0.14  # dots under this fraction of the full size are left out


def blur(a, sigma):
    r = max(1, int(3 * sigma))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        pad = [(r, r) if i == axis else (0, 0) for i in (0, 1)]
        a = np.apply_along_axis(lambda v: np.convolve(v, k, mode="valid"), axis, np.pad(a, pad, mode="edge"))
    return a.astype(np.float32)


def darkness(light, alpha):
    """How much ink each pixel of the photo calls for, 0 to 1."""
    lo, hi = (v / 255 for v in LEVELS)
    subject = alpha > 0.5
    ranked = np.searchsorted(np.sort(light[subject]), light) / subject.sum()
    light = (1 - EVEN) * light + EVEN * (lo + ranked * (hi - lo))
    amount, reach = LOCAL
    around = blur(light * alpha, reach) / np.maximum(blur(alpha, reach), 1e-3)
    light = light + amount * (light - around)
    return (1 - np.clip((light - lo) / (hi - lo), 0, 1)) ** GAMMA


def per_cell(values, rows, pitch):
    """Average over each cell. The grid stands on the photo's bottom edge and may overshoot its top."""
    h, w = values.shape
    over = math.ceil(rows * pitch - h)
    padded = np.pad(values.astype(np.float32), ((over, 0), (0, 0)), mode="edge")
    box = (0, over + h - rows * pitch, w, over + h)
    return np.asarray(Image.fromarray(padded).resize((COLUMNS, rows), Image.BOX, box=box), np.float32)


def main(photo, depth, out):
    image = Image.open(photo).convert("RGBA")
    rgba = np.asarray(image, np.float32) / 255
    alpha = rgba[..., 3]
    light = rgba[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    h, w = alpha.shape
    pitch = w / COLUMNS
    rows = math.ceil(h / pitch - 1e-6)

    # A dot's area carries the ink, so its width goes with the square root.
    ink = per_cell(darkness(light, alpha) * alpha, rows, pitch)
    size = np.round(np.sqrt(ink) * 255).astype(np.uint8)
    size[size < SMALLEST * 255] = 0
    near = np.asarray(Image.open(depth).convert("L").resize((w, h), Image.BICUBIC), np.float32)
    near = np.round(per_cell(near, rows, pitch)).astype(np.uint8)

    cover = np.round(per_cell(alpha, rows, pitch) * 255).astype(np.uint8)

    data = np.dstack([size, near, cover])
    Image.fromarray(data, "RGB").save(f"{out}.png", optimize=True)

    # The person's outline, as a strip for every run of opaque pixels. Strips overlap the row below
    # so that no hairline opens between them.
    strips = []
    for y, row in enumerate(alpha > 0.5):
        edges = np.flatnonzero(np.diff(np.concatenate(([False], row, [False]))))
        strips += [f"M{a} {y}h{b - a}v1.5h{a - b}z" for a, b in zip(edges[::2], edges[1::2])]

    # In the dots' group one unit is one cell, and dots sit on whole numbers.
    top = h - rows * pitch
    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" preserveAspectRatio="none" fill="{INK}">',
        f'<path fill="{PAPER}" d="{"".join(strips)}"/>',
        f'<g transform="translate({pitch / 2:.4f} {top + pitch / 2:.4f}) scale({pitch:.5f})">',
    ]
    for j in range(rows):
        dots = "".join(
            f'<circle cx="{i}" r="{f"{s / 510:.3f}".lstrip("0")}"/>' for i, s in enumerate(size[j]) if s
        )
        if dots:
            lines.append(f'<g transform="translate(0 {j})">{dots}</g>')
    lines += ["</g>", "</svg>", ""]
    with open(f"{out}.svg", "w") as f:
        f.write("\n".join(lines))
    print(f"{out}.svg and {out}.png: {COLUMNS}x{rows} cells, {int((size > 0).sum())} dots")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
