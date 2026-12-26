from pathlib import Path
from PIL import Image, ImageChops, ImageStat
import io
import sys
import struct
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


def remove_unused_launcher_resources(res_dir):
    # Remove only the Capacitor starter launcher vectors that can conflict
    # with adaptive icon resolution. They may live in the app, a generated
    # Cordova module, or a Capacitor Android source set.
    stale_names = {
        "ic_launcher_foreground.xml",
        "$ic_launcher_foreground__0.xml",
        "ic_launcher_background.xml",
    }
    removed = []
    for search_root in (Path("android"), Path("node_modules")):
        if not search_root.exists():
            continue
        for path in search_root.rglob("*"):
            if not path.is_file() or path.name not in stale_names:
                continue
            if path.parent.name not in ("drawable-anydpi-v24", "drawable-v24", "drawable"):
                continue
            # Do not touch generic launcher resources belonging to unrelated
            # libraries unless they are precisely the stale Capacitor vector
            # assets in an Android res source folder.
            if path.name == "ic_launcher_background.xml" and path.parent.name != "drawable":
                continue
            path.unlink()
            removed.append(str(path))

    # Remove the generated generic mipmap resources from this application
    # source set. The manifest is switched to azure_launcher_* resources.
    for directory in res_dir.glob("mipmap-*"):
        if not directory.is_dir():
            continue
        for filename in (
            "ic_launcher.png",
            "ic_launcher_round.png",
            "ic_launcher_foreground.png",
            "ic_launcher_background.png",
            "ic_launcher.xml",
            "ic_launcher_round.xml",
        ):
            path = directory / filename
            if path.exists():
                path.unlink()
                removed.append(str(path))

    for directory in (res_dir / "drawable-anydpi-v24", res_dir / "drawable"):
        if directory.exists():
            try:
                directory.rmdir()
            except OSError:
                pass

    print("Removed unused Capacitor launcher resources: " + (", ".join(removed) if removed else "none found"))



def remove_splash_screen_icon():
    """Keep Android's launch screen clean; the user chooses the in-app logo manually."""
    res_dir = Path("android/app/src/main/res")
    candidates = sorted(res_dir.glob("values*/styles.xml"))
    style_pattern = re.compile(
        r'(<style\\b[^>]*name=["\\']AppTheme\\.NoActionBarLaunch["\\'][^>]*>)([\\s\\S]*?)(</style>)'
    )
    icon_pattern = re.compile(
        r'<item\\s+name=["\\']windowSplashScreenAnimatedIcon["\\']\\s*>[\\s\\S]*?</item>'
    )
    patched = []
    for path in candidates:
        content = path.read_text(encoding="utf-8")
        match = style_pattern.search(content)
        if not match:
            continue
        body = match.group(2)
        transparent_item = '<item name="windowSplashScreenAnimatedIcon">@android:color/transparent</item>'
        if icon_pattern.search(body):
            body = icon_pattern.sub(transparent_item, body)
        else:
            body = body.rstrip() + "\\n        " + transparent_item + "\\n    "
        content = content[:match.start(2)] + body + content[match.end(2):]
        path.write_text(content, encoding="utf-8")
        patched.append(str(path))
    if not patched:
        raise FileNotFoundError(
            "Could not find AppTheme.NoActionBarLaunch in Android values*/styles.xml"
        )
    print("Removed Android splash-screen icon: " + ", ".join(patched))


def generate_android_resources(mascot, tile):
    res_dir = Path("android/app/src/main/res")
    if not res_dir.exists():
        raise FileNotFoundError(f"Android resources not found: {res_dir}")

    # Determine where the Capacitor-generated density-specific PNGs live.
    # We use those paths only as density/layout anchors, then create uniquely
    # named Azure resources so no library's generic ic_launcher_* resources
    # can shadow the icon Android loads.
    chosen_dirs = {}
    for folder, size in LEGACY_DENSITIES.items():
        candidates = (res_dir / folder, res_dir / f"{folder}-v4")
        existing = [path for path in candidates if path.exists()]
        target_dir = existing[0] if existing else candidates[0]
        target_dir.mkdir(parents=True, exist_ok=True)
        chosen_dirs[folder] = target_dir

        legacy = tile.resize((size, size), Image.Resampling.LANCZOS)
        legacy.save(target_dir / "azure_launcher.png", format="PNG", optimize=True)
        legacy.save(target_dir / "azure_launcher_round.png", format="PNG", optimize=True)

        adaptive_size = ADAPTIVE_DENSITIES[folder]
        foreground = build_adaptive_foreground(mascot, adaptive_size)
        foreground.save(target_dir / "azure_launcher_foreground.png", format="PNG", optimize=True)

        # Preserve the exact Capacitor-generated background layer used by the
        # installer icon, but rename it to the unique Azure resource name.
        background_candidates = (
            res_dir / folder / "ic_launcher_background.png",
            res_dir / f"{folder}-v4" / "ic_launcher_background.png",
        )
        background_source = next((path for path in background_candidates if path.exists()), None)
        if background_source is None:
            raise FileNotFoundError(
                f"Generated adaptive background is missing for {folder}: {background_candidates}"
            )
        (target_dir / "azure_launcher_background.png").write_bytes(background_source.read_bytes())

        print(
            f"Generated Azure launcher resources in {target_dir}: "
            f"legacy={size}x{size}, adaptive={adaptive_size}x{adaptive_size}"
        )

    adaptive_dir = res_dir / "mipmap-anydpi-v26"
    adaptive_dir.mkdir(parents=True, exist_ok=True)
    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/azure_launcher_background" />
    <foreground android:drawable="@mipmap/azure_launcher_foreground" />
</adaptive-icon>
"""
    (adaptive_dir / "azure_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
    (adaptive_dir / "azure_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")

    # Point the actual package-manager launcher entries at the uniquely named
    # bitmap/adaptive resources, not Capacitor's generic ic_launcher entries.
    manifest_path = Path("android/app/src/main/AndroidManifest.xml")
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Android manifest not found: {manifest_path}")
    manifest = manifest_path.read_text(encoding="utf-8")
    expected_icon = 'android:icon="@mipmap/ic_launcher"'
    expected_round = 'android:roundIcon="@mipmap/ic_launcher_round"'
    if expected_icon not in manifest or expected_round not in manifest:
        raise AssertionError(
            "AndroidManifest no longer contains the expected Capacitor icon attributes; "
            "refusing to patch an unknown manifest"
        )
    manifest = manifest.replace(expected_icon, 'android:icon="@mipmap/azure_launcher"', 1)
    manifest = manifest.replace(expected_round, 'android:roundIcon="@mipmap/azure_launcher_round"', 1)
    manifest_path.write_text(manifest, encoding="utf-8")

    remove_splash_screen_icon()
    remove_unused_launcher_resources(res_dir)
    print(f"Manifest now uses @mipmap/azure_launcher and @mipmap/azure_launcher_round; adaptive XML in {adaptive_dir}")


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


def decode_binary_xml(data):
    """Yield (tag, attributes) pairs from Android's compiled binary XML."""
    if len(data) < 8:
        raise ValueError("Binary XML is truncated")
    strings = []
    position = 8

    def read_length8(offset):
        length = data[offset]
        offset += 1
        if length & 0x80:
            length = ((length & 0x7F) << 8) | data[offset]
            offset += 1
        return length, offset

    while position + 8 <= len(data):
        chunk_type, header_size, chunk_size = struct.unpack_from("<HHI", data, position)
        if chunk_size < 8 or position + chunk_size > len(data):
            raise ValueError("Invalid binary XML chunk")

        if chunk_type == 0x0001:
            string_count, _, flags, strings_start, _ = struct.unpack_from("<IIIII", data, position + 8)
            offsets = struct.unpack_from("<" + "I" * string_count, data, position + header_size)
            strings = []
            for offset in offsets:
                cursor = position + strings_start + offset
                if flags & 0x100:
                    _, cursor = read_length8(cursor)
                    byte_length, cursor = read_length8(cursor)
                    strings.append(data[cursor:cursor + byte_length].decode("utf-8", "replace"))
                else:
                    char_length = struct.unpack_from("<H", data, cursor)[0]
                    cursor += 2
                    strings.append(data[cursor:cursor + char_length * 2].decode("utf-16le", "replace"))

        elif chunk_type == 0x0102:
            name_index = struct.unpack_from("<I", data, position + 20)[0]
            attribute_start, attribute_size, attribute_count = struct.unpack_from("<HHH", data, position + 24)
            tag = strings[name_index]
            attributes = {}
            attributes_position = position + 16 + attribute_start
            for index in range(attribute_count):
                offset = attributes_position + index * attribute_size
                _, name_index, _, value_size, _, value_type, value_data = struct.unpack_from("<IIIHBBI", data, offset)
                name = strings[name_index]
                if value_type == 1:
                    attributes[name] = ("reference", value_data)
                elif value_type == 3:
                    attributes[name] = ("string", strings[value_data])
                else:
                    attributes[name] = (value_type, value_data)
            yield tag, attributes

        position += chunk_size


def decode_resource_file_paths(data):
    """Map compiled resource IDs to their declared name and file paths."""
    if len(data) < 12:
        raise ValueError("resources.arsc is truncated")

    global_strings = []
    resources = {}
    position = 12

    def read_string_pool(offset):
        chunk_type, header_size, chunk_size = struct.unpack_from("<HHI", data, offset)
        if chunk_type != 0x0001:
            raise ValueError("Expected a resource string pool")
        string_count, _, flags, strings_start, _ = struct.unpack_from("<IIIII", data, offset + 8)
        offsets = struct.unpack_from("<" + "I" * string_count, data, offset + header_size)
        output = []
        for relative_offset in offsets:
            cursor = offset + strings_start + relative_offset
            if flags & 0x100:
                first = data[cursor]
                cursor += 1
                if first & 0x80:
                    first = ((first & 0x7F) << 8) | data[cursor]
                    cursor += 1
                length = data[cursor]
                cursor += 1
                if length & 0x80:
                    length = ((length & 0x7F) << 8) | data[cursor]
                    cursor += 1
                output.append(data[cursor:cursor + length].decode("utf-8", "replace"))
            else:
                length = struct.unpack_from("<H", data, cursor)[0]
                cursor += 2
                output.append(data[cursor:cursor + length * 2].decode("utf-16le", "replace"))
        return output, chunk_size

    while position + 8 <= len(data):
        chunk_type, header_size, chunk_size = struct.unpack_from("<HHI", data, position)
        if chunk_size < 8 or position + chunk_size > len(data):
            raise ValueError("Invalid resource table chunk")

        if chunk_type == 0x0001 and not global_strings:
            global_strings, _ = read_string_pool(position)

        elif chunk_type == 0x0200:
            package_id = struct.unpack_from("<I", data, position + 8)[0]
            type_strings_offset = struct.unpack_from("<I", data, position + 268)[0]
            key_strings_offset = struct.unpack_from("<I", data, position + 276)[0]
            type_id_offset = struct.unpack_from("<I", data, position + 284)[0] if header_size >= 288 else 0
            type_strings, _ = read_string_pool(position + type_strings_offset)
            key_strings, _ = read_string_pool(position + key_strings_offset)

            child = position + header_size
            package_end = position + chunk_size
            while child + 8 <= package_end:
                child_type, child_header_size, child_size = struct.unpack_from("<HHI", data, child)
                if child_size < 8 or child + child_size > package_end:
                    raise ValueError("Invalid package resource chunk")

                if child_type == 0x0201:
                    type_id = data[child + 8]
                    entry_count = struct.unpack_from("<I", data, child + 12)[0]
                    entries_start = struct.unpack_from("<I", data, child + 16)[0]
                    offsets = struct.unpack_from("<" + "I" * entry_count, data, child + child_header_size)
                    type_index = type_id + type_id_offset - 1
                    resource_type = type_strings[type_index]
                    for entry_index, entry_offset in enumerate(offsets):
                        if entry_offset == 0xFFFFFFFF:
                            continue
                        entry_position = child + entries_start + entry_offset
                        entry_size, entry_flags, key_index = struct.unpack_from("<HHI", data, entry_position)
                        if entry_flags & 0x0001:
                            continue
                        value_size, _, value_type, value_data = struct.unpack_from("<HBBI", data, entry_position + entry_size)
                        resource_id = (package_id << 24) | ((type_id + type_id_offset) << 16) | entry_index
                        resource_name = key_strings[key_index]
                        path = global_strings[value_data] if value_type == 3 and value_data < len(global_strings) else None
                        item = resources.setdefault(resource_id, {"type": resource_type, "name": resource_name, "paths": set()})
                        if path:
                            item["paths"].add(path)

                child += child_size

        position += chunk_size

    return resources


def verify_manifest_icon_resources(apk):
    manifest = apk.read("AndroidManifest.xml")
    manifest_icons = {}
    for tag, attributes in decode_binary_xml(manifest):
        if tag == "application":
            for attribute in ("icon", "roundIcon"):
                value = attributes.get(attribute)
                if value and value[0] == "reference":
                    manifest_icons[attribute] = value[1]
            break

    table = decode_resource_file_paths(apk.read("resources.arsc"))
    for attribute, expected_name in (("icon", "azure_launcher"), ("roundIcon", "azure_launcher_round")):
        resource_id = manifest_icons.get(attribute)
        resource = table.get(resource_id)
        if not resource or resource["type"] != "mipmap" or resource["name"] != expected_name:
            raise AssertionError(
                f"AndroidManifest {attribute} does not resolve to mipmap/{expected_name}: {resource}"
            )
        expected_png = f"res/mipmap-xxxhdpi-v4/{expected_name}.png"
        if expected_png not in resource["paths"]:
            raise AssertionError(
                f"AndroidManifest {attribute} is not backed by the generated bitmap {expected_png}"
            )

    return manifest_icons


def verify_adaptive_layer_references(apk, resource_table):
    expected = {
        "res/mipmap-anydpi-v26/azure_launcher.xml": ("foreground", "azure_launcher_foreground"),
        "res/mipmap-anydpi-v26/azure_launcher_round.xml": ("foreground", "azure_launcher_foreground"),
    }
    foreground_id = next(
        resource_id for resource_id, item in resource_table.items()
        if item["type"] == "mipmap" and item["name"] == "azure_launcher_foreground"
    )
    background_id = next(
        resource_id for resource_id, item in resource_table.items()
        if item["type"] == "mipmap" and item["name"] == "azure_launcher_background"
    )
    for path, _ in expected.items():
        references = {}
        for tag, attributes in decode_binary_xml(apk.read(path)):
            if tag in ("foreground", "background"):
                value = attributes.get("drawable")
                if value and value[0] == "reference":
                    references[tag] = value[1]
        if references.get("foreground") != foreground_id or references.get("background") != background_id:
            raise AssertionError(
                f"{path} does not point to our exact PNG mipmap resources: {references}"
            )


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
            "legacy": "res/mipmap-xxxhdpi-v4/azure_launcher.png",
            "round": "res/mipmap-xxxhdpi-v4/azure_launcher_round.png",
            "foreground": "res/mipmap-xxxhdpi-v4/azure_launcher_foreground.png",
            "background": "res/mipmap-xxxhdpi-v4/azure_launcher_background.png",
        }
        for label, path in resource_paths.items():
            if path not in names:
                raise AssertionError(f"Expected {label} launcher resource missing from APK: {path}")

        # Check what Android actually loads from the manifest, rather than
        # merely checking that correctly named PNGs happen to be packaged.
        manifest_icons = verify_manifest_icon_resources(apk)
        resource_table = decode_resource_file_paths(apk.read("resources.arsc"))
        verify_adaptive_layer_references(apk, resource_table)

        stale_paths = (
            "res/drawable-anydpi-v24/ic_launcher_foreground.xml",
            "res/drawable-anydpi-v24/$ic_launcher_foreground__0.xml",
            "res/drawable/ic_launcher_background.xml",
            "res/mipmap-anydpi-v26/ic_launcher.xml",
            "res/mipmap-anydpi-v26/ic_launcher_round.xml",
        )
        leftovers = [path for path in stale_paths if path in names]
        if leftovers:
            raise AssertionError(f"Unused Capacitor launcher template resources remain in APK: {leftovers}")

        actual_legacy = Image.open(io.BytesIO(apk.read(resource_paths["legacy"])))
        actual_round = Image.open(io.BytesIO(apk.read(resource_paths["round"])))
        actual_foreground = Image.open(io.BytesIO(apk.read(resource_paths["foreground"])))
        actual_background = Image.open(io.BytesIO(apk.read(resource_paths["background"])))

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

        # The package installer and launcher must be fed from the same artwork.
        # The adaptive layer PNGs are exact source-derived files, not template art.
        legacy_diff = image_mean_difference(actual_legacy, expected_legacy)
        round_diff = image_mean_difference(actual_round, expected_round)
        foreground_diff = image_mean_difference(actual_foreground, expected_foreground)
        background_alpha = actual_background.convert("RGBA").getchannel("A")
        if background_alpha.getextrema() != (255, 255):
            raise AssertionError("Adaptive background is not fully opaque")

        tolerance = 2.0
        for label, difference in (
            ("legacy", legacy_diff),
            ("round", round_diff),
            ("adaptive foreground", foreground_diff),
        ):
            if difference > tolerance:
                raise AssertionError(
                    f"APK {label} does not match the generated artwork "
                    f"(mean pixel difference {difference:.2f}; limit {tolerance})"
                )

        print(
            "Verified manifest-selected launcher resources and adaptive layers: "
            f"manifest={manifest_icons}, legacy={legacy_diff:.2f}, round={round_diff:.2f}, "
            f"foreground={foreground_diff:.2f}, occupancy={foreground_occupancy:.1%}; stale vectors absent"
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
