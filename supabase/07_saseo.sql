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

-- 받아온 XML을 표에 넣기 (항목을 감싼 태그 이름을 몰라도 recom_title이 든 요소를 항목으로 봐요)
create or replace function private.saseo_ingest(dr int, doc text) returns int
language plpgsql as $$
declare x xml; it xml; n int := 0; err text; img text; yr text;
begin
  x := xmlparse(document doc);
  err := (xpath('//error/msg/text()', x))[1]::text;
  if err is not null then raise exception '국립중앙도서관 오류: %', err; end if;
  delete from public.saseo_books where dr_code = dr;
  for it in select unnest(xpath('//*[recom_title]', x)) loop
    n := n + 1;
    img := private.xml_field(it, 'recom_file_path');
    if img is not null and img !~ '^https?://' then img := 'https://www.nl.go.kr' || case when left(img, 1) = '/' then '' else '/' end || img; end if;
    yr := substring(coalesce(private.xml_field(it, 'publish_year'), '') from '\d{4}');
    insert into public.saseo_books (dr_code, rank, isbn, title, author, publisher, publish_year, cover, contents, recom_year, recom_month)
    values (dr, n,
      substring(coalesce(private.xml_field(it, 'recome_isbn'), private.xml_field(it, 'recom_isbn'), '') from '97[89]\d{10}'),
      private.xml_field(it, 'recom_title'),
      private.xml_field(it, 'recom_author'),
      private.xml_field(it, 'recom_publisher'),
      yr::int,
      img,
      left(regexp_replace(coalesce(private.xml_field(it, 'recom_contents'), ''), '<[^>]+>', '', 'g'), 600),
      nullif(substring(coalesce(private.xml_field(it, 'recom_year'), '') from '\d{4}'), '')::int,
      nullif(substring(coalesce(private.xml_field(it, 'recom_month'), '') from '\d{1,2}'), '')::int);
    exit when n >= 15;
  end loop;
  return n;
end $$;

-- 국립중앙도서관에서 받아오기 (분야 4개 × 최근 추천 15권)
create or replace function public.refresh_saseo() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare k text; url text; dr int; r extensions.http_response; total int := 0; cats int := 0; got int; msg text;
begin
  select value into k from private.app_secrets where name = 'nl_open_api_key';
  if k is null then
    insert into public.saseo_status (id, ok, message, updated_at) values (1, false, '인증키가 없어요', now())
      on conflict (id) do update set ok = false, message = excluded.message, updated_at = now();
    return '인증키가 없어요. private.app_secrets에 nl_open_api_key를 넣어주세요';
  end if;
  -- 해외에 있는 Supabase 서버에서 한국 서버로 연결하면 1초를 넘길 때가 있어서 기다리는 시간을 늘리고 한 번 더 시도해요
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '15000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '30000');
  begin
    foreach dr in array array[11, 6, 5, 4] loop
      url := 'https://www.nl.go.kr/NL/search/openApi/saseoApi.do?key=' || k ||
        '&startRowNumApi=1&endRowNumApi=15&drCode=' || dr ||
        '&start_date=' || to_char(now() - interval '2 years', 'YYYYMMDD') || '&end_date=' || to_char(now(), 'YYYYMMDD');
      begin
        select * into r from extensions.http_get(url);
      exception when others then
        select * into r from extensions.http_get(replace(url, 'https://www.', 'https://'));
      end;
      if r.status <> 200 then raise exception '국립중앙도서관 응답 오류 (HTTP %)', r.status; end if;
      got := private.saseo_ingest(dr, r.content);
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
