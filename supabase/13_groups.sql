-- 꽂다 · 13단계: 모임 · 수업 (숙제 · 질문 보드 · 독서록 첨삭)
-- 이 파일 전체를 SQL Editor에 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 모임(독서 모임)과 수업은 같은 구조예요. 만든 사람이 교사(모임장) 권한을 가져요.

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('class', 'club')),
  name text not null check (char_length(name) between 1 and 40),
  owner uuid not null references auth.users(id) on delete cascade default auth.uid(),
  code text not null unique,
  join_mode text not null default 'code' check (join_mode in ('code', 'open')),
  book jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('teacher', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  week int not null default 1,
  book jsonb not null,
  from_page int not null check (from_page >= 0),
  to_page int not null,
  due timestamptz not null,
  q_count int not null default 0 check (q_count between 0 and 5),
  log_len int not null default 0 check (log_len in (0, 300, 500)),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (to_page >= from_page)
);
create table if not exists public.assign_progress (
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page int not null default 0 check (page between 0 and 20000),
  updated_at timestamptz not null default now(),
  primary key (assignment_id, user_id)
);
create table if not exists public.group_questions (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups(id) on delete cascade,
  assignment_id uuid references public.assignments(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  page int,
  body text not null check (char_length(body) between 1 and 500),
  pinned boolean not null default false,
  answer text check (answer is null or char_length(answer) <= 500),
  created_at timestamptz not null default now()
);
create table if not exists public.question_votes (
  question_id bigint not null references public.group_questions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (question_id, user_id)
);
create table if not exists public.question_replies (
  id bigint generated always as identity primary key,
  question_id bigint not null references public.group_questions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create table if not exists public.reading_logs (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text check (title is null or char_length(title) <= 80),
  body text not null check (char_length(body) between 1 and 6000),
  status text not null default 'wait' check (status in ('wait', 'done', 'revise')),
  grade text,
  summary text check (summary is null or char_length(summary) <= 1000),
  notes jsonb not null default '[]'::jsonb,
  revision int not null default 1,
  submitted_at timestamptz not null default now(),
  returned_at timestamptz,
  unique (assignment_id, user_id)
);
create table if not exists public.group_nudges (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups(id) on delete cascade,
  assignment_id uuid references public.assignments(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  from_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('read', 'log')),
  created_at timestamptz not null default now()
);
create index if not exists assignments_group on public.assignments (group_id, created_at desc);
create index if not exists questions_assign on public.group_questions (assignment_id);
create index if not exists logs_assign on public.reading_logs (assignment_id);

-- 권한 확인 함수
create or replace function public.is_group_member(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = g and user_id = auth.uid());
$$;
create or replace function public.is_group_teacher(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = g and user_id = auth.uid() and role = 'teacher');
$$;
create or replace function public.assignment_group(a uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select group_id from public.assignments where id = a;
$$;
create or replace function public.question_group(q bigint) returns uuid
language sql stable security definer set search_path = public as $$
  select group_id from public.group_questions where id = q;
$$;
grant execute on function public.is_group_member(uuid), public.is_group_teacher(uuid), public.assignment_group(uuid), public.question_group(bigint) to authenticated;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.assignments enable row level security;
alter table public.assign_progress enable row level security;
alter table public.group_questions enable row level security;
alter table public.question_votes enable row level security;
alter table public.question_replies enable row level security;
alter table public.reading_logs enable row level security;
alter table public.group_nudges enable row level security;

drop policy if exists "groups read" on public.groups;
create policy "groups read" on public.groups for select to authenticated using (public.is_group_member(id) or join_mode = 'open');
drop policy if exists "groups edit" on public.groups;
create policy "groups edit" on public.groups for update to authenticated using (public.is_group_teacher(id)) with check (public.is_group_teacher(id));
drop policy if exists "groups delete" on public.groups;
create policy "groups delete" on public.groups for delete to authenticated using (owner = auth.uid());

drop policy if exists "members read" on public.group_members;
create policy "members read" on public.group_members for select to authenticated using (public.is_group_member(group_id));
drop policy if exists "members leave" on public.group_members;
create policy "members leave" on public.group_members for delete to authenticated
  using ((user_id = auth.uid() or public.is_group_teacher(group_id)) and user_id <> (select owner from public.groups g where g.id = group_id));

drop policy if exists "assign read" on public.assignments;
create policy "assign read" on public.assignments for select to authenticated using (public.is_group_member(group_id));
drop policy if exists "assign write" on public.assignments;
create policy "assign write" on public.assignments for all to authenticated using (public.is_group_teacher(group_id)) with check (public.is_group_teacher(group_id));

drop policy if exists "progress read" on public.assign_progress;
create policy "progress read" on public.assign_progress for select to authenticated using (public.is_group_member(public.assignment_group(assignment_id)));
drop policy if exists "progress own" on public.assign_progress;
create policy "progress own" on public.assign_progress for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_group_member(public.assignment_group(assignment_id)));

drop policy if exists "q read" on public.group_questions;
create policy "q read" on public.group_questions for select to authenticated using (public.is_group_member(group_id));
drop policy if exists "q add" on public.group_questions;
create policy "q add" on public.group_questions for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id) and ((not pinned and answer is null) or public.is_group_teacher(group_id)));
drop policy if exists "q teacher" on public.group_questions;
create policy "q teacher" on public.group_questions for update to authenticated using (public.is_group_teacher(group_id)) with check (public.is_group_teacher(group_id));
drop policy if exists "q delete" on public.group_questions;
create policy "q delete" on public.group_questions for delete to authenticated using (user_id = auth.uid() or public.is_group_teacher(group_id));

drop policy if exists "votes read" on public.question_votes;
create policy "votes read" on public.question_votes for select to authenticated using (public.is_group_member(public.question_group(question_id)));
drop policy if exists "votes own" on public.question_votes;
create policy "votes own" on public.question_votes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_group_member(public.question_group(question_id)));

drop policy if exists "replies read" on public.question_replies;
create policy "replies read" on public.question_replies for select to authenticated using (public.is_group_member(public.question_group(question_id)));
drop policy if exists "replies add" on public.question_replies;
create policy "replies add" on public.question_replies for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(public.question_group(question_id)));
drop policy if exists "replies delete" on public.question_replies;
create policy "replies delete" on public.question_replies for delete to authenticated
  using (user_id = auth.uid() or public.is_group_teacher(public.question_group(question_id)));

-- 독서록: 본인과 교사만 봐요. 학생은 제목·본문만, 교사는 첨삭(표시·도장·총평·상태)만 바꿀 수 있어요.
drop policy if exists "logs read" on public.reading_logs;
create policy "logs read" on public.reading_logs for select to authenticated using (user_id = auth.uid() or public.is_group_teacher(group_id));
drop policy if exists "logs add" on public.reading_logs;
create policy "logs add" on public.reading_logs for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id) and group_id = public.assignment_group(assignment_id)
    and status = 'wait' and grade is null and summary is null and notes = '[]'::jsonb and returned_at is null);
drop policy if exists "logs edit" on public.reading_logs;
create policy "logs edit" on public.reading_logs for update to authenticated
  using (user_id = auth.uid() or public.is_group_teacher(group_id)) with check (user_id = auth.uid() or public.is_group_teacher(group_id));

create or replace function public.reading_logs_guard() returns trigger language plpgsql as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if new.user_id <> old.user_id or new.group_id <> old.group_id or new.assignment_id <> old.assignment_id then
    raise exception '바꿀 수 없는 항목이에요';
  end if;
  if old.user_id = auth.uid() and not public.is_group_teacher(old.group_id) then
    -- 학생: 다시 낼 때만 본문을 바꿀 수 있고, 첨삭 내용은 못 바꿔요
    if new.grade is distinct from old.grade or new.summary is distinct from old.summary or new.notes is distinct from old.notes
       or new.returned_at is distinct from old.returned_at then raise exception '첨삭 내용은 선생님만 바꿀 수 있어요'; end if;
    if new.status <> 'wait' then raise exception '제출 상태만 바꿀 수 있어요'; end if;
    if old.status = 'done' then raise exception '첨삭이 끝난 독서록은 고칠 수 없어요'; end if;
    if old.status = 'revise' then   -- 고쳐서 다시 내면 지난 첨삭 표시는 위치가 안 맞으니 비워요 (도장·총평도 새로)
      new.revision := old.revision + 1; new.notes := '[]'::jsonb; new.grade := null; new.summary := null; new.returned_at := null;
    end if;
    new.submitted_at := now();
  elsif public.is_group_teacher(old.group_id) and old.user_id <> auth.uid() then
    if new.title is distinct from old.title or new.body is distinct from old.body or new.revision <> old.revision or new.submitted_at <> old.submitted_at then
      raise exception '학생 글은 고칠 수 없어요. 고침은 제안으로 남겨 주세요';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists reading_logs_guard on public.reading_logs;
create trigger reading_logs_guard before update on public.reading_logs for each row execute function public.reading_logs_guard();

drop policy if exists "nudges read" on public.group_nudges;
create policy "nudges read" on public.group_nudges for select to authenticated using (to_user = auth.uid() or public.is_group_teacher(group_id));
drop policy if exists "nudges add" on public.group_nudges;
create policy "nudges add" on public.group_nudges for insert to authenticated
  with check (from_user = auth.uid() and public.is_group_teacher(group_id));

-- 개설: 초대 코드를 만들고 나를 교사로 넣어요
create or replace function public.create_group(p_kind text, p_name text, p_join text, p_book jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid; c text;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if (select count(*) from public.groups where owner = auth.uid()) >= 20 then raise exception '모임·수업은 20개까지 만들 수 있어요'; end if;
  loop
    c := 'KK-' || lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from public.groups where code = c);
  end loop;
  insert into public.groups (kind, name, owner, code, join_mode, book)
    values (p_kind, trim(p_name), auth.uid(), c, coalesce(p_join, 'code'), p_book) returning id into g;
  insert into public.group_members (group_id, user_id, role) values (g, auth.uid(), 'teacher');
  return g;
end $$;
-- 참여: 초대 코드 또는 '누구나 찾아서' 모임
create or replace function public.join_group(p_code text, p_id uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  if p_id is not null then select id into g from public.groups where id = p_id and join_mode = 'open';
  else select id into g from public.groups where code = upper(trim(p_code)); end if;
  if g is null then raise exception '초대 코드를 다시 확인해 주세요'; end if;
  if (select count(*) from public.group_members where group_id = g) >= 200 then raise exception '정원이 가득 찼어요'; end if;
  insert into public.group_members (group_id, user_id, role) values (g, auth.uid(), 'member') on conflict do nothing;
  return g;
end $$;
-- 내 모임·수업 목록
create or replace function public.my_groups()
returns table (id uuid, kind text, name text, code text, join_mode text, book jsonb, owner uuid, role text, members int, owner_nick text, created_at timestamptz)
language sql stable set search_path = public as $$
  select g.id, g.kind, g.name, g.code, g.join_mode, g.book, g.owner, m.role,
    (select count(*)::int from public.group_members x where x.group_id = g.id),
    (select p.nick from public.profiles p where p.id = g.owner), g.created_at
  from public.groups g join public.group_members m on m.group_id = g.id and m.user_id = auth.uid()
  order by m.joined_at;
$$;
revoke all on function public.create_group(text, text, text, jsonb), public.join_group(text, uuid), public.my_groups() from public, anon;
grant execute on function public.create_group(text, text, text, jsonb), public.join_group(text, uuid), public.my_groups() to authenticated;

grant select, insert, update, delete on public.groups, public.group_members, public.assignments, public.assign_progress, public.group_questions,
  public.question_votes, public.question_replies, public.reading_logs, public.group_nudges to authenticated;
revoke all on public.groups, public.group_members, public.assignments, public.assign_progress, public.group_questions,
  public.question_votes, public.question_replies, public.reading_logs, public.group_nudges from anon;
