-- 꽂다 · 7단계: 홈 '사서 추천' (국립중앙도서관 사서추천도서 Open API)
-- 국립중앙도서관 API는 브라우저에서 바로 부를 수 없어서(CORS), Supabase 서버가 하루 한 번 받아와 저장해요.
--
-- 1) 이 파일 전체를 SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 2) 아래처럼 인증키를 넣고 바로 한 번 받아오세요. (키는 채팅이 아니라 SQL Editor에서만 넣으세요)
--      insert into private.app_secrets(name, value) values ('nl_open_api_key', '여기에_인증키')
--        on conflict (name) do update set value = excluded.value;
--      select public.refresh_saseo();
--    결과가 '분야 4개 · 책 n권'이면 성공이에요. 오류 문구가 나오면 그대로 알려주세요.

create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

-- 인증키 보관: private 스키마는 앱(anon/authenticated)에서 보이지 않아요
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_secrets (name text primary key, value text not null);

create table if not exists public.saseo_books (
  dr_code int not null,             -- 11 문학 · 6 인문과학 · 5 사회과학 · 4 자연과학
  rank int not null,
  isbn text,
  title text not null,
  author text,
  publisher text,
  publish_year int,
  cover text,
  contents text,
  recom_year int,
  recom_month int,
  updated_at timestamptz not null default now(),
  primary key (dr_code, rank)
);
create table if not exists public.saseo_status (
  id int primary key default 1 check (id = 1),
  ok boolean not null,
  message text,
  updated_at timestamptz not null default now()
);
alter table public.saseo_books enable row level security;
alter table public.saseo_status enable row level security;
drop policy if exists "saseo read" on public.saseo_books;
create policy "saseo read" on public.saseo_books for select to anon, authenticated using (true);
drop policy if exists "saseo status read" on public.saseo_status;
create policy "saseo status read" on public.saseo_status for select to anon, authenticated using (true);
grant select on public.saseo_books, public.saseo_status to anon, authenticated;

-- XML의 한 항목에서 필드 하나 꺼내기 (CDATA·이스케이프 처리)
create or replace function private.xml_field(it xml, name text) returns text
language sql immutable as $$
  select nullif(trim(case when v ~ '^\s*<!\[CDATA\['
      then regexp_replace(regexp_replace(v, '^\s*<!\[CDATA\[', ''), '\]\]>\s*$', '')
      else replace(replace(replace(replace(replace(v, '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&#39;', ''''), '&amp;', '&') end), '')
  from (select string_agg(t::text, '') as v from unnest(xpath('/*/' || name || '/node()', it)) as t) s
$$;

-- 받아온 XML을 표에 넣기: 실제 응답은 <item> 안에 recomtitle · recomauthor · recomisbn · recomfilepath · recomcontens ·
-- publishYear · recomYear · recomMonth 같은 이름으로 와요(안내 문서의 recom_title 표기와 달라서 둘 다 읽어요).
-- 항목이 하나도 없으면 기존 목록을 지우지 않고 0을 돌려줘요. 최신 추천순으로 15권만 남겨요.
create or replace function private.saseo_text(v text) returns text language sql immutable as $$
  select nullif(trim(regexp_replace(
    replace(replace(replace(replace(replace(replace(
      regexp_replace(regexp_replace(coalesce(v, ''), '<br\s*/?>', ' ', 'gi'), '<[^>]+>', '', 'g'),
      '&nbsp;', ' '), '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&#39;', ''''), '&amp;', '&'),
    '\s+', ' ', 'g')), '')
$$;
create or replace function private.saseo_ingest(dr int, doc text) returns int
language plpgsql as $$
declare x xml; err text; n int;
begin
  x := xmlparse(document doc);
  err := (xpath('//error/msg/text()', x))[1]::text;
  if err is not null then raise exception '국립중앙도서관 오류: %', err; end if;
  drop table if exists _saseo_tmp;
  create temp table _saseo_tmp (no numeric, isbn text, title text, author text, publisher text, py int, cover text, contents text, ry int, rm int) on commit drop;
  truncate _saseo_tmp;
  insert into _saseo_tmp
  select nullif(substring(coalesce(private.xml_field(it, 'recomNo'), private.xml_field(it, 'recom_no'), '') from '\d+'), '')::numeric,   -- 최근 추천번호는 20자리라 numeric
    substring(coalesce(private.xml_field(it, 'recomisbn'), private.xml_field(it, 'recome_isbn'), private.xml_field(it, 'recom_isbn'), '') from '97[89]\d{10}'),
    private.saseo_text(coalesce(private.xml_field(it, 'recomtitle'), private.xml_field(it, 'recom_title'))),
    private.saseo_text(coalesce(private.xml_field(it, 'recomauthor'), private.xml_field(it, 'recom_author'))),
    private.saseo_text(coalesce(private.xml_field(it, 'recompublisher'), private.xml_field(it, 'recom_publisher'))),
    nullif(substring(coalesce(private.xml_field(it, 'publishYear'), private.xml_field(it, 'publish_year'), '') from '\d{4}'), '')::int,
    nullif(coalesce(private.xml_field(it, 'recomfilepath'), private.xml_field(it, 'recom_file_path'), ''), ''),
    left(private.saseo_text(coalesce(private.xml_field(it, 'recomcontens'), private.xml_field(it, 'recomcontents'), private.xml_field(it, 'recom_contents'))), 600),
    nullif(substring(coalesce(private.xml_field(it, 'recomYear'), private.xml_field(it, 'recom_year'), '') from '\d{4}'), '')::int,
    nullif(substring(coalesce(private.xml_field(it, 'recomMonth'), private.xml_field(it, 'recom_month'), '') from '\d{1,2}'), '')::int
  from unnest(xpath('//*[recomtitle or recom_title]', x)) as it;
  delete from _saseo_tmp where title is null;
  if not exists (select 1 from _saseo_tmp) then return 0; end if;
  delete from public.saseo_books where dr_code = dr;
  insert into public.saseo_books (dr_code, rank, isbn, title, author, publisher, publish_year, cover, contents, recom_year, recom_month)
  select dr, row_number() over (order by ry desc nulls last, rm desc nulls last, no desc nulls last), isbn, title, author, publisher, py,
    case when cover is null then null
         when cover ~* '^https?://' then regexp_replace(cover, '^http://', 'https://')
         else 'https://www.nl.go.kr' || case when left(cover, 1) = '/' then '' else '/' end || cover end,
    contents, ry, rm
  from (select * from _saseo_tmp order by ry desc nulls last, rm desc nulls last, no desc nulls last limit 15) t;
  get diagnostics n = row_count;
  return n;
end $$;

-- 국립중앙도서관에서 받아오기 (분야 4개 × 최근 추천 15권)
create or replace function public.refresh_saseo() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare k text; url text; dr int; yrs int; r extensions.http_response; total int := 0; cats int := 0; got int; msg text;
begin
  select value into k from private.app_secrets where name = 'nl_open_api_key';
  if k is null then
    insert into public.saseo_status (id, ok, message, updated_at) values (1, false, '인증키가 없어요', now())
      on conflict (id) do update set ok = false, message = excluded.message, updated_at = now();
    return '인증키가 없어요. private.app_secrets에 nl_open_api_key를 넣어주세요';
  end if;
  -- 해외에 있는 Supabase 서버에서 한국 서버로 연결하면 1초를 넘길 때가 있어서 기다리는 시간을 늘리고 한 번 더 시도해요
  perform set_config('client_min_messages', 'warning', true);
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '15000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '30000');
  begin
    foreach dr in array array[11, 6, 5, 4] loop
      got := 0;
      foreach yrs in array array[1, 3, 0] loop   -- 최근 1년 → 3년 → 날짜 없이(최대 100권 중 최신순)
        url := 'https://www.nl.go.kr/NL/search/openApi/saseoApi.do?key=' || k || '&drCode=' || dr ||
          case when yrs > 0 then '&startRowNumApi=1&endRowNumApi=40&start_date=' || to_char(now() - make_interval(years => yrs), 'YYYYMMDD') || '&end_date=' || to_char(now(), 'YYYYMMDD')
               else '&startRowNumApi=1&endRowNumApi=100' end;
        begin
          select * into r from extensions.http_get(url);
        exception when others then
          select * into r from extensions.http_get(replace(url, 'https://www.', 'https://'));
        end;
        if r.status <> 200 then raise exception '국립중앙도서관 응답 오류 (HTTP %)', r.status; end if;
        got := private.saseo_ingest(dr, r.content);
        exit when got > 0;
      end loop;
      total := total + got; if got > 0 then cats := cats + 1; end if;
    end loop;
    msg := format('분야 %s개 · 책 %s권', cats, total);
    insert into public.saseo_status (id, ok, message, updated_at) values (1, total > 0, msg, now())
      on conflict (id) do update set ok = excluded.ok, message = excluded.message, updated_at = now();
    return msg;
  exception when others then   -- 실패하면 이전 목록은 그대로 둬요
    insert into public.saseo_status (id, ok, message, updated_at) values (1, false, sqlerrm, now())
      on conflict (id) do update set ok = false, message = excluded.message, updated_at = now();
    return '실패: ' || sqlerrm;
  end;
end $$;
revoke all on function public.refresh_saseo() from public, anon, authenticated;
revoke all on function private.saseo_ingest(int, text) from public, anon, authenticated;

-- 매일 새벽 3시 17분(한국 시간)에 자동으로 받아와요
select cron.schedule('kkotda-saseo-daily', '17 18 * * *', $$select public.refresh_saseo()$$);
