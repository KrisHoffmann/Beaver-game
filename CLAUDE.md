# CLAUDE.md: Beaver Game

A mobile base-building game (Clash of Clans meets Hay Day) with animals. You start as a beaver; your dam is the base you expand and defend. `beaver-game` is a working title.

- `docs/game-design.md`: the concept, core loop, first playable version and open questions. **Read before designing or building a feature.** It separates Kris' decisions from proposals.
- **Status:** playable forest village. Canals shared by logs, planks, fish and berries, sawmill, kitchen cooking from storage, two animals with hearts (beaver Benny, otter Olive), three dam levels, leaks, saving, offline progress, sound. Not built yet: more animals and biomes, raids, building placement, native builds.

Keep this file short: current rules and state only. Feature history and the "why" go in `docs/<topic>.md`, linked from here.

## Commands

| Command | What |
|---|---|
| `npm run dev` | Dev server; also reachable from a phone on the same network if WSL networking allows it |
| `npm test` | Simulation tests (Vitest) |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm run build` | Type-check plus production build |

Before each commit: tests, typecheck and lint pass. For visual changes, also look at the running game.

## Stack

TypeScript, Phaser 4, Vite, Vitest. Planned: Capacitor for iOS/Android, with the game **bundled in the app** (not a remote URL like the workout tracker) so it works offline. Phaser 4 is recent: check its docs and types in `node_modules/phaser` instead of relying on Phaser 3 knowledge. TypeScript stays below 6.1 until `typescript-eslint` supports newer versions.

## Architecture

- `src/sim/`: game rules as pure functions, `state in, state out`. No Phaser, no browser APIs, no `Date.now()` or `Math.random()`; pass time and randomness in. ESLint enforces this. It keeps rules testable and lets a server reuse them later.
- `src/art/`: all illustrations as SVG code, with one shared outline colour. `src/scenes/textures.ts` renders them at screen sharpness.
- `src/scenes/`: the Phaser world. It draws state and passes input to the simulation; it contains no game rules. `paint*.ts` paint large layers only when they change; the classes animate.
- `src/ui/`: HTML interface on top of the canvas (counters, buttons, sheets). Buttons use `data-act`, handled in `BaseScene.act`.
- `src/sim/balance.ts`: every tunable number (costs, rates, caps). No magic numbers elsewhere in the simulation.
- `advance(state, now)` replays fixed steps for short gaps. For long absences it replays two minutes and scales up what the second minute earned, capped by storage.
- Saves (`src/sim/save.ts`) have a version number. When `BaseState` changes, update the decoder and its test; when old saves would break, raise the version and migrate them. Changing the map can also affect old saves.

## Conventions

- Code, comments, docs and commits in English.
- Files at most 300 lines (ESLint enforces this). Split by responsibility.
- Mobile-first, portrait, touch targets of at least 44 px.
- Visual quality matters to Kris: new things get proper illustrations, animation and sound feedback, not placeholders.
- No emoji as icons in the game; use proper art or SVG.
- Player-facing text: put it in per-language files, with a check that languages stay in sync, as soon as a second language is added.
- Every simulation rule gets a test.
- Record the source and license of every third-party asset in `docs/assets.md`.

## Working with Kris

- **Never spend money without asking.** No purchases, upgrades, paid resources, or paid asset generation (including credits), even when a card is on file. State the cost and reason and wait. Approval does not carry over to the next purchase. If unsure whether something is free, treat it as paid.
- **Never push without an explicit request.** Commit locally in logical units with clear messages; no need to ask for each commit.
- Work on `main` until the game has users.
- Never commit secrets or signing keys (`.env*`, `*.jks`, `*.p8`, `keystore.properties`).
- `~/projects/workout-tracker` is a separate live product. Reading it for reference is fine; never change it from here.
- **Handoffs:** for multi-step sessions, keep a short `plans/handoff-<topic>-YYYYMMDD.md` (gitignored): what was done, key decisions and why, what was rejected, open follow-ups. Read the newest one at the start of a session.
