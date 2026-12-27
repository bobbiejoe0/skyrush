# Sky Rush

**A 60 second booth mini game for esports events.** Players clear the sky of clouds and drones in a 40 second reflex round,
then race through a 20 second lightning trivia round. A big screen runs the attract loop, a QR code lets the queue play
on their own phones at the same URL, and a live leaderboard, sudden-death tie-break and winner reveal turn a booth into a show.

- **Play:** https://skyrush.pages.dev
- **Big screen (kiosk):** https://skyrush.pages.dev/?kiosk
- **Host your own event (gets its own leaderboard + operator console):** https://skyrush.pages.dev/?host
- Entry for the *Cloud9 x JetBrains: Sky's The Limit Hackathon 2026*, **Category 3: Event Mini Game**

| Phone | Big screen |
| --- | --- |
| ![Phone home](docs/screenshots/phone-home.png) | ![Kiosk leaderboard](docs/screenshots/kiosk-leaderboard.png) |
| ![Aim round](docs/screenshots/phone-aim.png) | ![Winner reveal](docs/screenshots/kiosk-reveal.png) |
| ![Lightning trivia](docs/screenshots/phone-trivia.png) | ![Operator console](docs/screenshots/operator.png) |
| ![Results and rank](docs/screenshots/phone-ranked.png) | ![Sudden death](docs/screenshots/kiosk-sudden-death.png) |

## Why it works at a booth

| Booth problem | Sky Rush answer |
| --- | --- |
| Queues get bored | Queue scans the QR and plays on their phone while waiting; the big screen shows every new score live |
| Throughput | Fixed 60 second runs, no tutorial: the attract loop teaches the rules while a "ghost player" demos them |
| Ending the day fairly | Operator closes scoring, the server detects a tie for first, and tied players settle it in a 5-target sudden-death reaction duel |
| A moment worth filming | Drumroll winner reveal with confetti and a downloadable champion card |
| Brand safety on a 4 m screen | Client + server name filter (leetspeak, stretched letters, safe-word allowlist), operator can hide any entry instantly |
| Venue Wi-Fi and cheap phones | 80 KB of JS, no image or audio downloads, 60fps on a 4x CPU-throttled phone, adaptive resolution |

## How to play

1. **Aim (40 s):** tap clouds (100), scout drones (150) and rare golden gusts (300). Dead-centre hits give up to **+50% precision bonus**.
   Every consecutive hit adds +0.2 to the multiplier, up to **x4**. Misses and **storm cells (-150)** break the combo.
2. **Lightning round (20 s):** rapid-fire, original esports-vocabulary trivia. Correct = 200 + up to 150 speed bonus + streak bonus. Wrong = -50.
3. **Post your name**, see your rank, share your card.

## Booth operator guide

1. Open `/?host`, name the event. You get an event code and a one-time **operator key** (saved on that device).
2. Put `/?e=CODE&kiosk` on the TV (press *Full screen*). Keep `/?e=CODE&op` on a tablet.
3. Before doors open: *Rehearse tie* adds two labelled "Rehearsal" entries tied for first so the crew can practise sudden death and the reveal; *Reset board* clears them.
4. During the day: *Remove* hides any entry. *Reset board* starts a fresh session (old scores are archived, not deleted).
5. At close: *Close event* (phones switch to practice mode) -> if first place is tied, *Start sudden death* ->
   *Reveal winner* -> *Winner card* downloads the champion image.

## Architecture

```
 phones / kiosk / operator  ──fetch──▶  Cloudflare Pages Functions  ──▶  D1 (SQLite)
 (one Vite + TypeScript SPA)            functions/api/[[route]].ts        events · runs · scores
          │                                       │
          └──────────── shared/  (rules, scoring limits, profanity filter, ranking) ─────┘
```

- **One URL, four modes** (`src/main.ts`): player (`/`), kiosk (`?kiosk`), operator (`?op`), host (`?host`); `?e=CODE` selects the event.
- **Rendering** (`src/stage.ts`, `src/sky.ts`, `src/art.ts`): one full-screen canvas, fixed-step-clamped rAF loop, all art drawn in code and cached as
  sprites; adaptive backing-store resolution drops from 2x to 1x if the frame rate dips.
- **Game** (`src/game/`): `AimRound` (seeded spawns so every player gets the same difficulty curve), `DuelRound` (sudden death),
  50 original trivia questions. HUD, trivia and menus are DOM for crisp, accessible text.
- **Shared rules** (`shared/`): the client and the Functions import the same scoring constants, validation and ranking code.
- **Anti-cheat**: the server issues a run id when a run starts and rejects a score posted less than 57 s later, reused run ids,
  out-of-range or inconsistent breakdowns, and profane names. Operator actions require the event's key (only its SHA-256 is stored).
- **Live updates**: the kiosk polls the event state every 2.5 s (one small D1 query batch, comfortably inside the free tier).
- **Ties**: ranking is score, then sudden-death time, then earliest. `unresolvedTopTie()` blocks the reveal until first place is decided;
  identical duel times automatically trigger a replay.
- **Accessibility**: reduced-motion toggle (also follows the OS setting), sound toggle, keyboard answers (A-D / 1-4), focus rings, ARIA live regions.

## Run it locally

Requirements: Node 20+ (tested on 22.2).

```bash
npm install
npm run pages:dev        # builds, applies D1 migrations locally, serves app + API on http://127.0.0.1:8788
# optional, for hot reload while editing the game (proxies /api to :8788):
npm run dev              # http://localhost:5173
```

The local database starts empty. Create an event at `http://127.0.0.1:8788/?host`, or seed the default `LIVE` event:

```bash
npx wrangler d1 execute skyrush-db --local --command "INSERT INTO events (code,name,op_hash,created_at) VALUES ('LIVE','Local Live', lower(hex(randomblob(32))), 0)"
```

### Open and run in WebStorm

1. *File > Open* the repository folder. The committed `.idea` folder makes it a ready WebStorm project.
2. Run `npm install` (WebStorm offers this from `package.json`).
3. Pick a shared run configuration from the toolbar:
   - **Full stack (API + Vite)** - starts Functions + local D1 and the Vite dev server together
   - **pages:dev (Functions + local D1)**, **dev (Vite HMR)**
   - **test (Vitest unit)**, **e2e (Playwright booth flow)**, **build (typecheck + bundle)**, **deploy (Cloudflare Pages)**
   - **Debug game in Chrome** / **Debug kiosk in Chrome** - JavaScript debugger with breakpoints in the TypeScript sources
4. `http/api.http` exercises every API endpoint from WebStorm's HTTP Client (choose the `local` or `prod` environment).

### Tests

```bash
npm test            # 50 Vitest unit tests: scoring, validation limits, profanity filter, ranking/ties, trivia bank
npm run e2e         # Playwright: 3 phones play real 60 s runs in parallel, kiosk updates live, operator closes + reveals;
                    # rehearsal tie -> sudden death duel on the kiosk -> reveal; host flow;
                    # settings persistence; 4x CPU-throttled frame-rate check (55-60 fps measured)
SKYRUSH_URL=https://skyrush.pages.dev npm run e2e   # same suite against the deployed site
```

### Deploy your own

```bash
npx wrangler d1 create skyrush-db          # put the id in wrangler.toml
npx wrangler d1 migrations apply skyrush-db --remote
npx wrangler pages project create skyrush --production-branch main
npm run deploy
```

## JetBrains tools

This repository is a WebStorm project: the `.idea` folder (module, code style, inspections and shared run configurations) is committed,
`http/api.http` targets WebStorm's HTTP Client, and `.junie/guidelines.md` gives JetBrains' Junie agent the project rules.
How each JetBrains tool was actually used during the build is documented in [AI_SHOWCASE.md](AI_SHOWCASE.md).

## Credits and originality

- **Code, art and sound:** original to this project. All visuals (clouds, drones, storm cells, golden gusts, logo, share card) are drawn with
  canvas/SVG code in `src/art.ts` and `src/ui/card.ts`. All sound effects are synthesised at runtime with the Web Audio API in `src/audio.ts`;
  no audio or image files are shipped.
- **Trivia:** 50 original questions about general esports and competitive-gaming vocabulary; no game titles, teams or trademarks.
- **Font:** [Outfit](https://fonts.google.com/specimen/Outfit) via Google Fonts, SIL Open Font License 1.1.
- **Library:** [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) for the QR code.
- No third-party trademarks or brand assets are used in the game. "Sky Rush" is an original name.

## License

[MIT](LICENSE) © 2026 Testimony Emmanuel

## Contributors

- **bobbiejoe0**: author and maintainer
- **Claude Code (Anthropic)**: AI coding assistant used during development
