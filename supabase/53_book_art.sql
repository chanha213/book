-- 53. 예스24 책등 · 뒷표지 캐시: ISBN → 예스24 상품 번호와 책등 비율
--     spine 엣지 함수(service role)만 써요. 누구나 읽을 수 있어요(이미지 주소일 뿐이에요).
create table if not exists public.book_art (
  isbn text primary key check (isbn ~ '^97[89][0-9]{10}$'),
  item_id text,                 -- 예스24 상품 번호 (없으면 null)
  side_ar real,                 -- 책등 가로/세로 (책등 사진이 없으면 null)
  has_back boolean default false,
  checked_at timestamptz not null default now()
);
alter table public.book_art enable row level security;
drop policy if exists book_art_read on public.book_art;
create policy book_art_read on public.book_art for select using (true);
revoke insert, update, delete on public.book_art from anon, authenticated;

-- 예스24 키는 Vault에 넣어요 (SQL 편집기에서 직접: select vault.create_secret('키', 'yes24_api_key');)
-- spine 함수(service role)만 꺼내 읽어요
create or replace function public.yes24_key() returns text
language sql stable security definer set search_path = vault, pg_temp as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'yes24_api_key' order by created_at desc limit 1
$$;
revoke all on function public.yes24_key() from public, anon, authenticated;
grant execute on function public.yes24_key() to service_role;

-- 이 프로젝트는 새 표에 기본 권한이 없어요: 읽기는 모두, 쓰기는 service role만
grant select on public.book_art to anon, authenticated;
grant select, insert, update on public.book_art to service_role;

-- 그 판에 책등이 없으면 같은 제목 · 지은이의 다른 판 책등을 써요 (그 상품 번호)
alter table public.book_art add column if not exists side_id text;
