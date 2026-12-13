-- 36. 2단계(가입 · 매일 · 친구 · 인스타로 받은 추가 판) 규칙: 5문제 중 3개 이상 맞히면 추첨
--     3개 10% · 4개 15% · 5개 50%. 1단계(첫 판)는 그대로 4개 이상이면 당첨, 3단계(독서록)는 규칙을 정할 때까지 그대로.
--     인스타 팔로우하고 한 번 더: 계정당 1번, 2단계 도전 1번.
--     팔로우 확인: 인스타 API로는 남이 우리를 팔로우했는지 알 수 없어요. 그래서
--       ① 팔로우 버튼을 누르고 5초 안에는 '팔로우했어요'가 안 돼요(그냥 누르기 막기)
--       ② 인스타 아이디를 받아 두고, 한 아이디는 한 계정에서만 써요
--       ③ 그 기회로 당첨된 사람만 운영자가 보내기 전에 팔로우를 눈으로 확인해요(보낼 목록에 아이디 표시)

-- 추첨 결과: result = 'lose'(3개 이상 맞혔지만 추첨에서 안 됨)
alter table public.game_attempts add column if not exists odds numeric;   -- 그 판의 당첨 확률(2단계만)

create or replace function public.game_reply(p_attempt uuid, p_answer text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; q public.game_questions; t public.game_tiers; k int; late boolean; ok boolean; n int; out jsonb; need int; p numeric;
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
    'img', q.img, 'orig', q.orig, 'isbn', q.isbn, 'author', q.author, 'correct', n, 'stage', a.stage);
  if k < array_length(a.qids, 1) then return out || jsonb_build_object('done', false); end if;
  need := case when a.stage = 2 then 3 else 4 end;
  p := case when a.stage = 2 then case n when 3 then 0.10 when 4 then 0.15 when 5 then 0.50 else 0 end else 1 end;
  update public.game_attempts set correct = n, passed = n >= need, odds = case when a.stage = 2 then p end, answered_at = now(),
    result = case when n < need then 'fail' end where id = a.id;
  out := out || jsonb_build_object('done', true, 'passed', n >= need, 'need', need, 'odds', case when a.stage = 2 then p end,
    'item', (select jsonb_build_object('key', key, 'label', label) from public.game_items where key = a.item));
  if n < need then return out || jsonb_build_object('result', 'fail'); end if;
  if me is null then return out || jsonb_build_object('result', 'need_signup'); end if;
  if p < 1 and random() >= p then
    update public.game_attempts set result = 'lose' where id = a.id;
    return out || jsonb_build_object('result', 'lose');
  end if;
  return out || private.game_award(me, a.id);
end $$;

-- 인스타 팔로우
create table if not exists public.game_insta (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text unique check (handle is null or handle ~ '^[a-z0-9._]{1,30}$'),
  opened_at timestamptz, granted_at timestamptz);
alter table public.game_insta enable row level security;   -- 함수로만 써요
revoke all on public.game_insta from anon, authenticated;

create or replace function public.game_insta_open() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  insert into public.game_insta (user_id, opened_at) values (auth.uid(), now())
    on conflict (user_id) do update set opened_at = now() where game_insta.granted_at is null;
end $$;

create or replace function public.game_insta(p_handle text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); g public.game_insta; h text;
begin
  if me is null then return jsonb_build_object('error', 'login'); end if;
  h := lower(regexp_replace(trim(coalesce(p_handle, '')), '^@', ''));
  if h !~ '^[a-z0-9._]{1,30}$' then return jsonb_build_object('error', 'bad_handle'); end if;
  select * into g from public.game_insta where user_id = me for update;
  if g.granted_at is not null then return jsonb_build_object('error', 'used'); end if;
  if g.opened_at is null then return jsonb_build_object('error', 'not_opened'); end if;
  if now() < g.opened_at + interval '5 seconds' then return jsonb_build_object('error', 'too_fast'); end if;
  if exists (select 1 from public.game_insta where handle = h and user_id <> me) then return jsonb_build_object('error', 'handle_used'); end if;
  update public.game_insta set handle = h, granted_at = now() where user_id = me;
  insert into public.game_chances (user_id, stage, source, ref) values (me, 2, 'insta', 'insta') on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.game_insta_open() from public;
revoke all on function public.game_insta(text) from public;
grant execute on function public.game_insta_open() to authenticated;
grant execute on function public.game_insta(text) to authenticated;

-- 상태: 인스타 기회를 이미 받았는지
create or replace function public.game_status() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is not null then perform private.game_grant(me); end if;
  return jsonb_build_object(
    'open', private.game_open(), 'admin', private.game_is_admin(), 'ends_at', (select v from public.game_config where k = 'ends_at'),
    'has_review', private.game_has_review(me),
    'insta_used', exists (select 1 from public.game_insta where user_id = me and granted_at is not null),
    'chances', coalesce((select jsonb_agg(jsonb_build_object('stage', stage, 'source', source) order by stage, id) from public.game_chances where user_id = me and used_at is null), '[]'),
    'used', coalesce((select jsonb_agg(distinct source) from public.game_chances where user_id = me and used_at is not null), '[]'),
    'wins', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'item', w.item, 'label', i.label, 'value', i.value, 'pick', i.pick, 'stage', w.stage, 'expires_at', w.expires_at, 'claimed_at', w.claimed_at, 'sent_at', w.sent_at, 'brand', w.brand, 'review', w.review_needed, 'test', w.test) order by w.created_at desc)
      from public.game_wins w join public.game_items i on i.key = w.item where w.user_id = me and not w.canceled and (w.claimed_at is not null or w.expires_at > now())), '[]'),
    'tiers', (select jsonb_agg(jsonb_build_object('tier', tier, 'label', label, 'hints', hints, 'secs', secs, 'show_len', show_len, 'need_review', need_review) order by sort) from public.game_tiers),
    'items', (select jsonb_agg(jsonb_build_object('key', key, 'label', label, 'value', value, 'tier', tier, 'left', private.game_left(key), 'daily', daily_cap, 'total', total_cap) order by sort, value)
      from public.game_items where active and tier is not null));
end $$;

-- 운영: 보낼 목록에 인스타 기회로 당첨된 사람의 아이디(보내기 전에 팔로우 확인)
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
    'todo', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'label', i.label, 'brand', w.brand, 'phone', w.phone, 'nick', p.nick, 'claimed_at', w.claimed_at, 'review', w.review_needed,
        'insta', (select g.handle from public.game_attempts a join public.game_chances c on c.id = a.chance_id join public.game_insta g on g.user_id = w.user_id where a.id = w.attempt_id and c.source = 'insta')) order by w.claimed_at)
      from public.game_wins w join public.game_items i on i.key = w.item left join public.profiles p on p.id = w.user_id
      where w.claimed_at is not null and w.sent_at is null and not w.canceled and not w.test), '[]'),
    'items', (select jsonb_agg(jsonb_build_object('label', label, 'left', private.game_left(key), 'total', total_cap, 'daily', daily_cap,
        'given', (select count(*) from public.game_wins w where w.item = i.key and w.claimed_at is not null and not w.canceled and not w.test)) order by sort, value) from public.game_items i where active and tier is not null));
end $$;
