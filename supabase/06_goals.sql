-- 꽂다 · 6단계: 독서 목표 · 연속 출석
-- SQL Editor에 이 파일 전체를 붙여넣고 Run 하세요. 여러 번 실행해도 괜찮아요.
-- 목표 계획, 출석 기록, 받은 책갈피를 계정에 저장해서 다른 기기에서도 이어 쓸 수 있게 해요.
-- (실행 전에도 앱은 동작해요. 그때는 이 기기에만 저장돼요.)

create table if not exists public.user_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_state enable row level security;
drop policy if exists "state own" on public.user_state;
create policy "state own" on public.user_state for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.user_state from anon;
grant select, insert, update, delete on public.user_state to authenticated;
