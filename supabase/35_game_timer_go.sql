-- 35. 타이머는 문제를 받은 때가 아니라 '키보드가 열린 뒤'부터 (game_go)
--     · 표지를 크게 보여주는 동안은 시간이 안 가요. 다만 문제를 받은 뒤 3초가 지나면 game_go를 안 불러도 시작해요(멈춰 두고 보기 막기).
--     · 앱을 떠나 있는 동안은 지금 문제 시간만 멈춰요(game_resume). 한 판에 모두 60초까지만 멈춰요.
--     · 다음 문제는 받기 전까지 시간이 가지 않아요(원래대로).

alter table public.game_attempts add column if not exists shown timestamptz[] not null default '{}';   -- 문제를 받은 때
alter table public.game_attempts add column if not exists paused_ms int not null default 0;            -- 멈춘 시간 합(한 판)

create or replace function private.game_issue(a public.game_attempts, k int) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select coalesce(a.issued[k], least(now(), a.shown[k] + interval '3 seconds'))
$$;
revoke all on function private.game_issue(public.game_attempts, int) from public, anon, authenticated;

create or replace function private.game_left_of(a public.game_attempts, t public.game_tiers, k int) returns numeric
language sql stable set search_path = public, pg_temp as $$
  select case when t.secs > 0 and a.issued[k] is not null then greatest(0, t.secs - extract(epoch from now() - a.issued[k]))::numeric(6,2) end   -- 시작 전이면 null
$$;
revoke all on function private.game_left_of(public.game_attempts, public.game_tiers, int) from public, anon, authenticated;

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
  if a.issued[k] is null and now() > a.shown[k] + interval '3 seconds' then   -- 3초가 지났으면 이미 시작한 것으로
    update public.game_attempts set issued[k] = private.game_issue(a, k) where id = a.id returning * into a;
  end if;
  out := jsonb_build_object('idx', k, 'total', array_length(a.qids, 1), 'img', q.img, 'pre', q.pre, 'post', q.post, 'author', q.author,
    'hints', t.hints, 'hints_left', greatest(0, t.hints - cardinality(a.hinted)), 'secs', t.secs,
    'started', a.issued[k] is not null, 'left', coalesce(private.game_left_of(a, t, k), case when t.secs > 0 then t.secs end));
  if k = any (a.hinted) then out := out || private.game_hint_of(q); end if;
  return out;
end $$;

-- 시작: 키보드가 열리면 불러요
create or replace function public.game_go(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; t public.game_tiers; k int;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  k := a.idx + 1;
  if a.shown[k] is null then return jsonb_build_object('error', 'no_question'); end if;
  if a.issued[k] is null then update public.game_attempts set issued[k] = private.game_issue(a, k) where id = a.id returning * into a; end if;
  select * into t from public.game_tiers where tier = a.tier;
  return jsonb_build_object('left', private.game_left_of(a, t, k));
end $$;

-- 돌아왔어요: 떠나 있던 시간만큼 지금 문제 시간을 뒤로 미뤄요 (한 판에 모두 60초까지, 문제를 받은 뒤 지난 시간보다 길 수 없어요)
create or replace function public.game_resume(p_attempt uuid, p_away_ms int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; t public.game_tiers; k int; d int;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  k := a.idx + 1;
  select * into t from public.game_tiers where tier = a.tier;
  if a.issued[k] is null then return jsonb_build_object('left', case when t.secs > 0 then t.secs end); end if;
  d := least(greatest(coalesce(p_away_ms, 0), 0), greatest(0, 60000 - a.paused_ms), (extract(epoch from now() - a.issued[k]) * 1000)::int);
  if d > 0 then update public.game_attempts set issued[k] = issued[k] + make_interval(secs => d / 1000.0), paused_ms = paused_ms + d where id = a.id returning * into a; end if;
  return jsonb_build_object('left', private.game_left_of(a, t, k), 'paused', d);
end $$;

revoke all on function public.game_go(uuid) from public;
revoke all on function public.game_resume(uuid, int) from public;
grant execute on function public.game_go(uuid) to anon, authenticated;
grant execute on function public.game_resume(uuid, int) to anon, authenticated;

-- 힌트: 문제를 받았으면 쓸 수 있어요 (시작 전이어도)
create or replace function public.game_hint(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; q public.game_questions; t public.game_tiers; k int;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  k := a.idx + 1;
  if a.shown[k] is null and a.issued[k] is null then return jsonb_build_object('error', 'no_question'); end if;
  select * into q from public.game_questions where id = a.qids[k];
  select * into t from public.game_tiers where tier = a.tier;
  if not (k = any (a.hinted)) then
    if cardinality(a.hinted) >= t.hints then return jsonb_build_object('error', 'no_hint'); end if;
    update public.game_attempts set hinted = hinted || k where id = a.id returning * into a;
  end if;
  return private.game_hint_of(q) || jsonb_build_object('hints_left', greatest(0, t.hints - cardinality(a.hinted)));
end $$;

-- 답하기: 시작을 안 불렀어도 (받은 때 + 3초)부터 잰 것으로
create or replace function public.game_reply(p_attempt uuid, p_answer text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; q public.game_questions; t public.game_tiers; k int; late boolean; ok boolean; n int; out jsonb;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  k := a.idx + 1;
  if a.shown[k] is null and a.issued[k] is null then return jsonb_build_object('error', 'no_question'); end if;
  if a.issued[k] is null then update public.game_attempts set issued[k] = private.game_issue(a, k) where id = a.id returning * into a; end if;
  select * into q from public.game_questions where id = a.qids[k];
  select * into t from public.game_tiers where tier = a.tier;
  late := t.secs > 0 and now() - a.issued[k] > make_interval(secs => t.secs + 2);
  ok := not late and private.game_norm(p_answer) <> '' and (private.game_norm(p_answer) = private.game_norm(q.answer) or private.game_norm(p_answer) = any (select private.game_norm(x) from unnest(q.alts) x));
  update public.game_attempts set idx = k, oks[k] = ok, answers[k] = left(coalesce(p_answer, ''), 40) where id = a.id returning * into a;
  n := (select count(*) from unnest(a.oks) o where o);
  out := jsonb_build_object('idx', k, 'total', array_length(a.qids, 1), 'ok', ok, 'late', late, 'answer', q.answer, 'title', coalesce(nullif(q.title, ''), q.pre || q.answer || q.post),
    'img', q.img, 'orig', q.orig, 'isbn', q.isbn, 'author', q.author, 'correct', n);
  if k < array_length(a.qids, 1) then return out || jsonb_build_object('done', false); end if;
  update public.game_attempts set correct = n, passed = n >= 4, answered_at = now(), result = case when n >= 4 then null else 'fail' end where id = a.id;
  out := out || jsonb_build_object('done', true, 'passed', n >= 4, 'item', (select jsonb_build_object('key', key, 'label', label) from public.game_items where key = a.item));
  if n < 4 then return out || jsonb_build_object('result', 'fail'); end if;
  if me is null then return out || jsonb_build_object('result', 'need_signup'); end if;
  return out || private.game_award(me, a.id);
end $$;
