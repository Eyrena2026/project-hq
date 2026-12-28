#!/usr/bin/env python3
"""Remove only known detached fragments from Azure illustration PNGs.

Masks are asset-specific and pixel-local. The 256x256 canvas, connected icon
silhouette, highlights, sparkles and shadows are preserved. This script does
not crop, resize, reconstruct, or sprite any icon.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

# Rectangles use (left, top, right, bottom), with right/bottom exclusive.
# These masks remove detached remnants only; they never trim the icon canvas.
ERASE_RECTS = {
    "azure-finances.png": (
        (88, 7, 128, 22),
        (142, 7, 159, 18),
        (152, 8, 159, 15),
    ),
    "azure-management.png": (
        (60, 238, 98, 248),
        (157, 238, 193, 248),
    ),
    "azure-trash.png": (
        (48, 9, 221, 16),
    ),
    "azure-waiting.png": (
        (68, 9, 100, 17),
        (124, 9, 162, 17),
    ),
    "azure-ideas.png": (
        (50, 234, 96, 248),
        (150, 234, 190, 248),
    ),
    "azure-projects.png": (
        (76, 220, 104, 230),
        (148, 220, 175, 230),
    ),
}


def clean(path: Path, rectangles: tuple[tuple[int, int, int, int], ...]) -> None:
    image = Image.open(path).convert("RGBA")
    width, height = image.size
    if (width, height) != (256, 256):
        raise ValueError(f"Unexpected icon canvas for {path.name}: {width}x{height}")

    pixels = image.load()
    removed = 0
    for left, top, right, bottom in rectangles:
        if not (0 <= left < right <= width and 0 <= top < bottom <= height):
            raise ValueError(f"Invalid cleanup mask for {path.name}: {(left, top, right, bottom)}")
        for y in range(top, bottom):
            for x in range(left, right):
                _, _, _, alpha = pixels[x, y]
                if alpha:
                    pixels[x, y] = (0, 0, 0, 0)
                    removed += 1

    image.save(path, format="PNG", optimize=True)
    print(f"Cleaned {path.relative_to(ROOT)}: removed {removed} targeted pixels")


if __name__ == "__main__":
    for filename, rectangles in ERASE_RECTS.items():
        clean(ROOT / "src" / "assets" / filename, rectangles)
