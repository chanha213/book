-- 작가 소개 번역(functions/author)이 Claude API 키를 읽는 함수. 키는 15_ai_correct.sql에서 넣은 private.app_secrets 그대로, service role만 불러요
create or replace function public.anthropic_key() returns text
language sql stable security definer set search_path = private, pg_temp as $$
  select value from private.app_secrets where name = 'anthropic_api_key' limit 1
$$;
revoke all on function public.anthropic_key() from public, anon, authenticated;
grant execute on function public.anthropic_key() to service_role;
