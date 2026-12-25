# Game design

## Kris' original idea

A build-your-town game, a fusion of Clash of Clans and Hay Day, based on animals. You start as a beaver. Your dam is the base you defend, and you keep building it out further.

## Decided by Kris (2026-12-24)

- **Mood:** cosy base builder first, with raids and action as the spice.
- **Raids:** your setup does the work; you prepare, then watch. A **repair beaver** plugs leaks automatically for as long as its hut stands. Hut and beaver can be upgraded.
- **Lead character:** the beaver. Animal neighbours appear in side stories and as helpers that upgrade parts of the base. Playing as another animal is undecided.
- **Camera:** angled top-down, like Clash of Clans and Hay Day.
- **Automation:** Kris wants a Factorio-like layer: wood moves by itself from tree farms to builders and machines. **Canals are the conveyor belts.**

Everything below is a **proposal** until Kris confirms it.

## Core idea: water connects everything

Real beavers dig canals to float wood home. So the conveyor belts are **canals**:

- Tree farm > canal > sawmill > canal > builder or storage. Logs visibly float along.
- **The dam powers the canals.** A higher dam raises the water, so canals reach further and machines run faster.
- **Raids threaten production.** A breach lowers the water, distant canals run dry and machines stop until the repair beaver fixes the leak.
- **Production feeds defence.** Watchtowers and the repair beaver use planks and mud delivered by canal, so a good layout is a good defence.

The main choices: where to route canals, and whether to spend on growth or on a stronger dam.

## Look and view (chosen by Kris, 2026-12-25)

The first cartoon look felt a bit childish. The game is now a real 3D world of small blocks in earthy colours, in the spirit of Stonehearth. All models are written in code (`src/models/`).

- The camera looks down at a fixed angle: pan, pinch to zoom, never turn. That keeps digging straight canals easy with a finger, and lets models leave out the faces nobody sees.
- The map is 40 x 34 tiles on a straight grid, scrollable, with a mini map to jump around.
- Water height is shown by the lake behind the dam, and by grass that is green where water reaches and yellow where it does not.

## Core loop

1. Farm trees; canals carry the wood to machines.
2. Machines make planks and mud bricks for building and defence.
3. Raise or reinforce the dam; the pond grows and opens new space.
4. A raid or storm tests the setup. Watch, see the weak spot, improve the layout.

## Keeping automation cosy on a phone

- Draw canals by dragging a finger; moving buildings is free.
- Short chains: at most two or three steps early on.
- A bad layout is slower, never a dead end.
- Few, large tiles instead of Factorio's huge maps.

## Later depth

- **Neighbours with jobs:** otters speed up canals, moles dig tunnels under other canals, woodpeckers harvest, herons spot raids early.
- **Predators with different targets:** foxes steal stored food, wolves attack huts, a bear smashes the dam.
- **Seasons:** spring floods, summer drought, autumn stockpiling, winter ice that stops canals.
- **New rivers** with other landscapes.

## First playable version

Goal: find out whether laying canals and watching the base survive is fun, before investing in art.

1. Tile map with angled top-down view and placeholder art; pond spreads with dam level
2. Tree farm, canal, sawmill, storage: logs float through and become planks
3. Dam strength, leaks, repair beaver hut
4. One watchtower and one fox or wolf raid
5. Saving, including offline progress

Steps 1, 2, 3 and 5 are built. The repair beaver became a job: helpers and builders fix leaks. Step 4 is next.

Leave out for now: accounts, multiplayer, purchases, neighbours, seasons.

## Direction: a village where animals move in (chosen by Kris, 2026-12-25)

Animals are the reason to build. Each new animal brings a resource, and resources combine into products, as in Hay Day.

- **Canals only carry raw goods and simple products.** Everything can share one canal: machines take what they need and let the rest float through. A full shelf never blocks a canal; the surplus is lost.
- **Combining happens in the kitchen, straight from storage.** New products add recipes, not canals. This keeps the map from getting tangled.
- **Hearts:** an animal's favourite dish earns a heart, and each heart makes that animal help a little better.

Built as the first test: Olive the otter (fish), berries, kitchen (fish pie, berry jam), hearts for the village and Olive.

## Building and beaver families (chosen by Kris, 2026-12-25)

Kris wants the feeling of building in Stonehearth, and levels like the buildings and troops in Clash of Clans.

- The player places and moves buildings, paths and decoration. Moving is free. Beavers walk to the barn for material and build; the building rises block by block.
- Every grown beaver has a job: helper (everything), builder, woodcutter or miner. Specialists are faster but do only their trade; helpers and builders also build and repair leaks. A guard is planned together with raids.
- Stone is new. It comes from boulders that never run out. Felled trees grow back.
- **Lodge levels grow the family:** 1: one beaver. 2 (20 stone, 3 planks): a baby. 3: leather gear, stronger. 4: the baby grows up and a new one is born. 5: golden armour, a watchtower, and everyone works.
- The dam level sets how many of each building are allowed, up to four lodges.

### Biomes (proposal, Kris likes the idea)

Each biome is its own map with a pond, two or three resources and its own animals.

| Biome | Animals | Resources | Twist |
|---|---|---|---|
| Forest pond (built) | beaver, otter | wood, fish, berries | leaks |
| Marsh | frogs, heron | reeds, lily pads, clay | shallow, winding canals |
| Mountain stream | goat, marmot | stone, herbs, ice | fast water, frozen canals |
| Coast | seal, crab | salt, shells, seaweed | tides |

Recipes that mix biomes give a reason to go back.

## Night raids (built 2026-12-25, first version)

- **The player lets night fall**, so every night is a choice: am I ready? Nothing is stolen while the player is away, and closing the game sends the foxes home.
- Foxes take the quickest way to the barn. They bite through fences (6 bites), gates (14) and walls (24), but prefer an opening when that is quicker. Canals slow them down, like a moat.
- Defence: watchtowers, guards (a beaver that does no other work), walls and gates. Guards that are bitten too often sit down for a while.
- Chasing off 60% wins the night: a reward, and the next night is harder. Each night adds a fox and 12% health; every fifth night a chief leads them. Losing costs goods and damages a building, and the same night can be tried again.

## Outposts, guilds and charms (built 2026-12-25, first version)

**Goal of the whole game (Kris):** a village like in Clash of Clans that always expands and keeps growing for months.

**Decided by Kris:** the main village can be damaged but never wiped. Outposts can really be lost.

- **Places:** valley, cave and snow each have their own map, dam, storage, animals and raiders (`src/sim/lands.ts`, `realm.ts`). The World button switches between them. Dam level 2 opens the cave; the snow needs the cave first.
- **Cave:** solid rock. The player marks rock, miners dig it. Deeper means better ore (iron, gold, crystal) but slower digging. Crawlers come out of the dug tunnels, so digging also opens ways in.
- **Snow:** yaks, polar bears, Wally the walrus (clams), gold and herbs. Wolves have 2.4 times the health of foxes.
- **Outpost raids come by themselves**, once an hour of play and never while away, with an alarm five minutes before. Calling them before the alarm pays 25% more. Few and big instead of many and small: Stonehearth players complained about constant small attacks.
- **Three lost nights in a row and the outpost falls, and whoever is there is really lost** (decided by Kris: losing must be something to avoid). Before the last night the player can bring up to three animals to safety in the valley, which weakens the defence. They can go back when the danger is over, or stay in the valley if the outpost falls (`src/sim/refuge.ts`).
- **Lost nights damage** one or two buildings, which stop working until helpers or builders repair them for free.
- **Connections:** a tunnel (three levels) is cheap. The walled road to the snow is expensive, carries more, closes one side to wolves and makes defenders 30% stronger. Per good the player chooses: to the valley, to the outpost, or stay. Outposts have no planks of their own, so they depend on the connection.
- **Specialists by doing:** 100, 500, 2000 and 5000 goods in a trade give +10, 25, 45 and 70% speed for good. Talents: beaver wood, mole mining, yak gathering and carrying, bear guarding.
- **Guilds** (Kris' idea, to keep many animals manageable on a phone): one group per trade with plus and minus. The guild hall teaches a whole guild, up to level 6, for all places together.
- **Charms:** after each chief (every fifth night won) pick one of three cards: common (5 nights won), rare or legendary (mostly forever). They count nights won, not days, so nobody has to play every day.
- Balance check by simulation: one tower and one guard hold the first cave night; the first snow night needs two level 2 towers and two guards, which hold about five cave nights or three in the snow; night 17 in the snow needs more than four level 4 towers and five guards.

## Dam levels and pace (extended 2026-12-25)

First real play: a new player reached dam level 3, then the maximum, within 28 minutes, with a level 1 barn and no night survived. The dam now has nine levels.

- **No waiting times** (Kris' decision): you can always keep playing. Higher levels simply take more farming.
- Measured in a real village: one connected tree farm at level 1 gave about 20 planks a minute (six farms: 120), later halved. Planks never slow a good village down, so storage (barns), stone and ore set the pace.
- Ore gets harder: stone, iron, gold, crystal take longer in that order, and iron, gold and crystal ask for miner rank 1, 2 and 3 (`mineSeconds`, `oreRank`). Six mole miners cut about 97 stone or 25 crystal a minute without experience, 115 and 38 with rank 3.
- From level 3 on the dam also asks for nights survived (`damNights`).
- `node scripts/watch-play.mjs` logs how the online villages grow, to tune this with real play.

Raiders come from one side in the first night, two from night 2, three from night 5 (`src/sim/fronts.ts`). The sides are fixed per night, so the night screen and the small map show the tracks beforehand and a lost night can be prepared for.

Raiders in the valley want different things (`src/sim/pack.ts`), so one wall around the barn is not enough: foxes steal from the barn, boars (from night 3) break sawmills, farms and kitchens, badgers (from night 5) bite through walls quickly and break watchtowers. A broken building does nothing until the player pays for the repair in logs and stone; never in planks, because the sawmill may be the broken one. Homes are never attacked. Replayed on a real village with one level 2 tower: night 3 is won, night 5 one time in three; three level 2 towers win night 5 every time.

Dishes give hearts, and a full row is a feast that counts for more. When a chief is beaten in the valley (every fifth night) all hearts start again, so the boosts never pile up for good.

Second look at real play: everything in the barn was full for ten minutes, while the village waited for iron that was not being sent home. So farms give half of what they did (about 10 a minute at level 1), barns hold a third more, and the advice now says when the barn is full or which ore is missing.

## Production lines, food and watch by day (built 2026-12-25)

Asked for by Kris and the players: complexity should grow towards Factorio at higher dam levels.

- **Lines:** dam 4 workshop (3 planks > crate), dam 5 smithy (2 iron + 2 logs > tool), dam 6 wheelwright (crate + tool > wheel). Dam levels from 5 and big upgrades ask for these. A **loading dock** ships one chosen good out of the barn. A machine that has enough of one good lets the surplus float on, so a mixed canal does not jam as long as there is a way out.
- **Hearts** cost 1, 2, 3, 5 and 8 dishes, so a feast takes nineteen. The kitchen can keep cooking by itself.
- **Food:** from dam 3 grown animals in the valley eat fish, berries and clams. Hungry animals work at 60%; nobody starves. Outposts do not eat yet.
- **Walls:** fence > stone > iron > crystal, and gate > iron gate, for the difference in price, one piece or the whole line. **Rams** (from night 6) break up to four pieces. Broken walls are remembered and can be put back at once.
- **Thieves by daylight** from dam 5, every nine minutes of play, from another side each time and without warning. Work goes on, it does not count as a night, and it never happens while nobody plays.
- **Overview:** the bar at the top opens a list of all goods with what came in and went out over the last minute (measured, not calculated).
- **Turning** is only for the looks: canals connect on every side.

## Learning the game (built 2026-12-25)

The tutorial has a chapter per dam level up to 6, with unfinished chapters on top. After an update, existing players see a short “what is new” once per device; it stays in the menu.

Five short introduction cards, then nine first steps in the advice at the top (sawmill, nursery, two canals, lodge, watchtower, walls, first night, dam). Menu > Restart the tutorial shows the cards again and then a list with what the village already has ticked off (`src/ui/lessons.ts`). Outposts have their own list, which opens when one is founded. The button that is needed lights up and signs hang above the buildings (`src/ui/hint.ts`, `guide.ts`). "How to play" is always in the menu. Dragging from building to building always makes a canal: it finds its own way when the drawn line is blocked. On a laptop: drag or right mouse button, wheel, arrow keys or WASD.

## Colonies (built 2026-12-25, first version)

A colony is a group of up to 20 friends, joined with a code or an invitation link. Members visit each other's places, send goods (five parcels a day per friend) and lend a guard for three nights (two a day). A guard on loan goes to the outpost in most danger. The colony list shows whose outpost is about to fall. How it works: `docs/online.md`.

**Next ideas**

- More biomes from the table above; a road for other places; outposts next to each other on one map.
- Raids between players: attack a copy of somebody's village, as in Clash of Clans. Accounts and online villages exist now; still needed: choosing an attack, rules for loot and protection, and a server that replays the raid so nobody can cheat.
- Depth that Stonehearth has and this game lacks: needs and moods (sleep, food, comfort), furniture and items with quality, traits, designing houses, visitors and events. Proposed first: food and comfort that set a village mood, then travelling visitors.

## Risks

- **Fiddly controls:** canal building on a small screen is the biggest unknown, so test it on a phone first.
- **Offline progress:** replaying every floating log for hours away is too slow. Calculate each chain's output rate and cap it by storage.
- **Player-versus-player raids** need servers, cheat prevention and many players. Start with computer-controlled raids.
- **Art** is likely the largest workload. Prove one simple style on one screen first.

## Open questions

1. Is a big raid once an hour of play the right pace?
2. Are the daily limits on parcels and guards right?

## Trade, seasons, splitters and playing together (2026-12-25)

Kris approved all of these; numbers and details are first guesses.

- **Traders** (dam 2): up to three orders, no deadlines. They only ask for what the village can make and pay with ore; every fifth order gives a charm. This gives production lines a goal besides the dam.
- **Seasons** (dam 2): fifteen minutes of play each, only while playing. Autumn farms 140%, winter 50% with 140% appetite.
- **Splitters**: digging out of a running canal adds one. In turns, or one good to the side.
- **Lighthouse**: five floors, built by the whole colony, 4% work speed per floor for every member.
- **Friendly raids**: opt-in, guards go along, small loot, nothing breaks for the friend, and a prize for holding out.

### Slower progress, from play data and feedback

Bob said that fish overflowed and progress was too fast. Measured in the real villages on 2026-12-25, both at dam 3: 8.6 fish a minute against 1.4 eaten, 125 stone a minute for Meike, everything at its cap except iron, and all open building places filled in 3 to 7 minutes.

- Fish and berries are slower, animals eat twice as much, and lodges from level 3 ask for fish and berries.
- Stone takes longer. Level 3 upgrades and dam 3 cost about twice as much.
- Every next building of a kind costs more (Kris).
- Fewer watchtowers per dam level, with new defences instead (Kris): beehive (3), catapult (5), signal fire (7).
- Watchtowers show their reach as a circle (Kris).

Expected time per dam step from the measured rates: 2 to 3 about 20 minutes, 3 to 4 between 20 and 50 minutes, plus barns, iron and nights.
