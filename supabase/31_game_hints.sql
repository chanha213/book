-- 31. 초성 힌트를 디자인대로: 쉬움 = 초성 전부, 보통 = 초성 절반(올림), 어려움 = 첫 글자만, 독서록 = 없음
-- game_tiers.hints: 99 = 전부, 50 = 절반, 그 밖의 숫자 = 앞에서 그만큼
update public.game_tiers set hints = 99 where tier = 'easy';
update public.game_tiers set hints = 50 where tier = 'normal';
update public.game_tiers set hints = 1 where tier = 'hard';
update public.game_tiers set hints = 0 where tier = 'review';

create or replace function public.game_q(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; q public.game_questions; t public.game_tiers; k int; iss timestamptz; h text;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  k := a.idx + 1;
  if k > array_length(a.qids, 1) then return jsonb_build_object('error', 'done'); end if;
  select * into q from public.game_questions where id = a.qids[k];
  select * into t from public.game_tiers where tier = a.tier;
  iss := a.issued[k];
  if iss is null then iss := now(); update public.game_attempts set issued[k] = iss where id = a.id; end if;
  h := replace(coalesce(q.hint, ''), ' ', '');
  h := case when t.hints >= 99 then h when t.hints = 50 then left(h, ceil(char_length(h) / 2.0)::int) else left(h, greatest(t.hints, 0)) end;
  return jsonb_build_object('idx', k, 'total', array_length(a.qids, 1), 'img', q.img, 'pre', q.pre, 'post', q.post, 'author', q.author,
    'len', case when t.show_len then char_length(q.answer) end, 'hint', nullif(h, ''), 'secs', t.secs,
    'left', case when t.secs > 0 then greatest(0, t.secs - extract(epoch from now() - iss))::numeric(6,2) end);
end $$;

create or replace function public.game_feed() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (
    select jsonb_build_object('who', left(coalesce(p.nick, '독서가'), 1) || '**', 'label', i.label, 'item', i.key, 'stage', w.stage, 'at', w.claimed_at) x
    from public.game_wins w join public.game_items i on i.key = w.item left join public.profiles p on p.id = w.user_id
    where w.feed_ok and w.claimed_at is not null and not w.canceled order by w.claimed_at desc limit 20) s
$$;
