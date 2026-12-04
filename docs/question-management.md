# Question versions and maintainer publishing

The hosted app reads the published question bank and assignments from Supabase on
page load. Learners can read the publication. Authenticated accounts on the
question maintainer list can add, edit, or remove questions and assign versions to
registered player profiles through the publishing API. A future GUI can use
this API with the signed-in maintainer's access token.

## Set up the database

1. For a new installation, apply [question-bank.sql](../supabase/question-bank.sql)
   and seed the optional initial publication as described in the README. Apply
   [question-management.sql](../supabase/question-management.sql) after the base
   table exists. Existing publications are preserved by the migration.
2. Register the current player IDs and their bundled defaults in the Supabase
   SQL Editor. Generate the statement below from the repository root in
   PowerShell. Repeat it when adding a player or changing a bundled default.

   ```powershell
   @'
   const { users } = require('./bella-assets/data/users.json');
   const quote = value => "'" + value.replaceAll("'", "''") + "'";
   const values = users.map(user =>
     `(${quote(user.id)}, ${quote(user.questionVersion)})`).join(',\n');
   console.log(`insert into public.challenge_question_players (player_id, default_version)
   values ${values}
   on conflict (player_id) do update set default_version = excluded.default_version;`);
   '@ | node | Set-Clipboard
   ```

3. Create or choose a Supabase Auth account for the maintainer. A database
   operator grants access using that account's Auth user UUID. Removing the
   corresponding row revokes publish access.

   ```sql
   insert into public.challenge_question_maintainers (user_id)
   values ('AUTH-USER-UUID') on conflict do nothing;
   ```

Player IDs here refer to Challenge-Welt profiles such as `Bella`. Auth UUIDs
identify the accounts that can publish changes.

## Read, edit, and publish

```mermaid
sequenceDiagram
    actor Editor as Question maintainer
    participant API as Supabase
    participant App as Learner app
    Editor->>API: Read current questions, assignments, and revision
    Editor->>Editor: Edit version pools and player assignments
    Editor->>API: Publish with access token and expected revision
    API->>API: Check role, bank structure, assignments, and revision
    API-->>Editor: Return new revision or a conflict
    App->>API: Read publication on next page load
    API-->>App: Return questions and assignments together
```

1. Read `GET /rest/v1/challenge_question_bank?id=eq.current&select=id,questions,assignments,revision,question_revision`
   with the project's `apikey` header. Load
   [users.json](../bella-assets/data/users.json) for player labels and fallback
   assignments. Use [questions.json](../bella-assets/data/questions.json) as a
   starting point if the database has no publication.
2. Edit the working copy. A version is a key under `questions.versions`. An
   empty version uses only shared pools. To customize a pool, copy its shared
   array into the version at the same path and edit that array. Remove the
   override to inherit the shared pool again. Multiple-choice pools must contain
   at least one question with at least two options and a zero-based
   `correctAnswerIndex`. A version name can use letters, digits, hyphens, and
   underscores.
3. Set assignments as a mapping such as
   `{ "Bella": "advanced-v1", "Zac": "standard-v1" }`. Omitted IDs use their
   bundled defaults. Before deleting an assigned version, reassign affected
   players in the same publication.
4. Send `POST /rest/v1/rpc/publish_challenge_questions` with `apikey`,
   `Authorization: Bearer <maintainer-access-token>`, and
   `Content-Type: application/json`. The body contains `expected_revision`
   from the read, the full edited bank as `new_questions`, and the complete
   override map as `new_assignments`. Use a null expected revision to create
   the first publication. A successful response returns the new revision UUID.
   On HTTP 409, reload the publication and reconcile the edits before retrying.

Publish subsequent hosted edits through the RPC so the revision checks run.
Registrations are managed by database operators. Question maintainers can change
the bank and assignments for those registered profiles.

## Progress and fallback

Question edits can change the meaning of saved indexes. A content publication
resets question-based checkpoints and practice history when a player next
opens a profile. An assignment-only edit resets those checkpoints for players
whose version changed. Trophy totals and daily awards are retained. The
bicycle activity uses the same revision check in its own browser checkpoint.

When the hosted publication is unavailable or invalid, the app uses the
bundled questions and default assignments together. Switching to or from
that fallback can also reset question-based checkpoints. To update the fallback,
edit [questions.json](../bella-assets/data/questions.json) or
[users.json](../bella-assets/data/users.json) and run
`node scripts/sync-questions.cjs`.
