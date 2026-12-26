from pathlib import Path
from PIL import Image

source_path = Path("public/hornys-mascot.png")
output_path = Path("assets/icon.png")
output_path.parent.mkdir(parents=True, exist_ok=True)

mascot = Image.open(source_path).convert("RGBA")
bbox = mascot.getchannel("A").getbbox()
if bbox is None:
    raise ValueError(f"No visible mascot pixels found in {source_path}")
mascot = mascot.crop(bbox)

canvas_size = 1024
safe_size = 820
mascot.thumbnail((safe_size, safe_size), Image.Resampling.LANCZOS)
canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
position = ((canvas_size - mascot.width) // 2, (canvas_size - mascot.height) // 2)
canvas.alpha_composite(mascot, position)
canvas.save(output_path, format="PNG", optimize=True)

print(f"Generated transparent {output_path}: crop={bbox}, artwork={mascot.size}, canvas={canvas.size}")
