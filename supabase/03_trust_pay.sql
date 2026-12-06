-- 꽂다 · 3단계: 책 두께(신뢰 지표) · 안전결제(테스트 모드) · 연체료 · 정산
-- schema.sql, 02_loans_market.sql을 먼저 실행한 뒤, SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 결제는 아직 결제대행사(PG)와 연결되지 않은 테스트 모드예요. 실제로 돈이 오가지 않고 기록만 남아요.

-- ---------- 책 두께 ----------
-- 모든 회원은 100쪽에서 시작하고, 아래 기록의 합만큼 두꺼워지거나 얇아져요.
-- 기록은 서버 함수(반납 확인·구매 확정)만 남길 수 있어요. 앱에서 직접 쓰지 못해요.
create table if not exists public.trust_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  delta int not null,
  kind text not null check (kind in ('return_ok', 'return_late', 'lent_back', 'trade_review', 'noshow')),
  label text not null,
  other uuid references auth.users on delete set null,
  ref text not null,
  created_at timestamptz default now(),
  unique (user_id, kind, ref)
);
create index if not exists trust_events_user on public.trust_events (user_id, created_at desc);

create table if not exists public.praises (
  id bigint generated always as identity primary key,
  to_user uuid not null references auth.users on delete cascade,
  from_user uuid references auth.users on delete set null,
  tag text not null check (tag in ('time', 'clean', 'asdesc', 'pack')),
  ref text not null,
  created_at timestamptz default now(),
  unique (from_user, tag, ref)
);
create index if not exists praises_to on public.praises (to_user);

alter table public.trust_events enable row level security;
alter table public.praises enable row level security;
drop policy if exists "trust own" on public.trust_events;
create policy "trust own" on public.trust_events for select to authenticated using (user_id = auth.uid());
drop policy if exists "praises own" on public.praises;
create policy "praises own" on public.praises for select to authenticated using (to_user = auth.uid());

-- 다른 사람의 책 두께(숫자만) 보기
create or replace function public.trust_pages(ids uuid[]) returns table (id uuid, pages int)
language sql stable security definer set search_path = public as $$
  select u.id, greatest(0, 100 + coalesce((select sum(t.delta) from public.trust_events t where t.user_id = u.id), 0))::int
  from unnest(ids) as u(id);
$$;

-- ---------- 상호 대출: 반납은 빌려준 사람이 확인 ----------
alter table public.loans add column if not exists return_claimed_at timestamptz;

create or replace function public.loans_guard() returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('kkot.rpc', true), '') = '1' then return new; end if;   -- 서버 함수 안에서 바꾸는 경우
  if new.lender <> old.lender or new.borrower <> old.borrower or new.isbn <> old.isbn or new.weeks <> old.weeks then
    raise exception '바꿀 수 없는 항목이에요';
  end if;
  if new.returned_at is distinct from old.returned_at or (new.status = 'returned' and old.status <> 'returned') then
    raise exception '반납은 빌려준 사람이 확인해야 끝나요';
  end if;
  if auth.uid() = old.borrower then
    if new.status <> old.status and not (old.status = 'requested' and new.status = 'canceled') then
      raise exception '빌린 사람은 요청 취소만 할 수 있어요';
    end if;
    if new.due is distinct from old.due or new.nudged_at is distinct from old.nudged_at then raise exception '권한이 없어요'; end if;
    if new.return_claimed_at is distinct from old.return_claimed_at and (old.status <> 'active' or old.return_claimed_at is not null) then
      raise exception '반납 알림은 한 번만 보낼 수 있어요';
    end if;
  elsif auth.uid() = old.lender then
    if new.status <> old.status and not (old.status = 'requested' and new.status in ('active', 'declined')) then
      raise exception '빌려준 사람은 수락·거절만 할 수 있어요';
    end if;
    if new.extend_weeks is not null and new.extend_weeks is distinct from old.extend_weeks then raise exception '연장 요청은 빌린 사람만 할 수 있어요'; end if;
    if new.return_claimed_at is distinct from old.return_claimed_at then raise exception '권한이 없어요'; end if;
  end if;
  return new;
end $$;

-- 연체료 (하루 100원) · 테스트 모드라 실제 청구는 없어요
create table if not exists public.fees (
  id bigint generated always as identity primary key,
  loan_id uuid unique references public.loans on delete set null,
  payer uuid not null references auth.users on delete cascade,
  payee uuid not null references auth.users on delete cascade,
  book jsonb not null,
  days int not null check (days > 0),
  amount int not null check (amount >= 0),
  created_at timestamptz default now()
);
alter table public.fees enable row level security;
drop policy if exists "fees read" on public.fees;
create policy "fees read" on public.fees for select to authenticated using (auth.uid() in (payer, payee));

-- 빌려준 사람이 반납을 확인: 책 두께 반영 + 칭찬 + 연체료
create or replace function public.confirm_return(lid uuid, tags text[] default '{}') returns int
language plpgsql security definer set search_path = public as $$
declare l public.loans; back timestamptz; late int; t text;
begin
  select * into l from public.loans where id = lid for update;
  if l.id is null or l.lender <> auth.uid() then raise exception '빌려준 사람만 반납을 확인할 수 있어요'; end if;
  if l.status <> 'active' then raise exception '대출 중인 책이 아니에요'; end if;
  back := coalesce(l.return_claimed_at, now());
  late := greatest(0, (back at time zone 'Asia/Seoul')::date - l.due);
  t := '『' || coalesce(l.book->>'title', '책') || '』';
  perform set_config('kkot.rpc', '1', true);
  update public.loans set status = 'returned', returned_at = back where id = lid;
  if late = 0 then
    insert into public.trust_events (user_id, delta, kind, label, other, ref) values (l.borrower, 6, 'return_ok', t || ' 약속한 날 반납', l.lender, lid::text) on conflict do nothing;
  else
    insert into public.trust_events (user_id, delta, kind, label, other, ref) values (l.borrower, -3 * late, 'return_late', t || ' 반납 ' || late || '일 늦음', l.lender, lid::text) on conflict do nothing;
    insert into public.fees (loan_id, payer, payee, book, days, amount) values (lid, l.borrower, l.lender, l.book, late, 100 * late) on conflict do nothing;
  end if;
  insert into public.trust_events (user_id, delta, kind, label, other, ref) values (l.lender, 2, 'lent_back', t || ' 돌려받음', l.borrower, lid::text) on conflict do nothing;
  insert into public.praises (to_user, from_user, tag, ref)
    select l.borrower, l.lender, x, lid::text from unnest(tags) x where x in ('time', 'clean') on conflict do nothing;
  return late;
end $$;

-- ---------- 안전결제 (테스트 모드) ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings on delete set null,
  buyer uuid not null references auth.users on delete cascade,
  seller uuid not null references auth.users on delete cascade,
  isbn text,
  book jsonb not null,
  price int not null check (price >= 0),
  ship_fee int not null default 0,
  way text not null check (way in ('meet', 'ship')),
  method text not null check (method in ('card', 'easy', 'bank')),
  address text check (char_length(address) <= 200),
  status text not null default 'paid' check (status in ('paid', 'sent', 'confirmed', 'canceled')),
  test boolean not null default true,
  created_at timestamptz default now(),
  sent_at timestamptz, confirmed_at timestamptz, canceled_at timestamptz,
  check (buyer <> seller)
);
create index if not exists orders_buyer on public.orders (buyer, created_at desc);
create index if not exists orders_seller on public.orders (seller, created_at desc);
alter table public.orders enable row level security;
drop policy if exists "orders read" on public.orders;
create policy "orders read" on public.orders for select to authenticated using (auth.uid() in (buyer, seller));

create or replace function public.place_order(lid uuid, way text, method text, addr text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare l public.listings; oid uuid;
begin
  select * into l from public.listings where id = lid for update;
  if l.id is null then raise exception '없는 판매글이에요'; end if;
  if l.seller = auth.uid() then raise exception '내 책은 살 수 없어요'; end if;
  if l.status <> 'on' then raise exception '이미 예약됐거나 팔린 책이에요'; end if;
  if (way = 'meet' and not l.meet) or (way = 'ship' and not l.ship) then raise exception '판매자가 받지 않는 거래 방법이에요'; end if;
  if way = 'ship' and coalesce(trim(addr), '') = '' then raise exception '배송지를 적어주세요'; end if;
  insert into public.orders (listing_id, buyer, seller, isbn, book, price, ship_fee, way, method, address)
    values (lid, auth.uid(), l.seller, l.isbn, l.book, l.price, case when way = 'ship' then 3500 else 0 end, way, method, case when way = 'ship' then trim(addr) end)
    returning id into oid;
  update public.listings set status = 'reserved', updated_at = now() where id = lid;
  return oid;
end $$;

create or replace function public.send_order(oid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.orders set status = 'sent', sent_at = now() where id = oid and seller = auth.uid() and status = 'paid';
  if not found then raise exception '바꿀 수 없는 주문이에요'; end if;
end $$;

create or replace function public.confirm_order(oid uuid, tags text[] default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders; n int;
begin
  select * into o from public.orders where id = oid for update;
  if o.id is null or o.buyer <> auth.uid() then raise exception '구매자만 확정할 수 있어요'; end if;
  if o.status not in ('paid', 'sent') then raise exception '확정할 수 없는 주문이에요'; end if;
  update public.orders set status = 'confirmed', confirmed_at = now() where id = oid;
  update public.listings set status = 'sold', updated_at = now() where id = o.listing_id;
  insert into public.praises (to_user, from_user, tag, ref)
    select o.seller, o.buyer, x, oid::text from unnest(tags) x where x in ('time', 'asdesc', 'pack') on conflict do nothing;
  get diagnostics n = row_count;
  if n > 0 then
    insert into public.trust_events (user_id, delta, kind, label, other, ref)
      values (o.seller, 4, 'trade_review', '『' || coalesce(o.book->>'title', '책') || '』 중고 거래 후기', o.buyer, oid::text) on conflict do nothing;
  end if;
end $$;

create or replace function public.cancel_order(oid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = oid for update;
  if o.id is null or auth.uid() not in (o.buyer, o.seller) then raise exception '권한이 없어요'; end if;
  if o.status <> 'paid' then raise exception '책을 보낸 뒤에는 취소할 수 없어요'; end if;
  update public.orders set status = 'canceled', canceled_at = now() where id = oid;
  update public.listings set status = 'on', updated_at = now() where id = o.listing_id and status = 'reserved';
end $$;

-- 정산 계좌 (은행 이름과 끝 4자리만 저장)
create table if not exists public.pay_accounts (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  bank text not null check (char_length(bank) between 1 and 20),
  last4 text not null check (last4 ~ '^[0-9]{4}$'),
  updated_at timestamptz default now()
);
alter table public.pay_accounts enable row level security;
drop policy if exists "pay accounts own" on public.pay_accounts;
create policy "pay accounts own" on public.pay_accounts for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on public.trust_events, public.praises, public.fees, public.orders to authenticated;
grant select, insert, update, delete on public.pay_accounts to authenticated;
grant execute on function public.trust_pages(uuid[]), public.confirm_return(uuid, text[]), public.place_order(uuid, text, text, text),
  public.send_order(uuid), public.confirm_order(uuid, text[]), public.cancel_order(uuid) to authenticated;
revoke execute on function public.trust_pages(uuid[]), public.confirm_return(uuid, text[]), public.place_order(uuid, text, text, text),
  public.send_order(uuid), public.confirm_order(uuid, text[]), public.cancel_order(uuid) from public, anon;
