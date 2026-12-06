-- 꽂다 · 2단계: 친구 간 상호 대출 · 중고 마켓
-- schema.sql을 먼저 실행한 뒤, SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

-- ---------- 상호 대출 ----------
create table if not exists public.loans (
  id uuid primary key default gen_random_uuid(),
  lender uuid not null references auth.users on delete cascade,
  borrower uuid not null references auth.users on delete cascade default auth.uid(),
  isbn text not null,
  book jsonb not null,
  weeks int not null check (weeks between 1 and 8),
  message text check (char_length(message) <= 200),
  status text not null default 'requested' check (status in ('requested', 'declined', 'canceled', 'active', 'returned')),
  due date,
  extend_weeks int check (extend_weeks between 1 and 4),
  nudged_at timestamptz,
  created_at timestamptz default now(),
  accepted_at timestamptz,
  returned_at timestamptz,
  check (lender <> borrower)
);
create index if not exists loans_lender on public.loans (lender, status);
create index if not exists loans_borrower on public.loans (borrower, status);

-- 누가 무엇을 바꿀 수 있는지 (빌린 사람 / 빌려준 사람)
create or replace function public.loans_guard() returns trigger language plpgsql as $$
begin
  if new.lender <> old.lender or new.borrower <> old.borrower or new.isbn <> old.isbn or new.weeks <> old.weeks then
    raise exception '바꿀 수 없는 항목이에요';
  end if;
  if auth.uid() = old.borrower then
    if new.status <> old.status and not ((old.status = 'requested' and new.status = 'canceled') or (old.status = 'active' and new.status = 'returned')) then
      raise exception '빌린 사람은 요청 취소나 반납만 할 수 있어요';
    end if;
    if new.due is distinct from old.due or new.nudged_at is distinct from old.nudged_at then raise exception '권한이 없어요'; end if;
  elsif auth.uid() = old.lender then
    if new.status <> old.status and not ((old.status = 'requested' and new.status in ('active', 'declined')) or (old.status = 'active' and new.status = 'returned')) then
      raise exception '빌려준 사람은 수락·거절·반납 확인만 할 수 있어요';
    end if;
    if new.extend_weeks is not null and new.extend_weeks is distinct from old.extend_weeks then raise exception '연장 요청은 빌린 사람만 할 수 있어요'; end if;
  end if;
  return new;
end $$;
drop trigger if exists loans_guard on public.loans;
create trigger loans_guard before update on public.loans for each row execute function public.loans_guard();

-- 친구의 책 중 지금 대출 중인 ISBN (친구 서재에서 '대출 중' 표시용)
create or replace function public.lent_isbns(owner uuid) returns setof text
language sql stable security definer set search_path = public as $$
  select l.isbn from public.loans l
  where l.lender = owner and l.status = 'active' and (owner = auth.uid() or public.are_friends(owner, auth.uid()));
$$;

alter table public.loans enable row level security;
drop policy if exists "loans read" on public.loans;
create policy "loans read" on public.loans for select to authenticated using (auth.uid() in (lender, borrower));
drop policy if exists "loans request" on public.loans;
create policy "loans request" on public.loans for insert to authenticated
  with check (borrower = auth.uid() and status = 'requested' and public.are_friends(lender, auth.uid()));
drop policy if exists "loans update" on public.loans;
create policy "loans update" on public.loans for update to authenticated using (auth.uid() in (lender, borrower)) with check (auth.uid() in (lender, borrower));

-- ---------- 중고 마켓 ----------
create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  seller uuid not null references auth.users on delete cascade default auth.uid(),
  isbn text,
  book jsonb not null,
  cond text not null check (cond in ('best', 'good', 'mid', 'low')),
  price int not null check (price between 0 and 10000000),
  offer boolean not null default true,
  meet boolean not null default true,
  ship boolean not null default false,
  lat double precision, lng double precision,   -- 약 1km 단위로 반올림한 위치
  note text check (char_length(note) <= 500),
  photos text[] not null default '{}',
  status text not null default 'on' check (status in ('on', 'reserved', 'sold')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists listings_status on public.listings (status, created_at desc);

create table if not exists public.listing_likes (
  listing_id uuid not null references public.listings on delete cascade,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  primary key (listing_id, user_id)
);

create table if not exists public.listing_offers (
  id bigint generated always as identity primary key,
  listing_id uuid not null references public.listings on delete cascade,
  buyer uuid not null references auth.users on delete cascade default auth.uid(),
  message text not null check (char_length(message) between 1 and 300),
  price int check (price between 0 and 10000000),
  reply text check (char_length(reply) <= 300),
  created_at timestamptz default now()
);

create or replace function public.is_seller(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.listings where id = lid and seller = auth.uid());
$$;

alter table public.listings enable row level security;
alter table public.listing_likes enable row level security;
alter table public.listing_offers enable row level security;

drop policy if exists "listings read" on public.listings;
create policy "listings read" on public.listings for select to authenticated using (true);
drop policy if exists "listings insert own" on public.listings;
create policy "listings insert own" on public.listings for insert to authenticated with check (seller = auth.uid());
drop policy if exists "listings update own" on public.listings;
create policy "listings update own" on public.listings for update to authenticated using (seller = auth.uid()) with check (seller = auth.uid());
drop policy if exists "listings delete own" on public.listings;
create policy "listings delete own" on public.listings for delete to authenticated using (seller = auth.uid());

drop policy if exists "listing likes own" on public.listing_likes;
create policy "listing likes own" on public.listing_likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "offers read" on public.listing_offers;
create policy "offers read" on public.listing_offers for select to authenticated using (buyer = auth.uid() or public.is_seller(listing_id));
drop policy if exists "offers insert" on public.listing_offers;
create policy "offers insert" on public.listing_offers for insert to authenticated with check (buyer = auth.uid() and not public.is_seller(listing_id));
drop policy if exists "offers reply" on public.listing_offers;
create policy "offers reply" on public.listing_offers for update to authenticated using (public.is_seller(listing_id)) with check (public.is_seller(listing_id));
drop policy if exists "offers delete" on public.listing_offers;
create policy "offers delete" on public.listing_offers for delete to authenticated using (buyer = auth.uid());

grant select, insert, update on public.loans to authenticated;
grant select, insert, update, delete on public.listings, public.listing_likes, public.listing_offers to authenticated;
grant execute on function public.lent_isbns(uuid), public.is_seller(uuid) to authenticated;

-- ---------- 판매 사진 저장소 ----------
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
drop policy if exists "photos read" on storage.objects;
create policy "photos read" on storage.objects for select using (bucket_id = 'photos');
drop policy if exists "photos upload own" on storage.objects;
create policy "photos upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "photos delete own" on storage.objects;
create policy "photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
