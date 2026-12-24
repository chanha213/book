-- 57. 작가 소개 캐시: 서버(author 함수)가 위키백과 · 위키데이터에서 찾은 결과를 저장해요
--     폰에서 위키백과를 직접 부르면 막히거나(요청 제한) 느려서, 작가마다 한 번만 서버가 찾아 둬요.
--     있으면 30일, 없으면 7일 뒤 다시 찾아요. 누구나 읽을 수 있고, 쓰기는 service role(함수)만.
create table if not exists public.author_wiki (
  key text primary key,          -- 띄어쓰기를 뺀 이름 (소문자)
  name text not null,
  data jsonb,                    -- { bio, img, url, info } · 못 찾았으면 null
  checked_at timestamptz not null default now()
);
alter table public.author_wiki enable row level security;
drop policy if exists author_wiki_read on public.author_wiki;
create policy author_wiki_read on public.author_wiki for select using (true);
grant select on public.author_wiki to anon, authenticated;
grant select, insert, update on public.author_wiki to service_role;
