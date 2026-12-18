-- 42. 버그 고치기
--   · game_q 글자 수: '\\s'(백슬래시+s)로 적혀 띄어쓰기까지 세던 것을 '\s'로 (예: '아주 작은' 5글자 → 4글자)
--   · 가입 없이 하는 판은 '처음 한 판'만:
--       같은 기기(브라우저 기기 번호)는 기간 상관없이 1판,
--       같은 인터넷 주소(IP)는 24시간에 3판까지(학교 와이파이처럼 여럿이 같은 IP를 써도 몇 명은 할 수 있게,
--       시크릿 창 · 기록 지우기로 계속 하는 건 막아요)

create or replace function public.game_q(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; q public.game_questions; t public.game_tiers; k int; out jsonb;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  k := a.idx + 1;
  if k > array_length(a.qids, 1) then return jsonb_build_object('error', 'done'); end if;
  select * into q from public.game_questions where id = a.qids[k];
  select * into t from public.game_tiers where tier = a.tier;
  if a.shown[k] is null then update public.game_attempts set shown[k] = now() where id = a.id returning * into a; end if;
  if a.issued[k] is null and now() > a.shown[k] + interval '6 seconds' then
    update public.game_attempts set issued[k] = private.game_issue(a, k) where id = a.id returning * into a;
  end if;
  out := jsonb_build_object('idx', k, 'total', array_length(a.qids, 1), 'img', q.img, 'pre', q.pre, 'post', q.post, 'author', q.author,
    'len', char_length(regexp_replace(coalesce(q.answer, ''), '\s', '', 'g')),
    'hints', t.hints, 'hints_left', greatest(0, t.hints - cardinality(a.hinted)), 'secs', t.secs,
    'started', a.issued[k] is not null, 'left', coalesce(private.game_left_of(a, t, k), case when t.secs > 0 then t.secs end));
  if k = 1 then out := out || private.game_hint_of(q) || jsonb_build_object('free_hint', true);
  elsif k = any (a.hinted) then out := out || private.game_hint_of(q); end if;
  return out;
end $$;

-- 손님이 할 수 있는지: 이 기기에서 한 적 없고, 이 IP에서 24시간에 3판 미만
create or replace function private.game_guest_allowed(p_device text) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare gdev text := nullif(left(regexp_replace(coalesce(p_device, ''), '[^a-zA-Z0-9-]', '', 'g'), 64), ''); gip text := private.req_ip_hash();
begin
  if gdev is not null and exists (select 1 from public.game_attempts where user_id is null and guest_dev = gdev) then return false; end if;
  if gip is not null and (select count(*) from public.game_attempts where user_id is null and guest_ip = gip and created_at > now() - interval '24 hours') >= 3 then return false; end if;
  return true;
end $$;
revoke all on function private.game_guest_allowed(text) from public, anon, authenticated;

create or replace function public.game_guest_ok(p_device text default null) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select private.game_guest_allowed(p_device)
$$;
revoke all on function public.game_guest_ok(text) from public;
grant execute on function public.game_guest_ok(text) to anon, authenticated;

create or replace function public.game_begin(p_item text, p_device text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); ch public.game_chances; a public.game_attempts; it public.game_items; t public.game_tiers; adm boolean := private.game_is_admin();
  gip text; gdev text := nullif(left(regexp_replace(coalesce(p_device, ''), '[^a-zA-Z0-9-]', '', 'g'), 64), '');
begin
  if not private.game_open() and not adm then return jsonb_build_object('error', 'closed'); end if;
  if me is not null then
    perform private.game_grant(me);
    select * into a from public.game_attempts where user_id = me and answered_at is null and item is not null and created_at > now() - interval '10 minutes' order by created_at desc limit 1;
  end if;
  if a.id is null then
    select * into it from public.game_items where key = p_item and active and tier is not null;
    if it.key is null then return jsonb_build_object('error', 'no_item'); end if;
    select * into t from public.game_tiers where tier = it.tier;
    if t.need_review and not adm and (me is null or not exists (select 1 from public.game_chances where user_id = me and stage = 3 and used_at is null)) then return jsonb_build_object('error', 'need_review'); end if;
    if me is null then
      perform pg_advisory_xact_lock(hashtext('kkotda_game_guest'));
      if not private.game_guest_allowed(gdev) then return jsonb_build_object('error', 'guest_used'); end if;
      gip := private.req_ip_hash();
    end if;
    perform pg_advisory_xact_lock(hashtext('kkotda_game_draw'));
    if not adm and coalesce(private.game_left(it.key), 0) <= 0 then return jsonb_build_object('error', 'soldout'); end if;
    if me is not null and not adm then
      select * into ch from public.game_chances where user_id = me and used_at is null and (stage = 3) = coalesce(t.need_review, false) order by stage, id limit 1 for update;
      if ch.id is null then return jsonb_build_object('error', 'no_chance'); end if;
      update public.game_chances set used_at = now() where id = ch.id;
    end if;
    insert into public.game_attempts (user_id, chance_id, stage, qids, item, tier, guest_ip, guest_dev)
      values (me, ch.id, coalesce(ch.stage, case when t.need_review then 3 else 1 end), private.game_pick5(), it.key, it.tier, gip, gdev) returning * into a;
  end if;
  select * into it from public.game_items where key = a.item;
  select * into t from public.game_tiers where tier = a.tier;
  return jsonb_build_object('attempt', a.id, 'stage', a.stage, 'item', jsonb_build_object('key', it.key, 'label', it.label, 'value', it.value), 'tier', t.tier, 'tier_label', t.label,
    'hints', t.hints, 'secs', t.secs, 'show_len', t.show_len, 'total', array_length(a.qids, 1), 'idx', a.idx, 'correct', (select count(*) from unnest(a.oks) o where o));
end $$;
revoke all on function public.game_begin(text, text) from public;
grant execute on function public.game_begin(text, text) to anon, authenticated;
