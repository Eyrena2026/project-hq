#!/usr/bin/env python3
"""Remove stray disconnected alpha fragments from the five affected Azure PNG icons.

The approved artwork is preserved. Only detached crop debris and thin marks outside
the illustration bounds are removed; each icon remains its own transparent PNG.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
# (filename, first visible row, last visible row exclusive)
FIXES = {
    "azure-finances.png": (22, 256),
    "azure-management.png": (22, 236),
    "azure-trash.png": (24, 236),
    "azure-waiting.png": (22, 236),
    "azure-ideas.png": (22, 234),
}

def largest_component(mask, width, height):
    seen = bytearray(width * height)
    best = []
    for start in range(width * height):
        if not mask[start] or seen[start]:
            continue
        stack = [start]
        seen[start] = 1
        component = []
        while stack:
            pos = stack.pop()
            component.append(pos)
            x = pos % width
            y = pos // width
            for nxt in (pos - 1 if x else -1, pos + 1 if x + 1 < width else -1,
                        pos - width if y else -1, pos + width if y + 1 < height else -1):
                if nxt >= 0 and mask[nxt] and not seen[nxt]:
                    seen[nxt] = 1
                    stack.append(nxt)
        if len(component) > len(best):
            best = component
    return set(best)

def clean(path, top, bottom):
    image = Image.open(path).convert("RGBA")
    width, height = image.size
    alpha = image.getchannel("A").load()
    mask = bytearray(width * height)
    for y in range(height):
        for x in range(width):
            if top <= y < bottom and alpha[x, y] > 0:
                mask[y * width + x] = 1
    keep = largest_component(mask, width, height)
    pixels = image.load()
    for y in range(height):
        for x in range(width):
            if y < top or y >= bottom or y * width + x not in keep:
                pixels[x, y] = (0, 0, 0, 0)
    image.save(path, format="PNG", optimize=True)
    print(f"Sanitized {path.relative_to(ROOT)}")

if __name__ == "__main__":
    for filename, (top, bottom) in FIXES.items():
        clean(ROOT / "src" / "assets" / filename, top, bottom)
