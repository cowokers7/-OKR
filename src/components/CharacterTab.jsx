import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, Check, LogOut } from 'lucide-react';
import AvatarTurntable from './AvatarTurntable';
import SeasonRoadmapModal from './SeasonRoadmapModal';
import TitleDetailModal from './TitleDetailModal';
import AmbientWeatherLayer from './AmbientWeatherLayer';
import TapFxOverlay from './TapFxOverlay';
import Nameplate from './Nameplate';
import { BubbleLobbyFx } from './Bubble';
import BgLiveFx from './BgLiveFx';
import { getAvatar, avatarHeadUrl } from '../lib/avatars';
import { skinFit, fitVars, CHAR_SCALE_TARGET } from '../lib/charScale';
import { formatDiamonds, compactNumber } from '../lib/diamonds';
import { pickCharacterQuote, kstDateOf, LAST_VISIT_KEY } from '../lib/characterQuotes';

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const sum = (list, key) => list.reduce((a, r) => a + n(r[key]), 0);
const uniqueDays = (list) => new Set(list.map((r) => String(r.report_date || '').slice(0, 10)).filter(Boolean)).size;
const score = (value, max) => (value == null || !Number.isFinite(value) ? null : Math.max(40, Math.min(99, Math.round(40 + Math.max(0, value) / max * 59))));

const TIP = {
  돌파력: '마주치면 먼저 활짝 웃고 눈을 맞추며 인사해요. 인사는 짧게 끝내고, 한 분이 끝나면 쉬지 말고 바로 다음 분께 말을 걸어요.',
  마무리: '망설이는 분께는 "저도 그랬어요, 다들 그랬어요, 이렇게 하신 분도 있어요" 순서로 공감한 뒤 가볍게 한 번 더 물어봐요. 확실히 거절하시면 웃으며 마무리하고요.',
  화력: '핵심은 짧고 쉽게 전해요. 첫 출금 안내부터 정기 후원·소식지까지 차분히 챙기고, 다음 단계는 상대가 편하게 고를 수 있게 여지를 남겨요.',
  지구력: '준비물과 동선, 목표를 미리 챙겨 두면 제시간에 바로 시작할 수 있어요. 99℃ 물은 끓지 않아요. 마무리까지 챙겨요.',
  안정감: '거절은 나에 대한 평가가 아니에요. 많이 시도할수록 결과는 확률대로 따라온다는 평균의 법칙을 믿고, 어제의 나보다 한 걸음씩 앞서가요.',
  효율성: '상권·행사장·거리마다 동선 짜는 법이 달라요. 사람 없는 길과 쉬는 시간을 줄이고, 상대 말투와 속도에 맞춰 말하면 같은 시간에 더 많이 통해요.',
};

function tipFor(name, value) {
  if (value == null) return '업무일지에 관련 기록이 쌓이면 이 축이 열려요.';
  if (value >= 90) return '최상위 구간이에요! 지금 페이스를 지키면서 잘 통한 첫 마디는 적어 두고 연습해 봐요.';
  if (value >= 80) return '90점(ACE)까지 조금만 더 올리면 돼요. ' + TIP[name];
  return TIP[name];
}

function statsFor(list) {
  const contacts = sum(list, 'contacts'), closes = sum(list, 'closes'), hours = sum(list, 'field_hours');
  const devRows = list.filter((r) => Number(r.development_amount) < 100);
  const devSales = sum(devRows, 'sales');
  const dev = devRows.reduce((a, r) => a + n(r.development_amount), 0);
  const days = uniqueDays(list);
  const positive = new Set(list.filter((r) => n(r.sales) > 0).map((r) => String(r.report_date || '').slice(0, 10))).size;
  const perHour = hours > 0 ? contacts / hours : null;
  const closeRate = contacts > 0 ? closes / contacts : null;
  const perSale = devSales > 0 ? dev / devSales : null;
  const perHourDev = hours > 0 ? dev / hours : null;
  const zeroDef = days > 0 ? positive / days : null;
  const rows = [
    {
      name: '돌파력',
      value: perHour != null ? score(perHour, 8) : null,
      detail: perHour != null ? '시간당 ' + perHour.toFixed(1) + '명' : '아직 첫 기록 전',
      actual: perHour != null ? '시간당 컨택 ' + perHour.toFixed(1) + '명 (컨택 ' + contacts.toLocaleString('ko-KR') + ' · 필드 ' + hours.toFixed(1) + '시간)' : '아직 첫 기록 전',
      formula: '40 + min(시간당 컨택 ÷ 8, 1) × 59',
      tip: tipFor('돌파력', perHour != null ? score(perHour, 8) : null),
    },
    {
      name: '마무리',
      value: closeRate != null ? score(closeRate, 0.5) : null,
      detail: closeRate != null ? '클로즈율 ' + (closeRate * 100).toFixed(1) + '%' : '아직 첫 기록 전',
      actual: closeRate != null ? '클로즈율 ' + (closeRate * 100).toFixed(1) + '% (클로즈 ' + closes.toLocaleString('ko-KR') + ' / 컨택 ' + contacts.toLocaleString('ko-KR') + ')' : '아직 첫 기록 전',
      formula: '40 + min(클로즈율 ÷ 50%, 1) × 59',
      tip: tipFor('마무리', closeRate != null ? score(closeRate, 0.5) : null),
    },
    {
      name: '화력',
      value: perSale != null ? score(perSale, 2.5) : null,
      detail: perSale != null ? '건당 ' + Math.round(perSale * 10000).toLocaleString('ko-KR') + '원' : '아직 첫 기록 전',
      actual: perSale != null ? '건당 평균 개발액 ' + Math.round(perSale * 10000).toLocaleString('ko-KR') + '원 (세일즈 ' + devSales.toLocaleString('ko-KR') + '건 · 개발 ' + dev.toFixed(1) + '만원)' : '아직 첫 기록 전',
      formula: '40 + min(건당 개발액 ÷ 2.5만원, 1) × 59',
      tip: tipFor('화력', perSale != null ? score(perSale, 2.5) : null),
    },
    {
      name: '지구력',
      value: days > 0 ? Math.min(99, Math.round(40 + Math.min(80, hours) / 80 * 35 + Math.min(20, days) / 20 * 24)) : null,
      detail: days > 0 ? hours.toFixed(1) + '시간 · ' + days + '일' : '아직 첫 기록 전',
      actual: days > 0 ? '필드 ' + hours.toFixed(1) + '시간 · 출근 ' + days + '일' : '아직 첫 기록 전',
      formula: '40 + min(시간 ÷ 80, 1) × 35 + min(출근일 ÷ 20, 1) × 24',
      tip: tipFor('지구력', days > 0 ? Math.min(99, Math.round(40 + Math.min(80, hours) / 80 * 35 + Math.min(20, days) / 20 * 24)) : null),
    },
    {
      name: '안정감',
      value: zeroDef != null ? score(zeroDef, 1) : null,
      detail: zeroDef != null ? '제로 방어 ' + (zeroDef * 100).toFixed(0) + '%' : '아직 첫 기록 전',
      actual: zeroDef != null ? '제로 방어 ' + (zeroDef * 100).toFixed(0) + '% (세일즈 있는 날 ' + positive + ' / 출근 ' + days + '일)' : '아직 첫 기록 전',
      formula: '40 + min(제로 방어율 ÷ 100%, 1) × 59',
      tip: tipFor('안정감', zeroDef != null ? score(zeroDef, 1) : null),
    },
    {
      name: '효율성',
      value: perHourDev != null ? score(perHourDev, 10) : null,
      detail: perHourDev != null ? '시간당 ' + Math.round(perHourDev * 10000).toLocaleString('ko-KR') + '원' : '아직 첫 기록 전',
      actual: perHourDev != null ? '시간당 개발액 ' + Math.round(perHourDev * 10000).toLocaleString('ko-KR') + '원 (개발 ' + dev.toFixed(1) + '만원 ÷ ' + hours.toFixed(1) + '시간)' : '아직 첫 기록 전',
      formula: '40 + min(시간당 개발액 ÷ 10만원, 1) × 59',
      tip: tipFor('효율성', perHourDev != null ? score(perHourDev, 10) : null),
    },
  ];
  rows.forEach((r) => { r.tip = tipFor(r.name, r.value); });
  return rows;
}

function tierOf(v) { return v == null ? '' : v >= 90 ? 'ace' : v >= 80 ? 'platinum' : v >= 70 ? 'gold' : v >= 55 ? 'silver' : 'bronze'; }

const suffix = (id, prefix) => String(id || '').replace(new RegExp('^' + prefix + '_'), '');
// 아레나 배경 → 하단 글래스·레일·알약 색감 톤 (blue 기본 로열 블루 · gold VIP 골드 · warm 노을/용암/불꽃 · cool 사이버/얼음/우주/스타디움/비)
const ARENA_TONES = {
  default: 'blue', studio_royal: 'blue', ivory_lounge: 'blue', cherry_blossom: 'blue',
  seongsu_cafe: 'blue', hangang_sunset: 'blue', paris_terrace: 'blue',
  seoul_rooftop: 'cool', award_stage: 'gold',
};
// v60 LEGEND 배경 미세 라이브 모션 (시상식 핀조명·카메라 플래시 / 파리 노을 윤슬)
const BG_LIVE = { bg_award_stage: 'award', bg_paris_terrace: 'paris' };

/** FIFA/FC25 스타일 발광 육각형 레이더 차트 (25/50/75/100 격자 · 6축 꼭짓점 클릭) */
function HexRadar({ stats, activeIndex, onSelect }) {
  const CX = 152, CY = 140, R = 82;
  const angleOf = (i) => (-90 + i * 60) * Math.PI / 180;
  const pointOf = (i, r) => {
    const a = angleOf(i);
    return [CX + Math.cos(a) * r, CY + Math.sin(a) * r];
  };
  const ring = (pct) => stats.map((_, i) => pointOf(i, R * pct / 100).map((v) => v.toFixed(1)).join(',')).join(' ');
  const dataPoints = stats.map((s, i) => pointOf(i, Math.max(0, Math.min(100, s.value ?? 0)) / 100 * R));
  const dataStr = dataPoints.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  return (
    <svg className="hex-radar" viewBox="0 0 304 292" role="img" aria-label="6축 스탯 육각형 레이더 차트">
      <defs>
        <linearGradient id="hexFill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#0EA5E9" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id="hexStroke" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      {[25, 50, 75, 100].map((pct) => (
        <polygon key={pct} className={'hex-ring' + (pct === 100 ? ' hex-ring-outer' : '')} points={ring(pct)} />
      ))}
      {stats.map((s, i) => {
        const [x, y] = pointOf(i, R);
        return <line key={s.name} className={'hex-axis' + (i === activeIndex ? ' is-active' : '')} x1={CX} y1={CY} x2={x} y2={y} />;
      })}
      <polygon className="hex-data" points={dataStr} fill="url(#hexFill)" stroke="url(#hexStroke)" />
      {stats.map((s, i) => {
        const [px, py] = dataPoints[i];
        const [lx, ly] = pointOf(i, R + 26);
        const a = angleOf(i);
        const cos = Math.cos(a);
        const anchor = Math.abs(cos) < 0.3 ? 'middle' : cos > 0 ? 'start' : 'end';
        const active = i === activeIndex;
        return (
          <g key={s.name}>
            <circle
              className={'hex-vertex' + (active ? ' is-active' : '') + (s.value == null ? ' is-empty' : '')}
              cx={px} cy={py} r={active ? 6.5 : 4.5}
              role="button" tabIndex={0}
              aria-label={s.name + ' ' + (s.value ?? '아직 기록 없음')}
              onClick={() => onSelect(i)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(i); } }}
            />
            <g className={'hex-label' + (active ? ' is-active' : '')} onClick={() => onSelect(i)} role="presentation">
              <text x={lx} y={ly - 2} textAnchor={anchor}>{s.name}</text>
              <text className="hex-label-score" x={lx} y={ly + 13} textAnchor={anchor}>{s.value == null ? '—' : s.value}</text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

export default function CharacterTab({
  canBrowse, profileName, members, selectedMemberId, onSelectMember,
  titles, representative, ovr, rows, avatarId, isSelf, onPickAvatar, onOpenTitleBook,
  monthlyProgress, weeklyGoalProgress, onOpenGoalBasis, equipped,
  selectedGrowthMonth, availableMonths, onSelectMonth, memberName, diamondBalance,
  nameplateText = '',
  // v75: 명패 꾹 눌러서 이동 — 저장된 위치(%) 와 저장 핸들러 (본인 로비에서만 편집)
  nameplatePos = null, onSaveNameplatePos,
  seasonStats, isAdmin = false, isTeamLeader = false,
  pointsReady = false, pointSettings, titleRewards, claimedKeys, baselineIds,
  todayMonth = '', onClaimTitle, claimBusy, onEquipTitle,
  // v3 메인 로비 크롬
  pointBalance = 0, pointsLoading = false, missionBadge = 0,
  rewardInboxBadge = 0, onOpenRewardInbox,
  // v65: 관리자 전용 미처리 주문(status='paid') 건수 — 로비 스토어 버튼 빨간 배지
  storeOrderBadge = 0,
  onOpenPoints, onOpenDiamonds, onOpenStore, onOpenMissions, onOpenNews, onOpenOkr, onOpenAdmin, onOpenUpload,
  onOpenCloset, onOpenWeekly, onSignOut,
  // 💬 실데이터 말풍선용 (본인 화면에서만 사용)
  hasTodayReport = true, yesterdaySales = 0, todayKst = '', noticeVisible = false,
  // 🎓 v46 튜토리얼 미션 훅 (본인 로비에서만 동작 · 서버 기록은 main.jsx 가 처리)
  onTutorialRotate, onTutorialStats, onTutorialQuotes,
  // v48 연속 가이드: main 이 시트를 강제로 닫을 때 쓰는 신호 + 말풍선 3탭 진행 카운터
  closeSignal = 0, onTutorialQuoteProgress, quoteTapOnly = false,
  // v57: Lv.100 오버레벨 보너스 상자 (이번 시즌 열어 둔 상자 수 · 열기 핸들러)
  overlevelClaimed = 0, overlevelBusy = false, onClaimOverlevel,
}) {
  const avatar = getAvatar(avatarId);
  const [memberSheet, setMemberSheet] = useState(false);
  const [statSheet, setStatSheet] = useState(false);
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [titleOpen, setTitleOpen] = useState(false);
  const [activeStat, setActiveStat] = useState(0);
  const [query, setQuery] = useState('');
  const ss = seasonStats || { seasonLabel: '2027 Q1', shortLabel: 'Q1', xp: 0, level: 1, currentInLevel: 0, stepXp: 175, progressPct: 0, maxed: false, maxLevelEver: 1 };
  // v49: 재방문(3일 이상 미접속) 첫인사 — 마지막 접속일은 KST 날짜로 localStorage 에 남긴다
  const returningRef = useRef(null);
  if (returningRef.current === null) {
    let rd = 0;
    try {
      if (isSelf) {
        const t = todayKst || kstDateOf(new Date());
        const last = localStorage.getItem(LAST_VISIT_KEY) || '';
        if (/^\d{4}-\d{2}-\d{2}$/.test(last) && last < t) {
          const diff = Math.round((Date.parse(t + 'T00:00:00Z') - Date.parse(last + 'T00:00:00Z')) / 86400000);
          if (diff >= 3) rd = diff;
        }
        localStorage.setItem(LAST_VISIT_KEY, t);
      }
    } catch { rd = 0; }
    returningRef.current = rd;
  }
  const returningDays = returningRef.current;

  const selected = members.find((m) => m.id === selectedMemberId) || null;
  const displayName = (selected && selected.name) || memberName || profileName || 'PLAYER';
  const stats = useMemo(() => statsFor(rows || []), [rows]);
  const topStat = useMemo(() => stats.filter((s) => s.value !== null).sort((a, b) => b.value - a.value)[0] || null, [stats]);
  const unlockedTitles = useMemo(() => (titles || []).filter((t) => t.unlocked), [titles]);
  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members || [];
    return (members || []).filter((m) => [m.name, m.teamName].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [members, query]);

  // 일반 팀원이 '다른 팀원'을 볼 때는 공개 프로필 모드 — 캐릭터·칭호·시즌 레벨만 노출 (매출 금액·산출 근거·스탯 시트 숨김)
  const publicMode = !isSelf && !isAdmin && !isTeamLeader;

  const mp = monthlyProgress || {};
  const wp = weeklyGoalProgress;
  // v42 #6: 기준 월을 명시한다 — 1/1 에도 작년 12월 실적이 '월간 목표'로 보이던 혼동 방지
  const gaugeMonth = (() => { const m = /^(\d{4})-(\d{2})/.exec(String(selectedGrowthMonth || '')); return m ? Number(m[2]) + '월' : ''; })();
  const monthlyGaugeLabel = gaugeMonth ? gaugeMonth + ' 목표' : '월간 목표';
  const weeklyGaugeLabel = gaugeMonth ? gaugeMonth + ' 주간' : '주간 목표';
  const bgItem = equipped?.bg || null;
  const bgImage = bgItem && bgItem.image ? bgItem.image : '';
  const skin = equipped?.skin || null;
  // v20: 360° 시트가 준비된 스킨(shiba·panda·fox 30벌)은 진짜 360° 턴테이블로 렌더링
  const skinSheet360 = skin && skin.hasSheet360 && skin.sheetUrl ? skin.sheetUrl : '';
  const [skinBounce, setSkinBounce] = useState(false);
  const skinBounceTimerRef = useRef(0);
  useEffect(() => () => { if (skinBounceTimerRef.current) window.clearTimeout(skinBounceTimerRef.current); }, []);
  // v60: 오라·동반자 렌더 제거 — 배경(LEGEND 미세 모션) + 날씨효과(AmbientWeatherLayer) + 절제된 탭 이펙트(TapFxOverlay)
  const focusEquipped = {
    bg: suffix(bgItem?.id || 'bg_default', 'bg'),
  };
  const ambientItem = (equipped && equipped.ambient) || null;
  const tapFxItem = (equipped && equipped.tap_fx) || null;
  const nameplateItem = (equipped && equipped.nameplate) || null;
  const nameplateFallback = (selected && selected.teamName) || displayName || 'CHAMPIONS';
  // v76: 로비 말풍선 디자인 9종 — 장착 말풍선이 없으면 클래식 화이트(현행 그대로)
  const bubbleItem = (equipped && equipped.bubble && equipped.bubble.slot === 'bubble') ? equipped.bubble : null;
  const bubbleArt = (bubbleItem && bubbleItem.art) || 'white_classic';
  const bubbleId = (bubbleItem && bubbleItem.id) || 'bubble_white_classic';
  const bubbleRarity = String((bubbleItem && bubbleItem.rarity) || 'COMMON').toUpperCase();
  const bgLive = (bgItem && BG_LIVE[bgItem.id]) || '';
  const arenaTone = ARENA_TONES[suffix(bgItem?.id || 'bg_default', 'bg')] || 'blue';

  const rookieTitle = {
    id: 'rookie_player', name: '루키 플레이어', icon: '🌱', emoji: '🌱', scope: 'lifetime', rarity: 'NORMAL', tier: 'normal',
    condition: '아직 대표 칭호가 없어요', flavor: '첫 칭호가 아직 비어 있어요. 하나만 해금하면 이 자리에 걸려요.',
    unlocked: false, progress: 0, hint: '칭호 도감에서 도전할 칭호를 확인해 보세요.',
  };
  const detailTitle = representative || rookieTitle;
  const activeStatObj = stats[activeStat] || stats[0];

  // ===== 💬 10종 캐릭터 성격별 1줄 로비 말풍선 + 실데이터 연동 =====
  // v44: 하루 1회·3.6초 자동 숨김 제거 → 로비 진입 순간부터 상시 표시, 7.5초마다 부드럽게 다음 대사로 순환.
  const quoteTodayKst = todayKst || kstDateOf(new Date());
  const QUOTE_ROTATE_MS = 7500;
  const [quote, setQuote] = useState(null);
  const [quoteLeaving, setQuoteLeaving] = useState(false);
  const [quoteAutoNonce, setQuoteAutoNonce] = useState(0);
  const [docHidden, setDocHidden] = useState(() => (typeof document !== 'undefined' ? !!document.hidden : false));
  const [lobbyDragging, setLobbyDragging] = useState(false);
  const quoteSeqRef = useRef(0);
  const quoteLastIdRef = useRef('');
  const quoteLeaveRef = useRef(0);
  const quoteSwapRef = useRef(0);
  const clearQuoteTimers = useCallback(() => {
    if (quoteLeaveRef.current) { clearTimeout(quoteLeaveRef.current); quoteLeaveRef.current = 0; }
    if (quoteSwapRef.current) { clearTimeout(quoteSwapRef.current); quoteSwapRef.current = 0; }
  }, []);
  // v50: 미션 배지(확인할 미션)와 보상함 배지(받을 보상)를 분리해 말풍선 문구·이동을 정확히 연결한다
  const makeQuote = useCallback((previousId, seed) => {
    const monthlyPct = (isSelf && selectedGrowthMonth && String(selectedGrowthMonth) === quoteTodayKst.slice(0, 7))
      ? Number(mp.ratePercent) : null;
    return pickCharacterQuote({
      avatarId: avatar.id,
      isSelf: !!isSelf,
      now: new Date(),
      missionBadge: Number(missionBadge) || 0,
      rewardInboxBadge: Number(rewardInboxBadge) || 0,
      hasTodayReport: !!hasTodayReport,
      yesterdaySales: Number(yesterdaySales) || 0,
      monthlyRatePercent: Number.isFinite(monthlyPct) ? monthlyPct : null,
      memberName: isSelf ? (profileName || '') : '',
      returningDays: isSelf ? returningDays : 0,
      previousId: previousId || '',
      seed,
    });
  }, [avatar.id, isSelf, selectedGrowthMonth, quoteTodayKst, mp.ratePercent, missionBadge, rewardInboxBadge, hasTodayReport, yesterdaySales, profileName, returningDays]);
  const showQuote = useCallback((opts = {}) => {
    clearQuoteTimers();
    const prev = opts.fresh ? '' : quoteLastIdRef.current;
    const seq = ++quoteSeqRef.current;
    const q = makeQuote(prev, opts.seed != null ? opts.seed : seq);
    if (!q) return;
    quoteLastIdRef.current = q.id;
    setQuote({ ...q, key: seq });
    setQuoteLeaving(false);
  }, [makeQuote, clearQuoteTimers]);
  const showQuoteRef = useRef(showQuote);
  useEffect(() => { showQuoteRef.current = showQuote; }, [showQuote]);
  const noticeVisibleRef = useRef(noticeVisible);
  useEffect(() => { noticeVisibleRef.current = noticeVisible; }, [noticeVisible]);
  // v44: 로비 진입·캐릭터/팀원 전환 즉시 말풍선 표시 (상시 노출 · localStorage 날짜 제한 없음)
  useEffect(() => {
    quoteLastIdRef.current = '';
    showQuoteRef.current({ seed: Math.floor(Date.now() / 86400000), fresh: true });
  }, [avatar.id, selectedMemberId, isSelf]);
  // v44: 탭이 백그라운드(document.hidden)로 가면 자동 순환 일시정지
  useEffect(() => {
    const onVis = () => setDocHidden(!!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    onVis();
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => () => clearQuoteTimers(), [clearQuoteTimers]);
  // v44: 다음 대사로 전환 — 즉시(탭) 또는 페이드아웃 뒤 교체(자동). prefers-reduced-motion 이면 애니메이션 없이 바로 교체.
  const prefersReducedMotion = () => {
    try { return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  };
  const advanceQuote = useCallback((immediate = false) => {
    clearQuoteTimers();
    if (immediate || prefersReducedMotion()) { showQuoteRef.current({}); return; }
    setQuoteLeaving(true);
    quoteSwapRef.current = setTimeout(() => { quoteSwapRef.current = 0; showQuoteRef.current({}); }, 220);
  }, [clearQuoteTimers]);
  const advanceQuoteRef = useRef(advanceQuote);
  useEffect(() => { advanceQuoteRef.current = advanceQuote; }, [advanceQuote]);

  // ===== v17: 로비 4모서리 프레임 코너 브래킷 — 상단 HUD·하단 도크 안쪽 세이프 존에 실측 배치 =====
  // 화면 귀퉁이(top/bottom 0)에 붙어 HUD 알약·하단 목표 카드와 겹치던 문제 수정.
  // --lobby-top-safe = 상단 HUD bottom + 여백, --lobby-bottom-safe = 하단 도크 높이 + 여백.
  // CSS 쪽에서 + env(safe-area-inset-*) 을 더하므로 실측값에서 safe-area 를 빼 둔다.
  // v44: 말풍선(.lobby-quote)·알림 토스트(.notice-bar)가 떠 있으면 항상 그 아래로 프레임 상단을 내린다.
  const npRemeasureRef = useRef(null); // v75: 말풍선 위치가 갱신될 때 명패 안전 클램프를 다시 계산
  const lobbyRootRef = useRef(null);
  const lobbyTopRef = useRef(null);
  const lobbyBottomRef = useRef(null);
  // v62 ⑩: 말풍선을 타이(호랑이) 기준 키로 커진 캐릭터의 '귀 위 가까이'로 내려 앉힌다.
  //   꼬리 끝(말풍선 아래로 약 9px) 과 귀 꼭대기(발바닥 기준선 v61 정규화 top 0.29742) 사이 여백 = 18px (16~24px 밴드)
  //   · 화면 폭·높이·safe-area 가 달라도 char-avatar-wrap 실측 + CHAR_SCALE_TARGET.top 로 계산한다
  //   · 측정은 페인트 전(useLayoutEffect)에 끝내 말풍선이 먼저 그려졌다 내려오는 점프 0
  useLayoutEffect(() => {
    const root = lobbyRootRef.current;
    const topEl = lobbyTopRef.current;
    const bottomEl = lobbyBottomRef.current;
    if (!root || !topEl || !bottomEl) return undefined;
    const GAP = 9;
    const QUOTE_EAR_GAP = 18;
    const QUOTE_TAIL_PX = 9;
    const measure = () => {
      const rootRect = root.getBoundingClientRect();
      if (!rootRect.height) return;
      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';
      root.appendChild(probe);
      const pcs = getComputedStyle(probe);
      const sat = parseFloat(pcs.paddingTop) || 0;
      const sab = parseFloat(pcs.paddingBottom) || 0;
      probe.remove();
      const topRect = topEl.getBoundingClientRect();
      const bottomRect = bottomEl.getBoundingClientRect();
      let topSafe = topRect.bottom - rootRect.top - sat;
      // v44: 말풍선이 상시 떠 있으므로 폭·위치와 상관없이 항상 프레임 상단을 말풍선 아래로 내린다
      //      (상단 HUD 알약 · 말풍선 · 4변 둥근 프레임 · 캐릭터 머리가 서로 겹치지 않게)
      //      등장/전환 애니메이션(translate·scale)에 흔들리지 않도록 변환 전 레이아웃 좌표(offsetTop/Height)로 잰다.
      const bubbleEl = root.querySelector('.lobby-quote');
      const wrapEl = root.querySelector('.char-avatar-wrap');
      if (bubbleEl) {
        const bh = bubbleEl.offsetHeight;
        const hudBottom = topRect.bottom - rootRect.top;
        if (wrapEl && bh > 0) {
          const wr = wrapEl.getBoundingClientRect();
          const earTop = wr.top - rootRect.top + CHAR_SCALE_TARGET.top * wr.height;
          const want = Math.round(earTop - QUOTE_EAR_GAP - QUOTE_TAIL_PX - bh);
          const minTop = Math.round(hudBottom + 6);
          root.style.setProperty('--lobby-quote-top', Math.max(minTop, want) + 'px');
        }
        if (bh > 0) topSafe = Math.max(topSafe, bubbleEl.offsetTop + bh - sat);
      } else {
        const noticeEl = root.parentElement && root.parentElement.querySelector('.notice-bar');
        if (noticeEl) {
          const nr = noticeEl.getBoundingClientRect();
          if (nr.height > 0) topSafe = Math.max(topSafe, nr.bottom - rootRect.top - sat);
        }
      }
      const bottomSafe = rootRect.bottom - bottomRect.top - sab;
      root.style.setProperty('--lobby-top-safe', Math.round(topSafe + GAP) + 'px');
      root.style.setProperty('--lobby-bottom-safe', Math.round(bottomSafe + GAP) + 'px');
      if (npRemeasureRef.current) npRemeasureRef.current(); // v75: 말풍선이 옮겨간 뒤 명패 클램프 재계산
    };
    measure();
    const raf = requestAnimationFrame(measure);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) { ro.observe(root); ro.observe(topEl); ro.observe(bottomEl); const wrapEl = root.querySelector('.char-avatar-wrap'); if (wrapEl) ro.observe(wrapEl); }
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [quote && quote.key, noticeVisible, publicMode, isSelf, selectedMemberId, avatarId]);
  // ===== v75: 명패 꾹 눌러서(450ms) 이동 모드 + 드래그 위치 저장 =====
  //  · 본인 로비(publicMode false)에서만 편집 · 타인 로비는 저장된 위치 읽기 전용
  //  · 상단 HUD 아래 · 하단 도크 위 · 좌우 화면 안쪽 + 레일 버튼·말풍선 장애물을 피해 안전 클램프
  const NP_LONG_PRESS_MS = 450;
  const [npEditing, setNpEditing] = useState(false);
  const [npToast, setNpToast] = useState('');
  const npToastTimerRef = useRef(0);
  const [npDragPos, setNpDragPos] = useState(null);
  const [npBox, setNpBox] = useState(null);
  const npLayerRef = useRef(null);
  const npBoxRef = useRef(null);
  const npDragPosRef = useRef(null);
  const npEditingRef = useRef(false);
  const npPressRef = useRef(null);
  const npEditable = !!(isSelf && !publicMode && nameplateItem && typeof onSaveNameplatePos === 'function');
  const npHasCustomPos = !!(nameplatePos && nameplatePos.x != null && nameplatePos.y != null);

  const measureNpSafe = useCallback(() => {
    const root = lobbyRootRef.current;
    const layer = npLayerRef.current;
    if (!root || !layer) return;
    const rr = root.getBoundingClientRect();
    if (!rr.width || !rr.height) return;
    const topEl = lobbyTopRef.current;
    const bottomEl = lobbyBottomRef.current;
    let topBound = (topEl ? topEl.getBoundingClientRect().bottom - rr.top : 0) + 8;
    let bottomBound = (bottomEl ? bottomEl.getBoundingClientRect().top - rr.top : rr.height) - 8;
    const halfW = (layer.offsetWidth || 0) / 2;
    const halfH = (layer.offsetHeight || 0) / 2;
    const side = 8;
    let minX = side + halfW;
    let maxX = rr.width - side - halfW;
    if (minX > maxX) { minX = rr.width / 2; maxX = minX; }
    let minY = topBound + halfH;
    let maxY = bottomBound - halfH;
    if (minY > maxY) { minY = (topBound + bottomBound) / 2; maxY = minY; }
    const box = { W: rr.width, H: rr.height, minX, maxX, minY, maxY, topBound, bottomBound, halfW, halfH };
    npBoxRef.current = box;
    setNpBox(box);
  }, []);
  // 장애물 — 좌우 레일 버튼 + 말풍선(버튼): 명패가 버튼 뒤에 숨지 않게 밀어낸다 (말풍선은 문구마다 크기가 바뀌어 매번 현재 DOM 기준으로 잰다)
  useEffect(() => {
    npRemeasureRef.current = () => { measureNpSafe(); setNpBox((b) => (b ? { ...b } : b)); };
    return () => { npRemeasureRef.current = null; };
  }, [measureNpSafe]);
  // 장애물 — 좌우 레일 버튼: 명패가 버튼 뒤에 숨지 않게 밀어낸다 (말풍선 z24 보다 명패가 위(z25)라 말풍선은 장애물에서 뺀다)
  const collectNpObstacles = useCallback(() => {
    const root = lobbyRootRef.current;
    const out = [];
    if (!root) return out;
    const rr = root.getBoundingClientRect();
    root.querySelectorAll('.lobby-rail .lobby-rail-btn').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push({ left: r.left - rr.left, right: r.right - rr.left, top: r.top - rr.top, bottom: r.bottom - rr.top });
    });
    return out;
  }, []);
  const resolveNpPos = useCallback((px, py) => {
    const b = npBoxRef.current;
    if (!b) return { x: px, y: py };
    const clampX = (v) => Math.max(b.minX, Math.min(b.maxX, v));
    const clampY = (v) => Math.max(b.minY, Math.min(b.maxY, v));
    const cx = clampX(px), cy = clampY(py);
    const PAD = 5;
    // 장애물에 명패 반지름+여백을 부풀린 '중심 금지 영역' — 이 안에 중심이 들어가면 버튼과 겹친다
    const forb = collectNpObstacles().map((ob) => ({
      l: ob.left - PAD - b.halfW, r: ob.right + PAD + b.halfW,
      t: ob.top - PAD - b.halfH, b: ob.bottom + PAD + b.halfH,
    }));
    const hits = (x, y) => {
      for (const f of forb) { if (x > f.l && x < f.r && y > f.t && y < f.b) return true; }
      return false;
    };
    if (!hits(cx, cy)) return { x: cx, y: cy };
    // 가장 가까운 겹침 없는 자리: 금지 영역 경계·화면 한계 격자에서 최단 거리 후보를 고른다 (결정적)
    const xsSet = new Set([cx, b.minX, b.maxX]);
    const ysSet = new Set([cy, b.minY, b.maxY]);
    for (const f of forb) {
      [f.l, f.r].forEach((v) => { const c = clampX(v); if (Math.abs(c - v) < 0.01) xsSet.add(c); });
      [f.t, f.b].forEach((v) => { const c = clampY(v); if (Math.abs(c - v) < 0.01) ysSet.add(c); });
    }
    const xs = [...xsSet], ys = [...ysSet];
    let best = null, bestD = Infinity;
    for (const x of xs) for (const y of ys) {
      if (hits(x, y)) continue;
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (d < bestD) { bestD = d; best = { x, y }; }
    }
    return best || { x: cx, y: cy };
  }, [collectNpObstacles]);
  useLayoutEffect(() => {
    if (!nameplateItem) return;
    measureNpSafe();
  }, [nameplateItem && nameplateItem.id, nameplateText, nameplatePos && nameplatePos.x, nameplatePos && nameplatePos.y, npEditing, quote && quote.key, measureNpSafe]);
  useEffect(() => {
    if (!nameplateItem) return undefined;
    let raf = 0;
    const run = () => { if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(measureNpSafe); };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(run) : null;
    if (ro) { if (lobbyRootRef.current) ro.observe(lobbyRootRef.current); if (npLayerRef.current) ro.observe(npLayerRef.current); }
    window.addEventListener('resize', run);
    return () => { if (raf) cancelAnimationFrame(raf); if (ro) ro.disconnect(); window.removeEventListener('resize', run); };
  }, [nameplateItem && nameplateItem.id, measureNpSafe]);
  useEffect(() => () => { const p = npPressRef.current; if (p && p.timer) clearTimeout(p.timer); if (npToastTimerRef.current) clearTimeout(npToastTimerRef.current); }, []);
  // v75.1: 저장 확인 토스트 — 말풍선을 가리지 않도록 상단 알림(notice)과 별개로 로비 안에 잠깐 띄운다
  const showNpToast = useCallback((text) => {
    setNpToast(text);
    if (npToastTimerRef.current) clearTimeout(npToastTimerRef.current);
    npToastTimerRef.current = setTimeout(() => setNpToast(''), 1600);
  }, []);

  const npStopPress = useCallback(() => {
    const p = npPressRef.current;
    if (p && p.timer) clearTimeout(p.timer);
    npPressRef.current = null;
  }, []);
  const npSetDrag = useCallback((pos) => {
    npDragPosRef.current = pos;
    setNpDragPos(pos);
  }, []);
  const npExitEditing = useCallback(() => {
    npEditingRef.current = false;
    setNpEditing(false);
    npSetDrag(null);
  }, [npSetDrag]);
  const npCenterPx = useCallback(() => {
    const root = lobbyRootRef.current, layer = npLayerRef.current;
    if (!root || !layer) return null;
    const rr = root.getBoundingClientRect();
    const lr = layer.getBoundingClientRect();
    if (!lr.width || !lr.height) return null;
    return { x: lr.left + lr.width / 2 - rr.left, y: lr.top + lr.height / 2 - rr.top };
  }, []);
  const npStartDrag = useCallback((pointerId, clientX, clientY) => {
    const root = lobbyRootRef.current, layer = npLayerRef.current;
    if (!root || !layer) return;
    const rr = root.getBoundingClientRect();
    const c = npCenterPx();
    if (!c) return;
    try { if (layer.setPointerCapture) layer.setPointerCapture(pointerId); } catch { /* noop */ }
    const press = npPressRef.current || {};
    press.pointerId = pointerId;
    press.dragging = true;
    press.offsetX = c.x - (clientX - rr.left);
    press.offsetY = c.y - (clientY - rr.top);
    npPressRef.current = press;
    npEditingRef.current = true;
    setNpEditing(true);
    npSetDrag(resolveNpPos(c.x, c.y));
    try { if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(20); } catch { /* noop */ }
  }, [npCenterPx, npSetDrag, resolveNpPos]);
  const onNpPointerDown = (e) => {
    if (!npEditable) return;
    if (npEditingRef.current) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      npStartDrag(e.pointerId, e.clientX, e.clientY);
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    npStopPress();
    const press = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, timer: 0, dragging: false, offsetX: 0, offsetY: 0 };
    const pointerId = e.pointerId;
    press.timer = setTimeout(() => {
      const p = npPressRef.current;
      if (!p || p.pointerId !== pointerId || p.dragging) return;
      p.timer = 0;
      if (Math.hypot(p.lastX - p.startX, p.lastY - p.startY) >= 10) { npPressRef.current = null; return; }
      npStartDrag(p.pointerId, p.lastX, p.lastY);
    }, NP_LONG_PRESS_MS);
    npPressRef.current = press;
  };
  const onNpPointerMove = (e) => {
    const p = npPressRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    if (!p.dragging) {
      p.lastX = e.clientX; p.lastY = e.clientY;
      if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) >= 10) npStopPress();
      return;
    }
    const root = lobbyRootRef.current;
    if (!root) return;
    if (e.cancelable) e.preventDefault();
    const rr = root.getBoundingClientRect();
    npSetDrag(resolveNpPos(e.clientX - rr.left + p.offsetX, e.clientY - rr.top + p.offsetY));
  };
  const onNpPointerUp = (e) => {
    const p = npPressRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    const wasDragging = !!p.dragging;
    if (p.timer) clearTimeout(p.timer);
    npPressRef.current = null;
    const layer = npLayerRef.current;
    try { if (wasDragging && layer && layer.releasePointerCapture) layer.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    if (!wasDragging) return;
    const b = npBoxRef.current;
    const cur = npDragPosRef.current;
    // v75.1: 손을 떼는 순간(pointerup) 편집 모드를 바로 끝낸다 — 점선 가이드·안내 알약이 사라지고 말풍선이 돌아온다
    npExitEditing();
    if (b && cur && typeof onSaveNameplatePos === 'function') {
      const xPct = Math.round(Math.max(0, Math.min(100, (cur.x / b.W) * 100)) * 100) / 100;
      const yPct = Math.round(Math.max(0, Math.min(100, (cur.y / b.H) * 100)) * 100) / 100;
      Promise.resolve(onSaveNameplatePos(xPct, yPct)).then((r) => {
        if (r && r.ok === false) return; // 실패 시 이전 위치 복귀 + 오류 알림은 main 이 처리
        showNpToast('명패 위치를 저장했어요');
      }).catch(() => { /* noop */ });
    }
  };
  // v75.1: pointercancel·캡처 상실 같은 예외에도 편집 모드를 남기지 않는다 (저장하지 않고 마지막 저장 위치로 복귀)
  const onNpPointerCancel = (e) => {
    const p = npPressRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    if (p.timer) clearTimeout(p.timer);
    npPressRef.current = null;
    if (p.dragging) npExitEditing();
  };
  const npPosPx = (() => {
    if (!npBox) return null;
    if (npDragPos) return npDragPos;
    if (npHasCustomPos) return resolveNpPos((Number(nameplatePos.x) / 100) * npBox.W, (Number(nameplatePos.y) / 100) * npBox.H);
    return null;
  })();
  const npLayerStyle = npPosPx
    ? { left: npPosPx.x + 'px', top: npPosPx.y + 'px', bottom: 'auto', transform: 'translate(-50%, -50%)' + (npEditing ? ' scale(1.06)' : '') }
    : (npEditing ? { transform: 'translateX(-50%) scale(1.06)' } : undefined);
  const npEditingNow = npEditable && npEditing;
  // v75: 안내 알약은 명패 옆(위/아래)에 붙어 다닌다 — 드래그 중인 명패를 가리지 않게, 화면 좌우 안쪽으로 클램프
  const npHintPos = (() => {
    if (!npEditingNow || !npPosPx || !npBox) return null;
    const HINT_W = Math.min(286, npBox.W - 16);
    const HINT_H = 42;
    const cx = Math.max(8 + HINT_W / 2, Math.min(npBox.W - 8 - HINT_W / 2, npPosPx.x));
    const below = (npPosPx.y - npBox.topBound) < (npBox.bottomBound - npPosPx.y);
    const top = below
      ? Math.min(npBox.bottomBound - HINT_H, npPosPx.y + npBox.halfH + 9)
      : Math.max(npBox.topBound, npPosPx.y - npBox.halfH - 9 - HINT_H);
    return { left: cx, top };
  })();
  // v58: 캐릭터를 톡 누른 실제 탭 좌표(clientX, clientY)에 장착한 탭 이펙트를 터뜨린다
  const [tapFx, setTapFx] = useState(null);
  const tapFxSeqRef = useRef(0);
  const tapPointRef = useRef(null);
  // v46 튜토리얼: 로비 말풍선·캐릭터를 3번 탭하면 팁을 읽은 것으로 기록
  // v47: 액션형 말풍선이 다른 화면으로 이동해도 탭 횟수가 이어지도록 localStorage 에 저장(완료 시 정리)
  // v63: 말풍선 탭 전용이던 카운트를 캐릭터 탭까지 확장 — 어느 쪽을 눌러도 1/3 → 2/3 → 3/3
  const quoteTapRef = useRef(0);
  const quoteTapDoneRef = useRef(false);
  const noteQuoteTap = useCallback(() => {
    if (!isSelf || quoteTapDoneRef.current) return;
    let prev = 0;
    try { prev = Number(localStorage.getItem('champions-tut-quote-taps') || 0) || 0; } catch { prev = 0; }
    quoteTapRef.current = prev + 1;
    try { localStorage.setItem('champions-tut-quote-taps', String(quoteTapRef.current)); } catch { /* noop */ }
    // v48: 코치마크 말풍선 카운터(1/3 → 2/3 → 3/3) 실시간 갱신
    if (onTutorialQuoteProgress) onTutorialQuoteProgress(Math.min(3, quoteTapRef.current));
    if (quoteTapRef.current >= 3) {
      quoteTapDoneRef.current = true;
      try { localStorage.removeItem('champions-tut-quote-taps'); } catch { /* noop */ }
      if (onTutorialQuotes) onTutorialQuotes();
    }
  }, [isSelf, onTutorialQuotes, onTutorialQuoteProgress]);
  const handleAvatarTap = useCallback(() => {
    if (noticeVisibleRef.current) return;
    if (tapFxItem && tapPointRef.current) {
      tapFxSeqRef.current += 1;
      setTapFx({ key: tapFxSeqRef.current, x: tapPointRef.current.x, y: tapPointRef.current.y, item: tapFxItem });
    }
    // v63: 캐릭터를 눌러도 다음 팁으로 바뀌고 Step 7 탭 카운트에 포함된다
    noteQuoteTap();
    showQuoteRef.current({});
  }, [tapFxItem, noteQuoteTap]);
  // v46 튜토리얼: 캐릭터를 좌우로 충분히(반 바퀴=12프레임 누적) 돌리면 1회 알림
  const turnRef = useRef({ last: null, accum: 0, fired: false });
  const handleTurnFrame = useCallback((f) => {
    const t = turnRef.current;
    const cur = Number(f) || 0;
    if (t.last === null) { t.last = cur; return; }
    let d = Math.abs(cur - t.last);
    if (d > 12) d = 24 - d;
    t.last = cur;
    if (t.fired || !isSelf) return;
    t.accum += d;
    if (t.accum >= 12) {
      t.fired = true;
      if (onTutorialRotate) onTutorialRotate();
    }
  }, [isSelf, onTutorialRotate]);
  useEffect(() => {
    // 다른 캐릭터·스킨으로 바뀌면 누적 초기화(튜토리얼은 1회면 충분하므로 fired 는 유지)
    turnRef.current.last = null; turnRef.current.accum = 0;
  }, [avatar.id, selectedMemberId, isSelf]);
  // ===== v17: 정면 스킨 3D 드래그 틸트 (perspective 900px · rotateY ±18° · rotateX ∓6° · scale 1.02) + 스프링 복귀 + 광택/림라이트 =====
  const skinTiltRef = useRef(null);
  const skinSpringRef = useRef(null);
  const skinDragMovedRef = useRef(false);
  const skinKey = skin ? (skin.id || skin.image || '') : '';
  useEffect(() => {
    const el = skinTiltRef.current;
    if (!el) return undefined;
    const S = { rx: 0, ry: 0, vx: 0, vy: 0, tx: 0, ty: 0, raf: 0, last: 0, dragging: false, pid: null, sx: 0, sy: 0, start: null };
    // rx = rotateX(도), ry = rotateY(도) · tx = rotateY 목표, ty = rotateX 목표 · vx/vy = 각 속도
    skinSpringRef.current = S;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const paint = () => {
      const m = Math.min(1, Math.max(Math.abs(S.ry) / 18, Math.abs(S.rx) / 6));
      if (m < 0.0005) {
        el.style.transform = '';
        el.style.setProperty('--skin-tilt-x', '0');
        el.style.setProperty('--skin-tilt-y', '0');
        el.style.setProperty('--skin-gloss', '0');
        return;
      }
      el.style.transform = 'perspective(900px) rotateY(' + S.ry.toFixed(2) + 'deg) rotateX(' + S.rx.toFixed(2) + 'deg) scale(' + (1 + 0.02 * m).toFixed(4) + ')';
      el.style.setProperty('--skin-tilt-x', clamp(S.ry / 18, -1, 1).toFixed(3));
      el.style.setProperty('--skin-tilt-y', clamp(S.rx / 6, -1, 1).toFixed(3));
      el.style.setProperty('--skin-gloss', m.toFixed(3));
    };
    const tick = (now) => {
      S.raf = 0;
      const dt = Math.min(0.032, Math.max(0.001, (now - S.last) / 1000 || 0.016));
      S.last = now;
      const k = S.dragging ? 320 : 130;
      const c = S.dragging ? 34 : 13;
      S.vy += ((S.tx - S.ry) * k - S.vy * c) * dt;
      S.vx += ((S.ty - S.rx) * k - S.vx * c) * dt;
      S.ry += S.vy * dt;
      S.rx += S.vx * dt;
      paint();
      const rest = !S.dragging && Math.abs(S.ry) < 0.03 && Math.abs(S.rx) < 0.03 && Math.abs(S.vy) < 0.2 && Math.abs(S.vx) < 0.2;
      if (rest) {
        S.rx = 0; S.ry = 0; S.vx = 0; S.vy = 0;
        paint();
        return;
      }
      S.raf = requestAnimationFrame(tick);
    };
    S.start = () => { if (!S.raf) { S.last = performance.now(); S.raf = requestAnimationFrame(tick); } };
    return () => { if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; if (skinSpringRef.current === S) skinSpringRef.current = null; };
  }, [skinKey]);
  const onSkinPointerDown = useCallback((e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const S = skinSpringRef.current;
    if (!S) return;
    skinDragMovedRef.current = false;
    S.pid = e.pointerId;
    S.dragging = false;
    S.sx = e.clientX;
    S.sy = e.clientY;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* noop */ }
  }, []);
  const onSkinPointerMove = useCallback((e) => {
    const S = skinSpringRef.current;
    if (!S || S.pid !== e.pointerId) return;
    const dx = e.clientX - S.sx;
    const dy = e.clientY - S.sy;
    if (!S.dragging) {
      if (Math.hypot(dx, dy) < 5) return;
      S.dragging = true;
      skinDragMovedRef.current = true;
      if (skinTiltRef.current) skinTiltRef.current.classList.add('is-tilting');
    }
    const nx = Math.max(-1, Math.min(1, dx / 96));
    const ny = Math.max(-1, Math.min(1, dy / 96));
    S.tx = nx * 18;
    S.ty = -ny * 6;
    if (S.start) S.start();
  }, []);
  const endSkinDrag = useCallback((e) => {
    const S = skinSpringRef.current;
    if (!S || S.pid !== e.pointerId) return;
    S.pid = null;
    S.dragging = false;
    S.tx = 0;
    S.ty = 0;
    if (skinTiltRef.current) skinTiltRef.current.classList.remove('is-tilting');
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    if (S.start) S.start();
    if (skinDragMovedRef.current && isSelf && onTutorialRotate && !turnRef.current.fired) {
      turnRef.current.fired = true;
      onTutorialRotate();
    }
  }, [isSelf, onTutorialRotate]);
  const handleSkinTap = useCallback(() => {
    if (skinDragMovedRef.current) { skinDragMovedRef.current = false; return; }
    setSkinBounce(true);
    if (skinBounceTimerRef.current) window.clearTimeout(skinBounceTimerRef.current);
    skinBounceTimerRef.current = window.setTimeout(() => setSkinBounce(false), 430);
    handleAvatarTap();
  }, [handleAvatarTap]);
  const handleQuoteAction = useCallback(() => {
    const action = quote && quote.action;
    advanceQuoteRef.current(true);
    if (action === 'missions') onOpenMissions && onOpenMissions();
    // v50: '받을 보상' 말풍선은 보상함으로 이동(미션 알림과 분리)
    else if (action === 'rewards') onOpenRewardInbox && onOpenRewardInbox();
    else if (action === 'upload') onOpenUpload && onOpenUpload();
    else if (action === 'okr') onOpenOkr && onOpenOkr();
  }, [quote, onOpenMissions, onOpenRewardInbox, onOpenUpload, onOpenOkr]);
  // v46 튜토리얼: 로비 말풍선을 3번 탭하면 팁을 읽은 것으로 기록(v63: 캐릭터 탭도 같은 noteQuoteTap 로 카운트)
  const handleQuoteTap = useCallback((actionFn) => {
    noteQuoteTap();
    // v48: 연속 가이드 Step 7 에서는 3탭 카운트만 — 다른 화면으로 튀지 않게 액션 이동을 잠시 막는다
    // v63: 화면 이동만 막고, 팁 멘트는 탭할 때마다 즉시 다음 팁으로 교체한다(탭해도 멈춰 보이던 버그 수정)
    if (quoteTapOnly) { advanceQuoteRef.current(true); return; }
    if (typeof actionFn === 'function') actionFn();
  }, [noteQuoteTap, quoteTapOnly]);
  const handleQuoteActionTap = useCallback(() => handleQuoteTap(handleQuoteAction), [handleQuoteTap, handleQuoteAction]);
  const handleQuoteNextTap = useCallback(() => handleQuoteTap(() => advanceQuoteRef.current(true)), [handleQuoteTap]);

  const sheetPortal = (node) => (typeof document !== 'undefined' ? createPortal(node, document.body) : node);
  const openStatSheet = () => {
    const idx = topStat ? stats.findIndex((s) => s.name === topStat.name) : 0;
    setActiveStat(Math.max(0, idx));
    setStatSheet(true);
    if (isSelf && onTutorialStats) onTutorialStats();
  };

  // v48 연속 가이드: main 의 closeSignal 이 올라가면 로비 위 내부 시트를 깔끔하게 닫는다
  const closeSignalRef = useRef(closeSignal);
  useEffect(() => {
    if (closeSignalRef.current === closeSignal) return;
    closeSignalRef.current = closeSignal;
    setMemberSheet(false); setStatSheet(false); setSeasonOpen(false); setTitleOpen(false);
  }, [closeSignal]);

  // 안드로이드 뒤로가기: 로비 위에 열린 내부 시트(팀원 로스터·스탯·캐릭터·시즌·대표 칭호)만 닫고 로비로 복귀
  const lobbySheetOpen = memberSheet || statSheet || seasonOpen || titleOpen;
  useEffect(() => { if (lobbySheetOpen && npEditingRef.current) { npStopPress(); npExitEditing(); } }, [lobbySheetOpen, npStopPress, npExitEditing]);
  // ===== v44: 말풍선 자동 순환 타이머 — 드래그·시트/모달·백그라운드 탭·상단 알림 중에는 일시정지 =====
  // 대사가 바뀌거나(탭·전환) 일시정지가 풀리면 항상 7.5초를 새로 센다.
  const quotePaused = lobbySheetOpen || docHidden || lobbyDragging || noticeVisible;
  useEffect(() => {
    if (quotePaused || !quote) return undefined;
    const timer = setTimeout(() => {
      // 메인 앱의 다른 모달(aria-modal)이 열려 있으면 건너뛰고 다음 주기에 다시 확인한다.
      const modalOpen = typeof document !== 'undefined' && !!document.querySelector('[role="dialog"][aria-modal="true"]');
      if (modalOpen || (typeof document !== 'undefined' && document.hidden)) { setQuoteAutoNonce((n) => n + 1); return; }
      advanceQuoteRef.current(false);
    }, QUOTE_ROTATE_MS);
    return () => clearTimeout(timer);
  }, [quotePaused, quote, quoteAutoNonce]);
  useEffect(() => {
    const onPop = () => {
      if (statSheet) setStatSheet(false);
      if (memberSheet) setMemberSheet(false);
      if (seasonOpen) setSeasonOpen(false);
      if (titleOpen) setTitleOpen(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [statSheet, memberSheet, seasonOpen, titleOpen]);
  useEffect(() => {
    if (!lobbySheetOpen) {
      try {
        if (window.history.state && window.history.state.championsLobbySheet) window.history.replaceState({ ...window.history.state, championsLobbySheet: false }, '', window.location.href);
      } catch { /* noop */ }
    }
  }, [lobbySheetOpen]);
  const pushSheetHistory = () => { try { window.history.pushState({ ...window.history.state, championsLobbySheet: true }, '', window.location.href); } catch { /* noop */ } };

  const memberCount = (members || []).length;
  const pointText = pointsLoading ? '…' : (pointsReady || pointBalance > 0 ? compactNumber(Number(pointBalance) || 0) : '0');
  const diamondText = compactNumber(Number(diamondBalance) || 0);

  return (
    <div className={'character-tab lobby' + (nameplateItem ? ' has-nameplate' : '') + (npEditing ? ' is-np-editing' : '')} data-arena-tone={arenaTone} ref={lobbyRootRef}>
      <header className="lobby-top" ref={lobbyTopRef}>
        <button
          type="button"
          className="lobby-pill lobby-member-pill"
          onClick={() => { if (canBrowse) { setQuery(''); setMemberSheet(true); pushSheetHistory(); } }}
          disabled={!canBrowse}
          aria-haspopup={canBrowse ? 'dialog' : undefined}
          aria-label={canBrowse ? displayName + ' · 팀원 전환 (총 ' + memberCount + '명)' : displayName}
        >
          <img src={avatarHeadUrl(avatar.id)} alt="" draggable="false" decoding="async" />
          <b>{displayName}</b>
          {canBrowse && <span className="char-caret" aria-hidden="true">▾</span>}
        </button>
        <div className="lobby-top-right">
          {isAdmin && (
            <button type="button" className="lobby-pill lobby-admin-pill" onClick={() => onOpenAdmin && onOpenAdmin()} aria-label="관리 열기">
              <span aria-hidden="true">⚙️</span><span className="lobby-admin-label">관리</span>
            </button>
          )}
          <button type="button" className="lobby-pill lobby-coin-pill" onClick={() => onOpenPoints && onOpenPoints()} aria-label="포인트 내역 보기" title="포인트 내역">
            <span aria-hidden="true">🪙</span><b>{pointText}</b><span className="lobby-pill-unit">P</span>
          </button>
          <button type="button" className="lobby-pill lobby-diamond-pill" onClick={() => onOpenDiamonds && onOpenDiamonds()} aria-label="보유 다이아 · 다이아 스토어 열기" title="보유 다이아 · 다이아 스토어">
            <span aria-hidden="true">💎</span><b>{diamondText}</b>
          </button>
        </div>
      </header>

      {quote && !noticeVisible && (
        quote.action ? (
          <button
            type="button"
            key={quote.key}
            className={'lobby-quote is-action bq-art-' + bubbleArt + ' bq-' + bubbleRarity.toLowerCase()}
            onClick={handleQuoteActionTap}
            aria-label={quote.text + ' · 바로 열기'}
            data-v47-guide="quotes"
            data-quote-id={quote.id}
            data-quote-action={quote.action}
            data-quote-source={quote.source}
            data-bubble-id={bubbleId}
            data-bubble-art={bubbleArt}
            data-bubble-rarity={bubbleRarity}
          >
            <span className="lobby-quote-text">{quote.text}</span>
            <span className="lobby-quote-chev" aria-hidden="true">›</span>
            <BubbleLobbyFx item={bubbleItem} />
          </button>
        ) : (
          <button
            type="button"
            key={quote.key}
            className={'lobby-quote is-next bq-art-' + bubbleArt + ' bq-' + bubbleRarity.toLowerCase()}
            onClick={handleQuoteNextTap}
            aria-label={quote.text + ' · 다음 멘트 보기'}
            aria-live="polite"
            data-v47-guide="quotes"
            data-quote-id={quote.id}
            data-quote-action=""
            data-quote-source={quote.source}
            data-bubble-id={bubbleId}
            data-bubble-art={bubbleArt}
            data-bubble-rarity={bubbleRarity}
          >
            <span className="lobby-quote-text">{quote.text}</span>
            <BubbleLobbyFx item={bubbleItem} />
          </button>
        )
      )}

      <section
        className={'char-stage avatar-' + avatar.id + ' theme-' + focusEquipped.bg + (bgImage ? ' has-bg-image' : '') + (bgLive ? ' bg-live bg-live-' + bgLive : '')}
        style={bgImage ? { backgroundImage: 'url(' + bgImage + ')' } : undefined}
        data-bg-id={bgItem ? bgItem.id : ''}
        aria-label={displayName + ' 캐릭터 스테이지'}
      >
        {/* v74 LEGEND 배경 라이브 효과 — 핀조명 스윕 / 카메라 플래시 / 노을 윤슬 + 서치라이트·빛내림·스파클 */}
        {bgLive && <BgLiveFx live={bgLive} variant="lobby" />}
        {/* v60 날씨효과 — 원경·중경(캐릭터 뒤) */}
        <AmbientWeatherLayer item={ambientItem} variant="lobby" part="back" />
        <div
          className={'char-avatar-wrap avatar-' + avatar.id + (skin ? (skinSheet360 ? ' has-skin-360' : ' has-skin') : '')}
          data-v47-guide="character"
          onPointerDownCapture={(e) => { tapPointRef.current = { x: e.clientX, y: e.clientY }; setLobbyDragging(true); }}
          onPointerUpCapture={() => setLobbyDragging(false)}
          onPointerCancelCapture={() => setLobbyDragging(false)}
          onLostPointerCapture={() => setLobbyDragging(false)}
        >
          {skin && skinSheet360 ? (
            <>
              <AvatarTurntable
                key={skin.id}
                avatarId={avatar.id}
                skinId={skin.id}
                sheetSrc={skinSheet360}
                frontSrc={skin.image}
                label={displayName + ' ' + skin.name + ' 스킨'}
                onTap={handleAvatarTap}
                onFrameChange={handleTurnFrame}
              />
              <span className="char-contact-shadow-layer" aria-hidden="true"><span className="char-contact-shadow"/></span>
            </>
          ) : skin ? (
            <>
              <span className="char-contact-shadow-layer" aria-hidden="true"><span className="char-contact-shadow"/></span>
              <span className={'avatar-bounce-layer char-skin-bounce' + (skinBounce ? ' is-tap-bounce' : '')}>
                <span
                  className="avatar-turn char-skin-turn"
                  role="img"
                  aria-label={displayName + ' ' + skin.name + ' 스킨'}
                  onClick={handleSkinTap}
                  onPointerDown={onSkinPointerDown}
                  onPointerMove={onSkinPointerMove}
                  onPointerUp={endSkinDrag}
                  onPointerCancel={endSkinDrag}
                >
                  <span className="char-skin-tilt" ref={skinTiltRef}>
                    <img className="char-skin-img char-norm" style={fitVars(skinFit(skin.id)?.thumb)} src={skin.image} alt="" draggable="false" decoding="async"/>
                  </span>
                </span>
              </span>
            </>
          ) : (
            <>
              <AvatarTurntable avatarId={avatar.id} label={displayName + ' 캐릭터'} onTap={handleAvatarTap} onFrameChange={handleTurnFrame} />
              <span className="char-contact-shadow-layer" aria-hidden="true"><span className="char-contact-shadow"/></span>
            </>
          )}
        </div>
        {/* v60 날씨효과 — 전경 아웃포커싱 보케(캐릭터 앞) */}
        <AmbientWeatherLayer item={ambientItem} variant="lobby" part="front" />
      </section>

        {/* v74 팀 이름 명패 — 캐릭터·버튼·말풍선을 가리지 않는 하단 도크 바로 위 센터 */}
        {/* v75: 꾹 눌러서(450ms) 이동 모드 → 드래그로 위치 변경 · 놓으면 저장 · 배경·날씨 레이어 위(z25) */}
        {npEditingNow && npBox && (
          <div className="np-safe-guide" aria-hidden="true" data-np-guide="1" style={{ left: '8px', top: npBox.topBound + 'px', width: Math.max(0, npBox.W - 16) + 'px', height: Math.max(0, npBox.bottomBound - npBox.topBound) + 'px' }} />
        )}
        {nameplateItem && (
          <div
            className={'lobby-nameplate-layer' + (npEditable ? ' is-np-editable' : '') + (npEditing ? ' is-np-editing' : '') + (npHasCustomPos ? ' is-np-custom' : '')}
            ref={npLayerRef}
            style={npLayerStyle}
            data-np-editing={npEditing ? '1' : '0'}
            data-np-pos={npHasCustomPos ? nameplatePos.x + ',' + nameplatePos.y : ''}
            data-np-safe={npBox ? [npBox.W, npBox.H, npBox.minX, npBox.maxX, npBox.minY, npBox.maxY].map((v) => Math.round(v)).join(',') : ''}
            onPointerDown={npEditable ? onNpPointerDown : undefined}
            onPointerMove={npEditable ? onNpPointerMove : undefined}
            onPointerUp={npEditable ? onNpPointerUp : undefined}
            onPointerCancel={npEditable ? onNpPointerCancel : undefined}
            onLostPointerCapture={npEditable ? onNpPointerCancel : undefined}
            onContextMenu={npEditable ? (e) => e.preventDefault() : undefined}
          >
            <Nameplate item={nameplateItem} text={nameplateText} fallback={nameplateFallback} variant="lobby" />
          </div>
        )}
        {npEditingNow && (
          <div className={'np-edit-hint' + (npHintPos ? '' : ' is-fallback')} role="status" data-np-hint="1" style={npHintPos ? { left: npHintPos.left + 'px', top: npHintPos.top + 'px' } : { left: '50%', top: (npBox ? Math.max(6, npBox.topBound - 2) : 60) + 'px' }}>
            <span className="np-edit-hint-text">원하는 곳으로 옮기고 놓아주세요</span>
          </div>
        )}
        {npToast && <div className="np-save-toast" role="status" data-np-toast="1">{npToast}</div>}

      <TapFxOverlay burst={tapFx} onDone={(k) => setTapFx((prev) => (prev && prev.key === k ? null : prev))} />

      <nav className="lobby-rail lobby-rail-left" aria-label="내 정보 메뉴">
        <button type="button" className="lobby-rail-btn" onClick={() => onOpenTitleBook && onOpenTitleBook()} aria-label="칭호 도감 열기"><span className="lobby-rail-ico" aria-hidden="true">🏆</span><span className="lobby-rail-lbl">도감</span></button>
        {!publicMode && <button type="button" className="lobby-rail-btn" data-v47-guide="stats" data-v47-guide-action="stats" onClick={openStatSheet} aria-label="스탯 보기"><span className="lobby-rail-ico" aria-hidden="true">📊</span><span className="lobby-rail-lbl">스탯</span></button>}
        {isSelf && <button type="button" className="lobby-rail-btn lobby-closet-btn" onClick={() => { if (onOpenCloset) onOpenCloset(); }} aria-label="보관함 열기"><span className="lobby-rail-ico" aria-hidden="true">✨</span><span className="lobby-rail-lbl">보관함</span></button>}
        <button type="button" className="lobby-rail-btn" onClick={() => onOpenOkr && onOpenOkr()} aria-label="목표 열기"><span className="lobby-rail-ico" aria-hidden="true">🎯</span><span className="lobby-rail-lbl">목표</span></button>
      </nav>
      <nav className="lobby-rail lobby-rail-right" aria-label="게임 메뉴">
        <button type="button" className="lobby-rail-btn lobby-rewardbox-btn" onClick={() => onOpenRewardInbox && onOpenRewardInbox()} aria-label={rewardInboxBadge > 0 ? '보상함 열기 · 받을 보상 ' + rewardInboxBadge + '개' : '보상함 열기'}>
          <span className="lobby-rail-ico" aria-hidden="true">🎁</span><span className="lobby-rail-lbl">보상함</span>
          {rewardInboxBadge > 0 && <i className="lobby-rail-badge" aria-hidden="true">{rewardInboxBadge > 99 ? '99+' : rewardInboxBadge}</i>}
        </button>
        <button type="button" className="lobby-rail-btn lobby-mission-btn" onClick={() => onOpenMissions && onOpenMissions()} aria-label={missionBadge > 0 ? '미션 열기 · 새 미션 ' + missionBadge + '개' : '미션 열기'} data-v47-mission-badge={missionBadge > 0 ? missionBadge : 0}>
          <span className="lobby-rail-ico" aria-hidden="true">📋</span><span className="lobby-rail-lbl">미션</span>
          {missionBadge > 0 && <i className="lobby-rail-badge v47-lobby-badge" aria-hidden="true">{missionBadge > 99 ? '99+' : missionBadge}</i>}
        </button>
        <button type="button" className="lobby-rail-btn" onClick={() => onOpenNews && onOpenNews()} aria-label="소식 열기"><span className="lobby-rail-ico" aria-hidden="true">📰</span><span className="lobby-rail-lbl">소식</span></button>
        <button type="button" className="lobby-rail-btn lobby-store-btn" data-store-order-badge={storeOrderBadge > 0 ? storeOrderBadge : 0} onClick={() => onOpenStore && onOpenStore()} aria-label={storeOrderBadge > 0 ? '스토어 열기 · 새 주문 ' + storeOrderBadge + '건' : '스토어 열기'}>
          <span className="lobby-rail-ico" aria-hidden="true">🛍️</span><span className="lobby-rail-lbl">스토어</span>
          {storeOrderBadge > 0 && <i className="lobby-rail-badge" aria-hidden="true">{storeOrderBadge > 99 ? '99+' : storeOrderBadge}</i>}
        </button>
      </nav>

      <footer className="char-bottombar lobby-bottom" ref={lobbyBottomRef}>
        <div className="lobby-bottom-row">
          <span className={'char-ovr lobby-hpill tier-' + (ovr == null ? 'none' : (tierOf(ovr) || 'bronze'))} title="최근 업무일지 기준 OVR"><strong>{ovr ?? '—'}</strong><small>OVR</small></span>
          <button type="button" className={'char-lv-pill lobby-hpill' + (ss.maxed ? ' is-max' : '')} onClick={() => { setSeasonOpen(true); pushSheetHistory(); }} title="시즌 레벨 · 캐릭터 해금 로드 보기" aria-label={'시즌 레벨 ' + ss.shortLabel + ' Lv.' + ss.level + ' · 해금 로드 보기'} aria-haspopup="dialog"><em>{ss.shortLabel}</em><span>Lv.<strong>{ss.level}</strong></span></button>
          <button
            type="button"
            className={'char-title-badge field-title-pill lobby-hpill ' + (representative ? representative.tier : 'normal') + (representative && representative.unlocked && representative.streakTier ? ' has-streak streak-' + representative.streakTier : '')}
            onClick={() => { setTitleOpen(true); pushSheetHistory(); }}
            aria-haspopup="dialog"
            aria-label={(representative ? representative.name : '루키 플레이어') + ' 칭호 자세히 보기'}
            title="대표 칭호 자세히 보기"
          >
            {representative ? representative.emoji + ' ' + representative.name : '🌱 루키 플레이어'}
            {representative && representative.unlocked && representative.streakTier && <i className={'title-streak-chip streak-' + representative.streakTier} aria-label={representative.streakName + ' 연속 배지 ' + representative.streakLabel}>{representative.streakLabel}</i>}
          </button>
          {isSelf && <button type="button" className="lobby-log-btn" data-v47-guide="upload_fab" onClick={() => onOpenUpload && onOpenUpload()} aria-label="업무일지 등록"><b>+ 일지</b></button>}
        </div>
        <button type="button" className={'char-xp-row lobby-xp-row' + (ss.maxed ? ' is-box' : '')} onClick={() => { setSeasonOpen(true); pushSheetHistory(); }} title="시즌 레벨 · 캐릭터 해금 로드" aria-label={ss.maxed ? ss.shortLabel + ' Lv.100 · 다음 보너스 상자까지 ' + (ss.xpToNextBox ?? 300) + ' XP · 해금 로드 열기' : ss.shortLabel + ' 시즌 XP ' + ss.currentInLevel + ' / ' + ss.stepXp + ' · 해금 로드 열기'} aria-haspopup="dialog">
          <span className="char-xp-track" aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, ss.maxed ? (ss.boxProgressPct ?? 0) : ss.progressPct)) + '%' }} /></span>
          <small>{ss.maxed ? '다음 보너스 상자까지 ' + (ss.xpToNextBox ?? 0) + ' XP' : 'XP ' + ss.currentInLevel + ' / ' + ss.stepXp}</small>
        </button>
        {!publicMode && (
          <div className="char-gauges lobby-gauges">
            <button type="button" className="char-gauge char-gauge-monthly" onClick={() => onOpenGoalBasis && onOpenGoalBasis()} aria-haspopup="dialog" title="월간 목표 보기">
              <div className="char-gauge-head">
                <span className="char-gauge-label">{monthlyGaugeLabel}</span>
                {mp.target != null && Number(mp.target) > 0
                  ? <b className="char-gauge-value">{mp.actual ?? 0}/{mp.target}만원 · {mp.ratePercent ?? 0}%</b>
                  : <b className="char-gauge-value">월 목표 미설정</b>}
              </div>
              <div className={'char-gauge-track' + (Number(mp.ratePercent || 0) >= 100 ? ' is-complete' : '')}><i style={{ width: Math.max(0, Math.min(100, Number(mp.ratePercent || 0))) + '%' }}/></div>
            </button>
            {wp ? (
              <button type="button" className="char-gauge char-gauge-weekly" onClick={() => onOpenWeekly && onOpenWeekly()} aria-haspopup="dialog" title="이번 주 목표 보기">
                <div className="char-gauge-head">
                  <span className="char-gauge-label">{weeklyGaugeLabel}</span>
                  <b className="char-gauge-value">{wp.actual}/{wp.weeklyTarget}만원 · {wp.pct}%</b>
                </div>
                <div className={'char-gauge-track' + (wp.pct >= 100 ? ' is-complete' : '')}><i style={{ width: Math.max(0, Math.min(100, wp.pct)) + '%' }}/></div>
              </button>
            ) : (
              <button type="button" className="char-gauge char-gauge-weekly is-empty" onClick={() => onOpenWeekly && onOpenWeekly()} aria-haspopup="dialog" title="이번 주 목표 보기">
                <div className="char-gauge-head"><span className="char-gauge-label">{weeklyGaugeLabel}</span><b className="char-gauge-value">첫 기록을 기다려요</b></div>
                <div className="char-gauge-track"><i style={{ width: '0%' }}/></div>
              </button>
            )}
          </div>
        )}
      </footer>

      <SeasonRoadmapModal
        open={seasonOpen}
        stats={ss}
        displayName={displayName}
        isAdmin={isAdmin}
        overlevelClaimed={overlevelClaimed}
        overlevelBusy={overlevelBusy}
        onClaimOverlevel={onClaimOverlevel}
        onClose={() => setSeasonOpen(false)}
      />

      {titleOpen && sheetPortal(
        <TitleDetailModal
          variant="sheet"
          title={detailTitle}
          isSelf={isSelf}
          representative={representative}
          onEquip={(id) => { if (onEquipTitle) onEquipTitle(id); }}
          onClose={() => setTitleOpen(false)}
          pointsReady={pointsReady}
          settings={pointSettings}
          titleRewards={titleRewards || {}}
          claimedKeys={claimedKeys || []}
          baselineIds={baselineIds || []}
          selectedMonth={selectedGrowthMonth}
          todayMonth={todayMonth}
          onClaimTitle={onClaimTitle}
          claimBusy={claimBusy}
          onOpenRewardInbox={onOpenRewardInbox}
        />
      )}

      {memberSheet && sheetPortal(
        <div className="char-sheet-bg v3-sheet-bg" role="presentation" onClick={() => setMemberSheet(false)}>
          <section className="char-sheet char-member-sheet v3-fullsheet v3-roster-sheet" role="dialog" aria-modal="true" aria-label="팀원 전환" onClick={(e) => e.stopPropagation()}>
            <div className="v3-sheet-head">
              <div className="v3-sheet-title"><span className="v3-sheet-icon" aria-hidden="true">👥</span><div><span className="v3-kicker">CHAMPIONS · ROSTER</span><h2>팀원 로스터</h2></div></div>
              <button type="button" className="v3-sheet-close" onClick={() => setMemberSheet(false)} aria-label="닫기"><X size={26}/></button>
            </div>
            <label className="char-sheet-search">
              <Search size={16} aria-hidden="true"/>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="이름 또는 팀 검색" aria-label="팀원 검색"/>
            </label>
            <div className="char-sheet-list v3-sheet-body">
              {filteredMembers.map((m) => {
                const active = m.id === selectedMemberId;
                return (
                  <button
                    type="button"
                    key={m.id}
                    className={'char-sheet-row' + (active ? ' is-active' : '')}
                    onClick={() => { onSelectMember && onSelectMember(m.id); setMemberSheet(false); }}
                    aria-current={active ? 'true' : undefined}
                  >
                    <img src={avatarHeadUrl(m.avatarId)} alt="" draggable="false" decoding="async"/>
                    <span className="char-sheet-row-main">
                      <b>{m.name}</b>
                      <small>{m.teamName}{m.title ? ' · ' + m.title.emoji + ' ' + m.title.name : ''}</small>
                    </span>
                    <span className="char-sheet-lv">{m.seasonShort || ss.shortLabel} Lv.{m.seasonLevel ?? 1}</span>
                    <span className={'char-sheet-ovr tier-' + (tierOf(m.ovr) || 'bronze')}><strong>{m.ovr ?? '—'}</strong><small>OVR</small></span>
                    {active && <Check size={16} className="char-sheet-check" aria-hidden="true"/>}
                  </button>
                );
              })}
              {!filteredMembers.length && <p className="char-sheet-empty">찾는 팀원이 없어요. 이름이나 팀을 다시 확인해 주세요.</p>}
            </div>
            {onSignOut && (
              <div className="char-sheet-foot">
                <button type="button" className="char-logout-btn" onClick={() => onSignOut()} aria-label="로그아웃">
                  <LogOut size={16} aria-hidden="true"/><span>로그아웃</span>
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {statSheet && sheetPortal(
        <div className="char-sheet-bg stat-sheet-bg v3-sheet-bg" role="presentation" onClick={() => setStatSheet(false)}>
          <section className="char-sheet char-stat-sheet v3-fullsheet v3-stats-sheet" role="dialog" aria-modal="true" aria-label={displayName + ' 스탯'} onClick={(e) => e.stopPropagation()}>
            <div className="v3-sheet-head">
              <div className="v3-sheet-title"><span className="v3-sheet-icon" aria-hidden="true">📊</span><div><span className="v3-kicker">CHAMPIONS · STATS</span><h2>{displayName} 스탯</h2></div></div>
              <button type="button" className="v3-sheet-close" onClick={() => setStatSheet(false)} aria-label="닫기"><X size={26}/></button>
            </div>
            <div className="char-sheet-scroll char-stat-scroll v3-sheet-body">
              {availableMonths && availableMonths.length > 0 && (
                <label className="char-stat-month">
                  <span>기준 월</span>
                  <select value={selectedGrowthMonth} onChange={(e) => onSelectMonth && onSelectMonth(e.target.value)} aria-label="기준 월 선택">
                    {availableMonths.map((m) => <option key={m} value={m}>{m.replace('-', '년 ')}월</option>)}
                  </select>
                </label>
              )}
              <div className="char-stat-style">
                <span className="char-stat-style-kicker">플레이 스타일</span>
                <b>{avatar.name} · {avatar.statLabel}{topStat ? ' (' + topStat.name + ' ' + topStat.value + ')' : ''}</b>
                <small>{avatar.desc}</small>
              </div>

              <div className="stat-hex-card">
                <div className="stat-hex-top">
                  <span className="stat-hex-kicker">6축 밸런스 레이더</span>
                  <span className="stat-hex-ovr">OVR <b>{ovr ?? '—'}</b></span>
                </div>
                <HexRadar stats={stats} activeIndex={activeStat} onSelect={setActiveStat} />
                {activeStatObj && (
                  <div className="stat-hex-detail" key={activeStatObj.name}>
                    <div className="stat-hex-detail-head">
                      <span className="stat-hex-name">{activeStatObj.name}</span>
                      <b className="stat-hex-score">{activeStatObj.value ?? '—'}<small>점</small></b>
                    </div>
                    <div className="stat-hex-row"><small>어떻게 계산했나요</small><code>{activeStatObj.formula}</code></div>
                    <div className="stat-hex-row"><small>이번 달 내 숫자</small><b>{activeStatObj.actual}</b></div>
                    <p className="stat-hex-tip">💡 {activeStatObj.tip}</p>
                  </div>
                )}
                <div className="stat-hex-chips" role="tablist" aria-label="6축 스탯 선택">
                  {stats.map((s, i) => (
                    <button
                      type="button"
                      key={s.name}
                      role="tab"
                      aria-selected={i === activeStat}
                      className={'stat-hex-chip' + (i === activeStat ? ' is-active' : '')}
                      onClick={() => setActiveStat(i)}
                    >
                      <span>{s.name}</span><b>{s.value ?? '—'}</b>
                    </button>
                  ))}
                </div>
              </div>

              {!topStat && <p className="char-stat-empty-note">아직 기록이 없어요. 첫 일지를 남기면 채워져요.</p>}
              <div className="char-stat-basis">
                <div className="char-stat-basis-head"><b>월간 목표 산출 근거</b><span>{mp.targetStageLabel || '첫 일지 기다리는 중'}</span></div>
                <p>{mp.targetDetail || mp.targetBasis || '첫 일지를 남기면 내 실적이 여기 쌓여요.'}</p>
                <button type="button" className="char-stat-link" onClick={() => { setStatSheet(false); if (onOpenGoalBasis) onOpenGoalBasis(); }}>월간 목표 보기 →</button>
              </div>
              <div className="char-stat-titles">
                <div className="char-stat-basis-head"><b>보유 칭호 {unlockedTitles.length} / {(titles || []).length}</b><button type="button" className="char-stat-link" onClick={() => { setStatSheet(false); if (onOpenTitleBook) onOpenTitleBook(); }}>칭호 도감 →</button></div>
                {unlockedTitles.length ? (
                  <div className="char-stat-title-pills">
                    {unlockedTitles.map((t) => <span key={t.id} className={'field-title-pill ' + t.tier}>{t.emoji} {t.name}{t.streakTier && <i className={'title-streak-chip streak-' + t.streakTier}>{t.streakLabel}</i>}</span>)}
                  </div>
                ) : <p className="char-sheet-empty">아직 받은 칭호가 없어요.</p>}
              </div>
              <p className="char-stat-note">💎 다이아 {formatDiamonds(diamondBalance || 0)} · 꾸미기 아이템은 스토어 {'>'} 💎 다이아에서 사고 입을 수 있어요.</p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
