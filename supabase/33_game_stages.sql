-- 33. 단계 나누기: 1단계(첫 판, 가입 없이) · 2단계(가입 · 매일 · 친구) 도전은 쉬움 · 보통 · 어려움에만,
--     3단계(책 꽂고 전체 공개 독서록 50자 이상) 도전은 독서록 간식에만 써요. 서로 섞어 쓰지 않아요.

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
    if t.need_review and not adm and (me is null or not exists (select 1 from public.game_chances where user_id = me and stage = 3 and used_at is null)) then return jsonb_build_object('error', 'need_review'); end if;
    perform pg_advisory_xact_lock(hashtext('kkotda_game_draw'));
    if not adm and coalesce(private.game_left(it.key), 0) <= 0 then return jsonb_build_object('error', 'soldout'); end if;
    if me is not null and not adm then   -- 운영자는 도전 횟수를 쓰지 않아요
      select * into ch from public.game_chances where user_id = me and used_at is null and (stage = 3) = coalesce(t.need_review, false) order by stage, id limit 1 for update;
      if ch.id is null then return jsonb_build_object('error', 'no_chance'); end if;
      update public.game_chances set used_at = now() where id = ch.id;
    end if;
    insert into public.game_attempts (user_id, chance_id, stage, qids, item, tier) values (me, ch.id, coalesce(ch.stage, case when t.need_review then 3 else 1 end), private.game_pick5(), it.key, it.tier) returning * into a;
  end if;
  select * into it from public.game_items where key = a.item;
  select * into t from public.game_tiers where tier = a.tier;
  return jsonb_build_object('attempt', a.id, 'stage', a.stage, 'item', jsonb_build_object('key', it.key, 'label', it.label, 'value', it.value), 'tier', t.tier, 'tier_label', t.label,
    'hints', t.hints, 'secs', t.secs, 'show_len', t.show_len, 'total', array_length(a.qids, 1), 'idx', a.idx, 'correct', (select count(*) from unnest(a.oks) o where o));
end $$;

