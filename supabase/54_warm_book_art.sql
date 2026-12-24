-- 54. 추천 · 인기 도서 표지를 미리 준비해요 (매일 목록이 갱신된 뒤)
--     아직 book_art에 없는 ISBN만 spine 함수로 예스24 작은 표지 · 책등을 찾아 저장해요.
--     앱은 준비된 예스24 L 표지(약 8KB)를 바로 써요. 인증은 공개 anon 키(브라우저에도 있는 키)예요.
create or replace function private.warm_book_art() returns int
language plpgsql security definer set search_path = public, private, extensions, pg_temp as $$
declare
  todo text[];
  n int := 0;
  i int := 1;
  anon text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt4dnJ5Y3p3aGN5eGJjeGlmaGxuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1NjA5ODMsImV4cCI6MjExMjEzNjk4M30.M2hsoNxwoBQFwozz1X4qu16OmblPwIxJ77NKcMlQ8ls';
begin
  select array_agg(isbn) into todo from (
    select distinct x.isbn from (
      select s.isbn from public.saseo_books s
      union select p.isbn from public.popular_books p
    ) x
    where x.isbn ~ '^97[89][0-9]{10}$'
      and not exists (select 1 from public.book_art a where a.isbn = x.isbn)
    limit 40) q;   -- 한 번에 40권: 예스24 API가 한꺼번에 많이 받으면 일부를 거절해요
  if todo is null then return 0; end if;
  while i <= array_length(todo, 1) loop
    perform net.http_get(
      url := 'https://kxvryczwhcyxbcxifhln.supabase.co/functions/v1/spine?isbn=' || array_to_string(todo[i:i + 19], ','),
      headers := jsonb_build_object('Authorization', 'Bearer ' || anon),
      timeout_milliseconds := 60000);
    n := n + least(20, array_length(todo, 1) - i + 1);
    i := i + 20;
  end loop;
  return n;
end $$;
revoke all on function private.warm_book_art() from public, anon, authenticated;

-- 매일 한국 시간 새벽 4시 20분부터 1시간마다 5번 (사서 추천 · 인기 도서 갱신 뒤, 실패한 책은 다음 번에 다시)
select cron.unschedule('warm-book-art') where exists (select 1 from cron.job where jobname = 'warm-book-art');
select cron.schedule('warm-book-art', '20 19-23 * * *', 'select private.warm_book_art()');
