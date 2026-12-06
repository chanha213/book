-- 꽂다 · 4단계: '꽂다 공식' 중고책 판매자 표시
-- 03_trust_pay.sql까지 실행한 뒤, SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

alter table public.profiles add column if not exists is_official boolean not null default false;

-- 앱에서는 아무도 자기 계정을 '공식'으로 바꿀 수 없어요. SQL Editor(관리자)에서만 바꿀 수 있어요.
create or replace function public.profiles_guard() returns trigger language plpgsql as $$
begin
  if new.is_official is distinct from old.is_official and current_user in ('authenticated', 'anon') then
    raise exception '공식 판매자 표시는 관리자만 바꿀 수 있어요';
  end if;
  if new.friend_code is distinct from old.friend_code and current_user in ('authenticated', 'anon') then
    raise exception '친구 코드는 바꿀 수 없어요';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- ▼ 공식 판매 계정 지정: 아래 BOOK-000000 을 공식 판매에 쓸 계정의 친구 코드(마이 화면에 보여요)로 바꾼 뒤,
--   이 한 줄만 선택해서 실행하세요. 해제하려면 true 를 false 로 바꿔 실행하면 돼요.
-- update public.profiles set is_official = true where friend_code = 'BOOK-000000';
