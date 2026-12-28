from pathlib import Path
import base64
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
src = Image.open(root / "src/assets/assetcues-logo.png").convert("RGBA")
icon = src.crop((117, 117, 480, 356))

public = root / "public"
public.mkdir(exist_ok=True)

NAVY = (11, 22, 48, 255)

# Approximate the two overlapping diamond clusters with larger dots
# so the mark stays readable at 16px tab size.
DOTS = [
    (0.28, 0.68, 0.16, (249, 115, 22)),
    (0.38, 0.58, 0.15, (236, 72, 153)),
    (0.48, 0.48, 0.16, (168, 85, 247)),
    (0.58, 0.38, 0.15, (56, 189, 248)),
    (0.68, 0.30, 0.14, (34, 211, 238)),
    (0.40, 0.72, 0.11, (251, 146, 60)),
    (0.62, 0.52, 0.11, (99, 102, 241)),
    (0.72, 0.42, 0.11, (45, 212, 191)),
]


def rounded_navy(size, radius_ratio=0.22):
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(tile)
    radius = max(3, int(size * radius_ratio))
    draw.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=NAVY)
    inset = max(1, size // 28)
    draw.rounded_rectangle(
        (inset, inset, size - 1 - inset, size - 1 - inset),
        radius=max(2, radius - inset),
        outline=(120, 165, 235, 140),
        width=max(1, size // 28),
    )
    return tile, draw


def make_simple_tile(size):
    tile, draw = rounded_navy(size, 0.24)
    for x, y, r, color in DOTS:
        cx = x * size
        cy = y * size
        rad = r * size
        bbox = (cx - rad, cy - rad, cx + rad, cy + rad)
        draw.ellipse(bbox, fill=color + (255,))
    return tile


def make_detailed_tile(size):
    tile, _ = rounded_navy(size, 0.2)
    target = int(size * 0.78)
    scaled = icon.copy()
    scaled.thumbnail((target, target), Image.Resampling.LANCZOS)
    x = (size - scaled.width) // 2
    y = (size - scaled.height) // 2
    tile.paste(scaled, (x, y), scaled)
    return tile


tile_16 = make_simple_tile(16)
tile_32 = make_simple_tile(32)
tile_48 = make_simple_tile(48)
tile_64 = make_detailed_tile(64)
tile_180 = make_detailed_tile(180)

tile_16.save(public / "favicon-16x16.png", "PNG")
tile_32.save(public / "favicon-32x32.png", "PNG")
tile_64.save(public / "favicon.png", "PNG")
tile_180.save(public / "apple-touch-icon.png", "PNG")

tile_48.save(
    public / "favicon.ico",
    format="ICO",
    sizes=[(16, 16), (32, 32), (48, 48)],
)

png32 = (public / "favicon-32x32.png").read_bytes()
b64 = base64.b64encode(png32).decode("ascii")
(public / "favicon.svg").write_text(
    (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">'
        f'<image href="data:image/png;base64,{b64}" width="32" height="32"/>'
        "</svg>\n"
    ),
    encoding="utf-8",
)

print("wrote", sorted(p.name for p in public.iterdir()))
