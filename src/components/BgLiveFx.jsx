import React from 'react';

// v74 LEGEND 배경 라이브 효과 (시상식 골드 스테이지 · 파리 노을 테라스)
//  · 앞의 5개 <i> 는 v60 기본 레이어(핀조명 스윕 2줄 + 카메라 플래시 3개 / 노을 글로우 + 윤슬 + 도시 불빛 3개)
//  · 뒤에 추가 레이어를 붙여 배경 효과를 강화한다
//    - award: 볼류메트릭 서치라이트 빔 2줄 추가 · 미세 골드 스파클 8개 · 바닥 림 라이트 호흡
//    - paris: 사선 노을 빛내림 3줄 · 상단 석양 광량 변화 · 따뜻한 골드 먼지 입자 8개
//  · 순수 CSS(transform/opacity · mix-blend-mode:screen) · 이미지 0KB

const SPARKS = [0, 1, 2, 3, 4, 5, 6, 7];

export default function BgLiveFx({ live, variant = 'lobby' }) {
  if (!live) return null;
  const isAward = live === 'award';
  return (
    <span className={'bg-live-fx is-' + live + ' bgl-v-' + variant} aria-hidden="true">
      <i /><i /><i /><i /><i />
      {isAward ? (
        <>
          <i className="bgl-beam bgl-beam-3" />
          <i className="bgl-beam bgl-beam-4" />
          {SPARKS.map((n) => <i key={n} className={'bgl-spark bgl-s' + n} />)}
          <i className="bgl-rim" />
        </>
      ) : (
        <>
          <i className="bgl-ray bgl-ray-1" />
          <i className="bgl-ray bgl-ray-2" />
          <i className="bgl-ray bgl-ray-3" />
          <i className="bgl-sunbreath" />
          {SPARKS.map((n) => <i key={n} className={'bgl-mote bgl-m' + n} />)}
        </>
      )}
    </span>
  );
}
