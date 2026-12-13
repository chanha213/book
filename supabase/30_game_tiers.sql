-- 30. 책 제목 맞히기: 상품을 먼저 고르면 난이도가 정해져요 · 한 문제씩 · 서버 시각 타이머
-- 난이도   초성 힌트   제한시간   글자 수   상품(예상 단가)
-- 쉬움      3글자       없음       보여요    츄파춥스 120 · 새콤달콤 270
-- 보통      2글자       15초       안 보여요  멘토스 670 · 진라면 730 · 비타500 790
-- 어려움    1글자       10초       안 보여요  짜파게티 1,020 · 신라면 1,200 · 크런키 1,210
-- 독서록    없음        10초       안 보여요  바나나우유 1,580 · 아몬드빼빼로 1,610 · GS25 5천원권 4,510 (독서록을 쓴 사람만, 검수 후 지급)
-- 5문제 중 4문제 이상 맞히면 고른 상품을 받아요(추첨 없음). 시작할 때 상품 1개를 잡아 두고(10분), 끝나면 풀거나 당첨으로 바꿔요.
-- 문제는 한 번에 하나만 보내요. 보낸 시각을 서버에 적고, 답이 '제한시간 + 2초' 안에 와야 인정해요.
-- 답하면 그 문제의 정답 · 원래 표지(있으면) · 맞았는지를 보여줘요.

create table if not exists public.game_tiers (
  tier text primary key, label text not null, hints int not null, secs int not null, show_len boolean not null default false, need_review boolean not null default false, sort int not null
);
alter table public.game_tiers enable row level security;
revoke all on public.game_tiers from anon, authenticated;
insert into public.game_tiers (tier, label, hints, secs, show_len, need_review, sort) values
  ('easy', '쉬움', 3, 0, true, false, 1), ('normal', '보통', 2, 15, false, false, 2), ('hard', '어려움', 1, 10, false, false, 3), ('review', '독서록', 0, 10, false, true, 4)
on conflict (tier) do nothing;

alter table public.game_items add column if not exists tier text references public.game_tiers(tier);
alter table public.game_items add column if not exists active boolean not null default true;
alter table public.game_items add column if not exists sort int not null default 0;
update public.game_items set active = false where key in ('mitz', 'cu3000', 'g5000', 'g10000', 'g50000');
update public.game_items set label = '츄파춥스', value = 120, tier = 'easy', daily_cap = 30, total_cap = null, sort = 1 where key = 'chupa';
update public.game_items set label = '멘토스', value = 670, tier = 'normal', daily_cap = 15, total_cap = null, sort = 1 where key = 'mentos';
insert into public.game_items (key, label, value, daily_cap, total_cap, pick, tier, sort) values
  ('sour', '새콤달콤', 270, 30, null, false, 'easy', 2),
  ('jinramen', '진라면', 730, 15, null, false, 'normal', 2),
  ('vita500', '비타500', 790, 15, null, false, 'normal', 3),
  ('jjapa', '짜파게티', 1020, 10, null, false, 'hard', 1),
  ('shinramen', '신라면', 1200, 10, null, false, 'hard', 2),
  ('crunky', '크런키', 1210, 10, null, false, 'hard', 3),
  ('banana', '바나나우유', 1580, 5, null, false, 'review', 1),
  ('almond', '아몬드빼빼로', 1610, 5, null, false, 'review', 2),
  ('gs5000', 'GS25 5천원권', 4510, 2, null, false, 'review', 3)
on conflict (key) do nothing;

alter table public.game_questions add column if not exists orig text check (orig is null or char_length(orig) <= 500);   -- 원래 표지 주소(답한 뒤에만 보여요)
alter table public.game_attempts add column if not exists item text;
alter table public.game_attempts add column if not exists tier text;
alter table public.game_attempts add column if not exists idx int not null default 0;
alter table public.game_attempts add column if not exists issued timestamptz[] not null default '{}';
alter table public.game_attempts add column if not exists oks boolean[] not null default '{}';
alter table public.game_wins add column if not exists review_needed boolean not null default false;

drop function if exists private.game_left(text);
-- 남은 수량: 당첨(받았거나 받을 기한 안) + 지금 풀고 있는 판(10분) + 가입 전에 통과하고 가입을 기다리는 판(30분)
create or replace function private.game_left(p_item text, p_except uuid default null) returns int
language sql stable security definer set search_path = public, pg_temp as $$
  with live as (select created_at from public.game_wins w where w.item = p_item and not w.canceled and (w.claimed_at is not null or w.expires_at > now())),
  hold as (select created_at from public.game_attempts a where a.item = p_item and a.id is distinct from p_except and (
      (a.answered_at is null and a.user_id is not null and a.created_at > now() - interval '10 minutes')   -- 손님이 그냥 열어 본 판은 잡지 않아요
      or (a.user_id is null and a.passed and a.answered_at > now() - interval '30 minutes')))
  select least(
    coalesce(i.daily_cap - (select count(*) from live where created_at >= private.game_today0())::int - (select count(*) from hold)::int, 2147483647),
    coalesce(i.total_cap - (select count(*) from live)::int - (select count(*) from hold)::int, 2147483647))
  from public.game_items i where i.key = p_item
$$;
revoke all on function private.game_left(text, uuid) from public, anon, authenticated;

create or replace function private.game_has_review(me uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select me is not null and exists (select 1 from public.books where user_id = me)
     and exists (select 1 from public.reviews r where r.user_id = me and r.status = 'pub' and r.vis = 'all'
                 and char_length(regexp_replace(regexp_replace(coalesce(r.data->>'body', ''), '<[^>]*>', '', 'g'), '(\s|&nbsp;)+', '', 'g')) >= 50)
$$;
revoke all on function private.game_has_review(uuid) from public, anon, authenticated;

-- 통과한 판을 당첨으로 (수량이 없으면 기회를 돌려줘요)
create or replace function private.game_award(me uuid, p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.game_attempts; it public.game_items; w public.game_wins;
begin
  perform pg_advisory_xact_lock(hashtext('kkotda_game_draw'));
  select * into a from public.game_attempts where id = p_attempt;
  select * into it from public.game_items where key = a.item;
  if it.key is null or coalesce(private.game_left(it.key, a.id), 0) <= 0 then
    update public.game_attempts set result = 'soldout' where id = a.id;
    update public.game_chances set used_at = null where id = a.chance_id;
    return jsonb_build_object('result', 'soldout');
  end if;
  insert into public.game_wins (user_id, attempt_id, stage, item, expires_at, review_needed)
    values (me, a.id, a.stage, it.key, now() + interval '2 days', a.tier = 'review') returning * into w;
  update public.game_attempts set result = 'win' where id = a.id;
  return jsonb_build_object('result', 'win', 'win', jsonb_build_object('id', w.id, 'item', it.key, 'label', it.label, 'value', it.value, 'pick', it.pick, 'expires_at', w.expires_at, 'review', a.tier = 'review'));
end $$;
revoke all on function private.game_award(uuid, uuid) from public, anon, authenticated;

-- 상품을 골라 시작: 풀다 만 판(10분 안)이 있으면 그 판을 이어서
create or replace function public.game_begin(p_item text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); ch public.game_chances; a public.game_attempts; it public.game_items; t public.game_tiers;
begin
  if not private.game_open() and not private.game_is_admin() then return jsonb_build_object('error', 'closed'); end if;
  if me is not null then
    perform private.game_grant(me);
    select * into a from public.game_attempts where user_id = me and answered_at is null and item is not null and created_at > now() - interval '10 minutes' order by created_at desc limit 1;
  end if;
  if a.id is null then
    select * into it from public.game_items where key = p_item and active and tier is not null;
    if it.key is null then return jsonb_build_object('error', 'no_item'); end if;
    select * into t from public.game_tiers where tier = it.tier;
    if t.need_review and not private.game_has_review(me) then return jsonb_build_object('error', 'need_review'); end if;
    perform pg_advisory_xact_lock(hashtext('kkotda_game_draw'));
    if coalesce(private.game_left(it.key), 0) <= 0 then return jsonb_build_object('error', 'soldout'); end if;
    if me is not null then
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

-- 지금 문제 하나 (처음 보낼 때 시각을 적어요. 새로고침하면 남은 시간만큼만)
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
  h := left(replace(coalesce(q.hint, ''), ' ', ''), t.hints);
  return jsonb_build_object('idx', k, 'total', array_length(a.qids, 1), 'img', q.img, 'pre', q.pre, 'post', q.post, 'author', q.author,
    'len', case when t.show_len then char_length(q.answer) end, 'hint', nullif(h, ''), 'secs', t.secs,
    'left', case when t.secs > 0 then greatest(0, t.secs - extract(epoch from now() - iss))::numeric(6,2) end);
end $$;

-- 한 문제 답하기 (제한시간은 서버 시각으로, 2초 여유)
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
    'img', q.img, 'orig', q.orig, 'author', q.author, 'correct', n);
  if k < array_length(a.qids, 1) then return out || jsonb_build_object('done', false); end if;
  update public.game_attempts set correct = n, passed = n >= 4, answered_at = now(), result = case when n >= 4 then null else 'fail' end where id = a.id;
  out := out || jsonb_build_object('done', true, 'passed', n >= 4, 'item', (select jsonb_build_object('key', key, 'label', label) from public.game_items where key = a.item));
  if n < 4 then return out || jsonb_build_object('result', 'fail'); end if;
  if me is null then return out || jsonb_build_object('result', 'need_signup'); end if;
  return out || private.game_award(me, a.id);
end $$;

-- 가입 전에 통과한 판: 가입한 뒤 첫 판 기회를 쓰고 고른 상품으로
create or replace function public.game_claim_guest(p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; ch public.game_chances;
begin
  if me is null then raise exception '로그인이 필요해요'; end if;
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.user_id is not null or not coalesce(a.passed, false) or a.answered_at < now() - interval '1 day' then return jsonb_build_object('error', 'invalid'); end if;
  perform private.game_grant(me);
  select * into ch from public.game_chances where user_id = me and source = 'first' and used_at is null for update;
  if ch.id is null then return jsonb_build_object('error', 'used'); end if;
  update public.game_chances set used_at = now() where id = ch.id;
  update public.game_attempts set user_id = me, chance_id = ch.id, stage = 1 where id = a.id;
  if a.item is null then return jsonb_build_object('correct', a.correct, 'passed', true) || private.game_draw(me, a.id); end if;   -- 예전 방식 판
  return jsonb_build_object('correct', a.correct, 'passed', true) || private.game_award(me, a.id);
end $$;

-- 상태: 난이도 · 상품(남은 수량) · 기회 · 내 당첨 · 독서록 상품을 열 수 있는지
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
    'wins', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'label', i.label, 'value', i.value, 'pick', i.pick, 'stage', w.stage, 'expires_at', w.expires_at, 'claimed_at', w.claimed_at, 'sent_at', w.sent_at, 'brand', w.brand, 'review', w.review_needed) order by w.created_at desc)
      from public.game_wins w join public.game_items i on i.key = w.item where w.user_id = me and not w.canceled and (w.claimed_at is not null or w.expires_at > now())), '[]'),
    'tiers', (select jsonb_agg(jsonb_build_object('tier', tier, 'label', label, 'hints', hints, 'secs', secs, 'show_len', show_len, 'need_review', need_review) order by sort) from public.game_tiers),
    'items', (select jsonb_agg(jsonb_build_object('key', key, 'label', label, 'value', value, 'tier', tier, 'left', private.game_left(key), 'daily', daily_cap, 'total', total_cap) order by sort, value)
      from public.game_items where active and tier is not null));
end $$;

-- 운영자 보낼 목록에 독서록 검수 표시
create or replace function public.game_admin() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 볼 수 있어요'; end if;
  return jsonb_build_object(
    'open', (select v from public.game_config where k = 'open'), 'ends_at', (select v from public.game_config where k = 'ends_at'),
    'today', (select jsonb_build_object('started', count(*), 'answered', count(answered_at), 'passed', count(*) filter (where passed), 'guests', count(*) filter (where user_id is null))
      from public.game_attempts where created_at >= private.game_today0()),
    'all', (select jsonb_build_object('started', count(*), 'answered', count(answered_at), 'passed', count(*) filter (where passed), 'players', count(distinct user_id))
      from public.game_attempts),
    'tiers', (select jsonb_agg(x) from (select jsonb_build_object('tier', tier, 'started', count(*), 'passed', count(*) filter (where passed)) x from public.game_attempts where tier is not null group by tier) s),
    'questions', '[]'::jsonb,
    'todo', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'label', i.label, 'brand', w.brand, 'phone', w.phone, 'nick', p.nick, 'claimed_at', w.claimed_at, 'review', w.review_needed) order by w.claimed_at)
      from public.game_wins w join public.game_items i on i.key = w.item left join public.profiles p on p.id = w.user_id
      where w.claimed_at is not null and w.sent_at is null and not w.canceled), '[]'),
    'items', (select jsonb_agg(jsonb_build_object('label', label, 'left', private.game_left(key), 'total', total_cap, 'daily', daily_cap,
        'given', (select count(*) from public.game_wins w where w.item = i.key and w.claimed_at is not null and not w.canceled)) order by sort, value) from public.game_items i where active and tier is not null));
end $$;

-- 문제 저장에 원래 표지 주소(orig)
create or replace function public.game_q_save(p jsonb) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare nid int := nullif(p->>'id', '')::int; ans text := trim(coalesce(p->>'answer', '')); cur public.game_questions;
  v_alts text[] := coalesce((select array_agg(left(trim(x), 40)) from jsonb_array_elements_text(coalesce(p->'alts', '[]')) x where trim(x) <> ''), '{}');
  v_slot int := nullif(p->>'slot', '')::int;
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  if ans = '' or char_length(ans) > 40 then raise exception '정답을 1~40자로 적어 주세요'; end if;
  if v_slot is not null and v_slot not between 1 and 5 then raise exception '순서는 1~5번이에요'; end if;
  if nid is not null then
    select * into cur from public.game_questions where id = nid for update;
    if cur.id is null then raise exception '문제를 찾을 수 없어요'; end if;
  end if;
  if coalesce(nullif(p->>'img', ''), cur.img, '') = '' and coalesce(p->>'pre', '') || coalesce(p->>'post', '') = '' then raise exception '표지 그림이나 빈칸 앞뒤 문장이 필요해요'; end if;
  if nid is null then
    insert into public.game_questions (pre, answer, post, alts, hint, author, img, title, isbn, slot, orig)
    values (left(coalesce(p->>'pre', ''), 120), ans, left(coalesce(p->>'post', ''), 120), v_alts, left(coalesce(p->>'hint', ''), 40),
      left(coalesce(p->>'author', ''), 60), nullif(p->>'img', ''), left(coalesce(p->>'title', ''), 200), nullif(p->>'isbn', ''), v_slot, nullif(left(coalesce(p->>'orig', ''), 500), ''))
    returning id into nid;
  else
    update public.game_questions set pre = left(coalesce(p->>'pre', ''), 120), answer = ans, post = left(coalesce(p->>'post', ''), 120), alts = v_alts,
      hint = left(coalesce(p->>'hint', ''), 40), author = left(coalesce(p->>'author', ''), 60), title = left(coalesce(p->>'title', ''), 200),
      img = coalesce(nullif(p->>'img', ''), img), isbn = coalesce(nullif(p->>'isbn', ''), isbn), slot = v_slot,
      orig = coalesce(nullif(left(coalesce(p->>'orig', ''), 500), ''), orig)
    where id = nid;
  end if;
  return nid;
end $$;

revoke all on function public.game_begin(text), public.game_q(uuid), public.game_reply(uuid, text) from public;
grant execute on function public.game_begin(text), public.game_q(uuid), public.game_reply(uuid, text) to anon, authenticated;
