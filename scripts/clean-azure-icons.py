#!/usr/bin/env python3
"""Remove only the known detached fragments from Azure illustration PNGs.

These masks are deliberately asset-specific and pixel-local. The icon canvas,
main silhouette, connected artwork, highlights, sparkles and shadows are not
reconstructed or cropped. Each rectangle targets a detached remnant identified
against the original 256x256 source artwork.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]

# Rectangles use (left, top, right, bottom), with right/bottom exclusive.
# Keep these small and specific: do not replace them with global component
# filtering, bounding-box cropping, or "largest component" extraction.
ERASE_RECTS = {
    "azure-finances.png": (
        (88, 7, 128, 22),   # detached mark above the clipboard between the horns
        (142, 7, 159, 18),  # tiny detached stroke above the right horn
        (152, 8, 159, 15),  # remaining isolated pixel cluster above that horn
    ),
    "azure-management.png": (
        (60, 238, 98, 248),   # left detached underline below the gear
        (157, 238, 193, 248), # right detached underline below the gear
    ),
    "azure-trash.png": (
        (48, 9, 221, 16), # long detached horizontal line above the lid and horns
    ),
    "azure-waiting.png": (),
    "azure-ideas.png": (
        (50, 234, 96, 248),   # left detached stroke under the cloud base
        (150, 234, 190, 248), # right detached stroke under the cloud base
    ),
    "azure-projects.png": (
        (76, 220, 104, 230),  # left pair of detached underline fragments
        (148, 220, 175, 230), # right pair of detached underline fragments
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
                r, g, b, alpha = pixels[x, y]
                if alpha:
                    pixels[x, y] = (0, 0, 0, 0)
                    removed += 1

    # The waiting artwork contains two tiny detached navy dashes above
    # the horn tips. Locate those as isolated dark connected components in
    # the small top margin instead of erasing a rectangle: this preserves
    # anti-aliased horn edges and avoids clipping the actual illustration.
    if path.name == "azure-waiting.png":
        visited: set[tuple[int, int]] = set()
        for start_y in range(0, 64):
            for start_x in range(48, 208):
                if (start_x, start_y) in visited:
                    continue
                r, g, b, alpha = pixels[start_x, start_y]
                if not (alpha and r < 90 and g < 105 and b < 155):
                    continue
                component = []
                stack = [(start_x, start_y)]
                visited.add((start_x, start_y))
                while stack:
                    x, y = stack.pop()
                    component.append((x, y))
                    for ny in range(max(0, y - 1), min(64, y + 2)):
                        for nx in range(max(48, x - 1), min(208, x + 2)):
                            if (nx, ny) in visited:
                                continue
                            rr, gg, bb, aa = pixels[nx, ny]
                            if aa and rr < 90 and gg < 105 and bb < 155:
                                visited.add((nx, ny))
                                stack.append((nx, ny))
                xs = [point[0] for point in component]
                ys = [point[1] for point in component]
                if (len(component) <= 120 and max(ys) - min(ys) <= 12
                        and max(xs) - min(xs) <= 36 and min(ys) >= 8):
                    for x, y in component:
                        pixels[x, y] = (0, 0, 0, 0)
                        removed += 1

    if removed == 0:
        raise ValueError(f"Cleanup masks did not intersect {path.name}; source may have changed")
    if removed > 1200:
        raise ValueError(f"Cleanup removed too much artwork from {path.name}: {removed} pixels")

    image.save(path, format="PNG", optimize=True)
    print(f"Cleaned {path.relative_to(ROOT)}: removed {removed} targeted pixels")

if __name__ == "__main__":
    for filename, rectangles in ERASE_RECTS.items():
        clean(ROOT / "src" / "assets" / filename, rectangles)
