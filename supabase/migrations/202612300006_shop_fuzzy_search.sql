-- ============================================================================
-- 202612300006_shop_fuzzy_search.sql
-- 샵 '쿠팡급' 검색: 한국어 동의어·연관어 확장 + 오타 허용(pg_trgm) + 한 번에 전체 건수
-- - 멱등(여러 번 실행해도 안전) · 데이터/컬럼 삭제 없음 · shop_items.image_url 를 건드리지 않는다.
-- - 202612300005_shop_shipping_and_scale.sql(category·delivery_type·pg_trgm GIN) 적용 DB 전제.
--
-- 구성
--   1) pg_trgm 확장 확인
--   2) public.hangul_jamo(text)         : 한글 음절을 자모(ㄱㅏㅁ)로 풀어 쓴다
--      ※ 음절 단위 pg_trgm 은 한글에서 너무 성기게 잡힌다.
--         예) similarity('스텐리','스탠리')=0.14(놓침), word_similarity('에어렙','목 쿠션 에어…')=0.50(과탐).
--         자모로 풀면 '스탠리'↔'스텐리'=0.67, '에어랩'↔'에어렙'=0.67, '에어'↔'에어렙'=0.40 로 갈린다.
--   3) public.shop_search_synonyms(text): 실사용 동의어/연관어 확장 사전(21그룹)
--   4) public.search_shop_items(...)    : 검색 RPC — items(jsonb) + total_count(bigint)
--        1순위 정확 부분일치(이름·설명·카테고리) → 2순위 동의어 확장 → 3순위 오타(pg_trgm)
--   5) authenticated 실행 권한 + PostgREST 스키마 캐시 갱신
-- ============================================================================

create extension if not exists pg_trgm;
create extension if not exists fuzzystrmatch;

-- ----------------------------------------------------------------------------
-- 1. 한글 자모 분해 (음절 U+AC00~U+D7A3 → 초성·중성·종성)
--    한글이 아닌 문자(영문·숫자·공백·기호)는 그대로 둔다.
-- ----------------------------------------------------------------------------
create or replace function public.hangul_jamo(p_text text)
returns text
language sql
immutable
set search_path = public
as $$
  select coalesce(string_agg(
    case
      when ascii(ch) between 44032 and 55203 then
        substr('ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', ((ascii(ch) - 44032) / 588)::int + 1, 1) ||
        substr('ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', (((ascii(ch) - 44032) % 588) / 28)::int + 1, 1) ||
        case when ((ascii(ch) - 44032) % 28) = 0 then ''
             else substr('ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ', ((ascii(ch) - 44032) % 28)::int, 1)
        end
      else ch
    end, '' order by ord))
  from regexp_split_to_table(lower(coalesce(p_text, '')), '') with ordinality as t(ch, ord)
$$;

comment on function public.hangul_jamo(text) is
  '한글 음절을 자모로 분해한다(오타 허용 pg_trgm 검색용). 한글이 아닌 문자는 그대로 둔다.';

-- ----------------------------------------------------------------------------
-- 2. 한국어 실사용 동의어/연관어 확장 사전
--    검색어의 토큰(공백·기호로 분리, 소문자)이 왼쪽 키와 같으면 오른쪽 상품 키워드들을 돌려준다.
--    (토큰이 아닌 부분 문자열로는 키를 맞추지 않는다 — '선물'이 '물' 그룹에 걸리지 않게)
--    반환값은 소문자·공백 제거 형태로 정규화해서 돌려준다.
-- ----------------------------------------------------------------------------
create or replace function public.shop_search_synonyms(p_query text)
returns text[]
language sql
immutable
set search_path = public
as $$
  with t as (
    select lower(btrim(coalesce(p_query, ''))) as q,
           regexp_split_to_array(lower(btrim(coalesce(p_query, ''))), '[^0-9a-z가-힣]+') as toks
  ), g(keys, terms) as (
    values
      (array['생수','물','워터'], array['생수','삼다수','백산수','아이시스','탐사수']),
      (array['커피','아아','아메','카페인'], array['아메리카노','카누','맥심','원두','캡슐','콜드브루','드립백','이디야','스타벅스','컴포즈','메가','빽다방','일리','테라로사','네스프레소']),
      (array['이어폰','헤드폰','헤드셋','음향','블루투스'], array['에어팟','버즈','QCY','소니','보스','헤드폰','헤드셋','스피커','마샬','JBL']),
      (array['충전기','배터리','케이블','충전'], array['충전','보조배터리','C타입','맥세이프','앤커','벨킨','아트뮤','샤오미']),
      (array['텀블러','보온병','물병'], array['텀블러','보온병','스탠리','써모스','락앤락','머그']),
      (array['운동화','신발','러닝화','스니커즈'], array['나이키','뉴발란스','아디다스','에어포스','페가수스','삼바','러닝화','스니커즈']),
      (array['영양제','비타민','건강'], array['비타민','유산균','락토핏','오메가','밀크씨슬','루테인','마그네슘','홍삼','정관장','오쏘몰','센트룸','얼라이브','고려은단']),
      (array['단백질','프로틴','헬스','닭가슴살'], array['단백질','프로틴','마이프로틴','신타','셀렉스','하이뮨','닭가슴살','아임닭','맛있닭']),
      (array['청소기','청소'], array['청소기','다이슨','로보락','코드제로','오아','테이프 클리너','돌돌이']),
      (array['라면','컵라면','야식'], array['라면','신라면','진라면','불닭','짜파게티','비빔면','사발면','컵누들','짬뽕','짜장']),
      (array['과자','간식','초코','젤리','사탕'], array['과자','초코파이','몽쉘','포카칩','새우깡','홈런볼','빅파이','빈츠','하리보','젤리','멘토스','이클립스','목캔디','웨하스','프링글스','꼬북칩','버터쿠키','견과','아몬드']),
      (array['가방','백팩','캐리어','여행'], array['백팩','캐리어','가방','힙색','에코백','노스페이스','투미','쌤소나이트','샘소나이트','내셔널지오그래픽','살로몬']),
      (array['드라이기','드라이어','고데기','헤어','미용'], array['드라이기','드라이어','에어랩','슈퍼소닉','매직기','다이슨','JMW','유닉스','샴푸','수분크림','에센스','쿠션']),
      (array['워치','시계','스마트워치'], array['애플워치','갤럭시 워치','가민','지샥','워치','시계']),
      (array['게임','게임기','콘솔'], array['닌텐도','스위치','플레이스테이션','PS5']),
      (array['노트북','컴퓨터','태블릿','아이패드','모니터','티비','TV'], array['노트북','그램','맥미니','아이패드','갤럭시 탭','모니터','오디세이','스마트TV','스탠바이미','무빙스타일','SSD','외장하드']),
      (array['추위','방한','겨울','따뜻','핫팩'], array['핫팩','손난로','발열','기모','넥워머','장갑','귀마개','히터','전기매트','플리스']),
      (array['우산','비','장마','우의'], array['우산','장우산','우양산','우의','레인커버','방수']),
      (array['마사지','피로','안마'], array['마사지','테라건','클럭','제스파','풀리오','세라젬','안마의자','휴족시간','파스','동전파스']),
      (array['향수','코롱','화장품','스킨'], array['조말론','딥티크','향수','코롱','설화수','SK-II','라네즈','닥터지','헤라','핸드크림','립밤']),
      (array['금','골드','골드바','선물'], array['골드바','순금','24K','홍삼','몽블랑','지갑'])
  )
  select coalesce(array_agg(distinct replace(lower(x.term), ' ', '')), '{}'::text[])
  from g
  cross join t
  cross join lateral unnest(g.terms) as x(term)
  where exists (
          select 1 from unnest(g.keys) k
           where k = any(t.toks) or k = replace(t.q, ' ', '')
        )
    and replace(lower(x.term), ' ', '') <> ''
$$;

comment on function public.shop_search_synonyms(text) is
  '샵 검색어의 실사용 동의어/연관어 확장(소문자·공백 제거 키워드 배열).';

-- ----------------------------------------------------------------------------
-- 3. 검색 RPC
--    public.search_shop_items(
--      p_query text default null, p_category text default null,
--      p_sort text default 'price_asc', p_affordable_only boolean default false,
--      p_max_price int default null, p_limit int default 20, p_offset int default 0
--    ) → table(items jsonb, total_count bigint)
--
--    p_sort: 'price_asc'(낮은 가격순·동률은 유사도순) | 'price_desc'(높은 가격순·동률은 유사도순)
--          | 'relevance'(정확 일치 → 유사도 → 낮은 가격) | 'default'/'browse'(검색어 없으면 진열순)
--          | 'new'(최신순)  · 그 밖의 값은 'price_asc' 로 처리
--    p_category: null/''/'전체' → 전체, 그 밖에는 category = p_category
--    p_affordable_only: 품절(stock<=0) 제외 · p_max_price 가 있으면 price <= p_max_price
-- ----------------------------------------------------------------------------
create or replace function public.search_shop_items(
  p_query text default null,
  p_category text default null,
  p_sort text default 'price_asc',
  p_affordable_only boolean default false,
  p_max_price int default null,
  p_limit int default 20,
  p_offset int default 0
)
returns table (items jsonb, total_count bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_q text := lower(btrim(coalesce(p_query, '')));
  v_qc text;
  v_qjc text;
  v_toks text[] := '{}'::text[];
  v_syn text[] := '{}'::text[];
  v_syn_key boolean := false;
  v_has_hangul boolean := false;
  v_typo_max int := 1;
  v_cat text := nullif(btrim(coalesce(p_category, '')), '');
  v_mode text := lower(btrim(coalesce(p_sort, 'price_asc')));
  v_limit int := greatest(1, least(100, coalesce(p_limit, 20)));
  v_offset int := greatest(0, coalesce(p_offset, 0));
begin
  if v_cat in ('전체', 'all', 'ALL') then
    v_cat := null;
  end if;

  if v_q = '' then
    v_q := null;
  end if;

  if v_mode in ('low', 'price_asc', 'asc', 'price-asc') then
    v_mode := 'price_asc';
  elsif v_mode in ('high', 'price_desc', 'desc', 'price-desc') then
    v_mode := 'price_desc';
  elsif v_mode in ('relevance', 'best', 'match', 'score') then
    v_mode := 'relevance';
  elsif v_mode in ('default', 'browse', 'sort', '') then
    v_mode := case when v_q is null then 'browse' else 'relevance' end;
  elsif v_mode in ('new', 'latest', 'recent', 'created') then
    v_mode := 'new';
  else
    v_mode := 'price_asc';
  end if;

  if v_q is not null then
    v_qc := replace(v_q, ' ', '');
    v_qjc := replace(public.hangul_jamo(v_q), ' ', '');
    select coalesce(array_agg(x), '{}'::text[]) into v_toks
      from unnest(regexp_split_to_array(v_q, '[^0-9a-z가-힣]+')) as x
     where char_length(x) >= 1;
    v_syn := coalesce(public.shop_search_synonyms(v_q), '{}'::text[]);
    v_syn_key := coalesce(array_length(v_syn, 1), 0) > 0;
    v_has_hangul := v_q ~ '[가-힣]';
    v_typo_max := case when char_length(v_qjc) >= 13 then 2 else 1 end;
  end if;

  return query
  with base as (
    select si.id, si.name, si.description, si.price, si.stock, si.sold_count, si.image_url,
           si.active, si.sort_order, si.created_by, si.created_at, si.updated_at,
           si.category, si.delivery_type,
           replace(lower(si.name), ' ', '') as name_norm,
           replace(lower(coalesce(si.name, '') || ' ' || coalesce(si.description, '') || ' ' || coalesce(si.category, '')), ' ', '') as hay_norm
    from public.shop_items si
    where si.active = true
      and (v_cat is null or si.category = v_cat)
      and (not coalesce(p_affordable_only, false) or si.stock is null or si.stock > 0)
      and (p_max_price is null or si.price <= p_max_price)
  ), flagged as (
    select b0.*,
      -- 오타 거리: 상품명 토큰(자모) 중 질의(자모·공백 제거)와 가장 가까운 편집거리
      tk.d as tok_dist,
      exists (select 1 from unnest(v_syn) s where position(s in b0.name_norm) > 0) as syn_name,
      exists (select 1 from unnest(v_syn) s where position(s in b0.hay_norm) > 0) as syn_hay,
      (coalesce(array_length(v_toks, 1), 0) > 1
        and (select bool_and(position(t in b0.name_norm) > 0) from unnest(v_toks) t)) as all_name,
      (coalesce(array_length(v_toks, 1), 0) > 1
        and (select bool_and(position(t in b0.hay_norm) > 0) from unnest(v_toks) t)) as all_hay
    from base b0
    cross join lateral (
      select min(levenshtein(public.hangul_jamo(x.tok), v_qjc)) as d
      from regexp_split_to_table(lower(b0.name), '[^0-9a-z가-힣]+') as x(tok)
      where v_q is not null and char_length(x.tok) >= 2
    ) tk
  ), scored as (
    select f.*,
      ((v_q is not null) and (
           similarity(lower(f.name), v_q) >= 0.18
        or similarity(f.name_norm, v_qc) >= 0.22
        or (not v_has_hangul and word_similarity(v_q, lower(f.name)) >= 0.35)
        or (v_has_hangul and f.tok_dist is not null and f.tok_dist <= v_typo_max)
      )) as typo
    from flagged f
  ), matched as (
    select s.*,
      case
        when v_q is null then 0
        when s.name_norm = v_qc then 100
        when left(s.name_norm, length(v_qc)) = v_qc then 95
        when v_syn_key and s.syn_name then 88
        when position(v_qc in s.name_norm) > 0 then 85
        when s.all_name then 82
        when v_syn_key and s.syn_hay then 78
        when s.all_hay then 73
        when position(v_qc in s.hay_norm) > 0 then 70
        when s.syn_name then 60
        when s.syn_hay then 50
        when s.typo then 30
        else 10
      end as rank,
      case when v_q is null then 0::real else greatest(
        similarity(lower(s.name), v_q),
        similarity(s.name_norm, v_qc),
        coalesce(1.0 - s.tok_dist::numeric / greatest(1, char_length(v_qjc)), 0)::real
      ) end as sim
    from scored s
    where v_q is null
       or position(v_qc in s.name_norm) > 0
       or position(v_qc in s.hay_norm) > 0
       or s.all_name
       or s.all_hay
       or s.syn_hay
       or s.typo
  ), numbered as (
    select m.*,
      row_number() over (
        order by
          case when v_mode = 'price_asc' then m.price end asc nulls last,
          case when v_mode = 'price_desc' then m.price end desc nulls last,
          case when v_mode = 'relevance' then m.rank end desc nulls last,
          case when v_mode = 'new' then m.created_at end desc nulls last,
          case when v_mode in ('relevance', 'price_asc', 'price_desc', 'new') then m.sim end desc nulls last,
          case when v_mode = 'browse' then m.sort_order end asc nulls last,
          case when v_mode = 'browse' then m.created_at end desc nulls last,
          case when v_mode in ('relevance', 'new') then m.price end asc nulls last,
          m.id asc
      ) as rn
    from matched m
  ), total as (
    select count(*)::bigint as cnt from matched
  )
  select
    coalesce((
      select jsonb_agg(
               to_jsonb(p) - 'rank' - 'sim' - 'rn' - 'name_norm' - 'hay_norm' - 'typo' - 'tok_dist' - 'syn_name' - 'syn_hay' - 'all_name' - 'all_hay'
               order by p.rn
             )
      from numbered p
      where p.rn > v_offset
        and p.rn <= v_offset + v_limit
    ), '[]'::jsonb),
    (select cnt from total);
end $$;

comment on function public.search_shop_items(text, text, text, boolean, int, int, int) is
  '샵 상품 검색 RPC — 정확 부분일치 → 한국어 동의어 확장 → pg_trgm 오타 허용. items(jsonb)+total_count 반환.';

revoke all on function public.search_shop_items(text, text, text, boolean, int, int, int) from public, anon;
grant execute on function public.search_shop_items(text, text, text, boolean, int, int, int) to authenticated;

notify pgrst, 'reload schema';
