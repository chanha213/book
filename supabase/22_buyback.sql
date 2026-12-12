-- 꽂다 · 꽂다에 팔기(주문 연동 매입) + 꽂다 포인트
-- 회원이 판매가를 정해 '꽂다에 팔기'로 올리면, 마켓에는 꽂다 판매 상품으로 보여요.
-- 구매자가 결제하면 회원이 책을 구매자에게 직접 보내고(위탁배송), 구매자가 받았다고 확인하거나 발송 7일 뒤
-- 꽂다가 매입가(판매가 − 10%, 최소 500원)를 포인트(+20%)로 지급해요. 판매자는 꽂다라 반품 · 환불도 꽂다가 책임져요.
-- 포인트는 꽂다 판매 상품을 살 때 결제 금액의 절반까지 쓸 수 있어요. 여러 번 실행해도 괜찮아요.

-- ---------- 판매 글 ----------
alter table public.listings add column if not exists buyback boolean not null default false;
alter table public.listings add column if not exists payout int;

create or replace function public.buyback_payout(p int) returns int language sql immutable set search_path = pg_temp as $$
  select greatest(0, p - greatest(500, round(p * 0.1)::int))
$$;

-- 매입가는 서버가 계산해요. 주문이 들어온 글은 가격 · 판매 방법 · 상태를 회원이 바꿀 수 없어요
create or replace function public.listings_guard() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('authenticated', 'anon') and tg_op = 'UPDATE' then
    if old.status <> 'on' and (new.price is distinct from old.price or new.buyback is distinct from old.buyback) then
      raise exception '주문이 들어온 책은 가격이나 판매 방법을 바꿀 수 없어요';
    end if;
    if old.status = 'reserved' and new.status is distinct from old.status then
      raise exception '주문이 진행 중이에요. 주문 화면에서 보내거나 취소해 주세요';
    end if;
  end if;
  if new.buyback and exists (select 1 from public.profiles where id = new.seller and is_official) then new.buyback := false; end if;
  if new.buyback then
    if new.price < 1000 then raise exception '꽂다에 팔기는 1,000원부터 할 수 있어요'; end if;
    new.payout := public.buyback_payout(new.price); new.ship := true; new.meet := false; new.offer := false;
  else
    new.payout := null;
  end if;
  return new;
end $$;
drop trigger if exists listings_guard on public.listings;
create trigger listings_guard before insert or update on public.listings for each row execute function public.listings_guard();

-- ---------- 주문 ----------
alter table public.orders add column if not exists buyback boolean not null default false;
alter table public.orders add column if not exists payout int;
alter table public.orders add column if not exists payout_status text check (payout_status in ('pending', 'paid', 'void'));
alter table public.orders add column if not exists payout_at timestamptz;
alter table public.orders add column if not exists ship_no text check (char_length(ship_no) <= 40);
alter table public.orders add column if not exists points_used int not null default 0 check (points_used >= 0);

-- ---------- 꽂다 포인트 장부 ----------
create table if not exists public.points (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  delta int not null,
  kind text not null check (kind in ('buyback', 'use', 'refund', 'review', 'admin', 'expire')),
  label text check (char_length(label) <= 120),
  ref text,
  created_at timestamptz not null default now()
);
create index if not exists points_user on public.points (user_id, created_at desc);
create unique index if not exists points_once on public.points (user_id, kind, ref) where kind in ('buyback', 'refund', 'use') and ref is not null;
alter table public.points enable row level security;
drop policy if exists "points read own" on public.points;
create policy "points read own" on public.points for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.points from anon, authenticated;

create or replace function public.my_points() returns int language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(delta), 0)::int from public.points where user_id = auth.uid()
$$;

-- 매입가 지급(포인트 +20%). 한 주문에 한 번만
create or replace function private.buyback_settle(p_order uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or not o.buyback or coalesce(o.payout_status, '') = 'paid' or o.status not in ('sent', 'confirmed') then return; end if;
  insert into public.points (user_id, delta, kind, label, ref)
    -- 매입가 × 1.2 + 회원이 낸 택배비(구매자가 낸 배송비만큼, 1:1)
    values (o.seller, round(o.payout * 1.2)::int + coalesce(o.ship_fee, 0), 'buyback', '『' || left(coalesce(o.book->>'title', '책'), 60) || '』 꽂다 매입 · 택배비 포함', o.id::text)
    on conflict do nothing;
  update public.orders set payout_status = 'paid', payout_at = now() where id = o.id;
end $$;

-- 주문이 취소되면 쓴 포인트를 되돌려요
create or replace function private.refund_points(p_order uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.points (user_id, delta, kind, label, ref)
  select o.buyer, o.points_used, 'refund', '『' || left(coalesce(o.book->>'title', '책'), 60) || '』 주문 취소 · 포인트 되돌림', o.id::text
  from public.orders o where o.id = p_order and o.points_used > 0
  on conflict do nothing;
$$;

-- ---------- 결제 시작: 꽂다 공식 · 꽂다 매입 상품만, 포인트는 결제 금액의 절반까지 ----------
drop function if exists public.start_order(uuid, text, text);
create or replace function public.start_order(lid uuid, way text, addr text default null, p_points int default 0) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare l public.listings; oid uuid; fee int; total int; bal int; use_pts int := 0; off boolean;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  perform private.release_stale_orders();
  perform pg_advisory_xact_lock(hashtext('pts:' || auth.uid()::text));
  select * into l from public.listings where id = lid for update;
  if l.id is null then raise exception '없는 판매글이에요'; end if;
  if l.seller = auth.uid() then raise exception '내 책은 살 수 없어요'; end if;
  if l.status <> 'on' then raise exception '이미 예약됐거나 팔린 책이에요'; end if;
  select coalesce(is_official, false) into off from public.profiles where id = l.seller;
  if not coalesce(off, false) and not l.buyback then raise exception '회원끼리의 안전결제는 아직 준비 중이에요. 구매 문의로 판매자와 이야기해 주세요'; end if;
  if l.buyback and way <> 'ship' then raise exception '꽂다 매입 상품은 택배로만 받을 수 있어요'; end if;
  if (way = 'meet' and not l.meet) or (way = 'ship' and not l.ship) then raise exception '판매자가 받지 않는 거래 방법이에요'; end if;
  if way = 'ship' and coalesce(trim(addr), '') = '' then raise exception '배송지를 적어주세요'; end if;
  fee := case when way = 'ship' then 3500 else 0 end;
  total := l.price + fee;
  if coalesce(p_points, 0) > 0 then
    select coalesce(sum(delta), 0) into bal from public.points where user_id = auth.uid();
    use_pts := greatest(0, least(p_points, bal, floor(total * 0.5)::int));
  end if;
  insert into public.orders (listing_id, buyer, seller, isbn, book, price, ship_fee, way, method, address, status, test, buyback, payout, payout_status, points_used)
    values (lid, auth.uid(), l.seller, l.isbn, l.book, l.price, fee, way, 'toss', case when way = 'ship' then trim(addr) end, 'pending', true,
            l.buyback, l.payout, case when l.buyback then 'pending' end, use_pts)
    returning id into oid;
  if use_pts > 0 then
    insert into public.points (user_id, delta, kind, label, ref)
      values (auth.uid(), -use_pts, 'use', '『' || left(coalesce(l.book->>'title', '책'), 60) || '』 결제에 사용', oid::text);
  end if;
  update public.listings set status = 'reserved', updated_at = now() where id = lid;
  return jsonb_build_object('order_id', oid, 'amount', total - use_pts, 'points_used', use_pts, 'order_name', left(coalesce(l.book->>'title', '중고책'), 90));
end $$;

-- ---------- 결제 승인: 포인트를 뺀 금액과 맞는지 확인 ----------
create or replace function public.confirm_payment(p_order uuid, p_key text, p_amount int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders; res jsonb; b jsonb;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or o.buyer <> auth.uid() then raise exception '주문을 찾지 못했어요'; end if;
  if o.status in ('paid', 'sent', 'confirmed') then return jsonb_build_object('status', 'paid', 'listing_id', o.listing_id); end if;
  if o.status <> 'pending' then raise exception '결제 시간이 지나 주문이 취소됐어요. 다시 시도해 주세요'; end if;
  if p_amount <> o.price + o.ship_fee - o.points_used then raise exception '결제 금액이 주문과 달라요'; end if;
  res := private.toss_call('/v1/payments/confirm', jsonb_build_object('paymentKey', p_key, 'orderId', p_order::text, 'amount', p_amount));
  b := res->'body';
  if (res->>'http')::int <> 200 then raise exception '%', coalesce(b->>'message', '결제 승인에 실패했어요'); end if;
  if b->>'status' <> 'DONE' then
    update public.orders set pay_key = p_key, pay_method = b->>'method' where id = p_order;
    return jsonb_build_object('status', lower(b->>'status'), 'listing_id', o.listing_id);
  end if;
  update public.orders set status = 'paid', pay_key = p_key, pay_method = b->>'method', paid_at = now(),
    receipt_url = b#>>'{receipt,url}', test = (res->>'test')::boolean where id = p_order;
  return jsonb_build_object('status', 'paid', 'method', b->>'method', 'receipt', b#>>'{receipt,url}', 'listing_id', o.listing_id);
end $$;

-- ---------- 결제창을 닫거나, 30분 넘게 결제하지 않거나, 취소하면 포인트도 되돌려요 ----------
create or replace function public.abandon_order(p_order uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or o.buyer <> auth.uid() or o.status <> 'pending' then return; end if;
  update public.orders set status = 'canceled', canceled_at = now(), payout_status = case when o.buyback then 'void' end where id = p_order;
  update public.listings set status = 'on', updated_at = now() where id = o.listing_id and status = 'reserved';
  perform private.refund_points(p_order);
end $$;

create or replace function private.release_stale_orders() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin
  for r in update public.orders set status = 'canceled', canceled_at = now(), payout_status = case when buyback then 'void' end
           where status = 'pending' and created_at < now() - interval '30 minutes' returning id, listing_id loop
    update public.listings set status = 'on', updated_at = now() where id = r.listing_id and status = 'reserved';
    perform private.refund_points(r.id);
  end loop;
end $$;

create or replace function public.cancel_order(oid uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders; res jsonb;
begin
  select * into o from public.orders where id = oid for update;
  if o.id is null or auth.uid() not in (o.buyer, o.seller) then raise exception '권한이 없어요'; end if;
  if o.status <> 'paid' then raise exception '책을 보낸 뒤에는 취소할 수 없어요'; end if;
  if o.pay_key is not null then
    res := private.toss_call('/v1/payments/' || o.pay_key || '/cancel', jsonb_build_object('cancelReason', case when auth.uid() = o.buyer then '구매자 취소' else '판매자 취소' end));
    if (res->>'http')::int <> 200 and coalesce(res#>>'{body,code}', '') <> 'ALREADY_CANCELED_PAYMENT' then
      raise exception '환불 요청에 실패했어요: %', coalesce(res#>>'{body,message}', '알 수 없는 오류');
    end if;
  end if;
  update public.orders set status = 'canceled', canceled_at = now(), payout_status = case when o.buyback then 'void' end where id = oid;
  update public.listings set status = 'on', updated_at = now() where id = o.listing_id and status = 'reserved';
  perform private.refund_points(oid);
end $$;

-- ---------- 보냈어요: 매입 상품은 송장 번호가 꼭 있어야 해요 ----------
drop function if exists public.send_order(uuid);
create or replace function public.send_order(oid uuid, p_ship text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders;
begin
  select * into o from public.orders where id = oid for update;
  if o.id is null or o.seller <> auth.uid() or o.status <> 'paid' then raise exception '바꿀 수 없는 주문이에요'; end if;
  if o.buyback and coalesce(trim(p_ship), '') = '' then raise exception '송장 번호를 적어 주세요'; end if;
  update public.orders set status = 'sent', sent_at = now(), ship_no = nullif(left(trim(coalesce(p_ship, '')), 40), '') where id = oid;
end $$;

-- ---------- 받았어요(구매 확정): 매입 상품이면 회원에게 매입가 지급 ----------
create or replace function public.confirm_order(oid uuid, tags text[] default '{}') returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders; n int;
begin
  select * into o from public.orders where id = oid for update;
  if o.id is null or o.buyer <> auth.uid() then raise exception '구매자만 확정할 수 있어요'; end if;
  if o.status not in ('paid', 'sent') then raise exception '확정할 수 없는 주문이에요'; end if;
  if o.buyback and o.status <> 'sent' then raise exception '책이 아직 출발하지 않았어요'; end if;
  update public.orders set status = 'confirmed', confirmed_at = now() where id = oid;
  update public.listings set status = 'sold', updated_at = now() where id = o.listing_id;
  insert into public.praises (to_user, from_user, tag, ref) select o.seller, o.buyer, x, oid::text from unnest(tags) x where x in ('time', 'asdesc', 'pack') on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    insert into public.trust_events (user_id, delta, kind, label, other, ref)
      values (o.seller, 4, 'trade_review', '『' || coalesce(o.book->>'title', '책') || '』 중고 거래 후기', o.buyer, oid::text) on conflict do nothing;
  end if;
  perform private.buyback_settle(oid);
end $$;

-- 보낸 지 7일이 지나면 자동으로 받은 것으로 보고 매입가를 지급해요
create or replace function private.buyback_auto() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin
  for r in select id, listing_id from public.orders where buyback and status = 'sent' and sent_at < now() - interval '7 days' loop
    update public.orders set status = 'confirmed', confirmed_at = now() where id = r.id;
    update public.listings set status = 'sold', updated_at = now() where id = r.listing_id;
    perform private.buyback_settle(r.id);
  end loop;
end $$;
select cron.unschedule('kkotda-buyback-auto') where exists (select 1 from cron.job where jobname = 'kkotda-buyback-auto');
select cron.schedule('kkotda-buyback-auto', '23 4 * * *', 'select private.buyback_auto()');

-- ---------- 권한 ----------
revoke all on function public.place_order(uuid, text, text, text) from public, anon, authenticated;   -- 결제 없이 주문을 만들던 예전 시험용 함수
revoke all on function public.start_order(uuid, text, text, int) from public, anon;
revoke all on function public.send_order(uuid, text) from public, anon;
revoke all on function public.my_points() from public, anon;
revoke all on function public.confirm_order(uuid, text[]) from public, anon;
revoke all on function public.cancel_order(uuid) from public, anon;
revoke all on function public.abandon_order(uuid) from public, anon;
revoke all on function public.confirm_payment(uuid, text, int) from public, anon;
grant execute on function public.start_order(uuid, text, text, int), public.send_order(uuid, text), public.my_points(), public.confirm_order(uuid, text[]),
  public.cancel_order(uuid), public.abandon_order(uuid), public.confirm_payment(uuid, text, int) to authenticated;
revoke all on function private.buyback_settle(uuid), private.refund_points(uuid), private.buyback_auto() from public, anon, authenticated;
