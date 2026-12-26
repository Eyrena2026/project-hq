from pathlib import Path
from PIL import Image

source_path = Path("public/hornys-mascot.png")
output_path = Path("assets/icon.png")
output_path.parent.mkdir(parents=True, exist_ok=True)

# Keep the original transparent artwork, but remove transparent padding inside
# the source PNG before scaling. This is the key fix for the tiny launcher mark.
mascot = Image.open(source_path).convert("RGBA")
alpha = mascot.getchannel("A")
# Ignore isolated opaque padding pixels: find the bounds of actual colored artwork.
rgb = mascot.convert("RGB")
pixels = rgb.load()
mask = Image.new("L", mascot.size, 0)
mask_pixels = mask.load()
alpha_pixels = alpha.load()
for y in range(mascot.height):
    for x in range(mascot.width):
        red, green, blue = pixels[x, y]
        if alpha_pixels[x, y] > 128 and (max(red, green, blue) > 90 or max(red, green, blue) - min(red, green, blue) > 24):
            mask_pixels[x, y] = 255
bbox = mask.getbbox()
if bbox is None:
    raise ValueError(f"No visible mascot pixels found in {source_path}")
mascot = mascot.crop(bbox)

# Android adaptive icons reserve a central safe zone. Fill it boldly without
# clipping the horns, ears, or outline, and keep the rest fully transparent.
canvas_size = 1024
safe_size = 680
mascot.thumbnail((safe_size, safe_size), Image.Resampling.LANCZOS)
canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
position = ((canvas_size - mascot.width) // 2, (canvas_size - mascot.height) // 2)
canvas.alpha_composite(mascot, position)
canvas.save(output_path, format="PNG", optimize=True)

print(
    f"Generated transparent {output_path}: "
    f"source crop={bbox}, visible={mascot.size}, canvas={canvas.size}"
)
