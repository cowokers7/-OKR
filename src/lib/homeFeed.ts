// 홈 '최근 소식' 자동 생성 피드 — 업무일지·칭호·샵 주문 데이터에서 100% 자동 생성 (수동 입력 0, DB 변경 없음)
import { selectRepresentativeTitle } from './titles';
import { getAvatar } from './avatars';
import { salesCountLabel } from './v45';

export type HomeFeedKind = 'bigday' | 'monthly' | 'shop' | 'title' | 'stamp' | 'knowhow' | 'mvp';

export interface HomeFeedItem {
  key: string;
  userId: string;
  name: string;
  avatarId: string;
  kind: HomeFeedKind;
  emoji: string;
  text: string;
  accent: string;
  date: number;
  dateLabel: string;
  dateIso: string;
  /** v77: 참여 글(동료 인정·한 줄 노하우·이번 주 한마디) 따뜻한 카드 태그 */
  tag?: string;
}

interface BuildArgs {
  members: Array<{ id: string; full_name?: string | null }>;
  reports: Array<Record<string, any>>;
  titlesByMember: Record<string, any[]>;
  orders: Array<Record<string, any>>;
  avatarIdOf: (userId: string) => string;
  /** 전역 월간 리더보드(RPC get_title_monthly_leaderboard) — 순위 기반 칭호(이달의 에이스·필드의 왕) 전역 판정용 */
  titleLeaderboard?: Array<Record<string, any>>;
  now?: Date;
  limit?: number;
  /** 소식을 보는 사람 id — 지정하면 본인·관리자가 아닌 타인 항목의 금액 괄호를 마스킹한다 */
  viewerId?: string | null;
  isAdmin?: boolean;
}

const RARITY_RANK: Record<string, number> = { LEGEND: 4, EPIC: 3, RARE: 2, NORMAL: 1 };
const numOf = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/** 전역 리더보드에서 월별 '이달의 에이스'(전체 실적 1위 1명)와 '필드의 왕'(필드시간 상위 2명)을 판정한다 */
export function globalRankWinners(titleLeaderboard?: Array<Record<string, any>> | null) {
  const byYm = new Map<string, Array<{ userId: string; sales: number; dev: number; hours: number; salesRank: number; fieldRank: number }>>();
  for (const row of titleLeaderboard || []) {
    const ym = String(row?.ym || '').slice(0, 7);
    const uid = String(row?.user_id || '');
    if (!/^\d{4}-\d{2}$/.test(ym) || !uid) continue;
    if (numOf(row?.report_days) <= 0) continue;
    const list = byYm.get(ym) || [];
    list.push({ userId: uid, sales: numOf(row?.sales), dev: numOf(row?.development_amount), hours: numOf(row?.field_hours), salesRank: numOf(row?.sales_rank), fieldRank: numOf(row?.field_rank) });
    byYm.set(ym, list);
  }
  const ace = new Map<string, string>();
  const fieldTop2 = new Map<string, Set<string>>();
  for (const [ym, list] of byYm) {
    // v64: 서버가 내려준 순위(sales_rank·field_rank)를 우선 사용 — 일반 팀원은 금액이 마스킹돼 있어도 판정이 맞는다
    if (list.some(x => x.salesRank > 0)) {
      const aceRow = list.find(x => x.salesRank === 1);
      if (aceRow) ace.set(ym, aceRow.userId);
      fieldTop2.set(ym, new Set(list.filter(x => x.fieldRank > 0 && x.fieldRank <= 2).map(x => x.userId)));
      continue;
    }
    const ordered = [...list].sort((a, b) => b.sales - a.sales || b.dev - a.dev || b.hours - a.hours || a.userId.localeCompare(b.userId));
    if (ordered.length) ace.set(ym, ordered[0].userId);
    const byHours = [...list].sort((a, b) => b.hours - a.hours || a.userId.localeCompare(b.userId));
    fieldTop2.set(ym, new Set(byHours.slice(0, 2).map(x => x.userId)));
  }
  return { ace, fieldTop2, hasMonth: (ym: string) => byYm.has(ym) };
}

const KST = 9 * 3600 * 1000;
const kstDayOf = (epoch: number) => new Date(epoch + KST).toISOString().slice(0, 10);
const dayEpoch = (dateStr: string) => Date.parse(`${String(dateStr).slice(0, 10)}T00:00:00+09:00`);
const toNum = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const fmtNum = (v: number) => (Math.round(v * 100) / 100).toLocaleString('ko-KR');

export function homeFeedDateLabel(epoch: number, now: Date = new Date()): string {
  if (!Number.isFinite(epoch)) return '';
  const day = kstDayOf(epoch);
  const today = kstDayOf(now.getTime());
  const diff = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86400000);
  if (diff <= 0) return '오늘';
  if (diff === 1) return '어제';
  if (diff < 7) return `${diff}일 전`;
  return `${Number(day.slice(5, 7))}.${Number(day.slice(8, 10))}`;
}

export const PUBLIC_MONTHLY_MASKED_TEXT = '월간 목표 달성!';
export const PUBLIC_BIGDAY_MASKED_TEXT = '하루 3건+ 공 스매셔 세일즈!';

/** 본인·관리자가 아닌 타인의 소식에서 금액 괄호·원시 건수를 제거한다 */
export function maskHomeFeedItemForViewer<T extends HomeFeedItem>(item: T, viewerId: string | null | undefined, isAdmin: boolean): T {
  if (isAdmin || (viewerId && item.userId === viewerId)) return item;
  if (item.kind === 'monthly') return { ...item, text: PUBLIC_MONTHLY_MASKED_TEXT };
  if (item.kind === 'bigday') return { ...item, text: PUBLIC_BIGDAY_MASKED_TEXT };
  return item;
}

export function buildHomeFeed({ members, reports, titlesByMember, orders, avatarIdOf, titleLeaderboard, now = new Date(), limit = 5, viewerId, isAdmin = false }: BuildArgs): HomeFeedItem[] {
  const globalRanks = globalRankWinners(titleLeaderboard);
  const list = (members || []).filter(m => m && m.id);
  const nameOf = new Map(list.map(m => [m.id, String(m.full_name || '팀원')]));
  const rows = reports || [];
  const events: Array<Omit<HomeFeedItem, 'dateLabel' | 'dateIso' | 'avatarId' | 'name' | 'accent'> & { _sig: number; rarityRank: number }> = [];

  const push = (kind: HomeFeedKind, userId: string, emoji: string, text: string, date: number, keyPart: string, rarityRank: number = 0) => {
    const name = nameOf.get(userId);
    if (!name || !Number.isFinite(date)) return;
    events.push({ key: `${kind}:${userId}:${keyPart}`, userId, kind, emoji, text, date, _sig: rarityRank, rarityRank });
  };

  // 최신 업무일지 날짜(사람별) + 월별 전체 최신 보고일(순위 칭호 해금일 기준)
  const latestReportDate = new Map<string, string>();
  const monthLatestDate = new Map<string, string>();
  for (const r of rows) {
    const uid = r?.author_id; const d = String(r?.report_date || '').slice(0, 10);
    if (!uid || !d) continue;
    const prev = latestReportDate.get(uid);
    if (!prev || d > prev) latestReportDate.set(uid, d);
    const ym = d.slice(0, 7);
    const mprev = monthLatestDate.get(ym);
    if (!mprev || d > mprev) monthLatestDate.set(ym, d);
  }

  // 1) 칭호 해금 — 사람별 대표(최고 등급) 보유 칭호, 날짜는 그 사람의 최신 업무일지 날짜
  //    순위 기반 칭호(이달의 에이스·필드의 왕)는 전역 리더보드 기준으로 1명(또는 상위 2명)만 인정한다.
  for (const m of list) {
    const titles = titlesByMember?.[m.id];
    if (!titles || !titles.length) continue;
    const latest = latestReportDate.get(m.id);
    if (!latest) continue;
    const ym = latest.slice(0, 7);
    const useGlobal = globalRanks.hasMonth(ym);
    const qualified = useGlobal
      ? titles.filter(t => {
          if (!t || !t.unlocked) return false;
          if (t.id === 'ace') return globalRanks.ace.get(ym) === m.id;
          if (t.id === 'field_king') return !!globalRanks.fieldTop2.get(ym)?.has(m.id);
          return true;
        })
      : titles;
    const rep = selectRepresentativeTitle(qualified, null);
    if (!rep) continue;
    // 순위 기반 칭호(이달의 에이스·필드의 왕)는 전역 월 순위가 확정되는 그 달의 마지막 보고일로 표시한다
    const eventDate = (rep.id === 'ace' || rep.id === 'field_king') ? (monthLatestDate.get(ym) || latest) : latest;
    push('title', m.id, rep.emoji || rep.icon || '🏆', `'${rep.name}' 칭호를 받았어요`, dayEpoch(eventDate), rep.id, (RARITY_RANK[String(rep.rarity || '').toUpperCase()] || 0) + (rep.id === 'ace' ? 10 : 0));
  }

  // 2) 월간 목표 돌파 — monthly_actual >= monthly_target (사람·월별 최신 보고일 1건)
  const monthlyBest = new Map<string, { userId: string; date: string; actual: number; target: number }>();
  for (const r of rows) {
    const uid = r?.author_id; const d = String(r?.report_date || '').slice(0, 10);
    const target = toNum(r?.monthly_target), actual = toNum(r?.monthly_actual);
    if (!uid || !d || !nameOf.has(uid)) continue;
    if (!(target > 0) || !(actual > 0) || actual + 1e-9 < target) continue;
    const key = `${uid}|${d.slice(0, 7)}`;
    const prev = monthlyBest.get(key);
    if (!prev || d >= prev.date) monthlyBest.set(key, { userId: uid, date: d, actual, target });
  }
  for (const [key, v] of monthlyBest) {
    const pct = Math.round((v.actual / v.target) * 100);
    push('monthly', v.userId, '🎯', `월간 목표 ${pct}% 달성! (${fmtNum(v.actual)}/${fmtNum(v.target)}만원)`, dayEpoch(v.date), key);
  }

  // 3) 샵 구매 — 상품명만 사용(배송지·연락처·주소 등은 절대 읽지/표시하지 않음)
  for (const o of orders || []) {
    const uid = o?.user_id; const itemName = String(o?.item_name || '').trim();
    if (!uid || !itemName || !nameOf.has(uid)) continue;
    if (String(o?.status || '') === 'canceled') continue;
    const t = Date.parse(String(o?.created_at || ''));
    if (!Number.isFinite(t)) continue;
    push('shop', uid, '🛍️', `샵에서 '${itemName}'를 샀어요`, t, String(o?.id || t));
  }

  // 4) 하루 3건+ 공 스매셔 — 하루 합산 세일즈 3건 이상 (4건=4공 · 5건=혼 · 6건+=N혼)
  const daySales = new Map<string, { userId: string; date: string; sales: number }>();
  for (const r of rows) {
    const uid = r?.author_id; const d = String(r?.report_date || '').slice(0, 10);
    if (!uid || !d || !nameOf.has(uid)) continue;
    const key = `${uid}|${d}`;
    const prev = daySales.get(key) || { userId: uid, date: d, sales: 0 };
    prev.sales += toNum(r?.sales);
    daySales.set(key, prev);
  }
  for (const [key, v] of daySales) {
    if (v.sales < 3) continue;
    const label = salesCountLabel(v.sales);
    push('bigday', v.userId, '🔥', `하루 ${v.sales}건 세일즈 — ${label}!`, dayEpoch(v.date), key);
  }

  const rank: Record<HomeFeedKind, number> = { bigday: 0, monthly: 1, shop: 2, stamp: 3, knowhow: 3, mvp: 3, title: 4 };
  // 같은 날이면: 대박 → 목표 돌파 → 샵 → 참여 글(동료 인정·노하우·한마디) → 칭호(등급 높은 순) → 텍스트 가나다순
  const sorted = events.sort((a, b) => b.date - a.date || rank[a.kind] - rank[b.kind] || b.rarityRank - a.rarityRank || a.text.localeCompare(b.text, 'ko'));
  // 같은 사람·같은 날 같은 종류의 중복 방지
  const seen = new Set<string>();
  const out: HomeFeedItem[] = [];
  for (const e of sorted) {
    const dupKey = `${e.kind}|${e.userId}|${kstDayOf(e.date)}`;
    if (seen.has(dupKey)) continue;
    seen.add(dupKey);
    const avatarId = avatarIdOf(e.userId);
    const baseItem: HomeFeedItem = {
      key: e.key, userId: e.userId, name: nameOf.get(e.userId) || '팀원', avatarId,
      kind: e.kind, emoji: e.emoji, text: e.text, accent: getAvatar(avatarId).accent,
      date: e.date, dateLabel: homeFeedDateLabel(e.date, now), dateIso: new Date(e.date).toISOString(),
    };
    out.push(maskHomeFeedItemForViewer(baseItem, viewerId, isAdmin));
    if (out.length >= limit) break;
  }
  return out;
}

/** 서버 공개 소식 RPC(get_branch_public_feed) 행 → 홈 소식 아이템 (금액·원시 수치는 서버에서 이미 제거됨) */
export function publicFeedToHomeItems(rows: Array<Record<string, any>> | null | undefined, rosterById: Record<string, any>, now: Date = new Date()): HomeFeedItem[] {
  const out: HomeFeedItem[] = [];
  for (const ev of rows || []) {
    const uid = String(ev?.user_id || '');
    const dateStr = String(ev?.event_date || '').slice(0, 10);
    if (!uid || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
    const roster = rosterById?.[uid] || {};
    const kindRaw = String(ev?.kind || '');
    const kind: HomeFeedKind = kindRaw === 'sales_3plus' ? 'bigday'
      : kindRaw === 'monthly_goal_hit' ? 'monthly'
      : kindRaw === 'peer_stamp' ? 'stamp'
      : kindRaw === 'knowhow' ? 'knowhow'
      : kindRaw === 'weekly_mvp' ? 'mvp'
      : 'title';
    const emoji = kind === 'bigday' ? '🔥' : kind === 'monthly' ? '🎯'
      : kind === 'stamp' ? '👏' : kind === 'knowhow' ? '💡' : kind === 'mvp' ? '🌟' : '🏆';
    const fallbackText = kind === 'bigday' ? PUBLIC_BIGDAY_MASKED_TEXT
      : kind === 'monthly' ? PUBLIC_MONTHLY_MASKED_TEXT
      : kind === 'stamp' ? '동료에게 응원을 보냈어요'
      : kind === 'knowhow' ? '오늘의 한 줄 노하우를 남겼어요'
      : kind === 'mvp' ? '이번 주 한마디를 남겼어요'
      : (ev?.title_name ? `'${ev.title_name}' 칭호를 받았어요` : '칭호를 받았어요');
    // v70: 서버 공개 소식의 옛 문구('하루 3건 이상 대박!') 대신 현장 용어(공 스매셔) 문구로 통일한다
    const text = kind === 'bigday' ? PUBLIC_BIGDAY_MASKED_TEXT : (String(ev?.message || fallbackText).trim() || fallbackText);
    const tag = kind === 'stamp' ? '동료 인정' : kind === 'knowhow' ? '한 줄 노하우' : kind === 'mvp' ? '이번 주 한마디' : undefined;
    const date = dayEpoch(dateStr);
    const name = String(ev?.full_name || roster.full_name || '팀원');
    const avatarId = String(ev?.avatar_id || roster.avatar_id || 'shiba');
    out.push({
      key: `public:${kindRaw}:${uid}:${dateStr}`, userId: uid, name, avatarId, kind, emoji, text,
      tag, accent: getAvatar(avatarId).accent, date, dateLabel: homeFeedDateLabel(date, now), dateIso: new Date(date).toISOString(),
    });
  }
  return out;
}

/** 로컬 소식(내 권한으로 읽은 데이터) + 서버 공개 소식(RPC)을 합치고 중복을 제거해 최신 limit건을 돌려준다 */
export function mergeHomeFeeds(localItems: HomeFeedItem[], publicItems: HomeFeedItem[], opts: { viewerId?: string | null; isAdmin?: boolean; limit?: number } = {}): HomeFeedItem[] {
  const { viewerId, isAdmin = false, limit = 5 } = opts;
  const rank: Record<HomeFeedKind, number> = { bigday: 0, monthly: 1, shop: 2, stamp: 3, knowhow: 3, mvp: 3, title: 4 };
  const merged: HomeFeedItem[] = [];
  const seen = new Set<string>();
  const add = (it: HomeFeedItem) => {
    const masked = maskHomeFeedItemForViewer(it, viewerId, isAdmin);
    const dedupeKey = `${masked.kind}|${masked.userId}|${kstDayOf(masked.date)}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    merged.push(masked);
  };
  for (const it of localItems || []) add(it);
  for (const it of publicItems || []) add(it);
  return merged.sort((a, b) => b.date - a.date || rank[a.kind] - rank[b.kind] || a.text.localeCompare(b.text, 'ko')).slice(0, limit);
}
