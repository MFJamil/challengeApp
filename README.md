# Challenge-Welt

A static learning-challenge site. GitHub Pages publishes the existing page as
the site homepage; the original HTML and `bella-assets` directory are kept in
the deployment so their relative asset and configuration paths continue to
work.

See the [workflow and use cases guide](docs/workflow.md) for diagrams, script
responsibilities, and the main player, parent, and maintainer tasks.

## Before publishing: review privacy

GitHub Pages is a public website. This project currently includes player names
and profile photos, as well as the challenge content. Anyone with the site URL
can access published files, even if the source repository is private. Review
the content and obtain any needed consent before publishing; do not treat Pages
as access-controlled or confidential storage.

## Deploy with GitHub Pages

1. Create a new GitHub repository. Leave it empty (do not initialize it with a
   README, license, or `.gitignore`).
2. In PowerShell, from this project directory, initialize Git and push the
   files to the repository. Replace `OWNER` and `REPOSITORY` with your GitHub
   account or organization and repository name:

   ```powershell
   git init
   git add .
   git commit -m "Prepare Challenge-Welt for GitHub Pages"
   git branch -M main
   git remote add origin https://github.com/OWNER/REPOSITORY.git
   git push -u origin main
   ```

   If this directory is already connected to the correct repository, keep its
   existing Git setup and push the changes to the `main` branch instead.
3. In the GitHub repository, open **Settings → Pages** and set **Build and
   deployment → Source** to **GitHub Actions**.
4. The workflow deploys automatically when changes are pushed to `main`. You
   can also run it from **Actions → Deploy to GitHub Pages → Run workflow**.
   When the deployment job succeeds, open the URL shown in the job summary.

For a repository named `OWNER/REPOSITORY`, the usual site address is
`https://OWNER.github.io/REPOSITORY/`. If the repository itself is named
`OWNER.github.io`, the address is `https://OWNER.github.io/`.

To publish later updates, commit and push them to `main`; the same workflow
will publish the updated page and assets.

## Supabase question bank

The hosted app can read its question bank from Supabase. It uses
`bella-assets/data/questions.json` if Supabase is disabled or the remote bank
fails to load or validate. Opening the HTML directly from disk uses the
generated offline question bank.

1. Run [question-bank.sql](supabase/question-bank.sql) in the Supabase SQL
   Editor to create the table and its read policy.
2. To seed a new database, copy the following SQL to the clipboard using
   PowerShell and run it in the Supabase SQL Editor. An existing publication
   takes precedence over the seed.

   ```powershell
   @'
   const bank = require('./bella-assets/data/questions.json');
   const json = JSON.stringify(bank).replaceAll("'", "''");
   console.log(`insert into public.challenge_question_bank (id, questions)
   values ('current', '${json}'::jsonb)
   on conflict (id) do nothing;`);
   '@ | node | Set-Clipboard
   ```

3. Set `url` and `publishableKey` in
   [bella-assets/data/supabase.json](bella-assets/data/supabase.json) using the Project URL
   and publishable key from Supabase's **Connect** dialog. Deploy as usual.
   The config and question bank are public, including answer keys. Keep secret
   keys and database passwords out of the config.
   [Supabase API key documentation](https://supabase.com/docs/guides/getting-started/api-keys)

For dynamic question editing and player assignments, apply the
[question management migration](supabase/question-management.sql) and follow
the [maintainer setup and API guide](docs/question-management.md).

## Load saved progress from Supabase

1. Run [progress.sql](supabase/progress.sql) in the Supabase SQL Editor.
   Create or choose an email/password user under **Authentication → Users**
   and copy their user ID. Each account can read only its own snapshot.
2. Export a save with **Pokale & Fortschritt sichern → Daten sichern**.
   From the project directory, generate the SQL below with the path to the
   backup, the Auth user's ID, and the player IDs the account should be able
   to access. Paste the clipboard into the Supabase SQL Editor and run it.

   ```powershell
   @'
   const fs = require('node:fs');
   const [file, userId, ...playerIds] = process.argv.slice(2);
   if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(userId)) {
     throw new Error('Expected a Supabase Auth user ID');
   }
   const { profiles } = JSON.parse(fs.readFileSync(file, 'utf8'));
   if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) {
     throw new Error('Expected a full challenge backup');
   }
   if (!playerIds.length || playerIds.some(id => !Object.hasOwn(profiles, id))) {
     throw new Error('Specify player IDs from the backup');
   }
   const selected = Object.fromEntries(playerIds.map(id => [id, profiles[id]]));
   const json = JSON.stringify(selected).replaceAll("'", "''");
   console.log(`insert into public.challenge_progress (user_id, profiles)
   values ('${userId}', '${json}'::jsonb)
   on conflict (user_id) do update
   set profiles = excluded.profiles, revision = excluded.revision;`);
   '@ | node - 'C:\path\to\backup.json' 'AUTH-USER-ID' Bella Zac | Set-Clipboard
   ```

3. Add `"loadProgress": true` to [supabase.json](bella-assets/data/supabase.json),
   alongside the existing project URL and publishable key. Deploy the site,
   then sign in under **Supabase-Spielstand**.

The hosted app checks for progress at startup while the tab is signed in.
A new snapshot revision replaces the local progress for the players it
includes. Reloading the same revision preserves subsequent local play.
Each signed-in account has its own browser save. When a snapshot cannot be
fetched, the app uses that account's browser save while its session is
available. New scores are saved in the browser. To publish them to other
devices, export a fresh backup and repeat the SQL import. The bicycle
checkpoint is stored separately and is outside the progress snapshot.

## Browser-only saved progress

Challenge progress is stored in this browser's local storage, not on GitHub.
Browser storage is separated by site origin, so progress from a local file or
another site address does not automatically appear on the GitHub Pages URL.
On the old site, use **Pokale & Fortschritt sichern → Daten sichern** to
download a backup. Open the published site in the same browser, select a
player, and use **Sicherung einlesen** to import that file. Keep the backup
until you have confirmed the progress is present. The bicycle challenge uses a
separate local checkpoint that is not included in this backup and cannot be
migrated by this import control.
