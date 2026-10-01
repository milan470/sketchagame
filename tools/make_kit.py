#!/usr/bin/env python3
"""Build creation-kit.pdf — the sheets a child draws a game on.

Run from the repo root:  python3 tools/make_kit.py   (or: npm run kit)
Needs reportlab (pip install reportlab).

Printed on a home printer, on plain A4, by a parent who is already slightly
annoyed about ink. So: white paper, heavy black line, brand colour used as
accent only, and every drawing area is an empty box big enough for a felt-tip.
The wordmark and the characters are drawn as pixels rather than set in a font,
so the kit looks like the site without shipping a webfont.
"""
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
import os

W, H = A4
INK = HexColor('#14101f')
RED = HexColor('#e5484d')
GOLD = HexColor('#e0a800')      # darker than the screen gold, so it prints legibly
GREEN = HexColor('#4e9e33')
BLUE = HexColor('#2f7fa8')
GREY = HexColor('#8a84a4')
FAINT = HexColor('#d9d5e6')

M = 16 * mm                      # page margin

# A 5x7 pixel alphabet, enough for the headings the kit uses.
GLYPHS = {
    'A': ["01110","10001","10001","11111","10001","10001","10001"],
    'B': ["11110","10001","11110","10001","10001","10001","11110"],
    'C': ["01111","10000","10000","10000","10000","10000","01111"],
    'D': ["11110","10001","10001","10001","10001","10001","11110"],
    'E': ["11111","10000","11110","10000","10000","10000","11111"],
    'F': ["11111","10000","11110","10000","10000","10000","10000"],
    'G': ["01111","10000","10000","10111","10001","10001","01111"],
    'H': ["10001","10001","11111","10001","10001","10001","10001"],
    'I': ["111","010","010","010","010","010","111"],
    'J': ["00111","00010","00010","00010","00010","10010","01100"],
    'K': ["10001","10010","11100","10010","10001","10001","10001"],
    'L': ["10000","10000","10000","10000","10000","10000","11111"],
    'M': ["10001","11011","10101","10001","10001","10001","10001"],
    'N': ["10001","11001","10101","10011","10001","10001","10001"],
    'O': ["01110","10001","10001","10001","10001","10001","01110"],
    'P': ["11110","10001","10001","11110","10000","10000","10000"],
    'Q': ["01110","10001","10001","10001","10101","10010","01101"],
    'R': ["11110","10001","10001","11110","10100","10010","10001"],
    'S': ["01111","10000","01110","00001","00001","10001","01110"],
    'T': ["11111","00100","00100","00100","00100","00100","00100"],
    'U': ["10001","10001","10001","10001","10001","10001","01110"],
    'V': ["10001","10001","10001","10001","10001","01010","00100"],
    'W': ["10001","10001","10001","10101","10101","11011","01010"],
    'X': ["10001","10001","01010","00100","01010","10001","10001"],
    'Y': ["10001","10001","01010","00100","00100","00100","00100"],
    'Z': ["11111","00001","00010","00100","01000","10000","11111"],
    '0': ["01110","10001","10011","10101","11001","10001","01110"],
    '1': ["010","110","010","010","010","010","111"],
    '2': ["01110","10001","00001","00110","01000","10000","11111"],
    '3': ["11110","00001","01110","00001","00001","10001","01110"],
    '4': ["00010","00110","01010","10010","11111","00010","00010"],
    '5': ["11111","10000","11110","00001","00001","10001","01110"],
    '6': ["01110","10000","11110","10001","10001","10001","01110"],
    '7': ["11111","00001","00010","00100","01000","01000","01000"],
    '8': ["01110","10001","01110","10001","10001","10001","01110"],
    '9': ["01110","10001","10001","01111","00001","00001","01110"],
    '&': ["01100","10010","10010","01100","10101","10010","01101"],
    '·': ["0","0","0","1","0","0","0"],
    '.': ["0","0","0","0","0","0","1"],
    ',': ["00","00","00","00","00","01","10"],
    "'": ["1","1","0","0","0","0","0"],
    '-': ["000","000","000","111","000","000","000"],
    '?': ["01110","10001","00001","00110","00100","00000","00100"],
    '!': ["1","1","1","1","1","0","1"],
    ' ': ["00","00","00","00","00","00","00"],
}


def pixel_text(c, text, x, y, size, colour=INK, spacing=1):
    """Draw text as square pixels. Returns the width used."""
    c.setFillColor(colour)
    cx = x
    for ch in text.upper():
        g = GLYPHS.get(ch)
        if g is None:
            cx += 4 * size
            continue
        for row, bits in enumerate(g):
            for col, bit in enumerate(bits):
                if bit == '1':
                    c.rect(cx + col * size, y + (6 - row) * size, size, size, stroke=0, fill=1)
        cx += (len(g[0]) + spacing) * size
    return cx - x


def pixel_width(text, size, spacing=1):
    w = 0
    for ch in text.upper():
        g = GLYPHS.get(ch)
        w += (4 * size) if g is None else (len(g[0]) + spacing) * size
    return w


# --- the citizens, same 12x14 DNA as the website sprites ---
def sprite(c, x, y, s, o):
    def px(px_, py_, w, h, col):
        c.setFillColor(HexColor(col))
        c.rect(x + px_ * s, y + (14 - py_ - h) * s, w * s, h * s, stroke=0, fill=1)
    hair, skin, shirt, pants = o['hair'], o['skin'], o['shirt'], o['pants']
    shoe = o.get('shoe', '#3a2417')
    px(2, 0, 8, 1, hair); px(1, 1, 10, 2, hair); px(2, 3, 8, 4, skin)
    px(1, 3, 1, 2, hair); px(10, 3, 1, 2, hair)
    if o.get('headband'): px(2, 3, 8, 1, o['headband'])
    px(4, 4, 1, 1, '#111111'); px(8, 4, 1, 1, '#111111')
    if o.get('glasses'):
        px(3, 3, 3, 1, '#111111'); px(7, 3, 3, 1, '#111111'); px(6, 4, 1, 1, '#111111')
    px(2, 7, 8, 4, shirt); px(1, 7, 1, 3, shirt); px(10, 7, 1, 3, shirt)
    if o.get('belly'): px(4, 8, 4, 3, o['belly'])
    px(2, 11, 8, 2, pants); px(1, 13, 4, 1, shoe); px(7, 13, 4, 1, shoe)
    if o.get('bow'): px(0, 0, 2, 2, o['bow'])
    if o.get('horns'): px(1, 0, 1, 2, '#555555'); px(10, 0, 1, 2, '#555555')


CITIZENS = [
    dict(skin='#8d5524', hair='#181410', shirt='#e07b28', pants='#4a3220', glasses=True),
    dict(skin='#5ba829', hair='#e0521c', shirt='#5ba829', pants='#3d7a1a', belly='#f5deb0', horns=True),
    dict(skin='#f2c29b', hair='#6b4a2b', shirt='#3fa7d6', pants='#35526b'),
    dict(skin='#f6d0b8', hair='#f7d038', shirt='#f25ca2', pants='#c23a80', bow='#ff8ac2'),
    dict(skin='#f2c29b', hair='#181410', shirt='#f4f4f0', pants='#f4f4f0', headband='#e02222', shoe='#f4f4f0'),
]


# --- page furniture ---
def sheet_header(c, number, title, blurb):
    c.setFillColor(RED)
    c.roundRect(M, H - M - 15 * mm, 26 * mm, 15 * mm, 3 * mm, stroke=0, fill=1)
    label = 'SHEET ' + number
    pixel_text(c, label, M + (26 * mm - pixel_width(label, 1.15)) / 2, H - M - 10.5 * mm, 1.15, HexColor('#ffffff'))

    pixel_text(c, title, M + 32 * mm, H - M - 11 * mm, 2.1, INK)
    c.setFillColor(GREY)
    c.setFont('Helvetica-Bold', 10.5)
    c.drawString(M + 32 * mm, H - M - 15.5 * mm, blurb)

    c.setStrokeColor(FAINT); c.setLineWidth(1.2)
    c.line(M, H - M - 20 * mm, W - M, H - M - 20 * mm)


def footer(c, page):
    c.setStrokeColor(FAINT); c.setLineWidth(1)
    c.line(M, M + 9 * mm, W - M, M + 9 * mm)
    c.setFillColor(GREY); c.setFont('Helvetica-Bold', 8)
    c.drawString(M, M + 4.5 * mm, 'SKETCH·A·GAME · THE CREATION KIT · sketchagame.com')
    c.drawRightString(W - M, M + 4.5 * mm, 'PAGE %s OF 7' % page)


def draw_box(c, x, y, w, h, label=None, dashed=True, colour=None):
    c.setStrokeColor(colour or INK)
    c.setLineWidth(1.6)
    c.setDash(4, 3) if dashed else c.setDash()
    c.roundRect(x, y, w, h, 3 * mm, stroke=1, fill=0)
    c.setDash()
    if label:
        c.setFillColor(HexColor('#ffffff'))
        tw = c.stringWidth(label, 'Helvetica-Bold', 9) + 6
        c.rect(x + 6 * mm, y + h - 2, tw, 11, stroke=0, fill=1)
        c.setFillColor(colour or INK)
        c.setFont('Helvetica-Bold', 9)
        c.drawString(x + 6 * mm + 3, y + h + 1, label)


def write_lines(c, x, y, n, w, gap=9 * mm):
    c.setStrokeColor(FAINT); c.setLineWidth(1); c.setDash(1, 3)
    for i in range(n):
        c.line(x, y - i * gap, x + w, y - i * gap)
    c.setDash()


def wrap(c, text, font, size, width):
    """Greedy wrap to a pixel width. Nothing in this kit sets its own line breaks."""
    words, lines, line = text.split(), [], ''
    for w in words:
        trial = (line + ' ' + w).strip()
        if c.stringWidth(trial, font, size) <= width:
            line = trial
        else:
            if line: lines.append(line)
            line = w
    if line: lines.append(line)
    return lines


def para(c, x, y, text, width, font='Helvetica', size=10, leading=None, colour=GREY):
    c.setFillColor(colour); c.setFont(font, size)
    lead = leading or size * 1.35
    for i, line in enumerate(wrap(c, text, font, size, width)):
        c.drawString(x, y - i * lead, line)
    return y - len(wrap(c, text, font, size, width)) * lead


def prompt(c, x, y, text, colour=GREY, size=10):
    c.setFillColor(colour); c.setFont('Helvetica-Bold', size)
    c.drawString(x, y, text)


# ---------------- pages ----------------

def cover(c):
    c.setFillColor(INK)
    c.rect(0, H - 66 * mm, W, 66 * mm, stroke=0, fill=1)

    title = 'SKETCH·A·GAME'
    ts = 2.6
    pixel_text(c, title, (W - pixel_width(title, ts)) / 2, H - 30 * mm, ts, HexColor('#ffd428'))
    sub = 'THE CREATION KIT'
    pixel_text(c, sub, (W - pixel_width(sub, 1.35)) / 2, H - 42 * mm, 1.35, HexColor('#ffffff'))

    c.setFillColor(HexColor('#9a94b8')); c.setFont('Helvetica-Bold', 11)
    c.drawCentredString(W / 2, H - 51 * mm, 'Five sheets. One afternoon. A real game at the end of it.')

    # the citizens stand on the edge of the dark band
    cs = 1.9
    gap = 16 * mm
    total = len(CITIZENS) * 12 * cs + (len(CITIZENS) - 1) * gap
    x = (W - total) / 2
    for o in CITIZENS:
        sprite(c, x, H - 66 * mm, cs, o)
        x += 12 * cs + gap

    y = H - 84 * mm
    c.setFillColor(INK); c.setFont('Helvetica-Bold', 16)
    c.drawString(M, y, 'Draw a game. We build it for real.')
    y = para(c, M, y - 8 * mm,
             'Nobody types anything into a computer. It starts with a pencil, and it can be any game at '
             'all: mazes, castles, football, space, lava kittens. If you can draw it, we can build it.',
             W - 2 * M, size=11.5, colour=GREY)

    steps = [
        ('1', 'DRAW', 'Fill in the sheets. Felt-tips, crayons, terrible spelling. All welcome.', RED),
        ('2', 'SEND', 'A grown-up photographs the pages and emails them in.', GOLD),
        ('3', 'PLAY', 'A real, playable game comes back, with your name in it.', GREEN),
    ]
    bw = (W - 2 * M - 2 * 6 * mm) / 3
    y0 = y - 46 * mm
    for i, (n, head, body, col) in enumerate(steps):
        x = M + i * (bw + 6 * mm)
        c.setStrokeColor(FAINT); c.setLineWidth(1.5); c.setDash()
        c.roundRect(x, y0, bw, 38 * mm, 3 * mm, stroke=1, fill=0)
        pixel_text(c, n, x + 6 * mm, y0 + 28 * mm, 1.5, col)
        pixel_text(c, head, x + 13 * mm, y0 + 28 * mm, 1.5, INK)
        para(c, x + 6 * mm, y0 + 21 * mm, body, bw - 12 * mm, size=9.5, colour=GREY)

    y0 -= 40 * mm
    c.setFillColor(HexColor('#fbf6e0'))
    c.roundRect(M, y0, W - 2 * M, 34 * mm, 3 * mm, stroke=0, fill=1)
    c.setStrokeColor(GOLD); c.setLineWidth(1.5)
    c.roundRect(M, y0, W - 2 * M, 34 * mm, 3 * mm, stroke=1, fill=0)
    pixel_text(c, 'FOR THE GROWN-UP', M + 7 * mm, y0 + 25 * mm, 1.15, HexColor('#8a6a00'))
    para(c, M + 7 * mm, y0 + 18 * mm,
         'Print all seven pages on plain A4. Your job is about two minutes long: photograph the finished '
         'pages, flat on a table in good light, and email them. Photograph the pages, not the child. '
         'The first world is free and stays playable for good.',
         W - 2 * M - 14 * mm, size=9.8, colour=HexColor('#6d5a1e'))

    # what the afternoon actually needs, and a worked example of a level
    y0 -= 54 * mm
    half = (W - 2 * M - 6 * mm) / 2
    c.setStrokeColor(FAINT); c.setLineWidth(1.5)
    c.roundRect(M, y0, half, 48 * mm, 3 * mm, stroke=1, fill=0)
    pixel_text(c, 'WHAT YOU NEED', M + 6 * mm, y0 + 39 * mm, 1.15, INK)
    for i, ln in enumerate(['These seven pages, printed.', 'Felt-tips, pencils or crayons.',
                            'An hour, give or take.', 'A grown-up with a phone camera.']):
        yy = y0 + 31 * mm - i * 6.5 * mm
        c.setStrokeColor(GREY); c.setLineWidth(1.2)
        c.rect(M + 7 * mm, yy - 0.8 * mm, 3.4 * mm, 3.4 * mm, stroke=1, fill=0)
        c.setFillColor(GREY); c.setFont('Helvetica', 9.8)
        c.drawString(M + 14 * mm, yy, ln)

    ex = M + half + 6 * mm
    c.setStrokeColor(FAINT); c.setLineWidth(1.5)
    c.roundRect(ex, y0, half, 48 * mm, 3 * mm, stroke=1, fill=0)
    pixel_text(c, 'A LEVEL LOOKS LIKE THIS', ex + 6 * mm, y0 + 39 * mm, 1.15, INK)
    # a tiny worked example: ground, a block, a coin, spikes, the flag
    bx, by, bwd = ex + 6 * mm, y0 + 12 * mm, half - 12 * mm
    c.setFillColor(GREEN); c.rect(bx, by, bwd, 3 * mm, stroke=0, fill=1)
    c.setFillColor(INK); c.rect(bx + 16 * mm, by + 9 * mm, 7 * mm, 3.5 * mm, stroke=0, fill=1)
    c.setFillColor(GOLD); c.circle(bx + 19.5 * mm, by + 17 * mm, 2 * mm, stroke=0, fill=1)
    c.setFillColor(RED)
    for k in range(3):
        c.rect(bx + 33 * mm + k * 3.4 * mm, by + 3 * mm, 2.6 * mm, 3.4 * mm, stroke=0, fill=1)
    c.setFillColor(BLUE); c.rect(bx + bwd - 8 * mm, by + 3 * mm, 1.2 * mm, 14 * mm, stroke=0, fill=1)
    c.rect(bx + bwd - 8 * mm, by + 12 * mm, 6 * mm, 5 * mm, stroke=0, fill=1)
    sprite(c, bx + 2 * mm, by + 3 * mm, 0.95, CITIZENS[0])
    c.setFillColor(GREY); c.setFont('Helvetica', 8.6)
    c.drawString(bx, y0 + 6 * mm, 'Start on the left, finish at the flag. Sheet 4 has the grid.')

    footer(c, '1')


def big_idea(c):
    sheet_header(c, '1', 'THE BIG IDEA', 'What is your game about? Draw it, and say it in a sentence.')
    top = H - M - 26 * mm

    draw_box(c, M, top - 92 * mm, W - 2 * M, 92 * mm, 'DRAW YOUR GAME HERE')
    prompt(c, M + 8 * mm, top - 88 * mm, 'The one big picture. What does it look like when you are playing?')

    y = top - 104 * mm
    prompt(c, M, y, 'MY GAME IS CALLED', INK, 11)
    write_lines(c, M, y - 8 * mm, 1, W - 2 * M)

    y -= 20 * mm
    prompt(c, M, y, 'IN ONE SENTENCE, IT IS ABOUT', INK, 11)
    write_lines(c, M, y - 8 * mm, 2, W - 2 * M)

    y -= 32 * mm
    prompt(c, M, y, 'WHAT DO YOU HAVE TO DO TO WIN?', INK, 11)
    write_lines(c, M, y - 8 * mm, 2, W - 2 * M)
    footer(c, '2')


def heroes(c):
    sheet_header(c, '2', 'HEROES & POWERS', 'Who do you play as? Up to three of them. Give each one a power.')
    top = H - M - 26 * mm
    bh = 68 * mm
    for i in range(3):
        y = top - (i + 1) * bh - i * 5 * mm
        draw_box(c, M, y, 78 * mm, bh, 'HERO %d' % (i + 1), colour=[RED, BLUE, GREEN][i])
        prompt(c, M + 6 * mm, y + 5 * mm, 'draw them here')
        x = M + 84 * mm
        w = W - M - x
        prompt(c, x, y + bh - 10 * mm, 'NAME', INK, 10)
        write_lines(c, x, y + bh - 16 * mm, 1, w)
        prompt(c, x, y + bh - 26 * mm, 'THEIR POWER', INK, 10)
        write_lines(c, x, y + bh - 32 * mm, 2, w)
        prompt(c, x, y + bh - 52 * mm, 'WHAT MAKES THEM SPECIAL', INK, 10)
        write_lines(c, x, y + bh - 58 * mm, 1, w)
    footer(c, '3')


def monsters(c):
    sheet_header(c, '3', 'MONSTERS & TRAPS', 'Who is trying to stop you? And what nasty things are in the way?')
    top = H - M - 26 * mm

    bw = (W - 2 * M - 6 * mm) / 2
    for i in range(2):
        x = M + i * (bw + 6 * mm)
        draw_box(c, x, top - 66 * mm, bw, 66 * mm, 'MONSTER %d' % (i + 1), colour=RED)
        prompt(c, x + 6 * mm, top - 62 * mm, 'draw it here')
    y = top - 76 * mm
    for i in range(2):
        x = M + i * (bw + 6 * mm)
        prompt(c, x, y, 'NAME', INK, 10)
        write_lines(c, x, y - 6 * mm, 1, bw)
        prompt(c, x, y - 16 * mm, 'WHAT IT DOES TO YOU', INK, 10)
        write_lines(c, x, y - 22 * mm, 2, bw)

    y -= 42 * mm
    draw_box(c, M, y - 46 * mm, W - 2 * M, 46 * mm, 'TRAPS, SPIKES, PITS, ANYTHING NASTY', colour=GOLD)
    prompt(c, M + 6 * mm, y - 42 * mm, 'Draw as many as you like. Label them if the drawing needs it.')

    y -= 56 * mm
    prompt(c, M, y, 'IS THERE A BOSS AT THE END? WHO IS IT?', INK, 11)
    write_lines(c, M, y - 8 * mm, 2, W - 2 * M)
    footer(c, '4')


def world(c):
    sheet_header(c, '4', 'YOUR WORLD', 'Now the level itself. Pick whichever side suits your game.')
    top = H - M - 26 * mm

    c.setFillColor(INK); c.setFont('Helvetica-Bold', 10.5)
    c.drawString(M, top - 3 * mm, 'A RUNNING OR JUMPING GAME? Use the grid. Anything else? Use the open page on Sheet 5.')

    gx, gy = M, top - 150 * mm
    gw, gh = W - 2 * M, 142 * mm
    cols, rows = 24, 15
    cw, ch = gw / cols, gh / rows
    c.setStrokeColor(FAINT); c.setLineWidth(0.6)
    for i in range(cols + 1):
        c.line(gx + i * cw, gy, gx + i * cw, gy + gh)
    for j in range(rows + 1):
        c.line(gx, gy + j * ch, gx + gw, gy + j * ch)
    c.setStrokeColor(INK); c.setLineWidth(1.6)
    c.rect(gx, gy, gw, gh, stroke=1, fill=0)
    c.setFillColor(GREEN)
    c.rect(gx, gy, gw, ch * 0.9, stroke=0, fill=1)
    c.setFillColor(HexColor('#ffffff')); c.setFont('Helvetica-Bold', 8)
    c.drawString(gx + 2 * mm, gy + 1.6 * mm, 'THE GROUND')
    sprite(c, gx + 4 * mm, gy + ch * 0.9, 1.5, CITIZENS[0])
    c.setFillColor(GREY); c.setFont('Helvetica-Bold', 8)
    c.drawString(gx + 4 * mm, gy + ch * 0.9 + 14 * 1.5 + 3, 'START HERE')
    c.drawRightString(gx + gw - 2 * mm, gy + gh - 5 * mm, 'FINISH FLAG THIS END →')

    y = gy - 12 * mm
    key = [('BLOCKS TO STAND ON', INK), ('COINS', GOLD), ('SPIKES', RED), ('ENEMIES', GREEN), ('THE FLAG', BLUE)]
    c.setFont('Helvetica-Bold', 9)
    x = M
    for label, col in key:
        c.setFillColor(col); c.rect(x, y, 4 * mm, 4 * mm, stroke=0, fill=1)
        c.setFillColor(GREY); c.drawString(x + 6 * mm, y + 1 * mm, label)
        x += c.stringWidth(label, 'Helvetica-Bold', 9) + 16 * mm

    y -= 16 * mm
    c.setFillColor(HexColor('#fdeef5'))
    c.roundRect(M, y - 26 * mm, W - 2 * M, 26 * mm, 3 * mm, stroke=0, fill=1)
    c.setStrokeColor(HexColor('#f25ca2')); c.setLineWidth(1.5)
    c.roundRect(M, y - 26 * mm, W - 2 * M, 26 * mm, 3 * mm, stroke=1, fill=0)
    c.setStrokeColor(INK); c.setLineWidth(1.8)
    c.rect(M + 7 * mm, y - 13 * mm, 6 * mm, 6 * mm, stroke=1, fill=0)
    pixel_text(c, 'I WANT A WHOLE QUEST', M + 17 * mm, y - 12 * mm, 1.15, HexColor('#a8226a'))
    c.setFillColor(HexColor('#8c3a68')); c.setFont('Helvetica', 9.5)
    c.drawString(M + 17 * mm, y - 19 * mm, 'Tick this and draw more levels on extra paper. Lots of levels, a world map and a boss at the end.')
    c.drawString(M + 17 * mm, y - 23.5 * mm, 'That is the Epic World plan. A grown-up can read about it at sketchagame.com.')
    footer(c, '5')


def open_world(c):
    sheet_header(c, '5', 'OPEN WORLD', 'Not a running game? Draw it however it lives in your head.')
    top = H - M - 26 * mm
    draw_box(c, M, top - 150 * mm, W - 2 * M, 150 * mm, 'DRAW YOUR WHOLE WORLD HERE')
    prompt(c, M + 8 * mm, top - 146 * mm,
           'A football pitch, a racetrack, a dungeon, a city, a fish tank. Label the important bits.')
    y = top - 162 * mm
    prompt(c, M, y, 'HOW DO YOU CONTROL IT? (tapping, arrows, steering, something else)', INK, 10.5)
    write_lines(c, M, y - 8 * mm, 2, W - 2 * M)
    y -= 30 * mm
    prompt(c, M, y, 'ANYTHING ELSE WE MUST KNOW', INK, 10.5)
    write_lines(c, M, y - 8 * mm, 3, W - 2 * M)
    footer(c, '6')


def send_it(c):
    c.setFillColor(INK)
    c.rect(0, H - 34 * mm, W, 34 * mm, stroke=0, fill=1)
    t = 'SEND IT IN'
    pixel_text(c, t, (W - pixel_width(t, 2.2)) / 2, H - 24 * mm, 2.2, HexColor('#ffd428'))

    y = H - 50 * mm
    c.setFillColor(INK); c.setFont('Helvetica-Bold', 14)
    c.drawString(M, y, 'The grown-up bit. About two minutes.')

    steps = [
        'Lay each finished sheet flat on a table, in good daylight.',
        'Photograph the pages. The pages, please, not the child.',
        'Email the photos to hello@sketchagame.com, or use the form at sketchagame.com/start',
        'Tell us the maker\'s first name and age. First name only. We never want a surname.',
        'We write back when the build starts, and the game arrives after that.',
    ]
    for i, s in enumerate(steps):
        yy = y - 14 * mm - i * 11 * mm
        c.setFillColor(RED); c.circle(M + 3 * mm, yy + 1.4 * mm, 3.4 * mm, stroke=0, fill=1)
        c.setFillColor(HexColor('#ffffff')); c.setFont('Helvetica-Bold', 9)
        c.drawCentredString(M + 3 * mm, yy - 0.6 * mm, str(i + 1))
        c.setFillColor(INK); c.setFont('Helvetica', 11)
        c.drawString(M + 11 * mm, yy, s)

    y = H - 128 * mm
    c.setFillColor(HexColor('#f2f7ef'))
    c.roundRect(M, y - 40 * mm, W - 2 * M, 40 * mm, 3 * mm, stroke=0, fill=1)
    c.setStrokeColor(GREEN); c.setLineWidth(1.5)
    c.roundRect(M, y - 40 * mm, W - 2 * M, 40 * mm, 3 * mm, stroke=1, fill=0)
    pixel_text(c, 'BEFORE YOU SEND', M + 7 * mm, y - 12 * mm, 1.2, HexColor('#2f6b1c'))
    c.setFillColor(HexColor('#3d6b2c')); c.setFont('Helvetica', 10)
    for i, ln in enumerate([
        'Sheet 1 has a name and a sentence on it.',
        'Every hero and monster has a name written next to the drawing.',
        'The level is drawn on either Sheet 4 or Sheet 5, with a start and a finish.',
    ]):
        yy = y - 20 * mm - i * 6 * mm
        c.setStrokeColor(HexColor('#3d6b2c')); c.setLineWidth(1.2)
        c.rect(M + 8 * mm, yy - 0.8 * mm, 3.4 * mm, 3.4 * mm, stroke=1, fill=0)
        c.drawString(M + 15 * mm, yy, ln)

    y = H - 178 * mm
    c.setFillColor(INK); c.setFont('Helvetica-Bold', 12)
    c.drawString(M, y, 'What happens next')
    c.setFillColor(GREY); c.setFont('Helvetica', 10.5)
    for i, ln in enumerate([
        'A person reads every page and builds the game by hand. The drawings become the sprites, the',
        'scribbled level becomes a real course, and the monsters do what you said they would do.',
        'The first world is free and stays playable for good. If you want it to keep growing after that,',
        'a grown-up can read about the plans at sketchagame.com. Nothing on this sheet costs anything.',
    ]):
        c.drawString(M, y - 8 * mm - i * 5.4 * mm, ln)

    s = 2.2
    gap = 14 * mm
    total = len(CITIZENS) * 12 * s + (len(CITIZENS) - 1) * gap
    x = (W - total) / 2
    for o in CITIZENS:
        sprite(c, x, M + 20 * mm, s, o)
        x += 12 * s + gap
    c.setFillColor(GREEN); c.rect(M, M + 18 * mm, W - 2 * M, 1.8 * mm, stroke=0, fill=1)
    c.setFillColor(GREY); c.setFont('Helvetica-Bold', 9)
    c.drawCentredString(W / 2, M + 12 * mm, 'Every one of these was a felt-tip drawing first.')
    footer(c, '7')


def build(path='creation-kit.pdf'):
    c = canvas.Canvas(path, pagesize=A4)
    c.setTitle('SKETCH·A·GAME · The Creation Kit')
    c.setAuthor('Sketch·A·Game')
    c.setSubject('Six sheets for drawing a video game on paper')
    for page in (cover, big_idea, heroes, monsters, world, open_world, send_it):
        page(c)
        c.showPage()
    c.save()
    return path


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    print(build(), os.path.getsize('creation-kit.pdf'), 'bytes')
