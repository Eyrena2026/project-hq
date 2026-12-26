from pathlib import Path
from PIL import Image
import io
import sys
import zipfile

SOURCE_PATH = Path("public/hornys-mascot.png")
OUTPUT_PATH = Path("assets/icon.png")
BACKGROUND = (31, 42, 69, 255)
CANVAS = 1024

LEGACY_DENSITIES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
ADAPTIVE_DENSITIES = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}


def load_mascot():
    mascot = Image.open(SOURCE_PATH).convert("RGBA")
    bbox = mascot.getchannel("A").getbbox()
    if bbox is None:
        raise ValueError(f"No visible mascot pixels found in {SOURCE_PATH}")
    return mascot.crop(bbox), bbox


def make_legacy_tile(mascot):
    tile = Image.new("RGBA", (CANVAS, CANVAS), BACKGROUND)
    art = mascot.copy()
    art.thumbnail((820, 820), Image.Resampling.LANCZOS)
    tile.alpha_composite(art, ((CANVAS - art.width) // 2, (CANVAS - art.height) // 2))
    return tile


def generate_android_resources(mascot, tile):
    res_dir = Path("android/app/src/main/res")
    if not res_dir.exists():
        raise FileNotFoundError(f"Android resources not found: {res_dir}")

    # Capacitor/Android templates vary: some put legacy PNGs in mipmap-<dpi>,
    # others in mipmap-<dpi>-v4. Select the directory that actually contains
    # the template icon, overwrite it in place, and remove duplicate resources.
    for folder, size in LEGACY_DENSITIES.items():
        candidate_dirs = (res_dir / folder, res_dir / f"{folder}-v4")
        existing_dirs = [
            directory
            for directory in candidate_dirs
            if any((directory / filename).exists() for filename in ("ic_launcher.png", "ic_launcher_round.png"))
        ]
        target_dir = existing_dirs[0] if existing_dirs else candidate_dirs[0]
        for directory in candidate_dirs:
            if directory == target_dir:
                continue
            for filename in ("ic_launcher.png", "ic_launcher_round.png"):
                stale = directory / filename
                if stale.exists():
                    stale.unlink()

        target_dir.mkdir(parents=True, exist_ok=True)
        icon = tile.resize((size, size), Image.Resampling.LANCZOS)
        icon.save(target_dir / "ic_launcher.png", format="PNG", optimize=True)
        icon.save(target_dir / "ic_launcher_round.png", format="PNG", optimize=True)
        print(f"Replaced template legacy icons in {target_dir}: {size}x{size}")

    # Keep adaptive artwork inside the Android launcher mask's center safe zone.
    for folder, size in ADAPTIVE_DENSITIES.items():
        foreground = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        art = mascot.copy()
        target_width = round(size * 0.66)
        target_height = round(target_width * art.height / art.width)
        art = art.resize((target_width, target_height), Image.Resampling.LANCZOS)
        foreground.alpha_composite(art, ((size - art.width) // 2, (size - art.height) // 2))
        target_dir = res_dir / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        foreground.save(target_dir / "ic_launcher_foreground.png", format="PNG", optimize=True)
        print(f"Replaced adaptive foreground in {target_dir}: {size}x{size}, art={art.size}")


def verify_apk(apk_path):
    apk_path = Path(apk_path)
    if not apk_path.is_file():
        raise FileNotFoundError(f"APK not found: {apk_path}")

    with zipfile.ZipFile(apk_path) as apk:
        names = set(apk.namelist())
        legacy_path = "res/mipmap-xxxhdpi-v4/ic_launcher.png"
        round_path = "res/mipmap-xxxhdpi-v4/ic_launcher_round.png"
        foreground_path = "res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png"
        for required in (legacy_path, round_path, foreground_path):
            if required not in names:
                raise AssertionError(f"Expected launcher resource missing from APK: {required}")

        legacy = Image.open(io.BytesIO(apk.read(legacy_path))).convert("RGB")
        if legacy.size != (192, 192):
            raise AssertionError(f"Legacy icon should be 192x192, got {legacy.size}")
        pixels = legacy.load()
        bg = BACKGROUND[:3]
        mask = Image.new("1", legacy.size)
        mask_pixels = mask.load()
        for y in range(legacy.height):
            for x in range(legacy.width):
                pixel = pixels[x, y]
                mask_pixels[x, y] = max(abs(pixel[i] - bg[i]) for i in range(3)) > 28
        bbox = mask.getbbox()
        if bbox is None:
            raise AssertionError("Legacy launcher icon contains no visible mascot")
        ratio = (bbox[2] - bbox[0]) / legacy.width
        if ratio < 0.72:
            raise AssertionError(f"Legacy icon still contains a tiny mascot: {ratio:.1%} of icon width")

        foreground = Image.open(io.BytesIO(apk.read(foreground_path))).convert("RGBA")
        alpha_bbox = foreground.getchannel("A").getbbox()
        if foreground.size != (432, 432) or alpha_bbox is None:
            raise AssertionError("Adaptive launcher foreground is missing or has invalid dimensions")
        adaptive_ratio = (alpha_bbox[2] - alpha_bbox[0]) / foreground.width
        if not 0.62 <= adaptive_ratio <= 0.70:
            raise AssertionError(f"Adaptive artwork is outside the 66% safe zone: {adaptive_ratio:.1%}")

        print(f"Verified APK icons: legacy artwork={ratio:.1%}, adaptive artwork={adaptive_ratio:.1%}")


def main():
    if "--verify-apk" in sys.argv:
        index = sys.argv.index("--verify-apk")
        if index + 1 >= len(sys.argv):
            raise ValueError("Usage: generate-android-icon.py --verify-apk <path-to-apk>")
        verify_apk(sys.argv[index + 1])
        return

    mascot, bbox = load_mascot()
    tile = make_legacy_tile(mascot)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    tile.save(OUTPUT_PATH, format="PNG", optimize=True)

    if "--android-resources" in sys.argv:
        generate_android_resources(mascot, tile)

    print(f"Generated {OUTPUT_PATH}: source crop={bbox}, mascot={mascot.size}, legacy artwork max side=820px")


if __name__ == "__main__":
    main()
