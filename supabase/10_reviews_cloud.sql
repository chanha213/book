-- 꽂다 · 10단계: 독후감 서버 연결 (친구·전체 공개 피드, 좋아요, 댓글, 사진)
-- 이 파일 전체를 SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

-- 좋아요·댓글은 그 글을 볼 수 있는 사람만 보고 남길 수 있어요 (나만 보기·친구 공개 글 보호)
create or replace function public.can_see_review_id(p_author uuid, p_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.reviews r where r.user_id = p_author and r.id = p_id and public.can_see_review(r.user_id, r.status, r.vis));
$$;
grant execute on function public.can_see_review_id(uuid, text) to authenticated;

drop policy if exists "likes read" on public.review_likes;
create policy "likes read" on public.review_likes for select to authenticated using (public.can_see_review_id(author, review_id));
drop policy if exists "likes own" on public.review_likes;
create policy "likes own" on public.review_likes for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_review_id(author, review_id));

drop policy if exists "comments read" on public.review_comments;
create policy "comments read" on public.review_comments for select to authenticated using (public.can_see_review_id(author, review_id));
drop policy if exists "comments own" on public.review_comments;
create policy "comments own" on public.review_comments for insert to authenticated
  with check (user_id = auth.uid() and public.can_see_review_id(author, review_id));

-- 피드: 'friends' 친구 글 · 'all' 전체 공개 글 · 'mine' 내 발행 글(좋아요·댓글 수만)
-- 보는 사람 권한(RLS)으로 실행돼서, 볼 수 없는 글은 나오지 않아요.
create or replace function public.review_feed(p_kind text, p_limit int default 60)
returns table (author uuid, id text, data jsonb, nick text, likes int, comments int, liked boolean, at timestamptz)
language sql stable set search_path = public as $$
  select r.user_id, r.id, case when p_kind = 'mine' then null else r.data end, p.nick,
    (select count(*)::int from public.review_likes l where l.author = r.user_id and l.review_id = r.id),
    (select count(*)::int from public.review_comments c where c.author = r.user_id and c.review_id = r.id),
    exists (select 1 from public.review_likes l where l.author = r.user_id and l.review_id = r.id and l.user_id = auth.uid()),
    r.created_at
  from public.reviews r join public.profiles p on p.id = r.user_id
  where r.status = 'pub' and case p_kind
      when 'mine' then r.user_id = auth.uid()
      when 'friends' then r.user_id <> auth.uid() and public.are_friends(r.user_id, auth.uid())
      else r.user_id <> auth.uid() and r.vis = 'all' end
  order by r.created_at desc
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$$;
grant execute on function public.review_feed(text, int) to authenticated;

-- 독후감 사진은 photos 저장소의 '내 아이디/rv/사진번호.jpg'에 올라가요 (02단계에서 만든 규칙: 내 폴더에만 올리고 지울 수 있어요)
