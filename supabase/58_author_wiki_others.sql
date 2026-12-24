-- 작가 소개 캐시에 「이름이 같은 다른 작가」 묶음을 같이 저장해요 (functions/author)
-- key는 이제 「이름|처음 본 책」이라, 같은 이름이라도 어떤 책에서 들어왔는지에 따라 따로 저장돼요
alter table public.author_wiki add column if not exists others jsonb;
