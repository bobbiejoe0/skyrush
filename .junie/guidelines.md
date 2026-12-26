# Sky Rush - guidelines for AI coding agents (Junie / agents in JetBrains Air)

## Project
60 second booth mini game. TypeScript + Vite front end (`src/`), Cloudflare Pages Functions API
(`functions/api/[[route]].ts`) backed by D1 (`migrations/`). Rules shared by client and server live in `shared/`.

## Commands
- `npm test` - Vitest unit tests (must stay green)
- `npm run typecheck` - strict TypeScript for both the game and the Functions
- `npm run pages:dev` - build + local D1 + Functions on http://127.0.0.1:8788
- `npm run e2e` - Playwright booth flow (plays three real 60s runs; ~3 minutes)

## Rules
- Any scoring change goes in `shared/rules.ts` and must update `LIMITS` so the server still accepts legitimate runs.
- Never weaken server validation (run ids, minimum run time, profanity filter) to make a test pass.
- All art is drawn in code and all sounds are synthesised in `src/audio.ts`. Do not add third-party
  images, fonts with restrictive licences, sounds, game names, team names or trademarks.
- Keep 60fps on mid phones: no per-frame allocations in the render loop, no `backdrop-filter` over the canvas,
  cache expensive shapes as sprites (`src/art.ts`).
- Respect `settings.reducedMotion` for any new animation.
