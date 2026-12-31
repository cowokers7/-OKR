import React from 'react';
import RewardRevealModal from './RewardRevealModal';

/**
 * 🦊 v27 캐릭터 해금 풀스크린 등장 연출 — v30 부터 RewardRevealModal 로 확장·이전.
 * 기존 호출부(entries: [{ id, avatarId, name, emoji, level, points, diamonds }]) 호환 래퍼.
 */
export default function CharacterUnlockModal({ entries = [], onClose, onViewCharacter }) {
  const list = (Array.isArray(entries) ? entries : [])
    .filter((e) => e && e.avatarId)
    .map((e) => ({ ...e, kind: 'unlock' }));
  if (!list.length) return null;
  return <RewardRevealModal entries={list} onClose={onClose} onViewCharacter={onViewCharacter}/>;
}
