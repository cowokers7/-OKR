import React from 'react';

/**
 * v19: 깔끔한 단일 둥근 액자 테두리 (골드·네온 공용)
 * - 끊어진 4모서리 L자 브래킷 제거 → border-radius 를 그대로 물려받는 1.5px 둥근 링 하나
 * - 색·두께는 감싸는 컨테이너의 CSS 변수(--fc-grad · --fc-thick)로 결정
 */
export default function FrameCorners() {
  return <span className="frame-ring" aria-hidden="true"/>;
}
