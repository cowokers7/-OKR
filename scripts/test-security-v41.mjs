// v41 오픈 전 P0 보안(#01·#02) + 자동 KR 서버 집계(#24) + 개발액 이상치 단일화(#16·#26) 회귀 테스트
// Run: node scripts/test-security-v41.mjs
//  1) 소스/마이그레이션 정적 검증 (서버 RPC 가 클라이언트 값을 신뢰하지 않는지)
//  2) season.ts computeSeasonXp — 개발액 >= 100 이상치 0 처리
//  3) krAuto.ts — 개발액 이상치 0 처리 + 지점 공통 자동 KR 을 서버 요약(branchSummary)으로 계산
//  4) titles.ts — 보고 0건인 달에는 필드 순위 칭호(field_king)를 해금하지 않음
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'okr-v41-security-test-'));
const entries = { season: 'src/lib/season.ts', krAuto: 'src/lib/krAuto.ts', titles: 'src/lib/titles.ts' };
const outs = {};
for (const [name, entry] of Object.entries(entries)) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  outs[name] = pathToFileURL(outFile).href;
}
const S = await import(outs.season);
const K = await import(outs.krAuto);
const T = await import(outs.titles);
rmSync(outDir, { recursive: true, force: true });

const read = (p) => readFileSync(p, 'utf8');

// ---------- 1) 정적 검증 ----------
const migPath = 'supabase/migrations/202701010001_v41_security_auto_kr.sql';
const mig = read(migPath);
assert.ok(mig.includes("errcode = 'PT403'"), '#01 달성하지 않은 칭호는 PT403 으로 거부');
assert.ok(mig.includes('private.branch_member_titles(v_uid, v_verify_month)'), '#01 claim_title_point 가 서버 해금 계산 결과로 검증');
assert.ok(/if not public\.is_admin\(\) then/.test(mig), '#01 일반 팀원은 관리자 우회 불가');
assert.ok(mig.includes('v_auto := private.kr_auto_eval(p_kr_id);'), '#02 claim_kr_point 가 서버 자동 KR 계산');
assert.ok(mig.includes('v_current := v_kr.current_value;'), '#02 수동 KR 은 DB current_value 로만 판정');
assert.ok(!/v_current\s*:=\s*coalesce\(\s*p_current/.test(mig), '#02 클라이언트 p_current 를 절대 사용하지 않는다');
assert.ok(mig.includes('create or replace function public.get_branch_auto_kr_summary'), '#24 지점 자동 KR 요약 RPC');
assert.ok(mig.includes("and btrim(coalesce(p.full_name, '')) not in ('곽병훈', '박동혁')"), '#24 등록률 분모 = 실근무 대상 인원');
assert.equal((mig.match(/r\.development_amount > 0 and r\.development_amount < 100/g) || []).length >= 2, true, '#16·#26 reward_inbox_sync 시즌 XP 이상치 제외');
assert.ok(mig.includes('and development_amount < 100 then development_amount else 0 end'), '#16·#26 공개 로스터 시즌 레벨 이상치 제외');
assert.ok(mig.includes('m_days > 0 and (v_field_rank + 1) <= 2'), '#01 보고 0건인 달 필드 순위 칭호 해금 방지');

const mainSrc = read('src/main.jsx');
assert.ok(!/claim_kr_point'\s*,\s*\{[^}]*p_current/.test(mainSrc), '#02 프론트 claim_kr_point 호출에서 p_current 제거');
assert.ok(mainSrc.includes("db.rpc('get_branch_auto_kr_summary'"), '#24 앱이 지점 자동 KR 요약 RPC 를 불러온다');
assert.ok(mainSrc.includes('branchSummary:branchAutoSummary'), '#24 applyAutoKeyResults 에 서버 요약 전달');

const edge = read('supabase/functions/analyze-daily-report/index.ts');
assert.ok(!edge.includes('\\\\d'), '#14 Edge Function 에 백슬래시 2중 오타 없음');
assert.ok(edge.includes('/^\\d{4}-\\d{2}-\\d{2}$/'), '#14 날짜 정규식 정상');
assert.ok(edge.includes('/[\\s\\p{P}]/gu'), '#14 중복 제거 정규식 정상');

assert.ok(read('public/sw.js').includes("CACHE_NAME = 'team-okr-v75'"), 'sw.js team-okr-v75');

// ---------- 2) season.ts — 개발액 이상치 ----------
const row = (date, extra = {}) => ({ author_id: 'u1', report_date: date, sales: 0, development_amount: 0, ...extra });
assert.equal(S.computeSeasonXp([row('2027-01-02', { development_amount: 250000 })]).development, 0, '시즌 XP: 원 단위 오입력(250000)은 0 처리');
assert.equal(S.computeSeasonXp([row('2027-01-02', { development_amount: 250000 })]).xp, 100, '시즌 XP: 출근 100 만 (개발액 폭등 없음)');
assert.equal(S.computeSeasonXp([row('2027-01-02', { development_amount: 100 })]).developmentXp, 0, '개발액 100 도 이상치 0');
assert.equal(S.computeSeasonXp([row('2027-01-02', { development_amount: 12.5 })]).developmentXp, 125, '정상 개발액 12.5만 → 125 XP');
assert.equal(S.computeSeasonXp([row('2027-01-02', { development_amount: -5 })]).development, 0, '음수 개발액 0');
const mix = S.computeSeasonXp([row('2027-01-02', { development_amount: 12.5, sales: 2 }), row('2027-01-03', { development_amount: 250000, sales: 1 })]);
assert.equal(mix.development, 12.5);
assert.equal(mix.xp, 200 + 90 + 125, '혼합: 출근 2일 200 + 세일즈 3건 90 + 개발 125');

// ---------- 3) krAuto.ts — 이상치 + 서버 요약 RPC(#24) ----------
const now = new Date('2027-01-06T03:00:00Z'); // 2027-01-06 12:00 KST
const obj = (title, unit, extra = {}) => ({ id: 'o1', title: '목표', period: '2027-Q1', start_date: '2027-01-04', end_date: '2027-01-08', owner_id: 'admin', team_id: 't1', ...extra });
const kr = (id, title, unit, extra = {}) => ({ id, objective_id: 'o1', title, unit, target_value: 100, current_value: 0, baseline_value: null, measurement_direction: 'higher', is_shared: true, owner_id: 'admin', ...extra });

// 3-1) 개인 dev_sum / avg_dev_won: 250000 이상치 무시
const personalDev = kr('k1', '월 개발액 달성', '만원', { is_shared: false, owner_id: 'u1', target_value: 30 });
const personalReps = [row('2027-01-05', { author_id: 'u1', development_amount: 250000, sales: 1 }), row('2027-01-06', { author_id: 'u1', development_amount: 10, sales: 2 })];
const aDev = K.computeAutoKr(personalDev, obj(), { performanceReports: personalReps, members: [], now });
assert.equal(aDev.metric, 'dev_sum');
assert.equal(aDev.value, 10, '자동 KR 개발액 합계에서 ≥100 이상치 제외');
const aAvg = K.computeAutoKr(kr('k2', '건당 평균 개발액', '원', { is_shared: false, owner_id: 'u1', target_value: 25000 }), obj(), { performanceReports: personalReps, members: [], now });
assert.equal(aAvg.metric, 'avg_dev_won');
assert.equal(aAvg.value, 33333, '건당 평균 = 10만원 / 3건 (이상치 제외)');

// 3-2) 지점 공통 자동 KR — RLS 로 자기 팀 일지 1건만 보이는 일반 팀원도 서버 요약으로 지점 전체 값을 본다
const summary = {
  eligible_count: 10,
  months: [{ ym: '2027-01', report_count: 20, dev_sum: 150, sales_sum: 30, zero_count: 5 }],
  days: [{ d: '2027-01-04', n: 8 }, { d: '2027-01-05', n: 5 }],
};
const memberReports = [row('2027-01-05', { author_id: 'u1', sales: 0, development_amount: 2 })]; // RLS 로 잘린 일부
const branchKrs = [
  kr('b1', '월 누적 원금 개발 600만 → 800만 원', '만원'),
  kr('b2', '지점 평균 제로율 24.4% → 15% 이하', '%', { measurement_direction: 'lower' }),
  kr('b3', '건당 평균 개발액 18,500원 → 22,000원', '원'),
  kr('b4', '업무일지 등록률 100%', '%'),
];
const objs = [{ ...obj(), key_results: branchKrs }];
const applied = K.applyAutoKeyResults(objs, { performanceReports: memberReports, members: [{ id: 'u1', status: 'approved', system_role: 'member', team_id: 't1', full_name: '팀원' }], now, branchSummary: summary });
const byId = Object.fromEntries(applied[0].key_results.map(k => [k.id, k]));
assert.equal(byId.b1.auto_metric, 'branch_monthly_dev');
assert.equal(byId.b1.current_value, 150, '지점 월 개발액 = 서버 요약 150만원 (내 팀 1건 2만원이 아님)');
assert.equal(byId.b1.auto_pending, false);
assert.equal(byId.b2.auto_metric, 'branch_zero_rate');
assert.equal(byId.b2.current_value, 25, '지점 제로율 = 5/20 = 25%');
assert.equal(byId.b3.auto_metric, 'branch_avg_dev_won');
assert.equal(byId.b3.current_value, 50000, '지점 건당 평균 = 150만원 / 30건 = 50,000원');
assert.equal(byId.b4.auto_metric, 'report_registration');
assert.equal(byId.b4.current_value, 43.3, '등록률 = 13 / (평일 3일 × 10명) = 43.3%');
assert.equal(byId.b4.auto_pending, false);

// 3-3) 서버 요약이 아직 없으면(마이그레이션 전 DB) 기존 로컬 계산으로 폴백
const fallback = K.applyAutoKeyResults(objs, { performanceReports: memberReports, members: [], now, branchSummary: null });
assert.equal(fallback[0].key_results[0].current_value, 2, '요약 없으면 화면에 보이는 일지로 폴백');
// 3-4) 요약이 있는데 그 달 보고가 0건이면 대기(pending) 처리 · 평가 기간 시작 전이면 등록률도 대기
const pendingSummary = { eligible_count: 10, months: [], days: [] };
const earlyNow = new Date('2026-12-31T03:00:00Z'); // 2026-12-31 12:00 KST (평가 시작 2027-01-04 전)
const pendingApplied = K.applyAutoKeyResults(objs, { performanceReports: [], members: [], now: earlyNow, branchSummary: pendingSummary });
assert.equal(pendingApplied[0].key_results[0].auto_pending, true, '지점 보고 0건이면 집계 대기');
assert.equal(pendingApplied[0].key_results[0].current_value, 0);
assert.equal(pendingApplied[0].key_results[0].auto_month, '2027-01');
const pendingReg = pendingApplied[0].key_results[3];
assert.equal(pendingReg.auto_pending, true, '평일 0일(기간 시작 전)이면 등록률 대기');
assert.equal(pendingReg.current_value, 0);

// ---------- 4) titles.ts — 빈 달 field_king ----------
const members = [{ id: 'm1', full_name: '가', created_at: '2026-01-01', team_id: 't1' }, { id: 'm2', full_name: '나', created_at: '2026-01-01', team_id: 't1' }];
const titleList = T.calculateFieldTitles(members[0], [], [], members, [], [], [], now, '2027-01', null);
const fk = titleList.find(t => t.id === 'field_king');
assert.equal(fk.unlocked, false, '보고 0건인 달에는 field_king 미해금 (서버 검증과 일치)');
const repsWithData = [
  row('2027-01-05', { author_id: 'm1', sales: 1, field_hours: 6, contacts: 30, closes: 2, location: 'A_중구' }),
  row('2027-01-05', { author_id: 'm2', sales: 1, field_hours: 2, contacts: 10, closes: 1, location: 'A_중구' }),
];
const withData = T.calculateFieldTitles(members[0], [], repsWithData, members, [], repsWithData, [], new Date('2027-02-01T03:00:00Z'), '2027-01', null);
assert.equal(withData.find(t => t.id === 'field_king').unlocked, true, '보고가 있는 달엔 필드시간 상위 2위까지 field_king 해금 (v52: 마감된 달)');
const second = T.calculateFieldTitles(members[1], [], repsWithData, members, [], repsWithData, [], new Date('2027-02-01T03:00:00Z'), '2027-01', null);
assert.equal(second.find(t => t.id === 'field_king').unlocked, true, '2위도 해금');
// v52: 진행 중인 달 + 지점 보고일 10일 미만이면 순위형 월간 칭호(ace·field_king)는 '집계 중'으로 미해금
const openMonth = T.calculateFieldTitles(members[0], [], repsWithData, members, [], repsWithData, [], now, '2027-01', null);
assert.equal(openMonth.find(t => t.id === 'field_king').unlocked, false, 'v52: 진행 중인 달 1일치 보고 → field_king 집계 중');
assert.match(openMonth.find(t => t.id === 'field_king').hint, /집계 중 · 지점 보고일 1\/10일/, 'v52: 집계 중 안내');

console.log('✓ v41 security/auto-KR/outlier regression tests passed');
