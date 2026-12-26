from pathlib import Path
from PIL import Image

source_path = Path("public/hornys-mascot.png")
output_path = Path("assets/icon.png")
output_path.parent.mkdir(parents=True, exist_ok=True)

# Keep the original transparent artwork, but remove transparent padding inside
# the source PNG before scaling. This is the key fix for the tiny launcher mark.
mascot = Image.open(source_path).convert("RGBA")
alpha = mascot.getchannel("A")
# The source artwork has oversized transparent canvas padding around the face.
# Use a centered square crop around the mascot before scaling for launcher use.
side = min(mascot.width, mascot.height, 100)
left = (mascot.width - side) // 2
top = (mascot.height - side) // 2
bbox = (left, top, left + side, top + side)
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
