import React from 'react';
import HomeFeed from './HomeFeed';

/** 📰 소식 전체화면 시트 — 최근 소식 5줄, 줄 탭 시 MemberProfileModal */
export default function NewsSheet({ feed = [], onFeedSelect }) {
  return (
    <div className="news-sheet">
      <p className="news-sheet-lead">동료들의 최근 소식이에요. 이름을 누르면 프로필이 열려요.</p>
      <HomeFeed items={feed} onSelect={onFeedSelect} />
    </div>
  );
}
