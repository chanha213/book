-- 16. 보안 점검 반영 (Supabase 보안 검사: function_search_path_mutable)
-- 2026-12-11 Supabase 연동으로 직접 적용함. 다시 실행해도 괜찮아요.
alter function private.saseo_text(text) set search_path = private, public, extensions, pg_temp;
alter function private.xml_field(xml, text) set search_path = private, public, extensions, pg_temp;
alter function private.saseo_ingest(integer, text) set search_path = private, public, extensions, pg_temp;
alter function private.rate_ok(text, integer) set search_path = private, public, extensions, pg_temp;
alter function public.new_friend_code() set search_path = public, extensions, pg_temp;
alter function public.loans_guard() set search_path = public, extensions, pg_temp;
alter function public.profiles_guard() set search_path = public, extensions, pg_temp;
alter function public.reading_logs_guard() set search_path = public, extensions, pg_temp;
-- 가입 트리거 함수는 API로 직접 부를 일이 없어요(트리거는 권한과 상관없이 돌아가요)
revoke execute on function public.handle_new_user() from public, anon, authenticated;
