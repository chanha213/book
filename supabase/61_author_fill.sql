-- 작가 소개 미리 채우기: 꽂은 책 · 인기 대출 · 사서 추천의 작가를 큐에 넣고, 1분마다 3명씩 author 함수를 불러 author_wiki에 저장해요
-- (위키백과 → 영어 위키백과 → 국중도 → Claude 웹 검색. 함수가 같은 사람의 책 제목마다 결과를 저장해서, 어느 책으로 들어와도 바로 나와요)
create table if not exists private.author_fill (name text primary key, titles text[] not null, pr int not null default 9, sent_at timestamptz, req bigint);
revoke all on private.author_fill from public, anon, authenticated;

-- 저자 칸 다듬기(앱의 auClean과 같은 규칙): 「지은이: 한강 ;옮긴이: …」 「모건 하우절 지음 ;이지연 옮김」 → 지은 사람 첫 이름
create or replace function private.au_clean(s text) returns text language sql immutable as $$
  select nullif(trim(regexp_replace(regexp_replace(regexp_replace(p, '^\s*(지은이|지음|저자|저|글|글쓴이|글·그림|작가|원작|원저|시)\s*[:：]\s*', ''), '\s*\[.*?\]\s*', ' ', 'g'), '\s+(지음|저|글|著|외|원작|소설|글·그림)$', '')), '')
  from (select x p from regexp_split_to_table(coalesce(s, ''), '\s*[;；,]\s*') with ordinality t(x, i)
        where trim(x) <> '' and trim(x) !~ '^(옮긴이|옮김|역자|역|번역|그림|그린이|삽화|사진|감수|엮은이|엮음|편|편역|편저|기획|해설|특대호 원고)\s*[:：]' and trim(x) !~ '\s(옮김|역|번역|그림|감수|엮음|편|편역)$'
        order by i limit 1) z
$$;
-- 책 제목 다듬기(앱의 auTitle): 괄호 · 부제 빼기
create or replace function private.au_title(t text) returns text language sql immutable as $$
  select nullif(trim(split_part(split_part(regexp_replace(coalesce(t, ''), '\s*[(\[].*$', ''), ':', 1), ' - ', 1)), '')
$$;

insert into private.author_fill (name, titles, pr)
select n, (array_agg(distinct t) filter (where t is not null))[1:12], min(pr) from (
  select private.au_clean(a) n, private.au_title(data->>'title') t, 1 pr from public.books, jsonb_array_elements_text(case when jsonb_typeof(data->'authors') = 'array' then data->'authors' else '[]' end) with ordinality e(a, i) where i = 1
  union all select private.au_clean(case when jsonb_typeof(data->'authors') = 'array' then data->'authors'->>0 else data->>'authors' end), private.au_title(data->>'bookname'), 2 from public.popular_books
  union all select private.au_clean(author), private.au_title(title), 3 from public.saseo_books
) x where n is not null and n !~ '센$|프로젝트$|^포켓몬$' group by n
having count(t) > 0
on conflict (name) do update set titles = excluded.titles, pr = least(private.author_fill.pr, excluded.pr);

create or replace function private.author_fill_tick() returns int language plpgsql security definer set search_path = private, public, extensions as $$
declare r record; n int := 0;
begin
  for r in select * from private.author_fill where sent_at is null order by pr, name limit 3 for update skip locked loop
    update private.author_fill set sent_at = now(), req = net.http_get(
      url := 'https://kxvryczwhcyxbcxifhln.supabase.co/functions/v1/author?name=' || extensions.urlencode(r.name)
        || '&titles=' || extensions.urlencode(array_to_string(r.titles, '|')) || '&seen=' || extensions.urlencode(r.titles[1]),
      headers := '{"Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt4dnJ5Y3p3aGN5eGJjeGlmaGxuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1NjA5ODMsImV4cCI6MjExMjEzNjk4M30.M2hsoNxwoBQFwozz1X4qu16OmblPwIxJ77NKcMlQ8ls"}'::jsonb,
      timeout_milliseconds := 150000) where name = r.name;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.author_fill_tick() from public, anon, authenticated;
select cron.schedule('author_fill', '* * * * *', 'select private.author_fill_tick()');
