import React, { useEffect, useMemo } from 'react';
import { TAPFX_ART, TAPFX_DEFAULT_PALETTE, seededUnit } from '../lib/cosmeticsArt';

// v60 절제된(모던·세련) 탭 이펙트 8종 — 캐릭터를 톡 누른 좌표에서 작고 매끄럽게 퍼지고 약 0.8초 뒤 사라진다.
//  · 거대한 마법진·렌즈플레어·클립아트 금지 · 순수 CSS(transform/opacity) · 파티클 6~12개 · 이미지 0KB
//  · COMMON 화이트 팝 · 소프트 링 / RARE 벚꽃 한 줌 · 은은한 스파크 /
//    EPIC 골드 컨페티 · 카메라 플래시 / LEGEND 샴페인 버블 · 24K 골드 호일

const DUR = {
  white_pop: 520, soft_ring: 560, blossom_pinch: 860, soft_spark: 700,
  gold_confetti: 860, camera_flash: 520, champagne_bubble: 900, gold_foil: 900,
};

const SKIP_KEYS = new Set(['tf-core', 'tf-flash', 'tf-bloom', 'tf-ring', 'tf-glow', 'tf-halo', 'tf-drop', 'tf-part', 'tf-head']);

function hashOf(art) {
  let h = 7;
  for (let i = 0; i < art.length; i += 1) h = (h * 31 + art.charCodeAt(i)) % 9973;
  return h;
}
const rnd = (art, i, salt = 0) => seededUnit(hashOf(art) + i * 17.3 + salt * 4.7);
const fx = (v, d = 1) => Number(v.toFixed(d));

function buildParts(art) {
  const out = [];
  const push = (n, fn) => { for (let i = 0; i < n; i += 1) out.push({ i, ...fn(i, (s) => rnd(art, i, s)) }); };
  if (art === 'white_pop') {
    push(5, (i, r) => {
      const a = ((i * 72) + 30) * Math.PI / 180; const d = 14 + r(1) * 12;
      return { cls: 'tf-dot', dx: fx(Math.cos(a) * d, 0), dy: fx(Math.sin(a) * d, 0), k: fx(0.6 + r(2) * 0.6, 2), d: i * 18 };
    });
  } else if (art === 'blossom_pinch') {
    push(6, (i, r) => {
      const a = ((-20 + i * 62) + r(1) * 20) * Math.PI / 180; const d = 20 + r(2) * 22;
      return { cls: 'tf-petal', dx: fx(Math.cos(a) * d, 0), dy: fx(Math.sin(a) * d + 8, 0), k: fx(0.42 + r(3) * 0.3, 2), rot: fx(-120 + r(4) * 240, 0), d: i * 22 };
    });
  } else if (art === 'soft_spark') {
    push(7, (i, r) => {
      const a = ((i * 51.4) - 90) * Math.PI / 180; const d = 16 + r(1) * 22;
      return { cls: 'tf-glint', dx: fx(Math.cos(a) * d, 0), dy: fx(Math.sin(a) * d, 0), k: fx(0.5 + r(2) * 0.6, 2), d: fx(i * 16 + r(3) * 30, 0) };
    });
  } else if (art === 'gold_confetti') {
    push(10, (i, r) => {
      const a = ((i * 36) - 90) * Math.PI / 180; const d = 22 + r(1) * 24;
      return { cls: 'tf-conf' + (i % 3 === 1 ? ' is-ivory' : ''), dx: fx(Math.cos(a) * d, 0), dy: fx(Math.sin(a) * d + 18, 0), k: fx(0.6 + r(2) * 0.5, 2), rot: fx(-240 + r(3) * 480, 0), d: fx(i * 14 + r(4) * 24, 0) };
    });
  } else if (art === 'camera_flash') {
    push(4, (i, r) => {
      const a = ((i * 90) + 45) * Math.PI / 180; const d = 18 + r(1) * 12;
      return { cls: 'tf-glint', dx: fx(Math.cos(a) * d, 0), dy: fx(Math.sin(a) * d, 0), k: fx(0.45 + r(2) * 0.35, 2), d: 40 + i * 22 };
    });
  } else if (art === 'champagne_bubble') {
    push(9, (i, r) => {
      const x = -26 + r(1) * 52; const y = -(26 + r(2) * 32);
      return { cls: 'tf-bubble', dx: fx(x, 0), dy: fx(y, 0), k: fx(0.55 + r(3) * 0.75, 2), sw: fx(-6 + r(4) * 12, 0), d: fx(i * 45 + r(5) * 120, 0) };
    });
  } else if (art === 'gold_foil') {
    push(12, (i, r) => {
      const a = ((i * 30) - 90) * Math.PI / 180; const d = 20 + r(1) * 30;
      return { cls: 'tf-foil tone-' + (i % 3), dx: fx(Math.cos(a) * d, 0), dy: fx(Math.sin(a) * d + 12, 0), k: fx(0.55 + r(2) * 0.55, 2), rot: fx(-300 + r(3) * 600, 0), d: fx(i * 12 + r(4) * 26, 0) };
    });
  }
  return out;
}

/** 한 번의 탭 버스트 — 부모가 key 를 바꿔 다시 발동시킨다 */
export function TapFxBurst({ art = 'white_pop', rarity = 'COMMON', x = 0, y = 0, preview = false }) {
  const a = TAPFX_ART[art] ? art : 'white_pop';
  const pal = TAPFX_ART[a] || TAPFX_DEFAULT_PALETTE;
  const rar = String(rarity || 'COMMON').toUpperCase();
  const dur = DUR[a] || 600;
  const parts = useMemo(() => buildParts(a), [a]);

  const style = {
    ...(preview ? {} : { left: x + 'px', top: y + 'px' }),
    '--c1': pal.c1, '--c2': pal.c2, '--c3': pal.c3, '--dur': dur + 'ms',
  };
  const cls = 'tapfx-root tfx-' + a + ' tier-' + rar.toLowerCase() + (preview ? ' is-preview' : '');

  return (
    <span className={cls} style={style} aria-hidden="true">
      {(a === 'white_pop' || a === 'soft_spark' || a === 'gold_foil') && <i className="tf-core" />}
      {a === 'soft_ring' && <i className="tf-ring" />}
      {a === 'soft_ring' && <i className="tf-ring r2" />}
      {a === 'camera_flash' && <i className="tf-bloom" />}
      {a === 'camera_flash' && <i className="tf-ring fast" />}
      {a === 'gold_confetti' && <i className="tf-glow" />}
      {a === 'gold_foil' && <i className="tf-halo" />}
      {a === 'champagne_bubble' && <i className="tf-glow soft" />}
      {a === 'blossom_pinch' && <i className="tf-glow rose" />}
      <span className="tf-parts">
        {parts.map((p) => (
          <b
            key={p.i}
            className={'tf-part ' + p.cls}
            style={{
              '--dx': p.dx + 'px', '--dy': p.dy + 'px', '--k': p.k, '--rot': (p.rot || 0) + 'deg',
              '--d': (p.d || 0) + 'ms', '--sw': (p.sw || 0) + 'px',
            }}
          />
        ))}
      </span>
    </span>
  );
}

/** 로비·프로필 오버레이 — fixed 레이어(클릭 통과)에서 실제 탭 좌표에 작게 터뜨린다 */
export default function TapFxOverlay({ burst, onDone }) {
  const art = burst && burst.item ? (burst.item.art || 'white_pop') : 'white_pop';
  const life = (DUR[art] || 600) + 120;
  useEffect(() => {
    if (!burst) return undefined;
    const t = setTimeout(() => { if (onDone) onDone(burst.key); }, life);
    return () => clearTimeout(t);
  }, [burst, life, onDone]);
  if (!burst || !burst.item) return null;
  const it = burst.item;
  return (
    <div className="tapfx-overlay" data-tapfx-art={it.art || ''} data-tapfx-rarity={it.rarity || ''} aria-hidden="true">
      <TapFxBurst key={burst.key} art={it.art || 'white_pop'} rarity={it.rarity || 'COMMON'} x={burst.x} y={burst.y} />
    </div>
  );
}

/** 스토어 카드용 미니 프리뷰 — 캐릭터 위에서 같은 이펙트가 잔잔히 반복된다 */
export function TapFxPreview({ item, avatar }) {
  if (!item) return null;
  return (
    <div className="dp dp-tapfx-preview" aria-hidden="true">
      <img className="dp-char dp-tapfx-char" src={avatar.frontUrl} alt="" loading="lazy" decoding="async" draggable="false" />
      <span className="tapfx-preview-slot">
        <TapFxBurst key={item.id} art={item.art || 'white_pop'} rarity={item.rarity || 'COMMON'} preview />
      </span>
    </div>
  );
}
