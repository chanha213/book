-- 41d. (GPT가 서버에 직접 적용 · 20261213235519 creator_unique_invite_links) 크리에이터 전용 초대 링크 · 초대 기록
--      (creator_admin_list · creator_invite_claim은 41e에서 다시 바뀌었어요)

create table if not exists public.creator_invite_links (
 creator_id uuid primary key references auth.users(id) on delete cascade,
 token uuid not null unique default gen_random_uuid(),
 active boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.creator_referrals (
 creator_id uuid not null references auth.users(id) on delete cascade,
 referred_user_id uuid primary key references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.creator_invite_links enable row level security;
alter table public.creator_referrals enable row level security;
revoke all on public.creator_invite_links,public.creator_referrals from public,anon,authenticated;

create or replace function public.creator_admin_list(p_query text default '')
returns jsonb language plpgsql stable security definer
set search_path=public,private,pg_temp as $$
begin
 if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
  'id',p.id,'nick',p.nick,'active',coalesce(c.active,false),
  'token',c.token,'referrals',(select count(*) from public.creator_referrals r where r.creator_id=p.id)
 ) order by p.nick) from public.profiles p left join public.creator_invite_links c on c.creator_id=p.id
 where coalesce(p.nick,'') ilike '%'||coalesce(p_query,'')||'%'
 and (c.creator_id is not null or coalesce(p_query,'')<>'')), '[]'::jsonb);
end $$;

create or replace function public.creator_admin_set(p_user uuid,p_active boolean)
returns jsonb language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare t uuid;
begin
 if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
 if p_active then
  insert into public.creator_invite_links(creator_id,active) values(p_user,true)
  on conflict(creator_id) do update set active=true returning token into t;
 else
  update public.creator_invite_links set active=false where creator_id=p_user returning token into t;
 end if;
 return jsonb_build_object('active',p_active,'token',t);
end $$;

create or replace function public.creator_invite_claim(p_token uuid)
returns boolean language plpgsql security definer
set search_path=public,pg_temp as $$
declare c uuid;
begin
 if auth.uid() is null then return false; end if;
 select creator_id into c from public.creator_invite_links where token=p_token and active=true;
 if c is null or c=auth.uid() then return false; end if;
 insert into public.creator_referrals(creator_id,referred_user_id)
 values(c,auth.uid()) on conflict(referred_user_id) do nothing;
 return true;
end $$;
revoke all on function public.creator_admin_list(text) from public,anon;
revoke all on function public.creator_admin_set(uuid,boolean) from public,anon;
revoke all on function public.creator_invite_claim(uuid) from public,anon;
grant execute on function public.creator_admin_list(text) to authenticated;
grant execute on function public.creator_admin_set(uuid,boolean) to authenticated;
grant execute on function public.creator_invite_claim(uuid) to authenticated;
