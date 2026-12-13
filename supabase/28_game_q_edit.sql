-- 28. 문제 만들기: 수정 · 힌트 · 문장(빈칸 앞뒤) 함께 쓰기
-- p.id가 있으면 그 문제를 고쳐요. 새 그림(img)을 안 보내면 원래 그림을 그대로 둬요.

create or replace function public.game_q_save(p jsonb) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare nid int := nullif(p->>'id', '')::int; ans text := trim(coalesce(p->>'answer', '')); cur public.game_questions;
  v_alts text[] := coalesce((select array_agg(left(trim(x), 40)) from jsonb_array_elements_text(coalesce(p->'alts', '[]')) x where trim(x) <> ''), '{}');
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  if ans = '' or char_length(ans) > 40 then raise exception '정답을 1~40자로 적어 주세요'; end if;
  if nid is not null then
    select * into cur from public.game_questions where id = nid for update;
    if cur.id is null then raise exception '문제를 찾을 수 없어요'; end if;
  end if;
  if coalesce(nullif(p->>'img', ''), cur.img, '') = '' and coalesce(p->>'pre', '') || coalesce(p->>'post', '') = '' then raise exception '표지 그림이나 빈칸 앞뒤 문장이 필요해요'; end if;
  if nid is null then
    insert into public.game_questions (pre, answer, post, alts, hint, author, img, title, isbn)
    values (left(coalesce(p->>'pre', ''), 120), ans, left(coalesce(p->>'post', ''), 120), v_alts, left(coalesce(p->>'hint', ''), 40),
      left(coalesce(p->>'author', ''), 60), nullif(p->>'img', ''), left(coalesce(p->>'title', ''), 200), nullif(p->>'isbn', ''))
    returning id into nid;
  else
    update public.game_questions set pre = left(coalesce(p->>'pre', ''), 120), answer = ans, post = left(coalesce(p->>'post', ''), 120), alts = v_alts,
      hint = left(coalesce(p->>'hint', ''), 40), author = left(coalesce(p->>'author', ''), 60), title = left(coalesce(p->>'title', ''), 200),
      img = coalesce(nullif(p->>'img', ''), img), isbn = coalesce(nullif(p->>'isbn', ''), isbn)
    where id = nid;
  end if;
  return nid;
end $$;

create or replace function public.game_q_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'title', coalesce(nullif(q.title, ''), q.pre || q.answer || q.post), 'answer', q.answer, 'img', q.img, 'active', q.active,
      'pre', q.pre, 'post', q.post, 'alts', q.alts, 'hint', q.hint, 'author', q.author, 'custom', q.id > 42,
      'shown', s.n, 'right', s.r) order by q.img is null, q.id desc)
    from public.game_questions q left join lateral (
      select count(*) n, count(*) filter (where private.game_norm(a.answers[x.k]) = private.game_norm(q.answer)) r
      from public.game_attempts a, unnest(a.qids) with ordinality x(id, k) where x.id = q.id and a.answered_at is not null) s on true), '[]');
end $$;

-- 글자 문제 한꺼번에 끄고 켜기는 처음 넣은 기본 42개(id 1~42)에만 (직접 만든 문장 문제는 건드리지 않아요)
create or replace function public.game_q_active(p_id int, p_on boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  if p_id is null then update public.game_questions set active = p_on where id <= 42;   -- 26_game.sql에서 넣은 기본 글자 문제
  else update public.game_questions set active = p_on where id = p_id; end if;
end $$;
