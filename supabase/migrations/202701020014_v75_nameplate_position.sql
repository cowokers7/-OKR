-- v75 (2027-01-02) — 로비 팀 이름 명패 꾹 눌러서(long-press) 드래그 위치 변경 + DB 저장 + 공개 로비 반영
--
-- 1) user_cosmetic_store.nameplate_x / nameplate_y numeric (DEFAULT NULL, CHECK 0 <= x,y <= 100)
--      · 명패 중심 가로/세로 퍼센트(%) — NULL 이면 v74 기본 위치(하단 도크 바로 위 중앙) 사용
--      · 한쪽만 NULL 인 반쪽 상태 금지 (쌍 CHECK)
-- 2) private.cosmetic_state_json — 응답에 nameplateX / nameplateY 포함 (본인 로비 복원 · get_my_cosmetics 자동 포함)
-- 3) public.set_nameplate_pos(p_x numeric, p_y numeric) — SECURITY DEFINER · 로그인 승인 본인만
--      · 둘 다 NULL 이면 기본 위치로 리셋
--      · 값이 있으면 0~100 서버 안전 클램프(소수 둘째 자리) · 한쪽만 NULL 이거나 NaN/Infinity 면 PT422 거부
-- 4) public.get_branch_public_roster() — nameplate jsonb { id, text, x, y } (타인 로비 publicMode 도 옮긴 위치 그대로)
--      · 금액·비밀·보유 목록 노출 0건 유지 (nameplate id/text/x/y 만)
-- 5) 표시 문구 정비 — private.v46_tutorial_spec 의 옛 '캐릭터 화면에서' 안내를 '로비에서'로 교체
--      (로비 버튼 라벨이 v73 에서 '캐릭터' → '보관함' 으로 바뀐 데 맞춘 안내 문구 · 점수/보상 값은 그대로)
-- 6) 불변 테이블 무변경: reward_inbox · point_ledger · title_earn_history · baseline_unlocked_titles
--      · shop_orders · daily_performance_reports · point_balances

-- 1. 위치 컬럼 + CHECK
alter table public.user_cosmetic_store add column if not exists nameplate_x numeric;
alter table public.user_cosmetic_store add column if not exists nameplate_y numeric;

alter table public.user_cosmetic_store drop constraint if exists user_cosmetic_store_nameplate_x_check;
alter table public.user_cosmetic_store add constraint user_cosmetic_store_nameplate_x_check
  check (nameplate_x is null or (nameplate_x >= 0 and nameplate_x <= 100));

alter table public.user_cosmetic_store drop constraint if exists user_cosmetic_store_nameplate_y_check;
alter table public.user_cosmetic_store add constraint user_cosmetic_store_nameplate_y_check
  check (nameplate_y is null or (nameplate_y >= 0 and nameplate_y <= 100));

alter table public.user_cosmetic_store drop constraint if exists user_cosmetic_store_nameplate_xy_pair_check;
alter table public.user_cosmetic_store add constraint user_cosmetic_store_nameplate_xy_pair_check
  check ((nameplate_x is null) = (nameplate_y is null));

-- 2. private.cosmetic_state_json — nameplateX / nameplateY 포함
create or replace function private.cosmetic_state_json(p_uid uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare
  r public.user_cosmetic_store;
  v_owned text[] := array[]::text[];
  v_equipped jsonb := '{}'::jsonb;
  v_skins jsonb := '{}'::jsonb;
  v_text text := '';
  v_nx numeric := null;
  v_ny numeric := null;
  v_migrated boolean := false;
  v_updated timestamptz;
  v_out text[];
begin
  select * into r from public.user_cosmetic_store where user_id = p_uid;
  if found then
    v_owned := coalesce(r.owned, array[]::text[]);
    v_equipped := coalesce(r.equipped, '{}'::jsonb);
    v_skins := coalesce(r.equipped_skins, '{}'::jsonb);
    v_text := coalesce(r.nameplate_text, '');
    -- v75: 명패 위치 — 두 좌표가 모두 0~100 이고 쌍으로 있을 때만 내려준다 (아니면 기본 위치 NULL)
    if r.nameplate_x is not null and r.nameplate_y is not null
       and r.nameplate_x >= 0 and r.nameplate_x <= 100
       and r.nameplate_y >= 0 and r.nameplate_y <= 100 then
      v_nx := round(r.nameplate_x, 2);
      v_ny := round(r.nameplate_y, 2);
    end if;
    v_migrated := coalesce(r.migrated_from_local, false);
    v_updated := r.updated_at;
  end if;
  select coalesce(array_agg(distinct x), array[]::text[]) into v_out
    from (
      select unnest(v_owned) x
      union select unnest(private.cosmetic_claimed_items(p_uid))
      union select jsonb_array_elements_text(
        coalesce((select jsonb_agg(v) from jsonb_each_text(v_equipped) e(k, v) join public.cosmetic_items ci on ci.id = e.v and ci.slot = e.k), '[]'::jsonb))
      union select jsonb_array_elements_text(
        coalesce((select jsonb_agg(v) from jsonb_each_text(v_skins) e(k, v) join public.cosmetic_items ci on ci.id = e.v and ci.slot = 'skin' and ci.species = e.k), '[]'::jsonb))
    ) u
   where x in (select id from public.cosmetic_items);
  return jsonb_build_object('owned', to_jsonb(v_out), 'equipped', v_equipped, 'equippedSkins', v_skins,
                            'nameplateText', v_text, 'nameplateX', v_nx, 'nameplateY', v_ny,
                            'migrated', v_migrated, 'updatedAt', v_updated);
end $function$;

-- 3. public.set_nameplate_pos — 명패 위치 저장/리셋 (본인 행만)
create or replace function public.set_nameplate_pos(p_x numeric default null, p_y numeric default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_x numeric := null;
  v_y numeric := null;
begin
  if v_uid is null or not public.is_approved() then
    raise exception '승인된 팀원만 명패 위치를 저장할 수 있습니다.';
  end if;
  if p_x is null and p_y is null then
    -- 둘 다 NULL = 기본 위치(하단 도크 바로 위 중앙)로 리셋
    v_x := null;
    v_y := null;
  elsif p_x is null or p_y is null then
    raise exception '명패 위치는 가로·세로를 함께 보내야 해요.' using errcode = 'PT422';
  else
    if p_x::text in ('NaN', 'Infinity', '-Infinity') or p_y::text in ('NaN', 'Infinity', '-Infinity') then
      raise exception '명패 위치 값이 올바르지 않아요.' using errcode = 'PT422';
    end if;
    -- 서버 안전 클램프 0~100 · 소수 둘째 자리 반올림
    v_x := round(greatest(0::numeric, least(100::numeric, p_x)), 2);
    v_y := round(greatest(0::numeric, least(100::numeric, p_y)), 2);
  end if;
  insert into public.user_cosmetic_store (user_id, nameplate_x, nameplate_y, updated_at)
  values (v_uid, v_x, v_y, now())
  on conflict (user_id) do update
    set nameplate_x = excluded.nameplate_x,
        nameplate_y = excluded.nameplate_y,
        updated_at = now();
  return private.cosmetic_state_json(v_uid) || jsonb_build_object('ok', true, 'nameplateX', v_x, 'nameplateY', v_y);
end $function$;

revoke all on function public.set_nameplate_pos(numeric, numeric) from public, anon;
grant execute on function public.set_nameplate_pos(numeric, numeric) to authenticated;

-- 4. get_branch_public_roster — nameplate jsonb { id, text, x, y }
create or replace function public.get_branch_public_roster()
returns table(user_id uuid, full_name text, team_id uuid, team_name text, avatar_id text, equipped_items jsonb, ovr integer, stats_6 jsonb, representative_title_id text, unlocked_title_ids text[], season_level integer, season_xp integer, top_stat text, report_month text, nameplate jsonb)
language plpgsql
stable security definer
set search_path to 'public', 'private'
as $function$
declare
  rec record;
  v_month text; v_from date; v_to date;
  v_ovr integer; v_stats integer[];
  v_unlocked text[]; v_rep text;
  v_lv integer; v_xp integer;
  v_np_id text; v_np_text text; v_np_x numeric; v_np_y numeric;
begin
  if not public.is_approved() then
    raise exception '승인된 팀원만 조회할 수 있습니다.';
  end if;
  for rec in
    select p.id, coalesce(p.full_name, '팀원') as fname, p.team_id, t.name as tname, am.avatar_id as av
    from public.profiles p
    left join public.teams t on t.id = p.team_id
    left join private.branch_avatar_map() am on am.uid = p.id
    where p.status = 'approved'
    order by t.name nulls last, p.full_name nulls last, p.id
  loop
    select to_char(max(report_date), 'YYYY-MM') into v_month from public.daily_performance_reports where author_id = rec.id;
    if v_month is null then v_month := to_char((now() at time zone 'Asia/Seoul'), 'YYYY-MM'); end if;
    v_from := (v_month || '-01')::date;
    v_to := (v_from + interval '1 month - 1 day')::date;
    select s.ovr, s.stats into v_ovr, v_stats from private.branch_stats6(rec.id, v_from, v_to, false) s;
    v_unlocked := coalesce(private.branch_member_titles(rec.id, v_month), array[]::text[]);
    select d.title_id into v_rep from private.branch_title_defs() d
      where d.title_id = any(v_unlocked)
      order by case d.rarity when 'LEGEND' then 4 when 'EPIC' then 3 when 'RARE' then 2 else 1 end desc, d.ord asc
      limit 1;
    select s.level, s.xp into v_lv, v_xp from private.branch_season(rec.id) s;
    -- v74/v75: 공개 로비 명패 — 장착 중인 명패 디자인 id + 직접 기입 문구 + 옮겨 둔 위치(x,y %)만 노출
    v_np_id := null; v_np_text := ''; v_np_x := null; v_np_y := null;
    select s.equipped ->> 'nameplate', coalesce(s.nameplate_text, ''), s.nameplate_x, s.nameplate_y
      into v_np_id, v_np_text, v_np_x, v_np_y
      from public.user_cosmetic_store s where s.user_id = rec.id;
    if v_np_id is null or not exists (
      select 1 from public.cosmetic_items ci where ci.id = v_np_id and ci.slot = 'nameplate' and ci.active
    ) then
      v_np_id := 'np_white_acrylic';
    end if;
    if char_length(coalesce(v_np_text, '')) > 12 or coalesce(v_np_text, '') ~ E'[\\r\\n\\t]' then
      v_np_text := '';
    end if;
    if v_np_x is null or v_np_y is null
       or v_np_x < 0 or v_np_x > 100 or v_np_y < 0 or v_np_y > 100 then
      v_np_x := null; v_np_y := null;
    else
      v_np_x := round(v_np_x, 2); v_np_y := round(v_np_y, 2);
    end if;
    user_id := rec.id;
    full_name := rec.fname;
    team_id := rec.team_id;
    team_name := rec.tname;
    avatar_id := rec.av;
    equipped_items := '{}'::jsonb;
    ovr := v_ovr;
    stats_6 := to_jsonb(v_stats);
    representative_title_id := v_rep;
    unlocked_title_ids := v_unlocked;
    season_level := coalesce(v_lv, 1);
    season_xp := coalesce(v_xp, 0);
    top_stat := private.branch_top_stat(rec.id);
    report_month := v_month;
    nameplate := jsonb_build_object('id', v_np_id, 'text', coalesce(v_np_text, ''), 'x', v_np_x, 'y', v_np_y);
    return next;
  end loop;
end $function$;

revoke all on function public.get_branch_public_roster() from public, anon;
grant execute on function public.get_branch_public_roster() to authenticated;

-- 5. private.v46_tutorial_spec — 표시 문구만 정비 ('캐릭터 화면에서' → '로비에서')
create or replace function private.v46_tutorial_spec(p_key text)
returns table(mission_key text, points integer, diamonds integer, title text, description text, icon text)
language sql
immutable
as $function$
  select * from (values
    ('tut_character',   50,  5, '캐릭터 360° 돌려보기',            '로비에서 내 캐릭터를 좌우로 돌려 보세요',                        'unlock'),
    ('tut_goal',        50,  5, '목표 열어 O1 보드 확인',          '목표 화면에서 우리 지점 O1 목표와 팀원 보드를 확인해 보세요',     'target'),
    ('tut_reward_box',  50, 25, '보상함 열어 첫 보상 확인',        '보상함을 열어 오늘 받을 보상을 확인해 보세요',                    'gift'),
    ('tut_stats',       50,  5, '스탯 열어 강점·보완 팁 확인',     '로비에서 스탯을 열어 강점과 보완 팁을 확인해 보세요',             'bolt'),
    ('tut_store',       50,  5, '스토어 구경 · 포인트·다이아 확인', '스토어에서 포인트와 다이아로 받을 수 있는 보상을 둘러보세요',     'coin'),
    ('tut_titles',      50,  5, '도감 열어 다음 칭호 1개 확인',    '칭호 도감을 열어 다음에 받을 칭호를 확인해 보세요',               'trophy'),
    ('tut_quotes',      50,  5, '로비 말풍선 3번 탭해 팁 보기',    '로비 말풍선을 세 번 탭해 오늘의 팁을 확인해 보세요',              'sparkle'),
    ('tut_upload',      50,  5, '+ 일지 창 열어 작성법 미리 보기', '+ 일지 버튼을 눌러 업무일지 작성 창을 열어 보세요',              'check'),
    ('tut_all_clear',    0, 50, '튜토리얼 올클리어 보너스',        '8개 튜토리얼을 모두 완료하면 자동으로 쌓여요',                    'diamond')
  ) as t(mission_key, points, diamonds, title, description, icon)
  where t.mission_key = p_key;
$function$;
