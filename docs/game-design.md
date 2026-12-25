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

## Map view

The prototype uses a straight grid with objects drawn at an angle, not the diamond grid of Clash of Clans. The whole map fits a portrait phone with 48 px tiles, and straight drags are easier with a finger. This only affects `src/scenes/`, so it can still change.

## Showing water height from above

The height is shown by how far the pond spreads over the tiles, darker colour for deeper water, wet or dry canals, and a level gauge on the dam.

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

Steps 1, 2, 3 and 5 are built as a prototype (2026-12-24). Building placement and moving are not in yet.

Leave out for now: accounts, multiplayer, purchases, neighbours, seasons.

## Direction: a village where animals move in (chosen by Kris, 2026-12-25)

Animals are the reason to build. Each new animal brings a resource, and resources combine into products, as in Hay Day.

- **Canals only carry raw goods and simple products.** Everything can share one canal: machines take what they need and let the rest float through. A full shelf never blocks a canal; the surplus is lost.
- **Combining happens in the kitchen, straight from storage.** New products add recipes, not canals. This keeps the map from getting tangled.
- **Hearts:** an animal's favourite dish earns a heart, and each heart makes that animal help a little better.

Built as the first test: Olive the otter (fish), berries, kitchen (fish pie, berry jam), hearts for Benny and Olive.

### Biomes (proposal, Kris likes the idea)

Each biome is its own small map with a pond, two or three resources and its own animals. All biomes share one storage.

| Biome | Animals | Resources | Twist |
|---|---|---|---|
| Forest pond (built) | beaver, otter | wood, fish, berries | leaks |
| Marsh | frogs, heron | reeds, lily pads, clay | shallow, winding canals |
| Mountain stream | goat, marmot | stone, herbs, ice | fast water, frozen canals |
| Coast | seal, crab | salt, shells, seaweed | tides |

Recipes that mix biomes give a reason to go back.

## Risks

- **Fiddly controls:** canal building on a small screen is the biggest unknown, so test it on a phone first.
- **Offline progress:** replaying every floating log for hours away is too slow. Calculate each chain's output rate and cap it by storage.
- **Player-versus-player raids** need servers, cheat prevention and many players. Start with computer-controlled raids.
- **Art** is likely the largest workload. Prove one simple style on one screen first.

## Open questions

1. Do raids come at a moment the player chooses, or on a timer? Proposal: the player starts them, plus announced storms.
2. Can raids happen while the player is away? Proposal: no, to keep it cosy.
