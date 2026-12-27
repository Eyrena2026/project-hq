#!/usr/bin/env python3
"""Remove detached crop debris without trimming approved Azure artwork.

Keep all substantial disconnected artwork (including sparkles and decorative
accents). Remove only tiny detached specks and extremely thin detached crop
lines. Never crop by fixed rows: the full icon canvas is preserved.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "azure-finances.png",
    "azure-management.png",
    "azure-trash.png",
    "azure-waiting.png",
    "azure-ideas.png",
    "azure-projects.png",
)

def components(mask, width, height):
    seen = bytearray(width * height)
    found = []
    for start in range(width * height):
        if not mask[start] or seen[start]:
            continue
        stack = [start]
        seen[start] = 1
        pixels = []
        min_x = max_x = start % width
        min_y = max_y = start // width
        while stack:
            pos = stack.pop()
            pixels.append(pos)
            x, y = pos % width, pos // width
            min_x, max_x = min(min_x, x), max(max_x, x)
            min_y, max_y = min(min_y, y), max(max_y, y)
            for nxt in (pos - 1 if x else -1, pos + 1 if x + 1 < width else -1,
                        pos - width if y else -1, pos + width if y + 1 < height else -1):
                if nxt >= 0 and mask[nxt] and not seen[nxt]:
                    seen[nxt] = 1
                    stack.append(nxt)
        found.append((pixels, max_x-min_x+1, max_y-min_y+1))
    return found

def clean(path):
    image = Image.open(path).convert("RGBA")
    width, height = image.size
    alpha = image.getchannel("A").load()
    mask = bytearray(width * height)
    for y in range(height):
        for x in range(width):
            if alpha[x, y] > 0:
                mask[y * width + x] = 1

    found = components(mask, width, height)
    largest = max((len(pixels) for pixels, _, _ in found), default=0)
    keep = bytearray(width * height)
    min_area = max(48, int(largest * 0.0015))
    removed = 0
    for pixels, box_w, box_h in found:
        area = len(pixels)
        thin_detached_line = min(box_w, box_h) <= 3 and max(box_w, box_h) >= 18
        if area < min_area or thin_detached_line:
            removed += 1
            continue
        for pos in pixels:
            keep[pos] = 1

    pixels = image.load()
    for y in range(height):
        for x in range(width):
            if not keep[y * width + x]:
                pixels[x, y] = (0, 0, 0, 0)
    image.save(path, format="PNG", optimize=True)
    print(f"Sanitized {path.relative_to(ROOT)}; retained {len(found)-removed}/{len(found)} components")

if __name__ == "__main__":
    for filename in FILES:
        clean(ROOT / "src" / "assets" / filename)
