// 보상함(Reward Inbox) 공용 규칙 — 2026-12-31 (v31: 아이콘은 의미 키 → 커스텀 글로시 SVG)
// - DB public.reward_inbox 에 적립된 보상을 '받기' / '모두 받기' 로 수령한다.
// - 업무일지 일일 +100P·시즌 XP 는 기존처럼 즉시 반영(보상함에 넣지 않음).
// - 보상함 적립 대상: ① 칭호 달성 ② KR·실행 과제 완료 ③ 시즌 레벨업·캐릭터 해금·다이아/프레임 ④ 특수·이벤트(관리자 지급)
// - 초기 백필 없음: 이미 point_ledger 로 지급된 이벤트(기존 칭호·KR·수동 지급 등)는
//   후보에서 제외되고, DB sync 단계에서도 claimed 로 정리된다.
// - 시즌 레벨업 보상은 서버(reward_inbox_sync)가 daily_performance_reports 로 직접 계산한다.
//   아래 LEVEL_MILESTONES 는 그 서버 규칙과 1:1 로 맞춘 문서·표시용 상수다.

import { DIAMOND_ITEM_MAP, formatDiamonds } from './diamonds';
import { formatPoints } from './points';
import { AVATAR_EMOJI, AVATARS, getAvatar } from './avatars';
import { rewardIconKey, stripRewardEmoji } from './rewardIcons';

const AVATAR_IDS = new Set(AVATARS.map(a => a.id));

export type RewardCategory = 'title' | 'kr' | 'levelup' | 'special';

export interface RewardInboxItem {
  id: string;
  user_id: string;
  category: RewardCategory;
  reward_type: string;
  event_key: string;
  title: string;
  description: string;
  icon: string;
  points: number;
  diamonds: number;
  item_id: string | null;
  item_name: string | null;
  meta: Record<string, any>;
  status: 'pending' | 'claimed' | 'expired';
  created_at: string;
  claimed_at: string | null;
  created_by?: string | null;
}

export interface RewardCandidate {
  category: 'title' | 'kr';
  event_key: string;
  title: string;
  description: string;
  icon: string;
  points: number;
  meta: Record<string, any>;
}

export interface RewardCategoryDef {
  key: RewardCategory | 'all';
  label: string;
  icon: string;
  empty: string;
}

export const REWARD_CATEGORY_ORDER: RewardCategory[] = ['title', 'kr', 'levelup', 'special'];

export const REWARD_CATEGORY_META: Record<RewardCategory, { label: string; icon: string; empty: string }> = {
  title: { label: '칭호 보상', icon: 'trophy', empty: '아직 받을 칭호 보상이 없어요.' },
  kr: { label: 'KR · 과제 보상', icon: 'target', empty: '아직 받을 KR · 실행 과제 보상이 없어요.' },
  levelup: { label: '레벨업 보상', icon: 'bolt', empty: '레벨을 올리면 다이아와 해금 보상이 여기에 모여요.' },
  special: { label: '특수 보상', icon: 'sparkle', empty: '특수 · 이벤트 보상이 오면 여기에 보여요.' },
};

export const REWARD_CATEGORY_TABS: RewardCategoryDef[] = [
  { key: 'all', label: '전체', icon: 'gift', empty: '아직 받을 보상이 없어요.' },
  ...REWARD_CATEGORY_ORDER.map(k => ({ key: k, label: REWARD_CATEGORY_META[k].label, icon: REWARD_CATEGORY_META[k].icon, empty: REWARD_CATEGORY_META[k].empty })),
];

/** 시즌 레벨 마일스톤 보상 (SQL reward_inbox_sync 와 동일 규칙) */
export const LEVEL_MILESTONES: Array<{ level: number; diamonds: number; itemId: string | null; itemName: string | null }> = [
  { level: 10, diamonds: 100, itemId: null, itemName: null },
  { level: 20, diamonds: 100, itemId: null, itemName: null },
  { level: 30, diamonds: 100, itemId: null, itemName: null },
  { level: 40, diamonds: 100, itemId: null, itemName: null },
  { level: 45, diamonds: 100, itemId: null, itemName: null },
  { level: 50, diamonds: 100, itemId: null, itemName: null }, // v57: 프레임 삭제로 아이템 보상 제거
  { level: 60, diamonds: 100, itemId: null, itemName: null },
  { level: 70, diamonds: 100, itemId: null, itemName: null },
  { level: 75, diamonds: 100, itemId: null, itemName: null },
  { level: 80, diamonds: 100, itemId: null, itemName: null },
  { level: 88, diamonds: 100, itemId: null, itemName: null },
  { level: 90, diamonds: 100, itemId: null, itemName: null },
  { level: 100, diamonds: 500, itemId: null, itemName: null }, // v57: 프레임 삭제로 아이템 보상 제거
];

/** 캐릭터 해금 알림 (2027-01-01 이후 시즌 최고 레벨 기준 · 평생 1회 · SQL reward_inbox_sync 와 동일) — v29 공식 이름 */
export const CHARACTER_UNLOCKS: Array<{ id: string; name: string; level: number }> = [
  { id: 'fox', name: '루비', level: 10 },
  { id: 'wolf', name: '카이', level: 20 },
  { id: 'bear', name: '브루', level: 30 },
  { id: 'cheetah', name: '젯', level: 45 },
  { id: 'owl', name: '노아', level: 60 },
  { id: 'eagle', name: '아크', level: 75 },
  { id: 'tiger', name: '타이', level: 88 },
  { id: 'lion', name: '레오', level: 100 },
];

/** 미션(claimable) → 보상함 후보. 일일 업무일지(+100P)는 보상함에 넣지 않는다. */
export function buildRewardCandidates(missions: any[]): RewardCandidate[] {
  const out: RewardCandidate[] = [];
  const seen = new Set<string>();
  for (const m of missions || []) {
    if (!m || !m.claimable || !m.eventKey || m.preview) continue;
    const key = String(m.eventKey);
    if (seen.has(key)) continue;
    const title = stripRewardEmoji(String(m.title || '보상')).slice(0, 120) || '보상';
    const description = String(m.condition || '').slice(0, 240);
    const points = Math.max(0, Math.round(Number(m.reward) || 0));
    if (m.kind === 'title') {
      if (!m.titleId) continue;
      const scope = m.scope === 'lifetime' ? 'lifetime' : 'monthly';
      out.push({
        category: 'title', event_key: key, title, description, icon: 'trophy', points,
        meta: { title_id: m.titleId, scope, month: scope === 'monthly' ? (m.month || null) : null },
      });
      seen.add(key);
    } else if (m.kind === 'kr' && m.krId) {
      out.push({
        category: 'kr', event_key: key, title, description, icon: 'target', points,
        meta: {
          source: 'kr', kr_id: m.krId, period: m.period || '2027-Q1',
          kr_current: Number.isFinite(Number(m.krCurrent)) ? Number(m.krCurrent) : null,
        },
      });
      seen.add(key);
    } else if (m.kind === 'task' && m.initiativeId) {
      out.push({
        category: 'kr', event_key: key, title, description, icon: 'check', points,
        meta: { source: 'task', initiative_id: m.initiativeId },
      });
      seen.add(key);
    }
  }
  return out;
}

/** DB 행 정규화 (숫자·문자열 안전 변환) */
export function normalizeInboxRow(row: any): RewardInboxItem {
  const cat = String(row?.category || 'special');
  const out: RewardInboxItem = {
    id: String(row?.id || ''),
    user_id: String(row?.user_id || ''),
    category: (REWARD_CATEGORY_ORDER.includes(cat as RewardCategory) ? cat : 'special') as RewardCategory,
    reward_type: String(row?.reward_type || 'points'),
    event_key: String(row?.event_key || ''),
    title: stripRewardEmoji(String(row?.title || '보상')) || '보상',
    description: stripRewardEmoji(String(row?.description || '')),
    icon: rewardIconKey(row?.icon, 'gift'),
    points: Math.max(0, Math.round(Number(row?.points) || 0)),
    diamonds: Math.max(0, Math.round(Number(row?.diamonds) || 0)),
    item_id: row?.item_id ? String(row.item_id) : null,
    item_name: row?.item_name ? String(row.item_name) : null,
    meta: row?.meta && typeof row.meta === 'object' ? row.meta : {},
    status: row?.status === 'claimed' ? 'claimed' : row?.status === 'expired' ? 'expired' : 'pending',
    created_at: String(row?.created_at || ''),
    claimed_at: row?.claimed_at ? String(row?.claimed_at) : null,
    created_by: row?.created_by || null,
  };
  // v29: 캐릭터 해금 행은 DB(구 명칭) item_name·title 이어도 화면엔 공식 이름을 즉시 표시한다.
  if (out.reward_type === 'unlock') {
    const raw = String((out.meta && out.meta.avatar_id) || out.item_id || '');
    if (AVATAR_IDS.has(raw)) {
      const av = getAvatar(raw);
      out.item_id = raw;
      out.item_name = av.name;
      out.title = `${av.name} 캐릭터를 얻었어요`;
    }
  }
  return out;
}

/** 대기(pending) 보상만 — 카테고리 순 → 최신순 정렬 */
export function pendingRewardItems(rows: RewardInboxItem[]): RewardInboxItem[] {
  const rank = (c: RewardCategory) => REWARD_CATEGORY_ORDER.indexOf(c);
  return (rows || [])
    .filter(r => r && r.status === 'pending')
    .sort((a, b) => (rank(a.category) - rank(b.category)) || String(b.created_at).localeCompare(String(a.created_at)) || String(a.id).localeCompare(String(b.id)));
}

/** 최근 수령한 보상 (최신순) */
export function claimedRewardItems(rows: RewardInboxItem[], limit = 5): RewardInboxItem[] {
  return (rows || [])
    .filter(r => r && r.status === 'claimed')
    .sort((a, b) => String(b.claimed_at || '').localeCompare(String(a.claimed_at || '')) || String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, Math.max(0, limit));
}

/** 대기 보상 합계 */
export function pendingRewardTotals(items: RewardInboxItem[]): { count: number; points: number; diamonds: number } {
  return (items || []).reduce((acc, it) => ({
    count: acc.count + 1,
    points: acc.points + Math.max(0, Number(it.points) || 0),
    diamonds: acc.diamonds + Math.max(0, Number(it.diamonds) || 0),
  }), { count: 0, points: 0, diamonds: 0 });
}

/** 수령 완료(claimed) 보상 중 다이아 합계 — 보유 다이아 잔액에 더해진다(DB 영속) */
export function claimedInboxDiamonds(rows: RewardInboxItem[], userId?: string | null): number {
  if (!userId) return 0;
  return (rows || []).reduce((sum, r) => (r && r.user_id === userId && r.status === 'claimed' ? sum + Math.max(0, Number(r.diamonds) || 0) : sum), 0);
}

/** 수령 완료 보상 중 꾸미기 아이템(프레임 등) id — 로컬 보유 목록과 합쳐 휴대폰 변경에도 복원한다 */
export function claimedInboxCosmeticIds(rows: RewardInboxItem[], userId?: string | null): string[] {
  if (!userId) return [];
  const set = new Set<string>();
  for (const r of rows || []) {
    if (!r || r.user_id !== userId || r.status !== 'claimed' || !r.item_id) continue;
    const item = DIAMOND_ITEM_MAP[r.item_id];
    if (item && item.price > 0 && item.slot !== 'skin') set.add(r.item_id);
  }
  return [...set];
}

/** 수령 결과 요약 문구 — 예: "+3,000 P · +100 다이아" */
export function claimSummaryText(result: any): string {
  const pts = Math.max(0, Number(result?.points) || 0);
  const dia = Math.max(0, Number(result?.diamonds) || 0);
  const parts: string[] = [];
  if (pts > 0) parts.push('+' + formatPoints(pts) + ' P');
  if (dia > 0) parts.push('+' + formatDiamonds(dia) + ' 💎');
  if (!parts.length) {
    const n = Math.max(0, Number(result?.claimed) || 0);
    return n > 0 ? n + '개 받았어요!' : '받을 보상이 없어요';
  }
  return parts.join(' · ');
}

// ===== v53 B1: 보상함 200행 컷 제거 =====
//  · pending 은 개수 제한 없이 1,000행 단위 페이지네이션으로 전량 조회(옛 미수령 보상 유실 차단)
//  · claimed 이력은 최근 N건만 가볍게 조회 · 누적 수령 합계/건수는 서버 집계 RPC(get_reward_inbox_summary)가 정본
//    (앱 표시 다이아·포인트 누락 0 · tutorial 상태 · 일일 지급일 · 보상함 꾸미기 아이템도 서버가 내려준다)

export const REWARD_INBOX_PENDING_PAGE = 1000;
export const REWARD_INBOX_CLAIMED_RECENT = 50;
export const REWARD_INBOX_PENDING_MAX = 20000;

export interface RewardInboxSummary {
  pending: { count: number; points: number; diamonds: number };
  claimed: { count: number; points: number; diamonds: number };
  tutorial: Record<string, 'pending' | 'claimed'>;
  daily_paid_dates: string[];
  claimed_item_ids: string[];
}

function summaryBucket(raw: any): { count: number; points: number; diamonds: number } {
  const b = raw && typeof raw === 'object' ? raw : {};
  return {
    count: Math.max(0, Math.round(Number(b.count) || 0)),
    points: Math.max(0, Math.round(Number(b.points) || 0)),
    diamonds: Math.max(0, Math.round(Number(b.diamonds) || 0)),
  };
}

/** get_reward_inbox_summary() 응답 정규화 (이상값 0 · 문자열 배열 안전 변환) */
export function normalizeRewardInboxSummary(raw: any): RewardInboxSummary {
  const p = Array.isArray(raw) ? (raw[0] || {}) : (raw || {});
  const tutorial: Record<string, 'pending' | 'claimed'> = {};
  if (p.tutorial && typeof p.tutorial === 'object' && !Array.isArray(p.tutorial)) {
    for (const [k, v] of Object.entries(p.tutorial)) {
      if (k) tutorial[String(k)] = v === 'claimed' ? 'claimed' : 'pending';
    }
  }
  const dates = Array.isArray(p.daily_paid_dates) ? p.daily_paid_dates.map(String).filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d)) : [];
  const itemIds = Array.isArray(p.claimed_item_ids) ? p.claimed_item_ids.map(String).filter(Boolean) : [];
  return {
    pending: summaryBucket(p.pending),
    claimed: summaryBucket(p.claimed),
    tutorial,
    daily_paid_dates: [...new Set(dates)],
    claimed_item_ids: [...new Set(itemIds)],
  };
}

/**
 * pending 보상 전량 조회 — Supabase Data API 1,000행 상한을 넘어도 페이지네이션으로 끝까지 읽는다.
 * (응답이 페이지 크기보다 작을 때까지 반복 · id 중복 제거)
 */
export async function fetchPendingRewardInbox(
  db: any,
  uid: string,
  pageSize: number = REWARD_INBOX_PENDING_PAGE,
): Promise<{ data: any[]; error: any }> {
  if (!db || !uid) return { data: [], error: null };
  const size = Math.max(1, Math.min(1000, Math.floor(Number(pageSize) || REWARD_INBOX_PENDING_PAGE)));
  const all: any[] = [];
  const seen = new Set<string>();
  for (let from = 0; from < REWARD_INBOX_PENDING_MAX; from += size) {
    const res = await db
      .from('reward_inbox')
      .select('*')
      .eq('user_id', uid)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + size - 1);
    if (res?.error) return { data: all, error: res.error };
    const rows = Array.isArray(res?.data) ? res.data : [];
    for (const r of rows) {
      const id = String(r?.id || '');
      if (id && !seen.has(id)) { seen.add(id); all.push(r); }
    }
    if (rows.length < size) break;
  }
  return { data: all, error: null };
}

/** 최근 수령(claimed) 이력만 가볍게 — 누적 합계는 summary RPC 가 계산한다 */
export async function fetchRecentClaimedRewardInbox(
  db: any,
  uid: string,
  limit: number = REWARD_INBOX_CLAIMED_RECENT,
): Promise<{ data: any[]; error: any }> {
  if (!db || !uid) return { data: [], error: null };
  const n = Math.max(1, Math.min(500, Math.floor(Number(limit) || REWARD_INBOX_CLAIMED_RECENT)));
  const res = await db
    .from('reward_inbox')
    .select('*')
    .eq('user_id', uid)
    .eq('status', 'claimed')
    .order('claimed_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(n);
  if (res?.error) return { data: [], error: res.error };
  return { data: Array.isArray(res?.data) ? res.data : [], error: null };
}

/** 서버 집계 RPC — pending/claimed 합계·건수 + tutorial 상태 + 일일 지급일 + 보상함 꾸미기 아이템 */
export async function fetchRewardInboxSummary(db: any): Promise<{ data: RewardInboxSummary | null; error: any }> {
  if (!db || typeof db.rpc !== 'function') return { data: null, error: null };
  try {
    const res = await db.rpc('get_reward_inbox_summary');
    if (res?.error) return { data: null, error: res.error };
    return { data: normalizeRewardInboxSummary(res?.data), error: null };
  } catch (error) {
    return { data: null, error };
  }
}

/** 보상함 테이블/RPC 미적용 오류인지 (마이그레이션 전 안전 폴백) */
export function isMissingRewardInboxError(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  return ['PGRST202', 'PGRST205', '42883', '42P01', '42703', 'PGRST204'].includes(code)
    || /reward_inbox|reward_inbox_sync|claim_reward_inbox|get_reward_inbox_summary|Could not find the function/i.test(msg);
}

/** 보상함 탭 필터 */
export function filterInboxByTab(items: RewardInboxItem[], tab: string): RewardInboxItem[] {
  if (!tab || tab === 'all') return items;
  return items.filter(it => it.category === tab);
}

// ===== v27 캐릭터 해금 풀스크린 연출 =====

/** 보상함 행이 '캐릭터 해금'인지 — reward_type==='unlock' 이고 유효한 avatarId */
export function unlockAvatarIdOf(item: any): string | null {
  if (!item || item.reward_type !== 'unlock') return null;
  const raw = String((item.meta && item.meta.avatar_id) || item.item_id || '');
  return AVATAR_IDS.has(raw) ? raw : null;
}

export interface UnlockRewardEntry {
  id: string;
  avatarId: string;
  name: string;
  emoji: string;
  level: number;
  points: number;
  diamonds: number;
  itemName: string;
  title: string;
  icon: string;
}

/**
 * 수령 결과(claim_reward_inbox 응답)에서 캐릭터 해금 항목만 뽑아 연출 큐로 만든다.
 * - 응답 items 순서(수령 순 = created_at asc) 그대로 — 여러 마리면 순차 재생.
 * - 응답 items 에 reward_type·meta 가 없으므로 수령 전 목록(beforeItems)의 id 로 매칭한다.
 */
export function extractUnlockRewards(beforeItems: RewardInboxItem[], claimResult: any): UnlockRewardEntry[] {
  const resItems = Array.isArray(claimResult?.items) ? claimResult.items : [];
  if (!resItems.length) return [];
  const byId = new Map<string, RewardInboxItem>();
  for (const it of beforeItems || []) if (it && it.id) byId.set(String(it.id), it);
  const out: UnlockRewardEntry[] = [];
  const seen = new Set<string>();
  for (const r of resItems) {
    const id = String(r?.id || '');
    if (!id || seen.has(id)) continue;
    const src = byId.get(id);
    if (!src) continue;
    const avatarId = unlockAvatarIdOf(src);
    if (!avatarId) continue;
    seen.add(id);
    const av = getAvatar(avatarId);
    const rawLv = Number(src.meta?.unlock_level ?? src.meta?.level ?? av.unlockLevel);
    const lv = Number.isFinite(rawLv) && rawLv > 0 ? Math.round(rawLv) : av.unlockLevel;
    out.push({
      id,
      avatarId,
      name: av.name,
      emoji: AVATAR_EMOJI[avatarId] || '🔓',
      level: lv,
      points: Math.max(0, Math.round(Number(r?.points ?? src.points) || 0)),
      diamonds: Math.max(0, Math.round(Number(r?.diamonds ?? src.diamonds) || 0)),
      itemName: av.name,
      title: `${av.name} 캐릭터를 얻었어요`,
      icon: rewardIconKey(src.icon, 'unlock'),
    });
  }
  return out;
}

// ===== v30 전 보상 수령 풀스크린 연출 큐 =====

export type RevealKind = 'unlock' | 'points' | 'diamonds' | 'frame' | 'bundle';

export interface RevealEntry {
  id: string;
  kind: RevealKind;
  /** unlock 전용 */
  avatarId?: string;
  name?: string;
  emoji?: string;
  level?: number;
  /** 표시 금액 — points / diamonds / bundle 합계 */
  points: number;
  diamonds: number;
  /** 수령 건수 (bundle 총합 카드에서 사용) */
  count: number;
  itemId?: string | null;
  itemName?: string | null;
  title: string;
  icon?: string;
}

/**
 * v30 수령 결과(claim_reward_inbox 응답) → 풀스크린 연출 큐(모든 보상 유형).
 * - 캐릭터 해금: v27 해금 연출(큐 순서 유지)
 * - 단독 수령 1건: 포인트(points) · 다이아(diamonds) · 아이템/프레임(frame) · 혼합(bundle)
 * - 2건 이상(모두 받기): 해금 연출들 뒤에 총합 리워드 카드(bundle · N건 수령!)를 마지막에 한 장
 */
export function buildClaimRevealEntries(beforeItems: RewardInboxItem[], claimResult: any): RevealEntry[] {
  const claimed = Math.max(0, Math.round(Number(claimResult?.claimed) || 0));
  const resItems = Array.isArray(claimResult?.items) ? claimResult.items : [];
  if (claimed <= 0 && !resItems.length) return [];
  const byId = new Map<string, RewardInboxItem>();
  for (const it of beforeItems || []) if (it && it.id) byId.set(String(it.id), it);

  const unlocks = extractUnlockRewards(beforeItems, claimResult);
  const out: RevealEntry[] = unlocks.map(u => ({
    id: u.id, kind: 'unlock', avatarId: u.avatarId, name: u.name, emoji: u.emoji, level: u.level,
    points: u.points, diamonds: u.diamonds, count: 1, itemId: u.avatarId, itemName: u.itemName,
    title: u.title, icon: u.icon,
  }));

  const totalPoints = Math.max(0, Math.round(Number(claimResult?.points) || 0));
  const totalDiamonds = Math.max(0, Math.round(Number(claimResult?.diamonds) || 0));
  const totalCount = Math.max(claimed, resItems.length, unlocks.length);

  // 여러 건(모두 받기) → 해금 연출 뒤 마지막에 총합 리워드 카드
  if (totalCount >= 2) {
    out.push({
      id: '__total__', kind: 'bundle', points: totalPoints, diamonds: totalDiamonds,
      count: totalCount, title: '모두 받기', icon: 'gift',
    });
    return out;
  }

  // 단독 캐릭터 해금
  if (unlocks.length) return out;

  // 단독 1건 — 응답 items에서 원본 행을 매칭
  const res = resItems[0] || {};
  const src = byId.get(String(res.id || ''));
  const pts = Math.max(0, Math.round(Number(res.points ?? src?.points ?? totalPoints) || 0));
  const dia = Math.max(0, Math.round(Number(res.diamonds ?? src?.diamonds ?? totalDiamonds) || 0));
  const itemName = src?.item_name || res.item_name || null;
  const itemId = src?.item_id || res.item_id || null;
  const hasItem = !!(itemName || itemId);
  const icon = rewardIconKey(src?.icon || res.icon, 'gift');
  const title = String(src?.title || res.title || '보상');

  if (hasItem) {
    out.push({
      id: String(res.id || src?.id || 'reveal'), kind: 'frame',
      points: pts, diamonds: dia, count: 1, itemId, itemName, title, icon,
    });
    return out;
  }
  if (pts > 0 && dia > 0) {
    out.push({ id: String(res.id || src?.id || 'reveal'), kind: 'bundle', points: pts, diamonds: dia, count: 1, title, icon });
    return out;
  }
  if (pts > 0) {
    out.push({ id: String(res.id || src?.id || 'reveal'), kind: 'points', points: pts, diamonds: 0, count: 1, title, icon: rewardIconKey(src?.icon, 'coin') });
    return out;
  }
  if (dia > 0) {
    out.push({ id: String(res.id || src?.id || 'reveal'), kind: 'diamonds', points: 0, diamonds: dia, count: 1, title, icon: rewardIconKey(src?.icon, 'diamond') });
    return out;
  }
  out.push({ id: String(res.id || src?.id || 'reveal'), kind: 'frame', points: 0, diamonds: 0, count: 1, itemId, itemName, title, icon });
  return out;
}

/** 캐릭터 해금 토스트 문구 — 해금이 주인공, 다이아는 '보너스'로 분리 표기 */
export function unlockClaimHeadline(unlocks: UnlockRewardEntry[]): string {
  return (unlocks || []).map(u => `${u.emoji || '🔓'} ${u.name} 해금!`).join(' · ');
}

/**
 * 수령 결과 토스트 문구.
 * - 캐릭터 해금 단독 수령: 해금 이름 + 보너스 다이아 분리 표기
 * - 해금 + 다른 보상 혼합(모두 받기 등): 기존 요약 문구 그대로
 * - 해금 없음: 기존 `+3,000 P · +100 다이아` 요약
 */
export function claimBurstText(result: any, unlocks: UnlockRewardEntry[] = []): string {
  const list = unlocks || [];
  const claimed = Math.max(0, Math.round(Number(result?.claimed ?? result?.count ?? 0) || 0));
  // 캐릭터 해금 '단독' 수령일 때만 해금 헤드라인 — 다른 보상과 섞인 모두 받기는 기존 요약 문구 그대로
  if (!list.length || claimed > list.length) return claimSummaryText(result);
  const pts = Math.max(0, Math.round(Number(result?.points) || 0));
  const dia = Math.max(0, Math.round(Number(result?.diamonds) || 0));
  const bonus = dia > 0 ? ` (보너스 +${formatDiamonds(dia)}💎)` : '';
  const extraPts = pts > 0 ? ` · +${formatPoints(pts)} P` : '';
  return unlockClaimHeadline(list) + bonus + extraPts;
}

/**
 * 보상함 sync 직렬 실행기 (v42 #1 — 콜드 로드 초기 sync 레이스 수정)
 * - 후보 목록이 늦게 도착해 sync 가 실행 중(busy)일 때 들어온 요청을 버리지 않고 pending 으로 기억했다가,
 *   직전 sync 가 끝나는 즉시 최신 key 로 1회 재실행한다.
 * - 이미 성공한 key 와 같은 후보면 중복 호출하지 않는다(force=true 예외).
 * - runSync 가 false 를 돌려주면(RPC 오류·미지원) 실패한 key 를 성공으로 기록하지 않고 멈춘다.
 */
export function createRewardSyncRunner(runSync: (key: string, force: boolean) => Promise<boolean | void> | boolean | void) {
  const state = { running: false, lastKey: '', runningKey: '', pending: false, pendingForce: false };
  async function request(getKey: () => string, force = false) {
    const key = String(getKey() || 'none');
    if (state.running) {
      if (force) { state.pending = true; state.pendingForce = true; }
      else if (key !== state.runningKey) state.pending = true;
      return;
    }
    if (!force && key === state.lastKey) return;
    state.running = true;
    let nextKey = key;
    let nextForce = !!force;
    try {
      for (;;) {
        state.pending = false;
        state.pendingForce = false;
        state.runningKey = nextKey;
        const ok = await runSync(nextKey, nextForce);
        if (ok === false) break;
        state.lastKey = nextKey;
        const wantPending = state.pending;
        const wantForce = state.pendingForce;
        if (!wantPending && !wantForce) break;
        const latestKey = String(getKey() || 'none');
        if (!wantForce && latestKey === state.lastKey) break;
        nextKey = latestKey;
        nextForce = wantForce;
      }
    } finally {
      state.running = false;
      state.runningKey = '';
    }
  }
  function reset() {
    state.lastKey = '';
    state.runningKey = '';
    state.pending = false;
    state.pendingForce = false;
  }
  return { request, reset, get state() { return state; } };
}
