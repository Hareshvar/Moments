"""Draws Moment's app icon set: coral-to-peach gradient with a near-black camera,
matching the camera button in Stitch and the widget. Run: python scripts/make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CORAL, PEACH, INK = (0xFF, 0x6B, 0x6B), (0xFF, 0xB3, 0x8A), (0x11, 0x11, 0x14)
SS = 4  # supersampling for smooth edges


def gradient(size):
    img = Image.new('RGB', (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))  # top-left coral to bottom-right peach
            px[x, y] = tuple(round(a + (b - a) * t) for a, b in zip(CORAL, PEACH))
    return img


def camera(draw, cx, cy, w):
    """Filled camera like the widget's: bump, body, and a lens ring over a dark centre."""
    h = w * 0.74
    left, top = cx - w / 2, cy - h / 2
    draw.rounded_rectangle([cx - w * 0.18, top, cx + w * 0.18, top + h * 0.3], radius=h * 0.08, fill=INK)
    draw.rounded_rectangle([left, top + h * 0.16, left + w, top + h], radius=h * 0.2, fill=INK)
    lens_y = top + h * 0.16 + h * 0.84 / 2
    outer, inner = h * 0.29, h * 0.17
    mid = tuple(round((a + b) / 2) for a, b in zip(CORAL, PEACH))
    draw.ellipse([cx - outer, lens_y - outer, cx + outer, lens_y + outer], fill=mid)
    draw.ellipse([cx - inner, lens_y - inner, cx + inner, lens_y + inner], fill=INK)


def icon(size, glyph=0.5, rounded=False, transparent_bg=False):
    big = size * SS
    base = gradient(big).convert('RGBA')
    camera(ImageDraw.Draw(base), big / 2, big / 2 + big * 0.01, big * glyph)
    if rounded:
        mask = Image.new('L', (big, big), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, big - 1, big - 1], radius=big * 0.225, fill=255)
        out = Image.new('RGBA', (big, big), (0, 0, 0, 0))
        out.paste(base, mask=mask)
        base = out
    return base.resize((size, size), Image.LANCZOS)


def save(img, rel):
    path = ROOT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)
    print('wrote', rel, img.size)


# App and web icons. iOS and Android round the corners themselves, so these are square.
save(icon(1024).convert('RGB'), 'assets/images/icon.png')
save(icon(180).convert('RGB'), 'public/apple-touch-icon.png')
save(icon(192), 'public/icon-192.png')
save(icon(512), 'public/icon-512.png')
# Maskable: the camera stays inside the 80% safe zone when a launcher crops it.
save(icon(512, glyph=0.38), 'public/icon-maskable-512.png')
# Browser tab and splash: rounded tile on a transparent background.
save(icon(48, glyph=0.56, rounded=True), 'assets/images/favicon.png')
save(icon(512, glyph=0.5, rounded=True), 'assets/images/splash-icon.png')
