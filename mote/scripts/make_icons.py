#!/usr/bin/env python3
"""jei-mote 아이콘 생성 (PIL) — 크림 종이 위 폴라로이드 스티커"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math
import os

S = 1024
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'icons')
FONT_BOLD = os.path.join(HERE, 'Gaegu-Bold.ttf')


def vertical_gradient(w, h, stops):
    """stops: [(pos0..1, (r,g,b)), ...] -> Image RGB (w,h)"""
    col = Image.new('RGB', (1, h))
    px = col.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = stops[-1][1]
        for i in range(len(stops) - 1):
            p0, c0 = stops[i]
            p1, c1 = stops[i + 1]
            if p0 <= t <= p1:
                u = (t - p0) / (p1 - p0) if p1 > p0 else 0
                c = tuple(int(c0[k] * (1 - u) + c1[k] * u) for k in range(3))
                break
        px[0, y] = c
    return col.resize((w, h))


def rounded_mask(size, box, radius):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).rounded_rectangle(box, radius=radius, fill=255)
    return m


def build():
    # 1) 종이 배경
    bg = Image.new('RGBA', (S, S), (250, 247, 242, 255))
    d = ImageDraw.Draw(bg)
    for i in range(160):
        x = (i * 397) % S
        y = (i * 733) % S
        d.ellipse([x, y, x + 3, y + 3], fill=(190, 165, 135, 34))

    # 2) 그림자
    sh = Image.new('L', (S, S), 0)
    ImageDraw.Draw(sh).rounded_rectangle([262, 200, 762, 840], radius=66, fill=120)
    sh = sh.filter(ImageFilter.GaussianBlur(22))
    shadow = Image.new('RGBA', (S, S), (96, 68, 40, 0))
    shadow.putalpha(sh.point(lambda v: int(v * 0.85)))
    shadow = shadow.transform((S, S), Image.AFFINE, (1, 0, 0, 0, 1, -14))
    bg.alpha_composite(shadow)

    # 3) 카드 레이어 (회전 전)
    card = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    cd = ImageDraw.Draw(card)
    cd.rounded_rectangle([262, 190, 762, 832], radius=66, fill=(255, 253, 248, 255), outline=(232, 221, 205, 255), width=4)

    # 사진 영역 (노을 바다)
    photo_box = (312, 240, 712, 640)
    pw, ph = photo_box[2] - photo_box[0], photo_box[3] - photo_box[1]
    sky = vertical_gradient(pw, int(ph * 0.62), [(0, (243, 166, 180)), (0.45, (250, 202, 164)), (1, (255, 226, 166))]).convert('RGBA')
    sea = vertical_gradient(pw, ph - int(ph * 0.62), [(0, (240, 168, 166)), (0.35, (170, 160, 200)), (1, (86, 116, 172))]).convert('RGBA')
    photo = Image.new('RGBA', (pw, ph))
    photo.paste(sky, (0, 0))
    photo.paste(sea, (0, int(ph * 0.62)))
    pd = ImageDraw.Draw(photo)
    # 해
    pd.ellipse([pw / 2 - 72, int(ph * 0.44) - 72, pw / 2 + 72, int(ph * 0.44) + 72], fill=(255, 244, 210, 255))
    # 구름
    for cx, cy, r in [(84, 74, 40), (140, 64, 30), (40, 86, 26), (322, 96, 34), (366, 88, 24), (282, 104, 22)]:
        pd.ellipse([cx - r, cy - r * 0.62, cx + r, cy + r * 0.62], fill=(255, 236, 224, 200))
    # 반짝임
    for i, (yy, ww) in enumerate([(266, 150), (292, 120), (320, 88), (350, 60)]):
        pd.rounded_rectangle([pw / 2 - ww / 2 + (i % 2) * 8 - 4, yy, pw / 2 + ww / 2 + (i % 2) * 8 - 4, yy + 10], radius=5, fill=(255, 231, 175, 215))
    # 언덕 실루엣
    pd.polygon([(0, 300), (0, ph), (140, ph), (96, 320), (40, 290)], fill=(110, 92, 142, 255))
    photo.putalpha(rounded_mask((pw, ph), [0, 0, pw, ph], 34))
    card.alpha_composite(photo, (photo_box[0], photo_box[1]))

    # 카드 아래 'mote' 글씨
    try:
        font = ImageFont.truetype(FONT_BOLD, 126)
        tb = cd.textbbox((0, 0), 'mote', font=font)
        tw, th = tb[2] - tb[0], tb[3] - tb[1]
        cd.text((512 - tw / 2 - tb[0], 730 - th / 2 - tb[1]), 'mote', font=font, fill=(233, 130, 106, 255))
    except Exception:
        cd.ellipse([486, 716, 538, 768], fill=(233, 130, 106, 255))

    # 살짝 기울이기
    card = card.rotate(-7, resample=Image.BICUBIC, center=(512, 512))
    bg.alpha_composite(card)

    # 작은 하트 포인트 (파라메트릭 하트 곡선)
    hd = ImageDraw.Draw(bg)
    cx, cy, sc = 826, 168, 2.9
    pts = []
    for i in range(60):
        t = 2 * 3.14159265 * i / 60
        hx = 16 * (math.sin(t) ** 3)
        hy = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((cx + hx * sc, cy - hy * sc))
    hd.polygon(pts, fill=(246, 181, 102, 255))

    os.makedirs(OUT, exist_ok=True)
    for name, size in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180)]:
        img = bg.convert('RGB').resize((size, size), Image.LANCZOS)
        img.save(os.path.join(OUT, name), optimize=True)
        print('saved', name, img.size)
    bg.convert('RGB').save(os.path.join(OUT, 'icon-1024.png'), optimize=True)


if __name__ == '__main__':
    build()
