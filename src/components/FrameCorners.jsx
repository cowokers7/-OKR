import React from 'react';

/**
 * 프레임 4모서리 입체 L자 코너 브래킷 (골드·네온 공용)
 * - 좌우 가장자리를 뚝 자르는 단색 세로 실선 없이, 네 모서리에만 금속 L자 브래킷 + 보석 포인트
 * - 색·크기는 감싸는 컨테이너의 CSS 변수(--fc-grad · --fc-glow · --fc-gem · --fc-size · --fc-thick · --fc-inset)로 결정
 */
export default function FrameCorners() {
  return (
    <span className="frame-corners" aria-hidden="true">
      <i className="fc-corner fc-tl"><b/></i>
      <i className="fc-corner fc-tr"><b/></i>
      <i className="fc-corner fc-bl"><b/></i>
      <i className="fc-corner fc-br"><b/></i>
    </span>
  );
}
