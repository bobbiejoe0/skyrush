# AI-Powered Workflow Story: building Sky Rush

> Draft. The JetBrains section is completed by the author after doing the work in `JETBRAINS_TODO.md`.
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
| Running, debugging, reviewing | **WebStorm** | _To be completed by the author (see below)._ |
| Feature work and tests | **Junie** | _To be completed by the author (see below)._ |
| Agent orchestration / review | **JetBrains Air** | _Only if used._ |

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

## JetBrains: WebStorm, Junie and Air

_Author: replace each bullet with what you actually did, with screenshots in `docs/jetbrains/`._

- **WebStorm** - _e.g. ran the "Full stack" configuration, debugged `hitPoints()` with a breakpoint while playing, ran Vitest/Playwright from the
  run configurations, exercised the API with the HTTP Client, reviewed and committed every agent change in the diff viewer._
- **Junie** - _e.g. Task A (AimRound tests): what it produced, how many tests, anything you corrected. Task B (CSV export): what it changed in the
  API and UI, whether tests passed first time. Task C (trivia)._
- **JetBrains Air** - _only if used: which agent, which task, how the review view helped._

## What I learned

_Author: 3-4 honest sentences. For example: where an agent saved the most time, where human review mattered (visual bugs, performance),
and what you would do differently._

## Links

- Repo: https://github.com/bobbiejoe0/skyrush
- Live: https://skyrush.pages.dev (kiosk: `/?kiosk`, host your own event: `/?host`)
