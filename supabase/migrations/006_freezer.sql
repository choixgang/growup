-- 냉동실 큐브 재고. 다이어리(가정) 하나에 냉동실 하나 — 아기가 여럿이어도 같이 쓴다.
-- count 는 counted_at 시점에 센 개수. 그 뒤로 '먹였어요' 기록한 끼니만큼 앱이 빼서 보여준다.
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 실행하세요. (여러 번 실행해도 안전)

create table if not exists public.freezer_cubes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  count int not null default 0 check (count >= 0),
  counted_at timestamptz not null default now(),
  made_on date,
  updated_at timestamptz not null default now()
);
create index if not exists freezer_cubes_household on public.freezer_cubes (household_id);

alter table public.freezer_cubes enable row level security;

drop policy if exists "members manage freezer" on public.freezer_cubes;
create policy "members manage freezer" on public.freezer_cubes
  for all using (public.is_household_member(household_id)) with check (public.is_household_member(household_id));

do $$
begin
  begin alter publication supabase_realtime add table public.freezer_cubes; exception when duplicate_object then null; end;
end $$;
