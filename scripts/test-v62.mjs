// v62 통합 13대 UX·비주얼 완성 패치 — 자동 테스트
//  ① 캐릭터 → 보관함(옷장) 4탭   ② 무료 기본 배경 = 소프트 그레이 스튜디오(맞교환·사진 0장 버림)
//  ③ EPIC 첫눈 보케 vs LEGEND 설경 함박눈   ④ 스토어 → 로비 축소 잔상 0 (시트 워밍 캐시 · 크로스페이드 제거)
//  ⑤ 1P = 1원   ⑥ 포인트·다이아 알약 팝업 대칭 통일   ⑦ 목표 O1 '달성률 기준'
//  ⑧ 도감 팀원 필터 삭제   ⑨ O1 팀원 카드 → 프로필   ⑩ 말풍선 귀 위 18px
//  ⑪ 월간 목표 리뉴얼(최근 기록 + 보상 미리보기)   ⑫ 이번 주 목표 전용 팝업   ⑬ 도감 4탭 + 보유/미보유 대비
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex');

const outDir = mkdtempSync(join(tmpdir(), 'okr-v62-test-'));
const outFile = join(outDir, 'v62.mjs');
await build({ entryPoints: ['src/lib/v62.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const V = await import(pathToFileURL(outFile).href);
const outD = join(outDir, 'diamonds.mjs');
await build({ entryPoints: ['src/lib/diamonds.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outD });
const D = await import(pathToFileURL(outD).href);
const outA = join(outDir, 'art.mjs');
await build({ entryPoints: ['src/lib/cosmeticsArt.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outA });
const A = await import(pathToFileURL(outA).href);
const outP = join(outDir, 'points.mjs');
await build({ entryPoints: ['src/lib/points.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outP });
const P = await import(pathToFileURL(outP).href);
rmSync(outDir, { recursive: true, force: true });

const main = read('src/main.jsx');
const charTab = read('src/components/CharacterTab.jsx');
const closet = read('src/components/CharacterClosetSheet.jsx');
const pointsModal = read('src/components/PointsModal.jsx');
const diamondsModal = read('src/components/DiamondsModal.jsx');
const monthlyModal = read('src/components/MonthlyGoalModal.jsx');
const weeklyModal = read('src/components/WeeklyGoalModal.jsx');
const titleBook = read('src/components/TitleBookPanel.jsx');
const goalBoard = read('src/components/GoalBoard.jsx');
const ambient = read('src/components/AmbientWeatherLayer.jsx');
const turntable = read('src/components/AvatarTurntable.jsx');
const css62 = read('src/style-v62.css');
const sw = read('public/sw.js');

// ---------- 0) 배포·기본 ----------
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v78'") && !sw.includes('team-okr-v61'), 'sw.js CACHE_NAME = team-okr-v78');
assert.ok(main.includes("import './style-v62.css';"), 'main.jsx: style-v62.css import');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), 'MAINTENANCE_LOCK_NON_ADMIN=true 유지');

// ---------- ① 캐릭터 → 보관함(옷장) ----------
assert.ok(exists('src/components/CharacterClosetSheet.jsx'), 'CharacterClosetSheet 존재');
for (const label of ["label: '스킨'", "label: '배경'", "label: '날씨효과'", "label: '탭이펙트'", "label: '명패'", "label: '말풍선'"]) assert.ok(closet.includes(label), '보관함 7탭: ' + label);
assert.ok(closet.includes('closet-seg-btn') && closet.includes('const CLOSET_TABS = [') && closet.includes("{ slot: 'character', label: '캐릭터' }") && closet.includes('closet-segment-7'), '보관함 7탭 세그먼트(캐릭터 + 6탭, v76)');
assert.ok(closet.includes('isDiamondOwned(diamondStore, uid, it.id)'), '보유 중인 아이템만 노출(무료 기본 포함)');
assert.ok(closet.includes('아직 보유한 아이템이 없어요') && closet.includes('스토어 구경하기'), '빈 슬롯 안내 + [스토어 구경하기]');
assert.ok(closet.includes('<AmbientWeatherLayer item={ambientItem} variant="preview" part="back"') && closet.includes('part="front"'), '보관함 상단 실시간 프리뷰(날씨효과 반영)');
assert.ok(closet.includes('AvatarTurntable') && closet.includes('fitVars(skinFit(skin.id)?.front)') && closet.includes('fitVars(avatarFit(avatar.id).front)'), '프리뷰 v61 charScale 키 정규화 유지');
assert.ok(closet.includes("onClick={() => runToggle(") && closet.includes("'해제' : '장착'"), '원터치 장착/해제');
assert.ok(closet.includes('onGoStore && onGoStore(cat)') && closet.includes("onGoStore(cat === 'skin' ? 'skins' : cat)"), '스토어 구경하기 → 스토어 이동');
assert.ok(main.includes('<CharacterClosetSheet open={closetOpen}') && main.includes('onToggle={handleToggleDiamond}'), 'main: 보관함 시트 렌더 · 토글 핸들러 연결');
assert.ok(charTab.includes('onOpenCloset') && !charTab.includes('AvatarPickerModal'), 'CharacterTab: 캐릭터 버튼 → 보관함 시트(캐릭터 탭)');
assert.ok(main.includes('initialCat={storeCat}'), '스토어: 보관함에서 넘어온 슬롯 탭으로 열기');

// ---------- ② 무료 기본 배경 = 소프트 그레이 스튜디오 (맞교환) ----------
const bgDef = D.DIAMOND_ITEM_MAP.bg_default;
const bgRoy = D.DIAMOND_ITEM_MAP.bg_studio_royal;
assert.ok(bgDef && bgDef.price === 0 && bgDef.rarity === 'COMMON' && bgDef.name === '소프트 그레이 스튜디오' && bgDef.image === '/bg/bg_default.webp', 'bg_default = 소프트 그레이 스튜디오(무료)');
assert.ok(bgRoy && bgRoy.price === 300 && bgRoy.rarity === 'COMMON' && bgRoy.name === '모던 로열 스튜디오' && bgRoy.image === '/bg/bg_studio_royal.webp', 'bg_studio_royal = 모던 로열 스튜디오(COMMON 300)');
assert.equal(D.DIAMOND_ITEM_MAP.bg_studio_gray, undefined, 'bg_studio_gray 는 비활성(승계)');
assert.equal(D.DIAMOND_ITEMS.filter((i) => i.slot === 'bg').length, 9, '배경 9종 카탈로그 그대로');
assert.ok(exists('public/bg/bg_default.webp') && exists('public/bg/bg_studio_royal.webp') && !exists('public/bg/bg_studio_gray.webp'), '배경 WebP 9장 (버리는 사진 0)');
// 사진 맞교환: 새 bg_default = 옛 bg_studio_gray 사진 · 새 bg_studio_royal = 옛 bg_default 사진
assert.equal(sha('public/bg/bg_default.webp').slice(0, 12), 'acc69a2ff81c', 'bg_default.webp = 호리존 스튜디오 사진(옛 bg_studio_gray)');
assert.equal(sha('public/bg/bg_studio_royal.webp').slice(0, 12), '4419a35e8062', 'bg_studio_royal.webp = 모던 로열 로비 사진(옛 bg_default)');
for (const id of ['bg_default', 'bg_studio_royal']) {
  const buf = fs.readFileSync(path.join(ROOT, 'public/bg', id + '.webp'));
  assert.ok(buf.length >= 20000 && buf.length <= 150000 && buf.slice(0, 4).toString('ascii') === 'RIFF', id + ' WebP 규격·크기');
}
assert.equal(D.DIAMOND_DEFAULTS.bg, 'bg_default', '기본 장착 배경 = bg_default');
assert.ok(sw.includes("'/bg/bg_default.webp'"), 'sw CORE_ASSETS: 새 기본 배경 프리캐시');
const mig62 = read('supabase/migrations/202701020002_v62_bg_swap.sql');
assert.ok(mig62.includes("set id = 'bg_studio_royal', name = '모던 로열 스튜디오', price = 300") && mig62.includes("name = '소프트 그레이 스튜디오', price = 0"), 'v62 SQL: id 승계 + 이름·가격 정리');
assert.ok(mig62.includes("array_replace(s.owned, 'bg_studio_gray', 'bg_studio_royal')") && mig62.includes("jsonb_set(s.equipped, '{bg}', '\"bg_studio_royal\"'::jsonb)"), 'v62 SQL: 보유·장착 승계(기존 보유자 유료 배경 1종 유지)');
assert.ok(!/delete\s+from/i.test(mig62), 'v62 SQL: 행 삭제 0');
assert.ok(charTab.includes("studio_royal: 'blue'"), 'CharacterTab: 새 배경 아레나 톤 매핑');
// 로컬 보유자(bg_studio_gray → bg_studio_royal 승계 후) 크래시 0 · 유료 배경 유지
const st = { version: 1, users: { u1: { owned: ['bg_studio_royal'], equipped: { bg: 'bg_studio_royal' }, equippedSkinsBySpecies: {} } } };
const eq = D.equippedDiamondsOf(st, 'u1');
assert.equal(eq.bg.id, 'bg_studio_royal', '승계 후 bg_studio_royal 정상 장착');
assert.equal(D.diamondSpentOf(st, 'u1'), 300, '승계 후 사용 다이아 합계 유지(300)');
assert.equal(D.equippedDiamondsOf({ version: 1, users: {} }, 'u9').bg.id, 'bg_default', '기본은 소프트 그레이 스튜디오');

// ---------- ③ 첫눈 보케 vs 설경 함박눈 ----------
const fs1 = A.AMBIENT_META.first_snow, ws1 = A.AMBIENT_META.winter_snowfall;
assert.ok(fs1.far + fs1.mid + fs1.near <= 16, '첫눈 보케: 성긴 입자 ' + (fs1.far + fs1.mid + fs1.near));
assert.equal(ws1.far, 24); assert.equal(ws1.mid, 20); assert.equal(ws1.near, 6);
assert.ok((ws1.far + ws1.mid + ws1.near) >= 2 * (fs1.far + fs1.mid + fs1.near), '함박눈 밀도 2배 이상 (' + (ws1.far + ws1.mid + ws1.near) + ' vs ' + (fs1.far + fs1.mid + fs1.near) + ')');
assert.ok(ws1.far + ws1.mid + ws1.near <= 50, '함박눈 총 입자 50 이하(경량)');
assert.ok(ambient.includes("isWinterScene ? ' is-flaky' : ' is-first'") && ambient.includes("isWinterScene ? ' is-fluffy' : ' is-tiny'"), 'AmbientWeatherLayer: 첫눈/함박눈 클래스 분기');
assert.ok(ambient.includes("const hasAtmosFront = ['winter_snowfall', 'gold_confetti', 'autumn_leaves'].includes(art);"), '첫눈 보케: 대기광·비네트 없음 (배경 색감 그대로)');
assert.ok(ambient.includes('amb-winter-mist-top') && ambient.includes('amb-winter-mist-ground') && ambient.includes("amb-winter-mist-ground is-front"), '설경 함박눈: 상단 안개광 + 발밑 눈안개(앞·뒤)');
assert.ok(css62.includes('.amb-p.snow.is-flaky') && css62.includes('@keyframes ambSnowFlake') && css62.includes('rotateX(42deg) rotateY(28deg)'), 'CSS: 함박눈 3D 흔들림');
assert.ok(css62.includes('.amb-p.snow.is-first') && css62.includes('.amb-p.bokeh.is-tiny'), 'CSS: 작고 투명한 첫눈');
assert.ok(css62.includes('.amb-winter_snowfall .amb-atmos-back') && css62.includes('.amb-winter_snowfall .amb-atmos-front') && css62.includes('.amb-winter-mist-ground'), 'CSS: 겨울 안개광·서리 비네트·눈안개');
assert.ok(D.DIAMOND_ITEM_MAP.amb_first_snow.desc.includes('사선') && D.DIAMOND_ITEM_MAP.amb_winter_snowfall.desc.includes('함박눈'), '스토어 설명 갱신');
assert.equal(D.DIAMOND_ITEM_MAP.amb_first_snow.price, 1200); assert.equal(D.DIAMOND_ITEM_MAP.amb_first_snow.rarity, 'EPIC');
assert.equal(D.DIAMOND_ITEM_MAP.amb_winter_snowfall.price, 2000); assert.equal(D.DIAMOND_ITEM_MAP.amb_winter_snowfall.rarity, 'LEGEND');
// 키프레임은 transform/opacity 만 (layout 애니메이션 0)
for (const m of css62.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)) {
  const body = m[2].replace(/transform:[^;}]*/g, '');
  assert.ok(!/\b(width|height|top|left|right|bottom|margin|padding)\s*:/.test(body), '키프레임 ' + m[1] + ' layout 속성 0');
}

// ---------- ④ 스토어 → 로비 축소 잔상 0 ----------
assert.ok(turntable.includes('const LOADED_SHEETS = new Set();'), 'AvatarTurntable: 로드된 시트 워밍 캐시');
assert.ok(turntable.includes('useState(() => LOADED_SHEETS.has(sheetUrl))'), '시트 재마운트 즉시 준비 상태(첫 프레임부터 스프라이트)');
assert.ok(turntable.includes('LOADED_SHEETS.add(sheetUrl)'), '시트 로드 완료 시 캐시 기록');
assert.ok(css62.includes('.avatar-turn-front.is-hidden{opacity:0!important;visibility:hidden!important;transition:none!important}'), 'CSS: front → sprite 크로스페이드 잔상 제거');
assert.ok(!/\.char-avatar-wrap[^{]*\{[^}]*transition:[^}]*transform/.test(css62) && !/\.char-norm[^{]*\{[^}]*transition/.test(css62), '캐릭터 transform transition 없음');

// ---------- ⑤ 1P = 1원 ----------
assert.ok(pointsModal.includes('<em>1P = 1원</em>'), '포인트 안내: 1P = 1원');
assert.ok(!pointsModal.includes('1월 1일부터 쌓여요'), '포인트 안내: 1월 1일부터 쌓여요 삭제');

// ---------- ⑥ 포인트·다이아 알약 팝업 대칭 통일 ----------
for (const cls of ['cur-modal', 'cur-hero', 'cur-section', 'cur-guide', 'cur-recent', 'cur-actions', 'cur-store-btn']) {
  assert.ok(pointsModal.includes(cls) && diamondsModal.includes(cls), '대칭 구조 클래스: ' + cls);
}
assert.ok(pointsModal.includes('data-cur-store="point"') && diamondsModal.includes('data-cur-store="diamond"'), '두 모달 모두 하단 [스토어 가기]');
assert.ok(pointsModal.includes('이렇게 쌓여요') && pointsModal.includes('점수') === false && pointsModal.includes('칭호를 달성하면'), '포인트: 획득 안내 요약');
assert.ok(pointsModal.includes('최근 적립·사용 내역'), '포인트: 최근 적립/사용 내역');
for (const k of ['출근', '컨택', '클로즈', '칭호', '시즌 레벨']) assert.ok(diamondsModal.includes("label: '" + k + "'"), '다이아 적립 기준 5종: ' + k);
assert.ok(diamondsModal.includes('적립·사용 합계') && diamondsModal.includes('최근 내역'), '다이아: 합계 + 최근 내역');
assert.ok(main.includes('<DiamondsModal open={diamondModal}') && main.includes('<PointsModal open={coinModal}'), 'main: 두 모달 렌더');
assert.ok(charTab.includes('onOpenDiamonds={()=>setDiamondModal(true)}') === false && main.includes('onOpenDiamonds={()=>setDiamondModal(true)}'), '다이아 알약 → 스토어 직행 대신 내역·안내 모달');
assert.ok(main.includes("setCoinModal(false);setStoreTab('points');Page('shop');") && main.includes("setDiamondModal(false);setStoreCat('skin');setStoreTab('diamonds');Page('shop');"), '[스토어 가기] → 각 스토어 탭 이동');

// ---------- ⑦ 목표 O1 캡션 ----------
assert.ok(goalBoard.includes('O1 월 목표 달성률 순') && !goalBoard.includes('진척률만 함께 봐요') && !goalBoard.includes('금액은 서로 보지 않아요'), 'O1 캡션 = O1 월 목표 달성률 순 (v64 Y-8)');

// ---------- ⑧ 도감 팀원 필터 삭제 ----------
assert.ok(!titleBook.includes('title-panel-member') && !titleBook.includes('onSelectMember'), 'TitleBookPanel: 팀원 필터·선택 삭제');
assert.ok(!titleBook.includes('<select'), 'TitleBookPanel: select 0');
assert.ok(main.includes('const openTitleBook=(memberId)=>{TitleDetailId(\'\');TitleBookMemberId(memberId||session?.user?.id||\'\');'), 'openTitleBook: 보고 있는 팀원(없으면 내) id (v64 Y-15)');
assert.ok(!main.includes('visibleTitleBookTitles'), '죽은 팀원별 도감 목록 코드 제거');

// ---------- ⑨ O1 팀원 카드 → MemberProfileModal ----------
assert.ok(goalBoard.includes('onMemberClick') && goalBoard.includes("aria-label={m.name + ' 프로필 보기'"), 'O1 팀원 카드 클릭 → onMemberClick');
assert.ok(main.includes('onMemberClick={id=>ProfileModalUserId(id)}'), 'main: O1 팀원 카드 → 프로필 모달 id 연결');
assert.ok(main.includes('<MemberProfileModal open={!!profileModalUserId}'), 'MemberProfileModal 렌더 유지');
const gbMemBlock = goalBoard.slice(goalBoard.indexOf('board.map((m)'), goalBoard.indexOf('!board.length'));
assert.ok(gbMemBlock.includes('<button') && gbMemBlock.includes('type="button"'), 'O1 팀원 카드 = 접근 가능한 button');

// ---------- ⑩ 말풍선 귀 위 가까이 ----------
assert.ok(charTab.includes('QUOTE_EAR_GAP = 18') && charTab.includes('QUOTE_TAIL_PX = 9'), '말풍선 여백 18px + 꼬리 9px 상수');
assert.ok(charTab.includes('CHAR_SCALE_TARGET.top * wr.height'), '캐릭터 귀 꼭대기 = v61 정규화 top(0.29742) 실측');
assert.ok(charTab.includes("root.style.setProperty('--lobby-quote-top'"), '--lobby-quote-top 설정');
assert.ok(charTab.includes('useLayoutEffect(() => {\n    const root = lobbyRootRef.current;'), 'measure = useLayoutEffect(페인트 전)');
assert.ok(css62.includes('.lobby-quote{top:var(--lobby-quote-top'), 'CSS: 말풍선 top = --lobby-quote-top');

// ---------- ⑪ 월간 목표 팝업 리뉴얼 ----------
assert.ok(monthlyModal.includes('내 최근 기록') && monthlyModal.includes('지난 달 실적') && monthlyModal.includes('최근 최고 월 실적'), '월간 목표: 내 최근 기록 비교');
assert.ok(monthlyModal.includes('달성 보상 미리보기') && monthlyModal.includes('월간 칭호') && monthlyModal.includes('포인트') && monthlyModal.includes('다이아'), '월간 목표: 달성 보상 미리보기');
const monthlyCode = monthlyModal.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
assert.ok(!monthlyCode.includes('산출 근거') && !monthlyCode.includes('goal-basis-detail') && !monthlyCode.includes('goal-basis-note'), '산출 근거 박스·회색 문구 삭제');
for (const banned of ['남은 근무일', '하루 평균', '남은 금액', '일일 할당']) assert.ok(!monthlyCode.includes(banned) && !read('src/lib/v62.ts').includes(banned), '압박형 매일 할당량 계산 삭제: ' + banned);
assert.ok(monthlyModal.includes('첫 달이에요'), '기록 없을 때 첫 달 응원 문구');
assert.ok(main.includes('<MonthlyGoalModalView name=') && main.includes('comparison={monthlyComparison(memberReportRows,selectedGrowthMonth)}') && main.includes('reward={monthlyRewardPreview(pointSettings,pointsData.titleRewards||{})}'), 'main: 월간 목표 모달 연결');
// 헬퍼 로직
const rowsM = [
  { report_date: '2026-11-05', development_amount: '40' }, { report_date: '2026-11-20', development_amount: '20.5' },
  { report_date: '2026-12-03', development_amount: '55' }, { report_date: '2026-12-28', development_amount: '25' },
  { report_date: '2026-12-29', development_amount: '120' }, // 이상치 제외
];
const cmp = V.monthlyComparison(rowsM, '2027-01');
assert.equal(cmp.hasRecord, true); assert.equal(cmp.prevYm, '2026-12');
assert.equal(cmp.lastMonth.ym, '2026-12'); assert.equal(cmp.lastMonth.actual, 80);
assert.equal(cmp.best.ym, '2026-12'); assert.equal(cmp.best.actual, 80);
assert.equal(V.monthlyComparison([], '2027-01').hasRecord, false, '기록 없음 = 첫 달');
assert.equal(V.shiftYm('2027-01', -1), '2026-12'); assert.equal(V.shiftYm('2027-01', -7), '2026-06');
const rw = V.monthlyRewardPreview(P.DEFAULT_POINT_SETTINGS, {});
assert.equal(rw.points, 2025); assert.equal(rw.diamonds, 650); assert.equal(rw.title.name, '월간 완주자'); assert.ok(rw.title.emoji.length > 0, '월간 칭호 아이콘 = TITLE_DEFS 데이터'); // v69: 1,500→2,025P(×1.35) · 등급 500+전환 150=650💎 유지
assert.equal(rw.over.points, 3040); assert.equal(rw.over.diamonds, 1225); // v69: 2,250→3,040P(×1.35 5P 반올림) · 등급 1,000+전환 225=1,225💎 유지

// ---------- ⑫ 이번 주 목표 전용 팝업 ----------
assert.ok(weeklyModal.includes('이번 주 목표') && weeklyModal.includes('요일별 기록') && weeklyModal.includes('주간 미션'), '이번 주 목표 팝업: 목표·요일별 기록·주간 미션');
assert.ok(weeklyModal.includes('누적 실적') && weeklyModal.includes('달성률'), '이번 주 누적 실적·달성률');
assert.ok(charTab.includes('onClick={() => onOpenWeekly && onOpenWeekly()}'), '로비 주간 칸 → 이번 주 목표 팝업');
assert.ok(charTab.includes('className="char-gauge char-gauge-weekly is-empty" onClick={() => onOpenWeekly && onOpenWeekly()}'), '기록 없는 주간 칸도 전용 팝업');
const weeklyGaugeBlock = charTab.slice(charTab.indexOf('char-gauge-weekly'), charTab.indexOf('char-gauge-weekly') + 900);
assert.ok(!weeklyGaugeBlock.includes('onOpenGoalBasis'), '주간 칸은 월간 목표 팝업(onOpenGoalBasis)을 더 이상 열지 않음');
assert.ok(main.includes('<WeeklyGoalModalView name=') && main.includes('week={weeklyGoalProgress} days={weekDaysOf(pToday,memberReportRows,selectedGrowthMemberId)}'), 'main: 주간 전용 모달 연결(월 목표 기반 계산 유지)');
const wRows = [
  { author_id: 'u1', report_date: '2026-12-30', development_amount: '50' },
  { author_id: 'u1', report_date: '2027-01-01', development_amount: '12.5' },
  { author_id: 'u1', report_date: '2027-01-02', development_amount: '3' },
  { author_id: 'u2', report_date: '2027-01-01', development_amount: '99' },
];
const wd = V.weekDaysOf('2027-01-02', wRows, 'u1');
assert.equal(wd.length, 7); assert.equal(wd[0].date, '2026-12-28'); assert.equal(wd[6].date, '2027-01-03');
assert.deepEqual(wd.map((d) => d.label), ['월', '화', '수', '목', '금', '토', '일'], '월~일 라벨');
assert.equal(wd[0].outsideMonth, true); assert.equal(wd[0].amount, 0, '지난달 날짜는 이번 주 합계 제외');
assert.equal(wd[1].outsideMonth, true); assert.equal(wd[2].outsideMonth, true); assert.equal(wd[3].outsideMonth, true);
assert.equal(wd[4].date, '2027-01-01'); assert.equal(wd[4].hasRecord, true); assert.equal(wd[4].amount, 12.5, '본인 기록만');
assert.equal(wd[5].date, '2027-01-02'); assert.equal(wd[5].isToday, true); assert.equal(wd[5].amount, 3);
assert.equal(wd[6].isFuture, true); assert.equal(wd[6].hasRecord, false);
assert.equal(V.weekRangeLabel(wd), '12월 28일(월) ~ 1월 3일(일)');

// ---------- ⑬ 칭호 도감 4탭 + 보유/미보유 대비 ----------
assert.deepEqual([...V.TITLE_BOOK_TABS], ['전체', '월간', '평생', '달성임박']);
assert.ok(titleBook.includes('TITLE_BOOK_TABS.map') && !titleBook.includes("'획득'") && !titleBook.includes("'미획득'"), '도감 필터: 전체·월간·평생·달성임박 (획득·미획득 삭제)');
assert.ok(titleBook.includes('is-owned') && titleBook.includes('is-unowned') && titleBook.includes('title-owned-badge'), '보유/미보유 클래스 + 보유 배지');
assert.ok(titleBook.includes('<Check size={10} aria-hidden="true"/>보유'), '✓ 보유 초록 배지(lucide Check + 보유)');
assert.ok(titleBook.includes('title-near-notice') && titleBook.includes('% 넘는 칭호가 없어요'), '달성임박 0개 안내');
assert.ok(css62.includes('.v3-titlebook-sheet .title-book-card.is-unowned .title-book-emoji{filter:grayscale(1) opacity(.5)!important'), '미보유: 흑백 opacity .5 아이콘');
assert.ok(css62.includes('.v3-titlebook-sheet .title-book-card.is-unowned.rarity-card-normal{background:linear-gradient(180deg,#E9EDF3 0%,#D6DCE6 100%)!important;border:1.5px solid #CBD5E1!important;box-shadow:none!important}'), '미보유: 쿨그레이 + 연회색 테두리');
assert.ok(css62.includes('.v3-titlebook-sheet .title-book-card.is-unowned.rarity-card-legend'), '미보유 LEGEND 도 쿨그레이(legacy 골드 테두리 규칙 덮음)');
assert.ok(css62.includes('.v3-titlebook-sheet .title-book-card.is-owned{background:linear-gradient(180deg,#FFFFFF 0%,#EAF3FF 100%)!important;border:3px solid #1D4ED8!important'), '보유: 풀컬러 + 진한 블루 테두리(3px)');
assert.ok(css62.includes('.title-book-card.is-owned.rarity-card-legend{background:linear-gradient(180deg,#FFFBE6 0%,#FDE68A 100%)!important;border:3px solid #D97706!important'), '보유 LEGEND: 골드 테두리');
assert.ok(css62.includes('.title-owned-badge') && css62.includes('background:#DCFCE7!important;border:1px solid #16A34A;color:#166534!important'), '보유 배지: 초록');
// 헬퍼 로직
const TT = [
  { id: 'a', name: '에이', scope: 'monthly', rarity: 'LEGEND', unlocked: true, progress: 100 },
  { id: 'b', name: '비', scope: 'monthly', rarity: 'RARE', unlocked: false, progress: 80 },
  { id: 'c', name: '씨', scope: 'lifetime', rarity: 'NORMAL', unlocked: false, progress: 72 },
  { id: 'd', name: '디', scope: 'monthly', rarity: 'EPIC', unlocked: false, progress: 69 },
  { id: 'e', name: '이', scope: 'monthly', rarity: 'NORMAL', unlocked: false, progress: 99 },
  { id: 'f', name: '에프', scope: 'monthly', rarity: 'LEGEND', unlocked: false, progress: 100 },
  { id: 'g', name: '지', scope: 'lifetime', rarity: 'LEGEND', unlocked: true, progress: 100 },
];
const allV = V.titleBookView(TT, '전체');
assert.deepEqual(allV.list.slice(0, 2).map((t) => t.id).sort(), ['a', 'g'], '전체: 보유 우선 정렬');
assert.ok(allV.list.findIndex((t) => t.id === 'a') < allV.list.findIndex((t) => t.id === 'e'), '전체: 보유가 미보유보다 위');
assert.deepEqual(V.titleBookView(TT, '월간').list.every((t) => t.scope === 'monthly'), true);
assert.deepEqual(V.titleBookView(TT, '평생').list.map((t) => t.id).sort(), ['c', 'g']);
const nearV = V.titleBookView(TT, '달성임박');
assert.equal(nearV.fallback, false);
assert.deepEqual(nearV.list.map((t) => t.id), ['e', 'b', 'c'], '달성임박: 70% 이상 ~ 100% 미만 · 높은 순 (69%·100% 제외)');
const noNear = TT.filter((t) => t.id !== 'e' && t.id !== 'b' && t.id !== 'c'); // 69% 만 남음
const fbV = V.titleBookView(noNear, '달성임박');
assert.equal(fbV.fallback, true); assert.deepEqual(fbV.list.map((t) => t.id), ['d'], '달성임박 0개 → 가장 가까운 진행 중 Top 3');
const fb3 = V.titleBookView(noNear.concat([{ id: 'h', name: '에이치', scope: 'monthly', rarity: 'NORMAL', unlocked: false, progress: 30 }, { id: 'i', name: '아이', scope: 'monthly', rarity: 'NORMAL', unlocked: false, progress: 50 }, { id: 'j', name: '제이', scope: 'monthly', rarity: 'NORMAL', unlocked: false, progress: 10 }]), '달성임박');
assert.equal(fb3.list.length, 3); assert.deepEqual(fb3.list.map((t) => t.id), ['d', 'i', 'h'], '가까운 진행 중 Top 3');

// ---------- 공통: 신규 UI 이모지 0 · 금지어 0 ----------
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{FE0F}]/u;
const newFiles = ['src/components/CharacterClosetSheet.jsx', 'src/components/DiamondsModal.jsx', 'src/components/MonthlyGoalModal.jsx', 'src/components/WeeklyGoalModal.jsx', 'src/lib/v62.ts', 'src/style-v62.css'];
for (const f of newFiles) {
  const noComments = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\/[^\n'"]*$/gm, '');
  const m = EMOJI.exec(noComments);
  assert.ok(!m, f + ' 신규 UI 유니코드 이모지 0' + (m ? ' (' + JSON.stringify(noComments.slice(Math.max(0, m.index - 20), m.index + 10)) + ')' : ''));
}
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
for (const f of [...newFiles, 'src/components/CharacterTab.jsx', 'src/components/TitleBookPanel.jsx', 'src/components/GoalBoard.jsx', 'src/components/PointsModal.jsx', 'src/components/AvatarTurntable.jsx', 'src/lib/diamonds.ts', 'supabase/migrations/202701020002_v62_bg_swap.sql']) {
  const txt = read(f);
  for (const w of FORBIDDEN) assert.equal(txt.includes(w), false, '금지어 ' + w + ' in ' + f);
}

console.log('✓ v62 tests passed: 13대 패치 — 보관함(옷장) 4탭 · 기본 배경 소프트 그레이 · 첫눈/함박눈 · 축소 잔상 0 · 1P=1원 · 알약 팝업 대칭 · O1 달성률 기준 · 도감 팀원 필터 삭제 · O1→프로필 · 말풍선 귀 위 18px · 월간 리뉴얼 · 주간 전용 팝업 · 도감 4탭/보유 대비 · sw team-okr-v78');
