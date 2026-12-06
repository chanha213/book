-- 꽂다 · Supabase 스키마
-- Supabase 대시보드 → SQL Editor → New query 에 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

-- 1) 프로필: 가입하면 자동으로 한 줄 생겨요
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nick text,
  friend_code text unique,
  marketing boolean default false,
  agreed_at timestamptz,
  created_at timestamptz default now()
);

create or replace function public.new_friend_code() returns text language plpgsql as $$
declare c text;
begin
  loop
    c := 'BOOK-' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.profiles where friend_code = c);
  end loop;
  return c;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, friend_code) values (new.id, public.new_friend_code())
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) 내 서재
create table if not exists public.books (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  isbn text not null,
  data jsonb not null,
  updated_at timestamptz default now(),
  primary key (user_id, isbn)
);

-- 3) 친구 (요청 → 수락)
create table if not exists public.friendships (
  requester uuid not null references auth.users on delete cascade,
  addressee uuid not null references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friendships
    where status = 'accepted' and ((requester = a and addressee = b) or (requester = b and addressee = a)));
$$;

-- 4) 독후감
create table if not exists public.reviews (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  id text not null,
  status text not null default 'draft' check (status in ('draft', 'pub')),
  vis text not null default 'all' check (vis in ('all', 'friends', 'me')),
  data jsonb not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (user_id, id)
);

-- 5) 좋아요 · 댓글 (다음 단계에서 사용)
create table if not exists public.review_likes (
  author uuid not null, review_id text not null,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  created_at timestamptz default now(),
  primary key (author, review_id, user_id),
  foreign key (author, review_id) references public.reviews (user_id, id) on delete cascade
);
create table if not exists public.review_comments (
  id bigint generated always as identity primary key,
  author uuid not null, review_id text not null,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz default now(),
  foreign key (author, review_id) references public.reviews (user_id, id) on delete cascade
);

-- 남의 글을 볼 수 있는지
create or replace function public.can_see_review(owner uuid, st text, v text) returns boolean
language sql stable security definer set search_path = public as $$
  select owner = auth.uid() or (st = 'pub' and (v = 'all' or (v = 'friends' and public.are_friends(owner, auth.uid()))));
$$;

-- ---------- 보안 규칙 (RLS) ----------
alter table public.profiles enable row level security;
alter table public.books enable row level security;
alter table public.friendships enable row level security;
alter table public.reviews enable row level security;
alter table public.review_likes enable row level security;
alter table public.review_comments enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "books own" on public.books;
create policy "books own" on public.books for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "books friends read" on public.books;
create policy "books friends read" on public.books for select to authenticated using (public.are_friends(user_id, auth.uid()));

drop policy if exists "friendships read" on public.friendships;
create policy "friendships read" on public.friendships for select to authenticated using (auth.uid() in (requester, addressee));
drop policy if exists "friendships request" on public.friendships;
create policy "friendships request" on public.friendships for insert to authenticated with check (requester = auth.uid() and status = 'pending');
drop policy if exists "friendships accept" on public.friendships;
create policy "friendships accept" on public.friendships for update to authenticated using (addressee = auth.uid()) with check (addressee = auth.uid() and status = 'accepted');
drop policy if exists "friendships delete" on public.friendships;
create policy "friendships delete" on public.friendships for delete to authenticated using (auth.uid() in (requester, addressee));

drop policy if exists "reviews read" on public.reviews;
create policy "reviews read" on public.reviews for select to authenticated using (public.can_see_review(user_id, status, vis));
drop policy if exists "reviews write own" on public.reviews;
create policy "reviews write own" on public.reviews for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "reviews update own" on public.reviews;
create policy "reviews update own" on public.reviews for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "reviews delete own" on public.reviews;
create policy "reviews delete own" on public.reviews for delete to authenticated using (user_id = auth.uid());

drop policy if exists "likes read" on public.review_likes;
create policy "likes read" on public.review_likes for select to authenticated using (true);
drop policy if exists "likes own" on public.review_likes;
create policy "likes own" on public.review_likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "likes delete own" on public.review_likes;
create policy "likes delete own" on public.review_likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists "comments read" on public.review_comments;
create policy "comments read" on public.review_comments for select to authenticated using (true);
drop policy if exists "comments own" on public.review_comments;
create policy "comments own" on public.review_comments for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "comments delete" on public.review_comments;
create policy "comments delete" on public.review_comments for delete to authenticated using (user_id = auth.uid() or author = auth.uid());

-- 회원 탈퇴: 본인 계정과 데이터를 모두 지워요
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- 앱(로그인한 사용자)이 테이블에 접근할 수 있게 권한 부여. 실제로 볼 수 있는 행은 위 RLS 규칙이 정해요.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.books, public.friendships, public.reviews, public.review_likes, public.review_comments to authenticated;
grant execute on function public.are_friends(uuid, uuid), public.can_see_review(uuid, text, text) to authenticated;
