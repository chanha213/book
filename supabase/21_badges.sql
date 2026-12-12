-- 꽂다 · 이름 옆 배지: 꽂다 운영자(staff) · 작가(author)
-- 배지는 관리자만 줄 수 있어요(회원이 스스로 바꿀 수 없음). 작가 배지는 badge_note에 '『책 제목』 작가'처럼 적어요.
-- 작가에게 배지 주기 예:
--   update public.profiles set badge = 'author', badge_note = '『행동력 수업』 작가' where id = '회원 uuid';

alter table public.profiles add column if not exists badge text check (badge in ('staff', 'author'));
alter table public.profiles add column if not exists badge_note text check (char_length(badge_note) <= 60);

create or replace function public.profiles_guard() returns trigger language plpgsql set search_path = public, extensions, pg_temp as $$
begin
  if new.is_official is distinct from old.is_official and current_user in ('authenticated', 'anon') then raise exception '공식 판매자 표시는 관리자만 바꿀 수 있어요'; end if;
  if new.friend_code is distinct from old.friend_code and current_user in ('authenticated', 'anon') then raise exception '친구 코드는 바꿀 수 없어요'; end if;
  if (new.under14 is distinct from old.under14 or new.guardian_ok is distinct from old.guardian_ok) and current_user in ('authenticated', 'anon') then raise exception '보호자 동의 상태는 직접 바꿀 수 없어요'; end if;
  if (new.badge is distinct from old.badge or new.badge_note is distinct from old.badge_note) and current_user in ('authenticated', 'anon') then raise exception '배지는 관리자만 줄 수 있어요'; end if;
  return new;
end $$;

-- 새로 가입할 때도 배지를 스스로 넣지 못하게
create or replace function public.profiles_badge_insert() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if current_user in ('authenticated', 'anon') then new.badge := null; new.badge_note := null; end if;
  return new;
end $$;
drop trigger if exists profiles_badge_insert on public.profiles;
create trigger profiles_badge_insert before insert on public.profiles for each row execute function public.profiles_badge_insert();
