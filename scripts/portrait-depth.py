"""Build the depth map that turns the hero portrait into a 3D bust.

The portrait must be a cut-out: a PNG with a transparent background.

    pip install onnxruntime pillow numpy
    curl -LO https://github.com/fabio-sim/Depth-Anything-ONNX/releases/download/v2.0.0/depth_anything_v2_vits_dynamic.onnx
    python scripts/portrait-depth.py app/assets/Mash001.png depth_anything_v2_vits_dynamic.onnx app/assets/Mash001-depth.png

In the result white is near and black is far. Everything runs on your own machine.
"""
import sys

import numpy as np
import onnxruntime as ort
from PIL import Image

SIZE = 384  # longest side of the depth map, px. The lengths below are in these pixels.
SELFIE = 1.8  # how many times farther from the camera the farthest point is than the nearest
INSET = 3  # width of the rim whose depth is unreliable, because the model saw backdrop there
BEVEL = (10, 0.06)  # the outline is rounded back over this many px, by this much depth
STEEPEST = 4.0  # the surface may cross the whole depth range in no less than 1/STEEPEST of the height
SMOOTH = 1.0

MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
CROSS = [(-1, 0), (1, 0), (0, -1), (0, 1)]
AROUND = CROSS + [(-1, -1), (-1, 1), (1, -1), (1, 1)]


def predict(session, rgb):
    """rgb: HxWx3 floats in 0..1. Returns HxW, larger is nearer."""
    h, w = rgb.shape[:2]
    scale = 518 / min(h, w)
    th, tw = (max(14, round(v * scale / 14) * 14) for v in (h, w))
    img = Image.fromarray((rgb * 255).round().astype(np.uint8)).resize((tw, th), Image.BICUBIC)
    x = ((np.asarray(img, np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)[None]
    y = np.squeeze(session.run(None, {session.get_inputs()[0].name: x})[0]).astype(np.float32)
    return np.asarray(Image.fromarray(y).resize((w, h), Image.BICUBIC))


def shifted(a, dy, dx, fill=None):
    p = np.pad(a, 1, mode="edge") if fill is None else np.pad(a, 1, constant_values=fill)
    return p[1 + dy : p.shape[0] - 1 + dy, 1 + dx : p.shape[1] - 1 + dx]


def edge_distance(mask, limit):
    """Rough distance in px from each pixel of the subject to its outline, capped at limit."""
    dist = mask.astype(np.float32)
    for i in range(limit):
        # Alternating the two neighbourhoods keeps the result roughly round. Past the photo's
        # border counts as subject, so a body cropped by the frame has no outline there.
        mask = np.logical_and.reduce([shifted(mask, dy, dx, fill=True) for dy, dx in (AROUND if i % 2 else CROSS)])
        dist += mask
    return dist


def spread(values, known):
    """Fill unknown pixels outward from the known ones."""
    values, known = np.where(known, values, 0).astype(np.float32), known.copy()
    while not known.all():
        total = sum(shifted(values * known, dy, dx) for dy, dx in AROUND)
        count = sum(shifted(known.astype(np.float32), dy, dx) for dy, dx in AROUND)
        new = ~known & (count > 0)
        values[new] = total[new] / count[new]
        known |= new
    return values


def soften_cliffs(near, mask, steepest):
    """Lean the far side of each cliff forward into a ramp. Sheer walls smear when the bust turns."""
    step = steepest / near.shape[0]
    near = np.where(mask, near, -1)
    while True:
        best = near
        for dy, dx in AROUND:
            best = np.maximum(best, shifted(near, dy, dx) - step * np.hypot(dy, dx))
        best = np.where(mask, best, -1)
        if np.allclose(best, near, atol=1e-4):
            return best
        near = best


def blur(a, sigma):
    r = max(1, int(3 * sigma))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        pad = [(r, r) if i == axis else (0, 0) for i in (0, 1)]
        a = np.apply_along_axis(lambda v: np.convolve(v, k, mode="valid"), axis, np.pad(a, pad, mode="edge"))
    return a.astype(np.float32)


def main(photo, model, out):
    image = Image.open(photo).convert("RGBA")
    image.thumbnail((SIZE, SIZE), Image.LANCZOS)
    rgba = np.asarray(image, np.float32) / 255
    rgb, alpha = rgba[..., :3], rgba[..., 3]
    mask = alpha > 0.5

    session = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
    runs = []
    for backdrop in (0.5, 0.8, 0.25):  # average out whatever the model reads into the backdrop
        flat = rgb * alpha[..., None] + backdrop * (1 - alpha[..., None])
        runs += [predict(session, flat), predict(session, flat[:, ::-1])[:, ::-1]]
    near = np.mean(runs, axis=0)

    edge = edge_distance(mask, max(INSET, BEVEL[0]))
    core = edge > INSET
    lo, hi = np.percentile(near[core], [0.5, 99.8])
    near = np.clip((near - lo) / (hi - lo), 0, 1)
    near = SELFIE * near / (1 + (SELFIE - 1) * near)  # the model works in 1/distance; make it distance
    near = spread(near, core)
    t = np.clip(edge / BEVEL[0], 0, 1)
    near -= BEVEL[1] * (1 - t * t * (3 - 2 * t)) * mask
    near = spread(soften_cliffs(near, mask, STEEPEST), mask)
    near = spread(blur(near, SMOOTH), mask)
    near = np.clip((near - near[mask].min()) / np.ptp(near[mask]), 0, 1)

    Image.fromarray((near * 255).round().astype(np.uint8)).save(out, optimize=True)
    print(f"{out}: {near.shape[1]}x{near.shape[0]}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
