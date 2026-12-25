-- 작가 정보에 사진(photo): 운영자 · 작가 본인이 작가 정보 적기에서 올린 사진. photos 저장소의 「내 아이디/au/….jpg」 경로만 받아요
create or replace function public.author_info_save(p_name text, p_info jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare me uuid := auth.uid(); k text := private.author_key(p_name); own boolean; f text; v text; r jsonb := '{}';
begin
  if me is null then raise exception '로그인하면 고칠 수 있어요'; end if;
  own := exists (select 1 from public.author_accounts a where a.user_id = me and a.status = 'ok' and private.author_key(a.name) = k);
  if not own and not private.game_is_admin() then raise exception '작가 본인만 고칠 수 있어요'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 or k = '' then raise exception '작가 이름을 확인해 주세요'; end if;
  foreach f in array array['job', 'alias', 'birth', 'field', 'org', 'edu', 'debut', 'award', 'act', 'intro', 'site', 'blog', 'insta', 'youtube', 'tiktok', 'photo'] loop
    v := trim(coalesce(p_info->>f, ''));
    if v = '' then continue; end if;
    if char_length(v) > (case when f = 'intro' then 500 else 200 end) then raise exception '너무 길어요. 소개는 500자, 나머지는 200자까지 적을 수 있어요'; end if;
    if f in ('site', 'blog', 'insta', 'youtube', 'tiktok') and v !~* '^https://[^\s"''<>]+$' then raise exception '사이트 주소는 https://로 시작해야 해요'; end if;
    if f = 'photo' and v !~ '^[0-9a-f-]{36}/au/[0-9a-z]+\.jpg$' then raise exception '사진을 다시 올려 주세요'; end if;   -- 꽂다 저장소(photos)에 올린 사진만
    r := r || jsonb_build_object(f, v);
  end loop;
  if r = '{}' then delete from public.author_infos where key = k; return null; end if;
  insert into public.author_infos (key, name, info, by_user) values (k, trim(p_name), r, case when own then me end)
    on conflict (key) do update set name = excluded.name, info = excluded.info, by_user = excluded.by_user, updated_at = now();
  return public.author_info(p_name);
end $$;
