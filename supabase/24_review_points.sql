-- 24. 독후감 쓰면 500P (2026년 12월 12일 ~ 2027년 1월 31일, 한국 시간)
-- 조건: 전체 공개로 발행 · 본문 200자 이상(공백·태그 빼고) · 같은 책은 한 번 · 하루 1편 · 기간 중 20편(10,000P)까지
-- 새로 발행한 글만 쳐요: 서버에 새로 올라온 글이거나, 임시저장 → 발행으로 바뀐 글. 이미 발행한 글을 고치는 것은 치지 않아요.
-- 시간은 글에 적힌 작성 시각(기기가 보냄)이 아니라 서버 시각으로 판단해요.

drop index if exists public.points_once;
create unique index points_once on public.points (user_id, kind, ref) where kind in ('buyback', 'refund', 'use', 'invite', 'review') and ref is not null;

create or replace function private.review_reward() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare isbn text; len int; day0 timestamptz;
begin
  if new.status <> 'pub' or new.vis <> 'all' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'pub' then return new; end if;
  if now() < '2026-12-12 00:00+09' or now() >= '2027-02-01 00:00+09' then return new; end if;
  if coalesce((select is_official from public.profiles where id = new.user_id), false) then return new; end if;
  isbn := nullif(trim(coalesce(new.data->>'isbn', '')), '');
  if isbn is null then return new; end if;
  len := char_length(regexp_replace(regexp_replace(coalesce(new.data->>'body', ''), '<[^>]*>', '', 'g'), '(\s|&nbsp;)+', '', 'g'));
  if len < 200 then return new; end if;
  if exists (select 1 from public.points where user_id = new.user_id and kind = 'review' and ref = 'isbn:' || isbn) then return new; end if;
  day0 := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  if exists (select 1 from public.points where user_id = new.user_id and kind = 'review' and created_at >= day0) then return new; end if;
  if (select count(*) from public.points where user_id = new.user_id and kind = 'review' and created_at >= '2026-12-12 00:00+09') >= 20 then return new; end if;
  insert into public.points (user_id, delta, kind, label, ref)
    values (new.user_id, 500, 'review', '독후감 · 『' || left(coalesce(new.data->'book'->>'title', new.data->>'title', '책'), 50) || '』', 'isbn:' || isbn)
    on conflict do nothing;
  return new;
end $$;
revoke all on function private.review_reward() from public, anon, authenticated;
drop trigger if exists review_reward on public.reviews;
create trigger review_reward after insert or update of status, vis on public.reviews for each row execute function private.review_reward();

-- 포인트 · 초대 기록은 RLS로 내 것만 읽을 수 있어요 (22 · 23에서 읽기 권한을 빠뜨렸어요)
grant select on public.points, public.invites to authenticated;
revoke truncate, references, trigger on public.points, public.invites from anon, authenticated;
