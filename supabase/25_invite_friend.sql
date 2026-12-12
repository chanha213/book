-- 25. 초대 링크로 들어오면 바로 친구가 돼요
-- 친구 코드(BOOK-000000)는 짧아서 짐작할 수 있으니, 코드만으로는 친구 '요청'까지만 돼요.
-- 링크를 만든 사람만 아는 비밀 토큰(t)이 함께 맞아야 요청 없이 바로 친구가 돼요. 토큰은 본인만 읽을 수 있어요.

create table if not exists private.invite_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);
revoke all on private.invite_tokens from public, anon, authenticated;

-- 내 초대 토큰 (없으면 만들어요)
create or replace function public.my_invite_token() returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); t uuid;
begin
  if me is null then raise exception '로그인이 필요해요'; end if;
  insert into private.invite_tokens (user_id) values (me) on conflict (user_id) do nothing;
  select token into t from private.invite_tokens where user_id = me;
  return t;
end $$;
revoke all on function public.my_invite_token() from public, anon;
grant execute on function public.my_invite_token() to authenticated;

-- 초대 링크(코드 + 토큰)로 친구 맺기
create or replace function public.accept_invite_friend(p_code text, p_token uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); who uuid;
begin
  if me is null then raise exception '로그인이 필요해요'; end if;
  select p.id into who from public.profiles p join private.invite_tokens t on t.user_id = p.id
    where p.friend_code = upper(trim(p_code)) and t.token = p_token;
  if who is null then return 'bad'; end if;
  if who = me then return 'self'; end if;
  update public.friendships set status = 'accepted'
    where (requester = who and addressee = me) or (requester = me and addressee = who);
  if not found then
    insert into public.friendships (requester, addressee, status) values (who, me, 'accepted') on conflict do nothing;
  end if;
  return 'ok';
end $$;
revoke all on function public.accept_invite_friend(text, uuid) from public, anon;
grant execute on function public.accept_invite_friend(text, uuid) to authenticated;
