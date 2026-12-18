-- 41a. (GPT가 서버에 직접 적용 · 20261213234204 creator_admin_rewards) 운영자 보상 기록 · 회원 검색 · 포인트/작가 배지 지급
--      주의: 아래 action 체크에 크리에이터 배지 · 초기 보상이 빠져 있어서 43_reward_rules.sql에서 고쳤어요

create table if not exists private.creator_reward_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null references auth.users(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('grant_points','revoke_points','grant_badge','revoke_badge')),
  delta integer not null default 0,
  badge text,
  reason text not null check (char_length(reason) between 1 and 120),
  created_at timestamptz not null default now()
);
alter table private.creator_reward_log enable row level security;
revoke all on private.creator_reward_log from public, anon, authenticated;

create or replace function public.creator_admin_search(p_query text default '')
returns table(id uuid, nick text, badge text, badge_note text, points integer)
language plpgsql
stable
security definer
set search_path = public, private, pg_temp
as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
  return query
    select p.id, coalesce(p.nick,'닉네임 없음'), p.badge, p.badge_note,
      coalesce((select sum(pt.delta)::integer from public.points pt where pt.user_id=p.id),0)
    from public.profiles p
    where coalesce(p.nick,'') ilike '%' || left(coalesce(p_query,''),80) || '%'
    order by p.created_at desc
    limit 30;
end
$$;

create or replace function public.creator_admin_history()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, private, pg_temp
as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id, 'user_id', l.user_id, 'nick', p.nick, 'action', l.action,
      'delta', l.delta, 'badge', l.badge, 'reason', l.reason, 'created_at', l.created_at
    ) order by l.created_at desc)
    from (select * from private.creator_reward_log order by created_at desc limit 100) l
    left join public.profiles p on p.id=l.user_id
  ), '[]'::jsonb);
end
$$;

create or replace function public.creator_admin_apply(
  p_user uuid,
  p_action text,
  p_amount integer default 0,
  p_reason text default '',
  p_badge_note text default '작가'
)
returns jsonb
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_id bigint;
  v_badge text;
  v_delta integer := 0;
  v_reason text := left(trim(coalesce(p_reason,'')),120);
begin
  if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
  if p_user is null or not exists(select 1 from public.profiles where id=p_user) then raise exception '회원을 찾을 수 없어요'; end if;
  if v_reason = '' then raise exception '지급 사유를 입력해 주세요'; end if;

  if p_action in ('grant_points','revoke_points') then
    if p_amount is null or p_amount < 1 or p_amount > 1000000 then raise exception '포인트는 1~1,000,000P로 입력해 주세요'; end if;
    v_delta := case when p_action='grant_points' then p_amount else -p_amount end;
    insert into private.creator_reward_log(admin_id,user_id,action,delta,reason)
    values(auth.uid(),p_user,p_action,v_delta,v_reason) returning id into v_id;
    insert into public.points(user_id,delta,kind,label,ref)
    values(p_user,v_delta,'admin',v_reason,'creator_admin:'||v_id::text);
  elsif p_action='grant_badge' then
    update public.profiles set badge='author', badge_note=left(coalesce(nullif(trim(p_badge_note),''),'작가'),60) where id=p_user;
    insert into private.creator_reward_log(admin_id,user_id,action,badge,reason)
    values(auth.uid(),p_user,p_action,'author',v_reason) returning id into v_id;
  elsif p_action='revoke_badge' then
    update public.profiles set badge=null, badge_note=null where id=p_user and badge='author';
    if not found then raise exception '회수할 작가 뱃지가 없어요'; end if;
    insert into private.creator_reward_log(admin_id,user_id,action,badge,reason)
    values(auth.uid(),p_user,p_action,'author',v_reason) returning id into v_id;
  else
    raise exception '지원하지 않는 작업이에요';
  end if;
  return jsonb_build_object('ok',true,'id',v_id,'delta',v_delta);
end
$$;

revoke all on function public.creator_admin_search(text) from public, anon;
revoke all on function public.creator_admin_history() from public, anon;
revoke all on function public.creator_admin_apply(uuid,text,integer,text,text) from public, anon;
grant execute on function public.creator_admin_search(text) to authenticated;
grant execute on function public.creator_admin_history() to authenticated;
grant execute on function public.creator_admin_apply(uuid,text,integer,text,text) to authenticated;
