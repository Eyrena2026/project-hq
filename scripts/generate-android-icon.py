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

# Use a solid graphite/navy tile for legacy launcher icons. The mascot is
# scaled to occupy most of the tile, not left as a tiny image in a 1024px canvas.
BACKGROUND = (31, 42, 69, 255)
CANVAS = 1024
tile = Image.new("RGBA", (CANVAS, CANVAS), BACKGROUND)
art = mascot.copy()
art.thumbnail((820, 820), Image.Resampling.LANCZOS)
tile.alpha_composite(art, ((CANVAS-art.width)//2, (CANVAS-art.height)//2))
tile.save(output_path, format="PNG", optimize=True)

if "--android-resources" in sys.argv:
    res_dir = Path("android/app/src/main/res")
    if not res_dir.exists():
        raise FileNotFoundError(f"Android resources not found: {res_dir}")

    densities = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    adaptive_densities = {
        "mipmap-mdpi": 108,
        "mipmap-hdpi": 162,
        "mipmap-xhdpi": 216,
        "mipmap-xxhdpi": 324,
        "mipmap-xxxhdpi": 432,
    }

    # Legacy/fallback launcher icon: full square artwork on a navy background.
    for folder, size in densities.items():
        icon = tile.resize((size, size), Image.Resampling.LANCZOS)
        target_dir = res_dir / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        icon.save(target_dir / "ic_launcher.png", format="PNG", optimize=True)
        icon.save(target_dir / "ic_launcher_round.png", format="PNG", optimize=True)
        print(f"Wrote legacy launcher icons in {target_dir}: {size}x{size}")

    # Adaptive foreground remains transparent; use a larger, centered subject.
    for folder, size in adaptive_densities.items():
        foreground = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        art = mascot.copy()
        target_width = round(size * 0.78)
        target_height = round(target_width * art.height / art.width)
        art = art.resize((target_width, target_height), Image.Resampling.LANCZOS)
        foreground.alpha_composite(art, ((size-art.width)//2, (size-art.height)//2))
        target_dir = res_dir / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        foreground.save(target_dir / "ic_launcher_foreground.png", format="PNG", optimize=True)
        print(f"Wrote adaptive foreground {target_dir}: {size}x{size}, art={art.size}")

print(f"Generated {output_path}: source crop={bbox}, mascot={mascot.size}, tile artwork={art.size if '--android-resources' in sys.argv else 'scaled to 820px max'}")
