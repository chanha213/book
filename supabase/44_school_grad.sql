-- ※ 아직 서버에 적용 전이에요 (운영자 확인 대기). 적용하면 이 줄을 지워요.
-- 44. 학교 졸업 독서 (1월 데모)
--   수업(groups.kind='class')에서 '졸업 독서'를 켜면:
--   · 학생은 서평(1,000자 이상, 공백 포함)을 제출하거나 리딩레이스 Km를 적어요 (1Km = 1권, 지정도서로 인정)
--   · 선생님은 학생별 현황을 보고 하나씩 인정 · 반려(사유)해요
--   · 졸업 기준: 인정 20권 이상 · 지정도서 10권 이상 · 자유도서는 인정 권수의 50% 이하만 (지정도서 수만큼만 세요)
--   · 지정도서: 리딩레이스 8~12단계 일부를 샘플로 (데모용, 학교 실제 목록으로 바꿔요)

alter table public.groups add column if not exists grad_on boolean not null default false;
alter table public.groups add column if not exists grad_need int not null default 20 check (grad_need between 1 and 200);
alter table public.groups add column if not exists grad_designated int not null default 10 check (grad_designated between 0 and 200);
alter table public.groups add column if not exists grad_chars int not null default 1000 check (grad_chars between 0 and 10000);

create table if not exists public.grad_books (
  id bigint generated always as identity primary key,
  group_id uuid references public.groups(id) on delete cascade,   -- null = 공용 샘플 목록
  level int not null check (level between 1 and 20),
  title text not null check (char_length(title) between 1 and 120),
  author text check (author is null or char_length(author) <= 80),
  isbn text,
  sample boolean not null default false
);
create unique index if not exists grad_books_uq on public.grad_books (coalesce(group_id, '00000000-0000-0000-0000-000000000000'::uuid), title);

create table if not exists public.grad_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('review', 'km')),
  isbn text, title text check (title is null or char_length(title) <= 200), author text,
  body text check (body is null or char_length(body) <= 20000),
  chars int not null default 0,
  km int check (km is null or km between 1 and 100),
  designated boolean not null default false,
  level int,
  status text not null default 'wait' check (status in ('wait', 'ok', 'reject')),
  note text check (note is null or char_length(note) <= 300),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create unique index if not exists grad_items_book_uq on public.grad_items (group_id, user_id, isbn) where kind = 'review' and isbn is not null;
create index if not exists grad_items_g on public.grad_items (group_id, user_id);

alter table public.grad_books enable row level security;
alter table public.grad_items enable row level security;
revoke all on public.grad_books, public.grad_items from anon, authenticated;   -- 함수로만

-- 데모 샘플 지정도서 (리딩레이스 8~12단계 일부 · 학교 목록으로 바꿔요)
insert into public.grad_books (group_id, level, title, author, sample) values
  (null, 8, '어린 왕자', '앙투안 드 생텍쥐페리', true), (null, 8, '아몬드', '손원평', true), (null, 8, '나미야 잡화점의 기적', '히가시노 게이고', true),
  (null, 9, '데미안', '헤르만 헤세', true), (null, 9, '동물농장', '조지 오웰', true), (null, 9, '호밀밭의 파수꾼', 'J. D. 샐린저', true),
  (null, 10, '소년이 온다', '한강', true), (null, 10, '앵무새 죽이기', '하퍼 리', true), (null, 10, '멋진 신세계', '올더스 헉슬리', true),
  (null, 11, '1984', '조지 오웰', true), (null, 11, '사피엔스', '유발 하라리', true), (null, 11, '정의란 무엇인가', '마이클 샌델', true),
  (null, 12, '죄와 벌', '표도르 도스토옙스키', true), (null, 12, '이기적 유전자', '리처드 도킨스', true), (null, 12, '코스모스', '칼 세이건', true)
on conflict do nothing;

create or replace function private.grad_norm(t text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select lower(regexp_replace(split_part(split_part(coalesce(t, ''), ':', 1), '(', 1), '[^[:alnum:]가-힣]', '', 'g'))
$$;

-- 이 수업의 지정도서 (수업 목록이 있으면 그것만, 없으면 공용 샘플)
create or replace function private.grad_books_of(g uuid) returns setof public.grad_books
language sql stable security definer set search_path = public, pg_temp as $$
  select * from public.grad_books b where b.group_id = g
  union all
  select * from public.grad_books b where b.group_id is null and not exists (select 1 from public.grad_books x where x.group_id = g)
$$;

-- 현황: 지정 = 지정도서 인정 + Km, 자유는 지정 수만큼만(50% 이하), 인정 = 지정 + min(자유, 지정)
create or replace function private.grad_sum(g uuid, u uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with s as (
    select coalesce(sum(case when status = 'ok' and kind = 'review' and designated then 1 when status = 'ok' and kind = 'km' then km else 0 end), 0)::int d,
           coalesce(sum(case when status = 'ok' and kind = 'review' and not designated then 1 else 0 end), 0)::int f,
           coalesce(sum(case when status = 'ok' and kind = 'km' then km else 0 end), 0)::int km,
           count(*) filter (where status = 'wait')::int w,
           count(*) filter (where status = 'reject')::int r
    from public.grad_items where group_id = g and user_id = u)
  select jsonb_build_object('designated', d, 'free', f, 'free_counted', least(f, d), 'km', km, 'wait', w, 'reject', r,
    'recognized', d + least(f, d),
    'passed', d + least(f, d) >= gr.grad_need and d >= gr.grad_designated)
  from s, public.groups gr where gr.id = g
$$;

create or replace function public.grad_status(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); gr public.groups; t boolean;
begin
  if me is null or not public.is_group_member(p_group) then raise exception '수업에 참여한 사람만 볼 수 있어요'; end if;
  select * into gr from public.groups where id = p_group;
  t := public.is_group_teacher(p_group);
  return jsonb_build_object(
    'on', gr.grad_on, 'need', gr.grad_need, 'designated_min', gr.grad_designated, 'chars', gr.grad_chars, 'teacher', t,
    'books', coalesce((select jsonb_agg(jsonb_build_object('level', level, 'title', title, 'author', author, 'sample', sample) order by level, title) from private.grad_books_of(p_group)), '[]'),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'user_id', i.user_id, 'kind', i.kind, 'isbn', i.isbn, 'title', i.title, 'author', i.author,
        'body', case when t or i.user_id = me then i.body end, 'chars', i.chars, 'km', i.km, 'designated', i.designated, 'level', i.level,
        'status', i.status, 'note', i.note, 'created_at', i.created_at, 'decided_at', i.decided_at) order by i.created_at desc)
      from public.grad_items i where i.group_id = p_group and (t or i.user_id = me)), '[]'),
    'mine', private.grad_sum(p_group, me),
    'students', case when t then coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nick', p.nick) || private.grad_sum(p_group, m.user_id) order by p.nick)
      from public.group_members m left join public.profiles p on p.id = m.user_id where m.group_id = p_group and m.role <> 'teacher'), '[]') end);
end $$;

-- 선생님: 졸업 독서 켜기 · 기준 바꾸기
create or replace function public.grad_setup(p_group uuid, p_on boolean, p_need int default 20, p_designated int default 10, p_chars int default 1000) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_group_teacher(p_group) then raise exception '선생님만 바꿀 수 있어요'; end if;
  update public.groups set grad_on = p_on, grad_need = greatest(1, least(200, coalesce(p_need, 20))),
    grad_designated = greatest(0, least(200, coalesce(p_designated, 10))), grad_chars = greatest(0, least(10000, coalesce(p_chars, 1000))) where id = p_group;
end $$;

-- 학생: 서평 제출 (1,000자 이상 · 같은 책 한 번 · 지정도서는 제목으로 알아봐요)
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
  select * into b from private.grad_books_of(p_group) x
    where private.grad_norm(p_title) = private.grad_norm(x.title) or (char_length(private.grad_norm(x.title)) >= 2 and private.grad_norm(p_title) like private.grad_norm(x.title) || '%')
    order by level limit 1;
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

-- 학생: 리딩레이스 Km 적기 (1Km = 1권, 선생님이 인정해야 세요)
create or replace function public.grad_km(p_group uuid, p_km int, p_note text default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); v_id uuid;
begin
  if me is null or not public.is_group_member(p_group) then raise exception '수업에 참여한 사람만 낼 수 있어요'; end if;
  if not (select grad_on from public.groups where id = p_group) then raise exception '이 수업은 졸업 독서를 받지 않아요'; end if;
  if p_km is null or p_km < 1 or p_km > 100 then raise exception 'Km는 1~100 사이로 적어 주세요'; end if;
  insert into public.grad_items (group_id, user_id, kind, km, title, designated)
    values (p_group, me, 'km', p_km, left(coalesce(nullif(trim(p_note), ''), '리딩레이스'), 200), true) returning grad_items.id into v_id;
  return v_id;
end $$;

-- 선생님: 인정 · 반려
create or replace function public.grad_decide(p_item uuid, p_ok boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare i public.grad_items;
begin
  select * into i from public.grad_items where id = p_item;
  if i.id is null or not public.is_group_teacher(i.group_id) then raise exception '선생님만 할 수 있어요'; end if;
  if not p_ok and coalesce(trim(p_note), '') = '' then raise exception '반려 사유를 적어 주세요'; end if;
  update public.grad_items set status = case when p_ok then 'ok' else 'reject' end, note = nullif(left(trim(coalesce(p_note, '')), 300), ''),
    decided_at = now(), decided_by = auth.uid() where id = p_item;
end $$;

-- 학생: 기다리는 제출은 거둘 수 있어요
create or replace function public.grad_withdraw(p_item uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.grad_items where id = p_item and user_id = auth.uid() and status = 'wait';
end $$;

revoke all on function public.grad_status(uuid), public.grad_setup(uuid, boolean, int, int, int), public.grad_submit(uuid, text, text, text, text),
  public.grad_km(uuid, int, text), public.grad_decide(uuid, boolean, text), public.grad_withdraw(uuid) from public, anon;
grant execute on function public.grad_status(uuid), public.grad_setup(uuid, boolean, int, int, int), public.grad_submit(uuid, text, text, text, text),
  public.grad_km(uuid, int, text), public.grad_decide(uuid, boolean, text), public.grad_withdraw(uuid) to authenticated;
revoke all on function private.grad_norm(text), private.grad_books_of(uuid), private.grad_sum(uuid, uuid) from public, anon, authenticated;
