-- 꽂다 · 책 정보에서 바로 빌려주기
-- 빌려주는 사람이 먼저 '빌려줄게요'를 보내고(offered), 친구가 책을 받고 '받았어요'를 누르면 대출이 시작돼요(active).
-- 여러 번 실행해도 괜찮아요.

alter table public.loans drop constraint if exists loans_status_check;
alter table public.loans add constraint loans_status_check
  check (status in ('requested', 'offered', 'declined', 'canceled', 'active', 'returned'));

-- 빌려주기 제안: 친구에게만, 같은 책을 이미 빌려주는 중이거나 제안 중이면 막아요
create or replace function public.lend_offer(p_borrower uuid, p_isbn text, p_book jsonb, p_weeks int) returns uuid
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare me uuid := auth.uid(); nid uuid;
begin
  if me is null then raise exception '로그인이 필요해요'; end if;
  if p_borrower = me then raise exception '나에게는 빌려줄 수 없어요'; end if;
  if not public.are_friends(me, p_borrower) then raise exception '친구에게만 빌려줄 수 있어요'; end if;
  if p_weeks is null or p_weeks not between 1 and 8 then raise exception '기간은 1~8주로 정해 주세요'; end if;
  if coalesce(p_isbn, '') = '' then raise exception '책 정보가 없어요'; end if;
  if exists (select 1 from public.loans where lender = me and isbn = p_isbn and status in ('active', 'offered')) then
    raise exception '이미 빌려주고 있거나 빌려주기로 한 책이에요';
  end if;
  insert into public.loans (lender, borrower, isbn, book, weeks, status)
  values (me, p_borrower, p_isbn, jsonb_build_object('title', left(coalesce(p_book->>'title', ''), 200), 'authors', coalesce(p_book->'authors', '[]'::jsonb), 'cover', left(coalesce(p_book->>'cover', ''), 500)), p_weeks, 'offered')
  returning id into nid;
  return nid;
end $$;

-- 받은 사람: 받았어요(대출 시작) 또는 괜찮아요(거절)
create or replace function public.lend_answer(p_loan uuid, p_ok boolean) returns text
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare l public.loans;
begin
  select * into l from public.loans where id = p_loan for update;
  if l.id is null or l.borrower <> auth.uid() then raise exception '받은 제안이 아니에요'; end if;
  if l.status <> 'offered' then raise exception '이미 처리된 제안이에요'; end if;
  perform set_config('kkot.rpc', '1', true);
  if p_ok then
    update public.loans set status = 'active', accepted_at = now(), due = (now() at time zone 'Asia/Seoul')::date + l.weeks * 7 where id = l.id;
    return 'active';
  end if;
  update public.loans set status = 'declined' where id = l.id;
  return 'declined';
end $$;

-- 보낸 사람: 아직 받기 전이면 제안을 거둬요
create or replace function public.lend_withdraw(p_loan uuid) returns void
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare l public.loans;
begin
  select * into l from public.loans where id = p_loan for update;
  if l.id is null or l.lender <> auth.uid() then raise exception '보낸 제안이 아니에요'; end if;
  if l.status <> 'offered' then raise exception '이미 처리된 제안이에요'; end if;
  perform set_config('kkot.rpc', '1', true);
  update public.loans set status = 'canceled' where id = l.id;
end $$;

revoke all on function public.lend_offer(uuid, text, jsonb, int) from public, anon;
revoke all on function public.lend_answer(uuid, boolean) from public, anon;
revoke all on function public.lend_withdraw(uuid) from public, anon;
grant execute on function public.lend_offer(uuid, text, jsonb, int) to authenticated;
grant execute on function public.lend_answer(uuid, boolean) to authenticated;
grant execute on function public.lend_withdraw(uuid) to authenticated;
