from pathlib import Path
from PIL import Image, ImageChops, ImageStat
import io
import sys
import zipfile

SOURCE_PATH = Path("public/hornys-mascot.png")
OUTPUT_PATH = Path("assets/icon.png")
BACKGROUND = (31, 42, 69, 255)
CANVAS = 1024
LEGACY_ARTWORK_MAX_SIDE = 820
MIN_LEGACY_ARTWORK_OCCUPANCY = 0.72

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


def fit_mascot(mascot, max_side):
    # Image.thumbnail() only downsizes. The source mascot is smaller than the
    # 1024px export canvas, so using thumbnail left the legacy icon at source
    # size (about 22% of the canvas) instead of enlarging it.
    scale = max_side / max(mascot.width, mascot.height)
    size = (
        max(1, round(mascot.width * scale)),
        max(1, round(mascot.height * scale)),
    )
    return mascot.resize(size, Image.Resampling.LANCZOS)


def verify_legacy_artwork_size(art):
    bbox = art.getchannel("A").getbbox()
    if bbox is None:
        raise AssertionError("Legacy launcher artwork is fully transparent")
    occupancy = max((bbox[2] - bbox[0]) / CANVAS, (bbox[3] - bbox[1]) / CANVAS)
    if occupancy < MIN_LEGACY_ARTWORK_OCCUPANCY:
        raise AssertionError(
            "Legacy launcher artwork is too small: "
            f"largest visible side occupies {occupancy:.1%} of the icon; "
            f"minimum is {MIN_LEGACY_ARTWORK_OCCUPANCY:.0%}"
        )
    return occupancy


def make_legacy_tile(mascot):
    tile = Image.new("RGBA", (CANVAS, CANVAS), BACKGROUND)
    art = fit_mascot(mascot, LEGACY_ARTWORK_MAX_SIDE)
    verify_legacy_artwork_size(art)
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

    # Keep adaptive artwork inside the Android launcher's center safe zone.
    for folder, size in ADAPTIVE_DENSITIES.items():
        foreground = build_adaptive_foreground(mascot, size)
        target_dir = res_dir / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        foreground.save(target_dir / "ic_launcher_foreground.png", format="PNG", optimize=True)
        print(f"Replaced adaptive foreground in {target_dir}: {size}x{size}")

    # Capacitor Assets may leave a vector drawable foreground in
    # drawable-anydpi-v24. Adaptive launchers prefer the anydpi-v26 XML,
    # which previously referenced that stale vector instead of our PNG.
    # Own the adaptive-icon XML explicitly so both launcher variants point
    # at the generated, density-aware PNG resources.
    adaptive_dir = res_dir / "mipmap-anydpi-v26"
    adaptive_dir.mkdir(parents=True, exist_ok=True)
    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
"""
    for filename in ("ic_launcher.xml", "ic_launcher_round.xml"):
        (adaptive_dir / filename).write_text(adaptive_xml, encoding="utf-8")
    print(f"Replaced adaptive launcher XML in {adaptive_dir} to use generated mipmap PNGs")


def build_adaptive_foreground(mascot, size):
    foreground = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    art = mascot.copy()
    target_width = round(size * 0.66)
    target_height = round(target_width * art.height / art.width)
    art = art.resize((target_width, target_height), Image.Resampling.LANCZOS)
    foreground.alpha_composite(art, ((size - art.width) // 2, (size - art.height) // 2))
    return foreground


def image_mean_difference(actual, expected):
    actual = actual.convert("RGBA")
    expected = expected.convert("RGBA")
    if actual.size != expected.size:
        return float("inf")
    difference = ImageChops.difference(actual, expected)
    return sum(ImageStat.Stat(difference).mean) / 4


def verify_apk(apk_path):
    mascot, _ = load_mascot()
    expected_legacy = make_legacy_tile(mascot).resize((192, 192), Image.Resampling.LANCZOS)
    expected_round = expected_legacy.copy()
    expected_foreground = build_adaptive_foreground(mascot, 432)

    apk_path = Path(apk_path)
    if not apk_path.is_file():
        raise FileNotFoundError(f"APK not found: {apk_path}")

    with zipfile.ZipFile(apk_path) as apk:
        names = set(apk.namelist())
        resource_paths = {
            "legacy": "res/mipmap-xxxhdpi-v4/ic_launcher.png",
            "round": "res/mipmap-xxxhdpi-v4/ic_launcher_round.png",
            "foreground": "res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png",
        }
        for label, path in resource_paths.items():
            if path not in names:
                raise AssertionError(f"Expected {label} launcher resource missing from APK: {path}")

        actual_legacy = Image.open(io.BytesIO(apk.read(resource_paths["legacy"])))
        actual_round = Image.open(io.BytesIO(apk.read(resource_paths["round"])))
        actual_foreground = Image.open(io.BytesIO(apk.read(resource_paths["foreground"])))

        # Confirm the adaptive launcher definitions are present and compiled
        # from adaptive-icon XML. The foreground PNG must be the generated
        # high-occupancy image, not a tiny stale vector drawable.
        adaptive_paths = (
            "res/mipmap-anydpi-v26/ic_launcher.xml",
            "res/mipmap-anydpi-v26/ic_launcher_round.xml",
        )
        for path in adaptive_paths:
            if path not in names:
                raise AssertionError(f"Adaptive launcher XML missing from APK: {path}")
            compiled_xml = apk.read(path)
            for tag in (b"adaptive-icon", b"background", b"foreground"):
                if tag not in compiled_xml:
                    raise AssertionError(f"Adaptive launcher XML {path} is missing {tag.decode()}")

        foreground_alpha = actual_foreground.convert("RGBA").getchannel("A")
        foreground_bbox = foreground_alpha.getbbox()
        if foreground_bbox is None:
            raise AssertionError("Adaptive foreground PNG is fully transparent")
        foreground_occupancy = max(
            (foreground_bbox[2] - foreground_bbox[0]) / actual_foreground.width,
            (foreground_bbox[3] - foreground_bbox[1]) / actual_foreground.height,
        )
        if foreground_occupancy < 0.60:
            raise AssertionError(
                "Adaptive foreground artwork is too small: "
                f"largest visible side occupies {foreground_occupancy:.1%}; minimum is 60%"
            )

        legacy_diff = image_mean_difference(actual_legacy, expected_legacy)
        round_diff = image_mean_difference(actual_round, expected_round)
        foreground_diff = image_mean_difference(actual_foreground, expected_foreground)

        # Android resource PNGs are lossless, so a small per-channel tolerance
        # is enough. Comparing against source-derived images avoids false
        # failures when the illustration contains dark colors close to navy.
        tolerance = 2.0
        if legacy_diff > tolerance:
            raise AssertionError(
                f"APK legacy icon does not match the generated artwork "
                f"(mean pixel difference {legacy_diff:.2f}; limit {tolerance})"
            )
        if round_diff > tolerance:
            raise AssertionError(
                f"APK round icon does not match the generated artwork "
                f"(mean pixel difference {round_diff:.2f}; limit {tolerance})"
            )
        if foreground_diff > tolerance:
            raise AssertionError(
                f"APK adaptive foreground does not match the generated artwork "
                f"(mean pixel difference {foreground_diff:.2f}; limit {tolerance})"
            )

        print(
            "Verified launcher images inside APK against the source: "
            f"legacy={legacy_diff:.2f}, round={round_diff:.2f}, foreground={foreground_diff:.2f}, adaptive occupancy={foreground_occupancy:.1%}"
        )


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
