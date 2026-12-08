-- 꽂다 · 12단계: 도서관 정보나루를 서버에서 (분야별 인기 도서 자동 갱신 + 도서관 찾기)
-- 05_popular.sql, 07_saseo.sql, 09_book_lookup.sql을 실행한 뒤, 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
--
-- 정보나루 인증키를 한 번 넣고 바로 받아오세요. (키는 채팅이 아니라 SQL Editor에서만)
--      insert into private.app_secrets(name, value) values ('data4lib_key', '여기에_정보나루_인증키')
--        on conflict (name) do update set value = excluded.value;
--      select public.refresh_popular();
-- 결과가 '분야 8개 · 책 n권'이면 성공이에요.

-- 분야별 인기 대출 도서: 최근 30일 전국 공공도서관 대출 순위 (전체 · 문학 · 사회과학 · 철학 · 역사 · 자연과학 · 기술과학 · 예술)
create or replace function public.refresh_popular() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare k text; v_kdc text; r extensions.http_response; j jsonb; d jsonb; n int; total int := 0; cats int := 0; lasterr text;
  s date := (now() at time zone 'Asia/Seoul')::date - 30; e date := (now() at time zone 'Asia/Seoul')::date - 1;
begin
  perform set_config('client_min_messages', 'warning', true);
  select value into k from private.app_secrets where name = 'data4lib_key';
  if k is null then return '정보나루 인증키가 없어요. private.app_secrets에 data4lib_key를 넣어주세요'; end if;
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '15000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '30000');
  foreach v_kdc in array array['', '8', '3', '1', '9', '4', '5', '6'] loop
    begin
      select * into r from extensions.http_get('https://data4library.kr/api/loanItemSrch?format=json&pageNo=1&pageSize=20&authKey=' || k ||
        '&startDt=' || s || '&endDt=' || e || case when v_kdc = '' then '' else '&kdc=' || v_kdc end);
      j := r.content::jsonb;
      if j->'response'->>'error' is not null then return '정보나루 오류: ' || (j->'response'->>'error'); end if;
      n := 0;
      for d in select x->'doc' from jsonb_array_elements(coalesce(j->'response'->'docs', '[]'::jsonb)) x loop
        if coalesce(d->>'isbn13', '') !~ '^97[89]\d{10}$' then continue; end if;
        n := n + 1;
        if n = 1 then delete from public.popular_books where popular_books.kdc = v_kdc; end if;
        insert into public.popular_books (kdc, rank, isbn, data, updated_at) values (v_kdc, n, d->>'isbn13', d, now())
          on conflict (kdc, rank) do update set isbn = excluded.isbn, data = excluded.data, updated_at = now();
      end loop;
      total := total + n; if n > 0 then cats := cats + 1; end if;
    exception when others then lasterr := sqlerrm;   -- 한 분야가 실패해도 나머지는 계속
    end;
  end loop;
  return format('분야 %s개 · 책 %s권', cats, total) || coalesce(' (실패한 분야 오류: ' || lasterr || ')', '');
end $$;
revoke all on function public.refresh_popular() from public, anon, authenticated;

-- 도서관 찾기: 이 책을 가진 도서관(libSrchByBook) · 대출 가능 여부(bookExist)를 서버가 대신 물어봐요
create or replace function public.nl_proxy(p_path text, p_params jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k text; q text := ''; kv record; r extensions.http_response;
begin
  if p_path not in ('libSrchByBook', 'bookExist') then return jsonb_build_object('error', '지원하지 않는 요청'); end if;
  select value into k from private.app_secrets where name = 'data4lib_key';
  if k is null then return jsonb_build_object('error', '서버에 정보나루 키가 없어요'); end if;
  if not private.rate_ok('nl', 300) then return jsonb_build_object('error', '요청이 많아요. 잠시 후 다시 해주세요'); end if;
  for kv in select key, value from jsonb_each_text(coalesce(p_params, '{}'::jsonb)) loop
    if kv.key not in ('isbn', 'isbn13', 'region', 'dtl_region', 'libCode', 'pageNo', 'pageSize') or kv.value !~ '^[0-9]{1,13}$' then continue; end if;
    q := q || '&' || kv.key || '=' || kv.value;
  end loop;
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '8000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '15000');
  select * into r from extensions.http_get('https://data4library.kr/api/' || p_path || '?format=json&authKey=' || k || q);
  return coalesce(r.content::jsonb->'response', '{}'::jsonb);
exception when others then return jsonb_build_object('error', '정보나루에 연결하지 못했어요');
end $$;
revoke all on function public.nl_proxy(text, jsonb) from public;
grant execute on function public.nl_proxy(text, jsonb) to anon, authenticated;

-- 서버가 대신 조회할 수 있는 것: 국립중앙도서관 · 카카오 · 정보나루
create or replace function public.lookup_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'nl', exists (select 1 from private.app_secrets where name in ('nl_seoji_key', 'nl_open_api_key')),
    'kakao', exists (select 1 from private.app_secrets where name = 'kakao_rest_key'),
    'lib', exists (select 1 from private.app_secrets where name = 'data4lib_key'))
$$;

-- 매일 새벽 3시 47분(한국 시간)에 인기 도서를 새로 받아와요
select cron.schedule('kkotda-popular-daily', '47 18 * * *', $$select public.refresh_popular()$$);
