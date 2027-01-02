import React from 'react';
import { NAMEPLATE_MAX_LEN, sanitizeNameplateText } from '../lib/diamonds';

// v74 팀 이름 명패 — 순수 CSS(DOM) 아트 · 이미지 0KB
//  · 9종: 화이트 아크릴(무료 기본) · 매트 그레이 · 클린 샌드 · 네이비 메탈릭 · 실버 헤어라인
//         · 브러시드 골드 · 챔피언 블루 엣지 · 블랙×골드 리미티드(LEGEND) · 풀 골드 크라운 플레이트(LEGEND)
//  · 텍스트: 직접 기입 최대 12자, 빈칸이면 fallback(팀명) 표시
//  · LEGEND: 메탈릭 그라데이션 + 대각선 광택 스윕 + 골드 스파클 + 은은한 골드 엣지 글로우
// variant: 'lobby'(로비 하단) | 'preview'(보관함 미리보기) | 'card'(스토어 카드) | 'editor'(문구 편집 미리보기)

const ART_FALLBACK = 'white_acrylic';

export function nameplateDisplayText(text, fallback) {
  const clean = sanitizeNameplateText(text);
  if (clean) return clean;
  const fb = sanitizeNameplateText(fallback);
  return fb || 'CHAMPIONS';
}

export default function Nameplate({ item, text = '', fallback = '', variant = 'lobby', className = '' }) {
  const valid = item && item.slot === 'nameplate' ? item : null;
  const art = (valid && valid.art) || ART_FALLBACK;
  const rarity = String((valid && valid.rarity) || 'COMMON').toUpperCase();
  const rar = rarity.toLowerCase();
  const id = (valid && valid.id) || 'np_white_acrylic';
  const name = (valid && valid.name) || '화이트 아크릴 명패';
  const label = nameplateDisplayText(text, fallback);
  const isLegend = rarity === 'LEGEND';
  const isEpic = rarity === 'EPIC';
  const isSparkle = isLegend || isEpic;
  return (
    <span
      className={
        'nameplate np-art-' + art + ' np-' + rar
        + ' np-v-' + variant
        + (isSparkle ? ' has-sparkle' : '')
        + (className ? ' ' + className : '')
      }
      role="img"
      aria-label={'명패 · ' + name + ' · ' + label}
      data-nameplate-id={id}
      data-nameplate-art={art}
      data-nameplate-rarity={rarity}
      data-nameplate-text={label}
      data-nameplate-len={label.length}
    >
      <span className="np-sheen" aria-hidden="true" />
      <span className="np-inner">
        {art === 'full_gold_crown' && (
          <span className="np-emblem" aria-hidden="true"><i /><i /><i /></span>
        )}
        {art === 'black_gold_ltd' && (
          <>
            <span className="np-rivet np-rivet-l" aria-hidden="true" />
            <span className="np-rivet np-rivet-r" aria-hidden="true" />
          </>
        )}
        <span className="np-label">{label}</span>
      </span>
      <span className="np-edge" aria-hidden="true" />
      {isSparkle && (
        <span className="np-sparkles" aria-hidden="true">
          <i /><i /><i /><i /><i /><i />
        </span>
      )}
    </span>
  );
}
