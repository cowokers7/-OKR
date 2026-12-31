# 🎁 보상함 (Reward Inbox) — v23

2026-12-31 추가. 해금·달성으로 얻은 보상을 한 곳에 모아 **개별 받기 / 모두 받기** 로 수령한다.
휴대폰을 바꿔도 받을 보상·수령 기록이 남도록 Supabase `reward_inbox` 테이블 + RPC 로 영속한다.

## 한눈에

- **로비 우측 사이드 레일 첫 버튼 `보상함`** — 미수령 보상이 1개 이상이면 빨간 숫자 배지(0개면 숨김).
- 누르면 **로열 블루 · 아이스블루 글래스 바텀시트**가 열린다.
- 카테고리 4종 (+ `전체` 탭):
  1. `title` 🏆 **칭호 보상** — 포인트 `P`
  2. `kr` 🎯 **KR · 과제 보상** — KR 100% 달성 · 실행 과제 완료 포인트 `P`
  3. `levelup` ⚡ **레벨업 보상** — 캐릭터 해금 알림 · 다이아 `💎` · 프레임
  4. `special` **특수 / 이벤트 보상** — 관리자 지급 (v31: 아이콘은 커스텀 글로시 SVG `sparkle`, 이모지 0건)
- 하단 고정 **`모두 받기`** 버튼 + 카드마다 **`받기`** 버튼.
- 수령하면 `+N P · +N 💎` 요약 팝 + 색종이(컨페티) 연출이 뜨고, 수령한 카드는 `최근 받은 보상`(수령 완료)으로 내려간다.

## 원칙

- **매일 업무일지 업로드 기본 XP·+100P 흐름은 그대로** — 보상함에는 칭호 · KR · 실행 과제(완료) · 레벨업 · 해금 · 다이아 · 특수 보상만 쌓인다. (일일 업무일지 보상은 넣지 않는다.)
- **초기 백필 없음** — 마이그레이션은 보상 행을 자동 생성하지 않는다.
- **중복 지급 없음** — 이미 `point_ledger` 로 지급된 이벤트(기존에 받은 칭호·KR, 관리자 수동 지급 1억P 등)는 후보에서 제외되고, `reward_inbox_sync` 가 대기 행을 `claimed`(reconciled) 로 정리한다. 수령 RPC도 같은 `event_key` 원장 유니크 키로 이중 지급을 막는다.
- **레벨업 보상은 서버가 계산** — 클라이언트가 보낸 값을 믿지 않고 `daily_performance_reports`(2027-01-01 KST 이후)로 XP·레벨을 SQL에서 직접 산출한다.
- **시즌 레벨 규칙**(`src/lib/season.ts`와 동일): 출근(일지 1일) +100 · 세일즈 1건 +30 · 개발 1만원 +10, 175 XP/레벨, Lv.1~100.
- **보상함 다이아**는 수령 완료(`claimed`) 행의 `diamonds` 합으로 잔액에 더해진다(DB 영속). 레벨업 프레임을 받으면 보유 목록에 들어가며 사용(차감) 합계에서는 빠진다.

## 레벨업 보상표 (`LEVEL_MILESTONES` · SQL 동일)

| 레벨 | 다이아 | 아이템 |
|---|---|---|
| 10 · 20 · 30 · 40 · 45 · 60 · 70 · 75 · 80 · 88 · 90 | +100 💎 | — |
| 50 | +100 💎 | 네온 시안 프레임(`frame_neon`) |
| 100 | +500 💎 | 챔피언 골드 프레임(`frame_gold`) |

시즌(분기)마다 새로 쌓인다: `seasonlv:{YYYY-Qn}:{level}`.

**캐릭터 해금 알림**(평생 1회, `unlock:{avatarId}`): 루비 10 · 카이 20 · 브루 30 · 젯 45 · 노아 60 · 아크 75 · 타이 88 · 레오 100 (2027-01-01 이후 최고 레벨 기준 · v29 공식 이름).

## DB (`supabase/migrations/202612310002_reward_inbox.sql`)

- `public.reward_inbox` — `user_id`, `category(title|kr|levelup|special)`, `reward_type(points|diamonds|unlock|cosmetic|bundle)`, `event_key`(user별 unique), `title`, `description`, `icon`, `points`, `diamonds`, `item_id`, `item_name`, `meta`, `status(pending|claimed|expired)`, `created_at`, `claimed_at`.
  - RLS: 본인 또는 관리자만 `SELECT`. INSERT/UPDATE/DELETE 정책 없음 → 쓰기는 전부 SECURITY DEFINER RPC.
- `reward_inbox_sync(p_items jsonb)` — 클라이언트 후보(칭호·KR·과제; event_key 접두사 `title:` / `kr:` / `task:` 만 허용) 적립 + 시즌 레벨업 보상 서버 산출 + 원장 지급완료 행 정리. 반환 `{ok, inserted, reconciled}`.
- `claim_reward_inbox(p_ids uuid[] default null)` — `null` 이면 대기 전체(모두 받기), 배열이면 해당 건만. 사용자 행 `FOR UPDATE` 로 동시 수령 직렬화. 칭호·KR·과제는 기존 `claim_title_point` / `claim_kr_point` / `claim_task_point` 를 그대로 호출해 서버 재검증. 특수 보상 포인트는 `point_ledger(kind='manual', event_key='reward:{id}')`. 반환 `{ok, claimed, points, diamonds, items, skipped}`.
- `admin_grant_reward(p_user_id, p_title, p_description, p_points, p_diamonds, p_icon, p_event_key, p_item_id, p_item_name)` — 관리자 전용 특수·이벤트 보상 지급. `category='special'`, 기본 event_key `special:{uuid}`.

## 화면 연결

- `src/lib/rewardInbox.ts` — 카테고리 메타, 후보 생성(`buildRewardCandidates`), 대기/수령 집계, 요약 문구, 마이그레이션 전 안전 폴백.
- `src/components/RewardInboxSheet.jsx` — 바텀시트(탭 5개 · 카드 `받기` · `모두 받기` · 수령 팝/컨페티).
- `src/components/CharacterTab.jsx` — 로비 우측 레일 `🎁 보상함` 버튼 + `.lobby-rail-badge`(빨간 숫자).
- `src/components/AdminPointsPanel.jsx` — `🎁 보상함 선물` 폼(특수·이벤트 보상 보내기).
- `src/main.jsx` — 로그인 후 `reward_inbox` 조회 + `reward_inbox_sync` + `claim_reward_inbox`, 보상함 다이아·프레임 잔액 반영, 안드로이드 뒤로가기로 시트 닫기.
