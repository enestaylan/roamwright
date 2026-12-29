---
title: motion/herds
---

# motion/herds

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/herds/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A caravans' camp with its herd, and a caravan that goes out along the road and comes back

`caravanCamp` of `motion/herds/caravan-camp.js` ([Groups and places](place.md)). The beasts of a caravans' camp by a road: the camp's herd at graze on the open ground to the road's side, a file of pack beasts that walks out along the road, halts a while and comes back, and the places the camp's dogs keep to. Every beast is a crowd member on a timed round (motion/crowds/crowd-routine.js), for a crowd registry to draw. Arithmetic only, worker-safe.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { caravanCamp } from 'roamwright/motion/herds/caravan-camp.js';

const at = (along, across) => [across, along], // the camp's road runs south from the origin
  { herd, file } = caravanCamp(mulberry32(7), { at, roads: [[[0, 100], [0, 600]]] });
herd.list.length + file.list.length; // the members of two crowds
```

**Gives back:** The two crowds' members and where each is told to be, and the dogs' spots, `[x, z, count, reach]` (`beastsAbout`, motion/herds/crowd-beasts.js).

## A herd at graze

`grazeHerd` of `motion/herds/herd-graze.js` ([Groups and places](place.md)). A herd at graze, at any number (`layHerd`): it moves on over its pasture together, a step or two at a time with the head down, all facing much the same way, yet no two at one moment; now and then one lifts its head, and those about it one after another; for a while it stands and some lie down; the young keep to their mothers' sides. Each beast is a crowd member on a timed round (motion/crowds/crowd-routine.js), drawn by the crowd's herds (rendering/animals/crowd-herd.js). Arithmetic only, worker-safe.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { grazeHerd } from 'roamwright/motion/herds/herd-graze.js';

const cattle = grazeHerd(mulberry32(7), { count: 12, x: 0, z: 0, radius: 20 });
cattle.length; // the grown and their young, for `addCrowd` with the kind 'herd'
```

**Gives back:** Crowd members, the grown first, then the young; each young one's `mother` is her place in the list. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## A herd that goes down to the water and back, by the hour

`driveToWater` of `motion/herds/crowd-water.js` ([Groups and places](place.md)). Daily watering treks for grazing herds and their herders: assigns a shore offset and departure lead time per member, advances each member toward water and back smoothly on the daily clock, and locates the nearest river or lake edge within walking reach.

```js
import { driveToWater, waterNear } from 'roamwright/motion/herds/crowd-water.js';

const river = { fine: [[40, -30], [40, 0], [40, 30]] },
  shore = waterNear(0, 0, 90, { rivers: [river] }), // the nearest water within 90 metres of the pasture
  herd = [{ ax: 2, az: 1 }, { ax: -3, az: 4 }];
if (shore) driveToWater(herd, { cx: 0, cz: 0, wx: shore.x, wz: shore.z, seed: 7 });
console.log(herd[0].lead, herd[0].trips); // when it sets out, and how often in a day
```

**Made of:**

- `motion/herds/herd-trek.js`: When each beast of a herd sets off for a place they all come to at one hour, so that none walks through another on the way: each goes straight from its place to its new one at an even pace, so how near any two come is known without playing it.

## Beasts grazing in pens and about a village

`pastureHerds` of `motion/herds/pasture-herds.js` ([Groups and places](place.md)). The herds of the pastures about a place, gathered into one crowd for each kind of beast: a herd inside a round pen's rails, one spread in a wide ring about something, or beasts loose each at a spot of its own. Every beast is a crowd member at graze (motion/herds/herd-graze.js, motion/herds/pen-flocks.js), for a crowd registry to draw. Arithmetic only, worker-safe.

```js
import { pastureHerds } from 'roamwright/motion/herds/pasture-herds.js';

const [sheep] = pastureHerds([{ kind: 'sheep', x: 40, z: -10, radius: 12, count: 8 }]);
sheep.list; // the members of a crowd
```

**Gives back:** Each crowd's members and their middle.

## Public, without an example yet

- `motion/herds/crowd-beasts.js`: The animals of streets and yards (dogs, cats, hens): what each does there, and planners that send them along the ways people walk or about a yard, as herds.
- `motion/herds/crowd-herd.js`: Halt-head lowering, lying, and poultry pecking motion curves (worker-safe, no Three.js).
- `motion/herds/herd-layout.js`: Where the beasts of a herd stand, at any number from a handful to thousands: arithmetic only (worker-safe, no Three.js).
- `motion/herds/herd-run-ground.js`: The ground under a running herd, worked out ahead on a worker, so that no beast asks for a height while it runs.
- `motion/herds/herd-run-path.js`: The ways the beasts of a herd run take (herd-run.js): each adult's curve from where it comes from to its place in the ring, how it weaves and settles on it, and how a foal keeps to its mother's flank.
- `motion/herds/herd-run.js`: A running herd a scene can steer, as plain arithmetic (worker-safe, no Three.js): hundreds or thousands of beasts come in from far off along their own curves, gallop, ease down through the slower paces and halt, nearly all at once, each at its place in a ring facing its centre.
  - `motion/herds/herd-run-order.js`: The order a running herd keeps on its lines (`planHerdRun`): who comes behind whom, and how fast each may come and how soon halt, so that none ever runs through another.
- `motion/herds/herd-step.js`: How one beast of a herd goes from act to act: its stride moves on by the ground it really covers; a slow step is a short one; walking, standing, grazing and lying flow into each other; and it bends into its way, the forehand first.
- `motion/herds/pace-step.js`: How one beast of a host or of a running herd goes from pace to pace: its stride moves on by the ground it covers, whatever the pace, so a change of pace is no jump to another moment of a stride; walk, trot and gallop flow into each other, into a halt and into what it does on the way (a buck, a fall).
- `motion/herds/pen-flocks.js`: Flocks and herds that keep to their places, in a pen, a fold, a paddock or a pasture: each beast grazes, looks up, lies down and now and then moves a pace or two within the room it has, on a round of its own (motion/herds/crowd-herd.js).
