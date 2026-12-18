-- 40. 가입 안 한 손님은 하루(24시간) 1판만 — 서버에서 막아요
--   · 같은 기기(앱이 만든 기기 번호) 또는 같은 인터넷 주소(IP)에서 24시간 안에 손님 판이 있으면 'guest_used'
--   · IP는 그대로 저장하지 않고 해시(md5)만 남겨요
--   · 운영자는 그대로 무제한

alter table public.game_attempts add column if not exists guest_ip text;
alter table public.game_attempts add column if not exists guest_dev text;
create index if not exists game_attempts_guest_idx on public.game_attempts (created_at) where user_id is null;

create or replace function private.req_ip_hash() returns text
language sql stable set search_path = public, pg_temp as $$
  select nullif(md5('kkotda-guest:' || trim(split_part(coalesce(
    nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip',
    nullif(current_setting('request.headers', true), '')::json->>'x-forwarded-for',
    nullif(current_setting('request.headers', true), '')::json->>'x-real-ip', ''), ',', 1))), md5('kkotda-guest:'))
$$;
revoke all on function private.req_ip_hash() from public, anon, authenticated;

drop function if exists public.game_begin(text);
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
    if me is null then   -- 손님: 같은 기기 · 같은 IP에서 24시간에 1판
      gip := private.req_ip_hash();
      if exists (select 1 from public.game_attempts where user_id is null and created_at > now() - interval '24 hours'
                 and ((gip is not null and guest_ip = gip) or (gdev is not null and guest_dev = gdev))) then
        return jsonb_build_object('error', 'guest_used');
      end if;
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

-- 손님이 오늘 할 수 있는지(화면에 미리 보여주기)
create or replace function public.game_guest_ok(p_device text default null) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select not exists (select 1 from public.game_attempts where user_id is null and created_at > now() - interval '24 hours'
    and ((private.req_ip_hash() is not null and guest_ip = private.req_ip_hash())
      or (nullif(left(regexp_replace(coalesce(p_device, ''), '[^a-zA-Z0-9-]', '', 'g'), 64), '') is not null and guest_dev = nullif(left(regexp_replace(coalesce(p_device, ''), '[^a-zA-Z0-9-]', '', 'g'), 64), ''))))
$$;
revoke all on function public.game_guest_ok(text) from public;
grant execute on function public.game_guest_ok(text) to anon, authenticated;
