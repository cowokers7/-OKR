# -*- coding: utf-8 -*-
"""#69 캐릭터 머리 원형 아바타(head.webp) HD 재생성.

HD front_cut.webp(720×1280)의 알파에서 머리 최상단·머리 중심·머리 너비를 실측해
얼굴~후드 칼라까지 정사각 크롭 → 256×256 WebP(q86)로 public/avatars/*/head.webp 를 교체한다.
배경은 기존 head.webp와 같은 다크 네이비 스튜디오 톤(세로 그라데이션 + 은은한 중앙 글로우).

사용:
    python3 scripts/build-avatar-heads.py            # 10종 재생성
    python3 scripts/build-avatar-heads.py --check    # 256×256 규격만 검증
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public', 'avatars')
NAMES = ['shiba', 'panda', 'fox', 'wolf', 'bear', 'cheetah', 'owl', 'eagle', 'tiger', 'lion']
SRC_W, SRC_H = 720, 1280
OUT_SIZE = 256
QUALITY = 86


def studio_backdrop(size=OUT_SIZE):
    y = np.linspace(0, 1, size)[:, None]
    top = np.array([24, 37, 53], dtype=np.float64)
    bot = np.array([35, 51, 68], dtype=np.float64)
    img = (top[None, None, :] * (1 - y[:, :, None]) + bot[None, None, :] * y[:, :, None]) * np.ones((size, size, 3))
    yy, xx = np.mgrid[0:size, 0:size]
    d = np.sqrt(((xx - size * 0.5) / (size * 0.62)) ** 2 + ((yy - size * 0.40) / (size * 0.55)) ** 2)
    img = img + (np.clip(1 - d, 0, 1) ** 2 * 14)[:, :, None]
    return np.clip(img, 0, 255).astype(np.uint8)


def crop_face(name):
    im = Image.open(os.path.join(PUB, name, 'front_cut.webp')).convert('RGBA')
    if im.size != (SRC_W, SRC_H):
        raise SystemExit(f'{name}: front_cut.webp 규격 오류 {im.size} != {(SRC_W, SRC_H)}')
    a = np.array(im)[:, :, 3]
    m = a >= 128
    rows = np.where(m.any(axis=1))[0]
    top = int(rows[0])
    band = m[top:top + int(0.10 * SRC_H)]
    xs = np.where(band.any(axis=0))[0]
    cx = (xs.min() + xs.max()) / 2.0
    r = int(top + 0.06 * SRC_H)
    hx = np.where(m[r])[0]
    hwid = int(hx.max() - hx.min() + 1)
    side = int(round(float(np.clip(hwid / 0.76, 0.31 * SRC_H, 0.42 * SRC_H))))
    x0 = int(round(cx - side / 2))
    y0 = int(round(top - 0.035 * side))
    canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sx0, sy0 = max(0, x0), max(0, y0)
    sx1, sy1 = min(SRC_W, x0 + side), min(SRC_H, y0 + side)
    piece = im.crop((sx0, sy0, sx1, sy1))
    canvas.paste(piece, (sx0 - x0, sy0 - y0))
    canvas = canvas.resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS)
    bg = Image.fromarray(studio_backdrop()).convert('RGBA')
    bg.alpha_composite(canvas)
    return bg.convert('RGB'), {'top': top, 'cx': cx, 'head_width': hwid, 'side': side, 'box': [x0, y0, x0 + side, y0 + side]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()
    bad = 0
    for name in NAMES:
        p = os.path.join(PUB, name, 'head.webp')
        if args.check:
            im = Image.open(p)
            ok = im.size == (OUT_SIZE, OUT_SIZE)
            print(f'{name}: {im.size} {"OK" if ok else "FAIL"}')
            bad += 0 if ok else 1
            continue
        img, meta = crop_face(name)
        img.save(p, 'WEBP', quality=QUALITY, method=6)
        print(f'{name}: {os.path.getsize(p)} bytes  crop={meta["box"]}')
    if bad:
        sys.exit(1)


if __name__ == '__main__':
    main()
