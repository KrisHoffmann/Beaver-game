# CLAUDE.md: Beaver Game

A mobile base-building game (Clash of Clans meets Hay Day) with animals. You start as a beaver; your dam is the base you expand and defend. `beaver-game` is a working title.

- `docs/game-design.md`: the concept, core loop, first playable version and open questions. **Read before designing or building a feature.** It separates Kris' decisions from proposals.
- **Status:** playable 3D game in block style with three places: beaver valley, cave and snow outpost, joined by tunnels or a walled road. Buildings that can be turned, production lines (crates, tools, wheels), hunger, walls with levels, families of four species, jobs with ranks, guilds, charms, canals, kitchen, raids per place, trade, seasons, saving, offline progress, and colonies: accounts, online saves, visiting, parcels, guards on loan, a shared lighthouse and friendly raids. Live at https://beaver-game-gamma.vercel.app. Not built yet: more biomes, native builds.

- `docs/online.md`: accounts, database, hosting. **Read before changing anything online.**

Keep this file short: current rules and state only. Feature history and the "why" go in `docs/<topic>.md`, linked from here.

## Commands

| Command | What |
|---|---|
| `npm run dev` | Dev server; also reachable from a phone on the same network if WSL networking allows it |
| `npm test` | Simulation tests (Vitest) |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm run build` | Type-check plus production build |
| `node scripts/check-online.mjs` | Tries to cheat the real server with temporary players. Run after every database change |
| `node scripts/watch-play.mjs [minutes]` | Logs how the online villages grow, read-only, to `.playlog/` (gitignored). Use it to tune balance |
| `git push` | **Puts the game online**: Vercel builds every push to `main`. Only when Kris asks |

Before each commit: tests, typecheck and lint pass. For visual changes, also look at the running game.

## Stack

TypeScript, three.js, Vite, Vitest. Planned: Capacitor for iOS/Android, with the game **bundled in the app** (not a remote URL like the workout tracker) so it works offline. three.js changes often: check `node_modules/three` and `@types/three` when unsure. TypeScript stays below 6.1 until `typescript-eslint` supports newer versions.

## Architecture

- `src/sim/`: game rules as pure functions, `state in, state out`. No three.js, no browser APIs, no `Date.now()` or `Math.random()`; pass time and randomness in. ESLint enforces this. It keeps rules testable and lets a server reuse them later.
- `Realm` (`src/sim/realm.ts`) holds all places; each place is a full `BaseState` run by the same rules. What places have in common (`shared`, `hearts`) is copied by `put`: always change a place through it, and raise `shared.turn` when changing `shared`.
- `src/models/`: every building, animal and plant as small blocks in code (`Vox`), with shared colours in `palette.ts`. 10 blocks per tile.
- `src/world/`: the three.js world. It draws state and contains no game rules. `Ground` rebuilds only the pieces that changed; anything numerous uses instancing.
- `src/game/`: `Game` connects rules, world and interface; `Tools` handles digging and placing; `Controls` handles touch.
- `src/online/`: accounts, online saves and the colony. The game never waits for it and works without a connection.
- `src/ui/`: HTML interface on top of the canvas. Buttons use `data-act`, handled in `Game.act`. Texts are in `words.ts`, `sheets.ts` and `hint.ts`. Pictures are photos of the 3D models (`pics.ts`).
- `src/sim/balance.ts`: every tunable number (rates, caps, dam and recipe costs); building costs, sizes and limits are in `catalog.ts`. No magic numbers elsewhere in the simulation.
- Prices: the first building of a kind costs `costs[0]`, every next one more (`placeCost`). Every dam level must bring something new (`unlocks`, tested).
- `advance(state, now)` replays fixed steps for short gaps. For long absences it replays two minutes and scales up what the second minute earned, capped by storage.
- Saves (`src/sim/save.ts`) have a version number. When `BaseState` changes, update the decoder and its test; when old saves would break, raise the version and migrate them. Changing the map can also affect old saves.

## Conventions

- Code, comments, docs and commits in English.
- Files at most 300 lines (ESLint enforces this). Split by responsibility.
- PC first for now (Kris, 2026-12-25: both players prefer a laptop): mouse, keyboard and wide screens, in `src/ui/desk.css`. Keep phones working: portrait, touch targets of at least 44 px.
- Visual quality matters to Kris: new things get proper illustrations, animation and sound feedback, not placeholders.
- No emoji as icons in the game; use proper art or SVG.
- Player-facing text: put it in per-language files, with a check that languages stay in sync, as soon as a second language is added.
- Every update players notice: rewrite `src/ui/news.ts`, raise `NEWS` in `src/storage.ts` (existing players then see it once), and update the tutorial in `src/ui/lessons.ts` and the help in `src/ui/guide.ts`.
- Every simulation rule gets a test.
- Record the source and license of every third-party asset in `docs/assets.md`.

## Working with Kris

- **Never spend money without asking.** No purchases, upgrades, paid resources, or paid asset generation (including credits), even when a card is on file. State the cost and reason and wait. Approval does not carry over to the next purchase. If unsure whether something is free, treat it as paid.
- **Never push without an explicit request.** Commit locally in logical units with clear messages; no need to ask for each commit.
- Work on `main` until the game has users.
- Never commit secrets or signing keys (`.env*`, `*.jks`, `*.p8`, `keystore.properties`).
- `~/projects/workout-tracker` (Corpus) is a separate live product with real users, with its own Vercel and Supabase projects. Never mix them. Reading it for reference is fine; never change it from here.
- **Handoffs:** for multi-step sessions, keep a short `plans/handoff-<topic>-YYYYMMDD.md` (gitignored): what was done, key decisions and why, what was rejected, open follow-ups. Read the newest one at the start of a session.
