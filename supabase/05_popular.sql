-- 꽂다 · 5단계: 홈 '분야별 인기 도서' (도서관 정보나루 인기 대출 도서)
-- 04_official.sql까지 실행한 뒤, SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 목록은 '꽂다 공식' 계정이 정보나루 인증키를 넣은 기기에서 앱을 열 때 하루에 한 번 갱신돼요.
-- 다른 사용자는 저장된 목록을 읽기만 해요(인증키가 공개되지 않아요).

create table if not exists public.popular_books (
  kdc text not null,          -- 한국십진분류 대분류 번호 ('' = 전체)
  rank int not null,
  isbn text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (kdc, rank)
);

create or replace function public.is_official_me() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_official from public.profiles where id = auth.uid()), false);
$$;

alter table public.popular_books enable row level security;
drop policy if exists "popular read" on public.popular_books;
create policy "popular read" on public.popular_books for select to anon, authenticated using (true);
drop policy if exists "popular write official" on public.popular_books;
create policy "popular write official" on public.popular_books for all to authenticated using (public.is_official_me()) with check (public.is_official_me());

grant select on public.popular_books to anon, authenticated;
grant insert, update, delete on public.popular_books to authenticated;
grant execute on function public.is_official_me() to authenticated;
