import React, { useEffect, useMemo } from 'react';
import { TAPFX_ART } from '../lib/cosmeticsArt';

// v58 탭 이펙트 — 로비·프로필에서 캐릭터를 톡 누른 실제 좌표(clientX, clientY)에서 팡!
//  · COMMON: 단색 파티클 6~8개 (단일 모션)
//  · RARE  : 투톤 파티클 12개 + 글로우 + 보조 링 1겹
//  · EPIC  : 퍼지는 충격파 링 2겹 + 다층 파티클 + 중심 문양 + 글로우 펄스
//  · LEGEND: 방사형 홀로 광선 + 회전 후광 + 위성 공전 + 중심 엠블럼 + 24파티클
// 순수 CSS/SVG · 이미지 0KB · 60fps (transform/opacity 만 애니메이션)

const TIER_CONFIG = {
  COMMON: { n: 7, dist: [34, 46], size: 6, dur: 520, ring: 0, delayStep: 0 },
  RARE: { n: 12, dist: [44, 60], size: 7, dur: 620, ring: 1, delayStep: 14 },
  EPIC: { n: 18, dist: [52, 74], size: 8, dur: 720, ring: 2, delayStep: 10 },
  LEGEND: { n: 24, dist: [60, 92], size: 9, dur: 860, ring: 2, delayStep: 8 },
};

const SHAPE_CLASS = {
  spark: 'sh-spark', dot: 'sh-dot', ring: 'sh-dot', bubble: 'sh-bubble', star: 'sh-star',
  petal: 'sh-petal', leaf: 'sh-leaf', glow: 'sh-glow', crystal: 'sh-crystal',
  shockwave: 'sh-dot', blossom: 'sh-petal', crescent: 'sh-dot', prism: 'sh-tri',
  nova: 'sh-crystal', holo: 'sh-square', comet: 'sh-comet', crown_nova: 'sh-star',
};

function Glyph({ glyph, c1, c2, c3 }) {
  if (!glyph) return null;
  if (glyph === 'crescent') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M27 5a16 16 0 1 0 8 26A13 13 0 0 1 27 5z" fill={c1} stroke={c3} strokeWidth="1.4"/></svg>
    );
  }
  if (glyph === 'prism') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4 36 34H4z" fill="none" stroke={c1} strokeWidth="2.4"/><path d="M20 12 29 29H11z" fill={c2} opacity=".55"/><path d="M20 4 20 34" stroke={c3} strokeWidth="1.2"/></svg>
    );
  }
  if (glyph === 'snowflake') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true"><g stroke={c3} strokeWidth="2.2" strokeLinecap="round"><path d="M20 4v32M6 12l28 16M34 12 6 28"/><path d="M20 10l-4-4M20 10l4-4M20 30l-4 4M20 30l4 4" stroke={c1}/></g><circle cx="20" cy="20" r="3.4" fill={c2}/></svg>
    );
  }
  if (glyph === 'bolt') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M23 3 8 23h9l-2 14 17-22h-10z" fill={c1} stroke={c3} strokeWidth="1.6" strokeLinejoin="round"/><path d="M21 10 13 21h7l-1 8 8-10h-7z" fill={c2} opacity=".8"/></svg>
    );
  }
  if (glyph === 'blossom') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true"><g fill={c1}><ellipse cx="20" cy="9" rx="5.4" ry="7.4"/><ellipse cx="30.5" cy="16.6" rx="7.4" ry="5.4" transform="rotate(30 30.5 16.6)"/><ellipse cx="26.5" cy="29" rx="5.4" ry="7.4" transform="rotate(-24 26.5 29)"/><ellipse cx="13.5" cy="29" rx="5.4" ry="7.4" transform="rotate(24 13.5 29)"/><ellipse cx="9.5" cy="16.6" rx="7.4" ry="5.4" transform="rotate(-30 9.5 16.6)"/></g><circle cx="20" cy="20" r="4" fill={c2}/><circle cx="20" cy="20" r="1.8" fill={c3}/></svg>
    );
  }
  if (glyph === 'holo') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true"><polygon points="20,3 34,11 34,29 20,37 6,29 6,11" fill="none" stroke={c1} strokeWidth="2.2"/><polygon points="20,10 28,15 28,25 20,30 12,25 12,15" fill={c2} opacity=".38"/><path d="M20 3v34M6 11l28 18M34 11 6 29" stroke={c3} strokeWidth="1" opacity=".8"/></svg>
    );
  }
  if (glyph === 'sun') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="8" fill={c1}/><circle cx="20" cy="20" r="4.4" fill={c3}/><g stroke={c2} strokeWidth="2.4" strokeLinecap="round"><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3.6 3.6M28.4 28.4 32 32M32 8l-3.6 3.6M11.6 28.4 8 32"/></g></svg>
    );
  }
  if (glyph === 'crown') {
    return (
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 29 4 11l9 7 7-12 7 12 9-7-2 18z" fill={c3} stroke={c1} strokeWidth="1.6" strokeLinejoin="round"/><rect x="6" y="30" width="28" height="4.6" rx="2" fill={c1}/><circle cx="20" cy="20" r="2.6" fill={c2}/><circle cx="4.6" cy="10" r="2.2" fill={c2}/><circle cx="35.4" cy="10" r="2.2" fill={c2}/><circle cx="20" cy="5.6" r="2.2" fill={c2}/></svg>
    );
  }
  return null;
}

/** 한 번의 탭 버스트 — 부모가 key 를 바꿔 다시 발동시킨다 */
export function TapFxBurst({ art, rarity, x = 0, y = 0, preview = false }) {
  const cfg = TIER_CONFIG[rarity] || TIER_CONFIG.COMMON;
  const def = TAPFX_ART[art] || TAPFX_ART.white_spark;
  const shapeCls = SHAPE_CLASS[def.shape] || 'sh-dot';
  const parts = useMemo(() => {
    const out = [];
    for (let i = 0; i < cfg.n; i += 1) {
      const ang = ((i * 360) / cfg.n - 90 + (i % 3) * 5) * (Math.PI / 180);
      const span = cfg.dist[1] - cfg.dist[0];
      const d = cfg.dist[0] + ((i * 7) % 5) / 4 * span;
      const rot = (i * 47) % 360;
      const col = rarity === 'COMMON' ? def.c1 : (i % 3 === 0 ? def.c1 : (i % 3 === 1 ? def.c2 : def.c3));
      out.push({
        i,
        dx: Math.round(Math.cos(ang) * d),
        dy: Math.round(Math.sin(ang) * d),
        rot,
        col,
        delay: preview ? i * 18 : i * cfg.delayStep,
        sizeK: i % 4 === 0 ? 1.25 : (i % 4 === 2 ? 0.78 : 1),
      });
    }
    return out;
  }, [art, rarity, preview, cfg, def]);

  const cls = 'tapfx-root tier-' + String(rarity || 'COMMON').toLowerCase() + ' shape-' + def.shape + (preview ? ' is-preview' : '');
  const style = preview
    ? { '--c1': def.c1, '--c2': def.c2, '--c3': def.c3, '--sz': cfg.size + 'px', '--dur': cfg.dur + 'ms' }
    : { left: x + 'px', top: y + 'px', '--c1': def.c1, '--c2': def.c2, '--c3': def.c3, '--sz': cfg.size + 'px', '--dur': cfg.dur + 'ms' };

  return (
    <span className={cls} style={style} aria-hidden="true">
      {(cfg.ring >= 1 || def.shape === 'ring') && <i className="tf-ring r1" />}
      {cfg.ring >= 2 && <i className="tf-ring r2" />}
      {rarity === 'EPIC' && <i className="tf-pulse" />}
      {rarity === 'LEGEND' && <i className="tf-rays" />}
      {rarity === 'LEGEND' && <i className="tf-halo" />}
      {rarity === 'LEGEND' && (
        <i className="tf-orbit">
          <b style={{ background: def.c2 }} /><b style={{ background: def.c3 }} /><b style={{ background: def.c1 }} />
        </i>
      )}
      {def.glyph && <i className="tf-glyph"><Glyph glyph={def.glyph} c1={def.c1} c2={def.c2} c3={def.c3} /></i>}
      <i className="tf-particles">
        {parts.map((p) => (
          <b
            key={p.i}
            className={'tf-p ' + shapeCls + (rarity !== 'COMMON' && p.i % 2 === 0 ? ' is-glow' : '')}
            style={{
              '--dx': p.dx + 'px', '--dy': p.dy + 'px', '--rot': p.rot + 'deg',
              '--d': p.delay + 'ms', '--k': p.sizeK, '--pc': p.col,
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
    const t = setTimeout(() => { if (onDone) onDone(burst.key); }, 980);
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
