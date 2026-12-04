-- Apply after question-bank.sql. Existing published banks remain readable.
begin;

alter table public.challenge_question_bank
  add column if not exists assignments jsonb not null default '{}'::jsonb
    check (jsonb_typeof(assignments) = 'object'),
  add column if not exists revision uuid not null default gen_random_uuid(),
  add column if not exists question_revision uuid;

-- Only database operators can grant or revoke membership in this role.
create table if not exists public.challenge_question_maintainers (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.challenge_question_maintainers enable row level security;
revoke all on table public.challenge_question_maintainers from public, anon, authenticated;

-- A database operator registers stable IDs and bundled defaults from users.json.
create table if not exists public.challenge_question_players (
  player_id text primary key check (player_id ~ '^[A-Za-z0-9_-]+$'),
  default_version text not null check (default_version ~ '^[A-Za-z0-9_-]+$')
);
alter table public.challenge_question_players enable row level security;
revoke all on table public.challenge_question_players from public, anon, authenticated;

create or replace function public.challenge_validate_question_pool(
  pool jsonb, pool_name text, school boolean default false
) returns void
language plpgsql
set search_path = ''
as $$
declare
  entry jsonb;
  answer jsonb;
  options jsonb;
begin
  if jsonb_typeof(pool) is distinct from 'array' then
    raise exception 'Missing or invalid question pool: %', pool_name using errcode = '22023';
  end if;
  if not school and jsonb_array_length(pool) = 0 then
    raise exception 'Question pool is empty: %', pool_name using errcode = '22023';
  end if;
  for entry in select value from jsonb_array_elements(pool) loop
    if school then
      answer := entry -> 'ans';
      if jsonb_typeof(entry -> 'prompt') is distinct from 'string' or
         (jsonb_typeof(answer) is distinct from 'number' and
          not coalesce(answer in ('"<"'::jsonb, '">"'::jsonb, '"="'::jsonb), false)) then
        raise exception 'Invalid school question: %', pool_name using errcode = '22023';
      end if;
    else
      answer := entry -> 'correctAnswerIndex';
      options := entry -> 'options';
      if jsonb_typeof(entry -> 'question') is distinct from 'string' or
         jsonb_typeof(answer) is distinct from 'number' or
         jsonb_typeof(options) is distinct from 'array' then
        raise exception 'Invalid multiple-choice question: %', pool_name using errcode = '22023';
      end if;
      if jsonb_array_length(options) < 2 or
         answer::numeric <> trunc(answer::numeric) or
         answer::numeric < 0 or answer::numeric >= jsonb_array_length(options) or
         exists (select from jsonb_array_elements(options) where jsonb_typeof(value) <> 'string') then
        raise exception 'Invalid multiple-choice options or answer: %', pool_name using errcode = '22023';
      end if;
    end if;
  end loop;
end;
$$;

create or replace function public.challenge_validate_question_bank(bank jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  topics text[] := array['de', 'en', 'lang', 'learn', 'history', 'latin', 'spanish', 'etiquette', 'sach'];
  money_levels text[] := array['beginner', 'easy', 'half', 'pro'];
  businesses text[] := array['hotdog', 'schreiner', 'pflege', 'hotel'];
  name text;
  level integer;
  version record;
  entry record;
  branch record;
begin
  if (bank -> 'schemaVersion') is distinct from '1'::jsonb or
     jsonb_typeof(bank -> 'versions') is distinct from 'object' or
     bank -> 'versions' = '{}'::jsonb then
    raise exception 'Unsupported question bank schema or missing versions' using errcode = '22023';
  end if;

  foreach name in array topics loop
    perform public.challenge_validate_question_pool(bank #> array['topics', name], name);
  end loop;
  foreach name in array money_levels loop
    perform public.challenge_validate_question_pool(bank #> array['moneyJourney', name], name);
  end loop;
  foreach name in array businesses loop
    if jsonb_typeof(bank #> array['millionMission', 'businesses', name, 'name']) is distinct from 'string' then
      raise exception 'Invalid Million Mission business: %', name using errcode = '22023';
    end if;
    for level in 0..3 loop
      perform public.challenge_validate_question_pool(
        bank #> array['millionMission', 'levels', level::text, name], name
      );
    end loop;
  end loop;
  perform public.challenge_validate_question_pool(bank -> 'school', 'school', true);
  perform public.challenge_validate_question_pool(bank -> 'bike', 'bike');

  -- Overrides replace whole pools. Missing paths inherit their shared pools.
  for version in select * from jsonb_each(bank -> 'versions') loop
    if version.key !~ '^[A-Za-z0-9_-]+$' or jsonb_typeof(version.value) <> 'object' then
      raise exception 'Invalid question version: %', version.key using errcode = '22023';
    end if;
    for entry in select * from jsonb_each(version.value) loop
      case entry.key
        when 'school' then
          perform public.challenge_validate_question_pool(entry.value, 'school', true);
        when 'bike' then
          perform public.challenge_validate_question_pool(entry.value, 'bike');
        when 'topics', 'moneyJourney' then
          for branch in select * from jsonb_each(entry.value) loop
            if not (branch.key = any(case when entry.key = 'topics' then topics else money_levels end)) then
              raise exception 'Unknown pool: %.%', entry.key, branch.key using errcode = '22023';
            end if;
            perform public.challenge_validate_question_pool(branch.value, branch.key);
          end loop;
        when 'millionMission' then
          if jsonb_typeof(entry.value -> 'levels') is distinct from 'object' or
             entry.value - 'levels' <> '{}'::jsonb then
            raise exception 'Invalid Million Mission overrides' using errcode = '22023';
          end if;
          for branch in select * from jsonb_each(entry.value -> 'levels') loop
            if branch.key !~ '^[0-3]$' then
              raise exception 'Unknown Million Mission level: %', branch.key using errcode = '22023';
            end if;
            for name in select jsonb_object_keys(branch.value) loop
              if not (name = any(businesses)) then
                raise exception 'Unknown Million Mission business: %', name using errcode = '22023';
              end if;
              perform public.challenge_validate_question_pool(branch.value -> name, name);
            end loop;
          end loop;
        else
          raise exception 'Unknown override: %', entry.key using errcode = '22023';
      end case;
    end loop;
  end loop;
end;
$$;

revoke all on function public.challenge_validate_question_pool(jsonb, text, boolean) from public, anon, authenticated;
revoke all on function public.challenge_validate_question_bank(jsonb) from public, anon, authenticated;

-- The editor sends a complete publication and the revision it loaded. A
-- concurrent update makes the request fail instead of overwriting newer work.
create or replace function public.publish_challenge_questions(
  expected_revision uuid,
  new_questions jsonb,
  new_assignments jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  published_revision uuid;
begin
  if not exists (
    select from public.challenge_question_maintainers where user_id = auth.uid()
  ) then
    raise insufficient_privilege using message = 'Question maintainer role required';
  end if;

  perform public.challenge_validate_question_bank(new_questions);
  if jsonb_typeof(new_assignments) is distinct from 'object' then
    raise exception 'Assignments must map player IDs to version names' using errcode = '22023';
  end if;
  if exists (
    select from jsonb_each(new_assignments) as assignment(player_id, version)
    where not exists (
      select from public.challenge_question_players as player
      where player.player_id = assignment.player_id
    )
       or jsonb_typeof(version) <> 'string'
       or not ((new_questions -> 'versions') ? (version #>> '{}'))
  ) then
    raise exception 'Invalid player ID or unknown assigned version' using errcode = '22023';
  end if;
  if exists (
    select from public.challenge_question_players as player
    where not ((new_questions -> 'versions') ?
      coalesce(new_assignments ->> player.player_id, player.default_version))
  ) then
    raise exception 'Every registered player must resolve to a question version' using errcode = '22023';
  end if;

  if expected_revision is null then
    insert into public.challenge_question_bank (id, questions, assignments, question_revision)
    values ('current', new_questions, new_assignments, gen_random_uuid())
    on conflict (id) do nothing
    returning revision into published_revision;
  else
    update public.challenge_question_bank
    set questions = new_questions,
        assignments = new_assignments,
        revision = gen_random_uuid(),
        question_revision = case when questions is distinct from new_questions
          then gen_random_uuid() else question_revision end
    where id = 'current' and revision = expected_revision
    returning revision into published_revision;
  end if;

  if published_revision is null then
    raise sqlstate 'PT409' using message = 'Question bank changed. Reload before publishing.';
  end if;
  return published_revision;
end;
$$;

revoke all on function public.publish_challenge_questions(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.publish_challenge_questions(uuid, jsonb, jsonb) to authenticated;

commit;
