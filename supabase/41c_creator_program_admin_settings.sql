-- 41c. (GPT가 서버에 직접 적용 · 20261213235232 creator_program_admin_settings) 크리에이터 운영 기준(초대 인정 책 수 · 협찬 포인트)

create table if not exists public.creator_program_settings (
  id boolean primary key default true check (id),
  invite_books_required integer not null default 3 check(invite_books_required between 1 and 100),
  sponsor_points integer not null default 300 check(sponsor_points between 0 and 1000000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.creator_program_settings(id) values(true) on conflict(id) do nothing;
alter table public.creator_program_settings enable row level security;
revoke all on public.creator_program_settings from anon, authenticated;

create or replace function public.creator_program_admin_get()
returns jsonb language plpgsql stable security definer
set search_path=public,private,pg_temp as $$
begin
 if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
 return (select jsonb_build_object('invite_books_required',invite_books_required,'sponsor_points',sponsor_points,'updated_at',updated_at) from public.creator_program_settings where id=true);
end $$;

create or replace function public.creator_program_admin_set(p_invite_books integer,p_sponsor_points integer)
returns jsonb language plpgsql security definer
set search_path=public,private,pg_temp as $$
begin
 if not private.game_is_admin() then raise exception '운영자만 이용할 수 있어요'; end if;
 if p_invite_books not between 1 and 100 then raise exception '초대 기준은 1~100권으로 입력해 주세요'; end if;
 if p_sponsor_points not between 0 and 1000000 then raise exception '협찬 포인트는 0~1,000,000P로 입력해 주세요'; end if;
 update public.creator_program_settings set invite_books_required=p_invite_books,sponsor_points=p_sponsor_points,updated_at=now(),updated_by=auth.uid() where id=true;
 return public.creator_program_admin_get();
end $$;
revoke all on function public.creator_program_admin_get() from public,anon;
revoke all on function public.creator_program_admin_set(integer,integer) from public,anon;
grant execute on function public.creator_program_admin_get() to authenticated;
grant execute on function public.creator_program_admin_set(integer,integer) to authenticated;
