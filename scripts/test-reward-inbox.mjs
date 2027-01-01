// Unit tests for src/lib/rewardInbox.ts (🎁 보상함 후보·집계·표시 규칙)
// Run: node scripts/test-reward-inbox.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const outDir = mkdtempSync(join(tmpdir(), 'okr-reward-inbox-test-'));
const outFile = join(outDir, 'rewardInbox.mjs');
await build({ entryPoints: ['src/lib/rewardInbox.ts'], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
const R = await import(pathToFileURL(outFile).href);
rmSync(outDir, { recursive: true, force: true });

// 1) 카테고리 4종 + 탭 5개(전체 포함)
assert.deepEqual(R.REWARD_CATEGORY_ORDER, ['title', 'kr', 'levelup', 'special']);
assert.deepEqual(R.REWARD_CATEGORY_TABS.map(t => t.key), ['all', 'title', 'kr', 'levelup', 'special']);
// v31: 카테고리 아이콘은 이모지가 아니라 커스텀 SVG 의미 키
assert.deepEqual(R.REWARD_CATEGORY_META.title.icon, 'trophy');
assert.deepEqual(R.REWARD_CATEGORY_META.kr.icon, 'target');
assert.deepEqual(R.REWARD_CATEGORY_META.levelup.icon, 'bolt');
assert.equal(R.REWARD_CATEGORY_META.special.icon, 'sparkle');
assert.equal(R.REWARD_CATEGORY_TABS[0].icon, 'gift');

// 2) 레벨업 마일스톤·캐릭터 해금 표 (SQL reward_inbox_sync 규칙과 일치)
assert.equal(R.LEVEL_MILESTONES.length, 13);
assert.deepEqual(R.LEVEL_MILESTONES.filter(m => m.itemId).map(m => [m.level, m.itemId]), [], 'v57: 프레임 삭제로 마일스톤 아이템 보상 0 (다이아만)');
assert.equal(R.LEVEL_MILESTONES.reduce((s, m) => s + m.diamonds, 0), 1700);
assert.deepEqual(R.CHARACTER_UNLOCKS.map(c => [c.id, c.level]), [['fox', 10], ['wolf', 20], ['bear', 30], ['cheetah', 45], ['owl', 60], ['eagle', 75], ['tiger', 88], ['lion', 100]]);
assert.deepEqual(R.CHARACTER_UNLOCKS.map(c => c.name), ['루비', '카이', '브루', '젯', '노아', '아크', '타이', '레오'], 'v29 공식 이름');

// 3) 후보 생성: 일일 업무일지(+100P)·미달성·미리보기 제외, 칭호/KR/과제만
const missions = [
  { key: 'daily:2027-01-02', kind: 'daily', eventKey: 'daily:2027-01-02', title: '업무일지 등록', condition: '일일', reward: 100, claimable: true, date: '2027-01-02' },
  { key: 'title:2027-01:ace', kind: 'title', eventKey: 'title:2027-01:ace', title: '🏆 이달의 에이스', condition: '2027-01 월간 칭호 해금', reward: 5000, claimable: true, titleId: 'ace', scope: 'monthly', month: '2027-01' },
  { key: 'title:life:first_step', kind: 'title', eventKey: 'title:life:first_step', title: '🌱 첫 발걸음', condition: '평생 칭호 신규 해금', reward: 1000, claimable: true, titleId: 'first_step', scope: 'lifetime', month: null },
  { key: 'title:2027-01:locked', kind: 'title', eventKey: 'title:2027-01:locked', title: '미달성', condition: '', reward: 500, claimable: false, titleId: 'sniper', scope: 'monthly', month: '2027-01' },
  { key: 'kr:2027-Q1:k1', kind: 'kr', eventKey: 'kr:2027-Q1:k1', title: 'KR 달성', condition: 'KR 100%', reward: 3000, claimable: true, krId: 'k1', period: '2027-Q1', krCurrent: 10 },
  { key: 'task:i1', kind: 'task', eventKey: 'task:i1', title: '실행 과제', condition: '완료', reward: 500, claimable: true, initiativeId: 'i1' },
  { key: 'title:preview', kind: 'title', eventKey: 'title:preview', title: '미리보기', condition: '', reward: 999, claimable: true, preview: true, titleId: 'ace', scope: 'monthly', month: '2027-01' },
];
const cands = R.buildRewardCandidates(missions);
assert.deepEqual(cands.map(c => c.event_key), ['title:2027-01:ace', 'title:life:first_step', 'kr:2027-Q1:k1', 'task:i1']);
assert.equal(cands.some(c => c.category === 'title' && c.points === 100 || c.event_key.startsWith('daily:')), false);
assert.deepEqual(cands[0].meta, { title_id: 'ace', scope: 'monthly', month: '2027-01' });
assert.deepEqual(cands[1].meta, { title_id: 'first_step', scope: 'lifetime', month: null });
assert.deepEqual(cands[2].meta, { source: 'kr', kr_id: 'k1', period: '2027-Q1', kr_current: 10 });
assert.deepEqual(cands[3].meta, { source: 'task', initiative_id: 'i1' });
assert.equal(cands[3].category, 'kr');

// 4) normalizeInboxRow — 안전 기본값
const norm = R.normalizeInboxRow({ id: 'r1', user_id: 'u1', category: 'weird', status: 'pending', points: '300', diamonds: null, meta: null });
assert.equal(norm.category, 'special');
assert.equal(norm.points, 300);
assert.equal(norm.diamonds, 0);
assert.deepEqual(norm.meta, {});
assert.equal(norm.icon, 'gift'); // v31: 기본 아이콘은 의미 키

// 5) 대기 정렬·합계·탭 필터
const rows = [
  R.normalizeInboxRow({ id: 'a', user_id: 'u1', category: 'special', status: 'pending', points: 1000, diamonds: 50, title: '특수', created_at: '2026-12-31T10:00:00Z' }),
  R.normalizeInboxRow({ id: 'b', user_id: 'u1', category: 'title', status: 'pending', points: 5000, diamonds: 0, title: '칭호', created_at: '2026-12-31T09:00:00Z' }),
  R.normalizeInboxRow({ id: 'c', user_id: 'u1', category: 'levelup', status: 'claimed', points: 0, diamonds: 100, item_id: 'aura_gold', title: 'Lv.50', claimed_at: '2026-12-31T11:00:00Z' }),
  R.normalizeInboxRow({ id: 'd', user_id: 'other', category: 'levelup', status: 'claimed', points: 0, diamonds: 500, title: '남의 것' }),
];
const pending = R.pendingRewardItems(rows);
assert.deepEqual(pending.map(r => r.id), ['b', 'a']);
assert.deepEqual(R.pendingRewardTotals(pending), { count: 2, points: 6000, diamonds: 50 });
assert.equal(R.filterInboxByTab(pending, 'all').length, 2);
assert.deepEqual(R.filterInboxByTab(pending, 'title').map(r => r.id), ['b']);
assert.equal(R.filterInboxByTab(pending, 'levelup').length, 0);

// 6) 수령 완료 다이아 합계(본인만) · 꾸미기 아이템 복원 목록(claimed만)
assert.equal(R.claimedInboxDiamonds(rows, 'u1'), 100);
assert.equal(R.claimedInboxDiamonds(rows, 'nobody'), 0);
assert.deepEqual(R.claimedInboxCosmeticIds(rows, 'u1'), ['aura_gold']);
assert.equal(R.claimedInboxCosmeticIds(rows, 'u1').includes('frame_neon'), false, 'v57: 삭제된 프레임은 소유 복원에서 제외');

// 7) 최근 수령 순서
assert.deepEqual(R.claimedRewardItems(rows, 5).map(r => r.id), ['c', 'd']);

// 8) 수령 요약 문구
assert.equal(R.claimSummaryText({ claimed: 2, points: 3000, diamonds: 100 }), '+3,000 P · +100 💎');
assert.equal(R.claimSummaryText({ claimed: 1, points: 500, diamonds: 0 }), '+500 P');
assert.equal(R.claimSummaryText({ claimed: 1, points: 0, diamonds: 250 }), '+250 💎');
assert.equal(R.claimSummaryText({ claimed: 1, points: 0, diamonds: 0 }), '1개 받았어요!');
assert.equal(R.claimSummaryText({ claimed: 0, points: 0, diamonds: 0 }), '받을 보상이 없어요');

// 9) 마이그레이션 전 안전 폴백 판별
assert.equal(R.isMissingRewardInboxError({ code: 'PGRST205' }), true);
assert.equal(R.isMissingRewardInboxError({ code: '42883', message: 'function reward_inbox_sync does not exist' }), true);
assert.equal(R.isMissingRewardInboxError({ code: '42501', message: 'permission denied' }), false);

// 10) 🦊 v27 캐릭터 해금 연출 — unlock 항목 추출 · 큐 순서 · 토스트 문구 (v29 공식 이름)
//     DB 행의 item_name·title 이 구 명칭이어도 normalizeInboxRow 가 공식 이름으로 바로잡는다.
const unlockFoxRaw = R.normalizeInboxRow({ id: 'u-fox', user_id: 'u1', category: 'levelup', reward_type: 'unlock', event_key: 'unlock:fox', title: '🔓 옛이름 캐릭터 해금!', icon: '🔓', points: 0, diamonds: 100, item_id: 'fox', item_name: '옛이름', meta: { avatar_id: 'fox', unlock_level: 10 }, status: 'pending', created_at: '2026-12-31T12:04:00Z' });
assert.equal(unlockFoxRaw.title, '루비 캐릭터를 얻었어요'); // v31: 화면 제목에 이모지 0
assert.equal(unlockFoxRaw.item_name, '루비');
const unlockFox = R.normalizeInboxRow({ id: 'u-fox', user_id: 'u1', category: 'levelup', reward_type: 'unlock', event_key: 'unlock:fox', title: '🔓 루비 캐릭터 해금!', icon: '🔓', points: 0, diamonds: 100, item_id: 'fox', item_name: '루비', meta: { avatar_id: 'fox', unlock_level: 10 }, status: 'pending', created_at: '2026-12-31T12:04:00Z' });
const unlockWolf = R.normalizeInboxRow({ id: 'u-wolf', user_id: 'u1', category: 'levelup', reward_type: 'unlock', event_key: 'unlock:wolf', title: '🔓 카이 캐릭터 해금!', icon: '🔓', points: 0, diamonds: 0, item_id: 'wolf', item_name: '카이', meta: { avatar_id: 'wolf', unlock_level: 20 }, status: 'pending', created_at: '2026-12-31T12:05:00Z' });
const fakeUnlock = R.normalizeInboxRow({ id: 'u-bad', user_id: 'u1', category: 'levelup', reward_type: 'unlock', event_key: 'unlock:zzz', title: '알 수 없는 해금', icon: '🔓', item_id: 'zzz', status: 'pending' });
const plainPts = R.normalizeInboxRow({ id: 'p1', user_id: 'u1', category: 'special', reward_type: 'points', event_key: 'special:x', title: '보상', points: 3000, status: 'pending' });
const before = [plainPts, unlockFox, unlockWolf, fakeUnlock];
// RPC 응답 items 에는 reward_type·meta 가 없다 — id 매칭 + 응답 순서 유지, 유효 avatarId 만
const uq = R.extractUnlockRewards(before, { ok: true, claimed: 4, points: 3000, diamonds: 100, items: [{ id: 'p1', points: 3000, diamonds: 0 }, { id: 'u-fox', points: 0, diamonds: 100 }, { id: 'u-bad' }, { id: 'u-wolf', points: 0, diamonds: 0 }] });
assert.deepEqual(uq.map(u => [u.avatarId, u.name, u.level, u.diamonds, u.emoji]), [['fox', '루비', 10, 100, '🦊'], ['wolf', '카이', 20, 0, '🐺']]);
assert.deepEqual(uq.map(u => u.title), ['루비 캐릭터를 얻었어요', '카이 캐릭터를 얻었어요']);
assert.equal(R.extractUnlockRewards(before, { claimed: 1, items: [{ id: 'p1' }] }).length, 0);
assert.equal(R.extractUnlockRewards(before, { claimed: 0, items: [] }).length, 0);
assert.equal(R.unlockAvatarIdOf(unlockFox), 'fox');
assert.equal(R.unlockAvatarIdOf(fakeUnlock), null);
assert.equal(R.unlockAvatarIdOf(plainPts), null);
// 해금 단독 수령 토스트: 다이아는 '보너스'로 분리
assert.equal(R.claimBurstText({ claimed: 1, points: 0, diamonds: 100, items: [{ id: 'u-fox' }] }, [uq[0]]), '🦊 루비 해금! (보너스 +100💎)');
assert.equal(R.claimBurstText({ claimed: 1, points: 0, diamonds: 0, items: [{ id: 'u-wolf' }] }, [uq[1]]), '🐺 카이 해금!');
// 해금 + 다른 보상 혼합(모두 받기) → 기존 요약 문구 그대로 (해금 연출 모달이 따로 뜬다)
assert.equal(R.claimBurstText({ claimed: 3, points: 3000, diamonds: 100, items: [{ id: 'p1' }, { id: 'u-fox' }] }, [uq[0]]), '+3,000 P · +100 💎');
// 해금 없음 → 기존 요약 문구
assert.equal(R.claimBurstText({ claimed: 1, points: 500, diamonds: 0 }, []), '+500 P');

console.log('reward inbox tests passed ✓');

// 11) ✨ v30 전 보상 수령 풀스크린 연출 큐 — 모든 보상 유형
const itemFrame = R.normalizeInboxRow({ id: 'f1', user_id: 'u1', category: 'levelup', reward_type: 'frame', event_key: 'level:50', title: 'Lv.50 달성 보상', icon: '🖼', points: 0, diamonds: 100, item_id: 'frame_neon', item_name: '네온 시안 프레임', status: 'pending', created_at: '2026-12-31T12:06:00Z' });
const itemDia = R.normalizeInboxRow({ id: 'd1', user_id: 'u1', category: 'levelup', reward_type: 'diamonds', event_key: 'level:10', title: 'Lv.10 달성 보상', icon: '💎', points: 0, diamonds: 100, status: 'pending', created_at: '2026-12-31T12:07:00Z' });
// 단독 포인트(P) 수령 → points
const rPtsSingle = R.buildClaimRevealEntries([plainPts, unlockFox], { claimed: 1, points: 3000, diamonds: 0, items: [{ id: 'p1', points: 3000, diamonds: 0 }] });
assert.equal(rPtsSingle.length, 1);
assert.equal(rPtsSingle[0].kind, 'points');
assert.equal(rPtsSingle[0].points, 3000);
// 단독 다이아 수령 → diamonds
const rDiaSingle = R.buildClaimRevealEntries([itemDia], { claimed: 1, points: 0, diamonds: 100, items: [{ id: 'd1', diamonds: 100 }] });
assert.deepEqual([rDiaSingle.length, rDiaSingle[0].kind, rDiaSingle[0].diamonds], [1, 'diamonds', 100]);
// 단독 프레임/아이템 수령 → frame (보너스 다이아 함께)
const rFrameSingle = R.buildClaimRevealEntries([itemFrame], { claimed: 1, points: 0, diamonds: 100, items: [{ id: 'f1', diamonds: 100 }] });
assert.deepEqual([rFrameSingle[0].kind, rFrameSingle[0].itemName, rFrameSingle[0].diamonds], ['frame', '네온 시안 프레임', 100]);
// 단독 캐릭터 해금 → unlock 그대로 (총합 카드 없음)
const rUnlockSingle = R.buildClaimRevealEntries([plainPts, unlockFox], { claimed: 1, points: 0, diamonds: 100, items: [{ id: 'u-fox', diamonds: 100 }] });
assert.deepEqual(rUnlockSingle.map(e => e.kind), ['unlock']);
assert.equal(rUnlockSingle[0].avatarId, 'fox');
// 모두 받기(해금 + 포인트 + 다이아/프레임 3건) → [unlock..., bundle 총합] — 마지막에 총합 카드
const rAll = R.buildClaimRevealEntries([plainPts, unlockFox, unlockWolf, itemFrame], { claimed: 4, points: 3000, diamonds: 200, items: [{ id: 'p1', points: 3000 }, { id: 'u-fox', diamonds: 100 }, { id: 'u-wolf' }, { id: 'f1', diamonds: 100 }] });
assert.deepEqual(rAll.map(e => e.kind), ['unlock', 'unlock', 'bundle']);
assert.deepEqual([rAll[2].points, rAll[2].diamonds, rAll[2].count], [3000, 200, 4]);
// 모두 받기(해금 없음, 포인트 2건) → 총합 bundle 한 장
const rAll2 = R.buildClaimRevealEntries([plainPts, itemDia], { claimed: 2, points: 3000, diamonds: 100, items: [{ id: 'p1', points: 3000 }, { id: 'd1', diamonds: 100 }] });
assert.deepEqual([rAll2.length, rAll2[0].kind, rAll2[0].count, rAll2[0].points, rAll2[0].diamonds], [1, 'bundle', 2, 3000, 100]);
// 단독 포인트+다이아 혼합 → bundle(count 1)
const mixed = R.normalizeInboxRow({ id: 'm1', user_id: 'u1', category: 'special', reward_type: 'bundle', event_key: 'special:mix', title: '혼합 보상', icon: '🎉', points: 500, diamonds: 50, status: 'pending' });
// v31: DB 기존 행의 폭죽 이모지 icon 도 화면 렌더용 의미 키(sparkle)로 치환된다
assert.equal(mixed.icon, 'sparkle');
assert.equal(itemFrame.icon, 'frame');
assert.equal(itemDia.icon, 'diamond');
const rMix = R.buildClaimRevealEntries([mixed], { claimed: 1, points: 500, diamonds: 50, items: [{ id: 'm1', points: 500, diamonds: 50 }] });
assert.deepEqual([rMix[0].kind, rMix[0].points, rMix[0].diamonds, rMix[0].count], ['bundle', 500, 50, 1]);
// 수령 0건 → 빈 큐
assert.deepEqual(R.buildClaimRevealEntries([plainPts], { claimed: 0, points: 0, diamonds: 0, items: [] }), []);
// 12) v31: 보상 3개 컴포넌트에 유니코드 이모지 0건 · src 전체에 폭죽 이모지 0건
import { readFileSync as readText, readdirSync as listDir, statSync as statOf } from 'node:fs';
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/u;
for (const f of ['src/components/RewardInboxSheet.jsx', 'src/components/RewardRevealModal.jsx', 'src/components/DailyRewardModal.jsx', 'src/components/RewardIcon.jsx']) {
  const txt = readText(f, 'utf8');
  assert.equal(EMOJI_RE.test(txt), false, 'v31: 이모지 0건 — ' + f);
}
function walkSrc(dir, acc = []) {
  for (const name of listDir(dir)) {
    const p = join(dir, name);
    if (statOf(p).isDirectory()) walkSrc(p, acc); else acc.push(p);
  }
  return acc;
}
const partyEmoji = String.fromCodePoint(0x1F389);
for (const f of walkSrc('src')) {
  if (!/\.(jsx?|tsx?|css|html)$/.test(f)) continue;
  assert.equal(readText(f, 'utf8').includes(partyEmoji), false, 'v31: 폭죽 이모지 0건 — ' + f);
}
console.log('v31 reveal queue + custom SVG icon tests passed');

// 8) v42 #1: 보상함 sync 직렬 실행기 — busy 중 들어온 최신 key 를 pending 으로 기억해 직전 sync 종료 즉시 재실행
{
  let key = 'none';
  const calls = [];
  let releaseFirst;
  const runner = R.createRewardSyncRunner((k, force) => {
    calls.push(k + (force ? '!' : ''));
    if (calls.length === 1) return new Promise(res => { releaseFirst = () => res(true); });
    return true;
  });
  const first = runner.request(() => key, false);       // 콜드 로드: 빈 후보(key=none) sync 시작
  await Promise.resolve();
  key = 'title:life:veteran:4000|title:life:nomad:4000'; // load() 완료로 실제 후보 도착
  await runner.request(() => key, false);                // busy 중 요청 → 버리지 않고 pending 예약
  assert.deepEqual(calls, ['none'], '아직 첫 sync 가 진행 중이면 즉시 호출하지 않는다');
  releaseFirst();
  await first;
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(calls, ['none', 'title:life:veteran:4000|title:life:nomad:4000'], '첫 sync 종료 즉시 최신 후보로 1회 재실행');
  assert.equal(runner.state.lastKey, key);
  // 같은 key 를 다시 요청해도 중복 호출 없음
  await runner.request(() => key, false);
  assert.equal(calls.length, 2, '같은 후보 key 재요청은 중복 sync 안 함');
  // force=true 는 같은 key 라도 재실행
  await runner.request(() => key, true);
  assert.deepEqual(calls, ['none', 'title:life:veteran:4000|title:life:nomad:4000', 'title:life:veteran:4000|title:life:nomad:4000!'], 'force 재실행');
}
// 8-b) busy 중 같은 key 요청은 중복 재실행하지 않는다 + 실패(false)는 성공으로 기록하지 않는다
{
  let key = 'K1';
  const calls = [];
  let release;
  const runner = R.createRewardSyncRunner((k) => {
    calls.push(k);
    if (calls.length === 1) return new Promise(res => { release = () => res(true); });
    return true;
  });
  const p = runner.request(() => key, false);
  await Promise.resolve();
  await runner.request(() => key, false); // 실행 중 같은 key
  release();
  await p;
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(calls, ['K1'], '실행 중 같은 key 는 재실행하지 않는다');

  let failOnce = true;
  const calls2 = [];
  const r2 = R.createRewardSyncRunner(() => { calls2.push(1); if (failOnce) { failOnce = false; return false; } return true; });
  await r2.request(() => 'K2', false);
  assert.equal(r2.state.lastKey, '', '실패한 key 는 성공 key 로 기록하지 않는다');
  await r2.request(() => 'K2', false);
  assert.equal(calls2.length, 2, '실패 후 같은 key 재요청은 다시 시도한다');
  assert.equal(r2.state.lastKey, 'K2');
  r2.reset();
  assert.equal(r2.state.lastKey, '', 'reset 은 uid 전환 시 이전 key 기억을 지운다');
}
console.log('v42 reward sync runner tests passed');
