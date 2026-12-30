// 홈 '최근 소식' 자동 생성 피드 — 업무일지·칭호·샵 주문 데이터에서 100% 자동 생성 (수동 입력 0, DB 변경 없음)
import { selectRepresentativeTitle } from './titles';
import { getAvatar } from './avatars';

export type HomeFeedKind = 'bigday' | 'monthly' | 'shop' | 'title';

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
}

interface BuildArgs {
  members: Array<{ id: string; full_name?: string | null }>;
  reports: Array<Record<string, any>>;
  titlesByMember: Record<string, any[]>;
  orders: Array<Record<string, any>>;
  avatarIdOf: (userId: string) => string;
  now?: Date;
  limit?: number;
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

export function buildHomeFeed({ members, reports, titlesByMember, orders, avatarIdOf, now = new Date(), limit = 5 }: BuildArgs): HomeFeedItem[] {
  const list = (members || []).filter(m => m && m.id);
  const nameOf = new Map(list.map(m => [m.id, String(m.full_name || '팀원')]));
  const rows = reports || [];
  const events: Array<Omit<HomeFeedItem, 'dateLabel' | 'dateIso' | 'avatarId' | 'name' | 'accent'> & { _sig: number }> = [];

  const push = (kind: HomeFeedKind, userId: string, emoji: string, text: string, date: number, keyPart: string) => {
    const name = nameOf.get(userId);
    if (!name || !Number.isFinite(date)) return;
    events.push({ key: `${kind}:${userId}:${keyPart}`, userId, kind, emoji, text, date, _sig: 0 });
  };

  // 최신 업무일지 날짜(사람별)
  const latestReportDate = new Map<string, string>();
  for (const r of rows) {
    const uid = r?.author_id; const d = String(r?.report_date || '').slice(0, 10);
    if (!uid || !d) continue;
    const prev = latestReportDate.get(uid);
    if (!prev || d > prev) latestReportDate.set(uid, d);
  }

  // 1) 칭호 해금 — 사람별 대표(최고 등급) 보유 칭호, 날짜는 그 사람의 최신 업무일지 날짜
  for (const m of list) {
    const titles = titlesByMember?.[m.id];
    if (!titles || !titles.length) continue;
    const rep = selectRepresentativeTitle(titles, null);
    const latest = latestReportDate.get(m.id);
    if (!rep || !latest) continue;
    push('title', m.id, rep.emoji || rep.icon || '🏆', `'${rep.name}' 칭호 해금!`, dayEpoch(latest), rep.id);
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
    push('monthly', v.userId, '🎯', `월간 목표 ${pct}% 돌파! (${fmtNum(v.actual)}/${fmtNum(v.target)}만원)`, dayEpoch(v.date), key);
  }

  // 3) 샵 구매 — 상품명만 사용(배송지·연락처·주소 등은 절대 읽지/표시하지 않음)
  for (const o of orders || []) {
    const uid = o?.user_id; const itemName = String(o?.item_name || '').trim();
    if (!uid || !itemName || !nameOf.has(uid)) continue;
    if (String(o?.status || '') === 'canceled') continue;
    const t = Date.parse(String(o?.created_at || ''));
    if (!Number.isFinite(t)) continue;
    push('shop', uid, '🛍️', `샵에서 '${itemName}' 구매!`, t, String(o?.id || t));
  }

  // 4) 하루 3건+ 대박 — 하루 합산 세일즈 3건 이상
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
    push('bigday', v.userId, '🔥', `하루 ${v.sales}건 대박!`, dayEpoch(v.date), key);
  }

  const rank: Record<HomeFeedKind, number> = { bigday: 0, monthly: 1, shop: 2, title: 3 };
  const sorted = events.sort((a, b) => b.date - a.date || rank[a.kind] - rank[b.kind] || a.text.localeCompare(b.text, 'ko'));
  // 같은 사람·같은 날 같은 종류의 중복 방지
  const seen = new Set<string>();
  const out: HomeFeedItem[] = [];
  for (const e of sorted) {
    const dupKey = `${e.kind}|${e.userId}|${kstDayOf(e.date)}`;
    if (seen.has(dupKey)) continue;
    seen.add(dupKey);
    const avatarId = avatarIdOf(e.userId);
    out.push({
      key: e.key, userId: e.userId, name: nameOf.get(e.userId) || '팀원', avatarId,
      kind: e.kind, emoji: e.emoji, text: e.text, accent: getAvatar(avatarId).accent,
      date: e.date, dateLabel: homeFeedDateLabel(e.date, now), dateIso: new Date(e.date).toISOString(),
    });
    if (out.length >= limit) break;
  }
  return out;
}
