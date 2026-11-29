#!/usr/bin/env python3
"""Crop leaf subjects from photos onto transparent PNGs using rembg."""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from rembg import remove

RAW_DIR = Path(__file__).resolve().parents[1] / "assets" / "leaves-raw"
OUT_DIR = Path(__file__).resolve().parents[1] / "assets" / "leaves"
PADDING = 16
WORK_MAX = 1600
OUT_MAX = 800


def exif_transpose(img: Image.Image) -> Image.Image:
    try:
        return ImageOps.exif_transpose(img)
    except Exception:
        return img


def resize_max(img: Image.Image, max_edge: int) -> Image.Image:
    w, h = img.size
    scale = max_edge / max(w, h)
    if scale >= 1:
        return img
    return img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)


def tight_crop(rgba: Image.Image, alpha_threshold: int = 12) -> Image.Image:
    alpha = np.array(rgba.getchannel("A"))
    ys, xs = np.where(alpha > alpha_threshold)
    if len(xs) == 0:
        raise RuntimeError("No opaque pixels after background removal")

    h, w = alpha.shape
    x0 = max(0, int(xs.min()) - PADDING)
    y0 = max(0, int(ys.min()) - PADDING)
    x1 = min(w, int(xs.max()) + 1 + PADDING)
    y1 = min(h, int(ys.max()) + 1 + PADDING)
    return rgba.crop((x0, y0, x1, y1))


def extract_subject(img: Image.Image) -> Image.Image:
    work = resize_max(img.convert("RGB"), WORK_MAX)
    cut = remove(work)  # RGBA with transparent background
    if cut.mode != "RGBA":
        cut = cut.convert("RGBA")
    cropped = tight_crop(cut)
    return resize_max(cropped, OUT_MAX)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    files = sorted({*RAW_DIR.glob("*.jpg"), *RAW_DIR.glob("*.jpeg"), *RAW_DIR.glob("*.png"), *RAW_DIR.glob("*.JPG")})
    files = sorted(files, key=lambda p: p.name)
    if not files:
        raise SystemExit(f"No images in {RAW_DIR}")

    for i, path in enumerate(files, start=1):
        print(f"[{i}/{len(files)}] {path.name}", flush=True)
        img = exif_transpose(Image.open(path))
        out = extract_subject(img)
        out_path = OUT_DIR / f"leaf-{i:02d}.png"
        out.save(out_path, "PNG", optimize=True)
        print(f"  -> {out_path.name} ({out.size[0]}x{out.size[1]})", flush=True)


if __name__ == "__main__":
    main()
