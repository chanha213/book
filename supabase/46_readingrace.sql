-- 46. 졸업 독서: 리딩레이스 8~12단계 지정도서 2,313권 (별무리학교에서 받은 목록)
--     · 샘플 15권을 지우고 공용 목록(group_id null)으로 넣어요 → 데이터는 46b_readingrace_books.sql
--     · 수천 권이라 grad_status에는 목록을 싣지 않고(권수 · 단계별 수만), 찾기 · 맞추기는 함수로 해요
--     · 제목 맞추기: 부제(: · 괄호 뒤)를 뗀 이름이 같으면 지정도서. 4글자 이상이면 앞부분이 같아도 인정(시리즈 권수 등).
--       같은 제목이 여러 판이면 지은이가 맞는 것, 그다음 낮은 단계.

alter table public.grad_books
  add column if not exists publisher text,
  add column if not exists area text,        -- 영역 (문학 · 역사 · 사회 …)
  add column if not exists subject text,     -- 관련 교과
  add column if not exists pages int,
  add column if not exists readers int,      -- 리딩레이스 인증자 수
  add column if not exists rr_id int,        -- 리딩레이스 book_id
  add column if not exists tkey text;        -- 맞추기용 제목 열쇠 (private.grad_norm)
alter table public.grad_books drop constraint if exists grad_books_title_check;
alter table public.grad_books add constraint grad_books_title_check check (char_length(title) between 1 and 200);
alter table public.grad_books drop constraint if exists grad_books_author_check;
alter table public.grad_books add constraint grad_books_author_check check (author is null or char_length(author) <= 120);
drop index if exists public.grad_books_uq;   -- 같은 제목의 다른 판(단계 · 지은이)이 있어요
create unique index if not exists grad_books_rr_uq on public.grad_books (coalesce(group_id, '00000000-0000-0000-0000-000000000000'::uuid), rr_id) where rr_id is not null;
create index if not exists grad_books_tkey on public.grad_books (tkey);
update public.grad_books set tkey = private.grad_norm(title) where tkey is null;
delete from public.grad_books where group_id is null and sample;   -- 데모 샘플은 이제 안 써요

-- 이 책이 이 수업의 지정도서인지 (없으면 null)
create or replace function private.grad_match(g uuid, p_title text, p_author text default null) returns public.grad_books
language sql stable security definer set search_path = public, pg_temp as $$
  with k as (select private.grad_norm(p_title) t, lower(regexp_replace(split_part(coalesce(p_author, ''), '/', 1), '[^[:alnum:]가-힣]', '', 'g')) a)
  select x.* from private.grad_books_of(g) x, k
  where k.t <> '' and (x.tkey = k.t
     or (char_length(x.tkey) >= 4 and k.t like x.tkey || '%')
     or (char_length(k.t) >= 4 and x.tkey like k.t || '%'))
  order by (x.tkey = k.t) desc,
           (k.a <> '' and char_length(k.a) >= 2 and lower(regexp_replace(coalesce(x.author, ''), '[^[:alnum:]가-힣]', '', 'g')) like '%' || left(k.a, 6) || '%') desc,
           x.level
  limit 1
$$;
revoke all on function private.grad_match(uuid, text, text) from public, anon, authenticated;

-- 현황: 지정도서 목록은 200권 이하(수업이 직접 정한 짧은 목록)일 때만 싣고, 아니면 권수만
create or replace function public.grad_status(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); gr public.groups; t boolean; nb int;
begin
  if me is null or not public.is_group_member(p_group) then raise exception '수업에 참여한 사람만 볼 수 있어요'; end if;
  select * into gr from public.groups where id = p_group;
  t := public.is_group_teacher(p_group);
  select count(*) into nb from private.grad_books_of(p_group);
  return jsonb_build_object(
    'on', gr.grad_on, 'need', gr.grad_need, 'designated_min', gr.grad_designated, 'chars', gr.grad_chars, 'teacher', t,
    'books_n', nb,
    'books_levels', coalesce((select jsonb_object_agg(level, n) from (select level, count(*) n from private.grad_books_of(p_group) group by level) s), '{}'),
    'books', case when nb <= 200 then coalesce((select jsonb_agg(jsonb_build_object('level', level, 'title', title, 'author', author, 'sample', sample) order by level, title) from private.grad_books_of(p_group)), '[]') else '[]' end,
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'user_id', i.user_id, 'kind', i.kind, 'isbn', i.isbn, 'title', i.title, 'author', i.author,
        'body', case when t or i.user_id = me then i.body end, 'chars', i.chars, 'km', i.km, 'designated', i.designated, 'level', i.level,
        'status', i.status, 'note', i.note, 'created_at', i.created_at, 'decided_at', i.decided_at) order by i.created_at desc)
      from public.grad_items i where i.group_id = p_group and (t or i.user_id = me)), '[]'),
    'mine', private.grad_sum(p_group, me),
    'students', case when t then coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nick', p.nick) || private.grad_sum(p_group, m.user_id) order by p.nick)
      from public.group_members m left join public.profiles p on p.id = m.user_id where m.group_id = p_group and m.role <> 'teacher'), '[]') end);
end $$;

-- 지정도서 찾기 (단계 · 제목 · 지은이 · 영역)
create or replace function public.grad_books_find(p_group uuid, p_q text default '', p_level int default null, p_limit int default 60) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare q text := private.grad_norm(p_q); qa text := lower(trim(coalesce(p_q, '')));
begin
  if auth.uid() is null or not public.is_group_member(p_group) then raise exception '수업에 참여한 사람만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('level', level, 'title', title, 'author', author, 'publisher', publisher, 'area', area, 'pages', pages, 'readers', readers))
    from (select * from private.grad_books_of(p_group) x
          where (p_level is null or x.level = p_level)
            and (qa = '' or x.tkey like '%' || q || '%' or lower(coalesce(x.author, '')) like '%' || qa || '%' or lower(coalesce(x.area, '')) = qa)
          order by (q <> '' and x.tkey like q || '%') desc, x.readers desc nulls last, x.level, x.title
          limit greatest(1, least(200, coalesce(p_limit, 60)))) s), '[]');
end $$;

-- 여러 제목을 한 번에 지정도서인지 맞춰 봐요 (서평 고르기 화면용)
create or replace function public.grad_books_match(p_group uuid, p_titles text[], p_authors text[] default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare res jsonb := '[]'; b public.grad_books; i int;
begin
  if auth.uid() is null or not public.is_group_member(p_group) then raise exception '수업에 참여한 사람만 볼 수 있어요'; end if;
  for i in 1 .. least(coalesce(array_length(p_titles, 1), 0), 300) loop
    b := private.grad_match(p_group, p_titles[i], p_authors[i]);
    res := res || jsonb_build_array(case when b.id is null then null else jsonb_build_object('level', b.level, 'title', b.title) end);
  end loop;
  return res;
end $$;
revoke all on function public.grad_books_find(uuid, text, int, int), public.grad_books_match(uuid, text[], text[]) from public, anon;
grant execute on function public.grad_books_find(uuid, text, int, int), public.grad_books_match(uuid, text[], text[]) to authenticated;

-- 서평 제출: 지정도서 맞추기를 grad_match로 (지은이도 봐요)
create or replace function public.grad_submit(p_group uuid, p_isbn text, p_title text, p_author text, p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); gr public.groups; n int; b public.grad_books; plain text; v_id uuid;
begin
  if me is null or not public.is_group_member(p_group) then raise exception '수업에 참여한 사람만 낼 수 있어요'; end if;
  select * into gr from public.groups where id = p_group;
  if not gr.grad_on then raise exception '이 수업은 졸업 독서를 받지 않아요'; end if;
  plain := regexp_replace(regexp_replace(coalesce(p_body, ''), '<[^>]*>', '', 'g'), '&nbsp;', ' ', 'g');
  n := char_length(regexp_replace(plain, '[\r\n]', '', 'g'));
  if n < gr.grad_chars then raise exception '서평은 % 자 이상이어야 해요 (지금 % 자)', gr.grad_chars, n; end if;
  if coalesce(trim(p_title), '') = '' then raise exception '책을 골라 주세요'; end if;
  b := private.grad_match(p_group, p_title, p_author);
  if exists (select 1 from public.grad_items where group_id = p_group and user_id = me and kind = 'review'
             and (isbn = nullif(p_isbn, '') or private.grad_norm(title) = private.grad_norm(p_title)) and status <> 'reject') then
    raise exception '이미 낸 책이에요';
  end if;
  delete from public.grad_items where group_id = p_group and user_id = me and kind = 'review' and status = 'reject'
    and (isbn = nullif(p_isbn, '') or private.grad_norm(title) = private.grad_norm(p_title));   -- 반려된 책은 다시 낼 수 있어요
  insert into public.grad_items (group_id, user_id, kind, isbn, title, author, body, chars, designated, level)
    values (p_group, me, 'review', nullif(p_isbn, ''), left(p_title, 200), left(p_author, 80), left(plain, 20000), n, b.id is not null, b.level)
    returning grad_items.id into v_id;
  return jsonb_build_object('id', v_id, 'designated', b.id is not null, 'level', b.level, 'chars', n);
end $$;
