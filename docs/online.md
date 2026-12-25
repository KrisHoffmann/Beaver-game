# Online play

| What | Where |
|---|---|
| Hosting | Vercel project `beaver-game` in the team `krishoffmanns-projects` (Pro plan, shared usage). https://beaver-game-gamma.vercel.app |
| Database and accounts | Supabase project `beaver-game` (`nqlcyyjcuyrgbbhuovla`, Frankfurt) in the organization `Krishoffmann`, **Free plan**: pauses after a week without use, 500 MB database |
| Database password | `.env.supabase.local` on Kris' computer (gitignored) |

Both are separate from Corpus. Since 2026-12-25 the Vercel project is connected to `KrisHoffmann/Beaver-game`: **every push to `main` goes live**. The build type-checks but does not run the tests, so run those before pushing.

## How it works

- **Playing needs no account.** Choosing a name in the Colony sheet makes a guest account. An email and password can be added later to open the village on another device. No mail is sent, so a forgotten password cannot be reset yet and email addresses are not verified.
- **The device is in charge of its village.** It saves locally every 5 seconds and online every minute (and when the page is hidden). Every online save has a revision number; when another device saved in between, that newer village replaces the local one.
- **One tab plays.** The last tab that was opened owns the village (`src/tab.ts`); older ones pause and can never save. Before 2026-12-25 an old tab in the background could write its old village over a newer one, which cost Meike two hours of progress until it was restored.
- **Earlier versions (written, NOT applied to the database yet: `20261225210000_village_history.sql`)** are kept in `village_history` by a trigger: every ten minutes of play, and always when a village suddenly shrinks. To restore one: copy `save`, `dam`, `animals` and `nights` back into `villages` and **raise `revision` by one**, so open games take it over. Make a copy of the current row first.
- **Closed tables.** Players cannot read or write tables. They only call the functions in `supabase/migrations`, which check who is asking. Supabase's advisor warns that signed-in players can call these functions: that is intended.
- **Parcels count once.** The sender pays first and gets the goods back when sending fails. The receiver saves the village with the parcel's number in `received`, and only then marks it as taken.
- **Lighthouse.** The server knows what each floor needs and counts gifts under a lock. The game pays first and gets back what was not needed. Costs per floor are in `private.floor_needs`, so changing them takes a migration.
- **Friendly raids** only work when both switched them on (`players.raids_open`). `start_raid` hands over the village, `finish_raid` reports stars and loot, and the friend's own game takes the goods out of the barn once (raid numbers are kept as negative numbers in `received`).
- **Text from other players** is limited on the server and escaped with `esc` in the interface. Saves of friends go through the same decoder as our own.

## Limits to know

- A player can still cheat in their own village, because the device calculates it. Fine among friends. In friendly raids the attacker's device plays the raid on a copy; the server limits what it can report (30 of a good, 100 in all, one raid per friend per 12 hours, three a day on anybody).
- Guests: at most 30 new ones per hour from one internet address.
- Another player's village can be a minute old, or older when they closed the game suddenly.

## Changing the database

1. `supabase migration new <name>`, write the SQL. New functions: take execute rights away from `public` and `anon` in the same file.
2. `supabase db push --linked --dry-run`, then without `--dry-run`.
3. `supabase db advisors --linked` and `node scripts/check-online.mjs`.

## Skills in `.claude/skills`

Copied on 2026-12-25 after a check of their contents, all MIT licensed: `supabase/agent-skills` (c9be0e9), `CloudAI-X/threejs-skills` (9dd1234), `majidmanzarpour/threejs-game-skills` (def2d5b). The generators for images, sound and 3D were left out because they use paid services.
