-- 39. 난이도 낮추기
--   · 첫 문제는 초성을 처음부터 보여줘요(힌트 횟수를 쓰지 않아요)
--   · 힌트 = 정답에서 만든 초성 + 띄어쓰기 자리 + 글자 수 (예: '아주 작은' → 'ㅇㅈ ㅈㅇ', 4글자)
--   · 표지를 크게 보여주는 시간이 4초(카운트다운)라서, 키보드를 안 열어도 저절로 시작하는 때를 받은 뒤 6초로 늘려요

create or replace function private.game_choseong(p text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(string_agg(case
      when c ~ '\s' then ' '
      when ascii(c) between 44032 and 55203 then substr('ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', (ascii(c) - 44032) / 588 + 1, 1)
      else c end, '' order by i), '')
  from (select i, substr(regexp_replace(trim(coalesce(p, '')), '\s+', ' ', 'g'), i, 1) c
        from generate_series(1, char_length(regexp_replace(trim(coalesce(p, '')), '\s+', ' ', 'g'))) i) s
$$;
revoke all on function private.game_choseong(text) from public, anon, authenticated;

create or replace function private.game_hint_of(q public.game_questions) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object('hint', nullif(private.game_choseong(q.answer), ''), 'len', char_length(regexp_replace(q.answer, '\s', '', 'g')))
$$;
revoke all on function private.game_hint_of(public.game_questions) from public, anon, authenticated;

create or replace function private.game_issue(a public.game_attempts, k int) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select coalesce(a.issued[k], least(now(), a.shown[k] + interval '6 seconds'))
$$;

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
    'hints', t.hints, 'hints_left', greatest(0, t.hints - cardinality(a.hinted)), 'secs', t.secs,
    'started', a.issued[k] is not null, 'left', coalesce(private.game_left_of(a, t, k), case when t.secs > 0 then t.secs end));
  if k = 1 then out := out || private.game_hint_of(q) || jsonb_build_object('free_hint', true);   -- 첫 문제는 초성을 처음부터
  elsif k = any (a.hinted) then out := out || private.game_hint_of(q); end if;
  return out;
end $$;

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
  if k > 1 and not (k = any (a.hinted)) then   -- 첫 문제는 무료
    if cardinality(a.hinted) >= t.hints then return jsonb_build_object('error', 'no_hint'); end if;
    update public.game_attempts set hinted = hinted || k where id = a.id returning * into a;
  end if;
  return private.game_hint_of(q) || jsonb_build_object('hints_left', greatest(0, t.hints - cardinality(a.hinted)));
end $$;
