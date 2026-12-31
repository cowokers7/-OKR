# 3D 캐릭터 에셋 파이프라인 (신규 캐릭터 추가 체크리스트)

Champions OKR의 10종 3D 캐릭터(360° 턴어라운드 스프라이트 + 얼굴 아바타)를 만들고 교체하는 절차.
새 캐릭터를 추가하거나 HD 자산을 다시 컷아웃할 때 이 순서를 그대로 따른다.

## 1. 자산 규격 (절대 유지)

| 파일 | 규격 | 비고 |
| --- | --- | --- |
| `public/avatars/<id>/sheet_cut.webp` | **2880×3416**, RGBA(알파) | 6열×4행 = 24프레임, 셀 480×854 (HD 2×), WebP lossy q82~86 + lossless alpha |
| `public/avatars/<id>/front_cut.webp` | **720×1280**, RGBA | 프레임 0(정면) 컷아웃, `AVATAR_SHEET.aspect = 240/427` 비율 유지 |
| `public/avatars/<id>/head.webp` | **256×256**, RGB | `front_cut.webp`에서 크롭한 얼굴 원형 아바타(스튜디오 네이비 배경) — 2026-12-31 HD 업그레이드 |
| `public/avatars/<id>/sheet.webp` · `front.webp` | 1440×1708 · 280×498 | 컷아웃 전 원본(참고용, 앱에서 사용 안 함) |
| `public/cosmetics/badge_3d_{crown,wings,bolt}.webp` | 256×256 | 3D 배지 3종 |

- `src/lib/avatars.ts`의 `AVATAR_SHEET = { cols: 6, rows: 4, frames: 24, cellW: 480, cellH: 854, aspect: 240/427 }`와 어긋나면 안 된다.
- **해상도 축소 금지**(100선 #61: HD 2880×3416 유지).

## 2. 원본 → 24프레임 추출

- 원본 영상: `downloads/<species>_360_turnaround.mp4` (720×1280, 24fps, 120프레임).
- 0, 5, 10, …, 115번째 프레임 24장을 뽑아 정면(프레임 0)과 360° 회전 시트를 만든다.
- 6종은 mp4가 기존 `sheet.webp`보다 3~8% 작게 렌더돼 있어 `hd/framing.json` 아핀(확대·이동)으로 프레이밍을 맞춘 뒤 480×854로 리사이즈한다.
- 작업 스크립트: `work/okr-inspect/hd/hd_pipeline.py` (저장소 밖 작업 경로, 2026-12-31 HD 파이프라인).

## 3. 2모델 컷아웃 절차 (isnet-general-use + u2netp)

1. **시간축 배경판(plate)** — 같은 캐릭터 24프레임의 픽셀별 표준편차 `sd < 2`(항상 배경인 픽셀)를 known으로 두고, 가려진 곳은 확산 보간(`_diffuse`)으로 채워 배경판을 만든다.
2. **두 모델 알파 합집합** — `isnet-general-use`(1024×1024 입력)와 `u2netp`(320×320 입력)의 saliency 알파를 각각 구해 합의 코어 `core = (a1 > 0.85) | (a2 > 0.85)`를 둔다. 한 모델이 놓친 다리·운동화·꼬리도 다른 모델이 잡는다.
3. **바깥 배경 flood** — 테두리에서 이웃 색차가 작은 픽셀로만 번지는 flood로 `ext`(바깥 배경)를 판정한다. 부드러운 네온 바닥 광·접지 그림자는 통과하고, 캐릭터 윤곽(급경계)에서 멈춘다.
4. **바닥 광/그림자 필드** — `ext` 픽셀의 잔차(`c - plate`)를 확산 보간해 바닥 광(양수)·그림자(음수) 필드를 추정하고 `B = plate + field`로 보정 배경을 만든다.
5. **색거리 알파** — `ext = 0`, 나머지는 `d = ||c - B||` 램프(4..12) + `core = 1`. 둘러싸인 구멍은 색 판정으로 정리.
6. **연결요소 정리 + 페더** — 최대 연결요소(캐릭터) 유지, 0.55px 가우시안 페더. 알파 0 픽셀 RGB는 이웃 색으로 채워 검은 테두리 방지.
7. **프레임 수작업 보정** — 치타 17프레임(후드 얼룩)은 이웃 16·18 실루엣을 참조해 복구하고, 16·17·18을 나란히 놓고 비교한다.

## 4. 240프레임 검사 (10종 × 24프레임)

- **정량 스캔**: `work/okr-inspect/char_audit_62_70/scan_floor_glow.py`
  - 프레임별 알파 연결요소·하단 밴드(셀 높이 80% 아래) 픽셀 수·가로 폭을 `scan_floor_glow.json`으로 기록.
  - **자동 삭제 금지**: 신발·바지에 붙은 바닥 네온 링·광(주 연결요소에 연결됨)은 손상 위험이 있어 지우지 않는다.
  - **안전 제거 조건**(모두 만족할 때만 알파 0): ① 알파≥1 기준으로 주 연결요소와 완전 분리 ② 모든 픽셀이 셀 높이 75% 아래 ③ 면적 ≤ 셀 면적 1%(4,099px) ④ 주 연결요소 면적의 3% 미만. 이 조건의 '떠 있는 잡티'만 `--apply-clean`으로 제거하고, 수정한 시트는 WebP q82·method 6·exact로 다시 저장한다.
- **육안 검사**: 240장 컨택트시트 1회, 프레임 16·17·18 같은 이웃 프레임 비교 캡처(`cheetah_16_17_18.png`)로 실루엣 일관성·배경 잔존 확인.

## 5. 파생 이미지 생성

- **head.webp (256×256, q86)** — `python3 scripts/build-avatar-heads.py`
  - `front_cut.webp`(720×1280) 알파≥128에서 머리 최상단·머리 중심·머리 너비(최상단+6% 행)를 실측.
  - 정사각 크롭: 한 변 `clamp(머리너비 / 0.76, 0.31H, 0.42H)`, 상단 `머리최상단 - 0.035×한변`.
  - 다크 네이비 스튜디오 그라데이션(`#182535 → #233344`, 중앙 은은한 글로우) 위에 합성 → 256×256 LANCZOS → WebP q86.
  - 검증: `python3 scripts/build-avatar-heads.py --check` (10종 256×256 확인).
- **3D 장식 좌표 실측** — `python3 scripts/measure-avatar-badges.py`
  - `AVATAR_BADGE_GEOMETRY`(headTopPct·shoulderPct·headWidthPct)를 HD `front_cut.webp` 알파에서 자동 계산해 `src/lib/avatars.ts`의 현재 값과 비교한다.
  - 정의(알파≥128): `headTopPct` = 첫 행, `headWidthPct` = 최상단+6% 행 가로 스팬, `shoulderPct` = 목 최소폭 행 이후 가로 스팬 평활 곡선의 최대 양의 기울기(어깨 확장 지점).
  - **오차 > 0.5%p면 exit 1**. 자산을 다시 만들면 스크립트 결과를 `AVATAR_BADGE_GEOMETRY`에 반영한다(headTopPct는 왕관 정위치라 함부로 바꾸지 않는다).

## 6. 규격 자동 검증 (빌드/CI)

- `node scripts/check-avatar-sheets.mjs` — 외부 의존성 0. WebP 헤더(VP8X·VP8L·VP8)를 직접 파싱해 10종 `sheet_cut`(2880×3416·알파)·`front_cut`(720×1280·알파)·`head`(256×256) 규격과 `avatars.ts` AVATARS 목록↔폴더 1:1을 검사. 불일치 시 exit 1.
- `npm test`와 `package.json` `prebuild` 훅에 연결되어 있어, `npm run build` 때마다 자동 실행되고 GitHub Actions `Build Team OKR`(`.github/workflows/build.yml`)의 `npm run build` 단계에서도 실제 실행된다. (`npm run check:avatars`로 단독 실행도 가능.)

## 7. 신규 캐릭터 추가 체크리스트

1. 원본 영상 → 24프레임 추출(2장) + 프레이밍 정합.
2. 2모델 컷아웃(3장) → `sheet_cut.webp`(2880×3416) / `front_cut.webp`(720×1280) 저장.
3. `scan_floor_glow.py`로 240프레임(신규는 24프레임) 스캔 → 고립 잡티만 제거, 붙은 바닥 링·광은 기록 후 필요 시 수동 판단.
4. 컨택트시트·이웃 프레임 비교 육안 검사.
5. `python3 scripts/build-avatar-heads.py` → `head.webp` 256×256 생성.
6. `python3 scripts/measure-avatar-badges.py` → 오차 > 0.5%p면 `src/lib/avatars.ts` `AVATAR_BADGE_GEOMETRY` 보정.
7. `src/lib/avatars.ts`의 `AVATARS`/`AVATAR_UNLOCK_ORDER`/해금 레벨·이름·설명 등록.
8. `node scripts/check-avatar-sheets.mjs` + `npm test` 통과 확인.
9. **`public/sw.js` `CACHE_NAME` 범프** (`team-okr-vN` → `vN+1`) — 아래 8장.
10. `git commit` → `git push origin main` → GitHub Actions `Build Team OKR` `completed success` 확인 → 라이브 `https://okr-5nu.pages.dev/sw.js`의 `CACHE_NAME`과 변경 파일 SHA-256을 로컬 `dist/`와 대조.

## 8. `sw.js` 캐시 범프 체크리스트

- [ ] `public/sw.js` 첫 줄 `CACHE_NAME = 'team-okr-vN'`을 `vN+1`로 올린다(자산·코드 변경마다 필수).
- [ ] `npm test` 통과 → `npm run build` → `dist/sw.js`에 새 `CACHE_NAME` 복사본 확인.
- [ ] 커밋 메시지에 변경 요약 + `+ sw v{N+1}` 표기 → `git push origin main`.
- [ ] GitHub Actions `Build Team OKR` 실행 결과 `completed / success` 확인 (`gh run list -R cowokers7/-OKR`).
- [ ] 라이브 확인: `https://okr-5nu.pages.dev/sw.js`의 `CACHE_NAME` 일치 + 주요 파일 SHA-256 로컬 대조.

## 9. 장식 360° 회전 연동(참고)

- `AvatarTurntable.jsx`가 `onFrameChange(frameIndex)`로 현재 프레임(0~23)을 `CharacterTab.jsx`에 전달하고, `CharacterTab`이 `--turn-*` CSS 변수를 `.char-avatar-wrap`에 직접 갱신한다(부모 state 재렌더 없음).
- `.char-badge-turn-{wings,crown,bolt}` 래퍼가 회전(scaleX·rotateY·translateZ·opacity)을 맡고, 내부 `img.char-badge-3d`의 기존 float/flutter 애니메이션은 그대로 둔다.
- 정면(frame 0)에서 모든 변환은 항등(transform none/identity) — 기존 좌표(`--crown-top`·`--wings-top` headTopPct) 무변경.
