---
title: geometry/machines
---

# geometry/machines

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/machines/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A crane, a gate, a drawbridge, a lift or an engine of war, of the engine or of my own parts

`buildMachine` of `geometry/machines/machine-kinds.js` ([Wholes](whole.md)). The engine's machines, each a recipe of the parts in this folder with how those move and what they do by themselves, and the one call that builds one where it stands: one of these, or a world's own. What draws them working is `createMachines` (rendering/machines/machines.js), and `createMovingWhole` (rendering/vehicles/moving-whole.js) for one alone.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildMachine } from 'roamwright/geometry/machines/machine-kinds.js';

const yard = new GeometryBuilder();
buildMachine(yard, 'crane', { legs: { high: 5 }, burden: { of: 'crate' } });
buildMachine(yard, 'drawbridge', { wood: 0x6f4a35 }, { state: { open: 0.4 } }); // half drawn up
```

**Gives back:** The joints of each part, where they then are. **Shown by:** [small-world-crane.js](../../examples/small-world-crane.js).

**Made of:**

- `geometry/machines/gate-kinds.js`: What opens and shuts: a gate of two leaves, one that is pushed aside, a portcullis, a drawbridge, a bridge that turns out of a ship's way, a barrier.
- `geometry/machines/lifting-kinds.js`: What lifts: a quay's sheer-legs, a jib that swings its load round, today's crane of iron on its tower, a lift in its guides, the frame over a mine's shaft.
- `geometry/machines/mine-kinds.js`: What runs on a mine's rails: a tub of ore.
- `geometry/machines/siege-kinds.js`: The engines of a siege: a trebuchet, a mangonel and a great bow, each wound, laid and let go; a tower that lets its bridge down on a wall; a ram on its chains.

## A gate, a portcullis, a drawbridge or a barrier of my own

`gateway` of `geometry/machines/gate-parts.js` ([Parts](part.md)). What shuts a way and opens it: the posts of a gateway, a leaf of planks or of bars, a portcullis, the deck of a bridge that is drawn up or turned aside, a barrier's boom. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { gateway, leaf } from 'roamwright/geometry/machines/gate-parts.js';

const wall = new GeometryBuilder();
const { hinges } = gateway(wall, { wide: 3.4, high: 3 });
for (const fits of hinges) leaf(wall, { at: fits.at, fits, iron: 0x2f3033 }); // both, shut
```

## A head-frame, a bucket or an ore tub for a mine of my own

`tub` of `geometry/machines/mine-parts.js` ([Parts](part.md)). What a mine lifts and rolls its ore with: the raking legs over its shaft, the bucket that goes down it, a tub on four wheels. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { tub } from 'roamwright/geometry/machines/mine-parts.js';
import { wheel } from 'roamwright/geometry/vehicles/cart-wheel.js';

const yard = new GeometryBuilder();
const { ends } = tub(yard, { long: 1.9, wide: 1.2 });
for (const fits of ends) wheel(yard, { at: fits.at, fits, spokes: 0 });
```

## A mast, a jib, sheer-legs or a cage for a crane or a lift of my own

`mast` of `geometry/machines/lifting-parts.js` ([Parts](part.md)). What holds a load up in the air: sheer-legs on a quay, a mast and the jib that turns on it, of timber or of a lattice of iron, and the guides and the cage of a lift. Each says with its `hook` or `cage` joint how far its load can go up. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { jib, mast } from 'roamwright/geometry/machines/lifting-parts.js';

const site = new GeometryBuilder();
const { top } = mast(site, { high: 24, wide: 1.6, lattice: true, wood: 0xc79a2c });
jib(site, { at: top.at, long: 18, lattice: true, wood: 0xc79a2c });
```

## A windlass, a rope, a hook with its load or a counterweight for a machine of my own

`trestles` of `geometry/machines/gear-parts.js` ([Parts](part.md)). What turns, hangs and pulls in a machine: drums and the trestles they turn in, a wheel that men tread, blocks, ropes and chains, a hook with what it carries, a counterweight. A gate, a crane, a mill and an engine of war take them alike. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { drum, trestles } from 'roamwright/geometry/machines/gear-parts.js';

const yard = new GeometryBuilder();
const stand = trestles(yard, { wide: 1.4, high: 0.9 });
drum(yard, { at: stand.drum.at, fits: stand.drum, spikes: 4 });
```

**Shown by:** [small-world-crane.js](../../examples/small-world-crane.js).

## An engine of war of my own

`mangonelFrame` of `geometry/machines/siege-parts.js` ([Parts](part.md)). What the engines of a siege are made of: the frames of a trebuchet and a mangonel, the arm, the sling and the shot they throw, a great bow's stand, stock and arms, a tower that is rolled to a wall, a ram's house and its log. All face +z, where they throw and strike. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { mangonelFrame, throwingArm } from 'roamwright/geometry/machines/siege-parts.js';

const camp = new GeometryBuilder();
const { skein } = mangonelFrame(camp, { long: 3.2, wide: 1.2 });
throwingArm(camp, { at: skein.at, fits: skein, cup: true });
```

## An engine on a wall or a crane on a quay in a building's own recipe

`placedMachine` of `geometry/machines/placed-machine.js` ([Wholes](whole.md)). Any machine by its kind's name (a great bow, a crane, one of the world's own) as a part of a larger recipe, standing still: so a wall names the engines on it, and a quay its cranes, beside their stones. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { placedMachine } from 'roamwright/geometry/machines/placed-machine.js';
import { LOOSED } from 'roamwright/motion/machines/machine-work.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
placedMachine(into, { kind: 'ballista', up: 6, row: 3, gap: 12, state: LOOSED, told: { detail: 1 } });
```
