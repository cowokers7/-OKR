// v52 — 오픈 전 치명 3건 + 핵심 UX 5건 통합 패치 회귀 테스트
//  #1 순위형 월간 칭호(ace·field_king) 월초 오지급 차단 (JS titles.ts 규칙 · SQL 미러 텍스트)
//  #2 AI 폴백 한글 수사 파싱 · sales null 보존 · 확인 필요 표시 (test-daily-report.mjs 와 함께)
//  #3 2/1 월 전환 다이아 감소 0 (월간 칭호 다이아 누적 보존 구조)
//  #4 목표 월(KST 이번 달) 기준 · 개인 월 목표 단일 소스(O1 개인 KR) · 로비 주간 게이지 = 미션 주간 자동 집계
//  #5 주말(토·일) 일간 미션 휴식 (rest_day)
//  #6 필드 시간 목표 계단 폭주 방지 규칙 미러
//  #7 미션 주간·월간 '준비 중' 배지 제거
//  #8 + 일지 작성법 · 예시
// Run: node scripts/test-v52-rookie-fixes.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const main = read('src/main.jsx');
const track = read('src/components/DailyMissionTrack.jsx');
const mission = read('src/components/MissionSheet.jsx');
const css52 = read('src/style-v52.css');
const sw = read('public/sw.js');
const titlesSrc = read('src/lib/titles.ts');
const v45Src = read('src/lib/v45.ts');
const v46Src = read('src/lib/v46.ts');
const monthlySrc = read('src/lib/monthly.ts');
const sql = read('supabase/migrations/202701010007_v52_rookie_fixes.sql');

const BANNED = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가', '보이스'];
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}]/u;

// ---------- 0) 불변 조건 ----------
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.ok(main.includes("const MAINTENANCE_LOCK_UID_ALLOW='fed717e4-71cd-4838-af6a-4869ed1e03f0';"), '박동주님 점검 예외 유지');
assert.ok(sw.includes("CACHE_NAME = 'team-okr-v76'"), 'sw.js team-okr-v76');
assert.ok(main.includes("import './style-v52.css';") && existsSync('src/style-v52.css'), 'v52 CSS 로드');
assert.ok(existsSync('supabase/migrations/202701010007_v52_rookie_fixes.sql'), 'v52 DB 마이그레이션 존재');

// ---------- 1) 금지어·신규 UI 유니코드 이모지 0건 ----------
for (const w of BANNED) {
  for (const [name, src] of [['style-v52', css52], ['titles', titlesSrc], ['v45', v45Src], ['v46', v46Src], ['monthly', monthlySrc], ['sql', sql]]) {
    assert.ok(!src.includes(w), `${name} 금지어 0건: ${w}`);
  }
}
assert.ok(!EMOJI_RE.test(css52), 'style-v52 유니코드 이모지 0건');
const guideBlock = main.slice(main.indexOf('data-v52-upload-guide="1"'), main.indexOf('data-v52-upload-guide="1"') + 1400);
assert.ok(guideBlock.length > 200 && !EMOJI_RE.test(guideBlock), 'v52 + 일지 가이드 신규 UI 이모지 0건');

const outDir = mkdtempSync(join(tmpdir(), 'okr-v52-test-'));
async function bundle(name, entry) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  return pathToFileURL(outFile).href;
}
const T = await import(await bundle('titles', 'src/lib/titles.ts'));
const M = await import(await bundle('monthly', 'src/lib/monthly.ts'));
const V45 = await import(await bundle('v45', 'src/lib/v45.ts'));
const V46 = await import(await bundle('v46', 'src/lib/v46.ts'));
rmSync(outDir, { recursive: true, force: true });

// ---------- 2) #1 순위형 월간 칭호 — 월초 집계 중 차단 (JS) ----------
{
  const O1 = '1b51c5b1-bb85-4f5f-b36f-d946c3018be3';
  const members = [
    { id: 'me', full_name: '정건영', created_at: '2026-12-23', status: 'approved' },
    { id: 'other', full_name: '김동환', created_at: '2025-01-01', status: 'approved' },
  ];
  const rep = (uid, date, extra = {}) => ({ author_id: uid, report_date: date, sales: 1, development_amount: 1, contacts: 25, closes: 5, field_hours: 4, location: '경북 칠곡군', ...extra });
  const kr40 = [{ id: 'kr-me', title: '[정건영] 월 개발 40만원', target_value: 40, current_value: 0, unit: '만원', owner_id: 'me', objective: { id: O1 } }];
  const now0104 = new Date('2027-01-04T09:00:00+09:00');
  // 1/4: 정건영 첫 일지 1건뿐 → ace · field_king 은 '집계 중'
  const first = [rep('me', '2027-01-04')];
  const t1 = T.calculateFieldTitles(members[0], kr40, first, members, kr40, first, [], now0104, '2027-01', null);
  const ace1 = t1.find((t) => t.id === 'ace');
  const fk1 = t1.find((t) => t.id === 'field_king');
  assert.equal(ace1.unlocked, false, '1/4 첫 일지 1건 → 이달의 에이스 미해금(집계 중)');
  assert.equal(fk1.unlocked, false, '1/4 첫 일지 1건 → 필드의 왕 미해금(집계 중)');
  assert.equal(ace1.hint, '집계 중 · 지점 보고일 1/10일', 'ace 집계 중 힌트');
  assert.equal(fk1.hint, '집계 중 · 지점 보고일 1/10일', 'field_king 집계 중 힌트');
  assert.equal(ace1.progress, 10, '보고일 1/10 → 진행률 10%');
  assert.equal(t1.find((t) => t.id === 'rocket_start').unlocked, true, '순위형이 아닌 월간 칭호(로켓 스타트)는 그대로 해금');
  // 순위형이 아닌 일반 월간 칭호 포인트 후보는 영향 없음
  const candidates = t1.filter((t) => t.unlocked && (t.id === 'ace' || t.id === 'field_king'));
  assert.equal(candidates.length, 0, 'ace · field_king 보상 후보 0건');

  // 지점 보고일 10일 이상이면 순위 확정 → 1위만 ace · 필드시간 상위 2명 field_king
  const tenDays = [];
  for (let d = 4; d <= 15; d++) {
    const date = '2027-01-' + String(d).padStart(2, '0');
    if (d === 10 || d === 11) continue; // 주말(토·일) 제외하고 10영업일
    tenDays.push(rep('me', date, { sales: 2 }));
    tenDays.push(rep('other', date, { sales: 1, field_hours: 2 }));
  }
  const t10 = T.calculateFieldTitles(members[0], kr40, tenDays, members, kr40, tenDays, [], now0104, '2027-01', null);
  assert.equal(t10.find((t) => t.id === 'ace').unlocked, true, '지점 보고일 10일 → 1위 ace 해금');
  assert.equal(t10.find((t) => t.id === 'field_king').unlocked, true, '지점 보고일 10일 → field_king 해금');
  const t10b = T.calculateFieldTitles(members[1], [], tenDays, members, [], tenDays, [], now0104, '2027-01', null);
  assert.equal(t10b.find((t) => t.id === 'ace').unlocked, false, '10일 이후에도 2위는 ace 미해금');

  // 지난 달(마감 후)은 보고일이 적어도 순위 확정 → 허용
  const feb1 = new Date('2027-02-01T09:00:00+09:00');
  const tClosed = T.calculateFieldTitles(members[0], kr40, first, members, kr40, first, [], feb1, '2027-01', null);
  assert.equal(tClosed.find((t) => t.id === 'ace').unlocked, true, '마감된 달은 ace 허용');
  assert.equal(tClosed.find((t) => t.id === 'field_king').unlocked, true, '마감된 달은 field_king 허용');
}

// ---------- 3) #4 개인 월 목표 단일 소스(O1 개인 KR) + 이번 달(KST) 기준 ----------
{
  const O1 = '1b51c5b1-bb85-4f5f-b36f-d946c3018be3';
  const members = [{ id: 'me', full_name: '정건영', created_at: '2026-12-23', status: 'approved' }];
  const rows = [
    { author_id: 'me', report_date: '2026-12-29', sales: 1, development_amount: 3, contacts: 10, closes: 2, field_hours: 3 },
    { author_id: 'me', report_date: '2027-01-05', sales: 1, development_amount: 20, contacts: 10, closes: 2, field_hours: 4 },
  ];
  // 자동 산출만: 2027-01 은 신입 2개월차 30만원
  const autoEff = M.getEffectiveMonthlyProgress(rows.filter((r) => r.report_date.startsWith('2027-01')), '2027-01', rows);
  assert.equal(autoEff.target, 30, '오버라이드 없으면 자동 산출 30만원');
  // O1 개인 KR 40만원이 단일 소스
  const kr40 = M.getEffectiveMonthlyProgress(rows.filter((r) => r.report_date.startsWith('2027-01')), '2027-01', rows, 40);
  assert.equal(kr40.target, 40, 'KR 오버라이드 → 목표 40만원');
  assert.equal(kr40.ratePercent, 50, '20/40 = 50%');
  assert.ok(kr40.targetBasis.includes('개인 KR'), 'basis 에 개인 KR 명시: ' + kr40.targetBasis);
  assert.ok(kr40.targetDetail.includes('40만원') && kr40.targetDetail.includes('자동 산출 30만원'), 'detail 에 단일 소스 안내: ' + kr40.targetDetail);

  const krRow = [{ id: 'kr-me', title: '[정건영] 월 개발 40만원', target_value: 40, current_value: 11, unit: '만원', owner_id: 'me', objective: { id: O1 } }];
  const t = T.calculateFieldTitles(members[0], krRow, rows, members, krRow, rows, [], new Date('2027-01-20T09:00:00+09:00'), '2027-01', null);
  const fin = t.find((x) => x.id === 'monthly_finisher');
  assert.ok(fin.hint.includes('월간 목표 50%'), '도감 월간 목표 칭호도 KR 목표 40만원 기준(50%): ' + fin.hint);
  assert.equal(fin.basis, '목표 40만원 · 팀에서 정한 내 월 목표(개인 KR)', '도감 목표 근거 문구');
  assert.equal(T.personalMonthlyTargetOf('me', krRow), 40, 'personalMonthlyTargetOf = 40');
  assert.equal(T.personalMonthlyTargetOf('me', []), null, '개인 KR 없으면 null');
}

// ---------- 4) #4 로비 주간 게이지 = 미션 주간 자동 집계(getWeeklyPace) ----------
{
  const UID = 'me';
  const objectives = [{
    id: '1b51c5b1-bb85-4f5f-b36f-d946c3018be3', title: '매출 체급 올리기', period: '2027-Q1',
    key_results: [{ id: 'kr1', title: '[정건영] 월 개발 40만원', target_value: 40, current_value: 0, unit: '만원', owner_id: UID, objective: { id: '1b51c5b1-bb85-4f5f-b36f-d946c3018be3', period: '2027-Q1' } }],
  }];
  const reports = [
    { author_id: UID, report_date: '2027-01-11', development_amount: 3, sales: 1, contacts: 10, closes: 2, field_hours: 4 },
    { author_id: UID, report_date: '2027-01-14', development_amount: 4, sales: 1, contacts: 10, closes: 2, field_hours: 4 },
    { author_id: UID, report_date: '2027-01-18', development_amount: 9, sales: 1, contacts: 10, closes: 2, field_hours: 4 },
  ];
  const pace = V45.getWeeklyPace({ reports, uid: UID, today: '2027-01-14', monthTarget: 40 });
  assert.deepEqual({ actual: pace.actual, weeklyTarget: pace.weeklyTarget, pct: pace.pct, weekStart: pace.weekStart, weekEnd: pace.weekEnd },
    { actual: 7, weeklyTarget: 10, pct: 70, weekStart: '2027-01-11', weekEnd: '2027-01-14' }, '주간 페이스 자동 집계(이번 주 안·오늘까지만)');
  const board = V45.buildQuestBoard({ uid: UID, name: '정건영', today: '2027-01-14', reports, objectives, branchSummary: { months: [], days: [] }, settings: {}, missions: [] });
  const wp = board.weekly.find((q) => q.id === 'weekly_pace');
  assert.equal(wp.valueMain, '7', '미션 주간 실적 = 로비 주간 실적');
  assert.equal(wp.valueRest, ' / 10만', '미션 주간 목표 = 로비 주간 목표');
  assert.equal(wp.valueEm, ' (70%)', '미션 주간 % = 로비 주간 %');
  assert.equal(V45.getWeeklyPace({ reports, uid: UID, today: '2027-01-01', monthTarget: 40 }).actual, 0, '월 첫 주는 그 달 안의 기록만');
  assert.equal(V45.getWeeklyPace({ reports, uid: UID, today: '2027-01-14', monthTarget: 0 }), null, '목표 없으면 null');
  // 월 경계: 2/1(월)은 새 주(2/1~2/2)만 — 1월 마지막 주 기록이 섞이지 않는다
  const feb = V45.getWeeklyPace({ reports, uid: UID, today: '2027-02-01', monthTarget: 40 });
  assert.equal(feb.actual, 0, '월 경계에서 지난달 기록 미포함');
  assert.equal(feb.weekStart, '2027-02-01');
}

// ---------- 5) #5 주말(토·일) 일간 미션 휴식 ----------
{
  const rest = V46.normalizeDailyBoard({ ok: true, active: false, preview: false, rest_day: true, date: '2027-01-09', today: '2027-01-09', assignments: [], granted: 0 });
  assert.equal(rest.rest_day, true, 'rest_day 정규화');
  const view = V46.buildDailyView(rest);
  assert.equal(view.restDay, true, 'buildDailyView restDay');
  assert.equal(view.active, false, '주말은 active false');
  assert.equal(V46.nextWeekdayMissionLabel('2027-01-09'), '1/11 (월)', '토요일 다음 월요일 라벨');
  assert.equal(V46.nextWeekdayMissionLabel('2027-01-10'), '1/11 (월)', '일요일 다음 월요일 라벨');
  assert.equal(V46.nextWeekdayMissionLabel('2027-01-30'), '2/1 (월)', '월 경계 주말');
  assert.equal(view.fieldMode, '', '주말 빈 보드는 fieldMode 없음');

  const board = V46.normalizeDailyBoard({
    ok: true, active: true, date: '2027-01-04', name: '정건영', granted: 0, assignments: [
      { slot: 2, mission_key: 'k2', title: '필드 시간 +10', metric: 'field_hours', target_value: 4.1, reward_points: 150, reward_diamonds: 0, baseline_value: 3.94, reason: 'r', meta: { mode: 'hold' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k2', inbox_status: null },
    ],
  });
  assert.equal(V46.buildDailyView(board).fieldMode, 'hold', 'hold 모드 감지');
  const boardGrow = V46.normalizeDailyBoard({ ok: true, active: true, date: '2027-01-04', assignments: [{ slot: 2, mission_key: 'k2', title: '필드 시간 +5%', metric: 'field_hours', target_value: 3.4, reward_points: 150, reward_diamonds: 0, meta: { mode: 'grow' }, progress_value: 0, achieved: false, pct: 0, event_key: 'k2', inbox_status: null }] });
  assert.equal(V46.buildDailyView(boardGrow).fieldMode, 'grow', 'grow 모드 감지');

  assert.ok(track.includes('주말이에요. 편하게 쉬세요'), '주말 휴식 카드 문구');
  assert.ok(track.includes('data-v52-rest="1"') && track.includes('data-v52-rest-card="1"'), '주말 휴식 카드 마커');
  assert.ok(track.includes('data-v52-rest-preview="1"'), '주말 미리보기 휴식 카드');
  assert.ok(track.includes("view.fieldMode === 'hold'") && track.includes('최대 4.0h'), '필드 시간 목표 모드별 배너 문구');
  assert.ok(track.includes('최근 {days}근무일 평균보다 5%만 더 가면 돼요'), '기존 +5% 문구 유지');
}

// ---------- 6) #7 미션 주간·월간 '준비 중' 배지 제거 ----------
assert.ok(!mission.includes('v45q-reward is-soon'), 'MissionSheet: 준비 중 배지 제거');
assert.ok(!/>\s*준비 중\s*</.test(mission), 'MissionSheet: 준비 중 라벨 0건');
assert.ok(mission.includes('q.bonus && <span className="bn">보너스</span>'), '보너스 라벨은 유지');
assert.ok(mission.includes('+{formatPoints(q.coin)}P'), '포인트 보상 표시 유지');

// ---------- 7) #8 + 일지 작성법·예시 ----------
assert.ok(main.includes('data-v52-upload-guide="1"'), '+ 일지 작성 가이드 마커');
assert.ok(main.includes('카톡·메모에 적은 오늘 일지를'), '+ 일지 작성법 한 줄');
assert.ok(main.includes('이렇게 붙여넣으면 돼요') && main.includes('data-v52-upload-sample="1"'), '예시 접기/펼치기');
assert.ok(main.includes('27.01.04(월) 홍길동'), '예시 샘플 1개(27.01.04(월) 홍길동 ...)');
assert.ok(main.includes('한 건·두 건처럼 적어도 읽어요'), '한글 수사 안내');
assert.ok(css52.includes('.v52-upload-pre{') && css52.includes('white-space:pre-wrap') && css52.includes('@media(max-width:359px)'), '320px 대응 CSS');

// ---------- 8) #2 확인 필요 필드 강조 (main) ----------
assert.ok(main.includes('const dailyPreviewMissing=dailyReportMissingFields(dailyReportPreview);'), '미리보기 누락 필드 계산');
assert.ok(main.includes("dailyPreviewMissing.length?'preview-error':'preview-ok'"), '누락 시 preview-error');
assert.ok(main.includes('확인 필요: '), '확인 필요 문구');
assert.ok(main.includes('data-v52-ai-missing="1"'), 'AI 편집창 확인 필요 경고');
assert.ok(main.includes('if(parsed.sales===null||parsed.sales===undefined)'), '세일즈 미인식 시 저장 차단(조용한 0 저장 0)');
assert.ok(!main.includes('Math.trunc(Number(parsed.sales)||0)') || main.includes("if(parsed.sales===null||parsed.sales===undefined)"), '세일즈 가드 유지');

// ---------- 9) #3 다이아 누적 보존 구조 + #4 기준 월 ----------
assert.ok(main.includes('const selectedGrowthMonth=growthMonth||kstMonthNow;'), '기준 월 = 이번 달(KST)');
{const ct=read('src/components/CharacterTab.jsx');assert.ok(ct.includes('mp.target != null && Number(mp.target) > 0')&&ct.includes('{mp.actual ?? 0}/{mp.target}만원 · {mp.ratePercent ?? 0}%')&&ct.includes('월 목표 미설정'), '새 달 첫 화면 게이지 · v64 Y-1 목표 미설정 분기');}
assert.ok(main.includes('const krMonthlyTargetOf=uid=>'), '개인 월 목표 단일 소스 헬퍼');
assert.ok(main.includes('getEffectiveMonthlyProgress(monthlyPerformanceReports,selectedGrowthMonth,memberReportRows,krMonthlyTargetOf(selectedGrowthMemberId))'), '로비 월간 목표 = KR 단일 소스');
assert.ok(main.includes('const wp=getWeeklyPace({reports:memberReportRows,uid:selectedGrowthMemberId,today:refDate,monthTarget:target})'), '로비 주간 게이지 = getWeeklyPace');
assert.ok(main.includes("function selectCharacterMember(id){GrowthMemberId(id);GrowthMonth('');}"), '팀원 전환 후에도 이번 달 기준');
assert.ok(main.includes('const monthKeysOf=list=>') && main.includes('myMonths.forEach(mm=>{titlesForMonth(me,mm).forEach(t=>{if(t.scope===\'monthly\')myTitles.push({...t,month:mm});});});'), '월간 칭호 다이아 월별 누적 합산');
assert.ok(main.includes('allMonths.forEach(mm=>{titlesForMonth(m,mm)'), '관리자 경로도 월별 누적');
assert.ok(v45Src.includes(" 월 개발 ") && v45Src.includes("fmtMan(target) + '만원'"), '월간 퀘스트 문구 = 월 개발(KR 제목과 통일)');
assert.ok(!v45Src.includes('월 매출'), '월 매출 혼선 문구 제거');

// ---------- 10) SQL 마이그레이션 미러 (JS 와 같은 규칙) ----------
for (const needle of [
  'create or replace function private.v52_branch_report_days(p_month text)',
  'create or replace function private.v52_rank_title_locked(p_title_id text, p_month text)',
  "if p_title_id is null or p_title_id not in ('ace', 'field_king') then",
  "if v_month < v_cur then",
  'return private.v52_branch_report_days(v_month) < 10;',
  "if private.v52_rank_title_locked('ace', v_month) then v_ace := false; end if;",
  "if private.v52_rank_title_locked('field_king', v_month) then v_field_king := false; end if;",
  "if private.v52_rank_title_locked(p_title_id, v_month) then",
  "using errcode = 'PT400'",
  "if v_tid in ('ace', 'field_king')",
  'v_pts := greatest(0, least(1000000, public.point_title_amount(v_tid)));',
  "if extract(dow from p_date) in (0, 6) then",
  "'rest_day', true",
  "'rest_day', false",
  'if v_avg_h >= 4.0 then',
  "title := '필드 시간 유지';",
  "v_target := least(4.0, greatest(0.2, round(v_avg_h * 1.05, 1), round(v_avg_h + 0.2, 1)));",
  "'mode', 'hold'",
  "'mode', 'grow'",
]) assert.ok(sql.includes(needle), 'v52 SQL 포함: ' + needle);
assert.ok(!sql.includes('\nend $$;\n\n\n') || sql.split('create or replace function').length >= 8, 'SQL 함수 블록 구성');

console.log('v52 rookie fixes tests passed: 10 groups');
