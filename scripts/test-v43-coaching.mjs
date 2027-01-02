// v43 BM academy #Sales skills + v44 자연스러운 현장 한국어 다듬기 · 말풍선 상시 표시/자동 순환 회귀 테스트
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
assert.equal(read('public/sw.js').includes("CACHE_NAME = 'team-okr-v72'"), true, 'sw.js team-okr-v72');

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
  // v44: 교과서 나열(웃음·눈맞춤·열정) 없이도 현장 코칭 포인트가 자연스러운 말로 남아 있어야 한다
  for (const kw of ['웃', '눈', '칭찬', '거절', '준비', '마지막 인사', '선택', '확률', '데드타임', '타이밍']) {
    assert.ok(joined.includes(kw), '기본 말풍선에 현장 코칭 포인트 필요: ' + kw);
  }
  assert.ok(!joined.includes('평균을 이기'), 'v44: 어색한 "평균을 이기" 표현 0건');
  assert.ok(!joined.includes('웃음·눈맞춤·열정'), 'v44: 교과서 나열 표현 0건');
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
  // v49 시간대(6구간) 인사 — 2줄 말풍선 기준 28자 안팎 유지, 오글·과장 표현 금지
  for (const b of Object.keys(Q.TIME_GREETINGS)) for (const l of Q.TIME_GREETINGS[b]) assert.ok(l.replace('{name}', '박동혁').length <= 30, '시간대 인사 30자 이하: ' + l);
  assert.ok(Q.TIME_GREETINGS.early[0].includes('이른 아침이에요'), '이른 아침 인사');
  assert.ok(Q.TIME_GREETINGS.morning[0].includes('좋은 아침이에요') && Q.TIME_GREETINGS.morning[0].includes('{name}'), '아침 인사(이름 포함)');
  assert.ok(Q.TIME_GREETINGS.lunch[0].includes('점심때예요'), '점심 인사');
  assert.ok(Q.TIME_GREETINGS.afternoon[0].includes('오후예요'), '오후 인사');
  assert.ok(Q.TIME_GREETINGS.evening[0].includes('오늘 하루도 수고 많았어요'), '저녁 인사');
  assert.ok(Q.TIME_GREETINGS.night[0].includes('늦은 시간이에요'), '늦은 밤 인사');
  assert.ok(Q.WEEKDAY_GREETINGS.monday.includes('월요일이에요') && Q.WEEKDAY_GREETINGS.friday.includes('금요일이에요') && Q.WEEKDAY_GREETINGS.weekend.includes('주말이에요'), '요일 인사(월/금/주말)');
  assert.ok(Q.RETURNING_GREETING.includes('오랜만이에요'), '재방문 인사');
  // 실데이터 대사도 v49 담백한 톤
  const c = Q.buildQuoteCandidates({ avatarId: 'lion', isSelf: true, now: new Date('2026-12-31T19:30:00+09:00'), missionBadge: 3, hasTodayReport: false, yesterdaySales: 4, monthlyRatePercent: 85 });
  const byId = Object.fromEntries(c.map((x) => [x.id, x.text]));
  assert.ok(byId['data-mission'].includes('확인할 미션이 3개 있어요.'), '미션 대사 톤(v50: 미션은 확인할 미션으로 안내)');
  assert.ok(byId['data-journal'].includes('오늘 일지 남기고 하루 마무리해요.'), '저녁 일지 대사 자연스러운 톤');
  assert.ok(byId['data-sales'].includes('어제 4건 세일즈 — 4공. 오늘도 이 페이스로 가요.'), '어제 세일즈 대사 자연스러운 톤');
  assert.ok(!byId['data-sales'].includes('평균을 이기'), '어제 세일즈 대사에 "평균을 이기" 0건');
  assert.ok(byId['data-monthly'].includes('월간 목표 85%예요. 남은 기간 동안 조금씩 채워요.'), '월간 목표 대사 톤');
  for (const item of c) assert.ok(item.text.length <= 40, '데이터 대사 과도하게 길지 않음: ' + item.text);
  for (const w of [...FORBIDDEN, ...OLD_TONE]) {
    for (const item of c) assert.ok(!item.text.includes(w), '데이터 대사 금지·구식 표현 "' + w + '": ' + item.text);
  }
}

// 2) 캐릭터 스탯 시트 코칭 팁 — 6축 모두 BM academy 현장 행동으로 교체
{
  const charTab = read('src/components/CharacterTab.jsx');
  for (const kw of ['먼저 활짝 웃고 눈을 맞추며 인사해요', '저도 그랬어요, 다들 그랬어요, 이렇게 하신 분도 있어요', '첫 출금 안내', '99℃ 물은 끓지 않아요', '평균의 법칙', '상권·행사장·거리', '사람 없는 길과 쉬는 시간', '상대 말투와 속도'] ) {
    assert.ok(charTab.includes(kw), 'CharacterTab 코칭 팁 자연스러운 현장 한국어 반영: ' + kw);
  }
  for (const old of ['고단가 사업·기관', '주 5일 리듬을 지켜보세요', '세일즈가 없던 날 다음 날 1건을 꼭 만들어 보세요', '웃음·눈맞춤·열정', '데드존·데드타임', '선택권을 존중해', 'YES에', 'Yes에']) {
    assert.equal(charTab.includes(old), false, '구·어색한 코칭 문구 제거: ' + old);
  }
  // v44: 말풍선 상시 표시 + 7.5초 자동 순환 · 탭 즉시 다음 · 드래그/시트/숨김 탭 일시정지 · reduced-motion 존중
  for (const kw of ['QUOTE_ROTATE_MS = 7500', 'visibilitychange', 'prefers-reduced-motion', '[role="dialog"][aria-modal="true"]', 'lobbyDragging', 'onLostPointerCapture', 'advanceQuoteRef.current(true)', 'is-next', 'quoteLeaving']) {
    assert.ok(charTab.includes(kw), 'v44 말풍선 상시·자동 순환 구현: ' + kw);
  }
  assert.equal(charTab.includes('champions-quote-seen-'), false, 'v44: 하루 1회 제한 제거');
  assert.equal(charTab.includes('setQuote(null)'), false, 'v44: 자동 숨김 제거');
  const cssV3 = read('src/style-v3.css');
  assert.ok(cssV3.includes('button.lobby-quote.is-next'), 'v44: 말풍선 탭 버튼 CSS');
  assert.ok(cssV3.includes('@media(prefers-reduced-motion:reduce){.lobby-quote,.lobby-quote.is-leaving{animation:none!important;transition:none!important}}'), 'v44: reduced-motion 존중 CSS');
  assert.ok(main.includes('먼저 활짝 웃고 눈을 맞추며 인사해요'), 'PlayerCard 돌파력 코칭 자연스러운 톤');
  assert.ok(main.includes('망설이면 “저도 그랬어요, 다들 그랬어요, 이렇게 하신 분도 있어요”'), 'PlayerCard 마무리 코칭 3F');
  assert.ok(main.includes('상권·행사장·거리마다 동선을 다르게 짜고'), 'PlayerCard 효율성 코칭 자연스러운 톤');
  assert.ok(main.includes('목표 데이터가 아직 충분하지 않아요.'), 'goalInsight 해요체 통일');
  assert.equal(main.includes('평균을 이기'), false, 'v44: main.jsx "평균을 이기" 0건');
}

// 3) 칭호 설명문 73종 — 새 톤 + BM academy 요소, 구식·금지 표현 0
{
  assert.equal(T.TITLE_DEFS.length, 75, '칭호 75종 유지 (v57 주말 스페셜 2종 추가)');
  const flavors = T.TITLE_DEFS.map((t) => t.flavor);
  for (const t of T.TITLE_DEFS) {
    assert.ok(String(t.flavor || '').trim().length >= 8, t.id + ' 설명문 비어 있지 않음');
    assert.ok(String(t.flavor).length <= 100, t.id + ' 설명문 100자 이하');
    for (const w of [...FORBIDDEN, ...OLD_TONE, '고단가']) assert.ok(!t.flavor.includes(w), t.id + ' 금지·구식 표현 "' + w + '"');
  }
  const joined = flavors.join('\n');
  for (const kw of ['첫 출금', '데드타임', '평균의 법칙', '꾸준', '공감', '선택', '웃']) {
    assert.ok(joined.includes(kw), '칭호 설명문에 현장 코칭 포인트(자연스러운 말): ' + kw);
  }
  for (const old of ['첫 3초 웃음·눈맞춤·열정', '선택권 존중', '평균을 이기', '끝판왕', '변명은 필요 없죠']) {
    assert.equal(joined.includes(old), false, 'v44: 어색한 칭호 설명문 제거: ' + old);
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
  for (const kw of ['눈빛', '마무리', '후속 연락', '꾸준히 페이스', '한 걸음씩', '구역 유형', '확률', '첫눈에 활짝 웃고']) {
    assert.ok(joined.includes(kw), '캐릭터 설명문 자연스러운 현장 요소: ' + kw);
  }
  for (const old of ['기회의 신호', '평균의 법칙으로 이기', '첫눈 웃음·눈맞춤·열정']) assert.equal(joined.includes(old), false, 'v44: 어색한 캐릭터 설명 제거: ' + old);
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
  assert.equal(edge.includes('평균을 이기'), false, 'Edge Function "평균을 이기" 0건 (v44: 프롬프트 수정·재배포 불필요 확인)');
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
    assert.equal(txt.includes('평균을 이기'), false, 'v44 어색한 표현 "평균을 이기" in ' + f);
    assert.equal(txt.includes('웃음·눈맞춤·열정'), false, 'v44 교과서 나열 "웃음·눈맞춤·열정" in ' + f);
  }
}

console.log('✓ v44 coaching tests: 자연스러운 현장 한국어 말풍선·6축 팁·73 칭호·10 캐릭터 · 말풍선 상시/7.5초 자동 순환 · 금지/구식/어색 표현 0');
