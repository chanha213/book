-- 꽂다 · 14단계: 독서록 글자 수 기준(공백 포함 여부)과 붙여넣기 막기를 숙제마다 정해요
-- 13_groups.sql을 실행한 뒤, 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.

alter table public.assignments drop constraint if exists assignments_log_len_check;
alter table public.assignments add constraint assignments_log_len_check check (log_len between 0 and 5000);
alter table public.assignments add column if not exists log_space boolean not null default false;   -- true면 공백도 글자 수에 세요
alter table public.assignments add column if not exists no_paste boolean not null default true;     -- true면 독서록에 붙여넣기를 막아요
