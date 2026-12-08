-- 꽂다 · 9단계: 키 없이 누구나 정확한 책 정보 (서버가 국립중앙도서관 · 카카오를 대신 조회)
-- 07_saseo.sql(인증키 저장 공간 · http 확장)을 실행한 뒤, 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
--
-- 국립중앙도서관 서지정보는 사서 추천 때 넣은 키를 그대로 써요(따로 넣은 nl_seoji_key가 있으면 그걸 써요).
-- 카카오 책 검색까지 서버에서 하려면 카카오 REST API 키를 한 번 넣어 주세요. (키는 채팅이 아니라 SQL Editor에서만)
--      insert into private.app_secrets(name, value) values ('kakao_rest_key', '여기에_REST_API_키')
--        on conflict (name) do update set value = excluded.value;
-- 확인:  select public.lookup_status();   →  {"nl": true, "kakao": true} 이면 둘 다 켜졌어요.
--        select public.book_info('9788936434120');   →  nl · kakao 에 책 정보가 보이면 성공이에요.

-- 한 번 찾은 책은 기억해 둬요 (찾은 책 30일, 못 찾은 책 3일)
create table if not exists private.book_cache (
  isbn text primary key,
  nl jsonb,
  kakao jsonb,
  fetched_at timestamptz not null default now()
);
-- 너무 많이 부르지 않게 1분에 몇 번까지만 바깥 API를 불러요
create table if not exists private.api_calls (at timestamptz not null default now(), kind text not null);
create index if not exists api_calls_at on private.api_calls (at);

create or replace function private.rate_ok(p_kind text, per_min int) returns boolean
language plpgsql as $$
begin
  delete from private.api_calls where at < now() - interval '10 minutes';
  if (select count(*) from private.api_calls where kind = p_kind and at > now() - interval '1 minute') >= per_min then return false; end if;
  insert into private.api_calls (kind) values (p_kind);
  return true;
end $$;

create or replace function private.kakao_get(path text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k text; r extensions.http_response;
begin
  select value into k from private.app_secrets where name = 'kakao_rest_key';
  if k is null then return null; end if;
  select * into r from extensions.http(('GET', 'https://dapi.kakao.com' || path,
    array[extensions.http_header('Authorization', 'KakaoAK ' || k)], null, null)::extensions.http_request);
  if r.status <> 200 then return jsonb_build_object('error', r.status); end if;
  return r.content::jsonb;
end $$;

create or replace function public.lookup_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'nl', exists (select 1 from private.app_secrets where name in ('nl_seoji_key', 'nl_open_api_key')),
    'kakao', exists (select 1 from private.app_secrets where name = 'kakao_rest_key'))
$$;

-- ISBN 하나의 책 정보: { nl: 국립중앙도서관 docs[0], kakao: 카카오 documents[0] }
create or replace function public.book_info(p_isbn text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare c record; k text; r extensions.http_response; j jsonb; nl jsonb; ka jsonb;
begin
  if p_isbn !~ '^97[89]\d{10}$' then return null; end if;
  select * into c from private.book_cache where isbn = p_isbn;
  if found and c.fetched_at > now() - (case when c.nl is null and c.kakao is null then interval '3 days' else interval '30 days' end) then
    return jsonb_build_object('nl', c.nl, 'kakao', c.kakao, 'cached', true);
  end if;
  if not private.rate_ok('isbn', 120) then return null; end if;
  perform set_config('client_min_messages', 'warning', true);
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '8000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '12000');
  select value into k from private.app_secrets where name = 'nl_seoji_key';
  if k is null then select value into k from private.app_secrets where name = 'nl_open_api_key'; end if;
  if k is not null then
    begin
      select * into r from extensions.http_get('https://www.nl.go.kr/seoji/SearchApi.do?cert_key=' || k ||
        '&result_style=json&page_no=1&page_size=1&isbn=' || p_isbn);
      j := r.content::jsonb;
      if coalesce(j->>'RESULT', '') <> 'ERROR' then nl := j->'docs'->0; end if;
    exception when others then nl := null;
    end;
  end if;
  begin
    j := private.kakao_get('/v3/search/book?target=isbn&size=1&query=' || p_isbn);
    ka := j->'documents'->0;
  exception when others then ka := null;
  end;
  insert into private.book_cache (isbn, nl, kakao, fetched_at) values (p_isbn, nl, ka, now())
    on conflict (isbn) do update set nl = coalesce(excluded.nl, private.book_cache.nl), kakao = coalesce(excluded.kakao, private.book_cache.kakao), fetched_at = now();
  return jsonb_build_object('nl', nl, 'kakao', ka);
end $$;

-- 제목·저자로 찾기 (카카오): documents 목록
create or replace function public.book_search(q text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare j jsonb;
begin
  q := trim(coalesce(q, ''));
  if length(q) < 1 or length(q) > 80 then return '[]'::jsonb; end if;
  if not exists (select 1 from private.app_secrets where name = 'kakao_rest_key') then return '[]'::jsonb; end if;
  if not private.rate_ok('search', 120) then return '[]'::jsonb; end if;
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '8000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '12000');
  j := private.kakao_get('/v3/search/book?size=10&query=' || extensions.urlencode(q));
  return coalesce(j->'documents', '[]'::jsonb);
exception when others then return '[]'::jsonb;
end $$;

revoke all on function private.rate_ok(text, int), private.kakao_get(text) from public, anon, authenticated;
revoke all on function public.book_info(text), public.book_search(text), public.lookup_status() from public;
grant execute on function public.book_info(text), public.book_search(text), public.lookup_status() to anon, authenticated;
