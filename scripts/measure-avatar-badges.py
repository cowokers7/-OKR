# -*- coding: utf-8 -*-
"""#65 3D 장식(왕관·날개·번개) 좌표 AVATAR_BADGE_GEOMETRY 자동 실측·검증.

HD front_cut.webp(720×1280)의 알파 채널에서 10종의 headTopPct / shoulderPct 를 자동 계산해
src/lib/avatars.ts 의 현재 값과 비교한다. 오차가 0.5%p 를 넘으면 non-zero exit.

정의 (모두 알파 >= 50% = 128 기준, % of wrap):
- headTopPct  : 알파 마스크의 첫 행 (머리 실루엣 최상단) / 1280 × 100
- headWidthPct: 머리 최상단 + 6% H 행의 가로 스팬 / 720 × 100 (참고용)
- shoulderPct : 목 최소폭 행(머리 최상단 + 10% H ~ 48% H 사이 최소 가로 스팬) 이후,
                 가로 스팬을 가우시안(σ=0.5% H)으로 평활화했을 때 어깨가 가장 빠르게
                 벌어지는 행(최대 양의 기울기) — "어깨 확장 지점" / 1280 × 100

사용:
    python3 scripts/measure-avatar-badges.py
    python3 scripts/measure-avatar-badges.py --json   # 기계용 결과
"""
import argparse
import json
import os
import re
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public', 'avatars')
AVATARS_TS = os.path.join(ROOT, 'src', 'lib', 'avatars.ts')
NAMES = ['shiba', 'panda', 'fox', 'wolf', 'bear', 'cheetah', 'owl', 'eagle', 'tiger', 'lion']
W, H = 720, 1280
TOLERANCE = 0.5  # %p


def measure(name):
    im = Image.open(os.path.join(PUB, name, 'front_cut.webp')).convert('RGBA')
    if im.size != (W, H):
        raise SystemExit(f'{name}: front_cut.webp 규격 오류 {im.size} != {(W, H)}')
    a = np.array(im)[:, :, 3]
    m = a >= 128
    rows = np.where(m.any(axis=1))[0]
    top = int(rows[0])

    def span(y):
        xs = np.where(m[y])[0]
        return int(xs.max() - xs.min() + 1) if len(xs) else 0

    widths = np.array([span(y) for y in range(H)], dtype=np.float64)
    head_top_pct = round(top / H * 100.0, 2)
    head_width_pct = round(span(int(round(top + 0.06 * H))) / W * 100.0, 1)

    y0 = int(top + 0.10 * H)
    y_neck = y0 + int(np.argmin(widths[y0:int(H * 0.48)]))
    smooth = ndi.gaussian_filter1d(widths, H / 1280.0 * 6.0)
    slope = np.gradient(smooth)
    y_end = int(H * 0.55)
    y_shoulder = y_neck + int(np.argmax(slope[y_neck:y_end]))
    shoulder_pct = round(y_shoulder / H * 100.0, 1)
    return {
        'headTopPct': head_top_pct,
        'shoulderPct': shoulder_pct,
        'headWidthPct': head_width_pct,
        'neck_pct': round(y_neck / H * 100.0, 1),
    }


def parse_current():
    src = open(AVATARS_TS, encoding='utf-8').read()
    block = re.search(r'AVATAR_BADGE_GEOMETRY[^{]*\{(.*?)\n\}', src, re.S)
    if not block:
        raise SystemExit('AVATAR_BADGE_GEOMETRY 블록을 찾지 못했습니다.')
    cur = {}
    for m in re.finditer(
            r"(\w+)\s*:\s*\{\s*headTopPct:\s*([0-9.]+)\s*,\s*shoulderPct:\s*([0-9.]+)\s*,\s*headWidthPct:\s*([0-9.]+)\s*\}",
            block.group(1)):
        cur[m.group(1)] = {'headTopPct': float(m.group(2)), 'shoulderPct': float(m.group(3)),
                           'headWidthPct': float(m.group(4))}
    return cur


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--json', action='store_true')
    args = ap.parse_args()

    cur = parse_current()
    rows = []
    failed = []
    for name in NAMES:
        meas = measure(name)
        c = cur.get(name)
        if not c:
            failed.append({'avatar': name, 'reason': 'missing in AVATAR_BADGE_GEOMETRY'})
            continue
        d_top = round(meas['headTopPct'] - c['headTopPct'], 2)
        d_sh = round(meas['shoulderPct'] - c['shoulderPct'], 1)
        d_hw = round(meas['headWidthPct'] - c['headWidthPct'], 1)
        ok = abs(d_top) <= TOLERANCE and abs(d_sh) <= TOLERANCE
        rows.append({
            'avatar': name,
            'headTopPct': {'stored': c['headTopPct'], 'measured': meas['headTopPct'], 'diff': d_top},
            'shoulderPct': {'stored': c['shoulderPct'], 'measured': meas['shoulderPct'], 'diff': d_sh},
            'headWidthPct': {'stored': c['headWidthPct'], 'measured': meas['headWidthPct'], 'diff': d_hw},
            'ok': ok,
        })
        if not ok:
            failed.append({'avatar': name, 'headTopPct_diff': d_top, 'shoulderPct_diff': d_sh})

    if args.json:
        print(json.dumps({'tolerance_pct': TOLERANCE, 'rows': rows, 'failed': failed,
                          'allPass': len(failed) == 0}, ensure_ascii=False, indent=2))
    else:
        print(f'{"avatar":8} | {"headTop stored/meas diff":32} | {"shoulder stored/meas diff":30} | headWidth diff | ok')
        print('-' * 112)
        for r in rows:
            t, s, w = r['headTopPct'], r['shoulderPct'], r['headWidthPct']
            print(f"{r['avatar']:8} | {t['stored']:>7.2f} / {t['measured']:>5.2f}  {t['diff']:+.2f}".ljust(42) +
                  f"| {s['stored']:>5.1f} / {s['measured']:>5.1f}  {s['diff']:+.1f}".ljust(32) +
                  f"| {w['stored']:>5.1f} / {w['measured']:>5.1f} ({w['diff']:+.1f}) | {'OK' if r['ok'] else 'FAIL'}")
        print('-' * 112)
        if failed:
            print(f'FAIL: 오차 > {TOLERANCE}%p — {failed}')
        else:
            print(f'PASS: 10종 모두 headTopPct·shoulderPct 오차 <= {TOLERANCE}%p')
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
