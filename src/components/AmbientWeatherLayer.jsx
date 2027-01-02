import React, { useMemo } from 'react';
import { AMBIENT_META, AMBIENT_DEFAULT_META, seededUnit } from '../lib/cosmeticsArt';

// v60 계절·날씨 배경 전체 효과 8종 — 순수 CSS(DOM 파티클) · 이미지 0KB · transform/opacity 만 사용
//  · COMMON: 빛먼지 · 봄비 (1층 단정 모션)
//  · RARE: 벚꽃잎 · 여름 햇살 윤슬 (2층 원근감)
//  · EPIC: 가을 단풍·은행잎(3D 회전) · 첫눈 보케(전경 아웃포커싱)
//  · LEGEND: 설경 함박눈(다층 + 겨울 안개광 + 푸른 비네트) · 골드 컨페티 샤워(3D 텀블링)
// part: 'back'(대기광+원경/중경) | 'front'(전경 아웃포커싱 보케) | 'all'(스토어 미니 프리뷰)

const ART_HASH = {
  soft_dust: 11, spring_rain: 23, cherry_petals: 37, summer_sunbeam: 41,
  autumn_leaves: 53, first_snow: 67, winter_snowfall: 71, gold_confetti: 83,
};

const rnd = (art, i, salt = 0) => seededUnit((ART_HASH[art] || 7) * 97 + i * 13.7 + salt * 3.1);
const fx = (v, d = 2) => Number(v.toFixed(d));

export default function AmbientWeatherLayer({ item, variant = 'lobby', part = 'all', className = '' }) {
  const art = item && item.slot === 'ambient' ? (item.art || 'soft_dust') : '';
  const rarity = String((item && item.rarity) || 'COMMON').toUpperCase();
  const rar = rarity.toLowerCase();
  const meta = AMBIENT_META[art] || AMBIENT_DEFAULT_META;
  const memo = useMemo(() => {
    if (!art) return null;
    const seed = ART_HASH[art] || 7;
    const r = (i, s = 0) => seededUnit(seed * 131 + i * 17.3 + s * 5.7);
    const make = (count, fn) => Array.from({ length: count }, (_, i) => ({ k: i, ...fn(i, r) }));
    let far = [], mid = [], near = [];
    if (art === 'soft_dust') {
      mid = make(meta.mid, (i, r) => ({
        size: fx(3.4 + r(i, 1) * 5.0, 1), x: fx(4 + r(i, 2) * 92, 1), y: fx(8 + r(i, 3) * 84, 1),
        op: fx(0.55 + r(i, 4) * 0.4), dur: fx(11 + r(i, 5) * 10, 1), delay: fx(-r(i, 6) * 16, 1),
        rise: fx(-(60 + r(i, 7) * 150), 0), sw: fx((r(i, 8) < 0.5 ? -1 : 1) * (10 + r(i, 9) * 22), 0),
        blur: fx(0.3 + r(i, 10) * 1.2, 1), warm: r(i, 11) > 0.3,
      }));
    } else if (art === 'spring_rain') {
      mid = make(meta.mid, (i, r) => ({
        len: fx(34 + r(i, 1) * 58, 0), x: fx(-12 + r(i, 2) * 116, 1), y: fx(-34 + r(i, 3) * 30, 1),
        op: fx(0.3 + r(i, 4) * 0.32), dur: fx(0.8 + r(i, 5) * 0.7, 2), delay: fx(-r(i, 6) * 2.2, 2),
        w: r(i, 7) > 0.55 ? 1.6 : 1.1, dx: fx(52 + r(i, 8) * 30, 0), z: r(i, 9) > 0.62 ? 1 : 0,
      }));
    } else if (art === 'cherry_petals') {
      far = make(meta.far, (i, r) => ({
        k: fx(0.42 + r(i, 1) * 0.16, 2), x: fx(4 + r(i, 2) * 92, 1), y: fx(-20 + r(i, 3) * 26, 1),
        op: fx(0.7 + r(i, 4) * 0.26), dur: fx(10 + r(i, 5) * 7, 1), delay: fx(-r(i, 6) * 14, 1),
        dx: fx(-120 + r(i, 7) * 70, 0), sw: fx(16 + r(i, 8) * 22, 0), rot: fx(-220 + r(i, 9) * 240, 0),
      }));
      mid = make(meta.mid, (i, r) => ({
        k: fx(0.72 + r(i, 1) * 0.46, 2), x: fx(6 + r(i, 2) * 92, 1), y: fx(-24 + r(i, 3) * 26, 1),
        op: fx(0.9 + r(i, 4) * 0.1), dur: fx(8.5 + r(i, 5) * 6, 1), delay: fx(-r(i, 6) * 12, 1),
        dx: fx(-170 + r(i, 7) * 110, 0), sw: fx(26 + r(i, 8) * 30, 0), rot: fx(-260 + r(i, 9) * 300, 0),
      }));
    } else if (art === 'summer_sunbeam') {
      mid = make(meta.mid, (i, r) => ({
        size: fx(3.2 + r(i, 1) * 9.5, 1), x: fx(4 + r(i, 2) * 92, 1), y: fx(8 + r(i, 3) * 82, 1),
        op: fx(0.5 + r(i, 4) * 0.4), dur: fx(12 + r(i, 5) * 10, 1), delay: fx(-r(i, 6) * 18, 1),
        rise: fx(-(50 + r(i, 7) * 130), 0), sw: fx((r(i, 8) < 0.5 ? -1 : 1) * (12 + r(i, 9) * 22), 0), blur: fx(0.4 + r(i, 10) * 1.4, 1),
      }));
      near = make(meta.near, (i, r) => ({
        size: fx(22 + r(i, 1) * 28, 0), x: i % 2 ? fx(2 + r(i, 2) * 26, 1) : fx(70 + r(i, 2) * 26, 1), y: fx(6 + r(i, 3) * 62, 1),
        op: fx(0.36 + r(i, 4) * 0.26), dur: fx(14 + r(i, 5) * 8, 1), delay: fx(-r(i, 6) * 16, 1),
      }));
    } else if (art === 'autumn_leaves') {
      const mkLeaf = (count, scaleA, scaleB, durA, durB, opA) => make(count, (i, r) => ({
        k: fx(scaleA + r(i, 1) * (scaleB - scaleA), 2), x: fx(4 + r(i, 2) * 92, 1), y: fx(-22 + r(i, 3) * 18, 1),
        op: fx(opA + r(i, 4) * (0.96 - opA)), dur: fx(durA + r(i, 5) * (durB - durA), 1), delay: fx(-r(i, 6) * 14, 1),
        dx: fx(-140 + r(i, 7) * 90, 0), sw: fx(22 + r(i, 8) * 26, 0), rot: fx(-300 + r(i, 9) * 380, 0),
        kind: r(i, 10) > 0.42 ? 'maple' : 'ginkgo',
        hue: i % 4, // 0..3 색 변형
      }));
      far = mkLeaf(meta.far, 0.56, 0.74, 11, 16, 0.66);
      mid = mkLeaf(meta.mid, 0.92, 1.3, 9, 14, 0.9);
      near = make(meta.near, (i, r) => ({
        k: fx(1.8 + r(i, 1) * 0.8, 2), x: i % 2 ? fx(2 + r(i, 2) * 24, 1) : fx(72 + r(i, 2) * 24, 1), y: fx(-16 + r(i, 3) * 34, 1),
        op: fx(0.5 + r(i, 4) * 0.25), dur: fx(12 + r(i, 5) * 7, 1), delay: fx(-r(i, 6) * 12, 1),
        dx: fx(-80 + r(i, 7) * 60, 0), sw: fx(18 + r(i, 8) * 18, 0), rot: fx(-200 + r(i, 9) * 300, 0),
        kind: r(i, 10) > 0.5 ? 'maple' : 'ginkgo', hue: i % 4,
      }));
    } else if (art === 'first_snow' || art === 'winter_snowfall') {
      const winter = art === 'winter_snowfall';
      const mkSnow = (count, sMin, sMax, durA, durB, opMin, opMax, dxMin, dxMax, swMax, blurMax) => make(count, (i, r) => ({
        size: fx(sMin + r(i, 1) * (sMax - sMin), 1), x: fx(2 + r(i, 2) * 96, 1), y: fx(-26 + r(i, 3) * 26, 1),
        op: fx(opMin + r(i, 4) * (opMax - opMin)), dur: fx(durA + r(i, 5) * (durB - durA), 1), delay: fx(-r(i, 6) * 22, 1),
        dx: fx(dxMin + r(i, 7) * (dxMax - dxMin), 0), sw: fx(6 + r(i, 8) * swMax, 0), blur: fx(r(i, 9) * blurMax, 1),
      }));
      if (!winter) {
        // v62 EPIC 첫눈 보케 — 가볍고 작고 성긴 첫눈이 투명하게 사선으로 살랑 (화면 색감 변화 0)
        far = mkSnow(meta.far, 1.8, 3.2, 16, 24, 0.34, 0.58, -110, -60, 10, 0.5);
        mid = mkSnow(meta.mid, 3.2, 5.2, 11, 17, 0.5, 0.82, -90, -45, 14, 0.6);
        near = make(meta.near, (i, r) => ({
          size: fx(10 + r(i, 1) * 8, 0), x: fx(6 + r(i, 2) * 88, 1), y: fx(-20 + r(i, 3) * 60, 1),
          op: fx(0.12 + r(i, 4) * 0.14), dur: fx(16 + r(i, 5) * 8, 1), delay: fx(-r(i, 6) * 24, 1),
          sw: fx(8 + r(i, 7) * 10, 0), dx: fx(-80 + r(i, 8) * 44, 0),
        }));
      } else {
        // v62 LEGEND 설경 함박눈 — 크고 폭신한 함박눈 · 느리게 · 3D 흔들림 (로비 전체 겨울)
        far = mkSnow(meta.far, 3.4, 6.2, 15, 25, 0.6, 0.88, -60, 40, 34, 0.8);
        mid = mkSnow(meta.mid, 9.0, 17.0, 11, 19, 0.78, 1.0, -80, 50, 50, 1.0);
        near = make(meta.near, (i, r) => ({
          size: fx(40 + r(i, 1) * 30, 0),
          x: i % 2 ? fx(4 + r(i, 2) * 24, 1) : fx(72 + r(i, 2) * 24, 1), y: fx(-16 + r(i, 3) * 52, 1),
          op: fx(0.4 + r(i, 4) * 0.24), dur: fx(14 + r(i, 5) * 8, 1), delay: fx(-r(i, 6) * 18, 1),
          sw: fx(24 + r(i, 7) * 20, 0), dx: fx(-46 + r(i, 8) * 70, 0),
        }));
      }
    } else if (art === 'gold_confetti') {
      // v74 전설급 리뉴얼 — 밀도 2.5배 · 앞쪽 아웃포커스 보케(큰 rect) · 중간 3D 회전 리본 · 미세 골드 스파클
      const mkConf = (count, scaleA, scaleB, durA, durB, opMin, sparkMin) => make(count, (i, r) => {
        const sr = r(i, 11);
        const spark = sr < sparkMin;
        return {
          k: spark ? fx(scaleA + r(i, 1) * (scaleB - scaleA), 2) : fx(scaleA + r(i, 1) * (scaleB - scaleA), 2),
          x: fx(2 + r(i, 2) * 96, 1), y: fx(-24 + r(i, 3) * 16, 1),
          op: fx(opMin + r(i, 4) * (0.96 - opMin)), dur: fx(durA + r(i, 5) * (durB - durA), 1), delay: fx(-r(i, 6) * 10, 1),
          dx: fx(-70 + r(i, 7) * 140, 0), sw: fx(18 + r(i, 8) * 26, 0), rot: fx(-360 + r(i, 9) * 720, 0),
          tone: i % 4, // 0 골드 · 1 샴페인 · 2 아이보리 · 3 앰버골드
          shape: spark ? 'spark' : (r(i, 10) > 0.36 ? 'rect' : 'ribbon'),
        };
      });
      far = mkConf(meta.far, 0.42, 0.6, 8, 12, 0.55, 0.3);
      mid = mkConf(meta.mid, 0.68, 1.0, 6.4, 10, 0.88, 0.22);
      near = make(meta.near, (i, r) => ({
        k: fx(1.4 + r(i, 1) * 0.55, 2), x: i % 2 ? fx(2 + r(i, 2) * 24, 1) : fx(72 + r(i, 2) * 24, 1), y: fx(-14 + r(i, 3) * 30, 1),
        op: fx(0.5 + r(i, 4) * 0.3), dur: fx(7 + r(i, 5) * 4, 1), delay: fx(-r(i, 6) * 8, 1),
        dx: fx(-50 + r(i, 7) * 100, 0), sw: fx(16 + r(i, 8) * 16, 0), rot: fx(-300 + r(i, 9) * 600, 0),
        tone: i % 4, shape: 'rect',
      }));
    }
    return { far, mid, near };
  }, [art, meta]);

  if (!art || !memo) return null;

  const showBack = part === 'back' || part === 'all';
  const showFront = part === 'front' || part === 'all';
  const hasAtmosBack = ['summer_sunbeam', 'autumn_leaves', 'winter_snowfall', 'gold_confetti', 'spring_rain', 'cherry_petals'].includes(art);
  // v62: first_snow 는 대기광 레이어 없음 (배경 색감 그대로) · winter_snowfall 만 전경 서리·눈안개
  const hasAtmosFront = ['winter_snowfall', 'gold_confetti', 'autumn_leaves'].includes(art);
  const isWinterScene = art === 'winter_snowfall';
  // v74: 골드 컨페티 샤워 — 설경 함박눈의 겨울 안개광에 대응하는 '따뜻한 샴페인 골드 어워드 무대 조명'
  const isGoldScene = art === 'gold_confetti';

  const renderField = (layer, list) => (list.length ? (
    <span className={'amb-field amb-' + layer} key={layer}>
      {list.map((p) => {
        if (art === 'spring_rain') {
          return (
            <i key={p.k} className={'amb-p rain' + (p.z ? ' is-near' : '')} style={{
              left: p.x + '%', top: p.y + '%', '--len': p.len + 'px', '--w': p.w + 'px', '--op': p.op,
              '--dur': p.dur + 's', '--delay': p.delay + 's', '--dx': p.dx + 'px',
            }} />
          );
        }
        if (art === 'cherry_petals') {
          return (
            <i key={p.k} className={'amb-p petal'} style={{
              left: p.x + '%', top: p.y + '%', '--k': p.k, '--op': p.op, '--dur': p.dur + 's',
              '--delay': p.delay + 's', '--dx': p.dx + 'px', '--sw': p.sw + 'px', '--rot': p.rot + 'deg',
            }} />
          );
        }
        if (art === 'autumn_leaves') {
          return (
            <i key={p.k} className={'amb-p leaf ' + p.kind + ' hue-' + p.hue} style={{
              left: p.x + '%', top: p.y + '%', '--k': p.k, '--op': p.op, '--dur': p.dur + 's',
              '--delay': p.delay + 's', '--dx': p.dx + 'px', '--sw': p.sw + 'px', '--rot': p.rot + 'deg',
            }} />
          );
        }
        if (art === 'gold_confetti') {
          return (
            <i key={p.k} className={'amb-p conf ' + p.shape + ' tone-' + p.tone} style={{
              left: p.x + '%', top: p.y + '%', '--k': p.k, '--op': p.op, '--dur': p.dur + 's',
              '--delay': p.delay + 's', '--dx': p.dx + 'px', '--sw': p.sw + 'px', '--rot': p.rot + 'deg',
            }} />
          );
        }
        if (art === 'first_snow' || art === 'winter_snowfall') {
          if (layer === 'near') {
            return (
              <i key={p.k} className={'amb-p bokeh' + (isWinterScene ? ' is-fluffy' : ' is-tiny')} style={{
                left: p.x + '%', top: p.y + '%', width: p.size + 'px', height: p.size + 'px',
                '--op': p.op, '--dur': p.dur + 's', '--delay': p.delay + 's', '--dx': p.dx + 'px', '--sw': p.sw + 'px',
              }} />
            );
          }
          return (
            <i key={p.k} className={'amb-p snow' + (layer === 'far' ? ' is-far' : '') + (isWinterScene ? ' is-flaky' : ' is-first')} style={{
              left: p.x + '%', top: p.y + '%', width: p.size + 'px', height: p.size + 'px', '--op': p.op,
              '--dur': p.dur + 's', '--delay': p.delay + 's', '--dx': p.dx + 'px',
              '--sw': p.sw + 'px', '--blur': p.blur + 'px',
            }} />
          );
        }
        if (art === 'summer_sunbeam') {
          if (layer === 'near') {
            return (
              <i key={p.k} className="amb-p sun-bokeh" style={{
                left: p.x + '%', top: p.y + '%', width: p.size + 'px', height: p.size + 'px',
                '--op': p.op, '--dur': p.dur + 's', '--delay': p.delay + 's',
              }} />
            );
          }
          return (
            <i key={p.k} className="amb-p mote" style={{
              left: p.x + '%', top: p.y + '%', width: p.size + 'px', height: p.size + 'px', '--op': p.op,
              '--dur': p.dur + 's', '--delay': p.delay + 's', '--rise': p.rise + 'px', '--sw': p.sw + 'px', '--blur': p.blur + 'px',
            }} />
          );
        }
        // soft_dust
        return (
          <i key={p.k} className={'amb-p dust' + (p.warm ? ' is-warm' : '')} style={{
            left: p.x + '%', top: p.y + '%', width: p.size + 'px', height: p.size + 'px', '--op': p.op,
            '--dur': p.dur + 's', '--delay': p.delay + 's', '--rise': p.rise + 'px', '--sw': p.sw + 'px', '--blur': p.blur + 'px',
          }} />
        );
      })}
    </span>
  ) : null);

  return (
    <span
      className={'amb-layer amb-' + art + ' tier-' + rar + ' variant-' + variant + ' part-' + part + (className ? ' ' + className : '')}
      data-ambient-id={item.id}
      data-ambient-art={art}
      data-ambient-rarity={rarity}
      aria-hidden="true"
    >
      {showBack && hasAtmosBack && <i className="amb-atmos amb-atmos-back" />}
      {showBack && isWinterScene && <i className="amb-winter-mist amb-winter-mist-top" />}
      {showBack && isGoldScene && <i className="amb-gold-light amb-gold-glow-top" />}
      {showBack && isGoldScene && <i className="amb-gold-light amb-gold-beam amb-gold-beam-1" />}
      {showBack && isGoldScene && <i className="amb-gold-light amb-gold-beam amb-gold-beam-2" />}
      {showBack && isGoldScene && <i className="amb-gold-light amb-gold-beam amb-gold-beam-3" />}
      {showBack && renderField('far', memo.far)}
      {showBack && renderField('mid', memo.mid)}
      {showBack && isWinterScene && <i className="amb-winter-mist amb-winter-mist-ground" />}
      {showBack && isGoldScene && <i className="amb-gold-light amb-gold-haze amb-gold-haze-ground" />}
      {showFront && renderField('near', memo.near)}
      {showFront && isWinterScene && <i className="amb-winter-mist amb-winter-mist-ground is-front" />}
      {showFront && isGoldScene && <i className="amb-gold-light amb-gold-haze amb-gold-haze-ground is-front" />}
      {showFront && hasAtmosFront && <i className="amb-atmos amb-atmos-front" />}
      {showFront && isGoldScene && <i className="amb-gold-light amb-gold-vignette" />}
    </span>
  );
}
