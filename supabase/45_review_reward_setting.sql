-- 45. 공개 독서록 보상(책 한 권당 포인트 · 최소 글자 수)을 운영자 화면에서 바꿀 수 있게
--     기본값은 지금과 같아요: 500P · 200자 이상 (띄어쓰기 · 태그 빼고)
--     바꾼 값은 저장한 뒤 새로 올라오는 독서록부터 적용돼요. 이미 받은 포인트는 그대로예요.

alter table public.creator_program_settings
  add column if not exists review_points integer not null default 500 check (review_points between 0 and 100000),
  add column if not exists review_min_chars integer not null default 200 check (review_min_chars between 50 and 5000);

create or replace function private.review_reward()
returns trigger language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare isbn text; len integer; pts integer; need integer;
begin
  if new.status <> 'pub' or new.vis <> 'all' then return new; end if;
  if tg_op='UPDATE' and old.status='pub' and old.vis='all' then return new; end if;
  if coalesce((select is_official from public.profiles where id=new.user_id),false) then return new; end if;
  isbn:=nullif(trim(coalesce(new.data->>'isbn','')),'');
  if isbn is null then return new; end if;
  select coalesce(review_points,500), coalesce(review_min_chars,200) into pts, need from public.creator_program_settings where id=true;
  pts:=coalesce(pts,500); need:=coalesce(need,200);
  if pts<=0 then return new; end if;
  len:=char_length(regexp_replace(regexp_replace(coalesce(new.data->>'body',''),'<[^>]*>','','g'),'([[:space:]]|&nbsp;)+','','g'));
  if len<need then return new; end if;
  perform pg_advisory_xact_lock(hashtext('review-reward:'||new.user_id::text));
  if exists(select 1 from public.points where user_id=new.user_id and kind='review' and ref='isbn:'||isbn) then return new; end if;
  insert into public.points(user_id,delta,kind,label,ref)
  values(new.user_id,pts,'review','독후감 · 『'||left(coalesce(new.data->'book'->>'title',new.data->>'title','책'),50)||'』','isbn:'||isbn)
  on conflict do nothing;
  return new;
end $$;

-- 누구나 볼 수 있는 현재 기준 (안내 문구 · 초대 문구에 써요)
create or replace function public.review_reward_info()
returns jsonb language sql stable security definer
set search_path=public,private,pg_temp as $$
  select coalesce((select jsonb_build_object('points',review_points,'min_chars',review_min_chars) from public.creator_program_settings where id=true),
                  jsonb_build_object('points',500,'min_chars',200))
$$;
revoke all on function public.review_reward_info() from public;
grant execute on function public.review_reward_info() to anon, authenticated;

create or replace function public.creator_program_admin_get()
returns jsonb language plpgsql stable security definer
set search_path=public,private,pg_temp as $$
begin
 if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
 return (select jsonb_build_object('invite_books_required',invite_books_required,'sponsor_points',sponsor_points,
   'review_points',review_points,'review_min_chars',review_min_chars,'updated_at',updated_at) from public.creator_program_settings where id=true);
end $$;

create or replace function public.review_reward_admin_set(p_points integer, p_min_chars integer)
returns jsonb language plpgsql security definer
set search_path=public,private,pg_temp as $$
begin
 if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
 if p_points is null or p_points not between 0 and 100000 then raise exception '독서록 포인트는 0~100,000P로 입력해 주세요'; end if;
 if p_min_chars is null or p_min_chars not between 50 and 5000 then raise exception '최소 글자 수는 50~5,000자로 입력해 주세요'; end if;
 update public.creator_program_settings set review_points=p_points, review_min_chars=p_min_chars, updated_at=now(), updated_by=auth.uid() where id=true;
 return public.creator_program_admin_get();
end $$;
revoke all on function public.review_reward_admin_set(integer,integer) from public, anon;
grant execute on function public.review_reward_admin_set(integer,integer) to authenticated;
