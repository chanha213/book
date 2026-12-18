-- 41f. (GPT가 서버에 직접 적용 · 20261214000308 ongoing_reading_rewards_and_limit_display
--       + 20261214000712 fix_public_review_whitespace_validation)
--      공개 독서록 500P를 기간 없이: 전체 공개 · 200자 이상(띄어쓰기 · 태그 빼고) · 같은 책 1번 · 운영자 제외
--      내 포인트 사용 한도 조회(my_points_usage_limit)

create or replace function private.review_reward()
returns trigger language plpgsql security definer
set search_path=public,private,pg_temp as $$
declare isbn text; len integer;
begin
  if new.status <> 'pub' or new.vis <> 'all' then return new; end if;
  if tg_op='UPDATE' and old.status='pub' and old.vis='all' then return new; end if;
  if coalesce((select is_official from public.profiles where id=new.user_id),false) then return new; end if;
  isbn:=nullif(trim(coalesce(new.data->>'isbn','')),'');
  if isbn is null then return new; end if;
  len:=char_length(regexp_replace(regexp_replace(coalesce(new.data->>'body',''),'<[^>]*>','','g'),'([[:space:]]|&nbsp;)+','','g'));
  if len<200 then return new; end if;
  perform pg_advisory_xact_lock(hashtext('review-reward:'||new.user_id::text));
  if exists(select 1 from public.points where user_id=new.user_id and kind='review' and ref='isbn:'||isbn) then return new; end if;
  insert into public.points(user_id,delta,kind,label,ref)
  values(new.user_id,500,'review','독후감 · 『'||left(coalesce(new.data->'book'->>'title',new.data->>'title','책'),50)||'』','isbn:'||isbn)
  on conflict do nothing;
  return new;
end $$;

create or replace function public.my_points_usage_limit()
returns numeric language sql stable security definer
set search_path=public,private,pg_temp as $$
  select private.points_usage_limit(auth.uid())
$$;
revoke all on function public.my_points_usage_limit() from public,anon;
grant execute on function public.my_points_usage_limit() to authenticated;
