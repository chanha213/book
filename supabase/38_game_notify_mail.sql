-- 38. 받기 신청 알림을 내 Gmail로 (구글 챗 웹훅이 학교 계정에서 막혀 있어서)
--   운영자 구글 계정의 Apps Script 웹 앱이 메일을 보내요(받는 사람 = 그 스크립트를 만든 계정, 코드에 메일 주소 없음).
--   웹 앱 주소는 Vault 'game_mail_hook'에 넣어요. 없으면 알림만 건너뛰어요.
--     select vault.create_secret('<웹 앱 주소>', 'game_mail_hook');
--   메일 내용은 구글 챗과 같아요: 상품 · 전화번호 뒷자리 4개 · 받기 신청 여부 · 관리자 페이지 링크 (전체 번호 없음)

create or replace function private.mail_send(p_subject text, p_text text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare u text;
begin
  select decrypted_secret into u from vault.decrypted_secrets where name = 'game_mail_hook' limit 1;
  if coalesce(u, '') !~ '^https://script\.google\.com/macros/s/' then return; end if;
  perform net.http_post(url := u, body := jsonb_build_object('app', 'kkotda', 'subject', left(p_subject, 120), 'text', left(p_text, 2000)),
    headers := '{"Content-Type": "application/json"}'::jsonb);
exception when others then return;   -- 알림이 실패해도 받기 신청은 막지 않아요
end $$;
revoke all on function private.mail_send(text, text) from public, anon, authenticated;

create or replace function private.game_claim_notify() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare it public.game_items; insta text; msg text; last4 text;
begin
  if old.claimed_at is not null or new.claimed_at is null then return new; end if;
  select * into it from public.game_items where key = new.item;
  select g.handle into insta from public.game_attempts a join public.game_chances c on c.id = a.chance_id join public.game_insta g on g.user_id = new.user_id
    where a.id = new.attempt_id and c.source = 'insta';
  last4 := right(coalesce(new.phone, ''), 4);
  msg := concat_ws(E'\n',
    '꽂다 게임 · 받기 신청이 들어왔어요' || case when new.test then ' (운영자 테스트)' else '' end,
    '상품: ' || coalesce(it.label, new.item) || coalesce(' · ' || new.brand, ''),
    '전화번호 뒷자리: ' || last4,
    '받기 신청: 완료 (발송 대기)',
    case when new.review_needed then '확인: 독서록을 확인한 뒤 보내 주세요' end,
    case when insta is not null then '확인: 인스타 팔로우 확인 필요' end,
    '관리자 페이지: https://kkotda.raphaintelligence.com/#gadmin');
  perform private.gchat_send(msg);
  perform private.mail_send('[꽂다] 받기 신청 · ' || coalesce(it.label, new.item) || ' · 뒷자리 ' || last4 || case when new.test then ' (테스트)' else '' end, msg);
  return new;
end $$;
revoke all on function private.game_claim_notify() from public, anon, authenticated;
