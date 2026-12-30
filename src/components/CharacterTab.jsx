import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, Trophy, BarChart3, Check } from 'lucide-react';
import AvatarTurntable from './AvatarTurntable';
import AvatarPickerModal from './AvatarPickerModal';
import SeasonRoadmapModal from './SeasonRoadmapModal';
import { getAvatar, avatarHeadUrl } from '../lib/avatars';
import { formatDiamonds } from '../lib/diamonds';

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const sum = (list, key) => list.reduce((a, r) => a + n(r[key]), 0);
const uniqueDays = (list) => new Set(list.map((r) => String(r.report_date || '').slice(0, 10)).filter(Boolean)).size;
const score = (value, max) => (value == null || !Number.isFinite(value) ? null : Math.max(40, Math.min(99, Math.round(40 + Math.max(0, value) / max * 59))));

function statsFor(list) {
  const contacts = sum(list, 'contacts'), closes = sum(list, 'closes'), hours = sum(list, 'field_hours');
  const devRows = list.filter((r) => Number(r.development_amount) < 100);
  const devSales = sum(devRows, 'sales');
  const dev = devRows.reduce((a, r) => a + n(r.development_amount), 0);
  const days = uniqueDays(list);
  const positive = new Set(list.filter((r) => n(r.sales) > 0).map((r) => String(r.report_date || '').slice(0, 10))).size;
  return [
    { name: '돌파력', value: hours > 0 ? score(contacts / hours, 8) : null, detail: hours > 0 ? '시간당 ' + (contacts / hours).toFixed(1) + '명' : '컨택·필드시간 기록 없음' },
    { name: '마무리', value: contacts > 0 ? score(closes / contacts, 0.5) : null, detail: contacts > 0 ? '클로즈율 ' + (closes / contacts * 100).toFixed(1) + '%' : '컨택 기록 없음' },
    { name: '화력', value: devSales > 0 ? score(dev / devSales, 2.5) : null, detail: devSales > 0 ? '건당 ' + Math.round(dev / devSales * 10000).toLocaleString('ko-KR') + '원' : '세일즈 기록 없음' },
    { name: '지구력', value: days > 0 ? Math.min(99, Math.round(40 + Math.min(80, hours) / 80 * 35 + Math.min(20, days) / 20 * 24)) : null, detail: days > 0 ? hours.toFixed(1) + '시간 · ' + days + '일' : '출근 기록 없음' },
    { name: '안정감', value: days > 0 ? score(positive / days, 1) : null, detail: days > 0 ? '제로 방어 ' + (positive / days * 100).toFixed(0) + '%' : '출근 기록 없음' },
    { name: '효율성', value: hours > 0 ? score(dev / hours, 10) : null, detail: hours > 0 ? '시간당 ' + Math.round(dev / hours * 10000).toLocaleString('ko-KR') + '원' : '개발액·필드시간 기록 없음' },
  ];
}

function tierOf(v) { return v == null ? '' : v >= 90 ? 'ace' : v >= 80 ? 'platinum' : v >= 70 ? 'gold' : v >= 55 ? 'silver' : 'bronze'; }

const suffix = (id, prefix) => String(id || '').replace(new RegExp('^' + prefix + '_'), '');

export default function CharacterTab({
  canBrowse, profileName, members, selectedMemberId, onSelectMember,
  titles, representative, ovr, rows, avatarId, isSelf, onPickAvatar, onOpenTitleBook,
  monthlyProgress, weeklyGoalProgress, onOpenGoalBasis, equipped,
  selectedGrowthMonth, availableMonths, onSelectMonth, memberName, diamondBalance,
  seasonStats, isAdmin = false,
}) {
  const avatar = getAvatar(avatarId);
  const [memberSheet, setMemberSheet] = useState(false);
  const [statSheet, setStatSheet] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [seasonOpen, setSeasonOpen] = useState(false);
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

  const mp = monthlyProgress || {};
  const wp = weeklyGoalProgress;
  const focusEquipped = {
    bg: suffix(equipped?.bg?.id || 'bg_navy', 'bg'),
    aura: suffix(equipped?.aura?.id || 'aura_default', 'aura'),
    frame: suffix(equipped?.frame?.id || 'frame_default', 'frame'),
    particle: suffix(equipped?.particle?.id || 'particle_none', 'particle'),
    badge: suffix(equipped?.badge?.id || 'badge_none', 'badge'),
  };
  const badgeIcon = equipped?.badge?.icon || '';

  const sheetPortal = (node) => (typeof document !== 'undefined' ? createPortal(node, document.body) : node);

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
          <button type="button" onClick={() => setStatSheet(true)} aria-label="스탯 보기"><BarChart3 size={14} aria-hidden="true"/> 스탯</button>
          {isSelf && <button type="button" onClick={() => setPickerOpen(true)} aria-label="캐릭터 변경">캐릭터</button>}
        </div>
      </header>

      <section
        className={'char-stage theme-' + focusEquipped.bg + ' aura-' + focusEquipped.aura + ' frame-' + focusEquipped.frame + ' particle-' + focusEquipped.particle + ' badge-' + focusEquipped.badge}
        aria-label={displayName + ' 캐릭터 스테이지'}
      >
        <div className="char-aura" aria-hidden="true"/>
        <div className="char-particles" aria-hidden="true">{[...Array(12)].map((_, i) => <i key={i}/>)}</div>
        {badgeIcon && <div className="char-badge" aria-hidden="true">{badgeIcon}</div>}
        <div className="char-avatar-wrap" style={{ '--avatar-accent': avatar.accent }}>
          <AvatarTurntable avatarId={avatar.id} label={displayName + ' 캐릭터'} />
        </div>
        <div className="char-frame" aria-hidden="true"/>
      </section>

      <footer className="char-bottombar">
        <div className="char-summary-row">
          <span className={'char-ovr tier-' + (tierOf(ovr) || 'bronze')} title="최근 업무일지 기준 OVR"><strong>{ovr ?? '—'}</strong><small>OVR</small></span>
          <button type="button" className={'char-lv-pill' + (ss.maxed ? ' is-max' : '')} onClick={() => setSeasonOpen(true)} title="시즌 레벨 · 캐릭터 해금 로드 보기" aria-label={'시즌 레벨 ' + ss.shortLabel + ' Lv.' + ss.level + ' · 해금 로드 보기'} aria-haspopup="dialog"><em>{ss.shortLabel}</em><span>Lv.<strong>{ss.level}</strong></span></button>
          <span className={'char-title-badge field-title-pill ' + (representative ? representative.tier : 'normal')}>
            {representative ? representative.emoji + ' ' + representative.name : '🌱 루키 플레이어'}
          </span>
          <span className="char-avatar-tag" title={avatar.desc}>{avatar.name} · {avatar.statLabel}</span>
        </div>
        <button type="button" className="char-xp-row" onClick={() => setSeasonOpen(true)} title="시즌 레벨 · 캐릭터 해금 로드" aria-label={ss.shortLabel + ' 시즌 XP ' + ss.currentInLevel + ' / ' + ss.stepXp + ' · 해금 로드 열기'} aria-haspopup="dialog">
          <span className="char-xp-track" aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, ss.progressPct)) + '%' }} /></span>
          <small>{ss.maxed ? 'MAX' : 'XP ' + ss.currentInLevel + ' / ' + ss.stepXp}</small>
        </button>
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
        <div className="char-sheet-bg" role="presentation" onClick={() => setStatSheet(false)}>
          <section className="char-sheet char-stat-sheet" role="dialog" aria-modal="true" aria-label={displayName + ' 스탯'} onClick={(e) => e.stopPropagation()}>
            <div className="char-sheet-head">
              <div><span className="coach-eyebrow">CHAMPIONS · STATS</span><h3>{displayName} 스탯</h3></div>
              <button type="button" className="char-sheet-close" onClick={() => setStatSheet(false)} aria-label="닫기"><X size={18}/></button>
            </div>
            <div className="char-sheet-scroll">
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
              <div className="char-stat-grid">
                {stats.map((s) => (
                  <div className="char-stat" key={s.name}>
                    <div className="char-stat-top"><b>{s.name}</b><span>{s.value ?? '—'}</span></div>
                    <small>{s.detail}</small>
                    <i><em style={{ width: (s.value ?? 0) + '%' }}/></i>
                  </div>
                ))}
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
