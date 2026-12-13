-- 34. 힌트는 골라서 써요: 누르면 그 문제의 초성 전부 + 글자 수를 보여줘요.
--     한 판(5문제)에 쓸 수 있는 횟수: 쉬움 3 · 보통 2 · 어려움 1 · 독서록 0 (game_tiers.hints = 횟수)
--     정답 화면에 원래 표지를 찾을 수 있게 isbn도 돌려줘요.

update public.game_tiers set hints = 3, show_len = false where tier = 'easy';
update public.game_tiers set hints = 2, show_len = false where tier = 'normal';
update public.game_tiers set hints = 1, show_len = false where tier = 'hard';
update public.game_tiers set hints = 0, show_len = false where tier = 'review';

alter table public.game_attempts add column if not exists hinted int[] not null default '{}';   -- 힌트를 쓴 문제 번호

create or replace function private.game_hint_of(q public.game_questions) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select jsonb_build_object('hint', nullif(replace(coalesce(q.hint, ''), ' ', ''), ''), 'len', char_length(replace(q.answer, ' ', '')))
$$;
revoke all on function private.game_hint_of(public.game_questions) from public, anon, authenticated;

create or replace function public.game_q(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; q public.game_questions; t public.game_tiers; k int; iss timestamptz; out jsonb;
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
  out := jsonb_build_object('idx', k, 'total', array_length(a.qids, 1), 'img', q.img, 'pre', q.pre, 'post', q.post, 'author', q.author,
    'hints', t.hints, 'hints_left', greatest(0, t.hints - cardinality(a.hinted)), 'secs', t.secs,
    'left', case when t.secs > 0 then greatest(0, t.secs - extract(epoch from now() - iss))::numeric(6,2) end);
  if k = any (a.hinted) then out := out || private.game_hint_of(q); end if;   -- 새로고침해도 쓴 힌트는 그대로
  return out;
end $$;

-- 힌트 쓰기: 지금 문제에 한 번. 남은 횟수가 없으면 안 돼요. 시간은 그대로 가요.
create or replace function public.game_hint(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; q public.game_questions; t public.game_tiers; k int;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  k := a.idx + 1;
  if a.issued[k] is null then return jsonb_build_object('error', 'no_question'); end if;
  select * into q from public.game_questions where id = a.qids[k];
  select * into t from public.game_tiers where tier = a.tier;
  if not (k = any (a.hinted)) then
    if cardinality(a.hinted) >= t.hints then return jsonb_build_object('error', 'no_hint'); end if;
    update public.game_attempts set hinted = hinted || k where id = a.id returning * into a;
  end if;
  return private.game_hint_of(q) || jsonb_build_object('hints_left', greatest(0, t.hints - cardinality(a.hinted)));
end $$;
revoke all on function public.game_hint(uuid) from public;
grant execute on function public.game_hint(uuid) to anon, authenticated;

create or replace function public.game_reply(p_attempt uuid, p_answer text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; q public.game_questions; t public.game_tiers; k int; late boolean; ok boolean; n int; out jsonb;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  k := a.idx + 1;
  if a.issued[k] is null then return jsonb_build_object('error', 'no_question'); end if;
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

-- 카카오가 주는 "10자리 13자리" 중 10자리를 978로 바꿔 저장한 한국 책(979-11) ISBN을 바로잡아요
update public.game_questions set isbn = s.fixed from (
  select id, b || ((10 - (select sum(substr(b, i, 1)::int * case when i % 2 = 0 then 3 else 1 end) from generate_series(1, 12) i) % 10) % 10)::text fixed
  from (select id, '97911' || substr(isbn, 6, 7) b from public.game_questions where isbn ~ '^97811\d{8}$') x) s
where s.id = game_questions.id;

-- 원래 표지(정답 화면용): 문제를 저장할 때 비어 있으면 ISBN으로 찾아 채워요 (카카오 표지 원본 주소, https)
create or replace function private.game_orig_auto() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare t text;
begin
  if new.orig is null and new.isbn is not null then
    begin t := public.book_info(new.isbn)->'kakao'->>'thumbnail'; exception when others then t := null; end;
    if coalesce(t, '') <> '' then
      t := coalesce(nullif((regexp_match(t, '[?&]fname=([^&]+)'))[1], ''), t);
      t := replace(replace(replace(replace(t, '%3A', ':'), '%2F', '/'), '%3F', '?'), '%3D', '=');
      new.orig := left(regexp_replace(t, '^http://', 'https://'), 500);
    end if;
  end if;
  new.orig := regexp_replace(new.orig, '^http://', 'https://');
  return new;
end $$;
drop trigger if exists game_orig_auto on public.game_questions;
create trigger game_orig_auto before insert or update of isbn, orig on public.game_questions for each row execute function private.game_orig_auto();

-- 이미 있던 문제: 위와 같은 방법으로 한 번에 채웠어요 (적용할 때 43문제 모두 채움)
update public.game_questions set isbn = isbn where orig is null and isbn is not null;
