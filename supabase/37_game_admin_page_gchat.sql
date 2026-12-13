-- 37. 받기 신청(전화번호 접수) → 구글 챗 알림 · 관리자 페이지(#gadmin)
--   · 알림에는 상품 · 전화번호 뒷자리 4개 · 받기 신청 여부 · 관리자 페이지 링크만 넣어요. 전체 번호는 넣지 않아요.
--   · 전체 번호는 관리자 페이지에서, 로그인한 운영자(profiles.is_official)만 game_admin_wins로 볼 수 있어요.
--   · 웹훅 주소는 비밀이라 코드에 넣지 않아요. Supabase Vault에 'gchat_game_webhook' 이름으로 넣어 두면 써요
--     (없으면 알림만 건너뛰어요. 받기 신청은 그대로 돼요).
--     넣는 법(대시보드 SQL Editor): select vault.create_secret('<구글 챗 웹훅 주소>', 'gchat_game_webhook');

create or replace function private.gchat_send(p_text text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare u text;
begin
  select decrypted_secret into u from vault.decrypted_secrets where name = 'gchat_game_webhook' limit 1;
  if coalesce(u, '') !~ '^https://chat\.googleapis\.com/' then return; end if;
  perform net.http_post(url := u, body := jsonb_build_object('text', p_text), headers := '{"Content-Type": "application/json; charset=UTF-8"}'::jsonb);
exception when others then return;   -- 알림이 실패해도 받기 신청은 막지 않아요
end $$;
revoke all on function private.gchat_send(text) from public, anon, authenticated;

create or replace function private.game_claim_notify() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare it public.game_items; insta text;
begin
  if old.claimed_at is not null or new.claimed_at is null then return new; end if;
  select * into it from public.game_items where key = new.item;
  select g.handle into insta from public.game_attempts a join public.game_chances c on c.id = a.chance_id join public.game_insta g on g.user_id = new.user_id
    where a.id = new.attempt_id and c.source = 'insta';
  perform private.gchat_send(concat_ws(E'\n',
    '꽂다 게임 · 받기 신청이 들어왔어요' || case when new.test then ' (운영자 테스트)' else '' end,
    '상품: ' || coalesce(it.label, new.item) || coalesce(' · ' || new.brand, ''),
    '전화번호 뒷자리: ' || right(coalesce(new.phone, ''), 4),
    '받기 신청: 완료 (발송 대기)',
    case when new.review_needed then '확인: 독서록을 확인한 뒤 보내 주세요' end,
    case when insta is not null then '확인: 인스타 팔로우 확인 필요' end,
    '관리자 페이지: https://kkotda.raphaintelligence.com/#gadmin'));
  return new;
end $$;
revoke all on function private.game_claim_notify() from public, anon, authenticated;
drop trigger if exists game_claim_notify on public.game_wins;
create trigger game_claim_notify after update of claimed_at on public.game_wins for each row execute function private.game_claim_notify();

-- 관리자 페이지 목록: 상태 = wait(발송 대기) · unclaimed(받기 신청 전) · sent(발송 완료) · expired(만료: 기한 지남 · 취소)
create or replace function public.game_admin_wins() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'sort')::int, x->>'at' desc) from (
    select jsonb_build_object('id', w.id, 'item', w.item, 'label', i.label, 'brand', w.brand, 'phone', w.phone, 'nick', p.nick,
      'won_at', w.created_at, 'claimed_at', w.claimed_at, 'sent_at', w.sent_at, 'expires_at', w.expires_at, 'canceled', w.canceled,
      'review', w.review_needed, 'test', w.test,
      'insta', (select g.handle from public.game_attempts a join public.game_chances c on c.id = a.chance_id join public.game_insta g on g.user_id = w.user_id where a.id = w.attempt_id and c.source = 'insta'),
      'status', s.st, 'sort', case s.st when 'wait' then 0 when 'unclaimed' then 1 when 'sent' then 2 else 3 end,
      'at', coalesce(w.sent_at, w.claimed_at, w.created_at)) x
    from public.game_wins w join public.game_items i on i.key = w.item left join public.profiles p on p.id = w.user_id
    cross join lateral (select case when w.canceled then 'expired' when w.sent_at is not null then 'sent' when w.claimed_at is not null then 'wait'
      when w.expires_at < now() then 'expired' else 'unclaimed' end st) s
    order by w.created_at desc limit 500) t), '[]');
end $$;

-- 발송 완료 체크 / 체크 풀기
create or replace function public.game_admin_mark(p_win uuid, p_sent boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  update public.game_wins set sent_at = case when p_sent then coalesce(sent_at, now()) end where id = p_win and claimed_at is not null and not canceled;
end $$;

revoke all on function public.game_admin_wins() from public;
revoke all on function public.game_admin_mark(uuid, boolean) from public;
grant execute on function public.game_admin_wins() to authenticated;
grant execute on function public.game_admin_mark(uuid, boolean) to authenticated;
