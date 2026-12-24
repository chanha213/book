-- 56. 작가 정보 (출생 · 소속 · 학력 · 데뷔 · 수상 · 사이트)
--     확인된 작가가 자기 정보를 직접 적어요. 아직 가입하지 않은 작가는 운영자가 적을 수 있어요.
--     아무것도 적지 않은 작가는 앱이 위키백과 · 위키데이터에서 찾아 보여 줘요.
-- 55번을 실행한 뒤, 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

create table if not exists public.author_infos (
  key text primary key,                                                -- 띄어쓰기를 뺀 이름
  name text not null check (char_length(name) between 1 and 40),
  info jsonb not null,
  by_user uuid references auth.users(id) on delete cascade,            -- 작가 본인이 적었으면 본인, 운영자가 적었으면 비어 있어요
  updated_at timestamptz not null default now()
);
alter table public.author_infos enable row level security;
revoke all on public.author_infos from public, anon, authenticated;   -- 함수로만

-- 본인이 적은 정보는 작가 확인이 풀리면 보이지 않아요
create or replace function public.author_info(p_name text) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select jsonb_build_object('info', i.info, 'self', i.by_user is not null, 'at', i.updated_at)
  from public.author_infos i
  where i.key = private.author_key(p_name)
    and (i.by_user is null or exists (select 1 from public.author_accounts a where a.user_id = i.by_user and a.status = 'ok' and private.author_key(a.name) = i.key))
$$;

create or replace function public.author_info_save(p_name text, p_info jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare me uuid := auth.uid(); k text := private.author_key(p_name); own boolean; f text; v text; r jsonb := '{}';
begin
  if me is null then raise exception '로그인하면 고칠 수 있어요'; end if;
  own := exists (select 1 from public.author_accounts a where a.user_id = me and a.status = 'ok' and private.author_key(a.name) = k);
  if not own and not private.game_is_admin() then raise exception '작가 본인만 고칠 수 있어요'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 or k = '' then raise exception '작가 이름을 확인해 주세요'; end if;
  foreach f in array array['job', 'alias', 'birth', 'field', 'org', 'edu', 'debut', 'award', 'act', 'intro', 'site', 'blog', 'insta', 'youtube', 'tiktok'] loop
    v := trim(coalesce(p_info->>f, ''));
    if v = '' then continue; end if;
    if char_length(v) > (case when f = 'intro' then 500 else 200 end) then raise exception '너무 길어요. 소개는 500자, 나머지는 200자까지 적을 수 있어요'; end if;
    if f in ('site', 'blog', 'insta', 'youtube', 'tiktok') and v !~* '^https://[^\s"''<>]+$' then raise exception '사이트 주소는 https://로 시작해야 해요'; end if;
    r := r || jsonb_build_object(f, v);
  end loop;
  if r = '{}' then delete from public.author_infos where key = k; return null; end if;
  insert into public.author_infos (key, name, info, by_user) values (k, trim(p_name), r, case when own then me end)
    on conflict (key) do update set name = excluded.name, info = excluded.info, by_user = excluded.by_user, updated_at = now();
  return public.author_info(p_name);
end $$;

revoke all on function public.author_info(text), public.author_info_save(text, jsonb) from public, anon, authenticated;
grant execute on function public.author_info(text) to anon, authenticated;
grant execute on function public.author_info_save(text, jsonb) to authenticated;
