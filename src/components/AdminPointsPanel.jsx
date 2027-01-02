import React, { useEffect, useMemo, useState } from 'react';
import { Coins, Save, PlusCircle, MinusCircle } from 'lucide-react';
import { DEFAULT_POINT_SETTINGS, formatPoints, normalizePointSettings, pointErrorMessage } from '../lib/points';

function dateText(value) {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

const SETTING_FIELDS = [
  ['daily_report_points', '업무일지 등록', '일'],
  ['initiative_points', '실행 과제 완료', '건'],
  ['kr_points', 'KR 100% 달성', '건'],
  ['title_normal_points', '칭호 NORMAL', '회'],
  ['title_rare_points', '칭호 RARE', '회'],
  ['title_epic_points', '칭호 EPIC', '회'],
  ['title_legend_points', '칭호 LEGEND', '회'],
];

export default function AdminPointsPanel({ db, admin, loading, ready, reason, settings, members, ledger, balances, objectives, titleRewards, onRefresh, onReloadAll, notify, onRewardsRefresh }) {
  const [form, setForm] = useState(() => normalizePointSettings(settings || DEFAULT_POINT_SETTINGS));
  const [giftTarget, setGiftTarget] = useState('');
  const [giftTitle, setGiftTitle] = useState('');
  const [giftDesc, setGiftDesc] = useState('');
  const [giftPoints, setGiftPoints] = useState('');
  const [giftDiamonds, setGiftDiamonds] = useState('');
  const [giftIcon, setGiftIcon] = useState('🎁');
  const [busy, setBusy] = useState('');
  const [targetId, setTargetId] = useState('');
  const [mode, setMode] = useState('grant');
  const [amount, setAmount] = useState('');
  const [reasonText, setReasonText] = useState('');
  const [drafts, setDrafts] = useState({});
  const [busyRow, setBusyRow] = useState('');

  useEffect(() => {
    if (settings) setForm(normalizePointSettings(settings));
  }, [settings]);

  const approved = useMemo(() => (members || []).filter(m => m.status === 'approved'), [members]);
  const balanceOf = id => Number((balances || []).find(b => b.user_id === id)?.balance || 0);
  const manualRows = useMemo(() => (ledger || []).filter(r => r.kind === 'manual' || r.kind === 'adjust').slice(0, 20), [ledger]);
  const memberName = id => (members || []).find(m => m.id === id)?.full_name || '팀원';

  async function saveSettings(e) {
    e.preventDefault();
    if (!admin || busy) return;
    const vals = {};
    for (const [key] of SETTING_FIELDS) {
      const n = Number(form[key]);
      if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n || n > 1000000) {
        notify('포인트 단가는 0 ~ 1,000,000 사이의 정수로 입력해 주세요.');
        return;
      }
      vals[key] = n;
    }
    setBusy('settings');
    try {
      const { error } = await db.rpc('admin_update_point_settings', {
        p_daily_report_points: vals.daily_report_points,
        p_initiative_points: vals.initiative_points,
        p_kr_points: vals.kr_points,
        p_title_normal_points: vals.title_normal_points,
        p_title_rare_points: vals.title_rare_points,
        p_title_epic_points: vals.title_epic_points,
        p_title_legend_points: vals.title_legend_points,
      });
      if (error) throw error;
      notify('포인트 단가를 저장했습니다.');
      await onRefresh();
    } catch (err) {
      notify('단가 저장 실패: ' + pointErrorMessage(err));
    } finally { setBusy(''); }
  }

  async function submitManual(e) {
    e.preventDefault();
    if (!admin || busy) return;
    const n = Number(amount);
    if (!targetId) { notify('대상 팀원을 선택해 주세요.'); return; }
    if (!Number.isFinite(n) || n <= 0 || Math.floor(n) !== n) { notify('지급/회수 포인트는 1P 이상의 정수로 입력해 주세요.'); return; }
    if (!reasonText.trim()) { notify('사유를 입력해 주세요. (필수)'); return; }
    const delta = mode === 'grant' ? n : -n;
    setBusy('manual');
    try {
      const { data, error } = await db.rpc('admin_adjust_points', { p_user_id: targetId, p_delta: delta, p_reason: reasonText.trim() });
      if (error) throw error;
      notify(`${delta > 0 ? '지급' : '회수'} 완료 · ${memberName(targetId)} ${delta > 0 ? '+' : ''}${formatPoints(delta)}P · 잔액 ${formatPoints(data?.balance ?? balanceOf(targetId) + delta)}P`);
      setAmount('');
      setReasonText('');
      await onRefresh();
    } catch (err) {
      notify('포인트 조정 실패: ' + pointErrorMessage(err));
    } finally { setBusy(''); }
  }

  async function submitGift(e) {
    e.preventDefault();
    if (!admin || busy) return;
    const pts = giftPoints.trim() === '' ? 0 : Number(giftPoints);
    const dia = giftDiamonds.trim() === '' ? 0 : Number(giftDiamonds);
    if (!giftTarget) { notify('대상 팀원을 선택해 주세요.'); return; }
    if (!giftTitle.trim()) { notify('보상 이름을 입력해 주세요.'); return; }
    if (!Number.isFinite(pts) || pts < 0 || Math.floor(pts) !== pts || pts > 1000000) { notify('포인트 보상은 0 ~ 1,000,000 사이의 정수로 입력해 주세요.'); return; }
    if (!Number.isFinite(dia) || dia < 0 || Math.floor(dia) !== dia || dia > 100000) { notify('다이아 보상은 0 ~ 100,000 사이의 정수로 입력해 주세요.'); return; }
    if (pts === 0 && dia === 0) { notify('포인트 또는 다이아를 1 이상 입력해 주세요.'); return; }
    setBusy('gift');
    try {
      const { error } = await db.rpc('admin_grant_reward', {
        p_user_id: giftTarget, p_title: giftTitle.trim(), p_description: giftDesc.trim(),
        p_points: pts, p_diamonds: dia, p_icon: giftIcon.trim() || '🎁',
      });
      if (error) throw error;
      notify('🎁 ' + memberName(giftTarget) + '님 보상함에 보냈습니다 · ' + giftTitle.trim());
      setGiftTitle(''); setGiftDesc(''); setGiftPoints(''); setGiftDiamonds('');
      if (onRewardsRefresh) await onRewardsRefresh();
    } catch (err) {
      notify('보상함 선물 실패: ' + (err?.message || '다시 시도해 주세요.'));
    } finally { setBusy(''); }
  }

  const krBase = Number(settings?.kr_points ?? 3000); // v69: KR 3,000P · 💎150
  const taskBase = Number(settings?.initiative_points ?? 250); // v68/v69: 실행 과제 250P · 💎25 유지
  const activeObjectives = (objectives || []).filter(o => o && o.objective_status !== 'completed');

  async function saveReward(kind, id, basePoints) {
    if (!admin || busyRow) return;
    const key = kind + id;
    const raw = String(drafts[key] ?? '').trim();
    let val = null;
    if (raw !== '') {
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n || n > 1000000) {
        notify('개별 보상 포인트는 0 ~ 1,000,000 사이의 정수로 입력해 주세요.');
        return;
      }
      val = n === basePoints ? null : n;
    }
    setBusyRow(key);
    try {
      const table = kind === 'kr' ? 'key_results' : 'initiatives';
      const { error } = await db.from(table).update({ reward_points: val }).eq('id', id);
      if (error) throw error;
      notify(val === null ? `기본 단가(${formatPoints(basePoints)}P)로 되돌렸습니다.` : `개별 보상을 ${formatPoints(val)}P로 저장했습니다.`);
      setDrafts(d => ({ ...d, [key]: '' }));
      if (onReloadAll) await onReloadAll();
    } catch (err) {
      notify('개별 보상 조정 실패: ' + pointErrorMessage(err));
    } finally { setBusyRow(''); }
  }

  function rewardRow(kind, item, basePoints, ownerName) {
    const key = kind + item.id;
    const stored = item.reward_points === null || item.reward_points === undefined ? '' : String(item.reward_points);
    const value = drafts[key] !== undefined ? drafts[key] : stored;
    return (
      <div className="admin-reward-row" key={key}>
        <span className={'admin-reward-kind ' + kind}>{kind === 'kr' ? 'KR' : '과제'}</span>
        <div className="admin-reward-main">
          <b>{item.title}</b>
          <small>{ownerName} · 기본 {formatPoints(basePoints)}P{stored !== '' ? ' · 현재 ' + formatPoints(stored) + 'P' : ''}</small>
        </div>
        <div className="admin-reward-input">
          <input type="number" min="0" max="1000000" step="1" inputMode="numeric" disabled={!ready} value={value} placeholder={String(basePoints)} onChange={e => setDrafts(d => ({ ...d, [key]: e.target.value }))} aria-label={(kind === 'kr' ? 'KR' : '실행 과제') + ' 보상 포인트'}/>
          <b>P</b>
          <button type="button" className="small-btn" disabled={!ready || busyRow === key} onClick={() => saveReward(kind, item.id, basePoints)}>{busyRow === key ? '저장 중…' : '저장'}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-points">
      <div className="welcome"><div><h1>포인트 관리</h1><p>포인트 단가를 정하고, 팀원에게 수동으로 지급하거나 회수합니다. (사유 필수)</p></div></div>
      {loading && <div className="points-loading">포인트 정보 불러오는 중…</div>}
      {!loading && !ready && (
        <div className="points-setup-banner" role="status">
          <b>포인트·샵 DB 준비 중입니다 (마이그레이션 적용 필요)</b>
          <span>{reason || '포인트 설정을 불러오지 못했어요. 잠시 뒤 다시 확인해 주세요.'}</span>
        </div>
      )}

      <section className="panel admin-panel">
        <h3><Coins size={17}/> 포인트 단가 설정 <small>1P = 1원 · 2027-01-01부터 신규분만</small></h3>
        <form onSubmit={saveSettings} className="admin-settings-form">
          <div className="admin-settings-grid">
            {SETTING_FIELDS.slice(0, 3).map(([key, label, unit]) => (
              <label key={key}>
                <span>{label} <em>/ {unit}</em></span>
                <div className="admin-setting-input">
                  <input type="number" min="0" max="1000000" step="1" inputMode="numeric" value={form[key]} disabled={!ready} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}/>
                  <b>P</b>
                </div>
              </label>
            ))}
          </div>
          <p className="admin-title-tier-note">※ 현재 {(Object.keys(titleRewards || {}).length || 75)}종 개별 배점표가 우선 적용되며, 아래 등급별 값은 신규 기본값입니다.</p>
          <div className="admin-settings-grid admin-settings-title-grid">
            {SETTING_FIELDS.slice(3).map(([key, label, unit]) => (
              <label key={key}>
                <span>{label} <em>/ {unit}</em></span>
                <div className="admin-setting-input">
                  <input type="number" min="0" max="1000000" step="1" inputMode="numeric" value={form[key]} disabled={!ready} onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}/>
                  <b>P</b>
                </div>
              </label>
            ))}
          </div>
          <button type="submit" className="primary" disabled={!ready || busy === 'settings'}><Save size={16}/> {busy === 'settings' ? '저장 중…' : '단가 저장'}</button>
        </form>
      </section>

      <section className="panel admin-panel">
        <h3>수동 지급 / 회수 <small>사유 필수 · 원장에 기록됩니다</small></h3>
        <form onSubmit={submitManual} className="admin-manual-form">
          <div className="admin-manual-row">
            <label>대상 팀원
              <select value={targetId} onChange={e => setTargetId(e.target.value)} disabled={!ready}>
                <option value="">팀원 선택</option>
                {approved.map(m => <option key={m.id} value={m.id}>{(m.full_name || m.email || '이름 없음')} · 보유 {formatPoints(balanceOf(m.id))}P</option>)}
              </select>
            </label>
            <label>구분
              <div className="admin-manual-mode">
                <button type="button" className={mode === 'grant' ? 'active grant' : ''} onClick={() => setMode('grant')}><PlusCircle size={14}/> 지급</button>
                <button type="button" className={mode === 'deduct' ? 'active deduct' : ''} onClick={() => setMode('deduct')}><MinusCircle size={14}/> 회수</button>
              </div>
            </label>
            <label>포인트(P)
              <input type="number" min="1" step="1" inputMode="numeric" value={amount} disabled={!ready} onChange={e => setAmount(e.target.value)} placeholder="예: 1000"/>
            </label>
          </div>
          <label>사유 (필수)
            <input value={reasonText} maxLength={120} disabled={!ready} onChange={e => setReasonText(e.target.value)} placeholder="예: 12월 우수 실행 과제 보너스"/>
          </label>
          <button type="submit" className={'primary manual-submit ' + mode} disabled={!ready || busy === 'manual'}>
            {busy === 'manual' ? '처리 중…' : mode === 'grant' ? '포인트 지급' : '포인트 회수'}
          </button>
        </form>
      </section>

      <section className="panel admin-panel">
        <h3>🎁 보상함 선물 <small>특수 · 이벤트 보상 — 팀원 보상함에 담기며, 받기 전까지 대기 상태로 남습니다</small></h3>
        <form onSubmit={submitGift} className="admin-manual-form">
          <div className="admin-manual-row">
            <label>대상 팀원
              <select value={giftTarget} onChange={e => setGiftTarget(e.target.value)} disabled={!ready}>
                <option value="">팀원 선택</option>
                {approved.map(m => <option key={m.id} value={m.id}>{m.full_name || m.email || '이름 없음'}</option>)}
              </select>
            </label>
            <label>보상 이름
              <input value={giftTitle} maxLength={120} disabled={!ready} onChange={e => setGiftTitle(e.target.value)} placeholder="예: 보상함 오픈 기념"/>
            </label>
          </div>
          <div className="admin-manual-row">
            <label>포인트(P)
              <input type="number" min="0" step="1" inputMode="numeric" value={giftPoints} disabled={!ready} onChange={e => setGiftPoints(e.target.value)} placeholder="0"/>
            </label>
            <label>다이아(💎)
              <input type="number" min="0" step="1" inputMode="numeric" value={giftDiamonds} disabled={!ready} onChange={e => setGiftDiamonds(e.target.value)} placeholder="0"/>
            </label>
            <label>아이콘
              <input value={giftIcon} maxLength={4} disabled={!ready} onChange={e => setGiftIcon(e.target.value)} placeholder="🎁"/>
            </label>
          </div>
          <label>설명 (선택)
            <input value={giftDesc} maxLength={240} disabled={!ready} onChange={e => setGiftDesc(e.target.value)} placeholder="예: 이벤트 참여 감사 보상"/>
          </label>
          <button type="submit" className="primary manual-submit grant" disabled={!ready || busy === 'gift'}>
            {busy === 'gift' ? '보내는 중…' : '🎁 보상함에 보내기'}
          </button>
        </form>
      </section>

      <section className="panel admin-panel">
        <h3>실행 과제 · KR 개별 보상 조정 <small>비우면 기본 단가 · 과제/KR 1건당 적립 포인트</small></h3>
        {!ready && <p className="muted">마이그레이션 적용 후 조정할 수 있습니다.</p>}
        {activeObjectives.length === 0 && <p className="muted">진행 중인 목표가 없습니다.</p>}
        {activeObjectives.map(o => {
          const krs = o.key_results || [];
          const tasks = krs.flatMap(k => k.initiatives || []);
          const ownerOf = id => (members || []).find(m => m.id === id)?.full_name || '담당자 미지정';
          return (
            <details className="admin-reward-group" key={o.id}>
              <summary>{o.title} <small>KR {krs.length} · 과제 {tasks.length}</small></summary>
              <div className="admin-reward-list">
                {krs.map(k => rewardRow('kr', k, krBase, ownerOf(k.owner_id)))}
                {krs.flatMap(k => (k.initiatives || []).map(i => rewardRow('task', i, taskBase, ownerOf(i.assigned_to))))}
              </div>
            </details>
          );
        })}
      </section>

      <section className="panel admin-panel">
        <h3>팀원 보유 포인트</h3>
        <div className="admin-balance-list">
          {approved.map(m => (
            <div key={m.id} className="admin-balance-row">
              <b>{m.full_name || m.email}</b>
              <span>🪙 {ready ? formatPoints(balanceOf(m.id)) : '—'}P</span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel admin-panel">
        <h3>최근 수동 조정 내역</h3>
        {manualRows.length === 0 ? <p className="muted">아직 수동 지급/회수 내역이 없습니다.</p> : (
          <div className="admin-manual-list">
            {manualRows.map(r => (
              <div key={r.id} className="admin-manual-item">
                <span className={'delta ' + (Number(r.delta) >= 0 ? 'plus' : 'minus')}>{Number(r.delta) > 0 ? '+' : ''}{formatPoints(r.delta)}P</span>
                <div><b>{memberName(r.user_id)} · {r.meta?.reason || r.title}</b><small>{dateText(r.created_at)} · 발생 {memberName(r.created_by)}</small></div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
