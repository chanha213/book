-- 27. 책 제목 맞히기: 표지 일부를 가린 그림 문제
-- 운영자가 앱의 '문제 만들기'에서 표지를 불러와 검은 상자로 가리고 저장해요. 가린 그림(가린 채로 합친 jpg)만 올라가서 원래 글자는 남지 않아요.
-- 그림 문제는 제목(정답이 든 전체 제목)을 문제 화면에 보내지 않고, 채점한 뒤에만 보여줘요.

alter table public.game_questions add column if not exists img text check (img is null or char_length(img) <= 200);
alter table public.game_questions add column if not exists title text not null default '';
alter table public.game_questions add column if not exists isbn text;
alter table public.game_questions add column if not exists created_at timestamptz not null default now();

create or replace function private.game_qs(p_ids int[]) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('pre', q.pre, 'post', q.post, 'len', char_length(q.answer), 'hint', q.hint, 'author', q.author, 'img', q.img) order by x.n), '[]')
  from unnest(p_ids) with ordinality x(id, n) join public.game_questions q on q.id = x.id
$$;
revoke all on function private.game_qs(int[]) from public, anon, authenticated;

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
    res := res || jsonb_build_object('pre', q.pre, 'answer', q.answer, 'post', q.post, 'author', q.author, 'img', q.img,
      'title', coalesce(nullif(q.title, ''), q.pre || q.answer || q.post), 'given', left(coalesce(p_answers[i], ''), 40), 'ok', ok);
  end loop;
  update public.game_attempts set answers = p_answers[1:5], correct = n, passed = n >= 4, answered_at = now(), result = case when n >= 4 then null else 'fail' end where id = a.id;
  out := jsonb_build_object('correct', n, 'passed', n >= 4, 'items', res, 'stage', a.stage);
  if n < 4 then return out || jsonb_build_object('result', 'fail'); end if;
  if me is null then return out || jsonb_build_object('result', 'need_signup'); end if;
  return out || private.game_draw(me, a.id);
end $$;

-- 운영자: 문제 저장 · 목록 · 켜고 끄기
create or replace function public.game_q_save(p jsonb) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare nid int; ans text := trim(coalesce(p->>'answer', ''));
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  if ans = '' or char_length(ans) > 40 then raise exception '정답을 1~40자로 적어 주세요'; end if;
  if coalesce(p->>'img', '') = '' and coalesce(p->>'pre', '') || coalesce(p->>'post', '') = '' then raise exception '그림이나 문장이 필요해요'; end if;
  insert into public.game_questions (pre, answer, post, alts, hint, author, img, title, isbn)
  values (left(coalesce(p->>'pre', ''), 120), ans, left(coalesce(p->>'post', ''), 120),
    coalesce((select array_agg(left(trim(x), 40)) from jsonb_array_elements_text(coalesce(p->'alts', '[]')) x where trim(x) <> ''), '{}'),
    left(coalesce(p->>'hint', ''), 40), left(coalesce(p->>'author', ''), 60), nullif(p->>'img', ''), left(coalesce(p->>'title', ''), 200), nullif(p->>'isbn', ''))
  returning id into nid;
  return nid;
end $$;
create or replace function public.game_q_list() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'title', coalesce(nullif(q.title, ''), q.pre || q.answer || q.post), 'answer', q.answer, 'img', q.img, 'active', q.active,
      'shown', s.n, 'right', s.r) order by q.img is null, q.id desc)
    from public.game_questions q left join lateral (
      select count(*) n, count(*) filter (where private.game_norm(a.answers[x.k]) = private.game_norm(q.answer)) r
      from public.game_attempts a, unnest(a.qids) with ordinality x(id, k) where x.id = q.id and a.answered_at is not null) s on true), '[]');
end $$;
create or replace function public.game_q_active(p_id int, p_on boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  if p_id is null then update public.game_questions set active = p_on where img is null;   -- 글자 문제 한꺼번에
  else update public.game_questions set active = p_on where id = p_id; end if;
end $$;
revoke all on function public.game_q_save(jsonb), public.game_q_list(), public.game_q_active(int, boolean) from public, anon;
grant execute on function public.game_q_save(jsonb), public.game_q_list(), public.game_q_active(int, boolean) to authenticated;
