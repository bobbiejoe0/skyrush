# AI-Powered Workflow Story: building Sky Rush

> Everything here describes what actually happened; nothing is claimed that did not.

## The problem

Booth games at esports events usually fail in one of three ways: the queue stands around bored, the game takes too long
per player, or the end of the day is chaotic (who won? what about ties? did someone post a rude name on the big screen?).
I wanted a game that a booth crew could run with zero setup: one URL, a TV, a tablet and the visitors' own phones.

## Who did what

| Part | Tool | What it did |
| --- | --- | --- |
| Architecture, game code, API, tests, deployment | **Claude Code** (Anthropic's CLI coding agent) | Wrote the first complete version: Vite + TypeScript game, canvas art, Web Audio sounds, Cloudflare Pages Functions + D1 API, 50 unit tests, the Playwright booth-flow suite, the deploy. |
| Project setup for JetBrains | Claude Code | Created the WebStorm project: `.idea` module, code style, inspections, shared run configurations (full-stack, debug, tests, deploy), `http/api.http` for the HTTP Client and `.junie/guidelines.md` for Junie. |
| Running, reviewing, committing | **WebStorm** | Ran the game locally with the shared "Full stack (API + Vite)" configuration, reviewed Junie's changes and committed them from the Commit tool window. |
| Feature work and tests | **Junie** (JetBrains AI) | Added 15 trivia questions and the "How to play" panel with its unit test. |

## What the AI build loop looked like (Claude Code)

1. **Rules first, shared by client and server.** Scoring, plausibility limits, the profanity filter and tie-break ranking live in `shared/`
   and are imported by both the game and the Cloudflare Function, so the server validates exactly what the client plays.
2. **Test-driven guardrails.** Unit tests pinned the scoring maths and the tie logic before UI work. The profanity tests caught a real bug:
   collapsing repeated letters turned the stem `kkk` into `k`, which blocked every name containing a K (for example "SkyAce").
   The fix only applies the "stretched spelling" check when the squashed stem is still distinctive.
3. **A real end-to-end booth.** Playwright opens a big screen, three phones play full 60-second runs in parallel (a scripted player taps
   targets through the same `botPick()` hook the kiosk's attract demo uses, and answers trivia), the kiosk updates live, an operator closes
   the event and reveals the winner. A second scenario rehearses a tie, plays both sudden-death duels on the kiosk and checks the faster
   player wins. All 5 end-to-end tests pass against the deployed site.
4. **Screenshots as review.** Reviewing the generated screenshots found two visual bugs that tests could not: the reveal name stayed at 20%
   opacity (a shared CSS keyframe ended dim) and background clouds were clipped at the sprite edge.
5. **Measured performance, not assumed.** A frame-rate test with 4x CPU throttling (mid-range phone) measured **36 fps**. Profiling the
   suspects led to two fixes: removing `backdrop-filter` blur (re-computed every frame over the animated canvas) and caching the sky
   gradient in an offscreen canvas, plus an adaptive-resolution fallback. Result: **55-60 fps** on repeated runs, locally and against
   production. A later run against production read 21 fps; the cause was the test itself (earlier tests left kiosk and phone pages
   animating in the same browser), fixed by closing those contexts, after which it measured 60 fps.
6. **Server-side honesty.** Manual API tests (now also in `http/api.http`) proved the anti-cheat: a score posted before 57 s is rejected,
   run ids are single use, operator actions need the key, a tie blocks the reveal until a sudden-death duel resolves it.

## JetBrains: WebStorm and Junie

- **WebStorm** - I opened the project in WebStorm 2026.3 and ran it with the shared "Full stack (API + Vite)" run configuration
  (Pages Functions + local D1 on port 8788), then played the game in Chrome against the local API. I reviewed each Junie change in
  WebStorm and committed it from the Commit tool window (commits `603fb4d` and `f5cd72e`).
- **Junie, task 1: more trivia.** I asked Junie to add 15 original esports-vocabulary questions to `src/game/questions.ts` following
  `.junie/guidelines.md` (no titles, teams or trademarks, max 80 characters, 4 distinct options, answer at index 0). Junie read the
  guidelines, added the questions (for example LAN, MMR, macro/micro play, qualifiers, bracket reset) and ran
  `tests/unit/content.test.ts` itself: all 5 content tests passed.
- **Junie, task 2: "How to play".** Players had no rules screen, so I asked Junie for a How to play button on the home screen, a
  first-visit panel remembered in localStorage (wrapped in try/catch), mobile-friendly styles that respect reduced motion, and a test.
  Junie created `src/ui/how-to-play.ts`, wired it into `src/ui/home.ts`, added styles to `src/styles.css` and wrote
  `tests/unit/how-to-play.test.ts`, then ran the unit tests, the type check and a production build. The two new files were missed in my
  first commit and were committed right after (`9fe531b`). The full suite is now 52 passing tests.
- I did not use JetBrains Air.

## What I learned

Giving Junie a short rules file (`.junie/guidelines.md`) up front meant its trivia questions followed our content rules without extra
back and forth, and it checked its own work by running the tests. Reviewing every diff before committing still mattered: it is how I
noticed new files were left out of a commit. Asking for a test alongside each feature kept the project green as it grew.

## Links

- Repo: https://github.com/bobbiejoe0/skyrush
- Live: https://skyrush.pages.dev (kiosk: `/?kiosk`, host your own event: `/?host`)
