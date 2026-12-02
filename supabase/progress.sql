create table public.challenge_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  profiles jsonb not null check (jsonb_typeof(profiles) = 'object')
);

alter table public.challenge_progress enable row level security;

revoke all on table public.challenge_progress from public, anon, authenticated;
grant select on table public.challenge_progress to authenticated;

create policy "Read own challenge progress"
  on public.challenge_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);
