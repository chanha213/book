-- 48. 신고 · 차단 · 운영자 숨김 (구글 Play · 앱스토어 사용자 콘텐츠 정책)
--     · 누구나 독후감 · 댓글 · 중고 글 · 사용자를 신고할 수 있어요 (하루 20건, 같은 대상은 한 번)
--     · 차단하면 서로의 독후감 · 댓글 · 중고 글이 안 보여요 (서버에서 거름)
--     · 운영자가 숨기면 글쓴이 말고는 안 보여요. 댓글은 지워요

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('review', 'comment', 'listing', 'user')),
  ref text not null,                       -- review: 글 id · comment: 댓글 id · listing: 글 id · user: 사용자 id
  target_user uuid references auth.users(id) on delete cascade,
  reason text not null check (reason in ('spam', 'abuse', 'sexual', 'privacy', 'fraud', 'etc')),
  detail text check (detail is null or char_length(detail) <= 500),
  snapshot text,                           -- 신고 당시 내용 (지워져도 판단할 수 있게, 500자)
  status text not null default 'open' check (status in ('open', 'hidden', 'dismissed')),
  handled_by uuid references auth.users(id),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists reports_once on public.reports (reporter, kind, ref) where status = 'open';
create index if not exists reports_open on public.reports (status, created_at desc);

create table if not exists public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

create table if not exists private.mod_hidden (
  kind text not null check (kind in ('review', 'listing')),
  owner uuid not null,
  ref text not null,
  report_id uuid,
  created_at timestamptz not null default now(),
  primary key (kind, owner, ref)
);

alter table public.reports enable row level security;
alter table public.blocks enable row level security;
revoke all on public.reports, public.blocks from anon, authenticated;   -- 함수로만

-- 보이는지: 운영자가 숨긴 글은 글쓴이만, 차단한 · 나를 차단한 사람 글은 안 보여요
create or replace function public.mod_visible(p_kind text, p_owner uuid, p_ref text) returns boolean
language sql stable security definer set search_path = public, private, pg_temp as $$
  select p_owner = auth.uid() or private.game_is_admin()
    or (not exists (select 1 from private.mod_hidden h where h.kind = p_kind and h.owner = p_owner and h.ref = p_ref)
        and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p_owner) or (b.blocker = p_owner and b.blocked = auth.uid())))
$$;
create or replace function public.not_blocked(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select p_user = auth.uid() or auth.uid() is null
    or not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = p_user) or (b.blocker = p_user and b.blocked = auth.uid()))
$$;
grant execute on function public.mod_visible(text, uuid, text), public.not_blocked(uuid) to anon, authenticated;   -- 정책에서 써요 (참 · 거짓만 돌려줘요)

drop policy if exists "reviews moderation" on public.reviews;
create policy "reviews moderation" on public.reviews as restrictive for select to public using (public.mod_visible('review', user_id, id));
drop policy if exists "listings moderation" on public.listings;
create policy "listings moderation" on public.listings as restrictive for select to public using (public.mod_visible('listing', seller, id::text));
drop policy if exists "comments moderation" on public.review_comments;
create policy "comments moderation" on public.review_comments as restrictive for select to public using (public.not_blocked(user_id));

-- 신고하기
create or replace function public.report_content(p_kind text, p_ref text, p_user uuid, p_reason text, p_detail text default null, p_snapshot text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception '로그인하면 신고할 수 있어요'; end if;
  if p_user = me then raise exception '내 글은 신고할 수 없어요'; end if;
  if (select count(*) from public.reports where reporter = me and created_at > now() - interval '1 day') >= 20 then raise exception '오늘은 더 신고할 수 없어요. 내일 다시 해 주세요'; end if;
  insert into public.reports (reporter, kind, ref, target_user, reason, detail, snapshot)
    values (me, p_kind, left(p_ref, 120), p_user, p_reason, nullif(left(trim(coalesce(p_detail, '')), 500), ''), left(p_snapshot, 500))
    on conflict (reporter, kind, ref) where status = 'open' do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- 차단 · 차단 풀기 · 내 차단 목록
create or replace function public.block_user(p_user uuid, p_on boolean default true) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception '로그인하면 차단할 수 있어요'; end if;
  if p_user = auth.uid() then raise exception '나를 차단할 수는 없어요'; end if;
  if p_on then insert into public.blocks (blocker, blocked) values (auth.uid(), p_user) on conflict do nothing;
  else delete from public.blocks where blocker = auth.uid() and blocked = p_user; end if;
end $$;
create or replace function public.my_blocks() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('user_id', b.blocked, 'nick', p.nick, 'at', b.created_at) order by b.created_at desc), '[]')
  from public.blocks b left join public.profiles p on p.id = b.blocked where b.blocker = auth.uid()
$$;

-- 운영자: 신고 목록 · 처리 (hide: 글 숨김 · 댓글 지움 / dismiss: 문제없음)
create or replace function public.reports_admin_list(p_status text default 'open') returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  if not private.game_is_admin() then raise exception '운영자만 볼 수 있어요'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'ref', r.ref, 'target_user', r.target_user, 'target_nick', tp.nick,
      'reporter_nick', rp.nick, 'reason', r.reason, 'detail', r.detail, 'snapshot', r.snapshot, 'status', r.status, 'created_at', r.created_at,
      'same', (select count(*) from public.reports x where x.kind = r.kind and x.ref = r.ref)) order by r.created_at desc)
    from (select * from public.reports where status = coalesce(p_status, 'open') order by created_at desc limit 200) r
    left join public.profiles tp on tp.id = r.target_user left join public.profiles rp on rp.id = r.reporter), '[]');
end $$;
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
    end if;
    update public.reports set status = 'hidden', handled_by = auth.uid(), handled_at = now() where kind = r.kind and ref = r.ref and status = 'open';
  elsif p_action = 'dismiss' then
    update public.reports set status = 'dismissed', handled_by = auth.uid(), handled_at = now() where kind = r.kind and ref = r.ref and status = 'open';
  elsif p_action = 'unhide' then
    delete from private.mod_hidden where kind = r.kind and owner = r.target_user and ref = r.ref;
    update public.reports set status = 'dismissed', handled_by = auth.uid(), handled_at = now() where id = r.id;
  else raise exception '알 수 없는 처리예요'; end if;
end $$;

revoke all on function public.report_content(text, text, uuid, text, text, text), public.block_user(uuid, boolean), public.my_blocks(),
  public.reports_admin_list(text), public.report_decide(uuid, text) from public, anon;
grant execute on function public.report_content(text, text, uuid, text, text, text), public.block_user(uuid, boolean), public.my_blocks(),
  public.reports_admin_list(text), public.report_decide(uuid, text) to authenticated;
