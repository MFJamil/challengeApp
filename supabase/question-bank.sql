create table public.challenge_question_bank (
  id text primary key check (id = 'current'),
  questions jsonb not null check (jsonb_typeof(questions) = 'object')
);

alter table public.challenge_question_bank enable row level security;

revoke all on table public.challenge_question_bank from public, anon, authenticated;
grant select on table public.challenge_question_bank to anon, authenticated;

create policy "Read the published question bank"
  on public.challenge_question_bank
  for select
  to anon, authenticated
  using (id = 'current');
