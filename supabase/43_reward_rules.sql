-- ※ 아직 서버에 적용 전이에요 (운영자 확인 대기). 적용하면 이 줄을 지워요.
-- 43. 보상 규칙 정리 (계정 여러 개로 포인트 모으기 · 끝없는 보상 막기)
--   ① 운영 기록에 크리에이터 배지 지급/회수 · 초기 보상이 빠져 있어 배지 지급 · 소형/특별 지정이 늘 실패하던 버그
--   ② 가입 1,000P: 가입하자마자 → 책 3권을 꽂으면 (빈 계정을 여러 개 만들어 받는 것 막기 · 첫 사용을 이끌어요)
--   ③ 크리에이터 초대 가입 보상(1,000 · 3,000P): 링크로 가입하자마자 → 초대한 회원이 책을 기준 권수(기본 3권) 꽂으면
--   ④ 초대 회원 독서록 보상: 끝없이 → 초대 회원 1명당 3편까지, 200자 이상 · 서로 다른 책만 (공개 독서록 500P와 같은 기준)
--   ⑤ 기록: 서버에 직접 고쳐져 있던 listings_guard(매입 기준가 buyback_base로 계산)를 파일에도 남겨요

-- ①
alter table private.creator_reward_log drop constraint if exists creator_reward_log_action_check;
alter table private.creator_reward_log add constraint creator_reward_log_action_check
  check (action in ('grant_points','revoke_points','grant_badge','revoke_badge','grant_creator_badge','revoke_creator_badge','program_initial'));

-- ② · ③ 책을 꽂을 때 확인
drop trigger if exists profiles_signup_points on public.profiles;

create or replace function private.reward_on_books() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare n int; need int; c uuid; v_type text; v_signup int;
begin
  select count(*) into n from public.books where user_id = new.user_id;
  if n >= 3 then   -- ② 가입 축하
    insert into public.points(user_id, delta, kind, label, ref)
    values (new.user_id, 1000, 'signup', '가입 축하 · 책 3권 꽂기', 'signup:' || new.user_id::text)
    on conflict (user_id, ref) where (ref like 'creator_%' or ref like 'signup:%') do nothing;
  end if;
  select r.creator_id, m.program_type into c, v_type from public.creator_referrals r
    join private.creator_program_members m on m.creator_id = r.creator_id and m.active
    where r.referred_user_id = new.user_id;
  if c is not null then   -- ③ 크리에이터 초대 가입 보상
    select coalesce(invite_books_required, 3) into need from public.creator_program_settings where id = true;
    v_signup := case v_type when 'small' then 1000 when 'special' then 3000 else 0 end;
    if v_signup > 0 and n >= coalesce(need, 3) then
      insert into public.points(user_id, delta, kind, label, ref)
      values (c, v_signup, 'creator_referral', '초대 회원 책 ' || coalesce(need, 3) || '권 꽂기 보상', 'creator_signup:' || new.user_id::text)
      on conflict (user_id, ref) where (ref like 'creator_%' or ref like 'signup:%') do nothing;
    end if;
  end if;
  return new;
end $$;
revoke all on function private.reward_on_books() from public, anon, authenticated;
drop trigger if exists books_reward on public.books;
create trigger books_reward after insert on public.books for each row execute function private.reward_on_books();

-- ③ 초대는 기록만 (보상은 책을 꽂을 때)
create or replace function public.creator_invite_claim(p_token uuid)
returns boolean language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare c uuid; v_type text; v_cap integer; v_count integer; n integer;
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
 select count(*) into n from public.creator_referrals where creator_id=c;
 update public.profiles set creator_badge=case
   when v_type='small' then '소형 크리에이터'
   when v_type='special' then '파트너 크리에이터'
   when n>=100 then '크리에이터 100'
   when n>=50 then '크리에이터 50'
   when n>=10 then '크리에이터 10'
   else '크리에이터' end
 where id=c;
 return true;
end $$;
revoke all on function public.creator_invite_claim(uuid) from public,anon;
grant execute on function public.creator_invite_claim(uuid) to authenticated;

-- ④ 초대 회원 독서록 보상: 1명당 3편 · 200자 이상 · 서로 다른 책
create or replace function private.reward_creator_referral_review()
returns trigger language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare v_creator uuid; v_type text; v_reward integer; isbn text; len integer; got integer;
begin
  if new.status <> 'pub' or new.vis <> 'all' then return new; end if;
  if tg_op='UPDATE' and old.status='pub' and old.vis='all' then return new; end if;
  select r.creator_id,m.program_type into v_creator,v_type
    from public.creator_referrals r
    join private.creator_program_members m on m.creator_id=r.creator_id and m.active
   where r.referred_user_id=new.user_id
   limit 1;
  if v_creator is null then return new; end if;
  v_reward := case v_type when 'small' then 1000 when 'special' then 2000 else 0 end;
  if v_reward = 0 then return new; end if;
  isbn := nullif(trim(coalesce(new.data->>'isbn','')),'');
  len := char_length(regexp_replace(regexp_replace(coalesce(new.data->>'body',''),'<[^>]*>','','g'),'([[:space:]]|&nbsp;)+','','g'));
  if isbn is null or len < 200 then return new; end if;
  perform pg_advisory_xact_lock(hashtext('creator-review:'||new.user_id::text));
  select count(*) into got from public.points where user_id = v_creator and ref like 'creator_review:' || new.user_id::text || ':%';
  if got >= 3 then return new; end if;
  insert into public.points(user_id,delta,kind,label,ref)
  values(v_creator,v_reward,'creator_referral','초대 회원 독서록 보상','creator_review:'||new.user_id::text||':'||isbn)
  on conflict (user_id,ref) where (ref like 'creator_%' or ref like 'signup:%') do nothing;
  return new;
end $$;

-- ⑤ 매입 기준가(buyback_base)로 계산: 주문 · 상태 변경 때 판매가가 다시 1.2배 되지 않게
create or replace function public.listings_guard() returns trigger
language plpgsql set search_path to 'public', 'pg_temp' as $function$
declare v_base int;
begin
  if current_user in ('authenticated','anon') and tg_op='UPDATE' then
    if old.status <> 'on' and (new.price is distinct from old.price or new.buyback is distinct from old.buyback or new.buyback_method is distinct from old.buyback_method) then
      raise exception '주문이 들어온 책은 가격이나 판매 방법을 바꿀 수 없어요';
    end if;
    if old.status='reserved' and new.status is distinct from old.status then raise exception '주문이 진행 중이에요. 주문 화면에서 보내거나 취소해 주세요'; end if;
  end if;
  if new.buyback and exists(select 1 from public.profiles where id=new.seller and is_official) then new.buyback:=false; end if;
  if new.buyback then
    if tg_op='UPDATE' and old.buyback then v_base:=coalesce(old.buyback_base,round(old.price/1.2)::int);
    else v_base:=new.price; end if;
    if v_base<1000 then raise exception '꽂다에 팔기는 1,000원부터 할 수 있어요'; end if;
    new.buyback_base:=v_base;
    new.payout:=case when new.buyback_method='cash' then round(v_base*0.9)::int else round(v_base*1.05)::int end;
    new.price:=round(v_base*1.2)::int;
    new.ship:=true; new.meet:=false; new.offer:=false;
  else
    new.payout:=null; new.buyback_base:=null; new.buyback_method:='points';
  end if;
  return new;
end $function$;
