# JetBrains TODO (owner checklist)

The hackathon requires the project to be built with at least one JetBrains tool, and judges score
"how thoroughly and skillfully the project uses JetBrains tools". Up to now the code was written with Claude Code
(see AI_SHOWCASE.md). The tasks below are **real work** to do in **WebStorm** with **Junie** (and **JetBrains Air** if you have it),
so the submission can truthfully describe JetBrains usage. Only claim what you actually did.

Time needed: about 2-3 hours. Deadline: **12 Jan 2027, 19:00 UTC**.

---

## 0. Setup (10 min)

- [ ] Open WebStorm 2026.3 -> *File > Open* -> `C:\Users\USER\Documents\trae_projects\skyrush` -> *Trust project*.
- [ ] *Settings > Languages & Frameworks > Node.js*: Node 22. Click *Run 'npm install'* if WebStorm offers it.
- [ ] Sign in to JetBrains AI (use the trial code the hackathon emailed) so Junie is available (*Tools > Junie* or the Junie tool window).
- [ ] Optional: install / enable **JetBrains Air** (https://www.jetbrains.com/help/idea/air-in-jetbrains-ides.html).
- [ ] Start screen recording (OBS / Xbox Game Bar `Win+Alt+R`) for the WebStorm and Junie parts. You need ~20 s of this footage for the demo video.

## 1. Run and debug the game in WebStorm (20 min)

- [ ] Run the shared configuration **Full stack (API + Vite)** from the toolbar. Open http://localhost:5173 and play one run.
- [ ] Open `shared/rules.ts`, set a breakpoint inside `hitPoints()`. Run **Debug game in Chrome**, tap a cloud, and inspect
      `precision` and `streak` in the debugger. Screenshot this (Devpost gallery + AI_SHOWCASE).
- [ ] Run **test (Vitest unit)** and **e2e (Playwright booth flow)** from the toolbar. Screenshot the green test tree.
- [ ] Open `http/api.http`, choose environment `local`, click the run arrows top to bottom. Note how the "impossibly fast",
      profanity and wrong-key requests are rejected. Screenshot.

## 2. Junie tasks (60-90 min) - give Junie these prompts, review every diff before accepting

Junie reads `.junie/guidelines.md` automatically. After each task: review the diff in WebStorm, run **test (Vitest unit)**,
then commit from WebStorm's *Commit* tool window with a message starting `Junie:`.

- [ ] **Task A - AimRound unit tests**
      > Add `tests/unit/aim.test.ts` with Vitest tests for `src/game/aim.ts`: a seeded `AimRound` spawns targets after `update()`,
      > `pointer()` on a target centre increases score, hits and streak, a tap on empty sky resets the streak and counts a shot,
      > a storm cell costs 150 points, and the round reports `done` after 40 seconds of `update()` calls. Use `botPick()` to find targets.
      > Do not change game behaviour.
- [ ] **Task B - Operator CSV export (real booth need: prize desk)**
      > Add an "Export CSV" button to the operator console (`src/ui/operator.ts`) that downloads rank, name, score, aim, trivia,
      > accuracy, best streak and time for the current session's top 50. Add an optional `?limit=` (max 50) to
      > `GET /api/events/:code` in `functions/api/[[route]].ts` (default stays 10). Keep the API backwards compatible and add a test
      > for the CSV formatting function.
- [ ] **Task C - More trivia**
      > Add 15 new original questions to `src/game/questions.ts` about general esports and competitive gaming vocabulary.
      > Follow `.junie/guidelines.md`: no game titles, team names or trademarks, max 80 characters, 4 distinct options,
      > correct answer at index 0. Keep `tests/unit/content.test.ts` green.
- [ ] Optional **Task D - Air**: if you have JetBrains Air, run Task B or C through Air (with Junie, or with Claude/Codex inside Air)
      and review the change in Air's review view. Note what you used.

## 3. Ship it (15 min)

- [ ] Run **build (typecheck + bundle)**, then **deploy (Cloudflare Pages)** from WebStorm (needs `npx wrangler login` once).
- [ ] Commit any `.idea` / `.junie` changes and push from WebStorm (*Git > Push*).
- [ ] Check https://skyrush.pages.dev still works on your phone (scan the QR from `/?kiosk`).

## 4. Write it up honestly (20 min)

- [ ] Fill the *JetBrains* section of `AI_SHOWCASE.md` with what you actually did: which tasks Junie did, what you had to correct,
      what the debugger / HTTP Client / test runner showed you. Paste the screenshots into `docs/jetbrains/` and link them.
- [ ] Update the Devpost draft (`Downloads\Hackathons\SkyRush\devpost-description.md`): in "Which JetBrains tools did you use?"
      select only the tools you really used (WebStorm; Junie if you did Section 2; Air only if you did Task D).

## 5. Video + submit (you, not an agent)

- [ ] Record the demo with `Downloads\Hackathons\SkyRush\video-script.md` (under 3:00), upload to YouTube as **Public**.
- [ ] Submit on https://cloud9.devpost.com: Category 3 (Event Mini Game), repo URL, live URL, video URL, description, methodology,
      bonus URL = `https://github.com/bobbiejoe0/skyrush/blob/main/AI_SHOWCASE.md`.
- [ ] Make sure the GitHub repo "About" box shows the MIT license (it does once `LICENSE` is on `main`).
