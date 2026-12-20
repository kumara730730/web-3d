"""Offline bake for PRESENCE. Run from the project root with the source directory."""

import argparse
from pathlib import Path

import numpy as np
from depth import normals, relief
from mesh import triangulate
from PIL import Image
from reconstruct import fit, infer, photo
from texture import matte, texture


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--cache", type=Path, default=Path(".cache/models"))
    parser.add_argument("--out", type=Path, default=Path("public/portrait"))
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    args.out.mkdir(exist_ok=True, parents=True)
    rgb = photo(args.source, "20261218_125814.jpg")[800:2960]
    if rgb.shape != (2160, 2160, 3):
        raise ValueError("Expected the full resolution upright capture at 2160 × 3840.")
    refs = [photo(args.source, name) for name in ["20261218_125811.jpg", "passport_photo.jpg"]]
    landmarks = fit(rgb, refs, args.cache)
    wide, detail = infer(rgb, args.cache)
    alpha = matte(rgb, wide)
    z, inner = relief(wide, detail, landmarks, alpha)
    normal = normals(z, inner)
    Image.fromarray(np.uint8(normal * 255 + 0.5)).save(args.out / "surface.webp", lossless=True)
    triangulate(z, alpha, landmarks, args.out / "portrait.bin", 7.0)
    triangulate(z, alpha, landmarks, args.out / "compact.bin", 11.5)
    texture(rgb, alpha, args.out / "color.webp")
    with Image.open(args.out / "color.webp") as im:
        im.resize((1080, 1080), Image.Resampling.LANCZOS).save(
            args.out / "compact.webp", quality=93, method=6
        )


if __name__ == "__main__":
    main()
