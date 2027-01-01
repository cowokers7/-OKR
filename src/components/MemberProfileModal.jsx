import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronRight } from 'lucide-react';
import { getAvatar } from '../lib/avatars';
import { avatarFit, skinFit, fitVars } from '../lib/charScale';
import AvatarTurntable from './AvatarTurntable';
import AmbientWeatherLayer from './AmbientWeatherLayer';
import TapFxOverlay from './TapFxOverlay';

const STAT6_NAMES = ['돌파력', '마무리', '화력', '지구력', '안정감', '효율성'];
const suffix = (id, prefix) => String(id || '').replace(new RegExp('^' + prefix + '_'), '');
const tierOf = (v) => (v == null ? '' : v >= 90 ? 'ace' : v >= 80 ? 'platinum' : v >= 70 ? 'gold' : v >= 55 ? 'silver' : 'bronze');

/**
 * 홈 '최근 소식'에서 팀원을 탭하면 열리는 미니 프로필 모달.
 * 공개 정보만 표시(3D 캐릭터 · 이름 · 팀 · OVR · Q1 Lv.N · 대표 칭호 · 보유 칭호 수) — 매출·개발 금액·목표 금액·수정 버튼은 절대 넣지 않는다.
 * v16: 장착한 100벌 스킨이 있으면 정면 스킨 컷아웃으로 표시, 프레임은 4모서리 코너 브래킷으로 표시.
 */
export default function MemberProfileModal({ open, member, equipped, onClose, onViewCharacter }) {
  const [tapFx, setTapFx] = useState(null);
  const tapSeqRef = useRef(0);
  const tapFxItem = equipped?.tap_fx || null;
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose && onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  useEffect(() => { if (!open) setTapFx(null); }, [open]);

  if (!open || !member) return null;
  const avatar = getAvatar(member.avatarId);
  const ss = member.seasonStats || { shortLabel: 'Q1', level: 1, maxed: false };
  const bgItem = equipped?.bg || null;
  const bgImage = bgItem && bgItem.image ? bgItem.image : '';
  const skin = equipped?.skin || null;
  // v20: 360° 시트가 있는 스킨이면 진짜 360° 턴테이블로 렌더링 (다른 팀원 스킨도 그대로 회전)
  const skinSheet360 = skin && skin.hasSheet360 && skin.sheetUrl ? skin.sheetUrl : '';
  const focus = {
    bg: suffix(bgItem?.id || 'bg_default', 'bg'),
  };
  const ambientItem = (equipped && equipped.ambient) || null;
  const bgLive = bgItem && bgItem.id === 'bg_award_stage' ? 'award' : (bgItem && bgItem.id === 'bg_paris_terrace' ? 'paris' : '');
  const fireTapFx = (e) => {
    if (!tapFxItem || !e) return;
    tapSeqRef.current += 1;
    setTapFx({ key: tapSeqRef.current, x: e.clientX, y: e.clientY, item: tapFxItem });
  };
  const rep = member.representative || null;
  const ovr = member.ovr;

  const modal = (
    <div className="mpm-bg" role="presentation" onClick={onClose}>
      <section className="mpm" role="dialog" aria-modal="true" aria-label={member.name + ' 미니 프로필'} onClick={(e) => e.stopPropagation()}>
        <div className="mpm-head">
          <div>
            <span className="mpm-kicker">CHAMPIONS · PLAYER</span>
            <h3>{member.name} <small>{member.teamName}</small></h3>
          </div>
          <button type="button" className="mpm-close" onClick={onClose} aria-label="닫기"><X size={18}/></button>
        </div>

        <div className={'mpm-stage theme-' + focus.bg + (bgImage ? ' has-bg-image' : '') + (skin ? ' has-skin' : '') + (bgLive ? ' bg-live bg-live-' + bgLive : '')}
          style={bgImage ? { '--mpm-bg': 'url(' + bgImage + ')' } : undefined}
          data-bg-id={bgItem ? bgItem.id : ''}>
          {bgLive && (
            <span className={'bg-live-fx is-' + bgLive} aria-hidden="true"><i /><i /><i /><i /><i /></span>
          )}
          <AmbientWeatherLayer item={ambientItem} variant="profile" part="back" />
          <div className={'mpm-char-wrap avatar-' + avatar.id + (skin ? (skinSheet360 ? ' has-skin-360' : ' has-skin') : '')}
            onClick={fireTapFx}
            role="presentation">
            {skin && skinSheet360 ? (
              <AvatarTurntable
                key={skin.id}
                avatarId={avatar.id}
                skinId={skin.id}
                sheetSrc={skinSheet360}
                frontSrc={skin.image}
                label={member.name + ' ' + skin.name + ' 스킨'}
                showHint={false}
              />
            ) : skin ? (
              <img className="mpm-char mpm-skin char-norm" style={fitVars(skinFit(skin.id)?.thumb)} src={skin.image} alt="" draggable="false" decoding="async" loading="lazy"/>
            ) : (
              <img className="mpm-char char-norm" style={fitVars(avatarFit(avatar.id).front)} src={avatar.frontUrl} alt="" draggable="false" decoding="async"/>
            )}
            <span className="mp-contact-shadow" aria-hidden="true"/>
          </div>
          <AmbientWeatherLayer item={ambientItem} variant="profile" part="front" />
        </div>

        <div className="mpm-stats">
          <span className={'mpm-ovr tier-' + (tierOf(ovr) || 'bronze')}><strong>{ovr ?? '—'}</strong><small>OVR</small></span>
          <span className={'mpm-lv' + (ss.maxed ? ' is-max' : '')}><em>{ss.shortLabel || 'Q1'}</em> Lv.<b>{ss.level ?? 1}</b></span>
          <span className={'field-title-pill ' + (rep ? rep.tier : 'normal') + (rep && rep.unlocked && rep.streakTier ? ' has-streak streak-' + rep.streakTier : '')}>{rep ? rep.emoji + ' ' + rep.name : '🌱 루키 플레이어'}{rep && rep.unlocked && rep.streakTier && <i className={'title-streak-chip streak-' + rep.streakTier}>{rep.streakLabel}</i>}</span>
        </div>
        {Array.isArray(member.stats6) && member.stats6.some((v) => v != null) && (
          <div className="mpm-stats6" aria-label="6대 스탯">
            {STAT6_NAMES.map((name, i) => (
              <span key={name} className="mpm-stat6"><small>{name}</small><b>{member.stats6[i] ?? '—'}</b></span>
            ))}
          </div>
        )}
        <div className="mpm-titles">
          <span>보유 칭호 <b>{member.unlockedTitleCount ?? 0}</b> / {member.totalTitleCount ?? 75}</span>
          <span className="mpm-avatar-tag">{avatar.name} · {avatar.statLabel}</span>
        </div>

        <button type="button" className="mpm-go" onClick={() => { if (onViewCharacter) onViewCharacter(member.id); if (onClose) onClose(); }}>
          캐릭터 보러 가기 <ChevronRight size={16} aria-hidden="true"/>
        </button>
      </section>
      <TapFxOverlay burst={tapFx} onDone={(k) => setTapFx((prev) => (prev && prev.key === k ? null : prev))} />
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
