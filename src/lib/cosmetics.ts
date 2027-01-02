// v53 B2 — 꾸미기(스킨·배경·프레임·오라) DB 동기화 RPC 어댑터
//  · 서버가 정본: public.get_my_cosmetics / migrate_cosmetics / buy_cosmetic_item / equip_cosmetic_item
//  · 구버전 DB(마이그레이션 전)면 missing=true 로 알려 main.jsx 가 기존 localStorage 로직으로 조용히 폴백한다.
export const COSMETIC_DB_PAGE_LIMIT = 0;

export function isMissingCosmeticsError(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  return ['PGRST202', 'PGRST205', '42883', '42P01', '42703', 'PGRST204'].includes(code)
    || /get_my_cosmetics|migrate_cosmetics|buy_cosmetic_item|equip_cosmetic_item|set_nameplate_text|set_nameplate_pos|user_cosmetic_store|cosmetic_items|Could not find the function/i.test(msg);
}

function rpcRow(data: any): any {
  if (Array.isArray(data)) return data[0] || null;
  return data && typeof data === 'object' ? data : null;
}

export interface CosmeticsRpcResult {
  data: any | null;
  error: any;
  missing: boolean;
}

async function callCosmeticsRpc(db: any, fn: string, args?: any): Promise<CosmeticsRpcResult> {
  if (!db || typeof db.rpc !== 'function') return { data: null, error: null, missing: true };
  try {
    const res = args ? await db.rpc(fn, args) : await db.rpc(fn);
    if (res?.error) return { data: null, error: res.error, missing: isMissingCosmeticsError(res.error) };
    return { data: rpcRow(res?.data), error: null, missing: false };
  } catch (error) {
    return { data: null, error, missing: isMissingCosmeticsError(error) };
  }
}

export function fetchMyCosmetics(db: any): Promise<CosmeticsRpcResult> {
  return callCosmeticsRpc(db, 'get_my_cosmetics');
}

export function migrateMyCosmetics(db: any, owned: string[], equipped: Record<string, any>, equippedSkins: Record<string, any>): Promise<CosmeticsRpcResult> {
  return callCosmeticsRpc(db, 'migrate_cosmetics', {
    p_owned: Array.isArray(owned) ? owned : [],
    p_equipped: equipped && typeof equipped === 'object' ? equipped : {},
    p_skins: equippedSkins && typeof equippedSkins === 'object' ? equippedSkins : {},
  });
}

export function buyCosmeticItemDb(db: any, itemId: string, earnedHint?: number): Promise<CosmeticsRpcResult> {
  const args: any = { p_item_id: String(itemId || '') };
  if (Number.isFinite(Number(earnedHint))) args.p_earned_hint = Math.max(0, Math.round(Number(earnedHint)));
  return callCosmeticsRpc(db, 'buy_cosmetic_item', args);
}

export function equipCosmeticItemDb(db: any, itemId: string, toggle = false): Promise<CosmeticsRpcResult> {
  return callCosmeticsRpc(db, 'equip_cosmetic_item', { p_item_id: String(itemId || ''), p_toggle: !!toggle });
}

/** v74: 명패 직접 기입 문구 저장 (서버 set_nameplate_text — 최대 12자 검증 · DB nameplate_text 정본) */
export function setNameplateTextDb(db: any, text: string): Promise<CosmeticsRpcResult> {
  return callCosmeticsRpc(db, 'set_nameplate_text', { p_text: String(text == null ? '' : text) });
}

/** v75: 로비 명패 위치(%) 저장 — 둘 다 null 이면 기본 위치 리셋 · 서버 set_nameplate_pos 가 정본 */
export function setNameplatePosDb(db: any, x: number | null, y: number | null): Promise<CosmeticsRpcResult> {
  const px = x == null ? null : Number(x);
  const py = y == null ? null : Number(y);
  return callCosmeticsRpc(db, 'set_nameplate_pos', {
    p_x: px == null || !Number.isFinite(px) ? null : px,
    p_y: py == null || !Number.isFinite(py) ? null : py,
  });
}

/** 서버 꾸미기 RPC 오류 → 사용자용 문구 (PT402/403/404/409 한국어 메시지 우선) */
export function cosmeticErrorMessage(err: any): string {
  const code = String(err?.code || '');
  const raw = String(err?.message || err || '').trim();
  if (code === 'PT402' || code === 'PT403' || code === 'PT404' || code === 'PT409' || code === 'PT422' || code === 'PT423') {
    return /[가-힣]/.test(raw) ? raw : '꾸미기를 구매할 수 없어요.';
  }
  if (isMissingCosmeticsError(err)) return '지금 준비 중이에요. 잠시 뒤 다시 확인해 주세요.';
  if (code === '42501' || /permission denied/.test(raw)) return '권한이 없어요.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) return '연결이 끊겼어요. 연결된 뒤 다시 시도해 주세요.';
  return /[가-힣]/.test(raw) && !/failed|error|exception|denied/i.test(raw) ? raw : '잠시 문제가 생겼어요. 다시 시도해 주세요.';
}
