-- 50. 검색(SEO · GEO)용 공개 독후감 목록
--     · 전체 공개로 발행한 독후감의 앞부분 300자만 내보내요 (전문은 앱에서 로그인해야 읽어요 · 베껴 쓰기 방지)
--     · 빼는 것: 운영자가 숨긴 글, 만 14세 미만 회원 글, 「검색에 보이기」를 끈 회원 글
--     · 매일 scripts/seo.js(GitHub Actions)가 불러서 /r/ · /b/ · /reviews/ 정적 페이지를 만들어요

alter table public.profiles add column if not exists search_ok boolean not null default true;

create or replace function public.seo_reviews(p_limit int default 2000) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (
    select jsonb_build_object(
      'owner', r.user_id, 'id', r.id, 'nick', p.nick,
      'title', left(coalesce(r.data->>'title', ''), 120),
      'excerpt', left(btrim(regexp_replace(regexp_replace(regexp_replace(coalesce(r.data->>'body', ''), '<[^>]*>', ' ', 'g'), '&nbsp;|&[a-z]+;', ' ', 'g'), '\s+', ' ', 'g')), 300),
      'chars', char_length(regexp_replace(regexp_replace(coalesce(r.data->>'body', ''), '<[^>]*>', '', 'g'), '\s+', '', 'g')),
      'rating', nullif(r.data->>'rating', '')::numeric,
      'book', jsonb_build_object('title', coalesce(r.data->'book'->>'title', r.data->>'bookTitle'), 'authors', coalesce(r.data->'book'->'authors', '[]'::jsonb),
                                 'publisher', r.data->'book'->>'publisher', 'isbn', nullif(regexp_replace(coalesce(r.data->>'isbn', ''), '[^0-9X]', '', 'g'), '')),
      'likes', (select count(*) from public.review_likes l where l.author = r.user_id and l.review_id = r.id),
      'at', r.created_at, 'up', r.updated_at) x
    from public.reviews r join public.profiles p on p.id = r.user_id
    where r.status = 'pub' and r.vis = 'all' and p.search_ok and not coalesce(p.under14, false)
      and coalesce(r.data->'book'->>'title', '') <> ''
      and not exists (select 1 from private.mod_hidden h where h.kind = 'review' and h.owner = r.user_id and h.ref = r.id)
    order by r.created_at desc
    limit least(greatest(coalesce(p_limit, 2000), 1), 5000)) s
$$;
revoke all on function public.seo_reviews(int) from public;
grant execute on function public.seo_reviews(int) to anon, authenticated;
