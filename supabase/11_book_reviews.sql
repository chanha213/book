-- 꽂다 · 11단계: 책 정보 화면에 '이 책의 독후감' (좋아요 많은 순)
-- 10_reviews_cloud.sql을 실행한 뒤, 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

-- ISBN으로 빨리 찾게 색인을 만들어요
create index if not exists reviews_isbn_idx on public.reviews ((data->>'isbn'));

-- 이 책에 대한 다른 사람들의 발행된 독후감 (보는 사람 권한으로 실행: 전체 공개 + 친구의 친구 공개 글만 나와요)
create or replace function public.book_reviews(p_isbn text, p_limit int default 20)
returns table (author uuid, id text, data jsonb, nick text, likes int, comments int, liked boolean, at timestamptz)
language sql stable set search_path = public as $$
  select * from (
    select r.user_id, r.id, r.data, p.nick,
      (select count(*)::int from public.review_likes l where l.author = r.user_id and l.review_id = r.id) as likes,
      (select count(*)::int from public.review_comments c where c.author = r.user_id and c.review_id = r.id) as comments,
      exists (select 1 from public.review_likes l where l.author = r.user_id and l.review_id = r.id and l.user_id = auth.uid()) as liked,
      r.created_at
    from public.reviews r join public.profiles p on p.id = r.user_id
    where r.data->>'isbn' = p_isbn and r.status = 'pub' and r.user_id <> auth.uid()
  ) t
  order by likes desc, comments desc, created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;
grant execute on function public.book_reviews(text, int) to authenticated;
