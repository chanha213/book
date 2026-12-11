-- 18. 토스페이먼츠 결제 연결 (결제위젯 v2)
-- 흐름: start_order → (브라우저) 토스 결제창 → successUrl로 돌아옴 → confirm_payment(서버가 시크릿 키로 승인)
--       cancel_order(결제된 주문) → 토스 결제 취소(환불)까지 함께 해요.
-- 시크릿 키는 private.app_secrets 'toss_secret_key' 에 넣어요(앱 코드나 채팅에 넣지 마세요).
--   지금은 토스 개발자 문서의 공개 테스트 키가 들어 있어요. 내 상점 키로 바꾸려면 SQL Editor에서:
--   update private.app_secrets set value = 'test_gsk_…(또는 live_gsk_…)' where name = 'toss_secret_key';

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('pending', 'paid', 'sent', 'confirmed', 'canceled'));
alter table public.orders drop constraint if exists orders_method_check;
alter table public.orders add constraint orders_method_check check (method in ('card', 'easy', 'bank', 'toss'));
alter table public.orders add column if not exists pay_key text;
alter table public.orders add column if not exists pay_method text;
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists receipt_url text;

insert into private.app_secrets (name, value) values ('toss_secret_key', 'test_gsk_docs_OaPz8L5KdmQXkzRz3y47BMw6')
on conflict (name) do nothing;

create or replace function private.toss_call(p_path text, p_body jsonb) returns jsonb
language plpgsql security definer set search_path = private, public, extensions, pg_temp as $$
declare k text; r extensions.http_response; j jsonb;
begin
  select value into k from private.app_secrets where name = 'toss_secret_key';
  if k is null then raise exception '결제 설정(toss_secret_key)이 아직 안 됐어요'; end if;
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '3000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '7000');
  select * into r from extensions.http(('POST', 'https://api.tosspayments.com' || p_path,
    array[extensions.http_header('Authorization', 'Basic ' || replace(encode(convert_to(k || ':', 'UTF8'), 'base64'), E'\n', ''))],
    'application/json', p_body::text)::extensions.http_request);
  begin j := r.content::jsonb; exception when others then j := jsonb_build_object('message', left(r.content, 200)); end;
  return jsonb_build_object('http', r.status, 'body', j, 'test', k like 'test_%');
end $$;
revoke all on function private.toss_call(text, jsonb) from public, anon, authenticated;

-- 30분 넘게 결제되지 않은 주문은 풀어 줘요(책은 다시 판매 중으로)
create or replace function private.release_stale_orders() returns void
language sql security definer set search_path = public, pg_temp as $$
  with s as (update public.orders set status = 'canceled', canceled_at = now()
             where status = 'pending' and created_at < now() - interval '30 minutes' returning listing_id)
  update public.listings set status = 'on', updated_at = now() where id in (select listing_id from s) and status = 'reserved';
$$;

-- 1) 결제 시작: 금액은 서버가 계산해요
create or replace function public.start_order(lid uuid, way text, addr text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare l public.listings; oid uuid; fee int;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  perform private.release_stale_orders();
  select * into l from public.listings where id = lid for update;
  if l.id is null then raise exception '없는 판매글이에요'; end if;
  if l.seller = auth.uid() then raise exception '내 책은 살 수 없어요'; end if;
  if l.status <> 'on' then raise exception '이미 예약됐거나 팔린 책이에요'; end if;
  if (way = 'meet' and not l.meet) or (way = 'ship' and not l.ship) then raise exception '판매자가 받지 않는 거래 방법이에요'; end if;
  if way = 'ship' and coalesce(trim(addr), '') = '' then raise exception '배송지를 적어주세요'; end if;
  fee := case when way = 'ship' then 3500 else 0 end;
  insert into public.orders (listing_id, buyer, seller, isbn, book, price, ship_fee, way, method, address, status, test)
    values (lid, auth.uid(), l.seller, l.isbn, l.book, l.price, fee, way, 'toss', case when way = 'ship' then trim(addr) end, 'pending', true)
    returning id into oid;
  update public.listings set status = 'reserved', updated_at = now() where id = lid;
  return jsonb_build_object('order_id', oid, 'amount', l.price + fee, 'order_name', left(coalesce(l.book->>'title', '중고책'), 90));
end $$;

-- 2) 결제 승인: 토스에서 돌아온 paymentKey · 금액을 확인하고 승인해요
create or replace function public.confirm_payment(p_order uuid, p_key text, p_amount int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders; res jsonb; b jsonb;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or o.buyer <> auth.uid() then raise exception '주문을 찾지 못했어요'; end if;
  if o.status in ('paid', 'sent', 'confirmed') then return jsonb_build_object('status', 'paid', 'listing_id', o.listing_id); end if;
  if o.status <> 'pending' then raise exception '결제 시간이 지나 주문이 취소됐어요. 다시 시도해 주세요'; end if;
  if p_amount <> o.price + o.ship_fee then raise exception '결제 금액이 주문과 달라요'; end if;
  res := private.toss_call('/v1/payments/confirm', jsonb_build_object('paymentKey', p_key, 'orderId', p_order::text, 'amount', p_amount));
  b := res->'body';
  if (res->>'http')::int <> 200 then raise exception '%', coalesce(b->>'message', '결제 승인에 실패했어요'); end if;
  if b->>'status' <> 'DONE' then   -- 가상계좌 등 입금 대기
    update public.orders set pay_key = p_key, pay_method = b->>'method' where id = p_order;
    return jsonb_build_object('status', lower(b->>'status'), 'listing_id', o.listing_id);
  end if;
  update public.orders set status = 'paid', pay_key = p_key, pay_method = b->>'method', paid_at = now(),
    receipt_url = b#>>'{receipt,url}', test = (res->>'test')::boolean where id = p_order;
  return jsonb_build_object('status', 'paid', 'method', b->>'method', 'receipt', b#>>'{receipt,url}', 'listing_id', o.listing_id);
end $$;

-- 3) 결제창에서 그만두면 주문을 풀어요
create or replace function public.abandon_order(p_order uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or o.buyer <> auth.uid() or o.status <> 'pending' then return; end if;
  update public.orders set status = 'canceled', canceled_at = now() where id = p_order;
  update public.listings set status = 'on', updated_at = now() where id = o.listing_id and status = 'reserved';
end $$;

-- 4) 취소: 실제 결제가 있으면 토스에 결제 취소(전액 환불)를 요청해요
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
  update public.orders set status = 'canceled', canceled_at = now() where id = oid;
  update public.listings set status = 'on', updated_at = now() where id = o.listing_id and status = 'reserved';
end $$;

revoke all on function public.start_order(uuid, text, text) from public, anon;
revoke all on function public.confirm_payment(uuid, text, int) from public, anon;
revoke all on function public.abandon_order(uuid) from public, anon;
grant execute on function public.start_order(uuid, text, text), public.confirm_payment(uuid, text, int), public.abandon_order(uuid), public.cancel_order(uuid) to authenticated;
