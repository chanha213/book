-- 51. 도메인 변경: kkotda.raphaintelligence.com → kkotda.cloud
--     서버 함수 안에 적힌 주소(게임 받기 신청 알림의 관리자 페이지 링크)를 바꿔요
create or replace function private.game_claim_notify()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $function$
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
    '관리자 페이지: https://kkotda.cloud/#gadmin');
  perform private.gchat_send(msg);
  perform private.mail_send('[꽂다] 받기 신청 · ' || coalesce(it.label, new.item) || ' · 뒷자리 ' || last4 || case when new.test then ' (테스트)' else '' end, msg);
  return new;
end $function$;
