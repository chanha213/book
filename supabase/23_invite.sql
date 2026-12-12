-- 23. 친구 초대 포인트
-- 내 초대 링크(?add=친구코드)로 새로 가입한 사람이 책을 3권 꽂으면 초대한 사람에게 300P를 줘요.
-- 부정 이용을 막으려고: 가입 3일 안에만 초대를 등록할 수 있고, 한 사람이 받는 초대 포인트는 한 달에 20명(6,000P)까지예요.

create table if not exists public.invites (
  invitee uuid primary key references auth.users(id) on delete cascade,
  inviter uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  check (invitee <> inviter)
);
create index if not exists invites_inviter on public.invites (inviter, rewarded_at);
alter table public.invites enable row level security;
drop policy if exists invites_read on public.invites;
create policy invites_read on public.invites for select to authenticated using (inviter = auth.uid() or invitee = auth.uid());
revoke insert, update, delete on public.invites from anon, authenticated;

alter table public.points drop constraint if exists points_kind_check;
alter table public.points add constraint points_kind_check check (kind in ('buyback', 'use', 'refund', 'review', 'admin', 'expire', 'invite'));
drop index if exists public.points_once;
create unique index points_once on public.points (user_id, kind, ref) where kind in ('buyback', 'refund', 'use', 'invite') and ref is not null;

-- 조건이 맞으면 초대한 사람에게 300P (한 번만)
create or replace function private.invite_check(p_invitee uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.invites; n int;
begin
  select * into i from public.invites where invitee = p_invitee and rewarded_at is null for update;
  if i.invitee is null then return; end if;
  if (select count(*) from public.books where user_id = p_invitee) < 3 then return; end if;
  select count(*) into n from public.invites where inviter = i.inviter and rewarded_at > now() - interval '30 days';
  if n >= 20 then return; end if;
  insert into public.points (user_id, delta, kind, label, ref)
    values (i.inviter, 300, 'invite', '친구 초대 · ' || left(coalesce((select nick from public.profiles where id = p_invitee), '새 친구'), 40) || '님', p_invitee::text)
    on conflict do nothing;
  update public.invites set rewarded_at = now() where invitee = p_invitee;
end $$;
revoke all on function private.invite_check(uuid) from public, anon, authenticated;

-- 새로 가입한 사람이 초대 링크의 친구 코드를 등록해요
create or replace function public.claim_invite(p_code text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); who uuid; born timestamptz;
begin
  if me is null then raise exception '로그인이 필요해요'; end if;
  select created_at into born from public.profiles where id = me;
  if born is null or born < now() - interval '3 days' then return 'old'; end if;
  select id into who from public.profiles where friend_code = upper(trim(p_code));
  if who is null or who = me then return 'none'; end if;
  insert into public.invites (invitee, inviter) values (me, who) on conflict (invitee) do nothing;
  perform private.invite_check(me);
  return 'ok';
end $$;
revoke all on function public.claim_invite(text) from public, anon;
grant execute on function public.claim_invite(text) to authenticated;

-- 책을 꽂을 때마다 초대 조건을 확인해요
create or replace function private.invite_on_book() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.invites where invitee = new.user_id and rewarded_at is null) then
    perform private.invite_check(new.user_id);
  end if;
  return new;
end $$;
revoke all on function private.invite_on_book() from public, anon, authenticated;
drop trigger if exists invite_on_book on public.books;
create trigger invite_on_book after insert on public.books for each row execute function private.invite_on_book();
