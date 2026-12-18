-- 41e. (GPT가 서버에 직접 적용 · 20261214000225 creator_reward_program_and_point_limits)
--      크리에이터 유형(소형 · 특별 · 일반) · 등급별 포인트 사용 한도 · 가입 1,000P · 초대 회원 독서록 보상 · start_order 한도
--      (가입 1,000P · 초대 보상 지급 때는 43_reward_rules.sql에서 바꿨어요)

create table if not exists private.creator_program_members (
  creator_id uuid primary key references public.profiles(id) on delete cascade,
  program_type text not null check (program_type in ('small','special','general')),
  active boolean not null default true,
  initial_granted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles add column if not exists creator_badge text;
create unique index if not exists points_creator_reward_ref_uq
  on public.points(user_id,ref)
  where ref like 'creator_%' or ref like 'signup:%';

create or replace function private.points_usage_limit(p_user uuid)
returns numeric language plpgsql stable security definer
set search_path=public,private,pg_temp as $$
declare v_type text; n integer;
begin
  select program_type into v_type from private.creator_program_members
   where creator_id=p_user and active=true;
  if v_type in ('small','special') then return 0.90; end if;
  if v_type='general' then
    select count(*) into n from public.creator_referrals where creator_id=p_user;
    if n>=100 then return 0.90; elsif n>=50 then return 0.75; elsif n>=10 then return 0.60; end if;
  end if;
  return 0.50;
end $$;
revoke all on function private.points_usage_limit(uuid) from public,anon,authenticated;

create or replace function private.reward_signup_points()
returns trigger language plpgsql security definer
set search_path=public,private,pg_temp as $$
begin
  insert into public.points(user_id,delta,kind,label,ref)
  values(new.id,1000,'signup','가입 축하 포인트','signup:'||new.id::text)
  on conflict (user_id,ref) where (ref like 'creator_%' or ref like 'signup:%') do nothing;
  return new;
end $$;
drop trigger if exists profiles_signup_points on public.profiles;
create trigger profiles_signup_points after insert on public.profiles
for each row execute function private.reward_signup_points();

create or replace function private.reward_creator_referral_review()
returns trigger language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare v_creator uuid; v_type text; v_reward integer;
begin
  if new.status <> 'pub' or new.vis <> 'all' then return new; end if;
  if tg_op='UPDATE' and old.status='pub' and old.vis='all' then return new; end if;
  select r.creator_id,m.program_type into v_creator,v_type
    from public.creator_referrals r
    join private.creator_program_members m on m.creator_id=r.creator_id
   where r.referred_user_id=new.user_id
   limit 1;
  if v_creator is null then return new; end if;
  v_reward := case v_type when 'small' then 1000 when 'special' then 2000 else 0 end;
  if v_reward>0 then
    insert into public.points(user_id,delta,kind,label,ref)
    values(v_creator,v_reward,'creator_referral','초대 회원 독서록 보상','creator_review:'||new.id)
    on conflict (user_id,ref) where (ref like 'creator_%' or ref like 'signup:%') do nothing;
  end if;
  return new;
end $$;
drop trigger if exists reviews_creator_referral_reward on public.reviews;
create trigger reviews_creator_referral_reward after insert or update of status,vis on public.reviews
for each row execute function private.reward_creator_referral_review();

create or replace function public.creator_admin_configure(p_user uuid,p_type text)
returns jsonb language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare v_bonus integer; v_name text; v_granted boolean:=false;
begin
 if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
 if p_type not in ('small','special','general') then raise exception '크리에이터 유형이 올바르지 않아요'; end if;
 if not exists(select 1 from public.profiles where id=p_user) then raise exception '회원을 찾을 수 없어요'; end if;
 v_bonus:=case p_type when 'small' then 20000 when 'special' then 50000 else 0 end;
 insert into private.creator_program_members(creator_id,program_type,active)
 values(p_user,p_type,true)
 on conflict(creator_id) do update set program_type=excluded.program_type,active=true,updated_at=now();
 insert into public.creator_invite_links(creator_id,active)
 values(p_user,true) on conflict(creator_id) do update set active=true;
 if v_bonus>0 and not exists(select 1 from private.creator_program_members where creator_id=p_user and initial_granted_at is not null) then
   update private.creator_program_members set initial_granted_at=now(),updated_at=now() where creator_id=p_user;
   insert into public.points(user_id,delta,kind,label,ref)
   values(p_user,v_bonus,'creator_initial','크리에이터 초기 보상','creator_initial:'||p_user::text)
   on conflict (user_id,ref) where (ref like 'creator_%' or ref like 'signup:%') do nothing;
   insert into private.creator_reward_log(admin_id,user_id,action,delta,reason)
   values(auth.uid(),p_user,'program_initial',v_bonus,case p_type when 'small' then '소형 크리에이터 초기 보상' else '특별 크리에이터 초기 보상' end);
   v_granted:=true;
 end if;
 update public.profiles set creator_badge=case p_type when 'small' then '소형 크리에이터' when 'special' then '파트너 크리에이터' else coalesce(creator_badge,'크리에이터') end where id=p_user;
 return jsonb_build_object('ok',true,'program_type',p_type,'initial_bonus',case when v_granted then v_bonus else 0 end);
end $$;
revoke all on function public.creator_admin_configure(uuid,text) from public,anon;
grant execute on function public.creator_admin_configure(uuid,text) to authenticated;

create or replace function public.creator_admin_list(p_query text default '')
returns jsonb language plpgsql stable security definer
set search_path=public,private,pg_temp as $$
begin
 if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
  'id',p.id,'nick',p.nick,'active',coalesce(c.active,false),'token',c.token,
  'referrals',(select count(*) from public.creator_referrals r where r.creator_id=p.id),
  'program_type',m.program_type,'creator_badge',p.creator_badge,
  'initial_granted',m.initial_granted_at is not null
 ) order by p.nick)
 from public.profiles p
 left join public.creator_invite_links c on c.creator_id=p.id
 left join private.creator_program_members m on m.creator_id=p.id
 where coalesce(p.nick,'') ilike '%'||coalesce(p_query,'')||'%'
 and (c.creator_id is not null or m.creator_id is not null or coalesce(p_query,'')<>'')), '[]'::jsonb);
end $$;
revoke all on function public.creator_admin_list(text) from public,anon;
grant execute on function public.creator_admin_list(text) to authenticated;

create or replace function public.creator_invite_claim(p_token uuid)
returns boolean language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare c uuid; v_type text; v_cap integer; v_count integer; v_signup integer;
begin
 if auth.uid() is null then return false; end if;
 select l.creator_id,m.program_type into c,v_type
 from public.creator_invite_links l
 join private.creator_program_members m on m.creator_id=l.creator_id and m.active=true
 where l.token=p_token and l.active=true;
 if c is null or c=auth.uid() then return false; end if;
 v_cap:=case v_type when 'small' then 500 when 'special' then 100 else 2147483647 end;
 perform pg_advisory_xact_lock(hashtext('creator:'||c::text));
 select count(*) into v_count from public.creator_referrals where creator_id=c;
 if v_count>=v_cap then return false; end if;
 insert into public.creator_referrals(creator_id,referred_user_id)
 values(c,auth.uid()) on conflict(referred_user_id) do nothing;
 if not found then return false; end if;
 v_signup:=case v_type when 'small' then 1000 when 'special' then 3000 else 0 end;
 if v_signup>0 then
   insert into public.points(user_id,delta,kind,label,ref)
   values(c,v_signup,'creator_referral','초대 가입 보상','creator_signup:'||auth.uid()::text)
   on conflict (user_id,ref) where (ref like 'creator_%' or ref like 'signup:%') do nothing;
 end if;
 update public.profiles set creator_badge=case
   when v_type='small' then '소형 크리에이터'
   when v_type='special' then '파트너 크리에이터'
   when (select count(*) from public.creator_referrals where creator_id=c)>=100 then '크리에이터 100'
   when (select count(*) from public.creator_referrals where creator_id=c)>=50 then '크리에이터 50'
   when (select count(*) from public.creator_referrals where creator_id=c)>=10 then '크리에이터 10'
   else '크리에이터' end
 where id=c;
 return true;
end $$;
revoke all on function public.creator_invite_claim(uuid) from public,anon;
grant execute on function public.creator_invite_claim(uuid) to authenticated;

create or replace function public.start_order(lid uuid, way text, addr text default null, p_points integer default 0)
returns jsonb language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare l public.listings; oid uuid; fee int; total int; bal int; use_pts int:=0; off boolean; cap numeric;
begin
 if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
 perform private.release_stale_orders();
 perform pg_advisory_xact_lock(hashtext('pts:'||auth.uid()::text));
 select * into l from public.listings where id=lid for update;
 if l.id is null then raise exception '없는 판매글이에요'; end if;
 if l.seller=auth.uid() then raise exception '내 책은 살 수 없어요'; end if;
 if l.status<>'on' then raise exception '이미 예약됐거나 팔린 책이에요'; end if;
 select coalesce(is_official,false) into off from public.profiles where id=l.seller;
 if not coalesce(off,false) and not l.buyback then raise exception '회원끼리의 안전결제는 아직 준비 중이에요. 구매 문의로 판매자와 이야기해 주세요'; end if;
 if l.buyback and way<>'ship' then raise exception '꽂다 매입 상품은 택배로만 받을 수 있어요'; end if;
 if (way='meet' and not l.meet) or (way='ship' and not l.ship) then raise exception '판매자가 받지 않는 거래 방법이에요'; end if;
 if way='ship' and coalesce(trim(addr),'')='' then raise exception '배송지를 적어주세요'; end if;
 fee:=case when way='ship' then 3500 else 0 end; total:=l.price+fee;
 if coalesce(p_points,0)>0 then
   select coalesce(sum(delta),0) into bal from public.points where user_id=auth.uid();
   cap:=private.points_usage_limit(auth.uid());
   use_pts:=greatest(0,least(p_points,bal,floor(total*cap)::int));
 end if;
 insert into public.orders(listing_id,buyer,seller,isbn,book,price,ship_fee,way,method,address,status,test,buyback,payout,payout_status,points_used,buyback_method)
 values(lid,auth.uid(),l.seller,l.isbn,l.book,l.price,fee,way,'toss',case when way='ship' then trim(addr) end,'pending',true,l.buyback,l.payout,
   case when l.buyback then 'pending' end,use_pts,l.buyback_method) returning id into oid;
 if use_pts>0 then
   insert into public.points(user_id,delta,kind,label,ref) values(auth.uid(),-use_pts,'use','『'||left(coalesce(l.book->>'title','책'),60)||'』 결제에 사용',oid::text);
 end if;
 update public.listings set status='reserved',updated_at=now() where id=lid;
 return jsonb_build_object('order_id',oid,'amount',total-use_pts,'points_used',use_pts,'order_name',left(coalesce(l.book->>'title','중고책'),90));
end $$;
revoke all on function public.start_order(uuid,text,text,integer) from public,anon;
grant execute on function public.start_order(uuid,text,text,integer) to authenticated;
