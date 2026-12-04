# Challenge-Welt workflow and use cases

Challenge-Welt is a static learning app. The HTML defines the panels and their button handlers. Browser scripts load the question bank, run the activities, and save progress for the selected player.

## Startup and data sources

```mermaid
flowchart TD
    Entry["Open the HTML page"] --> Mode{"How was it opened?"}
    Mode -->|File URL| Offline["Read generated offline questions and players"]
    Mode -->|HTTP or HTTPS| Hosted["Read users.json and Supabase settings"]
    Hosted --> Questions["Load Supabase questions and assignments or use bundled defaults"]
    Hosted --> Progress["Read a progress snapshot when signed in"]
    Offline --> Validate["Validate players and question bank"]
    Questions --> Validate
    Progress --> Validate
    Validate --> Load["Load activity scripts in sequence"]
    Load --> Save["Load browser save, apply a new snapshot revision if available, then run historical recovery"]
    Save --> Picker["Enable player picker"]
```

[question-bank.js](../bella-assets/app/question-bank.js) owns startup and the ordered script list. The HTML uses inline handlers and the scripts share classic-script globals. Keep the picker disabled until its dependencies have loaded. Each player has a stable ID and a question version. A version can replace individual pools while other pools come from the shared bank.

The `bella-assets` folders group the startup and shared app code under `app`,
individual activity scripts under `activities`, and persistence and reporting
under `progress`. The `data`, `styles`, and `images` folders hold the static
assets. The offline generator lives under `scripts`, and database setup lives
under `supabase`.

## Round and checkpoint flow

```mermaid
flowchart TD
    Player["Choose a player"] --> Activity["Open math or a topic quiz"]
    Activity --> Start{"Can play or resume?"}
    Start -->|Locked| Menu["Return to topic menu"]
    Start -->|Saved round| Resume["Restore question position and answer state"]
    Start -->|New round| New["Generate math problems or select quiz question indexes"]
    Resume --> Answer["Render and grade answers"]
    New --> Answer
    Answer --> Checkpoint["Save active round to browser storage"]
    Checkpoint --> Done{"Round complete?"}
    Done -->|Keep practicing| Answer
    Done -->|Yes| Award["Clear checkpoint, award trophy, and refresh daily totals"]
    Award --> Result["Show results and offer a repeat"]
    Result --> Activity
```

The daily gate opens other topics after two rounds each of multiplication and division, school math, addition and subtraction, and German. Clock counts toward the gate for players with that activity enabled. Science is available before the gate opens. Math and topic quizzes share the checkpoint code. Clock, Million Mission, Money Journey, and the bicycle iframe each manage their own activity state.

## Where to make changes

| Area | Source |
| --- | --- |
| Player selection, local save, daily requirements, and shared results | [challenge.js](../bella-assets/app/challenge.js) |
| Date-specific recovery and verified trophy minimums | [progress-recovery.js](../bella-assets/progress/progress-recovery.js) |
| Math generation, grading, and remedial problems | [math-round.js](../bella-assets/activities/math-round.js) |
| Topic selection, grading, missed-question practice, and science panels | [topic-quiz.js](../bella-assets/activities/topic-quiz.js) |
| Save and restore active math and topic rounds | [round-checkpoint.js](../bella-assets/progress/round-checkpoint.js) |
| Clock, Million Mission, and Money Journey | [clock.js](../bella-assets/activities/clock.js), [million-mission.js](../bella-assets/activities/million-mission.js), [money-journey.js](../bella-assets/activities/money-journey.js) |
| Bicycle iframe and trophy messages | [bike.js](../bella-assets/activities/bike.js), [extra-trophies.js](../bella-assets/progress/extra-trophies.js) |
| JSON exports and imports, and the parent report | [progress-backup.js](../bella-assets/progress/progress-backup.js), [parent-report.js](../bella-assets/progress/parent-report.js) |

## Use cases

| Actor and goal | What to do | Expected result |
| --- | --- | --- |
| Learner starts a daily challenge | Choose a profile and open a required activity or **Sachkunde**. | Questions use the selected profile's version and awards count toward that profile. |
| Learner resumes interrupted practice | Return to the same player and math or topic activity. | An available checkpoint restores the position and outstanding practice. |
| Learner unlocks more topics | Finish each required activity twice on the same local date. | The additional topic tiles appear for that player. |
| Parent reviews progress | Select the player and open the learning report. | The browser offers to share, copy, or download a report with daily awards, trophy totals, and active rounds. |
| Parent moves browser progress | Export through **Pokale & Fortschritt sichern** and import on the destination. | The full backup replaces the destination's challenge progress after confirmation. The bicycle iframe uses a separate checkpoint. |
| Parent restores Bella's verified trophy totals | Import a versioned backup through **Bellas Pokale sichern**. | The import merges trophy and perfect-round totals using the higher values. |
| Maintainer updates bundled data | Edit the appropriate JSON file and run `node scripts/sync-questions.cjs`. | The bundled JSON and generated offline bank reflect the same edits. |
| Question maintainer publishes changes | Authenticate and publish a validated question bank and player assignments through the [question management API](question-management.md). | The hosted app picks up the new version assignments and question content on reload. |
| Signed-in player loads published progress | Sign in through **Supabase-Spielstand** with progress loading enabled. | A new published revision is applied to its profiles. Later play is saved in that account's browser storage. |

## Debugging in the browser

Open the console and filter for `Challenge-Welt`. Enable debug messages to see panel navigation, answer grading, and browser saves. Calls to `challengeLog` can include a diagnostic object, which appears as a two-space-indented JSON snapshot. Keep credentials, raw progress snapshots, and player answers out of log details.
