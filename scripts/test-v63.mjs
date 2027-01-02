// v63 — 현장 캠페인 용어 전면 통일(판매→세일즈·고객→시민·계약→약정·매출→개발)
//      + 로비 말풍선 고아 줄바꿈 0(keep-all · break-word · balance)
//      + Step 7 코치마크: 툴팁을 말풍선 위쪽에 배치(얼굴 가림 0) · 캐릭터/말풍선 둘 다 3탭 카운트 · 탭마다 팁 멘트 즉시 교체
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));

const outDir = mkdtempSync(join(tmpdir(), 'okr-v63-test-'));
async function bundle(name, entry) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  return pathToFileURL(outFile).href;
}
const F = await import(await bundle('homeFeed', 'src/lib/homeFeed.ts'));
const Q = await import(await bundle('characterQuotes', 'src/lib/characterQuotes.ts'));
const T = await import(await bundle('titles', 'src/lib/titles.ts'));
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const feed = read('src/lib/homeFeed.ts');
const quotes = read('src/lib/characterQuotes.ts');
const titles = read('src/lib/titles.ts');
const goalBoard = read('src/components/GoalBoard.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const overlay = read('src/components/TutorialOverlay.jsx');
const v46 = read('src/lib/v46.ts');
const css49 = read('src/style-v49.css');
const css63 = read('src/style-v63.css');
const diamonds = read('src/lib/diamonds.ts');
const sw = read('public/sw.js');

// ---------- 0) 배포·기본 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v77'") && !sw.includes('team-okr-v62'), 'sw.js CACHE_NAME = team-okr-v77');
assert.ok(main.includes("import './style-v63.css';"), 'main.jsx: style-v63.css import');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), 'MAINTENANCE_LOCK_NON_ADMIN=true 유지');

// ---------- 1) 필수 교체 11곳 (+ placeholder) ----------
assert.ok(feed.includes("PUBLIC_BIGDAY_MASKED_TEXT = '하루 3건+ 공 스매셔 세일즈!'"), 'homeFeed: 타인 하루 공 스매셔 = 세일즈');
assert.ok(feed.includes('`하루 ${v.sales}건 세일즈 — ${label}!`') && !feed.includes('팔았어요'), 'homeFeed: 하루 N건 세일즈 — 현장 별칭');
assert.ok(quotes.includes("'어제 ' + yesterdaySales + '건 세일즈 — ' + salesCountLabel(yesterdaySales) + '. 오늘도 이 페이스로 가요.'"), 'characterQuotes: 어제 N건 세일즈 — 현장 별칭');
assert.ok(quotes.includes("'결정은 시민이, 시도는 내가! 자신 있게!'"), 'characterQuotes: 결정은 시민이');
assert.ok(titles.includes('어떤 시민을 만나도'), 'titles: 백전노장 — 어떤 시민을 만나도');
assert.ok(titles.includes('결정은 시민이,'), 'titles: 클로징 러버 — 결정은 시민이');
assert.ok(titles.includes('멈춰 서면 약정이 따라오네요.'), 'titles: 필드의 제왕 — 약정이 따라오네요');
assert.ok(titles.includes('시민의 마음도 열렸네요.'), 'titles: 스무고개 돌파 — 시민의 마음도 열렸네요');
assert.ok(goalBoard.includes("title={monthNum + '월 지점 개발 이정표'}") && !goalBoard.includes('매출 이정표'), 'GoalBoard: 월 지점 개발 이정표');
assert.ok(main.includes('오늘 시도 횟수와 컨택 수부터 적으면 흐름이 보여요.'), 'main: 컨택 수부터 적으면');
assert.ok(main.includes('후원자분이 만족하고 오래 이어지는지 돌아보고'), 'main: 후원자분이 만족하고');
assert.ok(main.includes('placeholder="이 목표를 달성하면 팀과 시민·후원자분께 어떤 변화가 생기는지 적어 주세요."'), 'main: 목표 placeholder — 팀과 시민·후원자분께');

// ---------- 2) 동작 확인(번들) ----------
{
  const members = [{ id: 'u1', full_name: '이도건', created_at: '2025-01-01' }, { id: 'u2', full_name: '박민석', created_at: '2025-01-01' }, { id: 'u3', full_name: '김수현', created_at: '2025-01-01' }];
  const row = (uid, date, extra = {}) => ({ author_id: uid, report_date: date, sales: 1, development_amount: 5, contacts: 10, closes: 3, field_hours: 6, location: '', ...extra });
  const reports = [row('u1', '2026-12-30', { sales: 4 }), row('u2', '2026-12-30', { sales: 4 }), row('u3', '2026-12-30', { sales: 2 })];
  const now = new Date('2026-12-30T20:00:00+09:00');
  const mine = F.buildHomeFeed({ members, reports, titlesByMember: {}, orders: [], avatarIdOf: () => 'shiba', now, limit: 20, viewerId: 'u1', isAdmin: false });
  assert.ok(mine.some((it) => it.userId === 'u1' && it.kind === 'bigday' && it.text === '하루 4건 세일즈 — 4공!'), '본인 하루 대박 = "하루 4건 세일즈 — 4공!"');
  const masked = F.buildHomeFeed({ members, reports, titlesByMember: {}, orders: [], avatarIdOf: () => 'shiba', now, limit: 20, viewerId: 'u1', isAdmin: false });
  const otherBig = masked.filter((it) => it.userId === 'u2' && it.kind === 'bigday');
  assert.ok(otherBig.length >= 1 && otherBig.every((it) => it.text === '하루 3건+ 공 스매셔 세일즈!'), '타인 하루 대박 = "하루 3건+ 공 스매셔 세일즈!"(원시 건수 0)');
  assert.equal(F.PUBLIC_BIGDAY_MASKED_TEXT, '하루 3건+ 공 스매셔 세일즈!');
}
{
  const c = Q.buildQuoteCandidates({ avatarId: 'lion', isSelf: true, now: new Date('2026-12-31T19:30:00+09:00'), missionBadge: 0, hasTodayReport: true, yesterdaySales: 4, monthlyRatePercent: null });
  const byId = Object.fromEntries(c.map((x) => [x.id, x.text]));
  assert.equal(byId['data-sales'], '어제 4건 세일즈 — 4공. 오늘도 이 페이스로 가요.');
  for (const id of Object.keys(Q.CHARACTER_DEFAULT_QUOTES)) {
    for (const line of Q.CHARACTER_DEFAULT_QUOTES[id]) {
      assert.ok(!line.includes('~'), 'characterQuotes ' + id + ' 물결표(~) 제거: ' + line);
      assert.ok(!line.includes('고객'), 'characterQuotes ' + id + ' 고객 0: ' + line);
    }
  }
  assert.ok(Q.CHARACTER_DEFAULT_QUOTES.panda.includes('천천히 가도 괜찮아요, 꾸준히 가요.'), '포우 대사 ~ → . 정리');
  assert.ok(Q.CHARACTER_DEFAULT_QUOTES.eagle.includes('결정은 시민이, 시도는 내가! 자신 있게!'), '아크 대사 = 결정은 시민이');
}
{
  const byId = Object.fromEntries(T.TITLE_DEFS.map((t) => [t.id, t]));
  assert.ok(byId.hundred_battles.flavor.includes('어떤 시민을 만나도'), '칭호 백전노장 flavor');
  assert.ok(byId.closing_lover.flavor.includes('결정은 시민이,'), '칭호 클로징 러버 flavor');
  assert.ok(byId.sales_800.flavor.includes('약정이 따라오네요'), '칭호 필드의 제왕 flavor');
  assert.ok(byId.month_sales_20.flavor.includes('시민의 마음도 열렸네요'), '칭호 스무고개 돌파 flavor');
  for (const t of T.TITLE_DEFS) assert.ok(!/고객|계약|판매|팔았/.test(String(t.flavor || '') + String(t.condition || '')), '칭호 문구 잔여 소매 용어 0: ' + t.id);
}

// ---------- 3) 전수 재검사: 현장용 소매 용어 0 (스토어 판매 문구·v45 KR 제목 매칭은 보존) ----------
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const FIELD_WORDS = ['판매', '팔았', '팔아', '고객', '계약', '손님', '매장', '영업'];
const SCAN_EXEMPT = new Set(['src/lib/diamonds.ts', 'src/lib/v45.ts']); // diamonds=스토어 판매 문구 · v45=KR 제목 매칭 정규식(매출)
const walk = (dir, out = []) => {
  for (const name of fs.readdirSync(path.join(ROOT, dir))) {
    const rel = dir + '/' + name;
    const st = fs.statSync(path.join(ROOT, rel));
    if (st.isDirectory()) walk(rel, out);
    else if (/\.(jsx?|tsx?|css)$/.test(name)) out.push(rel);
  }
  return out;
};
const srcFiles = walk('src');
for (const f of srcFiles) {
  if (SCAN_EXEMPT.has(f)) continue;
  const code = stripComments(read(f));
  for (const w of FIELD_WORDS) assert.equal(code.includes(w), false, '현장용 잔여 용어 "' + w + '" in ' + f);
  assert.equal(code.includes('매출'), false, '현장용 잔여 용어 "매출" in ' + f);
}
const edge = read('supabase/functions/analyze-daily-report/index.ts');
for (const w of [...FIELD_WORDS, '매출']) assert.equal(edge.includes(w), false, 'Edge Function 잔여 용어 "' + w + '"');
// 스토어 정상 문구 보존
assert.ok(diamonds.includes("'지금은 구할 수 없는 아이템이에요.'"), '스토어 미판매 문구 보존');
assert.ok(read('src/components/DiamondStorePanel.jsx').includes('구매 ('), '다이아 스토어 구매 버튼 보존');
assert.ok(read('src/components/ShopTab.jsx').includes('상품') && read('src/lib/points.ts').includes("purchase: '샵 구매'"), '포인트 샵 상품·구매 문구 보존');
assert.ok(read('src/lib/v45.ts').includes('/매출|체급|월\\s*개발|성장/'), 'v45 O1 KR 제목 매칭 정규식 보존');

// ---------- 4) 로비 말풍선 고아 줄바꿈 0 ----------
assert.ok(css49.includes('word-break:keep-all;overflow-wrap:break-word') && css49.includes('text-wrap:balance'), 'v49 말풍선: keep-all · break-word · balance');
assert.ok(!/\.lobby-quote-text\{[^}]*overflow-wrap:anywhere/.test(css49), 'v49 말풍선: anywhere 제거');
assert.ok(exists('src/style-v63.css') && css63.includes('.lobby-quote .lobby-quote-text{word-break:keep-all;overflow-wrap:break-word;text-wrap:balance'), 'v63 말풍선 override');
assert.ok(css63.includes('.lobby-quote{text-wrap:balance}'), 'v63 말풍선 balance');

// ---------- 5) Step 7 코치마크: 툴팁 위쪽 · 캐릭터/말풍선 둘 다 카운트 · 탭마다 팁 교체 ----------
assert.ok(v46.includes("hint: '말풍선을 세 번 누르면 다음 팁으로 바뀌어요'"), 'Step 7 문구 = 말풍선을 세 번 누르면 다음 팁으로 바뀌어요');
assert.ok(v46.includes("tut_quotes: '말풍선·캐릭터 3번 탭'"), 'Step 7 미니 바 라벨');
assert.ok(v46.includes("action: '로비 말풍선·캐릭터를 3번 탭하기'"), 'Step 7 미션 액션 문구');
assert.ok(overlay.includes('const fitAbove = above >= tipH + gap;') && overlay.includes("let placeAbove = fitAbove && (gesture === 'multi' || above >= below);"), 'Step 7(multi) 툴팁은 위 공간이 있으면 항상 위쪽');
assert.ok(overlay.includes('aria-label={\'말풍선·캐릭터 탭 \' + count + \' / 3\'}'), '코치마크 카운터 aria-label');
assert.ok(charTab.includes('const noteQuoteTap = useCallback(() => {') && charTab.includes('if (quoteTapRef.current >= 3)'), '탭 카운트 공용 함수');
assert.ok(/const handleAvatarTap = useCallback\(\(\) => \{[\s\S]*?noteQuoteTap\(\);[\s\S]*?showQuoteRef\.current\(\{\}\);/.test(charTab), '캐릭터 탭 → noteQuoteTap 카운트 + 다음 팁');
assert.ok(/const handleQuoteTap = useCallback\(\(actionFn\) => \{\s*noteQuoteTap\(\);/.test(charTab), '말풍선 탭 → noteQuoteTap 카운트');
assert.ok(charTab.includes('if (quoteTapOnly) { advanceQuoteRef.current(true); return; }'), 'Step 7: 화면 이동만 막고 팁 멘트는 즉시 교체');
assert.ok(!charTab.includes('if (quoteTapOnly) return;'), 'Step 7: 멈춤 버그 코드 제거');

// ---------- 6) 스토어 🪙 포인트 탭 히어로 카드(다이아 탭과 통일) ----------
{
  const shop = read('src/components/ShopTab.jsx');
  assert.ok(shop.includes('className="diamond-balance-card point-balance-card"') && shop.includes('aria-label="보유 포인트"'), '포인트 히어로 카드 = diamond-balance-card 톤 재사용');
  assert.ok(shop.includes('<span className="diamond-shop-kicker">CHAMPIONS · POINT SHOP</span>'), '포인트 히어로 kicker = CHAMPIONS · POINT SHOP');
  assert.ok(shop.includes('<span>보유 포인트</span>') && shop.includes('<i aria-hidden="true">🪙</i>{formatPoints(balance)}<em className="point-balance-unit">P</em>'), '보유 포인트 + 🪙 {잔액} P');
  assert.ok(shop.includes('<small>1P = 1원</small>'), '포인트 히어로 1P = 1원');
  const iCard = shop.indexOf('point-balance-card');
  const iTop = shop.indexOf('<section className="shop-top">');
  const iSearch = shop.indexOf('shop-search-row');
  assert.ok(iCard > 0 && iCard < iTop && iTop < iSearch, '히어로 카드 → [구매 내역] 버튼(shop-top) → 검색 순서(스위치 바로 아래 카드)');
  assert.ok(shop.indexOf('<Receipt size={13}/> 구매 내역') > iCard, '[구매 내역] 버튼은 히어로 카드 아래');
  assert.ok(css63.includes('.point-balance-card .point-balance-unit{'), 'v63 CSS: 포인트 단위 P 스타일');
  assert.ok(read('src/components/DiamondStorePanel.jsx').includes('<section className="diamond-balance-card" aria-label="보유 다이아와 적립 내역">'), '다이아 히어로 카드 원형 유지');
}

// ---------- 7) 빌드 번들(있을 때) 잔여 현장 용어 0 ----------
const assetDir = path.join(ROOT, 'dist/assets');
if (fs.existsSync(assetDir)) {
  const js = fs.readdirSync(assetDir).filter((f) => /\.js$/.test(f)).map((f) => fs.readFileSync(path.join(assetDir, f), 'utf8')).join('\n');
  const forbidden = ['하루 3건 이상 판매', '건 팔았어요', '결정은 고객이', '만난 고객', '계약이 따라', '고객이 만족하고', '지점 매출 이정표', '고객의 마음도', '어떤 고객을', '팀과 고객에게', '결정은 고객', '팔았어요'];
  for (const w of forbidden) assert.equal(js.includes(w), false, '번들 잔여 현장 용어: ' + w);
  assert.equal(js.includes('고객'), false, '번들 "고객" 0건');
  // 스토어 판매 문구는 그대로 남아 있어야 한다
  assert.ok(js.includes('지금은 구할 수 없는 아이템이에요.'), '번들 스토어 미판매 문구 보존');
}

console.log('✓ v63 tests passed: 현장 용어 통일(판매→세일즈·고객→시민·계약→약정·매출→개발) · 스토어 문구 보존 · 말풍선 고아 줄바꿈 0 · Step 7 툴팁 말풍선 위 · 캐릭터/말풍선 3탭 카운트 · 탭마다 팁 교체 · 포인트 히어로 카드 · sw team-okr-v77');
