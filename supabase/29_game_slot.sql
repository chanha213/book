-- 29. 문제 순서: 운영자가 문제마다 나올 자리(1~5번)를 정해요
-- 쉬운 문제는 앞자리, 어려운 문제는 뒷자리. 한 자리에 여러 문제를 넣으면 그중 하나를 무작위로 골라요.
-- 자리에 맞는 문제가 없으면, 자리를 안 정한 문제 중에서 무작위로 채워요(그것도 없으면 남은 아무 문제).

alter table public.game_questions add column if not exists slot int check (slot is null or slot between 1 and 5);

create or replace function private.game_pick5() returns int[]
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare qs int[] := '{}'; v int; k int;
begin
  for k in 1 .. 5 loop
    v := null;
    select id into v from public.game_questions where active and slot = k and not (id = any (qs)) order by random() limit 1;
    if v is null then select id into v from public.game_questions where active and slot is null and not (id = any (qs)) order by random() limit 1; end if;
    if v is null then select id into v from public.game_questions where active and not (id = any (qs)) order by random() limit 1; end if;
    if v is not null then qs := qs || v; end if;
  end loop;
  return qs;
end $$;
revoke all on function private.game_pick5() from public, anon, authenticated;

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
    qs := private.game_pick5();
    insert into public.game_attempts (user_id, chance_id, stage, qids) values (me, ch.id, coalesce(ch.stage, 1), qs) returning * into a;
  end if;
  return jsonb_build_object('attempt', a.id, 'stage', a.stage, 'source', coalesce(ch.source, (select source from public.game_chances where id = a.chance_id)), 'questions', private.game_qs(a.qids));
end $$;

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
    insert into public.game_questions (pre, answer, post, alts, hint, author, img, title, isbn, slot)
    values (left(coalesce(p->>'pre', ''), 120), ans, left(coalesce(p->>'post', ''), 120), v_alts, left(coalesce(p->>'hint', ''), 40),
      left(coalesce(p->>'author', ''), 60), nullif(p->>'img', ''), left(coalesce(p->>'title', ''), 200), nullif(p->>'isbn', ''), v_slot)
    returning id into nid;
  else
    update public.game_questions set pre = left(coalesce(p->>'pre', ''), 120), answer = ans, post = left(coalesce(p->>'post', ''), 120), alts = v_alts,
      hint = left(coalesce(p->>'hint', ''), 40), author = left(coalesce(p->>'author', ''), 60), title = left(coalesce(p->>'title', ''), 200),
      img = coalesce(nullif(p->>'img', ''), img), isbn = coalesce(nullif(p->>'isbn', ''), isbn), slot = v_slot
    where id = nid;
  end if;
  return nid;
end $$;

create or replace function public.game_q_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'title', coalesce(nullif(q.title, ''), q.pre || q.answer || q.post), 'answer', q.answer, 'img', q.img, 'active', q.active,
      'pre', q.pre, 'post', q.post, 'alts', q.alts, 'hint', q.hint, 'author', q.author, 'custom', q.id > 42, 'slot', q.slot,
      'shown', s.n, 'right', s.r) order by q.img is null, q.slot nulls last, q.id desc)
    from public.game_questions q left join lateral (
      select count(*) n, count(*) filter (where private.game_norm(a.answers[x.k]) = private.game_norm(q.answer)) r
      from public.game_attempts a, unnest(a.qids) with ordinality x(id, k) where x.id = q.id and a.answered_at is not null) s on true), '[]');
end $$;
