#!/usr/bin/env python3
"""Generate the brand assets: favicon, apple touch icon and the social share card.

Run from the repo root:  python3 tools/make_assets.py
Needs pillow (pip install pillow). Everything it writes is committed, so this
only needs running when the artwork changes.

The pixel characters use the same 12x14 DNA as the sprites drawn in index.html,
so the favicon and the site's hero parade are literally the same people.
"""
from PIL import Image, ImageDraw, ImageFont
import math, os

VOID = (14, 14, 26)
GOLD = (255, 212, 40)
RED = (229, 72, 77)
GREEN = (122, 222, 92)
DIM = (154, 148, 184)
WHITE = (255, 255, 255)

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def char(skin, hair, shirt, pants, shoe="#3a2417", cap=False, glasses=False,
         moustache=False, horns=False, bow=None, bib=False, belly=None,
         sleeves=None, headband=None):
    """A 12x14 RGBA sprite, mirroring makeChar() in index.html."""
    im = Image.new("RGBA", (12, 14), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    def px(x, y, w, h, col):
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=col)

    px(2, 0, 8, 1, hair); px(1, 1, 10, 2, hair)
    if cap: px(1, 2, 11, 1, hair)
    px(2, 3, 8, 4, skin)
    if not cap:
        px(1, 3, 1, 2, hair); px(10, 3, 1, 2, hair)
    if headband: px(2, 3, 8, 1, headband)
    px(4, 4, 1, 1, "#111111"); px(8, 4, 1, 1, "#111111")
    if glasses:
        px(3, 3, 3, 1, "#111111"); px(7, 3, 3, 1, "#111111"); px(6, 4, 1, 1, "#111111")
    if moustache: px(3, 6, 6, 1, "#1c1210")
    px(2, 7, 8, 4, shirt)
    if bib: px(4, 7, 4, 3, "#ffffff")
    if belly: px(4, 8, 4, 3, belly)
    px(1, 7, 1, 3, sleeves or shirt); px(10, 7, 1, 3, sleeves or shirt)
    px(2, 11, 8, 2, pants)
    px(1, 13, 4, 1, shoe); px(7, 13, 4, 1, shoe)
    if bow: px(0, 0, 2, 2, bow)
    if horns: px(1, 0, 1, 2, "#ffffff"); px(10, 0, 1, 2, "#ffffff")
    return im


CHARS = [
    char("#8d5524", "#181410", "#e07b28", "#4a3220", glasses=True, moustache=True),
    char("#f2c29b", "#d61e1e", "#2b58d8", "#2b58d8", sleeves="#d61e1e", cap=True, moustache=True),
    char("#5ba829", "#e0521c", "#5ba829", "#3d7a1a", belly="#f5deb0", horns=True),
    char("#8fd14f", "#ffb52e", "#8fd14f", "#5ba829", bib=True, horns=True),
    char("#f2c29b", "#6b4a2b", "#3fa7d6", "#35526b"),
    char("#f6d0b8", "#f7d038", "#f25ca2", "#c23a80", bow="#ff8ac2"),
    char("#f2c29b", "#181410", "#f4f4f0", "#f4f4f0", headband="#e02222", shoe="#f4f4f0"),
]

HERO = CHARS[0]  # Naiyan, Founder Nº1 — the face of the thing


def rounded(size, radius, fill):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle([0, 0, size - 1, size - 1], radius, fill=fill)
    return im


def icon(size):
    """Founder Nº1's head on the red badge, at any size."""
    im = rounded(size, int(size * 0.22), RED + (255,))
    s = max(1, int(size * 0.062))
    sprite = HERO.resize((12 * s, 14 * s), Image.NEAREST)
    im.paste(sprite, ((size - 12 * s) // 2, (size - 14 * s) // 2), sprite)
    return im


def starfield(d, w, h, n=140, seed=7):
    for i in range(n):
        x = (i * 173 + seed * 40) % w
        y = (i * 97 + seed * 13) % int(h * 0.8)
        a = 90 + int(120 * abs(math.sin(i * 1.7)))
        sz = 3 if i % 9 == 0 else 2
        d.rectangle([x, y, x + sz, y + sz], fill=(255, 255, 255, a))


def og_card(path, w=1200, h=630):
    im = Image.new("RGB", (w, h), VOID)
    d = ImageDraw.Draw(im, "RGBA")
    for y in range(h):  # space to dusk, same gradient as the hero canvas
        t = y / h
        if t < 0.55:
            k = t / 0.55
            c = (int(7 + (36 - 7) * k), int(2 + (21 - 2) * k), int(26 + (72 - 26) * k))
        else:
            k = (t - 0.55) / 0.45
            c = (int(36 + (58 - 36) * k), int(21 + (31 - 21) * k), int(72 + (94 - 72) * k))
        d.line([(0, y), (w, y)], fill=c)
    starfield(d, w, h)

    title = ImageFont.truetype(FONT, 78)
    sub = ImageFont.truetype(FONT, 34)
    tiny = ImageFont.truetype(FONT, 25)

    d.text((70, 150), "A WORLD MADE OF", font=sub, fill=DIM)
    d.text((70, 200), "KIDS' DRAWINGS.", font=title, fill=GOLD)
    d.text((70, 300), "Every game in it began as a sketch on paper.", font=sub, fill=WHITE)
    d.text((70, 348), "Most of the map is still unclaimed.", font=sub, fill=WHITE)

    badge = rounded(96, 22, RED + (255,))
    s = 6
    sprite = HERO.resize((12 * s, 14 * s), Image.NEAREST)
    badge.paste(sprite, ((96 - 12 * s) // 2, (96 - 14 * s) // 2), sprite)
    im.paste(badge, (70, 40), badge)
    d.text((186, 62), "SKETCH·A·GAME", font=tiny, fill=WHITE)
    d.text((186, 94), "sketchagame.com", font=tiny, fill=GOLD)

    ground = h - 96
    d.rectangle([0, ground, w, ground + 8], fill=GREEN)
    d.rectangle([0, ground + 8, w, h], fill=(23, 18, 51))
    for i, ch in enumerate(CHARS):
        s = 6
        sp = ch.resize((12 * s, 14 * s), Image.NEAREST)
        x = 70 + i * 160
        bob = int(abs(math.sin(i * 1.3)) * 8)
        im.paste(sp, (x, ground - 14 * s - bob), sp)
    im.save(path, optimize=True)
    return path


def favicon_svg(path):
    """Same sprite as a scalable file, so tabs stay crisp on any display."""
    rects = []
    im = HERO.load()
    for y in range(14):
        for x in range(12):
            r, g, b, a = im[x, y]
            if a:
                rects.append(f'<rect x="{x + 2}" y="{y + 1}" width="1" height="1" fill="#{r:02x}{g:02x}{b:02x}"/>')
    body = "\n    ".join(rects)
    open(path, "w").write(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">\n'
        '    <rect width="16" height="16" rx="3.5" fill="#e5484d"/>\n'
        f'    {body}\n</svg>\n')
    return path


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    os.chdir(root)
    icon(180).save("apple-touch-icon.png", optimize=True)
    icon(512).save("icon-512.png", optimize=True)
    print("apple-touch-icon.png, icon-512.png")
    print(favicon_svg("favicon.svg"))
    print(og_card("og.png"))
