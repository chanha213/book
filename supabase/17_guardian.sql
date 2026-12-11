-- 17. 만 14세 미만 법정대리인(보호자) 동의
-- 개인정보 보호법 제22조의2: 만 14세 미만 아동의 개인정보를 처리하려면 법정대리인의 동의가 필요해요.
--   · 동의를 받기 위한 법정대리인의 이름·연락처는 아동에게서 직접 받을 수 있어요.
--   · 동의를 확인하지 못하면 수집한 날부터 5일 안에 파기해요 (아래 cron).
-- 흐름: 가입 화면에서 '만 14세 미만' → request_guardian(보호자 이름, 연락처) → 아이가 링크를 보호자에게 보냄
--       → 보호자가 guardian.html?t=토큰 에서 동의/거부 → guardian_decide → profiles.guardian_ok = true

alter table public.profiles add column if not exists under14 boolean not null default false;
alter table public.profiles add column if not exists guardian_ok boolean not null default false;

create table if not exists public.guardian_consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null default gen_random_uuid() unique,
  guardian_name text not null check (char_length(guardian_name) between 1 and 30),
  guardian_contact text not null check (char_length(guardian_contact) between 5 and 80),
  relation text,
  status text not null default 'pending' check (status in ('pending', 'ok', 'denied')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_name text,
  decided_ip text,
  decided_ua text
);
alter table public.guardian_consents enable row level security;
drop policy if exists "guardian own read" on public.guardian_consents;
create policy "guardian own read" on public.guardian_consents for select to authenticated using (user_id = auth.uid());
grant select on public.guardian_consents to authenticated;

-- 아이(본인)가 under14 · guardian_ok 를 직접 바꾸지 못하게 해요 (아래 함수만 바꿀 수 있어요)
create or replace function public.profiles_guard() returns trigger language plpgsql
set search_path = public, extensions, pg_temp as $$
begin
  if new.is_official is distinct from old.is_official and current_user in ('authenticated', 'anon') then
    raise exception '공식 판매자 표시는 관리자만 바꿀 수 있어요';
  end if;
  if new.friend_code is distinct from old.friend_code and current_user in ('authenticated', 'anon') then
    raise exception '친구 코드는 바꿀 수 없어요';
  end if;
  if (new.under14 is distinct from old.under14 or new.guardian_ok is distinct from old.guardian_ok) and current_user in ('authenticated', 'anon') then
    raise exception '보호자 동의 상태는 직접 바꿀 수 없어요';
  end if;
  return new;
end $$;

-- 아이: 보호자 정보를 넣고 동의 링크 토큰을 받아요 (다시 부르면 새 토큰, 보호자 정보 갱신)
create or replace function public.request_guardian(p_name text, p_contact text) returns uuid
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare v_token uuid;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if exists (select 1 from guardian_consents where user_id = auth.uid() and status = 'ok') then
    raise exception '이미 보호자 동의를 받았어요';
  end if;
  insert into guardian_consents (user_id, guardian_name, guardian_contact)
  values (auth.uid(), btrim(p_name), btrim(p_contact))
  on conflict (user_id) do update set guardian_name = excluded.guardian_name, guardian_contact = excluded.guardian_contact,
    token = gen_random_uuid(), status = 'pending', decided_at = null, decided_name = null, decided_ip = null, decided_ua = null
  returning token into v_token;
  update profiles set under14 = true, guardian_ok = false where id = auth.uid();
  return v_token;
end $$;

-- 보호자 페이지: 토큰으로 어떤 아이의 요청인지 보여줘요 (닉네임과 상태만)
create or replace function public.guardian_view(p_token uuid) returns jsonb
language sql security definer set search_path = public, extensions, pg_temp as $$
  select jsonb_build_object('nick', p.nick, 'status', g.status, 'requested_at', g.requested_at,
                            'expires_at', g.requested_at + interval '5 days', 'guardian', g.guardian_name)
  from guardian_consents g join profiles p on p.id = g.user_id
  where g.token = p_token;
$$;

-- 보호자 페이지: 동의 또는 거부. 동의 시각·IP·브라우저를 증빙으로 남겨요
create or replace function public.guardian_decide(p_token uuid, p_name text, p_relation text, p_agree boolean) returns text
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare g guardian_consents; h json;
begin
  select * into g from guardian_consents where token = p_token for update;
  if not found then raise exception '링크가 올바르지 않거나 만료됐어요'; end if;
  if g.status <> 'pending' then return g.status; end if;
  if g.requested_at < now() - interval '5 days' then raise exception '동의 기한(5일)이 지났어요. 아이에게 다시 요청해 달라고 해 주세요'; end if;
  if coalesce(btrim(p_name), '') = '' then raise exception '보호자 성함을 적어 주세요'; end if;
  if p_relation not in ('부', '모', '법정대리인') then raise exception '관계를 골라 주세요'; end if;
  begin h := current_setting('request.headers', true)::json; exception when others then h := null; end;
  update guardian_consents set status = case when p_agree then 'ok' else 'denied' end, decided_at = now(),
    decided_name = left(btrim(p_name), 30), relation = p_relation,
    decided_ip = left(coalesce(h->>'x-forwarded-for', h->>'x-real-ip'), 100), decided_ua = left(h->>'user-agent', 300)
  where user_id = g.user_id;
  if p_agree then update profiles set guardian_ok = true where id = g.user_id; end if;
  return case when p_agree then 'ok' else 'denied' end;
end $$;

revoke all on function public.request_guardian(text, text) from public, anon;
grant execute on function public.request_guardian(text, text) to authenticated;
grant execute on function public.guardian_view(uuid) to anon, authenticated;
grant execute on function public.guardian_decide(uuid, text, text, boolean) to anon, authenticated;

-- 5일 안에 동의를 못 받았거나 거부된 만 14세 미만 계정은 지워요 (계정을 지우면 기록도 함께 지워져요)
create or replace function private.purge_unconsented() returns int
language plpgsql security definer set search_path = public, private, extensions, pg_temp as $$
declare n int;
begin
  with gone as (
    delete from auth.users u using public.profiles p
    where p.id = u.id and p.under14 and not p.guardian_ok
      and exists (select 1 from public.guardian_consents g where g.user_id = u.id
                  and (g.status = 'denied' or g.requested_at < now() - interval '5 days'))
    returning u.id)
  select count(*) into n from gone;
  return n;
end $$;
revoke all on function private.purge_unconsented() from public, anon, authenticated;
select cron.unschedule('kkotda-guardian-purge') where exists (select 1 from cron.job where jobname = 'kkotda-guardian-purge');
select cron.schedule('kkotda-guardian-purge', '30 3 * * *', 'select private.purge_unconsented()');
