"""Typeset exact chart share titles with the existing TREE brand mark (Pillow)."""
import io
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = Path('/usr/share/fonts/truetype/dejavu')
FONT_BOLD = FONT_DIR / 'DejaVuSans-Bold.ttf'
FONT_REGULAR = FONT_DIR / 'DejaVuSans.ttf'
BRAND = 'HEAD:production/live-static/assets/thick-dwqrmagk-dwqrmagk.png'
logo_bytes = subprocess.check_output(['git', 'show', BRAND], cwd=ROOT)
logo = Image.open(io.BytesIO(logo_bytes)).convert('RGBA')
logo = logo.crop(logo.getbbox())
logo.thumbnail((90, 90), Image.Resampling.LANCZOS)

def font(size, bold=True):
    return ImageFont.truetype(str(FONT_BOLD if bold else FONT_REGULAR), size)

def render(chart):
    width, height = 1200, 630
    accent = ImageColor.getrgb(chart['accent'])
    img = Image.new('RGB', (width, height))
    pixels = img.load()
    for y in range(height):
        for x in range(width):
            glow = max(0, 1 - ((x - 965) ** 2 + (y - 182) ** 2) ** .5 / 780)
            pixels[x, y] = (int(5 + glow * (accent[0]/20 + 2)),
                            int(17 + glow * (accent[1]/15 + 11)),
                            int(22 + glow * (accent[2]/18 + 10)))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((24, 24, 1175, 605), radius=28, outline='#386458', width=2)
    for j in range(4):
        radius = 57 + j * 37
        draw.ellipse((977-radius, 335-radius, 977+radius, 335+radius), outline='#284a46', width=2)
    draw.ellipse((877,235,1077,435), fill='#0a2127', outline=accent, width=3)
    token = chart['ticker'] or 'ALL'
    draw.text((977,334), token, font=font(45 if len(token) < 4 else 40), fill=accent, anchor='mm')
    draw.rounded_rectangle((65, 551, 1133, 553), radius=1, fill='#386458')
    img.paste(logo, (65+(90-logo.width)//2, 51+(90-logo.height)//2), logo)
    draw.text((172, 66), 'TREE MARKET INSIGHTS', font=font(28), fill='#effcf7')
    draw.text((173, 105), 'THICKQUIDITY', font=font(16), fill='#a8c9bd')
    draw.rounded_rectangle((65,205,412,254), radius=24, fill='#123331', outline='#47716a', width=1)
    draw.text((88,218), chart['category'].upper(), font=font(21), fill=accent)
    name = chart['name']
    size = 86
    while draw.textlength(name, font=font(size)) > 755:
        size -= 2
    draw.text((62, 275), name, font=font(size), fill='#effcf7')
    subtitle = 'Price history & trading volume' if chart['category'] == 'Price Chart' else 'Daily sentiment & historical readings'
    draw.text((67, 418), subtitle, font=font(29, False), fill='#b6d0c7')
    draw.text((67, 570), 'TREE-TOKEN.XYZ  /  MARKET INSIGHTS', font=font(16), fill='#a8c9bd')
    target = ROOT / chart['image'].lstrip('/')
    assert target.parent == ROOT / 'market-insights' / 'share'
    img.save(target, quality=87, optimize=True, format='JPEG')

for entry in json.load(sys.stdin):
    render(entry)
