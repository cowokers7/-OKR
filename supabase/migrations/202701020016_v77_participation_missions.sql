-- ============================================================================
-- Champions OKR · 🎮 v77 — 참여형 일간 미션 (평일 월~금 요일별 3초 재미 미션 5종) + v69 예산 불변
-- 2027-01-02 작성 · 멱등 DDL/RPC (여러 번 실행해도 안전 · 기존 보상·기록 행 불변)
--
-- ┌ 평일(월~금) 일간 미션 v77 구조 — v69 예산 100% 동일 (합계 275P · 💎35) ────────────┐
-- │ 슬롯 │ 미션                       │ 보상          │ 비고                            │
-- │  1   │ 고정 1 · 오늘의 업무일지 등록 │ +50P · 💎5   │ 기존 자동 판정 그대로            │
-- │  2   │ 실적 1 · 오늘의 맞춤 챌린지   │ +100P · 💎10 │ 요일/개인별 실적 (기존 v67 재활용)│
-- │  3   │ 참여 1 · 오늘의 3초 재미 미션 │ +75P · 💎10  │ 월~금 요일별 로테이션 5종         │
-- │  4   │ 올클리어 보너스              │ +50P · 💎10  │ 3개 모두 달성 시 자동 적립        │
-- │ 합계 │                            │ 275P · 💎35  │ v69 와 100% 동일                 │
-- └──────────────────────────────────────────────────────────────────────────────┘
--  · 월(1) 아침 한 줄 다짐 (pledge) — 3가지 프리셋 1탭
--  · 화(2) 현장 3초 퀴즈 (quiz)     — daily_quiz_bank 16문제 · 주마다 다른 문제 · 정답 시 즉시 보상
--                                    오답 시 해설 반환 후 재시도 가능(보상 없음)
--  · 수(3) 동료 인정 스탬프 (stamp) — 동료 1명 + 응원 이모지 + 짧은 한마디(선택) → 소식 피드 공유
--  · 목(4) 한 줄 노하우 (knowhow)   — 8~120자 → 소식 피드 공유
--  · 금(5) 이번 주 MVP 한마디 (mvp) — 8~120자 + 동료 응원 1명(선택) → 소식 피드 공유
--
--  · 새 테이블 2개: public.daily_participation_logs · public.daily_quiz_bank
--  · RLS 엄격: 본인 SELECT 만(관리자 포함) · INSERT/UPDATE/DELETE 는 SECURITY DEFINER RPC 전용
--  · 퀴즈 정답/해설은 daily_quiz_bank 에만 있고 테이블 직접 SELECT 불가(권한 회수 + RLS 무정책)
--  · 기존 불변 테이블(reward_inbox · point_ledger · title_earn_history · baseline_unlocked_titles ·
--    shop_orders · daily_performance_reports · point_balances) 무변경
--  · 주말 [오늘 나가요] 자율 보너스(v53/v67) 는 그대로 유지
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) 참여 로그 테이블 — 1일 1회 멱등 (UNIQUE user_id, mission_date, mission_kind)
-- ---------------------------------------------------------------------------
create table if not exists public.daily_participation_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mission_date date not null,
  mission_kind text not null check (mission_kind in ('pledge','quiz','stamp','knowhow','mvp')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, mission_date, mission_kind)
);

create index if not exists daily_participation_logs_date_idx
  on public.daily_participation_logs (mission_date);

alter table public.daily_participation_logs enable row level security;
revoke all on public.daily_participation_logs from public, anon, authenticated;
grant select on public.daily_participation_logs to authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'daily_participation_logs' and policyname = 'daily_participation_logs_read') then
    create policy daily_participation_logs_read on public.daily_participation_logs
      for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 2) 퀴즈 뱅크 — 최소 12~16문제 시드 (에이전시 현장 캠페이너 기준 · 사실 확인된 소재만)
--    · 테이블 직접 SELECT 불가 (권한 회수 + RLS 무정책) → 정답·해설 노출 0
-- ---------------------------------------------------------------------------
create table if not exists public.daily_quiz_bank (
  id text primary key,
  question text not null,
  options jsonb not null,
  correct_index integer not null check (correct_index between 0 and 3),
  explanation text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.daily_quiz_bank enable row level security;
revoke all on public.daily_quiz_bank from public, anon, authenticated;

insert into public.daily_quiz_bank (id, question, options, correct_index, explanation) values
('q01',
 '희귀난치병 환아 가정의 치료비 중 건강보험이 적용되지 않는 비급여 비중은 어느 정도일까요?',
 '["약 5%","약 15%","약 47.7%","약 90%"]'::jsonb,
 2,
 '희귀난치병 치료비의 절반 가까이(약 47.7%)가 건강보험이 적용되지 않는 비급여라서 가정 부담이 큽니다.'),
('q02',
 '희귀난치병 환아가 병명을 확진받기까지 걸리는 평균 기간은 얼마나 될까요?',
 '["약 1개월","약 6개월","약 3.55년","약 10년"]'::jsonb,
 2,
 '병명을 찾기까지 평균 3.55년이 걸립니다. 그사이 치료 골든타임을 놓치기 쉬워요.'),
('q03',
 '희귀난치병 환아 가정의 의료비 부담은 가계소득 대비 어느 정도일까요?',
 '["약 2.3%","약 22.3%","약 52.3%","약 82.3%"]'::jsonb,
 1,
 '의료비가 가계소득의 약 22.3%에 달해, 치료를 이어가기 어려운 가정이 많습니다.'),
('q04',
 '밀알복지재단 희귀난치병 환아 지원을 5년 이상 이어간 가정의 치료 유지 비율은?',
 '["약 16.3%","약 46.3%","약 96.3%","약 76.3%"]'::jsonb,
 2,
 '5년 이상 지원을 이어간 가정의 96.3%가 치료를 꾸준히 유지했어요. 꾸준한 정기후원이 힘이 됩니다.'),
('q05',
 '시민이 "여기서 가까워서 금방 갈 수 있어요"라고 할 때, 좋은 응대 순서는?',
 '["가깝다는 말을 인정한 뒤 반복 통원·비급여·골든타임으로 이어간다","가깝지 않다고 바로 반박한다","그렇다면 더 어려운 곳만 돕자고 한다","공감 없이 바로 후원 금액을 말한다"]'::jsonb,
 0,
 '가까운 건 사실이라고 인정한 뒤, 주 2~3회 반복 통원·비급여 치료비·응급 골든타임으로 자연스럽게 넘어가요.'),
('q06',
 '시민이 "바빠요"라고 한 발짝 물러설 때 가장 좋은 대응은?',
 '["바로 포기하고 다음 사람에게 간다","길게 붙잡고 설명을 이어 간다","짧게 인사하고 후원 경험을 묻는 한 마디로 걸음을 잇는다","명함만 두고 자리를 뜬다"]'::jsonb,
 2,
 '바로 물러나지 말고 짧게 인사한 뒤, 후원 경험을 묻는 질문 한 마디로 대화의 끈을 이어 가요.'),
('q07',
 '월드비전 위기아동지원사업의 신청기관 요건은 무엇일까요?',
 '["동네 슈퍼마켓","의료사회사업실이 있는 상급병원","초등학교 행정실","시·군·구청 민원실"]'::jsonb,
 1,
 '위기아동지원사업은 의료사회사업실이 있는 상급병원이 신청기관이 돼요. 확인되지 않은 기관을 연계 사례처럼 말하면 안 됩니다.'),
('q08',
 '드림스타트는 어디가 주관하고 운영할까요?',
 '["보건복지부가 주관하고 시·군·구청이 운영한다","민간 재단이 전국을 단독 운영한다","학교가 주관하고 학원이 운영한다","기업이 주관하고 은행이 운영한다"]'::jsonb,
 0,
 '드림스타트는 보건복지부 주관으로 시·군·구청이 운영해요. 민간 재단은 공적 기준 밖의 빈틈을 메우는 협력 파트너예요.'),
('q09',
 '개인 기부금 세액공제의 기본 공제율(1천만 원 이하분)은?',
 '["5%","15%","30%","50%"]'::jsonb,
 1,
 '개인 기부금은 1천만 원 이하분 15%, 1천만 원 초과분 30%로 세액공제를 받아요.'),
('q10',
 '법인의 일반기부금 손금산입 한도는 무엇을 기준으로 할까요?',
 '["기준소득금액의 10%","연간 지출의 50%","직원 수 × 100만 원","한도 없음"]'::jsonb,
 0,
 '법인의 일반기부금은 기준소득금액의 10% 한도에서 손금산입돼요. 개인사업자는 사업소득금액의 30% 한도로 필요경비에 산입해요.'),
('q11',
 '다른 종합소득 없이 사업소득만 있는 개인사업자의 기부금 처리 방식은?',
 '["세액공제 15%를 바로 받는다","사업소득금액 30% 한도 내 필요경비로만 산입된다","기부금을 전액 돌려받는다","공제·산입이 모두 안 된다"]'::jsonb,
 1,
 '사업소득만 있는 개인사업자는 세액공제 대상이 아니라, 사업소득금액 30% 한도 내에서 필요경비로 산입돼요.'),
('q12',
 '현장 캠페이너가 후원을 마무리할 때 받지 않는 방식은?',
 '["공개 계좌 정기후원","카드 정기후원","현장 현금 수령","모바일 간편결제"]'::jsonb,
 2,
 '현장 캠페이너는 현금을 받지 않아요. 공개 계좌나 카드 정기후원으로만 안전하게 마무리합니다.'),
('q13',
 '한국해비타트가 하는 일로 가장 알맞은 것은?',
 '["주거가 어려운 이웃의 집 고치기·집짓기·주거환경 개선","해외 여행 상품 기획","금융 대출 상담","온라인 쇼핑몰 운영"]'::jsonb,
 0,
 '한국해비타트는 집 고치기, 집짓기, 주거환경 개선으로 모두에게 살 곳이 있는 세상을 만들어요. 독립유공자 후손 주거개선 사업도 합니다.'),
('q14',
 '월드비전이 돕는 가족돌봄청소년은 어떤 청소년일까요?',
 '["부모 대신 가족을 돌보며 간병·생계를 떠안은 청소년","유학을 준비하는 청소년","운동 선수를 꿈꾸는 청소년","특목고에 다니는 청소년"]'::jsonb,
 0,
 '부모 대신 아픈 가족을 돌보거나 생계를 떠안은 청소년이 가족돌봄청소년이에요. 월드비전이 이들의 돌봄 공백을 돕습니다.'),
('q15',
 '시민이 "돈이 없어서 안 돼요"라고 할 때 좋은 첫 응대는?',
 '["그럴 수 있어요 하고 공감한 뒤, 부담 없는 소액 정기후원부터 안내한다","그래도 꼭 해야 한다고 강하게 말한다","알겠다며 바로 돌아선다","다른 사람 이야기를 길게 늘어놓는다"]'::jsonb,
 0,
 '부담을 느끼는 마음을 먼저 인정하고, 무리하지 않는 선의 정기후원부터 안내하는 게 현장의 기본이에요.'),
('q16',
 '에이전시 캠페이너가 스스로에게 두는 자부심의 기준은?',
 '["재단이 못 하는 마지막 1미터를 결과로 증명하는 프로의 자부심","큰 소리로 더 많이 요청하는 것","하루에 최대한 많은 곳을 스쳐 지나가는 것","상대가 거절하지 못하게 붙잡는 것"]'::jsonb,
 0,
 '우리는 NGO 직속이 아니라 전문 에이전시 캠페이너예요. 재단이 못 하는 마지막 1미터를 결과로 증명하는 프로의 자부심을 가집니다.')
on conflict (id) do update set
  question = excluded.question,
  options = excluded.options,
  correct_index = excluded.correct_index,
  explanation = excluded.explanation,
  active = true,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- 3) daily_mission_assignments.metric CHECK 에 'participation' 추가 (기존 행 없음 · 멱등)
-- ---------------------------------------------------------------------------
alter table public.daily_mission_assignments drop constraint if exists daily_mission_assignments_metric_check;
alter table public.daily_mission_assignments
  add constraint daily_mission_assignments_metric_check
  check (metric in ('report_exists','field_hours','contacts','sales','development_amount','all_clear','participation'));

-- ---------------------------------------------------------------------------
-- 4) 참여 미션 스펙 헬퍼 (immutable · 날짜별 종류 · 제목/프리셋/이모지)
-- ---------------------------------------------------------------------------
create or replace function private.v77_participation_kind(p_date date)
returns text language sql immutable as $$
  select case extract(dow from p_date)::int
    when 1 then 'pledge'
    when 2 then 'quiz'
    when 3 then 'stamp'
    when 4 then 'knowhow'
    when 5 then 'mvp'
    else null end
$$;

create or replace function private.v77_participation_spec(p_kind text)
returns jsonb language sql immutable as $$
  select case p_kind
    when 'pledge' then jsonb_build_object(
      'kind', 'pledge', 'title', '아침 한 줄 다짐', 'subtitle', '오늘의 마음가짐을 한 번에 골라요',
      'reason', '오늘의 마음가짐을 한 번 누르면 돼요',
      'presets', jsonb_build_array('오늘은 탈제로 스타트', '컨택 먼저 힘차게', '차분하게 진심 전하기'))
    when 'quiz' then jsonb_build_object(
      'kind', 'quiz', 'title', '현장 3초 퀴즈', 'subtitle', '현장에서 바로 쓰는 상식 한 문제',
      'reason', '현장 3초 퀴즈 한 문제를 맞히면 돼요')
    when 'stamp' then jsonb_build_object(
      'kind', 'stamp', 'title', '동료 인정 스탬프', 'subtitle', '오늘 고마운 동료 한 명에게 응원 한마디',
      'reason', '오늘 고마운 동료 한 명에게 응원을 보내요',
      'emojis', jsonb_build_array('👏', '🙌', '💪', '🔥', '✨'))
    when 'knowhow' then jsonb_build_object(
      'kind', 'knowhow', 'title', '한 줄 노하우', 'subtitle', '오늘 통한 멘트·반론 대처를 한 줄로',
      'reason', '오늘 통한 멘트와 반론 대처를 한 줄로 남겨요')
    when 'mvp' then jsonb_build_object(
      'kind', 'mvp', 'title', '이번 주 MVP 한마디', 'subtitle', '이번 주 가장 배운 점을 한 줄로',
      'reason', '이번 주 가장 배운 점을 한 줄로 남겨요')
    else null end
$$;

create or replace function private.v77_weekday_label(p_date date)
returns text language sql immutable as $$
  select case extract(dow from p_date)::int
    when 1 then '월' when 2 then '화' when 3 then '수' when 4 then '목' when 5 then '금'
    when 6 then '토' else '일' end
$$;

-- ---------------------------------------------------------------------------
-- 5) 오늘의 퀴즈 결정 — 주차(ISO week) + 사용자 해시로 매주 다른 문제가 나온다 (16문제 전부 순환)
-- ---------------------------------------------------------------------------
create or replace function private.v77_quiz_for(p_uid uuid, p_date date)
returns table (id text, question text, options jsonb, correct_index integer, explanation text)
language plpgsql stable security definer set search_path = public as $$
declare
  v_ids text[];
  v_n integer := 0;
  v_idx integer := 0;
  v_id text;
begin
  select array_agg(q.id order by q.id), count(*) into v_ids, v_n
    from public.daily_quiz_bank q where q.active;
  if v_n = 0 or v_ids is null then return; end if;
  v_idx := (((extract(isoyear from p_date)::bigint * 53 + extract(week from p_date)::bigint) * 7)
            + ((hashtext(coalesce(p_uid::text, ''))::bigint & 2147483647) % v_n)) % v_n;
  v_id := v_ids[v_idx + 1];
  return query
    select q.id, q.question, q.options, q.correct_index, q.explanation
      from public.daily_quiz_bank q where q.id = v_id;
end $$;

-- ---------------------------------------------------------------------------
-- 6) 참여 미션 카드 설정 (보드 응답용 — 퀴즈 정답/해설은 내려주지 않는다!)
-- ---------------------------------------------------------------------------
create or replace function private.v77_participation_config(p_uid uuid, p_date date, p_kind text, p_done boolean, p_payload jsonb)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_spec jsonb;
  v_out jsonb;
  v_quiz jsonb := null;
  v_targets jsonb := null;
begin
  v_spec := private.v77_participation_spec(p_kind);
  if v_spec is null then return null; end if;
  if p_kind = 'quiz' then
    select jsonb_build_object('id', q.id, 'question', q.question, 'options', q.options)
      into v_quiz
      from private.v77_quiz_for(p_uid, p_date) q
      limit 1;
  end if;
  if p_kind in ('stamp', 'mvp') then
    select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', coalesce(nullif(btrim(p.full_name), ''), '팀원')) order by p.full_name nulls last, p.id), '[]'::jsonb)
      into v_targets
      from public.profiles p
     where p.status = 'approved' and p.id <> p_uid;
  end if;
  v_out := v_spec || jsonb_build_object(
    'weekday', private.v77_weekday_label(p_date),
    'done', coalesce(p_done, false),
    'payload', coalesce(p_payload, '{}'::jsonb),
    'reward_points', 75,
    'reward_diamonds', 10,
    'min_len', 8,
    'max_len', 120,
    'message_max_len', 60
  );
  if v_quiz is not null then v_out := v_out || jsonb_build_object('quiz', v_quiz); end if;
  if v_targets is not null then v_out := v_out || jsonb_build_object('targets', v_targets); end if;
  return v_out;
end $$;

-- ---------------------------------------------------------------------------
-- 7) private.compute_daily_missions — v77 평일 3+1 구조 (주말 v67 그대로)
--    · 슬롯 1 고정: 업무일지 등록 +50P · 💎5
--    · 슬롯 2 실적 1: 화·목 = 기본기(필드 시간/컨택 +5%), 월·수·금 = 성장(개발액 +5%/탈제로/신입 1건+) +100P · 💎10
--    · 슬롯 3 참여 1: 요일별 3초 재미 미션 +75P · 💎10
--    · 슬롯 4 올클리어: 3개 모두 달성 +50P · 💎10
-- ---------------------------------------------------------------------------
create or replace function private.compute_daily_missions(p_user_id uuid, p_date date)
returns table (
  slot integer,
  mission_key text,
  title text,
  metric text,
  target_value numeric,
  reward_points integer,
  reward_diamonds integer,
  baseline_value numeric,
  reason text,
  meta jsonb
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_rows integer := 0;
  v_avg_h numeric := 0;
  v_avg_c numeric := 0;
  v_avg_s numeric := 0;
  v_avg_dev numeric := 0;
  v_last_date date;
  v_last_sales numeric := 0;
  v_new boolean := false;
  v_target numeric := 0;
  v_win_label text := '첫 기록 기준 ';
  v_key_prefix text := 'daily_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':';
  v_dow integer := extract(dow from p_date)::int;
  v_kind text;
  v_spec jsonb;
begin
  -- 주말 [오늘 나가요] 보너스 3종 (v53/v67 그대로: 출석 75P·💎10 / 1건+ 150P·💎15 / 올클리어 💎10)
  if v_dow in (0, 6) then
    slot := 1;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':1';
    title := '주말 출석';
    metric := 'report_exists';
    target_value := 1;
    reward_points := 75;
    reward_diamonds := 10;
    baseline_value := null;
    reason := '주말에 일지를 1건 등록하면 자동 달성 (+75P · 다이아 10)';
    meta := jsonb_build_object('role', 'weekend', 'source', 'weekend_mission', 'icon', 'check');
    return next;
    slot := 2;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':2';
    title := '오늘 1건+ 달성';
    metric := 'sales';
    target_value := 1;
    reward_points := 150;
    reward_diamonds := 15;
    baseline_value := null;
    reason := '주말에 세일즈 1건 이상 기록하면 자동 달성 (+150P · 다이아 15)';
    meta := jsonb_build_object('role', 'weekend', 'source', 'weekend_mission', 'icon', 'target');
    return next;
    slot := 4;
    mission_key := 'weekend_m:' || p_user_id::text || ':' || to_char(p_date, 'YYYY-MM-DD') || ':4';
    title := '주말 올클리어 보너스';
    metric := 'all_clear';
    target_value := 2;
    reward_points := 0;
    reward_diamonds := 10;
    baseline_value := null;
    reason := '주말 보너스 미션 2개를 모두 달성하면 자동 적립 (+10 다이아)';
    meta := jsonb_build_object('role', 'weekend_bonus', 'source', 'weekend_mission', 'icon', 'sparkle');
    return next;
    return;
  end if;

  -- 최근 실제 기록 행 14행 평균 (v67 그대로 · 이상치 제외 · 1/1~1/3 휴일 0건 일지 제외)
  select count(*),
         coalesce(avg(r.field_hours), 0),
         coalesce(avg(r.contacts), 0),
         coalesce(avg(r.sales), 0),
         coalesce(avg(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_rows, v_avg_h, v_avg_c, v_avg_s, v_avg_dev
    from (
      select x.field_hours, x.contacts, x.sales, x.development_amount
        from public.daily_performance_reports x
       where x.author_id = p_user_id
         and x.report_date < p_date
         and coalesce(x.development_amount, 0) < 100
         and not (
           x.report_date between date '2027-01-01' and date '2027-01-03'
           and coalesce(x.sales, 0) = 0
           and coalesce(x.contacts, 0) = 0
         )
       order by x.report_date desc
       limit 14
    ) r;

  if v_rows > 0 then
    v_win_label := '최근 ' || v_rows || '근무일 평균 ';
  end if;

  select max(r.report_date) into v_last_date
    from public.daily_performance_reports r
   where r.author_id = p_user_id
     and r.report_date < p_date
     and coalesce(r.development_amount, 0) < 100
     and not (
       r.report_date between date '2027-01-01' and date '2027-01-03'
       and coalesce(r.sales, 0) = 0
       and coalesce(r.contacts, 0) = 0
     );

  if v_last_date is not null then
    select coalesce(sum(r.sales), 0) into v_last_sales
      from public.daily_performance_reports r
     where r.author_id = p_user_id and r.report_date = v_last_date;
  end if;

  v_new := private.v46_is_new_hire(p_user_id, p_date);

  -- 슬롯 1 (고정 1 · 오늘의 업무일지 등록) — +50P · 💎5
  slot := 1;
  mission_key := v_key_prefix || '1';
  title := '오늘 업무일지 등록';
  metric := 'report_exists';
  target_value := 1;
  reward_points := 50;
  reward_diamonds := 5;
  baseline_value := null;
  reason := '업무일지 1건을 등록하면 자동 달성';
  meta := jsonb_build_object('role', 'habit', 'group', 'fixed', 'icon', 'check', 'window_days', v_rows, 'window_mode', 'last14_workdays');
  return next;

  -- 슬롯 2 (실적 1 · 오늘의 맞춤 챌린지) — +100P · 💎10
  --   · 화(2)·목(4): 기본기 — 필드 시간 유지/+5% 또는 컨택 +5%
  --   · 월(1)·수(3)·금(5): 성장 — 개발액 +5% / 탈제로 1건+ / 신입 1건+
  slot := 2;
  reward_points := 100;
  reward_diamonds := 10;
  if v_dow in (2, 4) then
    if v_avg_h < 6.0 then
      if v_avg_h >= 4.0 then
        v_target := least(7.5, greatest(4.0, floor(v_avg_h * 2) / 2));
        mission_key := v_key_prefix || '2';
        title := '필드 시간 유지';
        metric := 'field_hours';
        target_value := v_target;
        baseline_value := round(v_avg_h, 2);
        reason := v_win_label || trim(to_char(round(v_avg_h, 1), 'FM999990.0')) || 'h → 오늘 '
                  || trim(to_char(v_target, 'FM999990.0')) || 'h (지금 페이스 유지 · 최대 7.5h)';
        meta := jsonb_build_object('role', 'challenge', 'group', 'performance', 'track', 'foundation', 'branch', 'field_hours', 'icon', 'bolt', 'cap', 7.5,
                                   'avg', round(v_avg_h, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays',
                                   'mode', 'hold', 'ceiling', 4.0);
      else
        v_target := least(4.0, greatest(0.2, round(v_avg_h * 1.05, 1), round(v_avg_h + 0.2, 1)));
        mission_key := v_key_prefix || '2';
        title := '필드 시간 +5%';
        metric := 'field_hours';
        target_value := v_target;
        baseline_value := round(v_avg_h, 2);
        reason := v_win_label || trim(to_char(round(v_avg_h, 1), 'FM999990.0')) || 'h → 오늘 '
                  || trim(to_char(v_target, 'FM999990.0')) || 'h (+5% · 최대 4.0h)';
        meta := jsonb_build_object('role', 'challenge', 'group', 'performance', 'track', 'foundation', 'branch', 'field_hours', 'icon', 'bolt', 'cap', 4.0,
                                   'avg', round(v_avg_h, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays',
                                   'mode', 'grow', 'ceiling', 4.0);
      end if;
    else
      v_target := least(50, greatest(1, ceil(v_avg_c * 1.05)));
      mission_key := v_key_prefix || '2';
      title := '컨택 +5%';
      metric := 'contacts';
      target_value := v_target;
      baseline_value := round(v_avg_c, 2);
      reason := v_win_label || trim(to_char(round(v_avg_c, 1), 'FM999990.0')) || '명 → 오늘 '
                || trim(to_char(v_target, 'FM9999990')) || '명 (+5% · 상한 50명)';
      meta := jsonb_build_object('role', 'challenge', 'group', 'performance', 'track', 'foundation', 'branch', 'contacts', 'icon', 'bolt', 'cap', 50,
                                 'avg', round(v_avg_c, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    end if;
  else
    if v_new then
      metric := 'sales';
      target_value := 1;
      baseline_value := round(v_avg_s, 2);
      if v_last_date is not null and v_last_sales = 0 then
        mission_key := v_key_prefix || '2';
        title := '오늘 1건+ 기록 (탈제로)';
        reason := '신입 · 직전 일지 0건 → 오늘 1건 이상 기록';
        meta := jsonb_build_object('role', 'challenge', 'group', 'performance', 'track', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', true,
                                   'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
      elsif v_last_date is null or v_avg_s < 1 then
        mission_key := v_key_prefix || '2';
        title := '오늘 1건+ 기록 (탈제로)';
        reason := '신입 · 오늘 1건 이상 기록하면 자동 달성';
        meta := jsonb_build_object('role', 'challenge', 'group', 'performance', 'track', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', true,
                                   'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
      else
        mission_key := v_key_prefix || '2';
        title := '오늘 1건+ 유지';
        reason := '신입 · 평균 ' || trim(to_char(round(v_avg_s, 1), 'FM999990.0')) || '건 페이스 → 오늘 1건+ 유지';
        meta := jsonb_build_object('role', 'challenge', 'group', 'performance', 'track', 'growth', 'branch', 'new_hire', 'icon', 'target', 'zero', false,
                                   'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
      end if;
    elsif v_last_date is not null and v_last_sales = 0 then
      mission_key := v_key_prefix || '2';
      title := '탈제로 1건+ 달성';
      metric := 'sales';
      target_value := 1;
      baseline_value := round(v_avg_s, 2);
      reason := '직전 근무일 0건 → 오늘 1건 이상 (탈제로)';
      meta := jsonb_build_object('role', 'challenge', 'group', 'performance', 'track', 'growth', 'branch', 'zero_rebound', 'icon', 'target',
                                 'avg_sales', round(v_avg_s, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    else
      v_target := greatest(0.5, round(v_avg_dev * 1.05, 1));
      mission_key := v_key_prefix || '2';
      title := '개발액 +5%';
      metric := 'development_amount';
      target_value := v_target;
      baseline_value := round(v_avg_dev, 2);
      reason := v_win_label || (case when v_avg_dev < 1 then trim(to_char(round(v_avg_dev, 2), 'FM999990.00'))
                                      else trim(to_char(round(v_avg_dev, 1), 'FM999990.0')) end) || '만 → 오늘 '
                || trim(to_char(v_target, 'FM999990.0')) || '만 (+5%)';
      meta := jsonb_build_object('role', 'challenge', 'group', 'performance', 'track', 'growth', 'branch', 'dev_plus5', 'icon', 'target',
                                 'avg', round(v_avg_dev, 2), 'window_days', v_rows, 'window_mode', 'last14_workdays');
    end if;
  end if;
  return next;

  -- 슬롯 3 (참여 1 · 오늘의 3초 재미 미션) — 요일별 로테이션 +75P · 💎10
  slot := 3;
  v_kind := private.v77_participation_kind(p_date);
  v_spec := private.v77_participation_spec(v_kind);
  mission_key := v_key_prefix || '3';
  title := coalesce(v_spec->>'title', '오늘의 3초 미션');
  metric := 'participation';
  target_value := 1;
  reward_points := 75;
  reward_diamonds := 10;
  baseline_value := null;
  reason := coalesce(v_spec->>'reason', '오늘의 3초 미션을 하면 돼요');
  meta := jsonb_build_object('role', 'participation', 'group', 'participation', 'kind', v_kind, 'icon', 'sparkle',
                             'weekday', private.v77_weekday_label(p_date));
  return next;

  -- 슬롯 4 (올클리어 보너스) — 슬롯 1·2·3 모두 달성 시 자동 적립 (+50P · 💎10)
  slot := 4;
  mission_key := v_key_prefix || '4';
  title := '일간 미션 올클리어 보너스';
  metric := 'all_clear';
  target_value := 3;
  reward_points := 50;
  reward_diamonds := 10;
  baseline_value := null;
  reason := '오늘 미션 3종을 모두 달성하면 자동 적립';
  meta := jsonb_build_object('role', 'bonus', 'icon', 'sparkle');
  return next;
end $$;

-- ---------------------------------------------------------------------------
-- 8) private.v46_daily_board — 참여 슬롯 판정(로그 존재) + participation 카드 설정 포함 (v53 본문 유지)
-- ---------------------------------------------------------------------------
create or replace function private.v46_daily_board(p_uid uuid, p_date date, p_grant boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.point_kst_today();
  v_rec record;
  v_reports integer := 0;
  v_hours numeric := 0;
  v_contacts numeric := 0;
  v_sales numeric := 0;
  v_dev numeric := 0;
  v_done_before integer := 0;
  v_progress numeric := 0;
  v_achieved boolean := false;
  v_pct integer := 0;
  v_granted integer := 0;
  v_inbox text;
  v_items jsonb := '[]'::jsonb;
  v_name text := '';
  v_newhire boolean := false;
  v_win_from date := p_date - 14;
  v_win_to date := p_date - 1;
  v_win_days integer := 0;
  v_is_weekend boolean := false;
  v_all_clear boolean := false;
  v_part_kind text := null;
  v_part_payload jsonb := null;
  v_part_done boolean := false;
  v_part_config jsonb := null;
begin
  if p_uid is null or p_date is null or p_date < date '2027-01-04' then
    return jsonb_build_object('ok', true, 'active', false, 'preview', not p_grant,
      'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;

  -- v52: 토·일(KST)은 기본 휴식(rest_day) — v53 #6: [오늘 나가요] opt_in 한 날만 주말 보너스 3종을 연다
  v_is_weekend := extract(dow from p_date) in (0, 6);
  if v_is_weekend and not exists (
    select 1 from public.weekend_mission_optin o where o.user_id = p_uid and o.mission_date = p_date
  ) then
    return jsonb_build_object('ok', true, 'active', false, 'preview', not p_grant, 'rest_day', true,
      'weekend_optin', false, 'weekend_bonus', false,
      'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
      'assignments', '[]'::jsonb, 'granted', 0);
  end if;

  if p_grant then
    perform private.ensure_daily_missions(p_uid, p_date);
  end if;

  select coalesce(p.full_name, '') into v_name from public.profiles p where p.id = p_uid;
  v_newhire := private.v46_is_new_hire(p_uid, p_date);

  select count(*), coalesce(sum(r.field_hours), 0), coalesce(sum(r.contacts), 0), coalesce(sum(r.sales), 0),
         coalesce(sum(case when r.development_amount > 0 and r.development_amount < 100 then r.development_amount else 0 end), 0)
    into v_reports, v_hours, v_contacts, v_sales, v_dev
    from public.daily_performance_reports r
   where r.author_id = p_uid and r.report_date = p_date;

  -- #11/#12 (v47): 기준선과 같은 '최신 14근무일(14행)' 수 — 1/1~1/3 휴일 0건 일지 제외
  select count(*) into v_win_days
    from (
      select r.report_date
        from public.daily_performance_reports r
       where r.author_id = p_uid
         and r.report_date < p_date
         and coalesce(r.development_amount, 0) < 100
         and not (
           r.report_date between date '2027-01-01' and date '2027-01-03'
           and coalesce(r.sales, 0) = 0
           and coalesce(r.contacts, 0) = 0
         )
       order by r.report_date desc
       limit 14
    ) w;

  -- v77: 오늘의 참여 미션 종류 + 제출 로그(있으면 달성)
  v_part_kind := private.v77_participation_kind(p_date);
  if v_part_kind is not null then
    select l.payload into v_part_payload
      from public.daily_participation_logs l
     where l.user_id = p_uid and l.mission_date = p_date and l.mission_kind = v_part_kind;
    v_part_done := found;
  end if;

  for v_rec in select * from private.v46_daily_rows(p_uid, p_date, p_grant) t loop
    if v_rec.slot = 4 then
      v_progress := v_done_before;
      v_achieved := (v_done_before >= v_rec.target_value);
      if v_achieved then v_all_clear := true; end if;
    elsif v_rec.metric = 'participation' then
      v_progress := case when v_part_done then 1 else 0 end;
      v_achieved := v_part_done;
      if v_achieved then v_done_before := v_done_before + 1; end if;
    else
      v_progress := case v_rec.metric
        when 'report_exists' then v_reports
        when 'field_hours' then v_hours
        when 'contacts' then v_contacts
        when 'sales' then v_sales
        when 'development_amount' then v_dev
        else 0 end;
      v_achieved := (v_progress >= v_rec.target_value);
      if v_achieved then v_done_before := v_done_before + 1; end if;
    end if;

    v_pct := case when v_rec.target_value > 0
                  then least(100, greatest(0, round(v_progress / v_rec.target_value * 100)::int))
                  else (case when v_achieved then 100 else 0 end) end;

    -- 자동 적립 (중복 지급 0 · 슬롯 1 은 기존 claim_daily_point 와 이중 지급 차단)
    if p_grant and v_achieved then
      if v_rec.slot = 1 and v_rec.mission_key like 'daily_m:%' and exists (
        select 1 from public.point_ledger l
         where l.user_id = p_uid and l.event_key = 'daily:' || to_char(p_date, 'YYYY-MM-DD')
      ) then
        null;
      else
        insert into public.reward_inbox (user_id, category, reward_type, event_key, title, description, icon, points, diamonds, meta)
        values (p_uid, 'special',
          case when v_rec.reward_points > 0 and v_rec.reward_diamonds > 0 then 'bundle'
               when v_rec.reward_diamonds > 0 then 'diamonds' else 'points' end,
          left(v_rec.mission_key, 140),
          left((case when v_rec.mission_key like 'weekend_m:%' then '주말 보너스 · ' else '일간 미션 · ' end) || v_rec.title, 120),
          left(v_rec.reason, 240),
          coalesce(nullif(v_rec.meta->>'icon', ''), 'sparkle'),
          v_rec.reward_points, v_rec.reward_diamonds,
          jsonb_build_object('source', (case when v_rec.mission_key like 'weekend_m:%' then 'weekend_mission' else 'daily_mission' end),
                             'mission_date', to_char(p_date, 'YYYY-MM-DD'),
                             'slot', v_rec.slot, 'metric', v_rec.metric, 'target', v_rec.target_value,
                             'baseline', v_rec.baseline_value,
                             'participation_kind', v_rec.meta->>'kind'))
        on conflict (user_id, event_key) do nothing;
        if found then v_granted := v_granted + 1; end if;
      end if;
    end if;

    v_inbox := null;
    select rb.status into v_inbox
      from public.reward_inbox rb
     where rb.user_id = p_uid and rb.event_key = v_rec.mission_key
     limit 1;
    if not found then v_inbox := null; end if;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'slot', v_rec.slot,
      'mission_key', v_rec.mission_key,
      'title', v_rec.title,
      'metric', v_rec.metric,
      'target_value', v_rec.target_value,
      'baseline_value', v_rec.baseline_value,
      'reward_points', v_rec.reward_points,
      'reward_diamonds', v_rec.reward_diamonds,
      'reason', v_rec.reason,
      'meta', v_rec.meta,
      'progress_value', v_progress,
      'achieved', v_achieved,
      'pct', v_pct,
      'event_key', v_rec.mission_key,
      'inbox_status', v_inbox));
  end loop;

  if v_part_kind is not null then
    v_part_config := private.v77_participation_config(p_uid, p_date, v_part_kind, v_part_done, v_part_payload);
  end if;

  return jsonb_build_object(
    'ok', true, 'active', true, 'preview', not p_grant, 'rest_day', false,
    'weekend_optin', v_is_weekend, 'weekend_bonus', v_is_weekend,
    'date', to_char(p_date, 'YYYY-MM-DD'), 'today', to_char(v_today, 'YYYY-MM-DD'),
    'name', v_name, 'new_hire', v_newhire,
    'window', jsonb_build_object('from', to_char(v_win_from, 'YYYY-MM-DD'), 'to', to_char(v_win_to, 'YYYY-MM-DD'), 'days', v_win_days),
    'granted', v_granted, 'all_clear_done', v_all_clear,
    'participation', v_part_config,
    'assignments', v_items);
end $$;

-- ---------------------------------------------------------------------------
-- 9) 참여 미션 제출 (내부) — 검증 → 1일 1회 멱등 INSERT → 보드 재계산(보상함 적립 포함)
--    · p_grant=false 는 미리보기/테스트 전용 (쓰기 0)
--    · 퀴즈 오답은 로그를 남기지 않고 해설만 돌려준다 (재시도 가능)
-- ---------------------------------------------------------------------------
create or replace function private.v77_submit_participation(p_uid uuid, p_date date, p_kind text, p_payload jsonb, p_grant boolean default true)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_kind text;
  v_in jsonb := coalesce(p_payload, '{}'::jsonb);
  v_out jsonb;
  v_choice integer := -1;
  v_quiz record;
  v_to uuid;
  v_to_name text;
  v_text text;
  v_msg text;
  v_emoji text;
  v_inserted boolean := false;
  v_dup boolean := false;
  v_correct boolean := null;
  v_explanation text := '';
  v_board jsonb;
  v_row public.daily_participation_logs;
  v_presets text[] := array['오늘은 탈제로 스타트', '컨택 먼저 힘차게', '차분하게 진심 전하기'];
begin
  if p_uid is null then
    raise exception '승인된 팀원만 참여할 수 있습니다.' using errcode = 'PT400';
  end if;
  if p_date is null or p_date < date '2027-01-04' then
    raise exception '참여 미션은 1월 4일(월)부터 열려요.' using errcode = 'PT400';
  end if;
  v_kind := private.v77_participation_kind(p_date);
  if v_kind is null then
    raise exception '주말에는 참여 미션이 없어요. 편하게 쉬세요.' using errcode = 'PT400';
  end if;
  if btrim(coalesce(p_kind, '')) <> v_kind then
    raise exception '오늘의 참여 미션은 %예요.', coalesce(private.v77_participation_spec(v_kind)->>'title', v_kind) using errcode = 'PT400';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_uid and p.status = 'approved') then
    raise exception '승인된 팀원만 참여할 수 있습니다.' using errcode = 'PT400';
  end if;

  -- 이미 오늘 참여했다면 멱등 반환 (추가 보상 0)
  select * into v_row
    from public.daily_participation_logs l
   where l.user_id = p_uid and l.mission_date = p_date and l.mission_kind = v_kind;
  if found then
    v_board := private.v46_daily_board(p_uid, p_date, p_grant);
    return v_board || jsonb_build_object('submit', jsonb_build_object(
      'accepted', false, 'duplicate', true,
      'correct', case when v_kind = 'quiz' then true else null end,
      'explanation', ''));
  end if;

  -- 종류별 페이로드 검증 · 저장용 페이로드 구성
  if v_kind = 'pledge' then
    if jsonb_typeof(v_in->'choice') = 'number' then
      v_choice := (v_in->>'choice')::integer;
    end if;
    if v_choice < 0 or v_choice > 2 then
      raise exception '마음가짐 3개 중 하나를 골라 주세요.' using errcode = 'PT400';
    end if;
    v_out := jsonb_build_object('choice', v_choice, 'text', v_presets[v_choice + 1]);

  elsif v_kind = 'quiz' then
    select * into v_quiz from private.v77_quiz_for(p_uid, p_date) q limit 1;
    if not found then
      raise exception '오늘의 퀴즈를 준비하고 있어요. 잠시 뒤 다시 시도해 주세요.' using errcode = 'PT400';
    end if;
    if coalesce(btrim(v_in->>'quiz_id'), '') <> v_quiz.id then
      raise exception '오늘의 퀴즈가 아니에요. 화면을 새로고침해 주세요.' using errcode = 'PT400';
    end if;
    if jsonb_typeof(v_in->'choice') = 'number' then
      v_choice := (v_in->>'choice')::integer;
    end if;
    if v_choice < 0 or v_choice >= jsonb_array_length(v_quiz.options) then
      raise exception '보기 중 하나를 골라 주세요.' using errcode = 'PT400';
    end if;
    v_correct := (v_choice = v_quiz.correct_index);
    v_explanation := coalesce(v_quiz.explanation, '');
    if not v_correct then
      v_board := private.v46_daily_board(p_uid, p_date, p_grant);
      return v_board || jsonb_build_object('submit', jsonb_build_object(
        'accepted', false, 'duplicate', false, 'correct', false,
        'chosen', v_choice, 'explanation', v_explanation));
    end if;
    v_out := jsonb_build_object('quiz_id', v_quiz.id, 'choice', v_choice, 'correct', true);

  elsif v_kind = 'stamp' then
    begin
      v_to := (v_in->>'to_user_id')::uuid;
    exception when others then
      v_to := null;
    end;
    if v_to is null or v_to = p_uid then
      raise exception '함께 일하는 동료를 한 명 골라 주세요.' using errcode = 'PT400';
    end if;
    select coalesce(nullif(btrim(p.full_name), ''), '팀원') into v_to_name
      from public.profiles p where p.id = v_to and p.status = 'approved';
    if not found then
      raise exception '동료를 찾을 수 없어요.' using errcode = 'PT400';
    end if;
    v_emoji := coalesce(nullif(btrim(v_in->>'emoji'), ''), '👏');
    if not (v_emoji = any(array['👏', '🙌', '💪', '🔥', '✨'])) then
      v_emoji := '👏';
    end if;
    v_msg := left(btrim(coalesce(v_in->>'message', '')), 60);
    v_out := jsonb_build_object('to_user_id', v_to, 'to_name', v_to_name, 'emoji', v_emoji, 'message', v_msg);

  elsif v_kind in ('knowhow', 'mvp') then
    v_text := btrim(coalesce(v_in->>'text', ''));
    if char_length(v_text) < 8 then
      raise exception '한 줄을 8자 이상 적어 주세요.' using errcode = 'PT400';
    end if;
    if char_length(v_text) > 120 then
      raise exception '한 줄은 120자까지 적을 수 있어요.' using errcode = 'PT400';
    end if;
    v_out := jsonb_build_object('text', v_text);
    if v_kind = 'mvp' then
      begin
        v_to := (v_in->>'to_user_id')::uuid;
      exception when others then
        v_to := null;
      end;
      if v_to is not null and v_to <> p_uid then
        select coalesce(nullif(btrim(p.full_name), ''), '팀원') into v_to_name
          from public.profiles p where p.id = v_to and p.status = 'approved';
        if found then
          v_out := v_out || jsonb_build_object('to_user_id', v_to, 'to_name', v_to_name);
        end if;
      end if;
    end if;
  else
    raise exception '알 수 없는 참여 미션입니다.' using errcode = 'PT400';
  end if;

  insert into public.daily_participation_logs (user_id, mission_date, mission_kind, payload)
  values (p_uid, p_date, v_kind, v_out)
  on conflict (user_id, mission_date, mission_kind) do nothing;
  v_inserted := found;
  v_dup := not v_inserted;

  v_board := private.v46_daily_board(p_uid, p_date, p_grant);
  return v_board || jsonb_build_object('submit', jsonb_build_object(
    'accepted', v_inserted, 'duplicate', v_dup,
    'correct', v_correct, 'explanation', v_explanation,
    'kind', v_kind, 'date', to_char(p_date, 'YYYY-MM-DD')));
end $$;

-- ---------------------------------------------------------------------------
-- 10) 공개 RPC — 오늘(KST) 날짜만 · auth.uid() 본인 명의로만 제출 (타인 위조 불가)
-- ---------------------------------------------------------------------------
create or replace function public.submit_daily_participation(p_kind text, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_today date := public.point_kst_today();
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 참여 미션을 할 수 있습니다.';
  end if;
  return private.v77_submit_participation(v_uid, v_today, btrim(coalesce(p_kind, '')), coalesce(p_payload, '{}'::jsonb), true);
end $$;

-- ---------------------------------------------------------------------------
-- 11) get_branch_public_feed 확장 — 수·목·금 참여 글(동료 인정·한 줄 노하우·이번 주 한마디)을 소식에 합친다
--     · 금액·민감 정보 0건 · 메시지 원문은 참여 payload 의 안전 필드만 사용
--     · 반환 컬럼은 기존과 동일(kind, user_id, full_name, avatar_id, event_date, title_name, message)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_branch_public_feed(p_limit integer DEFAULT 20)
 RETURNS TABLE(kind text, user_id uuid, full_name text, avatar_id text, event_date date, title_name text, message text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare
  rec record;
  v_latest date; v_month text; v_unlocked text[]; v_rep_id text; v_rep_name text;
  v_t_uids uuid[] := array[]::uuid[]; v_t_dates date[] := array[]::date[]; v_t_names text[] := array[]::text[];
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  for rec in select p.id from public.profiles p where p.status = 'approved' loop
    select max(r.report_date) into v_latest from public.daily_performance_reports r where r.author_id = rec.id;
    if v_latest is not null then
      v_month := to_char(v_latest, 'YYYY-MM');
      v_unlocked := coalesce(private.branch_member_titles(rec.id, v_month), array[]::text[]);
      select d.title_id, d.name into v_rep_id, v_rep_name from private.branch_title_defs() d
        where d.title_id = any(v_unlocked)
        order by case d.rarity when 'LEGEND' then 4 when 'EPIC' then 3 when 'RARE' then 2 else 1 end desc, d.ord asc
        limit 1;
      if v_rep_id is not null then
        v_t_uids := array_append(v_t_uids, rec.id);
        v_t_dates := array_append(v_t_dates, v_latest);
        v_t_names := array_append(v_t_names, v_rep_name);
      end if;
    end if;
  end loop;

  return query
  with day as (
    select r.author_id as uid, r.report_date as d, sum(coalesce(r.sales, 0))::integer as sales
    from public.daily_performance_reports r
    join public.profiles p on p.id = r.author_id and p.status = 'approved'
    group by r.author_id, r.report_date
  ),
  bigday as (
    select 'sales_3plus'::text as kind, d.uid, d.d as event_date, null::text as title_name, '하루 3건 이상 대박!'::text as message
    from day d where d.sales >= 3
  ),
  mon as (
    select distinct on (r.author_id, to_char(r.report_date, 'YYYY-MM'))
      r.author_id as uid, r.report_date as d, r.monthly_actual as ma, r.monthly_target as mt
    from public.daily_performance_reports r
    join public.profiles p on p.id = r.author_id and p.status = 'approved'
    where r.monthly_target is not null and r.monthly_target > 0 and r.monthly_actual is not null and r.monthly_actual >= r.monthly_target
    order by r.author_id, to_char(r.report_date, 'YYYY-MM'), r.report_date desc
  ),
  monthly as (
    select 'monthly_goal_hit'::text as kind, m.uid, m.d as event_date, null::text as title_name,
      ('월간 목표 ' || least(999, round(m.ma / m.mt * 100))::integer || '% 돌파!')::text as message
    from mon m
  ),
  titles as (
    select 'title_unlocked'::text as kind, u.uid, u.d as event_date, u.nm as title_name,
      ('''' || u.nm || ''' 칭호를 받았어요')::text as message
    from unnest(v_t_uids, v_t_dates, v_t_names) as u(uid, d, nm)
  ),
  part as (
    select
      case l.mission_kind when 'stamp' then 'peer_stamp' when 'knowhow' then 'knowhow' else 'weekly_mvp' end::text as kind,
      l.user_id as uid,
      l.mission_date as event_date,
      null::text as title_name,
      case l.mission_kind
        when 'stamp' then
          coalesce(nullif(l.payload->>'to_name', ''), '동료') || '님께 '
            || coalesce(nullif(l.payload->>'emoji', ''), '👏') || ' 응원을 보냈어요'
            || case when coalesce(l.payload->>'message', '') <> '' then ' — ' || (l.payload->>'message') else '' end
        when 'knowhow' then (l.payload->>'text')
        else (l.payload->>'text')
            || case when coalesce(l.payload->>'to_name', '') <> '' then ' — ' || (l.payload->>'to_name') || '님께 응원을 보내요' else '' end
      end::text as message
    from public.daily_participation_logs l
    join public.profiles p on p.id = l.user_id and p.status = 'approved'
    where l.mission_kind in ('stamp', 'knowhow', 'mvp')
  ),
  ev as (
    select * from bigday union all select * from monthly union all select * from titles union all select * from part
  )
  select ev.kind, ev.uid, coalesce(p.full_name, '팀원')::text, am.avatar_id, ev.event_date::date, ev.title_name, ev.message
  from ev
  join public.profiles p on p.id = ev.uid and p.status = 'approved'
  left join private.branch_avatar_map() am on am.uid = ev.uid
  order by ev.event_date desc,
           case ev.kind when 'sales_3plus' then 0 when 'monthly_goal_hit' then 1 when 'title_unlocked' then 3 else 2 end,
           ev.uid
  limit greatest(1, least(100, coalesce(p_limit, 20)));
end $function$;

revoke all on function public.get_branch_public_feed(integer) from public, anon;
grant execute on function public.get_branch_public_feed(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 12) 실행 권한 (authenticated 만 · private 은 외부 노출 차단)
-- ---------------------------------------------------------------------------
revoke all on function public.submit_daily_participation(text, jsonb) from public, anon;
grant execute on function public.submit_daily_participation(text, jsonb) to authenticated;
revoke all on function private.v77_participation_kind(date) from public, anon, authenticated;
revoke all on function private.v77_participation_spec(text) from public, anon, authenticated;
revoke all on function private.v77_weekday_label(date) from public, anon, authenticated;
revoke all on function private.v77_quiz_for(uuid, date) from public, anon, authenticated;
revoke all on function private.v77_participation_config(uuid, date, text, boolean, jsonb) from public, anon, authenticated;
revoke all on function private.v77_submit_participation(uuid, date, text, jsonb, boolean) from public, anon, authenticated;
revoke all on function private.compute_daily_missions(uuid, date) from public, anon, authenticated;
revoke all on function private.v46_daily_board(uuid, date, boolean) from public, anon, authenticated;

-- 참고: 튜토리얼(complete_tutorial_mission · claim_tutorial_mission)은 날짜 제한이 전혀 없다.
--       계정당 1회(user_id, mission_key) 멱등이라 신입이 언제 합류해도 8단계 + 400P · 💎110 을 1회 수령한다.

-- 끝. 적용 후 확인:
--   private.compute_daily_missions(uid,'2027-01-04') → 슬롯 1(50P·5💎) · 2(100P·10💎) · 3(참여 75P·10💎) · 4(50P·10💎) = 275P·35💎
--   public.get_my_daily_missions(null) → assignments + participation(월: pledge 프리셋 3개)
--   public.submit_daily_participation('pledge', '{"choice":0}') → 참여 로그 1행 + 보상함 75P·10💎 적립(1일 1회)
--   public.get_branch_public_feed(30) → 수(peer_stamp)·목(knowhow)·금(weekly_mvp) 참여 글 포함
-- ============================================================================
