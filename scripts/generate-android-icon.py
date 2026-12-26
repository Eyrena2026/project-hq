from pathlib import Path
from PIL import Image
import sys

source_path = Path("public/hornys-mascot.png")
output_path = Path("assets/icon.png")
output_path.parent.mkdir(parents=True, exist_ok=True)

mascot = Image.open(source_path).convert("RGBA")
bbox = mascot.getchannel("A").getbbox()
if bbox is None:
    raise ValueError(f"No visible mascot pixels found in {source_path}")
mascot = mascot.crop(bbox)

# Keep a clean square source for Capacitor's legacy launcher assets.
canvas_size = 1024
mascot.thumbnail((900, 900), Image.Resampling.LANCZOS)
canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
position = ((canvas_size - mascot.width) // 2, (canvas_size - mascot.height) // 2)
canvas.alpha_composite(mascot, position)
canvas.save(output_path, format="PNG", optimize=True)

# Capacitor's adaptive-icon generator adds an extra inset to transparent
# artwork. Write the foreground resources directly after cap sync so the
# mascot fills Android's central safe region instead of shrinking to a speck.
if "--android-resources" in sys.argv:
    res_dir = Path("android/app/src/main/res")
    if not res_dir.exists():
        raise FileNotFoundError(f"Android resources not found: {res_dir}")
    densities = {
        "mipmap-mdpi-v4": 108,
        "mipmap-hdpi-v4": 162,
        "mipmap-xhdpi-v4": 216,
        "mipmap-xxhdpi-v4": 324,
        "mipmap-xxxhdpi-v4": 432,
    }
    # 260px of 432px keeps the full face inside the adaptive icon's
    # approximately 2/3-diameter safe zone while remaining clearly legible.
    for folder, size in densities.items():
        foreground = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        art = mascot.copy()
        target_width = round(size * 0.60)
        target_height = round(target_width * art.height / art.width)
        art = art.resize((target_width, target_height), Image.Resampling.LANCZOS)
        foreground.alpha_composite(art, ((size-art.width)//2, (size-art.height)//2))
        target = res_dir / folder / "ic_launcher_foreground.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        foreground.save(target, format="PNG", optimize=True)
        print(f"Wrote {target}: {size}x{size}, art={art.size}")

print(f"Generated {output_path}: source crop={bbox}, artwork={mascot.size}")
