-- 26. 책 제목 맞히기 게임
-- 문장으로 된 책 제목에서 한 단어를 빼고 맞혀요. 무작위 5문제 중 4문제 이상 맞히면 그 판의 단계 경품을 뽑아요.
-- 기회: 1단계 첫 판 · 2단계(회원가입 / 다음 날마다 / 내 초대로 가입한 친구가 게임을 풀면, 최대 10번) · 3단계(책 1권 이상 + 전체 공개 50자 이상 독후감)
-- 정답은 서버에만 있고, 채점 · 추첨 · 경품 재고(하루 · 전체 상한)는 모두 서버가 해요. 가입 전에도 풀 수 있고, 4문제 이상 맞혔으면 가입한 뒤 경품을 뽑아요.
-- 경품은 당첨 후 2일 안에 '받기'를 눌러야 하고(안 누르면 물량이 돌아가요), 만 14세 이상만 받을 수 있어요.

create table if not exists public.game_config (k text primary key, v text not null);
insert into public.game_config (k, v) values ('open', 'false'), ('ends_at', '2027-01-01 00:00:00+09') on conflict (k) do nothing;

create table if not exists public.game_questions (
  id serial primary key, pre text not null default '', answer text not null, post text not null default '',
  alts text[] not null default '{}', hint text not null default '', author text not null default '', active boolean not null default true
);
create table if not exists public.game_items (
  key text primary key, label text not null, value int not null, daily_cap int, total_cap int, pick boolean not null default false   -- pick: 올리브영 · 다이소 · CU 중 고르기
);
create table if not exists public.game_odds (stage int not null, item text not null, weight int not null check (weight >= 0), primary key (stage, item));   -- item 'none' = 꽝
create table if not exists public.game_chances (
  id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, stage int not null, source text not null, ref text not null,
  created_at timestamptz not null default now(), used_at timestamptz, unique (user_id, source, ref)
);
create table if not exists public.game_attempts (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, chance_id bigint, stage int not null,
  qids int[] not null, answers text[], correct int, passed boolean, result text, created_at timestamptz not null default now(), answered_at timestamptz
);
create index if not exists game_attempts_user on public.game_attempts (user_id, created_at desc);
create table if not exists public.game_wins (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, attempt_id uuid, stage int not null,
  item text not null references public.game_items(key), created_at timestamptz not null default now(), expires_at timestamptz not null,
  claimed_at timestamptz, brand text check (brand is null or brand in ('올리브영', '다이소', 'CU')), phone text check (phone is null or char_length(phone) <= 20),
  feed_ok boolean not null default false, sent_at timestamptz, canceled boolean not null default false
);
create index if not exists game_wins_item on public.game_wins (item, created_at);

alter table public.game_config enable row level security;
alter table public.game_questions enable row level security;
alter table public.game_items enable row level security;
alter table public.game_odds enable row level security;
alter table public.game_chances enable row level security;
alter table public.game_attempts enable row level security;
alter table public.game_wins enable row level security;
revoke all on public.game_config, public.game_questions, public.game_items, public.game_odds, public.game_chances, public.game_attempts, public.game_wins from anon, authenticated;
grant select on public.game_chances, public.game_wins to authenticated;
drop policy if exists game_chances_own on public.game_chances;
create policy game_chances_own on public.game_chances for select to authenticated using (user_id = auth.uid());
drop policy if exists game_wins_own on public.game_wins;
create policy game_wins_own on public.game_wins for select to authenticated using (user_id = auth.uid());

-- 경품 (단가는 기획안 예상가) · 하루 상한 · 전체 상한
insert into public.game_items (key, label, value, daily_cap, total_cap, pick) values
  ('chupa', '츄파춥스', 300, 70, 200, false),
  ('mitz', '미쯔', 700, 27, 80, false),
  ('mentos', '멘토스', 1200, 10, 30, false),
  ('cu3000', 'CU 3,000원권', 3000, 5, 15, false),
  ('g5000', '5,000원권', 5000, 5, 15, true),
  ('g10000', '10,000원권', 10000, 1, 3, true),
  ('g50000', '50,000원권', 50000, null, 1, true)
on conflict (key) do nothing;
insert into public.game_odds (stage, item, weight) values
  (1, 'chupa', 70), (1, 'mitz', 20), (1, 'mentos', 9), (1, 'cu3000', 1),
  (2, 'none', 55), (2, 'chupa', 25), (2, 'mitz', 12), (2, 'mentos', 5), (2, 'cu3000', 3),
  (3, 'none', 69), (3, 'g5000', 24), (3, 'g10000', 6), (3, 'g50000', 1)
on conflict (stage, item) do nothing;

create or replace function private.game_norm(s text) returns text language sql immutable as $$
  select lower(regexp_replace(coalesce(s, ''), '[[:space:][:punct:]·…“”‘’「」『』]', '', 'g'))
$$;
create or replace function private.game_open() returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select v from public.game_config where k = 'open'), 'false') = 'true'
     and now() < coalesce((select v::timestamptz from public.game_config where k = 'ends_at'), 'infinity')
$$;
create or replace function private.game_is_admin() returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select is_official from public.profiles where id = auth.uid()), false)
$$;
create or replace function private.game_today0() returns timestamptz language sql stable as $$
  select date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'
$$;

-- 기회 나눠 주기 (중복 없이)
create or replace function private.game_grant(me uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare today text := (now() at time zone 'Asia/Seoul')::date::text; nf int;
begin
  insert into public.game_chances (user_id, stage, source, ref) values (me, 1, 'first', 'first'), (me, 2, 'signup', 'signup') on conflict do nothing;
  if exists (select 1 from public.game_attempts where user_id = me and answered_at is not null and answered_at < private.game_today0()) then
    insert into public.game_chances (user_id, stage, source, ref) values (me, 2, 'day', today) on conflict do nothing;
  end if;
  select count(*) into nf from public.game_chances where user_id = me and source = 'friend';
  if nf < 10 then
    insert into public.game_chances (user_id, stage, source, ref)
      select me, 2, 'friend', i.invitee::text from public.invites i
      where i.inviter = me and exists (select 1 from public.game_attempts a where a.user_id = i.invitee and a.answered_at is not null)
      order by i.created_at limit 10 - nf
      on conflict do nothing;
  end if;
  if exists (select 1 from public.books where user_id = me)
     and exists (select 1 from public.reviews r where r.user_id = me and r.status = 'pub' and r.vis = 'all'
                 and char_length(regexp_replace(regexp_replace(coalesce(r.data->>'body', ''), '<[^>]*>', '', 'g'), '(\s|&nbsp;)+', '', 'g')) >= 50) then
    insert into public.game_chances (user_id, stage, source, ref) values (me, 3, 'review', 'review') on conflict do nothing;
  end if;
end $$;

-- 남은 물량 (오늘 · 전체). 받을 기한이 지났는데 안 받은 당첨은 물량으로 돌아가요
create or replace function private.game_left(p_item text) returns int
language sql stable security definer set search_path = public, pg_temp as $$
  with live as (select * from public.game_wins w where w.item = p_item and not w.canceled and (w.claimed_at is not null or w.expires_at > now()))
  select least(
    coalesce(i.daily_cap - (select count(*) from live where created_at >= private.game_today0())::int, 2147483647),
    coalesce(i.total_cap - (select count(*) from live)::int, 2147483647))
  from public.game_items i where i.key = p_item
$$;

-- 추첨: 단계별 확률로 뽑고, 물량이 없으면 1단계는 다른 경품으로, 2 · 3단계는 꽝으로
create or replace function private.game_draw(me uuid, p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare a public.game_attempts; tot int; r int; v_pick text; it public.game_items; w public.game_wins;
begin
  perform pg_advisory_xact_lock(hashtext('kkotda_game_draw'));
  select * into a from public.game_attempts where id = p_attempt;
  select sum(o.weight) into tot from public.game_odds o where o.stage = a.stage;
  r := floor(random() * tot)::int;
  select s.item into v_pick from (select o.item, sum(o.weight) over (order by o.item) as c from public.game_odds o where o.stage = a.stage) s where r < s.c order by s.c limit 1;
  if v_pick <> 'none' and coalesce(private.game_left(v_pick), 0) <= 0 then
    if a.stage = 1 then
      v_pick := null;
      select o.item into v_pick from public.game_odds o join public.game_items i on i.key = o.item
        where o.stage = 1 and private.game_left(o.item) > 0 order by i.value limit 1;
      if v_pick is null then   -- 오늘 경품이 모두 나갔어요: 기회를 돌려줘요
        update public.game_attempts set result = 'soldout' where id = a.id;
        update public.game_chances set used_at = null where id = a.chance_id;
        return jsonb_build_object('result', 'soldout');
      end if;
    else v_pick := 'none';
    end if;
  end if;
  if v_pick = 'none' then
    update public.game_attempts set result = 'none' where id = a.id;
    return jsonb_build_object('result', 'none', 'stage', a.stage);
  end if;
  select * into it from public.game_items gi where gi.key = v_pick;
  insert into public.game_wins (user_id, attempt_id, stage, item, expires_at) values (me, a.id, a.stage, v_pick, now() + interval '2 days') returning * into w;
  update public.game_attempts set result = 'win' where id = a.id;
  return jsonb_build_object('result', 'win', 'stage', a.stage, 'win', jsonb_build_object('id', w.id, 'item', it.key, 'label', it.label, 'value', it.value, 'pick', it.pick, 'expires_at', w.expires_at));
end $$;

create or replace function private.game_qs(p_ids int[]) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('pre', q.pre, 'post', q.post, 'len', char_length(q.answer), 'hint', q.hint, 'author', q.author) order by x.n), '[]')
  from unnest(p_ids) with ordinality x(id, n) join public.game_questions q on q.id = x.id
$$;

-- 게임 시작: 남은 기회 중 낮은 단계부터 하나를 써요. 풀다 만 판이 있으면 그 판을 다시 줘요(새로고침으로 문제를 바꿀 수 없게)
create or replace function public.game_start() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); ch public.game_chances; a public.game_attempts; qs int[];
begin
  if not private.game_open() and not private.game_is_admin() then return jsonb_build_object('error', 'closed'); end if;
  if me is not null then
    perform private.game_grant(me);
    select * into a from public.game_attempts where user_id = me and answered_at is null and created_at > now() - interval '1 hour' order by created_at desc limit 1;
    if a.id is null then
      select * into ch from public.game_chances where user_id = me and used_at is null order by stage, id limit 1 for update;
      if ch.id is null then return jsonb_build_object('error', 'no_chance'); end if;
      update public.game_chances set used_at = now() where id = ch.id;
    end if;
  end if;
  if a.id is null then
    select array_agg(id) into qs from (select id from public.game_questions where active order by random() limit 5) s;
    insert into public.game_attempts (user_id, chance_id, stage, qids) values (me, ch.id, coalesce(ch.stage, 1), qs) returning * into a;
  end if;
  return jsonb_build_object('attempt', a.id, 'stage', a.stage, 'source', coalesce(ch.source, (select source from public.game_chances where id = a.chance_id)), 'questions', private.game_qs(a.qids));
end $$;

-- 채점: 띄어쓰기 · 문장부호는 무시해요
create or replace function public.game_answer(p_attempt uuid, p_answers text[]) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); a public.game_attempts; n int := 0; res jsonb := '[]'; q public.game_questions; ok boolean; i int; out jsonb;
begin
  select * into a from public.game_attempts where id = p_attempt for update;
  if a.id is null or a.answered_at is not null then return jsonb_build_object('error', 'done'); end if;
  if a.user_id is distinct from me then return jsonb_build_object('error', 'not_mine'); end if;
  for i in 1 .. array_length(a.qids, 1) loop
    select * into q from public.game_questions where id = a.qids[i];
    ok := private.game_norm(p_answers[i]) <> '' and (private.game_norm(p_answers[i]) = private.game_norm(q.answer) or private.game_norm(p_answers[i]) = any (select private.game_norm(x) from unnest(q.alts) x));
    if ok then n := n + 1; end if;
    res := res || jsonb_build_object('pre', q.pre, 'answer', q.answer, 'post', q.post, 'author', q.author, 'given', left(coalesce(p_answers[i], ''), 40), 'ok', ok);
  end loop;
  update public.game_attempts set answers = p_answers[1:5], correct = n, passed = n >= 4, answered_at = now(), result = case when n >= 4 then null else 'fail' end where id = a.id;
  out := jsonb_build_object('correct', n, 'passed', n >= 4, 'items', res, 'stage', a.stage);
  if n < 4 then return out || jsonb_build_object('result', 'fail'); end if;
  if me is null then return out || jsonb_build_object('result', 'need_signup'); end if;
  return out || private.game_draw(me, a.id);
end $$;

-- 가입 전에 4문제 이상 맞힌 판을 가입한 뒤 내 것으로: 1단계(첫 판) 기회를 쓰고 추첨해요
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
  return jsonb_build_object('correct', a.correct, 'passed', true, 'stage', 1) || private.game_draw(me, a.id);
end $$;

-- 화면용 상태: 남은 기회 · 받을 경품 · 오늘 남은 물량 · 확률표
create or replace function public.game_status() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is not null then perform private.game_grant(me); end if;
  return jsonb_build_object(
    'open', private.game_open(), 'admin', private.game_is_admin(), 'ends_at', (select v from public.game_config where k = 'ends_at'),
    'chances', coalesce((select jsonb_agg(jsonb_build_object('stage', stage, 'source', source) order by stage, id) from public.game_chances where user_id = me and used_at is null), '[]'),
    'used', coalesce((select jsonb_agg(distinct source) from public.game_chances where user_id = me and used_at is not null), '[]'),
    'wins', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'label', i.label, 'value', i.value, 'pick', i.pick, 'stage', w.stage, 'expires_at', w.expires_at, 'claimed_at', w.claimed_at, 'sent_at', w.sent_at, 'brand', w.brand) order by w.created_at desc)
      from public.game_wins w join public.game_items i on i.key = w.item where w.user_id = me and not w.canceled and (w.claimed_at is not null or w.expires_at > now())), '[]'),
    'items', (select jsonb_agg(jsonb_build_object('key', key, 'label', label, 'value', value, 'left', private.game_left(key), 'total', total_cap, 'daily', daily_cap) order by value) from public.game_items),
    'odds', (select jsonb_agg(jsonb_build_object('stage', stage, 'item', item, 'weight', weight) order by stage, weight desc) from public.game_odds));
end $$;

-- 경품 받기: 2일 안에, 만 14세 이상, 휴대폰 번호(기프티콘 보낼 곳)
create or replace function public.game_win_claim(p_win uuid, p_phone text, p_brand text default null, p_feed boolean default false) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); w public.game_wins; it public.game_items; ph text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  select * into w from public.game_wins where id = p_win and user_id = me for update;
  if w.id is null or w.canceled then raise exception '당첨 내역을 찾을 수 없어요'; end if;
  if w.claimed_at is not null then return 'already'; end if;
  if w.expires_at < now() then raise exception '받을 수 있는 기한(2일)이 지났어요'; end if;
  if coalesce((select under14 from public.profiles where id = me), false) then raise exception '경품은 만 14세 이상만 받을 수 있어요'; end if;
  if ph !~ '^01[016789][0-9]{7,8}$' then raise exception '휴대폰 번호를 확인해 주세요'; end if;
  select * into it from public.game_items where key = w.item;
  if it.pick and p_brand is null then raise exception '받을 곳(올리브영 · 다이소 · CU)을 골라 주세요'; end if;
  update public.game_wins set claimed_at = now(), phone = ph, brand = case when it.pick then p_brand end, feed_ok = coalesce(p_feed, false) where id = w.id;
  return 'ok';
end $$;

-- 당첨자 소식: 동의한 사람만, 닉네임 첫 글자만
create or replace function public.game_feed() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (
    select jsonb_build_object('who', left(coalesce(p.nick, '독서가'), 1) || '**', 'label', i.label, 'stage', w.stage, 'at', w.claimed_at) x
    from public.game_wins w join public.game_items i on i.key = w.item left join public.profiles p on p.id = w.user_id
    where w.feed_ok and w.claimed_at is not null and not w.canceled order by w.claimed_at desc limit 20) s
$$;

-- 운영자: 보낼 경품 목록 · 보냄 표시 · 열기/닫기 · 통계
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
    'questions', (select jsonb_agg(jsonb_build_object('title', q.pre || q.answer || q.post, 'shown', s.n, 'right', s.r) order by s.r::float / nullif(s.n, 0) nulls last)
      from public.game_questions q left join lateral (
        select count(*) n, count(*) filter (where private.game_norm(a.answers[x.k]) = private.game_norm(q.answer)) r
        from public.game_attempts a, unnest(a.qids) with ordinality x(id, k) where x.id = q.id and a.answered_at is not null) s on true),
    'todo', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'label', i.label, 'brand', w.brand, 'phone', w.phone, 'nick', p.nick, 'claimed_at', w.claimed_at) order by w.claimed_at)
      from public.game_wins w join public.game_items i on i.key = w.item left join public.profiles p on p.id = w.user_id
      where w.claimed_at is not null and w.sent_at is null and not w.canceled), '[]'),
    'items', (select jsonb_agg(jsonb_build_object('label', label, 'left', private.game_left(key), 'total', total_cap, 'daily', daily_cap,
        'given', (select count(*) from public.game_wins w where w.item = i.key and w.claimed_at is not null and not w.canceled)) order by value) from public.game_items i));
end $$;
create or replace function public.game_admin_sent(p_win uuid, p_cancel boolean default false) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  if p_cancel then update public.game_wins set canceled = true where id = p_win;
  else update public.game_wins set sent_at = now() where id = p_win; end if;
end $$;
create or replace function public.game_admin_open(p_open boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  update public.game_config set v = case when p_open then 'true' else 'false' end where k = 'open';
end $$;

-- 가입하지 않은 사람의 판은 이틀 뒤 지워요 · 보낸 경품의 휴대폰 번호는 30일 뒤 지워요
create or replace function private.game_cleanup() returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from public.game_attempts where user_id is null and created_at < now() - interval '2 days';
  update public.game_wins set phone = null where phone is not null and sent_at < now() - interval '30 days';
$$;
select cron.schedule('kkotda-game-cleanup', '41 4 * * *', 'select private.game_cleanup()');

revoke all on function private.game_norm(text), private.game_open(), private.game_is_admin(), private.game_today0(), private.game_grant(uuid), private.game_left(text),
  private.game_draw(uuid, uuid), private.game_qs(int[]), private.game_cleanup() from public, anon, authenticated;
revoke all on function public.game_start(), public.game_answer(uuid, text[]), public.game_claim_guest(uuid), public.game_status(), public.game_win_claim(uuid, text, text, boolean),
  public.game_feed(), public.game_admin(), public.game_admin_sent(uuid, boolean), public.game_admin_open(boolean) from public;
grant execute on function public.game_start(), public.game_answer(uuid, text[]), public.game_status(), public.game_feed() to anon, authenticated;
grant execute on function public.game_claim_guest(uuid), public.game_win_claim(uuid, text, text, boolean), public.game_admin(), public.game_admin_sent(uuid, boolean), public.game_admin_open(boolean) to authenticated;

-- 문제 은행 (제목이 문장인 실제 책 · 정답 한 단어 · 초성 힌트). 처음 한 번만 넣어요
do $$ begin if not exists (select 1 from public.game_questions) then
insert into public.game_questions (pre, answer, post, alts, hint, author) values
  ('죽고 싶지만 ', '떡볶이', '는 먹고 싶어', '{}'::text[], 'ㄸㅂㅇ', '백세희'),
  ('하마터면 ', '열심히', ' 살 뻔했다', '{}'::text[], 'ㅇㅅㅎ', '하완'),
  ('나는 ', '나로', ' 살기로 했다', '{}'::text[], 'ㄴㄹ', '김수현'),
  ('우리가 ', '빛의', ' 속도로 갈 수 없다면', array['빛']::text[], 'ㅂㅇ', '김초엽'),
  ('불편한 ', '편의점', '', '{}'::text[], 'ㅍㅇㅈ', '김호연'),
  ('아주 작은 ', '습관', '의 힘', '{}'::text[], 'ㅅㄱ', '제임스 클리어'),
  ('지금 알고 있는 걸 ', '그때도', ' 알았더라면', array['그때']::text[], 'ㄱㄸㄷ', '류시화 엮음'),
  ('아프니까 ', '청춘', '이다', '{}'::text[], 'ㅊㅊ', '김난도'),
  ('오늘 밤, 세계에서 이 ', '사랑', '이 사라진다 해도', '{}'::text[], 'ㅅㄹ', '이치조 미사키'),
  ('너의 ', '췌장', '을 먹고 싶어', '{}'::text[], 'ㅊㅈ', '스미노 요루'),
  ('그 많던 ', '싱아', '는 누가 다 먹었을까', '{}'::text[], 'ㅅㅇ', '박완서'),
  ('', '엄마', '를 부탁해', '{}'::text[], 'ㅇㅁ', '신경숙'),
  ('나는 나를 ', '파괴할', ' 권리가 있다', '{}'::text[], 'ㅍㄱㅎ', '김영하'),
  ('당신이 ', '옳다', '', '{}'::text[], 'ㅇㄷ', '정혜신'),
  ('우리는 ', '언젠가', ' 만난다', '{}'::text[], 'ㅇㅈㄱ', '채사장'),
  ('일의 ', '기쁨', '과 슬픔', '{}'::text[], 'ㄱㅃ', '장류진'),
  ('나는 메트로폴리탄 미술관의 ', '경비원', '입니다', '{}'::text[], 'ㄱㅂㅇ', '패트릭 브링리'),
  ('모든 순간이 ', '너', '였다', '{}'::text[], 'ㄴ', '하태완'),
  ('나는 ', '고양이', '로소이다', '{}'::text[], 'ㄱㅇㅇ', '나쓰메 소세키'),
  ('참을 수 없는 존재의 ', '가벼움', '', '{}'::text[], 'ㄱㅂㅇ', '밀란 쿤데라'),
  ('', '바람', '과 함께 사라지다', '{}'::text[], 'ㅂㄹ', '마거릿 미첼'),
  ('', '정의', '란 무엇인가', '{}'::text[], 'ㅈㅇ', '마이클 샌델'),
  ('', '미움', '받을 용기', '{}'::text[], 'ㅁㅇ', '기시미 이치로 · 고가 후미타케'),
  ('왜 나는 너를 ', '사랑', '하는가', '{}'::text[], 'ㅅㄹ', '알랭 드 보통'),
  ('숨결이 ', '바람', ' 될 때', '{}'::text[], 'ㅂㄹ', '폴 칼라니티'),
  ('어떻게 ', '살', ' 것인가', '{}'::text[], 'ㅅ', '유시민'),
  ('', '달', '까지 가자', '{}'::text[], 'ㄷ', '장류진'),
  ('', '꽃', '을 보듯 너를 본다', '{}'::text[], 'ㄲ', '나태주'),
  ('부자 아빠 ', '가난한', ' 아빠', '{}'::text[], 'ㄱㄴㅎ', '로버트 기요사키'),
  ('나는 ', '단순하게', ' 살기로 했다', '{}'::text[], 'ㄷㅅㅎㄱ', '사사키 후미오'),
  ('이처럼 ', '사소한', ' 것들', '{}'::text[], 'ㅅㅅㅎ', '클레어 키건'),
  ('도둑맞은 ', '집중력', '', '{}'::text[], 'ㅈㅈㄹ', '요한 하리'),
  ('', '작별', '하지 않는다', '{}'::text[], 'ㅈㅂ', '한강'),
  ('', '소년', '이 온다', '{}'::text[], 'ㅅㄴ', '한강'),
  ('나는 소망한다 내게 ', '금지된', ' 것을', '{}'::text[], 'ㄱㅈㄷ', '양귀자'),
  ('우리들의 ', '일그러진', ' 영웅', '{}'::text[], 'ㅇㄱㄹㅈ', '이문열'),
  ('난장이가 쏘아올린 작은 ', '공', '', '{}'::text[], 'ㄱ', '조세희'),
  ('하늘과 바람과 ', '별', '과 시', '{}'::text[], 'ㅂ', '윤동주'),
  ('', '운수', ' 좋은 날', '{}'::text[], 'ㅇㅅ', '현진건'),
  ('마흔에 읽는 ', '쇼펜하우어', '', '{}'::text[], 'ㅅㅍㅎㅇㅇ', '강용수'),
  ('아버지의 ', '해방', '일지', '{}'::text[], 'ㅎㅂ', '정지아'),
  ('나의 ', '라임오렌지나무', '', array['라임 오렌지 나무']::text[], 'ㄹㅇㅇㄹㅈㄴㅁ', 'J. M. 바스콘셀로스')
; end if; end $$;
