-- 40. 모든 난이도에서 정답 글자 수 표시 (아래 '\\s'는 띄어쓰기까지 세는 버그였어요 → 42_game_fixes.sql에서 고침)
-- game_q 응답에 글자 수를 항상 포함합니다. 힌트 횟수와는 무관합니다.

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
    'len', char_length(regexp_replace(coalesce(q.answer, ''), '\\s', '', 'g')),
    'hints', t.hints, 'hints_left', greatest(0, t.hints - cardinality(a.hinted)), 'secs', t.secs,
    'started', a.issued[k] is not null, 'left', coalesce(private.game_left_of(a, t, k), case when t.secs > 0 then t.secs end));
  if k = 1 then out := out || private.game_hint_of(q) || jsonb_build_object('free_hint', true);
  elsif k = any (a.hinted) then out := out || private.game_hint_of(q); end if;
  return out;
end $$;
