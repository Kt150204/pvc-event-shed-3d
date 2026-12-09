"""Builds screenshots/00-contact-sheet.jpg from the renders in ./screenshots (needs Pillow).
Usage:  python scripts/contact-sheet.py"""
import glob, os
from PIL import Image, ImageDraw, ImageFont

d = os.path.join(os.path.dirname(__file__), '..', 'screenshots')
files = sorted(f for f in glob.glob(os.path.join(d, '[0-9][0-9]-*.jpg')) if not os.path.basename(f).startswith('00-'))
cols, tw, th, pad, cap = 4, 480, 270, 10, 26
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (tw + pad) + pad, rows * (th + cap + pad) + pad + 50), (22, 10, 12))
dr = ImageDraw.Draw(sheet)
try:
    font, big = ImageFont.truetype('arial.ttf', 15), ImageFont.truetype('arial.ttf', 24)
except OSError:
    font = big = ImageFont.load_default()
dr.text((pad, 12), 'PVC Event Shed: renders (revision 3: 40 ft stage, flown + stacked PA, screens on 4 ft stages, layouts A / B)', fill=(243, 210, 122), font=big)
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB')
    im.thumbnail((tw, th))
    x = pad + (i % cols) * (tw + pad)
    y = 50 + pad + (i // cols) * (th + cap + pad)
    sheet.paste(im, (x, y))
    dr.text((x + 2, y + th + 4), os.path.basename(f)[:-4], fill=(240, 232, 220), font=font)
sheet.save(os.path.join(d, '00-contact-sheet.jpg'), quality=88)
print('contact sheet:', len(files), 'renders')
