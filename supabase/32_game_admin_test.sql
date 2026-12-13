-- 32. 운영자는 무제한 테스트: 도전 횟수를 쓰지 않고, 당첨은 '테스트'로 남겨 실제 수량 · 보낼 목록 · 당첨 소식에 넣지 않아요

alter table public.game_wins add column if not exists test boolean not null default false;

create or replace function private.game_left(p_item text, p_except uuid default null) returns int
language sql stable security definer set search_path = public, pg_temp as $$
  with live as (select created_at from public.game_wins w where w.item = p_item and not w.canceled and not w.test and (w.claimed_at is not null or w.expires_at > now())),
  hold as (select a.created_at from public.game_attempts a left join public.profiles p on p.id = a.user_id
    where a.item = p_item and a.id is distinct from p_except and not coalesce(p.is_official, false) and (
      (a.answered_at is null and a.user_id is not null and a.created_at > now() - interval '10 minutes')
      or (a.user_id is null and a.passed and a.answered_at > now() - interval '30 minutes')))
  select least(
    coalesce(i.daily_cap - (select count(*) from live where created_at >= private.game_today0())::int - (select count(*) from hold)::int, 2147483647),
    coalesce(i.total_cap - (select count(*) from live)::int - (select count(*) from hold)::int, 2147483647))
  from public.game_items i where i.key = p_item
$$;
revoke all on function private.game_left(text, uuid) from public, anon, authenticated;

create or replace function private.game_award(me uuid, p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.game_attempts; it public.game_items; w public.game_wins; adm boolean := coalesce((select is_official from public.profiles where id = me), false);
begin
  perform pg_advisory_xact_lock(hashtext('kkotda_game_draw'));
  select * into a from public.game_attempts where id = p_attempt;
  select * into it from public.game_items where key = a.item;
  if it.key is null or (not adm and coalesce(private.game_left(it.key, a.id), 0) <= 0) then
    update public.game_attempts set result = 'soldout' where id = a.id;
    update public.game_chances set used_at = null where id = a.chance_id;
    return jsonb_build_object('result', 'soldout');
  end if;
  insert into public.game_wins (user_id, attempt_id, stage, item, expires_at, review_needed, test)
    values (me, a.id, a.stage, it.key, now() + interval '2 days', a.tier = 'review', adm) returning * into w;
  update public.game_attempts set result = 'win' where id = a.id;
  return jsonb_build_object('result', 'win', 'win', jsonb_build_object('id', w.id, 'item', it.key, 'label', it.label, 'value', it.value, 'pick', it.pick, 'expires_at', w.expires_at, 'review', a.tier = 'review', 'test', adm));
end $$;
revoke all on function private.game_award(uuid, uuid) from public, anon, authenticated;

create or replace function public.game_begin(p_item text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); ch public.game_chances; a public.game_attempts; it public.game_items; t public.game_tiers; adm boolean := private.game_is_admin();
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
    if t.need_review and not adm and not private.game_has_review(me) then return jsonb_build_object('error', 'need_review'); end if;
    perform pg_advisory_xact_lock(hashtext('kkotda_game_draw'));
    if not adm and coalesce(private.game_left(it.key), 0) <= 0 then return jsonb_build_object('error', 'soldout'); end if;
    if me is not null and not adm then   -- 운영자는 도전 횟수를 쓰지 않아요
      select * into ch from public.game_chances where user_id = me and used_at is null order by stage, id limit 1 for update;
      if ch.id is null then return jsonb_build_object('error', 'no_chance'); end if;
      update public.game_chances set used_at = now() where id = ch.id;
    end if;
    insert into public.game_attempts (user_id, chance_id, stage, qids, item, tier) values (me, ch.id, coalesce(ch.stage, 1), private.game_pick5(), it.key, it.tier) returning * into a;
  end if;
  select * into it from public.game_items where key = a.item;
  select * into t from public.game_tiers where tier = a.tier;
  return jsonb_build_object('attempt', a.id, 'item', jsonb_build_object('key', it.key, 'label', it.label, 'value', it.value), 'tier', t.tier, 'tier_label', t.label,
    'hints', t.hints, 'secs', t.secs, 'show_len', t.show_len, 'total', array_length(a.qids, 1), 'idx', a.idx, 'correct', (select count(*) from unnest(a.oks) o where o));
end $$;

-- 당첨 소식 · 운영자 보낼 목록에서 테스트 당첨은 빼요
create or replace function public.game_feed() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (
    select jsonb_build_object('who', left(coalesce(p.nick, '독서가'), 1) || '**', 'label', i.label, 'item', i.key, 'stage', w.stage, 'at', w.claimed_at) x
    from public.game_wins w join public.game_items i on i.key = w.item left join public.profiles p on p.id = w.user_id
    where w.feed_ok and w.claimed_at is not null and not w.canceled and not w.test order by w.claimed_at desc limit 20) s
$$;

create or replace function public.game_admin() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 볼 수 있어요'; end if;
  return jsonb_build_object(
    'open', (select v from public.game_config where k = 'open'), 'ends_at', (select v from public.game_config where k = 'ends_at'),
    'today', (select jsonb_build_object('started', count(*), 'answered', count(answered_at), 'passed', count(*) filter (where passed), 'guests', count(*) filter (where user_id is null))
      from public.game_attempts a where created_at >= private.game_today0() and not coalesce((select is_official from public.profiles where id = a.user_id), false)),
    'all', (select jsonb_build_object('started', count(*), 'answered', count(answered_at), 'passed', count(*) filter (where passed), 'players', count(distinct user_id))
      from public.game_attempts a where not coalesce((select is_official from public.profiles where id = a.user_id), false)),
    'tiers', (select jsonb_agg(x) from (select jsonb_build_object('tier', tier, 'started', count(*), 'passed', count(*) filter (where passed)) x from public.game_attempts a
      where tier is not null and not coalesce((select is_official from public.profiles where id = a.user_id), false) group by tier) s),
    'questions', '[]'::jsonb,
    'todo', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'label', i.label, 'brand', w.brand, 'phone', w.phone, 'nick', p.nick, 'claimed_at', w.claimed_at, 'review', w.review_needed) order by w.claimed_at)
      from public.game_wins w join public.game_items i on i.key = w.item left join public.profiles p on p.id = w.user_id
      where w.claimed_at is not null and w.sent_at is null and not w.canceled and not w.test), '[]'),
    'items', (select jsonb_agg(jsonb_build_object('label', label, 'left', private.game_left(key), 'total', total_cap, 'daily', daily_cap,
        'given', (select count(*) from public.game_wins w where w.item = i.key and w.claimed_at is not null and not w.canceled and not w.test)) order by sort, value) from public.game_items i where active and tier is not null));
end $$;

-- 상태: 내 당첨에 테스트 표시
create or replace function public.game_status() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is not null then perform private.game_grant(me); end if;
  return jsonb_build_object(
    'open', private.game_open(), 'admin', private.game_is_admin(), 'ends_at', (select v from public.game_config where k = 'ends_at'),
    'has_review', private.game_has_review(me),
    'chances', coalesce((select jsonb_agg(jsonb_build_object('stage', stage, 'source', source) order by stage, id) from public.game_chances where user_id = me and used_at is null), '[]'),
    'used', coalesce((select jsonb_agg(distinct source) from public.game_chances where user_id = me and used_at is not null), '[]'),
    'wins', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'item', w.item, 'label', i.label, 'value', i.value, 'pick', i.pick, 'stage', w.stage, 'expires_at', w.expires_at, 'claimed_at', w.claimed_at, 'sent_at', w.sent_at, 'brand', w.brand, 'review', w.review_needed, 'test', w.test) order by w.created_at desc)
      from public.game_wins w join public.game_items i on i.key = w.item where w.user_id = me and not w.canceled and (w.claimed_at is not null or w.expires_at > now())), '[]'),
    'tiers', (select jsonb_agg(jsonb_build_object('tier', tier, 'label', label, 'hints', hints, 'secs', secs, 'show_len', show_len, 'need_review', need_review) order by sort) from public.game_tiers),
    'items', (select jsonb_agg(jsonb_build_object('key', key, 'label', label, 'value', value, 'tier', tier, 'left', private.game_left(key), 'daily', daily_cap, 'total', total_cap) order by sort, value)
      from public.game_items where active and tier is not null));
end $$;
