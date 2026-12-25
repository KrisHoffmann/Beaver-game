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

Each biome is its own small map with a pond, two or three resources and its own animals. All biomes share one storage.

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
- Chasing off 60% wins the night: a reward, and the next night is harder. Each night adds a fox and 12% health; every fifth night a chief leads them. Losing costs goods, never buildings or beavers, and the same night can be tried again.

## Ideas from Kris (2026-12-25, to be worked out)

**Goal of the whole game:** a village like in Clash of Clans that keeps growing for months, not something that starts over after five hours.

1. **Biomes with outposts.** Each biome has its own animals, resources and raiders, for example snow with walrus and polar bear. The strategic question: can I already defend an outpost against stronger raiders, or will it fail?
2. **Connecting outposts:** a cheap underground tunnel with a canal, or an expensive wall above ground around the whole connection.
3. **Caves below the village**, like Terraria: deeper layers with better ores.
4. **Specialists by doing:** a beaver that has cut 500 stone gets a boost, and a bigger one at 5000. Every kind of animal has its own talent (beaver: wood, yak: gathering plants) and passive skill.
5. **Village charms:** after a boss night, pick one of three cards with different rarity, permanent or for a few days (for example 10% stronger defence).
6. **Losing:** what happens when the main village falls?

**Proposals for these**

- Losing the village never erases it. A lost night costs goods; an outpost can be lost and rebuilt; the main village only gets damaged. Stonehearth has no real ending either: you can settle again with a few villagers and goods. Later, that could be a voluntary "new valley" for experienced players.
- Order: specialists and charms first (small, and they deepen what exists), then one cave layer, then the snow outpost with a tunnel, then walls between places and more biomes.
- Charms count nights won, not days, so nobody has to play every day.

## Risks

- **Fiddly controls:** canal building on a small screen is the biggest unknown, so test it on a phone first.
- **Offline progress:** replaying every floating log for hours away is too slow. Calculate each chain's output rate and cap it by storage.
- **Player-versus-player raids** need servers, cheat prevention and many players. Start with computer-controlled raids.
- **Art** is likely the largest workload. Prove one simple style on one screen first.

## Open questions

1. Raids are built so that the player starts them and nothing happens while away. Kris still has to confirm that this feels right.
