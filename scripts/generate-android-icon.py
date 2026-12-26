from pathlib import Path
from PIL import Image

source_path = Path("public/hornys-mascot.png")
output_path = Path("assets/icon.png")
output_path.parent.mkdir(parents=True, exist_ok=True)

mascot = Image.open(source_path).convert("RGBA")
canvas = Image.new("RGBA", (1024, 1024), (32, 42, 66, 255))
mascot.thumbnail((900, 900), Image.Resampling.LANCZOS)
position = ((1024 - mascot.width) // 2, (1024 - mascot.height) // 2)
canvas.alpha_composite(mascot, position)
canvas.convert("RGB").save(output_path, format="PNG", optimize=True)
print(f"Generated {output_path} from {source_path}")
