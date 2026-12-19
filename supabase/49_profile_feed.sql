-- 49. 프로필 사진 · 사람별 독후감 (친구 프로필에서 꽂은 책과 쓴 독후감 보기)
--     · profiles.avatar: photos 저장소 안 경로 ({내 id}/av/파일.jpg) — 내 폴더 것만 넣을 수 있어요
--     · user_reviews: 한 사람의 발행한 독후감 (보이는 범위는 reviews 읽기 정책 그대로 · 차단 · 숨김도 그대로)

alter table public.profiles add column if not exists avatar text;
alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check
  check (avatar is null or (char_length(avatar) <= 120 and avatar like id::text || '/av/%'));

create or replace function public.user_reviews(p_user uuid, p_limit int default 60)
returns table(author uuid, id text, data jsonb, nick text, likes integer, comments integer, liked boolean, at timestamptz)
language sql stable set search_path = public as $$
  select r.user_id, r.id, r.data, p.nick,
    (select count(*)::int from public.review_likes l where l.author = r.user_id and l.review_id = r.id),
    (select count(*)::int from public.review_comments c where c.author = r.user_id and c.review_id = r.id),
    exists (select 1 from public.review_likes l where l.author = r.user_id and l.review_id = r.id and l.user_id = auth.uid()),
    r.created_at
  from public.reviews r join public.profiles p on p.id = r.user_id
  where r.user_id = p_user and r.status = 'pub'
  order by r.created_at desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$$;
revoke all on function public.user_reviews(uuid, int) from public, anon;
grant execute on function public.user_reviews(uuid, int) to authenticated;
