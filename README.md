# Challenge-Welt

A static learning-challenge site. GitHub Pages publishes the existing page as
the site homepage; the original HTML and `bella-assets` directory are kept in
the deployment so their relative asset and configuration paths continue to
work.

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

## Saved progress

Challenge progress is stored in this browser's local storage, not on GitHub.
Browser storage is separated by site origin, so progress from a local file or
another site address does not automatically appear on the GitHub Pages URL.
On the old site, use **Pokale & Fortschritt sichern → Daten sichern** to
download a backup. Open the published site in the same browser, select a
player, and use **Sicherung einlesen** to import that file. Keep the backup
until you have confirmed the progress is present. The bicycle challenge uses a
separate local checkpoint that is not included in this backup and cannot be
migrated by this import control.