-- 꽂다 · 로그인한 사람끼리만 쓰는 보조 함수는 로그인 안 한 사람(anon)이 부를 수 없게 닫아요.
-- 손님도 쓰는 함수(book_info, book_search, nl_proxy, lookup_status, guardian_view, guardian_decide)는 그대로 열어 둬요.
revoke execute on function public.are_friends(uuid, uuid) from anon, public;
revoke execute on function public.assignment_group(uuid) from anon, public;
revoke execute on function public.can_see_review(uuid, text, text) from anon, public;
revoke execute on function public.can_see_review_id(uuid, text) from anon, public;
revoke execute on function public.is_group_member(uuid) from anon, public;
revoke execute on function public.is_group_teacher(uuid) from anon, public;
revoke execute on function public.is_official_me() from anon, public;
revoke execute on function public.is_seller(uuid) from anon, public;
revoke execute on function public.lent_isbns(uuid) from anon, public;
revoke execute on function public.question_group(bigint) from anon, public;
grant execute on function public.are_friends(uuid, uuid), public.assignment_group(uuid), public.can_see_review(uuid, text, text), public.can_see_review_id(uuid, text), public.is_group_member(uuid), public.is_group_teacher(uuid), public.is_official_me(), public.is_seller(uuid), public.lent_isbns(uuid), public.question_group(bigint) to authenticated, service_role;
