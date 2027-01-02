import React from 'react';
import { BUBBLE_SAMPLE_TEXT } from '../lib/diamonds';

// v76 로비 말풍선 디자인 9종 — 순수 CSS(DOM) · 이미지 0KB
//  · 9종: 클래식 화이트(무료 기본 · 현행 로비 말풍선 그대로) · 소프트 크림 페이퍼 · 쿨 미스트 그레이
//         · 네이비 슬레이트 · 챔피언 스카이 · 샴페인 아이보리 골드 · 다크 차콜 헤어라인
//         · 블랙×골드 리미티드(LEGEND) · 풀 골드 크라운 버블(LEGEND)
//  · 로비(.lobby-quote)는 같은 data-bubble-art 값으로 CSS만 갈아입는다 (클래식은 무변경)
//  · 카드·보관함·확인 모달 미리보기 전용 컴포넌트 (variant: 'card' | 'preview')
//  · 꼬리(.bq-tail) · word-break: keep-all · 2줄 클램프로 줄바꿈·고아 방지

export const BUBBLE_ART_FALLBACK = 'white_classic';

export function bubbleArtOf(item) {
  const valid = item && item.slot === 'bubble' ? item : null;
  return (valid && valid.art) || BUBBLE_ART_FALLBACK;
}

export function bubbleRarityOf(item) {
  return String((item && item.rarity) || 'COMMON').toUpperCase();
}

export default function Bubble({ item, text = '', variant = 'card', className = '' }) {
  const valid = item && item.slot === 'bubble' ? item : null;
  const art = bubbleArtOf(valid);
  const rarity = bubbleRarityOf(valid);
  const rar = rarity.toLowerCase();
  const id = (valid && valid.id) || 'bubble_white_classic';
  const name = (valid && valid.name) || '클래식 화이트';
  const label = String(text || BUBBLE_SAMPLE_TEXT);
  const sparkle = rarity === 'LEGEND';
  return (
    <span
      className={
        'bq bq-v-' + variant + ' bq-' + rar + ' bq-art-' + art
        + (sparkle ? ' has-sparkle' : '')
        + (className ? ' ' + className : '')
      }
      role="img"
      aria-label={'말풍선 · ' + name}
      data-bubble-id={id}
      data-bubble-art={art}
      data-bubble-rarity={rarity}
      data-bubble-text={label}
    >
      {art === 'full_gold_crown' && (
        <span className="bq-emblem" aria-hidden="true"><i /><i /><i /></span>
      )}
      <span className="bq-text">{label}</span>
      {sparkle && (
        <span className="bq-sparkles" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
      )}
      <span className="bq-tail" aria-hidden="true" />
    </span>
  );
}

/** 로비 말풍선 버튼 장식 — LEGEND 스파클 · 풀 골드 크라운 엠블럼 */
export function BubbleLobbyFx({ item }) {
  if (!item || item.slot !== 'bubble') return null;
  const art = bubbleArtOf(item);
  const sparkle = bubbleRarityOf(item) === 'LEGEND';
  if (!sparkle && art !== 'full_gold_crown') return null;
  return (
    <>
      {art === 'full_gold_crown' && (
        <span className="bq-emblem" aria-hidden="true"><i /><i /><i /></span>
      )}
      {sparkle && (
        <span className="bq-sparkles" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
      )}
    </>
  );
}
