-- 46b. 리딩레이스 8~12단계 지정도서 2,313권 넣기 (별무리학교 목록 → 공용 목록 group_id null)
--      데이터: supabase/data/readingrace_8_12.json  {cols, rows}
--      배포된 사이트에서 pg_net으로 받아와 넣어요. 다시 돌려도 괜찮아요 (book_id 기준으로 덮어써요).

-- 1) 받아오기 (비동기 · 요청 번호가 나와요)
select net.http_get('https://kkotda.raphaintelligence.com/supabase/data/readingrace_8_12.json') as request_id;

-- 2) 몇 초 뒤, 위 요청 번호로 넣기 (아래 :rid 자리에 번호)
-- with r as (select content::jsonb j from net._http_response where id = :rid and status_code = 200)
-- insert into public.grad_books (group_id, level, title, author, publisher, area, subject, pages, readers, rr_id, tkey, sample)
-- select null, (e->>0)::int, e->>1, e->>2, e->>3, e->>4, e->>5, (e->>6)::int, (e->>7)::int, (e->>8)::int, private.grad_norm(e->>1), false
-- from r, jsonb_array_elements(r.j->'rows') e
-- on conflict (coalesce(group_id, '00000000-0000-0000-0000-000000000000'::uuid), rr_id) where rr_id is not null
-- do update set level = excluded.level, title = excluded.title, author = excluded.author, publisher = excluded.publisher,
--   area = excluded.area, subject = excluded.subject, pages = excluded.pages, readers = excluded.readers, tkey = excluded.tkey;
