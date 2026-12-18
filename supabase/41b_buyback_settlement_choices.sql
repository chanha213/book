-- 41b. (GPT가 서버에 직접 적용 · 20261213235132 buyback_settlement_choices) 꽂다에 팔기 정산 방식: 현금 90% · 포인트 105%, 판매가 120%
--      (listings_guard는 뒤에 다시 고쳐져 buyback_base를 써요 · start_order는 41e에서 등급별 포인트 한도로 바뀌었어요)

alter table public.listings add column if not exists buyback_method text not null default 'points' check (buyback_method in ('cash','points'));
alter table public.orders add column if not exists buyback_method text not null default 'points' check (buyback_method in ('cash','points'));

create or replace function public.buyback_payout(p int) returns int
language sql immutable set search_path=pg_temp as $$ select greatest(0, round(p * 0.9)::int) $$;

create or replace function public.listings_guard() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare v_base int;
begin
  if current_user in ('authenticated','anon') and tg_op='UPDATE' then
    if old.status <> 'on' and (new.price is distinct from old.price or new.buyback is distinct from old.buyback or new.buyback_method is distinct from old.buyback_method) then
      raise exception '주문이 들어온 책은 가격이나 판매 방법을 바꿀 수 없어요';
    end if;
    if old.status='reserved' and new.status is distinct from old.status then
      raise exception '주문이 진행 중이에요. 주문 화면에서 보내거나 취소해 주세요';
    end if;
  end if;
  if new.buyback and exists(select 1 from public.profiles where id=new.seller and is_official) then new.buyback:=false; end if;
  if new.buyback then
    v_base:=new.price;
    if v_base < 1000 then raise exception '꽂다에 팔기는 1,000원부터 할 수 있어요'; end if;
    new.payout:=case when new.buyback_method='cash' then round(v_base*0.9)::int else round(v_base*1.05)::int end;
    new.price:=round(v_base*1.2)::int;
    new.ship:=true; new.meet:=false; new.offer:=false;
  else
    new.payout:=null; new.buyback_method:='points';
  end if;
  return new;
end $$;

create or replace function private.buyback_settle(p_order uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare o public.orders;
begin
  select * into o from public.orders where id=p_order for update;
  if o.id is null or not o.buyback or coalesce(o.payout_status,'')='paid' or o.status not in ('sent','confirmed') then return; end if;
  if o.buyback_method='points' then
    insert into public.points(user_id,delta,kind,label,ref)
    values(o.seller, o.payout + coalesce(o.ship_fee,0), 'buyback',
      '『'||left(coalesce(o.book->>'title','책'),60)||'』 꽂다 매입 · 포인트 정산 · 택배비 포함', o.id::text)
    on conflict do nothing;
    update public.orders set payout_status='paid',payout_at=now() where id=o.id;
  else
    -- 현금은 운영자가 계좌이체 후 별도 처리
    update public.orders set payout_status='pending' where id=o.id;
  end if;
end $$;

drop function if exists public.start_order(uuid,text,text);
create or replace function public.start_order(lid uuid, way text, addr text default null, p_points int default 0) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare l public.listings; oid uuid; fee int; total int; bal int; use_pts int:=0; off boolean;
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
    use_pts:=greatest(0,least(p_points,bal,floor(total*0.5)::int));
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
revoke all on function public.start_order(uuid,text,text,int) from public,anon;
grant execute on function public.start_order(uuid,text,text,int) to authenticated;
