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
- **Closed tables.** Players cannot read or write tables. They only call the functions in `supabase/migrations`, which check who is asking. Supabase's advisor warns that signed-in players can call these functions: that is intended.
- **Parcels count once.** The sender pays first and gets the goods back when sending fails. The receiver saves the village with the parcel's number in `received`, and only then marks it as taken.
- **Text from other players** is limited on the server and escaped with `esc` in the interface. Saves of friends go through the same decoder as our own.

## Limits to know

- A player can still cheat in their own village, because the device calculates it. Fine among friends; raids between players need the server to check.
- Guests: at most 30 new ones per hour from one internet address.
- Another player's village can be a minute old, or older when they closed the game suddenly.

## Changing the database

1. `supabase migration new <name>`, write the SQL. New functions: take execute rights away from `public` and `anon` in the same file.
2. `supabase db push --linked --dry-run`, then without `--dry-run`.
3. `supabase db advisors --linked` and `node scripts/check-online.mjs`.

## Skills in `.claude/skills`

Copied on 2026-12-25 after a check of their contents, all MIT licensed: `supabase/agent-skills` (c9be0e9), `CloudAI-X/threejs-skills` (9dd1234), `majidmanzarpour/threejs-game-skills` (def2d5b). The generators for images, sound and 3D were left out because they use paid services.
