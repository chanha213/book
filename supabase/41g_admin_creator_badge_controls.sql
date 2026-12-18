-- 41g. (GPT가 서버에 직접 적용 · 20261214001732 admin_creator_badge_controls + 20261214012344 allow_signup_and_creator_point_kinds)
--      크리에이터 배지 지급/회수 · 보유보다 많이 회수 막기 · 회원 검색에 크리에이터 배지 · 포인트 종류에 signup / creator_* 추가

create or replace function public.creator_admin_apply(
  p_user uuid, p_action text, p_amount integer default 0,
  p_reason text default '', p_badge_note text default '작가'
) returns jsonb
language plpgsql security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_id bigint;
  v_delta integer := 0;
  v_reason text := left(trim(coalesce(p_reason,'')),120);
  v_badge text := left(coalesce(nullif(trim(p_badge_note),''),'크리에이터'),60);
begin
  if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
  if p_user is null or not exists(select 1 from public.profiles where id=p_user) then raise exception '회원을 찾을 수 없어요'; end if;
  if v_reason = '' then raise exception '지급 사유를 입력해 주세요'; end if;
  if p_action in ('grant_points','revoke_points') then
    if p_amount is null or p_amount < 1 or p_amount > 1000000 then raise exception '포인트는 1~1,000,000P로 입력해 주세요'; end if;
    v_delta := case when p_action='grant_points' then p_amount else -p_amount end;
    if p_action='revoke_points' and coalesce((select sum(delta) from public.points where user_id=p_user),0) < p_amount then raise exception '현재 보유 포인트보다 많이 회수할 수 없어요'; end if;
    insert into private.creator_reward_log(admin_id,user_id,action,delta,reason) values(auth.uid(),p_user,p_action,v_delta,v_reason) returning id into v_id;
    insert into public.points(user_id,delta,kind,label,ref) values(p_user,v_delta,'admin',v_reason,'creator_admin:'||v_id::text);
  elsif p_action='grant_badge' then
    update public.profiles set badge='author', badge_note=left(coalesce(nullif(trim(p_badge_note),''),'작가'),60) where id=p_user;
    insert into private.creator_reward_log(admin_id,user_id,action,badge,reason) values(auth.uid(),p_user,p_action,'author',v_reason) returning id into v_id;
  elsif p_action='revoke_badge' then
    update public.profiles set badge=null, badge_note=null where id=p_user and badge='author';
    if not found then raise exception '회수할 작가 뱃지가 없어요'; end if;
    insert into private.creator_reward_log(admin_id,user_id,action,badge,reason) values(auth.uid(),p_user,p_action,'author',v_reason) returning id into v_id;
  elsif p_action='grant_creator_badge' then
    update public.profiles set creator_badge=v_badge where id=p_user;
    insert into private.creator_reward_log(admin_id,user_id,action,badge,reason) values(auth.uid(),p_user,p_action,v_badge,v_reason) returning id into v_id;
  elsif p_action='revoke_creator_badge' then
    update public.profiles set creator_badge=null where id=p_user and creator_badge is not null;
    if not found then raise exception '회수할 크리에이터 뱃지가 없어요'; end if;
    insert into private.creator_reward_log(admin_id,user_id,action,badge,reason) values(auth.uid(),p_user,p_action,'크리에이터 뱃지',v_reason) returning id into v_id;
  else raise exception '지원하지 않는 작업이에요';
  end if;
  return jsonb_build_object('ok',true,'id',v_id,'delta',v_delta,'badge',case when p_action='grant_creator_badge' then v_badge else null end);
end
$function$;

drop function if exists public.creator_admin_search(text);
create function public.creator_admin_search(p_query text default '')
returns table(id uuid, nick text, badge text, badge_note text, creator_badge text, points integer)
language plpgsql stable security definer
set search_path = public, private, auth, pg_temp
as $function$
begin
  if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
  return query
    select p.id, coalesce(p.nick,'닉네임 없음'), p.badge, p.badge_note, p.creator_badge,
      coalesce((select sum(pt.delta)::integer from public.points pt where pt.user_id=p.id),0)
    from public.profiles p
    where coalesce(p.nick,'') ilike '%' || left(coalesce(p_query,''),80) || '%'
       or exists (select 1 from auth.users au where au.id=p.id and coalesce(au.email,'') ilike '%' || left(coalesce(p_query,''),80) || '%')
    order by p.created_at desc limit 30;
end
$function$;

alter table public.points drop constraint if exists points_kind_check;
alter table public.points add constraint points_kind_check check (kind = any (array['buyback'::text, 'use'::text, 'refund'::text, 'review'::text, 'admin'::text, 'expire'::text, 'invite'::text, 'signup'::text, 'creator_initial'::text, 'creator_referral'::text]));
