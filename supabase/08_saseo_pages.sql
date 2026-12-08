-- 꽂다 · 8단계: 사서 추천 도서에 쪽수 채우기 (국립중앙도서관 ISBN 서지정보)
-- 07_saseo.sql을 실행한 뒤, 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 그다음 아래 한 줄로 바로 채워보세요.
--      select public.fill_saseo_pages();
-- '서지정보 오류 … 인증키'가 나오면 서지정보(ISBN) 키가 따로 있는 거예요. 그 키를 넣고 다시 실행하세요.
--      insert into private.app_secrets(name, value) values ('nl_seoji_key', '여기에_서지정보_키')
--        on conflict (name) do update set value = excluded.value;

alter table public.saseo_books add column if not exists pages int;

-- 한 번 찾아본 ISBN의 쪽수는 기억해 둬서 매일 다시 묻지 않아요 (쪽수가 없던 책은 30일 뒤 다시 찾아봐요)
create table if not exists private.isbn_pages (
  isbn text primary key,
  pages int,
  checked_at timestamptz not null default now()
);

create or replace function public.fill_saseo_pages() returns text
language plpgsql security definer set search_path = public, extensions as $$
declare k text; rec record; r extensions.http_response; j jsonb; pg int; filled int; asked int := 0; failed int := 0;
begin
  perform set_config('client_min_messages', 'warning', true);
  select value into k from private.app_secrets where name = 'nl_seoji_key';
  if k is null then select value into k from private.app_secrets where name = 'nl_open_api_key'; end if;
  if k is null then return '인증키가 없어요'; end if;
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '15000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '20000');
  for rec in
    select distinct s.isbn from public.saseo_books s
    left join private.isbn_pages c on c.isbn = s.isbn
    where s.isbn is not null and (c.isbn is null or (c.pages is null and c.checked_at < now() - interval '30 days'))
  loop
    begin
      select * into r from extensions.http_get('https://www.nl.go.kr/seoji/SearchApi.do?cert_key=' || k ||
        '&result_style=json&page_no=1&page_size=1&isbn=' || rec.isbn);
      j := r.content::jsonb;
      if j->>'RESULT' = 'ERROR' then
        return '서지정보 오류: ' || coalesce(j->>'ERR_MESSAGE', j->>'ERR_CODE', '') || ' (인증키를 확인해 주세요)';
      end if;
      pg := nullif(substring(coalesce(j->'docs'->0->>'PAGE', '') from '(\d{2,5})'), '')::int;
      insert into private.isbn_pages (isbn, pages, checked_at) values (rec.isbn, pg, now())
        on conflict (isbn) do update set pages = excluded.pages, checked_at = now();
      asked := asked + 1;
    exception when others then failed := failed + 1;
    end;
  end loop;
  update public.saseo_books s set pages = c.pages from private.isbn_pages c where c.isbn = s.isbn and c.pages is not null and s.pages is distinct from c.pages;
  select count(*) into filled from public.saseo_books where pages is not null;
  return format('쪽수 있는 책 %s권 / 전체 %s권 (새로 찾아봄 %s · 실패 %s)', filled, (select count(*) from public.saseo_books), asked, failed);
end $$;
revoke all on function public.fill_saseo_pages() from public, anon, authenticated;

-- 매일 받아온 뒤 쪽수도 채워요 (같은 이름의 예약을 바꿔요)
select cron.schedule('kkotda-saseo-daily', '17 18 * * *', $$select public.refresh_saseo(); select public.fill_saseo_pages();$$);
