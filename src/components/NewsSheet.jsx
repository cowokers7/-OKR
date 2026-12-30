import React from 'react';
import HomeFeed from './HomeFeed';

/** 📰 소식 전체화면 시트 — 최근 소식 5줄, 줄 탭 시 MemberProfileModal */
export default function NewsSheet({ feed = [], onFeedSelect }) {
  return (
    <div className="news-sheet">
      <p className="news-sheet-lead">팀원들의 최근 업무일지·칭호·시즌 소식이에요. 이름을 누르면 미니 프로필이 열립니다.</p>
      <HomeFeed items={feed} onSelect={onFeedSelect} />
    </div>
  );
}
