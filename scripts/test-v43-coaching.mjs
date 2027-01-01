// v43 BM academy #Sales skills — 앱 내 코칭·피드백·가이드 전면 개편 회귀 테스트
// Run: node scripts/test-v43-coaching.mjs
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const read = (p) => readFileSync(p, 'utf8');
const outDir = mkdtempSync(join(tmpdir(), 'okr-v43-coaching-'));
async function bundle(name, entry) {
  const outFile = join(outDir, name + '.mjs');
  await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: outFile });
  return pathToFileURL(outFile).href;
}
const Q = await import(await bundle('characterQuotes', 'src/lib/characterQuotes.ts'));
const T = await import(await bundle('titles', 'src/lib/titles.ts'));
const A = await import(await bundle('avatars', 'src/lib/avatars.ts'));
rmSync(outDir, { recursive: true, force: true });

const IDS = ['shiba', 'lion', 'panda', 'fox', 'wolf', 'bear', 'owl', 'eagle', 'tiger', 'cheetah'];
const FORBIDDEN = ['대구', '지사', '배율', '가중', '인게임', '회사 비용', '원가'];
const OLD_TONE = ['무조건 Yes', '9번의 Yes', '가정하기', '26세 이상', '욕심', 'Greed', 'NGO 직속'];

// 0) 불변 조건: 점검 모드 ON 유지 · sw v43
const main = read('src/main.jsx');
assert.ok(main.includes('const MAINTENANCE_LOCK_NON_ADMIN=true;'), '점검 모드 ON 유지');
assert.equal(read('public/sw.js').includes("CACHE_NAME = 'team-okr-v43'"), true, 'sw.js team-okr-v43');

// 1) 로비 말풍선 — BM academy 핵심 포인트를 성격별 1줄에 녹이고, 타인 화면 안전 규칙 유지
{
  const allBase = [];
  for (const id of IDS) {
    const list = Q.CHARACTER_DEFAULT_QUOTES[id];
    assert.ok(Array.isArray(list) && list.length === 5, id + ' 기본 대사 5개');
    for (const line of list) {
      assert.ok(line.trim().length >= 4 && !line.includes('\n'), id + ' 1줄 대사: ' + line);
      assert.ok(line.length <= 23, id + ' 말풍선 23자 이하(넘침 0): ' + line.length + ' ' + line);
      assert.ok(!/\d/.test(line) && !/%/.test(line), id + ' 타인 공개 기본 대사에 숫자·% 금지: ' + line);
      for (const re of [/보상/, /일지/, /XP/, /월간 목표/, /쌓였/, /받아요/]) assert.ok(!re.test(line), id + ' 타인 금지 표현 ' + re + ': ' + line);
      for (const w of [...FORBIDDEN, ...OLD_TONE]) assert.ok(!line.includes(w), id + ' 금지·구식 표현 "' + w + '": ' + line);
      allBase.push(line);
    }
  }
  const joined = allBase.join('\n');
  for (const kw of ['웃음', '눈맞춤', '열정', '칭찬', '거절', '평균의 법칙', '데드타임', '준비', '마지막 인사', '선택']) {
    assert.ok(joined.includes(kw), '기본 말풍선에 BM academy 포인트 필요: ' + kw);
  }
  // 공식 캐릭터 이름 유지 (동물명 단독 금지)
  assert.ok(Q.CHARACTER_DEFAULT_QUOTES.shiba.some((l) => l.includes('마루가 먼저 뛰어갈게요')), '마루 공식 이름 유지');
  assert.ok(Q.CHARACTER_DEFAULT_QUOTES.tiger.some((l) => l.includes('타이 기운')), '타이 공식 이름 유지');
  for (const id of IDS) {
    for (const line of Q.CHARACTER_DEFAULT_QUOTES[id]) {
      for (const bad of ['시바견', '판다', '여우', '늑대', '곰 ', '치타', '부엉이', '독수리', '호랑이', '사자']) {
        assert.ok(!line.includes(bad), id + ' 동물명 단독 금지 ' + bad + ': ' + line);
      }
    }
  }
  // 시간대 인사에도 현장 코칭 한 줄 + 23자 이하
  for (const b of Object.keys(Q.TIME_GREETINGS)) for (const l of Q.TIME_GREETINGS[b]) assert.ok(l.length <= 23, '시간대 인사 23자 이하: ' + l);
  assert.ok(Q.TIME_GREETINGS.morning.some((l) => l.includes('웃음') && l.includes('눈맞춤')), '아침 SEE 인사');
  assert.ok(Q.TIME_GREETINGS.afternoon.some((l) => l.includes('톤') && l.includes('속도')), '오후 보이스 미러링 인사');
  assert.ok(Q.TIME_GREETINGS.evening.some((l) => l.includes('좋은 인상')), '저녁 마지막 인상 인사');
  // 실데이터 대사도 새 톤
  const c = Q.buildQuoteCandidates({ avatarId: 'lion', isSelf: true, now: new Date('2026-12-31T19:30:00+09:00'), missionBadge: 3, hasTodayReport: false, yesterdaySales: 4, monthlyRatePercent: 85 });
  const byId = Object.fromEntries(c.map((x) => [x.id, x.text]));
  assert.ok(byId['data-mission'].includes('눌러서 챙겨요'), '미션 대사 새 톤');
  assert.ok(byId['data-journal'].includes('내일의 나를 준비해요'), '저녁 일지 대사 새 톤');
  assert.ok(byId['data-sales'].includes('꾸준함이 평균을 이겨요'), '세일즈 대사 L.O.A 톤');
  assert.ok(byId['data-monthly'].includes('한 끗 남았어요'), '월간 목표 대사 톤');
  for (const w of [...FORBIDDEN, ...OLD_TONE]) {
    for (const item of c) assert.ok(!item.text.includes(w), '데이터 대사 금지·구식 표현 "' + w + '": ' + item.text);
  }
}

// 2) 캐릭터 스탯 시트 코칭 팁 — 6축 모두 BM academy 현장 행동으로 교체
{
  const charTab = read('src/components/CharacterTab.jsx');
  for (const kw of ['첫눈이 마주치면 웃음·눈맞춤·열정(SEE)', '저도 그랬어요 → 다들 그랬어요 → 이렇게 하신 분도 있어요', '첫 출금·재출금·정기 후원·소식지·참여 계기', '99℃ 물은 끓지 않으니', '평균의 법칙', 'B2B·행사·스트리트', '데드존·데드타임', '상대 톤·속도·볼륨'] ) {
    assert.ok(charTab.includes(kw), 'CharacterTab 코칭 팁 BM academy 반영: ' + kw);
  }
  for (const old of ['고단가 사업·기관', '주 5일 리듬을 지켜보세요', '세일즈가 없던 날 다음 날 1건을 꼭 만들어 보세요']) {
    assert.equal(charTab.includes(old), false, '구 코칭 문구 제거: ' + old);
  }
  assert.ok(main.includes('구역 유형에 맞춰 동선을 짜고 데드존·데드타임을 줄이며'), 'PlayerCard 통계 코칭 새 톤');
  assert.ok(main.includes('망설임엔 공감 먼저'), 'PlayerCard 마무리 코칭 3F');
}

// 3) 칭호 설명문 73종 — 새 톤 + BM academy 요소, 구식·금지 표현 0
{
  assert.equal(T.TITLE_DEFS.length, 73, '칭호 73종 유지');
  const flavors = T.TITLE_DEFS.map((t) => t.flavor);
  for (const t of T.TITLE_DEFS) {
    assert.ok(String(t.flavor || '').trim().length >= 8, t.id + ' 설명문 비어 있지 않음');
    assert.ok(String(t.flavor).length <= 100, t.id + ' 설명문 100자 이하');
    for (const w of [...FORBIDDEN, ...OLD_TONE, '고단가']) assert.ok(!t.flavor.includes(w), t.id + ' 금지·구식 표현 "' + w + '"');
  }
  const joined = flavors.join('\n');
  for (const kw of ['첫 3초 웃음·눈맞춤·열정(SEE)', '선택권 존중', '첫 출금', '데드타임', '평균의 법칙', '꾸준', '어제의 나', '공감']) {
    assert.ok(joined.includes(kw), '칭호 설명문에 BM academy 포인트: ' + kw);
  }
}

// 4) 캐릭터 설명문 10종 — 새 톤 반영 · 금지·구식 표현 0
{
  assert.equal(A.AVATARS.length, 10, '캐릭터 10종');
  for (const a of A.AVATARS) {
    assert.ok(String(a.desc || '').trim().length >= 8, a.id + ' 설명문');
    for (const w of [...FORBIDDEN, ...OLD_TONE]) assert.ok(!a.desc.includes(w), a.id + ' 설명문 금지·구식 표현 "' + w + '"');
  }
  const joined = A.AVATARS.map((a) => a.desc).join('\n');
  for (const kw of ['기회의 신호', '마무리', '후속 안내', '꾸준히 페이스', '어제의 나', '구역 유형', '평균의 법칙', '첫눈 웃음']) {
    assert.ok(joined.includes(kw), '캐릭터 설명문 BM academy 요소: ' + kw);
  }
}

// 5) Edge Function AI 프롬프트 — 스키마 100% 호환 + BM academy 코칭 관점
{
  const edge = read('supabase/functions/analyze-daily-report/index.ts');
  for (const kw of ['BM academy #Sales skills', '첫 3초 SEE', '5 STEPS', 'KISS', 'TAAIS', 'Rehash', 'Sales 3요소', '8 STEPS', 'Quality Sales', 'L.O.A', 'Body language', 'Impulse factor', 'Buying sign', 'Objection handling', '3F', 'Customer/Territory', '에이전시 소속 캠페이너', '선택권 존중', '정확한 첫 출금/개인정보/세액공제 고지']) {
    assert.ok(edge.includes(kw), 'Edge Function BM academy 프롬프트: ' + kw);
  }
  for (const schemaKey of ['monthly', 'change_analysis', 'headline', 'change_one', 'target_progress', 'daily_rise_analysis', 'daily_drop_analysis', 'evidence_quote', 'achievement_rate']) {
    assert.ok(edge.includes(schemaKey), '응답 JSON 스키마 호환 유지: ' + schemaKey);
  }
  for (const w of [...FORBIDDEN, ...OLD_TONE]) assert.ok(!edge.includes(w), 'Edge Function 금지·구식 표현 "' + w + '"');
  // v23 정규식 수정분 보존
  assert.ok(edge.includes('/^\\d{4}-\\d{2}-\\d{2}$/'), '날짜 정규식 유지');
  assert.ok(edge.includes('/[\\s\\p{P}]/gu'), '중복 제거 정규식 유지');
}

// 6) 전 소스 금지·구식 표현 0 (characterQuotes.ts 는 금지어 목록 상수 예외)
{
  const walk = (dir, acc = []) => {
    for (const e of readdirSync(dir)) {
      const p = join(dir, e);
      if (statSync(p).isDirectory()) walk(p, acc);
      else if (['.ts', '.tsx', '.jsx', '.js', '.css', '.html'].includes(extname(p))) acc.push(p);
    }
    return acc;
  };
  const files = [...walk('src'), 'index.html', 'public/sw.js', 'supabase/functions/analyze-daily-report/index.ts'];
  for (const f of files) {
    const txt = read(f);
    if (!f.endsWith('characterQuotes.ts')) {
      for (const w of FORBIDDEN) assert.equal(txt.includes(w), false, '금지어 ' + w + ' in ' + f);
    }
    for (const w of OLD_TONE) assert.equal(txt.includes(w), false, '구식 표현 ' + w + ' in ' + f);
  }
}

console.log('✓ v43 coaching tests: BM academy 로비 말풍선 · 6축 스탯 팁 · 73 칭호 설명문 · 10 캐릭터 · AI 프롬프트 · 금지/구식 표현 0');
