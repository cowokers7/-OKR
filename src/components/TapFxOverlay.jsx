import React, { useEffect, useMemo } from 'react';
import { TAPFX_ART, hexHue, hueDelta } from '../lib/cosmeticsArt';

// v59 시네마틱 탭 이펙트 — 2D SVG 클립아트 전면 폐기, 영화급 VFX 스프라이트 텍스처(/vfx/*.webp) 폭발
//  · 탭 좌표(clientX, clientY)에서 렌즈 플레어(vfx_spark_burst) + 보케 별가루(vfx_star_bokeh) +
//    방사형 충격파 마법진(vfx_aura_ring) + 결정 꽃잎(vfx_petal_ice) 이 화면 좌표 그대로 터지고 약 1초 뒤 소멸
//  · COMMON(플레어 + 불티 8) → RARE(+ 보케) → EPIC(+ 충격파 링 · 꽃잎) → LEGEND(쌍 충격파 + 광선 + 풀 콤보)

const TIER_CONFIG = {
  COMMON: { n: 8, dist: [26, 46], size: 6, dur: 640, ring: 0, bokeh: 0, petal: 0, px: 96 },
  RARE: { n: 12, dist: [36, 62], size: 7, dur: 760, ring: 0, bokeh: 1, petal: 0, px: 128 },
  EPIC: { n: 16, dist: [46, 80], size: 8, dur: 880, ring: 1, bokeh: 1, petal: 1, px: 168 },
  LEGEND: { n: 22, dist: [58, 108], size: 9, dur: 1000, ring: 2, bokeh: 1, petal: 1, px: 216 },
};

const PETAL_SHAPES = new Set(['petal', 'leaf', 'blossom', 'crystal', 'nova', 'prism', 'bubble']);

/** 한 번의 탭 버스트 — 부모가 key 를 바꿔 다시 발동시킨다 */
export function TapFxBurst({ art, rarity, x = 0, y = 0, preview = false }) {
  const cfg = TIER_CONFIG[rarity] || TIER_CONFIG.COMMON;
  const def = TAPFX_ART[art] || TAPFX_ART.white_spark;
  const rar = String(rarity || 'COMMON').toUpperCase();
  // EPIC 은 꽃잎 계열 형태에서만, LEGEND 는 풀 콤보(꽃잎 텍스처 포함)로 항상 발동
  const usePetal = cfg.petal > 0 && (PETAL_SHAPES.has(def.shape) || rar === 'LEGEND');

  const parts = useMemo(() => {
    const out = [];
    for (let i = 0; i < cfg.n; i += 1) {
      const ang = ((i * 360) / cfg.n - 90 + (i % 3) * 7) * (Math.PI / 180);
      const span = cfg.dist[1] - cfg.dist[0];
      const d = cfg.dist[0] + (((i * 7) % 5) / 4) * span;
      out.push({
        i,
        dx: Math.round(Math.cos(ang) * d),
        dy: Math.round(Math.sin(ang) * d),
        delay: preview ? i * 14 : i * 9,
        sz: Math.round(cfg.size * (i % 4 === 0 ? 1.3 : i % 4 === 2 ? 0.78 : 1)),
        col: i % 3 === 0 ? def.c1 : i % 3 === 1 ? def.c2 : def.c3,
      });
    }
    return out;
  }, [cfg, def, preview]);

  const style = {
    ...(preview ? {} : { left: x + 'px', top: y + 'px' }),
    '--c1': def.c1, '--c2': def.c2, '--c3': def.c3,
    '--dur': cfg.dur + 'ms', '--px': cfg.px + 'px',
    '--hf1': hueDelta(hexHue(def.c1), 40) + 'deg',
    '--hf2': hueDelta(hexHue(def.c2), 40) + 'deg',
    '--hr1': hueDelta(hexHue(def.c1), 186) + 'deg',
    '--hr2': hueDelta(hexHue(def.c2), 186) + 'deg',
    '--hp1': hueDelta(hexHue(def.c1), 208) + 'deg',
    '--hp2': hueDelta(hexHue(def.c2), 208) + 'deg',
  };

  const cls = 'tapfx-root tier-' + rar.toLowerCase() + ' shape-' + def.shape
    + (preview ? ' is-preview' : '') + (usePetal ? ' has-petal' : '');

  return (
    <span className={cls} style={style} aria-hidden="true">
      <i className="tfx-core" />
      {rar === 'LEGEND' && <i className="tfx-rays" />}
      <i className="tfx-flare" />
      {cfg.ring >= 1 && <i className="tfx-ring r1" />}
      {cfg.ring >= 2 && <i className="tfx-ring r2" />}
      {cfg.bokeh > 0 && <i className="tfx-bokeh" />}
      {usePetal && <i className="tfx-petal" />}
      <i className="tfx-embers">
        {parts.map((p) => (
          <b
            key={p.i}
            className="tfx-p"
            style={{
              '--dx': p.dx + 'px', '--dy': p.dy + 'px', '--d': p.delay + 'ms',
              '--sz': p.sz + 'px', '--pc': p.col,
            }}
          />
        ))}
      </i>
    </span>
  );
}

/** 로비·프로필 오버레이 — fixed 레이어(클릭 통과)에서 실제 탭 좌표에 버스트를 띄운다 */
export default function TapFxOverlay({ burst, onDone }) {
  useEffect(() => {
    if (!burst) return undefined;
    const t = setTimeout(() => { if (onDone) onDone(burst.key); }, 1080);
    return () => clearTimeout(t);
  }, [burst, onDone]);
  if (!burst || !burst.item) return null;
  const it = burst.item;
  return (
    <div className="tapfx-overlay" data-tapfx-art={it.art || ''} data-tapfx-rarity={it.rarity || ''} aria-hidden="true">
      <TapFxBurst key={burst.key} art={it.art || 'white_spark'} rarity={it.rarity || 'COMMON'} x={burst.x} y={burst.y} />
    </div>
  );
}

/** 스토어 카드용 미니 프리뷰 — 캐릭터 위에서 같은 이펙트가 반복 재생된다 */
export function TapFxPreview({ item, avatar }) {
  if (!item) return null;
  return (
    <div className="dp dp-tapfx-preview" aria-hidden="true">
      <img className="dp-char dp-tapfx-char" src={avatar.frontUrl} alt="" loading="lazy" decoding="async" draggable="false" />
      <span className="tapfx-preview-slot">
        <TapFxBurst key={item.id} art={item.art || 'white_spark'} rarity={item.rarity || 'COMMON'} preview />
      </span>
    </div>
  );
}
