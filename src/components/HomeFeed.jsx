import React from 'react';
import { avatarHeadUrl } from '../lib/avatars';

/** 홈 '최근 소식' — 최대 5줄, 얼굴 아바타 + 이름 + 한 줄 소식 + 날짜 */
export default function HomeFeed({ items = [], onSelect }) {
  return (
    <section className="home-missions home-feed" aria-label="최근 소식">
      <div className="home-missions-head">
        <div>
          <h3>최근 소식</h3>
        </div>
        <span className="home-feed-count">최근 {items.length}건</span>
      </div>
      {items.length ? (
        <ul className="home-feed-list">
          {items.map((it) => (
            <li key={it.key} className={'home-feed-row kind-' + it.kind} style={{ '--avatar-accent': it.accent }}>
              <button type="button" className="home-feed-btn" onClick={() => onSelect && onSelect(it)} aria-label={it.name + ' 미니 프로필 보기'} aria-haspopup="dialog">
                <span className="home-feed-avatar">
                  <img src={avatarHeadUrl(it.avatarId)} alt="" width="34" height="34" loading="lazy" decoding="async" draggable="false" />
                </span>
                <div className="home-feed-main">
                  <div className="home-feed-line">
                    <b>{it.name}</b>
                    <span>{it.emoji} {it.text}</span>
                  </div>
                </div>
                <time className="home-feed-time" dateTime={it.dateIso}>{it.dateLabel}</time>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="home-feed-empty">아직 새 소식이 없어요. 업무일지를 올리거나 칭호를 해금하면 여기에 표시됩니다.</p>
      )}
    </section>
  );
}
