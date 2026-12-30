import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, Trophy, BarChart3, Check, Lock } from 'lucide-react';
import AvatarTurntable from './AvatarTurntable';
import AvatarPickerModal from './AvatarPickerModal';
import SeasonRoadmapModal from './SeasonRoadmapModal';
import TitleDetailModal from './TitleDetailModal';
import { getAvatar, avatarHeadUrl } from '../lib/avatars';
import { formatDiamonds } from '../lib/diamonds';

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const sum = (list, key) => list.reduce((a, r) => a + n(r[key]), 0);
const uniqueDays = (list) => new Set(list.map((r) => String(r.report_date || '').slice(0, 10)).filter(Boolean)).size;
const score = (value, max) => (value == null || !Number.isFinite(value) ? null : Math.max(40, Math.min(99, Math.round(40 + Math.max(0, value) / max * 59))));

const TIP = {
  돌파력: '같은 필드시간에 컨택을 1명 늘려보세요. 짧은 첫 마디와 동선 정리가 돌파력을 올려요.',
  마무리: '컨택 대비 클로즈 비중이 핵심! 클로징 멘트를 롤플레잉으로 다듬어 보세요.',
  화력: '건당 개발액을 높이려면 고단가 사업·기관을 우선 공략해 보세요.',
  지구력: '출근일과 필드시간을 꾸준히 쌓을수록 점수가 올라요. 주 5일 리듬을 지켜보세요.',
  안정감: '제로 세일즈 없는 날을 늘려보세요. 세일즈가 없던 날 다음 날 1건을 꼭 만들어 보세요.',
  효율성: '같은 시간에 개발액을 더 만들려면 방문 순서를 고단가 순으로 짜보세요.',
};

function tipFor(name, value) {
  if (value == null) return '업무일지에 관련 기록이 쌓이면 이 축이 열려요.';
  if (value >= 90) return '최상위 구간이에요! 지금 페이스를 그대로 유지해 보세요.';
  if (value >= 80) return '한 끗만 더 올리면 ACE(90) 구간이에요. ' + TIP[name];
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
      detail: perHour != null ? '시간당 ' + perHour.toFixed(1) + '명' : '컨택·필드시간 기록 없음',
      actual: perHour != null ? '시간당 컨택 ' + perHour.toFixed(1) + '명 (컨택 ' + contacts.toLocaleString('ko-KR') + ' · 필드 ' + hours.toFixed(1) + '시간)' : '컨택·필드시간 기록 없음',
      formula: '40 + min(시간당 컨택 ÷ 8, 1) × 59',
      tip: tipFor('돌파력', perHour != null ? score(perHour, 8) : null),
    },
    {
      name: '마무리',
      value: closeRate != null ? score(closeRate, 0.5) : null,
      detail: closeRate != null ? '클로즈율 ' + (closeRate * 100).toFixed(1) + '%' : '컨택 기록 없음',
      actual: closeRate != null ? '클로즈율 ' + (closeRate * 100).toFixed(1) + '% (클로즈 ' + closes.toLocaleString('ko-KR') + ' / 컨택 ' + contacts.toLocaleString('ko-KR') + ')' : '컨택 기록 없음',
      formula: '40 + min(클로즈율 ÷ 50%, 1) × 59',
      tip: tipFor('마무리', closeRate != null ? score(closeRate, 0.5) : null),
    },
    {
      name: '화력',
      value: perSale != null ? score(perSale, 2.5) : null,
      detail: perSale != null ? '건당 ' + Math.round(perSale * 10000).toLocaleString('ko-KR') + '원' : '세일즈 기록 없음',
      actual: perSale != null ? '건당 평균 개발액 ' + Math.round(perSale * 10000).toLocaleString('ko-KR') + '원 (세일즈 ' + devSales.toLocaleString('ko-KR') + '건 · 개발 ' + dev.toFixed(1) + '만원)' : '세일즈 기록 없음',
      formula: '40 + min(건당 개발액 ÷ 2.5만원, 1) × 59',
      tip: tipFor('화력', perSale != null ? score(perSale, 2.5) : null),
    },
    {
      name: '지구력',
      value: days > 0 ? Math.min(99, Math.round(40 + Math.min(80, hours) / 80 * 35 + Math.min(20, days) / 20 * 24)) : null,
      detail: days > 0 ? hours.toFixed(1) + '시간 · ' + days + '일' : '출근 기록 없음',
      actual: days > 0 ? '필드 ' + hours.toFixed(1) + '시간 · 출근 ' + days + '일' : '출근 기록 없음',
      formula: '40 + min(시간 ÷ 80, 1) × 35 + min(출근일 ÷ 20, 1) × 24',
      tip: tipFor('지구력', days > 0 ? Math.min(99, Math.round(40 + Math.min(80, hours) / 80 * 35 + Math.min(20, days) / 20 * 24)) : null),
    },
    {
      name: '안정감',
      value: zeroDef != null ? score(zeroDef, 1) : null,
      detail: zeroDef != null ? '제로 방어 ' + (zeroDef * 100).toFixed(0) + '%' : '출근 기록 없음',
      actual: zeroDef != null ? '제로 방어 ' + (zeroDef * 100).toFixed(0) + '% (세일즈 있는 날 ' + positive + ' / 출근 ' + days + '일)' : '출근 기록 없음',
      formula: '40 + min(제로 방어율 ÷ 100%, 1) × 59',
      tip: tipFor('안정감', zeroDef != null ? score(zeroDef, 1) : null),
    },
    {
      name: '효율성',
      value: perHourDev != null ? score(perHourDev, 10) : null,
      detail: perHourDev != null ? '시간당 ' + Math.round(perHourDev * 10000).toLocaleString('ko-KR') + '원' : '개발액·필드시간 기록 없음',
      actual: perHourDev != null ? '시간당 개발액 ' + Math.round(perHourDev * 10000).toLocaleString('ko-KR') + '원 (개발 ' + dev.toFixed(1) + '만원 ÷ ' + hours.toFixed(1) + '시간)' : '개발액·필드시간 기록 없음',
      formula: '40 + min(시간당 개발액 ÷ 10만원, 1) × 59',
      tip: tipFor('효율성', perHourDev != null ? score(perHourDev, 10) : null),
    },
  ];
  rows.forEach((r) => { r.tip = tipFor(r.name, r.value); });
  return rows;
}

function tierOf(v) { return v == null ? '' : v >= 90 ? 'ace' : v >= 80 ? 'platinum' : v >= 70 ? 'gold' : v >= 55 ? 'silver' : 'bronze'; }

const suffix = (id, prefix) => String(id || '').replace(new RegExp('^' + prefix + '_'), '');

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
          <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.52" />
          <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.42" />
        </linearGradient>
        <linearGradient id="hexStroke" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="55%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#FBBF24" />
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
              aria-label={s.name + ' ' + (s.value ?? '기록 없음')}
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
  seasonStats, isAdmin = false, isTeamLeader = false,
  pointsReady = false, pointSettings, titleRewards, claimedKeys, baselineIds,
  todayMonth = '', onClaimTitle, claimBusy, onEquipTitle,
}) {
  const avatar = getAvatar(avatarId);
  const [memberSheet, setMemberSheet] = useState(false);
  const [statSheet, setStatSheet] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [titleOpen, setTitleOpen] = useState(false);
  const [activeStat, setActiveStat] = useState(0);
  const [query, setQuery] = useState('');
  const ss = seasonStats || { seasonLabel: '2027 Q1', shortLabel: 'Q1', xp: 0, level: 1, currentInLevel: 0, stepXp: 175, progressPct: 0, maxed: false, maxLevelEver: 1 };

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
  const bgItem = equipped?.bg || null;
  const bgImage = bgItem && bgItem.image ? bgItem.image : '';
  const badgeItem = equipped?.badge || null;
  const badgeKey = badgeItem ? badgeItem.id : 'badge_none';
  const badgeImage = badgeItem && badgeItem.image ? badgeItem.image : '';
  const focusEquipped = {
    bg: suffix(bgItem?.id || 'bg_navy', 'bg'),
    aura: suffix(equipped?.aura?.id || 'aura_default', 'aura'),
    frame: suffix(equipped?.frame?.id || 'frame_default', 'frame'),
    particle: suffix(equipped?.particle?.id || 'particle_none', 'particle'),
    badge: suffix(badgeKey, 'badge'),
  };

  const rookieTitle = {
    id: 'rookie_player', name: '루키 플레이어', icon: '🌱', emoji: '🌱', scope: 'lifetime', rarity: 'NORMAL', tier: 'normal',
    condition: '아직 대표 칭호가 없어요', flavor: '첫 칭호를 획득하면 여기에 대표 칭호가 표시돼요.',
    unlocked: false, progress: 0, hint: '칭호 도감에서 도전할 칭호를 확인해 보세요.',
  };
  const detailTitle = representative || rookieTitle;
  const activeStatObj = stats[activeStat] || stats[0];

  const sheetPortal = (node) => (typeof document !== 'undefined' ? createPortal(node, document.body) : node);
  const openStatSheet = () => {
    const idx = topStat ? stats.findIndex((s) => s.name === topStat.name) : 0;
    setActiveStat(Math.max(0, idx));
    setStatSheet(true);
  };

  return (
    <div className="character-tab">
      <header className="char-topbar">
        <button
          type="button"
          className="char-member-pill"
          onClick={() => { if (canBrowse) { setQuery(''); setMemberSheet(true); } }}
          disabled={!canBrowse}
          aria-haspopup={canBrowse ? 'dialog' : undefined}
          aria-label={canBrowse ? displayName + ' · 팀원 전환' : displayName}
        >
          <img src={avatarHeadUrl(avatar.id)} alt="" draggable="false" decoding="async" />
          <b>{displayName}</b>
          {canBrowse && <span className="char-caret" aria-hidden="true">▾</span>}
        </button>
        <div className="char-top-actions">
          <button type="button" onClick={() => onOpenTitleBook && onOpenTitleBook()} aria-label="칭호 도감 열기"><span aria-hidden="true">🏆</span> 도감</button>
          {!publicMode && <button type="button" onClick={openStatSheet} aria-label="스탯 보기"><BarChart3 size={14} aria-hidden="true"/> 스탯</button>}
          {isSelf && <button type="button" onClick={() => setPickerOpen(true)} aria-label="캐릭터 변경">캐릭터</button>}
        </div>
      </header>

      <section
        className={'char-stage theme-' + focusEquipped.bg + ' aura-' + focusEquipped.aura + ' frame-' + focusEquipped.frame + ' particle-' + focusEquipped.particle + ' badge-' + focusEquipped.badge + (bgImage ? ' has-bg-image' : '')}
        style={bgImage ? { backgroundImage: 'url(' + bgImage + ')' } : undefined}
        aria-label={displayName + ' 캐릭터 스테이지'}
      >
        <div className="char-aura" aria-hidden="true"/>
        <div className="char-particles" aria-hidden="true">{[...Array(12)].map((_, i) => <i key={i}/>)}</div>
        <div className="char-avatar-wrap" style={{ '--avatar-accent': avatar.accent }}>
          {badgeImage && badgeKey === 'badge_wings' && <img className="char-badge-3d char-badge-wings" src={badgeImage} alt="" aria-hidden="true" draggable="false" decoding="async"/>}
          <AvatarTurntable avatarId={avatar.id} label={displayName + ' 캐릭터'} />
          {badgeImage && badgeKey === 'badge_crown' && <img className="char-badge-3d char-badge-crown" src={badgeImage} alt="" aria-hidden="true" draggable="false" decoding="async"/>}
          {badgeImage && badgeKey === 'badge_bolt' && <img className="char-badge-3d char-badge-bolt" src={badgeImage} alt="" aria-hidden="true" draggable="false" decoding="async"/>}
        </div>
        <div className="char-frame" aria-hidden="true"/>
      </section>

      <footer className="char-bottombar">
        <div className="char-summary-row">
          <span className={'char-ovr tier-' + (tierOf(ovr) || 'bronze')} title="최근 업무일지 기준 OVR"><strong>{ovr ?? '—'}</strong><small>OVR</small></span>
          <button type="button" className={'char-lv-pill' + (ss.maxed ? ' is-max' : '')} onClick={() => setSeasonOpen(true)} title="시즌 레벨 · 캐릭터 해금 로드 보기" aria-label={'시즌 레벨 ' + ss.shortLabel + ' Lv.' + ss.level + ' · 해금 로드 보기'} aria-haspopup="dialog"><em>{ss.shortLabel}</em><span>Lv.<strong>{ss.level}</strong></span></button>
          <button
            type="button"
            className={'char-title-badge field-title-pill ' + (representative ? representative.tier : 'normal')}
            onClick={() => setTitleOpen(true)}
            aria-haspopup="dialog"
            aria-label={(representative ? representative.name : '루키 플레이어') + ' 칭호 자세히 보기'}
            title="대표 칭호 자세히 보기"
          >
            {representative ? representative.emoji + ' ' + representative.name : '🌱 루키 플레이어'}
          </button>
          <span className="char-avatar-tag" title={avatar.desc}>{avatar.name} · {avatar.statLabel}</span>
        </div>
        <button type="button" className="char-xp-row" onClick={() => setSeasonOpen(true)} title="시즌 레벨 · 캐릭터 해금 로드" aria-label={ss.shortLabel + ' 시즌 XP ' + ss.currentInLevel + ' / ' + ss.stepXp + ' · 해금 로드 열기'} aria-haspopup="dialog">
          <span className="char-xp-track" aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, ss.progressPct)) + '%' }} /></span>
          <small>{ss.maxed ? 'MAX' : 'XP ' + ss.currentInLevel + ' / ' + ss.stepXp}</small>
        </button>
        {publicMode ? (
          <div className="char-public-mode" role="note">
            <Lock size={12} aria-hidden="true"/>
            <span><b>공개 프로필 모드</b> · 캐릭터 · 칭호 · 시즌 레벨만 표시돼요</span>
          </div>
        ) : (
          <div className="char-gauges">
            <button type="button" className="char-gauge char-gauge-monthly" onClick={() => onOpenGoalBasis && onOpenGoalBasis()} title="월간 목표 산출 근거 보기">
              <div className="char-gauge-head">
                <span>월간 목표</span>
                <b>{mp.actual ?? '-'}/{mp.target ?? '-'}만원 · {mp.ratePercent ?? 0}%</b>
              </div>
              <div className={'char-gauge-track' + (Number(mp.ratePercent || 0) >= 100 ? ' is-complete' : '')}><i style={{ width: Math.max(0, Math.min(100, Number(mp.ratePercent || 0))) + '%' }}/></div>
            </button>
            {wp ? (
              <button type="button" className="char-gauge char-gauge-weekly" onClick={() => onOpenGoalBasis && onOpenGoalBasis()} title="월간 목표 산출 근거 보기">
                <div className="char-gauge-head">
                  <span>주간 목표</span>
                  <b>{wp.actual}/{wp.weeklyTarget}만원 · {wp.pct}%</b>
                </div>
                <div className={'char-gauge-track' + (wp.pct >= 100 ? ' is-complete' : '')}><i style={{ width: Math.max(0, Math.min(100, wp.pct)) + '%' }}/></div>
              </button>
            ) : (
              <div className="char-gauge char-gauge-weekly is-empty">
                <div className="char-gauge-head"><span>주간 목표</span><b>기록 없음</b></div>
                <div className="char-gauge-track"><i style={{ width: '0%' }}/></div>
              </div>
            )}
          </div>
        )}
      </footer>

      <AvatarPickerModal
        open={pickerOpen}
        currentId={avatar.id}
        memberName={displayName}
        seasonStats={ss}
        maxLevelEver={ss.maxLevelEver}
        isAdmin={isAdmin}
        shortLabel={ss.shortLabel}
        onClose={() => setPickerOpen(false)}
        onPick={(id) => { const res = onPickAvatar ? onPickAvatar(id) : undefined; if (res !== false) setPickerOpen(false); }}
      />

      <SeasonRoadmapModal
        open={seasonOpen}
        stats={ss}
        displayName={displayName}
        isAdmin={isAdmin}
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
        />
      )}

      {memberSheet && sheetPortal(
        <div className="char-sheet-bg" role="presentation" onClick={() => setMemberSheet(false)}>
          <section className="char-sheet char-member-sheet" role="dialog" aria-modal="true" aria-label="팀원 전환" onClick={(e) => e.stopPropagation()}>
            <div className="char-sheet-head">
              <div><span className="coach-eyebrow">CHAMPIONS · ROSTER</span><h3>팀원 전환</h3></div>
              <button type="button" className="char-sheet-close" onClick={() => setMemberSheet(false)} aria-label="닫기"><X size={18}/></button>
            </div>
            <label className="char-sheet-search">
              <Search size={15} aria-hidden="true"/>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="이름 또는 팀 검색" aria-label="팀원 검색"/>
            </label>
            <div className="char-sheet-list">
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
              {!filteredMembers.length && <p className="char-sheet-empty">검색 결과가 없어요.</p>}
            </div>
          </section>
        </div>
      )}

      {statSheet && sheetPortal(
        <div className="char-sheet-bg stat-sheet-bg" role="presentation" onClick={() => setStatSheet(false)}>
          <section className="char-sheet char-stat-sheet" role="dialog" aria-modal="true" aria-label={displayName + ' 스탯'} onClick={(e) => e.stopPropagation()}>
            <div className="char-sheet-head char-stat-head">
              <div><span className="coach-eyebrow">CHAMPIONS · STATS</span><h3>{displayName} 스탯</h3></div>
              <button type="button" className="char-sheet-close" onClick={() => setStatSheet(false)} aria-label="닫기"><X size={18}/></button>
            </div>
            <div className="char-sheet-scroll char-stat-scroll">
              {availableMonths && availableMonths.length > 0 && (
                <label className="char-stat-month">
                  <span>조회 월</span>
                  <select value={selectedGrowthMonth} onChange={(e) => onSelectMonth && onSelectMonth(e.target.value)} aria-label="조회 월 선택">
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
                  <span className="stat-hex-kicker">FIFA · 6축 레이더</span>
                  <span className="stat-hex-ovr">OVR <b>{ovr ?? '—'}</b></span>
                </div>
                <HexRadar stats={stats} activeIndex={activeStat} onSelect={setActiveStat} />
                {activeStatObj && (
                  <div className="stat-hex-detail" key={activeStatObj.name}>
                    <div className="stat-hex-detail-head">
                      <span className="stat-hex-name">{activeStatObj.name}</span>
                      <b className="stat-hex-score">{activeStatObj.value ?? '—'}<small>점</small></b>
                    </div>
                    <div className="stat-hex-row"><small>계산 공식</small><code>{activeStatObj.formula}</code></div>
                    <div className="stat-hex-row"><small>내 실측</small><b>{activeStatObj.actual}</b></div>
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

              <div className="char-stat-basis">
                <div className="char-stat-basis-head"><b>월간 목표 산출 근거</b><span>{mp.targetStageLabel || '산출 전'}</span></div>
                <p>{mp.targetDetail || mp.targetBasis || '업무일지 기록이 없어 목표를 계산할 수 없습니다.'}</p>
                <button type="button" className="char-stat-link" onClick={() => { setStatSheet(false); if (onOpenGoalBasis) onOpenGoalBasis(); }}>산출 근거 자세히 보기 →</button>
              </div>
              <div className="char-stat-titles">
                <div className="char-stat-basis-head"><b>보유 칭호 {unlockedTitles.length} / {(titles || []).length}</b><button type="button" className="char-stat-link" onClick={() => { setStatSheet(false); if (onOpenTitleBook) onOpenTitleBook(); }}>칭호 도감 →</button></div>
                {unlockedTitles.length ? (
                  <div className="char-stat-title-pills">
                    {unlockedTitles.map((t) => <span key={t.id} className={'field-title-pill ' + t.tier}>{t.emoji} {t.name}</span>)}
                  </div>
                ) : <p className="char-sheet-empty">아직 획득한 칭호가 없어요.</p>}
              </div>
              <p className="char-stat-note">💎 다이아 {formatDiamonds(diamondBalance || 0)} · 꾸미기 아이템은 스토어 {'>'} 💎 다이아에서 구매·장착할 수 있어요.</p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
