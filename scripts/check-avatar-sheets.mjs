#!/usr/bin/env node
/**
 * #68 캐릭터 스프라이트·파생 이미지 규격 자동 검증 (외부 의존성 0 — Node 내장 모듈만 사용).
 *
 * - public/avatars/<id>/sheet_cut.webp : 2880×3416 (6열×4행 = 24프레임, 셀 480×854, 알파 포함)
 * - public/avatars/<id>/front_cut.webp : 720×1280 (알파 포함)
 * - public/avatars/<id>/head.webp      : 256×256
 * - src/lib/avatars.ts AVATARS 목록의 10종 id 와 디렉터리 1:1 일치
 *
 * WebP 컨테이너(RIFF/WEBP)의 VP8X·VP8L·VP8 헤더를 직접 파싱한다.
 * 사용: node scripts/check-avatar-sheets.mjs   (npm test 에 연결, GitHub Actions 에서도 실행)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AVATAR_DIR = path.join(ROOT, 'public', 'avatars');
const AVATARS_TS = path.join(ROOT, 'src', 'lib', 'avatars.ts');

export const SPEC = {
  sheet_cut: { width: 2880, height: 3416, alpha: true },
  front_cut: { width: 720, height: 1280, alpha: true },
  head: { width: 256, height: 256, alpha: false },
  grid: { cols: 6, rows: 4, cellW: 480, cellH: 854 },
};

/** WebP(RIFF) 헤더에서 width/height/포맷/알파 유무를 파싱한다. */
export function parseWebp(buf) {
  if (buf.length < 20 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('RIFF/WEBP 시그니처가 아닙니다.');
  }
  let off = 12;
  let dims = null;
  let alphaChunk = false;
  let vp8xAlpha = false;
  while (off + 8 <= buf.length) {
    const fourcc = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    const data = off + 8;
    if (data + size > buf.length) break;
    if (fourcc === 'VP8X') {
      vp8xAlpha = (buf[data] & 0x10) !== 0;
      const w = 1 + buf.readUIntLE(data + 4, 3);
      const h = 1 + buf.readUIntLE(data + 7, 3);
      dims = { width: w, height: h, format: 'VP8X' };
    } else if (fourcc === 'VP8L') {
      if (buf[data] !== 0x2f) throw new Error('VP8L 시그니처 오류');
      const bits = buf.readUInt32LE(data + 1);
      dims = {
        width: 1 + (bits & 0x3fff),
        height: 1 + ((bits >>> 14) & 0x3fff),
        format: 'VP8L',
        alpha: ((bits >>> 28) & 1) === 1,
      };
    } else if (fourcc === 'VP8 ') {
      if (buf.toString('hex', data + 3, data + 6) !== '9d012a') throw new Error('VP8 시작 코드 오류');
      const w = buf.readUInt16LE(data + 6) & 0x3fff;
      const h = buf.readUInt16LE(data + 8) & 0x3fff;
      dims = { width: w, height: h, format: 'VP8' };
    } else if (fourcc === 'ALPH') {
      alphaChunk = true;
    }
    off = data + size + (size & 1);
  }
  if (!dims) throw new Error('VP8X/VP8L/VP8 청크를 찾지 못했습니다.');
  dims.hasAlpha = Boolean(dims.alpha || vp8xAlpha || alphaChunk);
  return dims;
}

function avatarIdsFromTs() {
  const src = fs.readFileSync(AVATARS_TS, 'utf8');
  const start = src.indexOf('export const AVATARS');
  const end = src.indexOf('];', start);
  const block = src.slice(start, end);
  return [...block.matchAll(/id:\s*'([a-z0-9_]+)'/g)].map((m) => m[1]);
}

export function runChecks({ dir = AVATAR_DIR, tsIds = null } = {}) {
  const errors = [];
  const results = [];
  const dirs = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const ids = tsIds || avatarIdsFromTs();
  const missingDirs = ids.filter((id) => !dirs.includes(id));
  const extraDirs = dirs.filter((d) => !ids.includes(d));
  if (missingDirs.length) errors.push(`avatars.ts 에 있으나 폴더 없음: ${missingDirs.join(', ')}`);
  if (extraDirs.length) errors.push(`폴더는 있으나 avatars.ts 에 없음: ${extraDirs.join(', ')}`);

  const g = SPEC.grid;
  const cellW = SPEC.sheet_cut.width / g.cols;
  const cellH = SPEC.sheet_cut.height / g.rows;
  if (cellW !== g.cellW || cellH !== g.cellH) {
    errors.push(`셀 크기 불일치: ${cellW}×${cellH} != ${g.cellW}×${g.cellH}`);
  }

  for (const id of ids) {
    for (const [key, spec] of Object.entries({ sheet_cut: SPEC.sheet_cut, front_cut: SPEC.front_cut, head: SPEC.head })) {
      const file = path.join(dir, id, `${key}.webp`);
      if (!fs.existsSync(file)) {
        errors.push(`${id}/${key}.webp 없음`);
        results.push({ id, key, ok: false });
        continue;
      }
      let info;
      try {
        info = parseWebp(fs.readFileSync(file));
      } catch (e) {
        errors.push(`${id}/${key}.webp 파싱 실패: ${e.message}`);
        results.push({ id, key, ok: false });
        continue;
      }
      const ok = info.width === spec.width && info.height === spec.height && (!spec.alpha || info.hasAlpha);
      if (!ok) {
        errors.push(
          `${id}/${key}.webp 규격 오류: ${info.width}×${info.height}${info.hasAlpha ? ' (alpha)' : ''} ` +
          `!= ${spec.width}×${spec.height}${spec.alpha ? ' (alpha)' : ''}`
        );
      }
      results.push({ id, key, ok, width: info.width, height: info.height, format: info.format, hasAlpha: info.hasAlpha });
    }
    // 헤드·프론트 등 파생물이 시트와 같은 계열(정사각/비율)인지 추가 확인
    const head = results.find((r) => r.id === id && r.key === 'head');
    const front = results.find((r) => r.id === id && r.key === 'front_cut');
    if (head && front) {
      const ratio = front.width / front.height;
      const cellRatio = g.cellW / g.cellH;
      if (Math.abs(ratio - cellRatio) > 0.002) {
        errors.push(`${id}: front_cut 비율 ${ratio.toFixed(4)} 이 셀 비율 ${cellRatio.toFixed(4)} 과 다름`);
      }
    }
  }
  return { ids, dirs, results, errors, ok: errors.length === 0 };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { results, errors, ids, ok } = runChecks();
  console.log(`[check-avatar-sheets] ${ids.length}종 × (sheet_cut 2880×3416 · front_cut 720×1280 · head 256×256)`);
  for (const id of ids) {
    const rs = results.filter((r) => r.id === id);
    const line = rs.map((r) => `${r.key}:${r.ok ? 'OK' : 'FAIL'}${r.width ? `(${r.width}×${r.height}${r.hasAlpha ? ' α' : ''})` : ''}`).join('  ');
    console.log(`  ${id.padEnd(8)} ${line}`);
  }
  if (!ok) {
    console.error('\nFAIL:');
    for (const e of errors) console.error('  - ' + e);
    process.exit(1);
  }
  console.log('PASS: 캐릭터 시트·파생 이미지 규격 10종 모두 통과');
}
