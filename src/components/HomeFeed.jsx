import React from 'react';
import { avatarHeadUrl } from '../lib/avatars';

const WARM_KINDS = { stamp: 1, knowhow: 1, mvp: 1 };

/** 홈 '최근 소식' — 최대 5줄, 얼굴 아바타 + 이름 + 한 줄 소식 + 날짜
 *  v77: 수·목·금 참여 글(동료 인정·한 줄 노하우·이번 주 한마디)은 따뜻한 카드(kind-stamp/knowhow/mvp)로 한 줄 더 보여준다. */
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
          {items.map((it) => {
            const warm = !!WARM_KINDS[it.kind];
            return (
              <li key={it.key} className={'home-feed-row kind-' + it.kind + (warm ? ' is-warm' : '')} style={{ '--avatar-accent': it.accent }}>
                <button type="button" className="home-feed-btn" onClick={() => onSelect && onSelect(it)} aria-label={it.name + ' 미니 프로필 보기'} aria-haspopup="dialog">
                  <span className="home-feed-avatar">
                    <img src={avatarHeadUrl(it.avatarId)} alt="" width="34" height="34" loading="lazy" decoding="async" draggable="false" />
                  </span>
                  <div className="home-feed-main">
                    <div className="home-feed-line">
                      {it.tag && <span className="home-feed-tag">{it.tag}</span>}
                      <b>{it.name}</b>
                      {!warm && <span>{it.emoji} {it.text}</span>}
                    </div>
                    {warm && (
                      <p className="home-feed-quote">
                        <span className="home-feed-qemoji" aria-hidden="true">{it.emoji}</span>
                        <span className="home-feed-qtext">{it.text}</span>
                      </p>
                    )}
                  </div>
                  <time className="home-feed-time" dateTime={it.dateIso}>{it.dateLabel}</time>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="home-feed-empty">아직 새 소식이 없어요. 첫 일지나 칭호 소식이 생기면 여기에 올라와요.</p>
      )}
    </section>
  );
}
