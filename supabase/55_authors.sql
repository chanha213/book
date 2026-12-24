-- 55. 작가 프로필 · 작가의 글
--     · author_books: 작가 이름으로 쓴 책 찾기 (카카오, 50권까지)
--     · 작가 본인 확인: 회원이 신청하면 운영자가 확인하고 승인해요. 승인하면 이름 옆에 작가 배지도 붙어요
--     · 승인된 작가만 글을 쓰고, 로그인한 회원은 누구나 좋아요 · 답글을 남겨요
--     · 신고 · 차단 · 숨김은 48_moderation.sql과 같이 움직여요
-- 09 · 21 · 26 · 48번을 실행한 뒤, 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

create or replace function private.author_key(p text) returns text language sql immutable set search_path = pg_temp as $$
  select lower(regexp_replace(coalesce(p, ''), '\s', '', 'g'))
$$;

create table if not exists public.author_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  proof text not null check (char_length(proof) between 5 and 300),      -- 본인 확인용 (운영자만 봐요)
  status text not null default 'wait' check (status in ('wait', 'ok', 'reject')),
  created_at timestamptz not null default now(),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz
);
create unique index if not exists author_accounts_name on public.author_accounts (private.author_key(name)) where status = 'ok';   -- 한 이름에 확인된 작가는 한 명

create table if not exists public.author_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent uuid references public.author_posts(id) on delete cascade,      -- 있으면 답글
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists author_posts_user on public.author_posts (user_id, created_at desc) where parent is null;
create index if not exists author_posts_parent on public.author_posts (parent, created_at);

create table if not exists public.author_likes (
  post uuid not null references public.author_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (post, user_id)
);

alter table public.author_accounts enable row level security;
alter table public.author_posts enable row level security;
alter table public.author_likes enable row level security;
revoke all on public.author_accounts, public.author_posts, public.author_likes from public, anon, authenticated;   -- 함수로만

-- 보이는 글: 숨긴 글은 글쓴이와 운영자만, 차단한 사이는 서로 안 보여요. 작가 글은 승인된 작가 것만
create or replace function private.author_can_see(p public.author_posts) returns boolean
language sql stable security definer set search_path = public, private, pg_temp as $$
  select (not p.hidden or p.user_id = auth.uid() or private.game_is_admin()) and public.not_blocked(p.user_id)
    and (p.parent is not null or exists (select 1 from public.author_accounts a where a.user_id = p.user_id and a.status = 'ok'))
$$;
create or replace function private.author_post_json(p public.author_posts) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select jsonb_build_object('id', p.id, 'user_id', p.user_id, 'parent', p.parent, 'body', p.body, 'at', p.created_at, 'hidden', p.hidden,
    'author', (select a.name from public.author_accounts a where a.user_id = p.user_id and a.status = 'ok'),
    'nick', pr.nick, 'avatar', pr.avatar,
    'likes', (select count(*) from public.author_likes l where l.post = p.id),
    'liked', exists (select 1 from public.author_likes l where l.post = p.id and l.user_id = auth.uid()),
    'replies', (select count(*) from public.author_posts r where r.parent = p.id and private.author_can_see(r)))
  from (select 1) x left join public.profiles pr on pr.id = p.user_id
$$;

-- 작가 한 명: 확인된 작가 계정 · 내 신청 상태 · 글
create or replace function public.author_page(p_name text) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  with a as (select * from public.author_accounts where status = 'ok' and private.author_key(name) = private.author_key(p_name) and public.not_blocked(user_id))
  select jsonb_build_object(
    'author', (select jsonb_build_object('user_id', a.user_id, 'name', a.name, 'avatar', pr.avatar) from a left join public.profiles pr on pr.id = a.user_id),
    'mine', (select jsonb_build_object('name', m.name, 'status', m.status) from public.author_accounts m where m.user_id = auth.uid()),
    'posts', coalesce((select jsonb_agg(private.author_post_json(t.p) order by (t.p).created_at desc)
      from (select p from public.author_posts p join a on a.user_id = p.user_id where p.parent is null and private.author_can_see(p) order by p.created_at desc limit 50) t), '[]'))
$$;

-- 커뮤니티 '작가' 탭: 모든 작가의 새 글
create or replace function public.author_feed() returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce(jsonb_agg(private.author_post_json(t.p) order by (t.p).created_at desc), '[]')
  from (select p from public.author_posts p where p.parent is null and private.author_can_see(p) order by p.created_at desc limit 50) t
$$;
create or replace function public.author_replies(p_post uuid) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce(jsonb_agg(private.author_post_json(t.p) order by (t.p).created_at), '[]')
  from (select p from public.author_posts p where p.parent = p_post and private.author_can_see(p)
        and exists (select 1 from public.author_posts o where o.id = p_post and private.author_can_see(o)) order by p.created_at limit 200) t
$$;

create or replace function public.author_apply(p_name text, p_proof text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if auth.uid() is null then raise exception '로그인하면 신청할 수 있어요'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 40 then raise exception '작가 이름을 확인해 주세요'; end if;
  if char_length(trim(coalesce(p_proof, ''))) not between 5 and 300 then raise exception '본인인 걸 확인할 수 있는 내용을 5~300자로 적어 주세요'; end if;
  if exists (select 1 from public.author_accounts where user_id = auth.uid() and status = 'ok') then raise exception '이미 확인된 작가예요'; end if;
  insert into public.author_accounts (user_id, name, proof) values (auth.uid(), trim(p_name), trim(p_proof))
    on conflict (user_id) do update set name = excluded.name, proof = excluded.proof, status = 'wait', created_at = now(), decided_by = null, decided_at = null;
end $$;

-- 글쓰기 (p_parent가 있으면 답글)
create or replace function public.author_write(p_body text, p_parent uuid default null) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare me uuid := auth.uid(); o public.author_posts; r public.author_posts; b text := trim(coalesce(p_body, ''));
begin
  if me is null then raise exception '로그인하면 쓸 수 있어요'; end if;
  if char_length(b) not between 1 and 500 then raise exception '1~500자로 적어 주세요'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 55));   -- 한꺼번에 눌러도 하루 한도를 넘지 않게
  if p_parent is null then
    if not exists (select 1 from public.author_accounts where user_id = me and status = 'ok') then raise exception '확인된 작가만 글을 쓸 수 있어요'; end if;
    if (select count(*) from public.author_posts where user_id = me and parent is null and created_at > now() - interval '1 day') >= 30 then raise exception '오늘은 더 쓸 수 없어요. 내일 다시 써 주세요'; end if;
  else
    select * into o from public.author_posts where id = p_parent;
    if o.id is null or o.parent is not null or not private.author_can_see(o) then raise exception '지워졌거나 볼 수 없는 글이에요'; end if;
    if (select count(*) from public.author_posts where user_id = me and parent is not null and created_at > now() - interval '1 day') >= 100 then raise exception '오늘은 더 쓸 수 없어요. 내일 다시 써 주세요'; end if;
  end if;
  insert into public.author_posts (user_id, parent, body) values (me, p_parent, b) returning * into r;
  return private.author_post_json(r);
end $$;

-- 지우기: 내 글 · 내 답글, 그리고 작가는 자기 글에 달린 답글도
create or replace function public.author_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  delete from public.author_posts p where p.id = p_id and auth.uid() is not null
    and (p.user_id = auth.uid() or exists (select 1 from public.author_posts o where o.id = p.parent and o.user_id = auth.uid()));
  if not found then raise exception '내 글만 지울 수 있어요'; end if;
end $$;

create or replace function public.author_like(p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if auth.uid() is null then raise exception '로그인하면 좋아요를 누를 수 있어요'; end if;
  if not exists (select 1 from public.author_posts p where p.id = p_id and private.author_can_see(p)) then raise exception '지워졌거나 볼 수 없는 글이에요'; end if;
  if p_on then insert into public.author_likes (post, user_id) values (p_id, auth.uid()) on conflict do nothing;
  else delete from public.author_likes where post = p_id and user_id = auth.uid(); end if;
end $$;

-- 운영자: 작가 확인
create or replace function public.author_admin_list() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'name', a.name, 'nick', p.nick, 'proof', a.proof, 'status', a.status, 'at', a.created_at) order by a.status = 'wait' desc, a.created_at desc)
    from public.author_accounts a left join public.profiles p on p.id = a.user_id where a.status in ('wait', 'ok')), '[]');
end $$;
create or replace function public.author_decide(p_user uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a public.author_accounts;
begin
  if not private.game_is_admin() then raise exception '운영자만 할 수 있어요'; end if;
  select * into a from public.author_accounts where user_id = p_user for update;
  if a.user_id is null then raise exception '신청을 찾지 못했어요'; end if;
  if p_ok and exists (select 1 from public.author_accounts x where x.status = 'ok' and x.user_id <> p_user and private.author_key(x.name) = private.author_key(a.name)) then
    raise exception '같은 이름으로 확인된 작가가 이미 있어요'; end if;
  update public.author_accounts set status = case when p_ok then 'ok' else 'reject' end, decided_by = auth.uid(), decided_at = now() where user_id = p_user;
  if p_ok then update public.profiles set badge = 'author', badge_note = '작가' where id = p_user and badge is null;
  elsif a.status = 'ok' then update public.profiles set badge = null, badge_note = null where id = p_user and badge = 'author'; end if;
end $$;

-- 신고: 작가의 글 · 답글도 신고할 수 있게 (48번 함수에 author 종류만 더했어요)
alter table public.reports drop constraint if exists reports_kind_check;
alter table public.reports add constraint reports_kind_check check (kind in ('review', 'comment', 'listing', 'user', 'author'));
create or replace function public.report_decide(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r public.reports;
begin
  if not private.game_is_admin() then raise exception '운영자만 처리할 수 있어요'; end if;
  select * into r from public.reports where id = p_id; if r.id is null then raise exception '신고를 찾지 못했어요'; end if;
  if p_action = 'hide' then
    if r.kind in ('review', 'listing') then
      insert into private.mod_hidden (kind, owner, ref, report_id) values (r.kind, r.target_user, r.ref, r.id) on conflict do nothing;
    elsif r.kind = 'comment' then
      delete from public.review_comments where id::text = r.ref;
    elsif r.kind = 'author' then
      update public.author_posts set hidden = true where id::text = r.ref;
    end if;
    update public.reports set status = 'hidden', handled_by = auth.uid(), handled_at = now() where kind = r.kind and ref = r.ref and status = 'open';
  elsif p_action = 'dismiss' then
    update public.reports set status = 'dismissed', handled_by = auth.uid(), handled_at = now() where kind = r.kind and ref = r.ref and status = 'open';
  elsif p_action = 'unhide' then
    delete from private.mod_hidden where kind = r.kind and owner = r.target_user and ref = r.ref;
    if r.kind = 'author' then update public.author_posts set hidden = false where id::text = r.ref; end if;
    update public.reports set status = 'dismissed', handled_by = auth.uid(), handled_at = now() where id = r.id;
  else raise exception '알 수 없는 처리예요'; end if;
end $$;

-- 작가가 쓴 책 (카카오 저자 검색): documents 목록. 키가 없거나 너무 자주 부르면 null이라 앱이 book_search로 찾아요
create or replace function public.author_books(p_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
begin
  p_name := trim(coalesce(p_name, ''));
  if length(p_name) < 1 or length(p_name) > 40 then return null; end if;
  if not exists (select 1 from private.app_secrets where name = 'kakao_rest_key') then return null; end if;
  if not private.rate_ok('author', 60) then return null; end if;
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '8000');
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '12000');
  return private.kakao_get('/v3/search/book?target=person&size=50&query=' || extensions.urlencode(p_name))->'documents';
exception when others then return null;
end $$;

revoke all on function private.author_key(text), private.author_can_see(public.author_posts), private.author_post_json(public.author_posts) from public, anon, authenticated;
revoke all on function public.author_page(text), public.author_feed(), public.author_replies(uuid), public.author_books(text),
  public.author_apply(text, text), public.author_write(text, uuid), public.author_delete(uuid), public.author_like(uuid, boolean),
  public.author_admin_list(), public.author_decide(uuid, boolean) from public, anon, authenticated;
grant execute on function public.author_page(text), public.author_feed(), public.author_replies(uuid), public.author_books(text) to anon, authenticated;
grant execute on function public.author_apply(text, text), public.author_write(text, uuid), public.author_delete(uuid), public.author_like(uuid, boolean),
  public.author_admin_list(), public.author_decide(uuid, boolean) to authenticated;
