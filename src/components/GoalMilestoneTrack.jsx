import React from 'react';
import { IconCheck, IconStar, IconArrowRight } from './V45Icons';
import { fmtMan2 } from '../lib/v45';

// v66 주간·월간 목표 마일스톤 트랙 — 미션 시트의 주간 페이스 / 월간 KR 카드 안에 들어간다.
//  · 가로 프로그레스 바 위에 단계 %(25/50/75/100 · 월간은 +120) · 바 위 원형 체크포인트 · 아래 보상(+50P / +300P · 다이아 10)
//  · 상태: claimed(달성·수령 완료, 초록 체크) · reached(수령 가능, 황금 강조 + 보상함에서 받기) ·
//          next(다음 목표, 진한 파랑 테두리) · locked(잠금, 연회색)
//  · source 'local'(RPC 미적용·타인 미리보기)은 진행률만 보여 주고 보상함 CTA 를 숨긴다.

function IconGem({ size = 9 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6.2 3.2h11.6L22 9 12 21 2 9l4.2-5.8Z" fill="#7DD3FC" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
      <path d="M2 9h20M9.2 3.4 12 9l2.8-5.6M12 9v11.4" fill="none" stroke="#0369A1" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function statusOf(t, source) {
  if (t.status === 'claimed') return 'claimed';
  if (t.status === 'reached') return source === 'local' ? 'claimed' : 'reached';
  return 'locked';
}

export default function GoalMilestoneTrack({ scope = 'week', board = null, source = 'rpc', viewingOther = false, onOpenRewardInbox = null }) {
  if (!board || board.enabled !== true || !Array.isArray(board.tiers) || !board.tiers.length) return null;
  const isWeek = scope === 'week';
  const label = isWeek ? '주간 마일스톤' : '월간 마일스톤';
  const maxTier = Number(board.tiers[board.tiers.length - 1].tier) || 100;
  const target = Number(board.target) || 0;
  const pct = Number(board.pct) || 0;
  const fill = Math.max(0, Math.min(100, (pct / maxTier) * 100));

  const states = board.tiers.map((t) => statusOf(t, source));
  const nextIdx = states.findIndex((s) => s === 'locked');
  const reachedCount = states.filter((s) => s === 'reached').length;
  const allClaimed = states.every((s) => s === 'claimed');
  const aria = label + ' ' + board.tiers.map((t, i) => {
    const s = states[i];
    const st = s === 'claimed' ? (source === 'local' ? '달성' : '수령 완료') : s === 'reached' ? '수령 가능' : (i === nextIdx ? '다음 목표' : '잠금');
    return t.tier + '% ' + st;
  }).join(', ');

  return (
    <div
      className={'v66-ms ' + (isWeek ? 'is-week' : 'is-month')}
      data-v66-ms={scope}
      data-v66-pct={pct}
      data-v66-reached={reachedCount}
      data-v66-source={source}
    >
      <div className="v66-ms-head">
        <span className="v66-ms-name">{label}</span>
        <span className="v66-ms-target">{(isWeek ? '주 목표 ' : '월 목표 ') + fmtMan2(target) + '만'}</span>
        {reachedCount > 0 && !viewingOther && (
          <button type="button" className="v66-ms-cta" data-v66-cta="inbox" onClick={() => (onOpenRewardInbox ? onOpenRewardInbox() : null)}>
            보상함에서 받기<IconArrowRight size={11} />
          </button>
        )}
        {reachedCount === 0 && allClaimed && !viewingOther && (
          <span className="v66-ms-alldone" data-v66-all-done="1"><IconCheck size={11} />모두 받았어요</span>
        )}
      </div>

      <div className="v66-ms-track" role="img" aria-label={aria}>
        <div className="v66-ms-rail" aria-hidden="true"><i style={{ width: fill + '%' }} /></div>
        {board.tiers.map((t, i) => {
          const st = states[i];
          const cls = st === 'locked' && i === nextIdx ? 'next' : st;
          const pos = Math.max(0, Math.min(100, (Number(t.tier) / maxTier) * 100));
          return (
            <div
              key={t.tier}
              className={'v66-ms-stop is-' + cls}
              data-v66-tier={t.tier}
              data-v66-status={cls}
              style={{ left: pos + '%' }}
            >
              <span className="v66-ms-pct">{t.tier}%</span>
              <span className="v66-ms-node" aria-hidden="true">
                {cls === 'claimed' ? <IconCheck size={10} /> : cls === 'reached' ? <IconStar size={10} /> : <i />}
              </span>
              <span className="v66-ms-rw">
                <b>+{t.points}P</b>
                {t.diamonds > 0
                  ? <em className="v66-ms-gem"><IconGem size={9} />+{t.diamonds}</em>
                  : <em className="v66-ms-gem is-empty" aria-hidden="true" />}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** O1 개인 월 목표가 없는 계정(관리자 등) — 단정하고 따뜻한 안내 카드 */
export function MilestoneEmptyNote({ scope = 'week' }) {
  const isWeek = scope === 'week';
  return (
    <div className="v66-ms-empty" data-v66-ms-empty={scope}>
      <span className="v66-ms-empty-tag">{isWeek ? '주간 마일스톤' : '월간 마일스톤'}</span>
      <b>월 목표 설정 후 마일스톤이 열려요</b>
      <span>이번 달 개인 목표가 정해지면 단계마다 보상이 준비돼요.</span>
    </div>
  );
}
