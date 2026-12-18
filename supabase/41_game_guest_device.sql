-- (42_game_fixes.sql에서 다시 바꿨어요: 기기는 처음 한 판만, IP는 24시간 3판까지)
-- 게스트 게임: 같은 공인 IP를 쓰는 서로 다른 기기는 서로의 참여를 막지 않아요.
-- 브라우저별 device id가 있으면 그 값으로만 중복 참여를 확인하고,
-- device id가 없는 구형 클라이언트에만 IP 제한을 보조로 적용해요.

create or replace function public.game_begin(p_item text, p_device text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  me uuid := auth.uid();
  ch public.game_chances;
  a public.game_attempts;
  it public.game_items;
  t public.game_tiers;
  adm boolean := private.game_is_admin();
  gip text;
  gdev text := nullif(left(regexp_replace(coalesce(p_device, ''), '[^a-zA-Z0-9-]', '', 'g'), 64), '');
begin
  if not private.game_open() and not adm then return jsonb_build_object('error', 'closed'); end if;
  if me is not null then
    perform private.game_grant(me);
    select * into a from public.game_attempts
      where user_id = me and answered_at is null and item is not null
        and created_at > now() - interval '10 minutes'
      order by created_at desc limit 1;
  end if;
  if a.id is null then
    select * into it from public.game_items where key = p_item and active and tier is not null;
    if it.key is null then return jsonb_build_object('error', 'no_item'); end if;
    select * into t from public.game_tiers where tier = it.tier;
    if t.need_review and not adm and (me is null or not exists (
      select 1 from public.game_chances where user_id = me and stage = 3 and used_at is null
    )) then return jsonb_build_object('error', 'need_review'); end if;
    if me is null then
      gip := private.req_ip_hash();
      if exists (
        select 1 from public.game_attempts
        where user_id is null and created_at > now() - interval '24 hours'
          and case
            when gdev is not null then guest_dev = gdev
            else gip is not null and guest_ip = gip
          end
      ) then return jsonb_build_object('error', 'guest_used'); end if;
    end if;
    perform pg_advisory_xact_lock(hashtext('kkotda_game_draw'));
    if not adm and coalesce(private.game_left(it.key), 0) <= 0 then return jsonb_build_object('error', 'soldout'); end if;
    if me is not null and not adm then
      select * into ch from public.game_chances
        where user_id = me and used_at is null
          and (stage = 3) = coalesce(t.need_review, false)
        order by stage, id limit 1 for update;
      if ch.id is null then return jsonb_build_object('error', 'no_chance'); end if;
      update public.game_chances set used_at = now() where id = ch.id;
    end if;
    insert into public.game_attempts (user_id, chance_id, stage, qids, item, tier, guest_ip, guest_dev)
      values (me, ch.id, coalesce(ch.stage, case when t.need_review then 3 else 1 end),
        private.game_pick5(), it.key, it.tier, gip, gdev)
      returning * into a;
  end if;
  select * into it from public.game_items where key = a.item;
  select * into t from public.game_tiers where tier = a.tier;
  return jsonb_build_object(
    'attempt', a.id, 'stage', a.stage,
    'item', jsonb_build_object('key', it.key, 'label', it.label, 'value', it.value),
    'tier', t.tier, 'tier_label', t.label, 'hints', t.hints, 'secs', t.secs,
    'show_len', t.show_len, 'total', array_length(a.qids, 1), 'idx', a.idx,
    'correct', (select count(*) from unnest(a.oks) o where o)
  );
end
$function$;

create or replace function public.game_guest_ok(p_device text default null)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select not exists (
    select 1 from public.game_attempts
    where user_id is null and created_at > now() - interval '24 hours'
      and case
        when nullif(left(regexp_replace(coalesce(p_device, ''), '[^a-zA-Z0-9-]', '', 'g'), 64), '') is not null
          then guest_dev = nullif(left(regexp_replace(coalesce(p_device, ''), '[^a-zA-Z0-9-]', '', 'g'), 64), '')
        else private.req_ip_hash() is not null and guest_ip = private.req_ip_hash()
      end
  );
$function$;
