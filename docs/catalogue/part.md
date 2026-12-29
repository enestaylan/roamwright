---
title: Parts
---

# Parts

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

What a whole is put together from: a hand, a garment, a wall, a floor, a wheel. Take one to make a kind of your own.

Level 2 of 6; made of: [Matter and motion](matter.md); goes into: [Wholes](whole.md). [All needs](README.md).

## A backpack, a sports bag or a cloth bag put down on a floor or a bench

`carriedBag` of `geometry/props/carried-bags.js`. Bags of today where people put them down: a pack for the day, a long bag for sport, a bag of cloth. One part makes them all, by its measures.

```js
import { GeometryBuilder } from 'roamwright';
import { carriedBag } from 'roamwright/geometry/props/carried-bags.js';

carriedBag(new GeometryBuilder(), { color: 0x2f4a6a }); // a pack for the day
carriedBag(new GeometryBuilder(), { wide: 0.58, high: 0.28, deep: 0.27, zip: 'along', handles: 0.16, straps: 0, pocket: 0 }); // for sport
carriedBag(new GeometryBuilder(), { wide: 0.38, high: 0.38, deep: 0.1, zip: 'none', handles: 0.24, straps: 0, pocket: 0 }); // of cloth
```

## A ball, balls on a rack in a sports hall or a shop

`playBall` of `geometry/props/ball-parts.js`. Balls to play with, and the rack they are kept on between two games.

```js
import { GeometryBuilder } from 'roamwright';
import { ballRack, playBall } from 'roamwright/geometry/props/ball-parts.js';

playBall(new GeometryBuilder(), { wide: 0.24, color: 0xc4622d }); // for basketball
playBall(new GeometryBuilder(), { wide: 0.65, color: 0x4f7fa8, seams: 0 }); // to sit and stretch on
ballRack(new GeometryBuilder(), { across: 5, down: 3, balls: [0xc4622d, 0xe6e2d4, 0x2f5f9a] });
```

## A balustrade round a terrace or a roof, an urn, a stone bench, a garden pool with a fountain, a square's great fountain of bowls

`balustrade` of `geometry/towns/terrace-parts.js`. What a terrace, a stair head or a formal garden is furnished with in stone: a balustrade of turned balusters between newels, an urn with a clipped bush, a bench, a round basin with its fountain, the bowls of a great one. Each stands on its joint, its front to +z, is built into a house's site (`houseKit.site`), and says what stops a walker. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { balustrade, fountainTiers, gardenBasin, stoneBench, stoneUrn } from 'roamwright/geometry/towns/terrace-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { newels } = balustrade(into, { line: [[-6, 0], [-6, 5], [6, 5], [6, 0]] }); // round three sides of a terrace
for (const { at } of newels) stoneUrn(into, { at });
stoneBench(into, { ahead: 2, aside: 3, pair: true });
const { water } = gardenBasin(into, { ahead: 12, wide: 5, spout: 2.2 }); // where the world lays its water, `wide` across
gardenBasin(into, { ahead: 24, wide: 6 });
const { bowls } = fountainTiers(into, { ahead: 24 }); // a great fountain's middle, two bowls one over the other
```

## A bank for a road, a dismantled causeway, the rim of a crater, what a blast has burned, a trench with its spoil, a pit on ground that is not cut

`earthBank` of `geometry/towns/earthwork-parts.js`. Earth that was dug, blown up or heaped, as parts that lie on a land's own ground: the bank of an old road, whole or broken into lengths, the rim of a crater, the burned ground of a blast, a trench between the banks of its own spoil, and the dark mouth of a hole where the ground itself is not cut.

```js
import { blastPit, craterRim, dugTrench, earthBank, holeMouth } from 'roamwright/geometry/towns/earthwork-parts.js';

earthBank(into, { line: [[0, 0], [60, 20], [140, 10]], runs: [5, 9], gaps: [3, 6], groundAt });
craterRim(into, { wide: 7, groundAt });
blastPit(into, { wide: 12, groundAt });
holeMouth(into, { wide: 0.9, deep: 1.7, groundAt });
dugTrench(into, { line: [[-8, 0], [8, 0]], wide: 1.6, spoil: 'right', groundAt });
```

## A bare foot, in any skin

`foot` of `geometry/people/foot-part.js`. A bare foot by itself, with its toes and their nails, up to where the shin begins: for a leg of your own making, a statue, or a giant.

```js
import { GeometryBuilder } from 'roamwright';
import { foot } from 'roamwright/geometry/people/foot-part.js';

const into = new GeometryBuilder();
foot(into, { skin: 0x3f6fae, side: 'left', toes: 4 });
```

**Shown by:** [scenes-bench.js](../../examples/scenes-bench.js).

## A bark canoe, a skin boat or a light boat of hide over ribs, whole or stove in

`barkCanoe` of `geometry/props/bark-canoe.js`. A canoe of bark sewn over ribs, as it lies ashore or floats: a skin in strips with its seams, gunwales lashed along both sides, a keel inside, close ribs and thwarts, and both its ends turned up. One that has been stove in is torn through its belly.

```js
import { GeometryBuilder } from 'roamwright';
import { barkCanoe } from 'roamwright/geometry/props/bark-canoe.js';

barkCanoe(new GeometryBuilder(), { long: 4.4, wide: 0.96, torn: [0.42] }); // along z, a hole in it
```

## A barrow, the crater of a blast, a pit that burned, a low hill with a flat top

`domeRows` of `geometry/land/round-earth.js`. Earth heaped or dug round a middle, as rows of points (geometry/land/earth-forms.js lays them): a barrow, a hill with a level top, a bowl a blast has left, a patch of ground a little higher than the land's. Each follows the ground it lies on and goes under it at its edge.

```js
import { bowlRows, domeRows } from 'roamwright/geometry/land/round-earth.js';

const ground = (x, z) => 0.05 * x;
const barrow = domeRows({ x: 0, z: 0, wide: 9, height: 2.2, ground });
const crater = bowlRows({ x: 20, z: 0, wide: 7, ground, rings: [[0.5, 0.1], [0.8, 0.5], [1, -0.2]] });
```

## A basement's front court, a light well or the way down to a door under the street

`layAreaway` of `geometry/premises/areaway.js`. A narrow court dug down along a house, before the doors or the windows of a storey that lies under the street: walls that hold the land back, with a rail on them, open where steps lead down. Its floor is laid with the ground (`groundAround`). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layAreaway } from 'roamwright/geometry/premises/areaway.js';

const house = [[0, 0], [0, 8], [12, 8], [12, 0]],
  dug = layAreaway({ house, outline: [[2, 8], [2, 9.6], [10, 9.6], [10, 8]], y: -2.4, top: 0, open: [[2, 8.8]], rail: { colour: 0x222222 } });
dug.build(new CityFaces());
dug.solids.length; // the walls and the rails on them
```

## A basket, a jug, a mallet, a water seller's skin or a porter's load for somebody of a crowd in another time

`carriedNumbers` of `geometry/people/carried-of-old.js`. What people carried before there were bags from shops: a basket or a jug in the left hand, a mallet in the right, a load on a porter's back: a corded bale, a cask, a sack or a skin of water. Each takes other numbers, so that a basket is a fisher's creel or a flower girl's, and a load a pedlar's pack or a hay carrier's bale. They are named among a person's things as those of today (carried-today.js) and dressed people have them by a row (rendering/world/dressed-people.js).

```js
import { carriedNumbers } from 'roamwright/geometry/people/carried-of-old.js';
import { carriedToday } from 'roamwright/geometry/people/carried-today.js';

const has = [['back load', 0x8a7a5e, { wide: 0.34, high: 0.8 }], ['hand basket', 0x9a7d4e]];
const sellsWater = [['back load', 0x3a2618, { of: 'skin', high: 0.7 }]];
carriedToday(has, 0.2); // parts for `crowdArrays`
carriedNumbers('jug', { high: 0.4 }); // all of a taller one
```

**Gives back:** Its numbers, those told over the usual ones.

## A basket's cane, a handle, a cork, what floats in a bowl, or the sherds of a broken jar

`wickerBody` of `geometry/props/ware-parts.js`. What else is on a shelf's pots and baskets: a body woven of cane, a handle and a cork; and a pot in pieces. The bodies of pots and casks are in `vessel-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { sherds, wickerBody } from 'roamwright/geometry/props/ware-parts.js';

const into = new GeometryBuilder();
wickerBody(into, { wide: 0.5, high: 0.4 });
sherds(into, { at: standing(1.4, 0, 0), wide: 0.5, flung: 1.6, color: 0xa8623c });
```

## A battle line of many like troops, and their orders, in a few rows

`troopsInLine` of `motion/troops/troop-rows.js`. Several troops told once: a battle line of like troops side by side, the orders they are given one after another, and the troops of one scene taken over into another. What they give are the rows a scene's data holds (`troops`, and the events of its set).

```js
import { ordersInTurn, troopsInLine, troopsLike } from 'roamwright/motion/troops/troop-rows.js';

const lanes = [-24, -8, 8, 24],
  wedges = troopsInLine('wedge', lanes, { x: -62, faceX: 300, standard: 2, like: { body: 'soldier', kind: 'trooper', n: 36, wide: 12 } }),
  events = ordersInTurn({ set: 'field', troop: 'wedge', lanes, at: 0.6, apart: 0.3, inTurn: 3, x: -18, seconds: 30, faceX: 300 }),
  hidden = troopsLike(wedges, { hide: true });
```

**Gives back:** The troops by name.

## A bay, a lake or a flood chopped up by a storm, until it calms

`createWaterChop` of `rendering/water/water-chop.js`. Water chopped up by a wind: short, silty crests in ranks that run in at a shore, rise as they come and are spent at the waterline. Each is a low ridge, steeper on the side it runs to, its crest torn into foam. All of them are one draw. The sheet they lie on is the world's own; let the group sink under it, and the water is still.

```js
import { Scene } from 'three';
import { createWaterChop } from 'roamwright/rendering/water/water-chop.js';

const scene = new Scene();
const chop = createWaterChop({ count: 200, near: 4, far: 60, half: 40, shore: x => 9 + (x * x) / 56, parent: scene });
chop.update(2.5); // each frame, the seconds
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## A beach of small stones, a river's gravel bar

`planShingle` of `geometry/land/shingle.js`. Shingle by the thousand: small dark stones lying flat on a shore in the band the water wets and the bank it heaps, thick where one comes ashore and thinner beyond, as the wash sorts them. One instanced draw for a whole beach. Worker-safe.

```js
import { mulberry32 } from 'roamwright';
import { planShingle } from 'roamwright/geometry/land/shingle.js';

const { count, matrices, colours } = planShingle({
  area: [-10, -10, 10, 10],
  ground: (x, z) => z * 0.1,
  level: 0,
  count: 2000,
  random: mulberry32(8),
});
```

**Gives back:** How many lie there, and each one's matrix and linear colour.

## A bear skin or a fur over a bed, a bench or a floor

`peltGeometry` of `geometry/animals/pelt.js`. A beast's skin spread flat, its legs slit and lying out to either side: thick fur, darker along the back, short locks lying towards the rump. It hangs over the edges of what it lies on, and humps over those who sleep under it.

```js
import * as THREE from 'three';
import { peltGeometry } from 'roamwright/geometry/animals/pelt.js';

const pelt = new THREE.Mesh(peltGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
```

**Gives back:** The geometry, with its colours; it is seen from both sides.

## A beast of a film that carries somebody in its claw or its jaws

`createClawHold` of `motion/acting/held-by-beast.js`. Somebody in the grip of a beast of a film's cast: hanging from the claw of one that carries him, or limp in the jaws of one that bears him off. Given to `createLimbedActing` as `holds` and `hangs`.

```js
import { createClawHold } from 'roamwright/motion/acting/held-by-beast.js';
import { createLimbedActing } from 'roamwright/motion/acting/limbed-acting.js';

const caught = new Map(); // whom each beast holds
const holds = createClawHold({ whom: beast => caught.get(beast), palm: beast => beast.rig.bones.forePalmR });
const acting = createLimbedActing({ ground: (x, z) => 0, holds });
```

**Gives back:** Called each frame before the beast moves: puts him in his place, and tells whether it holds him.

## A beast that wears straps and weapons, or holds an axe

`strapTrunk` of `geometry/animals/beast-gear.js`. What a beast wears and bears, drawn into its own skin so that it goes with every breath and step: straps crossed over its trunk, blades hung on them, an axe with two blades in its hand. Each is told to `limbedSkins` in `dress`.

```js
import { hangBlades, strapTrunk } from 'roamwright/geometry/animals/beast-gear.js';
import { limbedAtOnce } from 'roamwright/geometry/animals/limbed-body.js';
import { PROWLER } from 'roamwright/geometry/animals/limbed-builds.js';

const straps = [{ along: 0.2, lean: 0.17 }, { along: 0.2, lean: -0.2, off: 0.024 }];
const skin = limbedAtOnce(PROWLER, {
  level: 1,
  dress(builder, body) {
    strapTrunk(builder, body, straps);
    hangBlades(builder, body, [{ strap: straps[0], round: 0.95, long: 0.42 }]);
  },
});
```

## A beast with swords for hands

`meldBlade` of `geometry/animals/saurian-gear.js`. Iron that has grown to a great reptile: a sword whose tang goes up inside its forearm. Told to `saurianWork` in `dress`, and drawn into the beast's own skin.

```js
import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { meldBlade } from 'roamwright/geometry/animals/saurian-gear.js';

const skin = saurianAtOnce(THEROPOD, { level: 1, dress: (builder, body) => ['L', 'R'].forEach(side => meldBlade(builder, body, side)) });
```

## A bed of coals, the legs of a brazier, a pot's chain or a torch for a hearth of my own

`coals` of `geometry/props/fire-parts.js`. What burns out of doors is put together from: splayed legs, a chain to hang a pot by, coals, and the stave of a torch. A camp and a street have braziers and cookfires, so a page's first load has it; lamps and lanterns are in `light-parts.js`. What burns gives back the joint `flame`.

```js
import { Matrix4 } from 'three';
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coals } from 'roamwright/geometry/props/fire-parts.js';

const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
const { flame } = coals(kit, { at: new Matrix4(), wide: 0.9, heap: 0.09, count: 60 });
coals(kit, { at: new Matrix4(), wide: 0.9, heap: 0.12, count: 30, lit: false }); // some have burnt out
```

## A bed of flowers at a tree's foot, in a park, a square or a front garden

`flowerBed` of `geometry/plants/flower-bed.js`. Bedding flowers: low plants set close over a piece of ground, each a tuft of leaves with its blossoms over it, for the foot of a tree, a bed or a tub.

```js
import { flowerBed } from 'roamwright/geometry/plants/flower-bed.js';

// a ring of red ones round a trunk
const { position, normal, color, index } = flowerBed({ points: roundOutline(0, 0, 1), hollow: { x: 0, z: 0, r: 0.3 }, groundAt: () => 0, blossoms: [0xb3202a] });
```

**Gives back:** One mesh, seen from both sides, its colours linear; `count` plants.

## A bed of planks on an axle, with sides, to make a cart of my own

`axle` of `geometry/vehicles/cart-frame.js`. What a cart or a wagon stands and is loaded on: its axles, the frame that holds them together, the bed of planks, and the sides round it. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { axle, bed, sides } from 'roamwright/geometry/vehicles/cart-frame.js';

const cart = new GeometryBuilder();
const under = axle(cart, { high: 0.8, wide: 1 }); // as high as wheels of 0.8 m carry it
const { deck } = bed(cart, { at: under.bed.at, long: 1.4, wide: 0.8 });
sides(cart, { at: deck.at, fits: deck, high: 0.25 });
```

## A bell in a belfry, a gate or a ship's waist; a hatch or a trapdoor in a floor

`hungBell` of `geometry/towns/belfry-parts.js`. What hangs and opens at the head of a tower: a bell in its yoke, a hatch over the head of a stair. Each is built into a house's site (`houseKit.site`), among the posts, beams and roofs of the parts beside this one. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { floorHatch, hungBell } from 'roamwright/geometry/towns/belfry-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { mouth } = hungBell(into, { up: 3.2, wide: 1.1 }); // 3.2 m is the underside of the beam it hangs from
floorHatch(into, { aside: 1.5, wide: 1, open: 1 }); // its leaf thrown right back
```

## A belt, and things to hang on it

`beltWith` of `geometry/people/belt-part.js`. A belt by itself, and with what hangs on it: round clothes on a stand, round a body of your own, or lying on a table.

```js
import { GeometryBuilder } from 'roamwright';
import { beltWith } from 'roamwright/geometry/people/belt-part.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const into = new GeometryBuilder();
const { belt } = beltWith(into, { colour: 0x33261a, pouch: { colour: 0x7a4a2a } });
buildTool(into, 'hammer', { at: belt.leftHung.at });
```

**Gives back:** The joints of each part by its name. **Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## A bench at the edge of a terrace, with its feet and yours on the ground

`offBrink` of `geometry/ground/off-brink.js`. A bench, a stall or a pair of binoculars at the edge of a terrace, moved back until it stands on it whole, with room for the feet of whoever uses it.

```js
import { offBrink } from 'roamwright/geometry/ground/off-brink.js';

const terrace = [[0, 0], [10, 0], [10, 6], [0, 6]];
console.log(offBrink(terrace, { x: 5, z: 5.5, yaw: 0 }, { before: 1.1, half: 0.9 })); // { x: 5, z: 4.7 }: it looks out over the edge at z 6
```

**Gives back:** `x`, `z`. **Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

## A bicycle, or a thin wheel with spokes for a light vehicle

`spokedWheel` of `geometry/vehicles/bicycle.js`. The parts of a bicycle: `spokedWheel`, a thin tyre with wires to its hub, `carrierBox`, in which a cook's dishes are carried, and `cycleFrame`, the tubes, fork, bars, saddle and cranks between two of them. Worker-safe.

```js
import { spokedWheel } from 'roamwright/geometry/vehicles/bicycle.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
spokedWheel(into, { radius: 0.3, spokes: 12 }); // it stands on the ground, by itself
```

## A blade along a line of my own

`forgeBlade` of `geometry/props/forged-blade.js`. A blade forged along a line: ridged down the middle and ground to an edge on either side. A sword, straight or curved, a spear's head, an axe's bit; and whatever else is thin and runs along a line, a feather's vane or a pennon.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { forgeBlade } from 'roamwright/geometry/props/forged-blade.js';

const into = new GeometryBuilder();
forgeBlade(into, [[0, 0, 0, 0.04], [0, 0.02, 0.5, 0.05], [0, 0.06, 0.8, 0.004]], { steel: [0.6, 0.6, 0.62], flat: [1, 0, 0] });
```

## A blade pieced together from shards, mottled, frosted or spotted with blood

`piecedBlade` of `geometry/props/pieced-blade.js`. A blade that was never forged whole: shards of unlike stuffs set edge to edge and run together, so that it looks mottled and uneven, and its two edges are pieced each after its own fashion. For a cursed sword, a blade of flint and iron, or one mended too often.

```js
import { GeometryBuilder } from 'roamwright';
import { piecedBlade } from 'roamwright/geometry/props/pieced-blade.js';

const into = new GeometryBuilder();
const { tip } = piecedBlade(into, { long: 1.2, wide: 0.07, pieces: 26, tones: [0x7d8188, 0x5d6067, 0x141318], flecks: 40, seed: 9 });
```

## A blanket over a sleeper, a wounded man or a bed that is not slept in

`blanketOver` of `geometry/props/blanket-over.js`. A blanket drawn up over somebody who lies down, or over what was put there to look like somebody: it stands where they are, sinks between them and the ground, and lies in folds round them.

```js
import { GeometryBuilder } from 'roamwright';
import { blanketOver } from 'roamwright/geometry/props/blanket-over.js';

const bed = new GeometryBuilder();
blanketOver(bed); // over one who sleeps, their feet to +z
blanketOver(bed, { long: 1.5, over: [[0, -0.3, 0.5, 0.7, 0.2], [0.1, 0.35, 0.4, 0.5, 0.16]] }); // over two packs
```

## A blind for a window: a roller, slats or upright strips

`windowBlind` of `geometry/props/window-blind.js`. What is drawn before a window of today: a cloth on a roller, level slats that tilt, or strips that hang side by side.

```js
import { GeometryBuilder } from 'roamwright';
import { windowBlind } from 'roamwright/geometry/props/window-blind.js';

windowBlind(new GeometryBuilder(), { wide: 1.2, high: 1.5, drawn: 0.4 }); // a cloth, let down less than half
windowBlind(new GeometryBuilder(), { wide: 1.2, high: 1.5, make: 'slats', tilt: 0.6, color: 0x9a7650 }); // of wood, half open
windowBlind(new GeometryBuilder(), { wide: 2.4, high: 2.2, make: 'strips', drawn: 0.5, tilt: 1.2 }); // pushed to one side
```

## A board game with cups and stones, a pile of counters or coins, or a playing card with a picture on it

`pitBoard` of `geometry/props/game-parts.js`. What games are played with, on a table, a doorstep or the ground beside a fire: a board with rows of cups, in which seeds or stones are counted round, the round counters that are won and lost, and cards of wood or paper with a picture on them.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { card, counters, pitBoard } from 'roamwright/geometry/props/game-parts.js';

const into = new GeometryBuilder();
const { cups, beside } = pitBoard(into, { wide: 0.7, cups: 6, sown: [4, 0, 3, 5, 1, 0] });
counters(into, { at: beside.at, count: 6 }); // what one has won
card(into, { at: beside.at, border: 0.08, face: 0x4b4d50, lines: [[[-0.6, 0.9], [-0.6, -0.4], [0.6, -0.4], [0.6, 0.9]]], ink: 0xd8d2c0 }); // a gate on it
console.log(cups.length); // 12: where each cup is, for a hand to reach into
```

## A boat with a lateen sail

`lateenMast` of `geometry/ships/ship-lateen.js`. A lateen rig as parts: a short mast raked forward, and the long yard slung from its head with the sail under it, hoisted as she sails, lowered along her as she lies at rest, or built apart from her for a boat that does both. Its shrouds are the `shrouds` of ship-rig.js.

```js
import { GeometryBuilder } from 'roamwright';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { lateenMast, lateenYard } from 'roamwright/geometry/ships/ship-lateen.js';

const boat = new GeometryBuilder();
const { deck } = hull(boat, { long: 5.6, wide: 1.8, open: true, stern: 'pointed' });
const { yard } = lateenMast(boat, { at: deck.at, fits: deck, ahead: 1.1, high: 3.8 });
lateenYard(boat, { at: yard.at, fits: yard, sail: 0x9c3b2a });
```

**Shown by:** [from-map-town.js](../../examples/from-map-town.js), [small-world-life.js](../../examples/small-world-life.js).

## A boiling kettle, a steam oven, a dishwasher, a tea urn, a juice dispenser, an air duct, a floor drain

`steamOven` of `geometry/props/canteen-machine-parts.js`. The machines of a kitchen that feeds hundreds: a kettle that tilts, an oven of many trays, a washer with a hood that lifts, a tap for tea or for juice, the ducts under its ceiling and the drains in its floor. Each stands upright at its joint, x across and its front, where one works at it, to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { airDuct, steamOven } from 'roamwright/geometry/props/canteen-machine-parts.js';

const into = new GeometryBuilder();
steamOven(into, { high: 1.9, trays: 10 });
airDuct(into, { long: 8, round: true, wide: 0.35 }); // it hangs under its joint, along x
```

## A bone, a rib cage, a skeleton of my own

`ribcage` of `geometry/props/skeleton-parts.js`. Bones: a long bone, one from a point to another, a cage of ribs on its spine, hips, the bones of an arm or a leg as they lie, a fish's barbed spine. All lie on the ground, along x, the head to +x, as what is told of `skeleton` and `carcass` puts them together (remains-kinds.js).

```js
import { beastSkull } from 'roamwright/geometry/props/bone-parts.js';
import { ribcage } from 'roamwright/geometry/props/skeleton-parts.js';

const { neck } = ribcage(into, { long: 1.1, wide: 0.6, ribs: 12 });
beastSkull(into, { at: neck.at, long: 0.5, horns: 0.35 });
```

## A book, a laptop, a sandwich or a tray for whoever sits there

`pastimeThing` of `geometry/people/pastime-things.js`. What people have in their hands and laps as they rest (motion/people/pastimes.js), as small light bodies of which a crowd has many: a book that lies open, a notebook and a pen, a laptop, a ring of bread, a paper cup, a meal on its tray, a bag set down on the ground. Each lies with its middle in the origin, its reader at -z.

```js
import * as THREE from 'three';
import { pastimeThing } from 'roamwright/geometry/people/pastime-things.js';

const [red, blue] = pastimeThing('book'); // one geometry for each cover
new THREE.InstancedMesh(red, new THREE.MeshStandardMaterial({ vertexColors: true }), 40);
```

**Gives back:** With `position`, `normal` and `color`; about 40 to 600 triangles.

## A boot or a shoe that somebody took off or lost

`boot` of `geometry/props/boot-part.js`. A boot nobody is in: lost in the mud, stood by a bed, hung up to dry. It stands on its sole and is laid down by the row that puts it somewhere.

```js
import { GeometryBuilder } from 'roamwright';
import { boot } from 'roamwright/geometry/props/boot-part.js';

boot(new GeometryBuilder(), { high: 0.4, leather: 0x4a3a2c });
// in a list of things (buildGroup): { thing: 'boot', at: [0.12, 0.05, 0], roll: 1.4, left: true } has fallen over
```

## A boulder, a slab, a rock with a level top to sit or to lie on, a standing stone, a rock carved by the wind, or loose stones strewn, heaped or in a ring

`stone` of `geometry/props/rock-parts.js`. Loose rock to be had by the piece: one stone as large and as worn as it is told, and stones strewn, heaped or laid in a ring. What made a stone (`made`) gives it its shape: `broken`, `block`, `slab`, `field`, `boulder`, `river` or `wind`.

```js
import { ledgedStone, stone, stones } from 'roamwright/geometry/props/rock-parts.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const { top } = stone(into, { wide: 1.6, high: 0.9, made: 'boulder', stone: 0x7c776d });
stone(into, { wide: 2.4, high: 6, deep: 2.2, made: 'block', wear: 0.5, relief: 0.08 }); // a standing stone, eaten by the weather
stone(into, { wide: 6, high: 2.2, deep: 4, level: 0.4, falls: 0.5 }); // sheared off: level to its middle, then a slope to the right
ledgedStone(into, { wide: 2.6, high: 2.3 }); // carved by the wind in a desert
stones(into, { wide: 12, deep: 5, count: 80, groundAt });
```

## A bound beast that still breathes, or a thing that stirs by itself

`breatheBound` of `motion/acting/stirring.js`. What hardly moves and yet lives, as one of a film's cast: a beast that hangs bound and breathes, its head and the end of its tail giving a little; a doll with something in it, which shifts its slight weight.

```js
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { breatheBound, createBoundActing } from 'roamwright/motion/acting/stirring.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';

const { group, rig } = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) });
breatheBound(group, { ribs: rig.bones.chest, gives: [rig.bones.neck, rig.bones.head] }); // once it hangs as it hangs
const { poseActor } = createFigurePose({ creatures: { captive: createBoundActing() } });
```

## A bow or a crossbow of my own

`bowStave` of `geometry/props/bow-parts.js`. What shoots is put together from: a bow's stave, a crossbow's prod and the studs it is wound by. They stand on a haft as a tool's head does (tool-parts.js): the middle of the grip is the origin.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { bowStave } from 'roamwright/geometry/props/bow-parts.js';

const into = new GeometryBuilder();
bowStave(into, {});
```

## A box canyon, a dead-end ravine, the walls of a quarry on a land with a hollow in it

`gorgeWalls` of `geometry/land/blind-gorge.js`. The walls of a ravine that ends blind: one face of bedded rock up one side, round its closed end and down the other, its top at the edge of the land it was cut in, and what has fallen from it banked along its foot. The land's own ground is its floor.

```js
import { createNoise, GeometryBuilder } from 'roamwright';
import { gorgeWalls } from 'roamwright/geometry/land/blind-gorge.js';

const rock = new GeometryBuilder(), ground = (x, z) => (Math.abs(x) < 10 && z > -60 ? 0 : 9);
const { line, scree } = await gorgeWalls(rock, { line: [[0, 0], [2, -30], [0, -60]], apart: 8, ground, noise: createNoise(7).vnoise });
```

**Gives back:** Its floor's middle as laid, for what stands on it; and the rows of what has fallen, for the land's own earth.

## A box of boards with a lid and iron on it, whose lid is a shape of its own that opens

`boardBox` of `geometry/props/box-parts.js`. A box of boards, its lid and its iron: what a crate, a coffer and a chest are made of. Each stands upright at its joint, x across and its front to +z. Streets are full of crates, so a page's first load has it; doors and drawers are in `casework-parts.js`.

```js
import { boardBox, lid } from 'roamwright/geometry/props/box-parts.js';

boardBox(into, { wide: 0.6, deep: 0.35, high: 0.3, wood: 0x6b4a2c });
lid(into, { wide: 0.6, deep: 0.35, bands: 2 }); // into a builder of its own where it turns on its hinge
```

## A bracelet, a bound sleeve or a ring on somebody

`bandRound` of `geometry/people/worn-bands.js`. Bands round a limb as it is, clothed or bare: bracelets, bindings on a sleeve, rings on fingers. Each is measured on the points of what it goes round, so it lies on any body, sleeve or hand, and it bends with them.

```js
import { bandRound } from 'roamwright/geometry/people/worn-bands.js';

// points of a limb a metre long and eight centimetres thick, each with how far down it lies and the bones it follows
const points = Array.from({ length: 900 }, (_, i) => ({ at: [0.04 * Math.cos(i), 1 - i / 900, 0.04 * Math.sin(i)], bones: [0, 1], down: i / 900 }));
bandRound(into, points, { down: 0.6, wide: 0.012, thick: 0.002, colour: { color: 0xcecabd, of: 'plate' } });
```

**Gives back:** False where there was nothing to put it round.

## A bracket on a wall, a lantern, a fire basket, a wick, a glowing globe, a ring of gas jets, or a flame that stands still, for a lamp of my own

`bracket` of `geometry/props/light-parts.js`. What lamps and lanterns are put together from: a bracket on a wall, a post with an arm, a lantern's body, a basket for a fire and a wick; a globe that glows with no fire in it, and a ring of jets. Splayed legs, chains, coals and torches are in `fire-parts.js`; bowls, shafts and cups are `vessel` (vessel-parts.js). What burns gives back the joint `flame`, where its fire is: `lamp` (geometry/rooms/room-flames.js) lights a room from there, and any other fire or light can stand on it.

```js
import { GeometryBuilder } from 'roamwright';
import { bracket, stillFlame, wick } from 'roamwright/geometry/props/light-parts.js';

const lamp = new GeometryBuilder();
const { hold } = bracket(lamp, { high: 0.4, reach: 0.45, braced: true, hangs: 0 }); // out from the wall behind it, along +z
stillFlame(lamp, { at: hold.at, high: 0.3 }); // for one of many lights along a street, which no moving fire can stand for
wick(lamp, { at: hold.at });
```

## A branch, a tooth, a tusk or a rope along a line of my own

`bentLine` of `geometry/props/limb.js`. What grows and is not straight: a limb that bends and thins from its foot to its tip, and a bole whose girth is not round. Roots, boughs, stalks and driftwood are written with them, and so are a tooth, a peg or a rope.

```js
import { GeometryBuilder } from 'roamwright';
import { bentLine, limb } from 'roamwright/geometry/props/limb.js';

const wood = new GeometryBuilder(),
  chance = () => 0.5;
limb(wood, bentLine(chance, { long: 2, steps: 5, rise: 0.6 }), { thick: 0.12, chance }, [0.2, 0.14, 0.09]);
```

**Gives back:** Its points, `steps + 1` of them.

## A bridge wherever a road crosses a river

`planRoadBridges` of `geometry/towns/road-bridges.js`. Road-over-river bridge crossing planner: finds where road polylines cross an outflow or named stream, computes each bridge's centre, elevation, orientation, and span frame, and emits walkable deck records so roads can ride cleanly over the decks.

```js
import { planRoadBridges } from 'roamwright/geometry/towns/road-bridges.js';

const road = { w: 6, fine: [[0, -20], [0, -10], [0, 0], [0, 10], [0, 20]] }, // sampled points [x, z], in metres
  river = { w: 8, fine: [[-20, 0], [-10, 0], [0, 0], [10, 0], [20, 0]] },
  { bridge } = planRoadBridges({ roads: [road], rivers: [river], ground: () => 2, decks: [] });
if (bridge) console.log(bridge.x, bridge.z, bridge.len); // its middle and its length
```

**Gives back:** `bridge`, `bridges`.

## A broken column, or the drums of a fallen one

`brokenColumn` of `geometry/props/column-ruins.js`. What is left of a column: the shaft that stands, snapped off, and the drums of one that fell, in the order they lay in it.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { brokenColumn } from 'roamwright/geometry/props/column-ruins.js';

brokenColumn(into, { at: standing(6, 0, 2), high: 2.6, wide: 0.9 });
```

## A broken rainbow, a shimmering sky, light in shards over a gate

`createBrokenBow` of `rendering/sky/broken-bow.js`. A rainbow in pieces: shards of coloured light in an arch across the sky, each faded at its edges and standing at a depth of its own, so that they part from each other as one walks by. It sways and breathes, slowly. One draw, no texture.

```js
import { createBrokenBow } from 'roamwright/rendering/sky/broken-bow.js';

const bow = createBrokenBow({ radius: 29, wide: 6 });
bow.mesh.position.set(0, 0, -71); // it faces +z, the middle of its arch at its foot
bow.update(12.5); // each frame, with the clock's seconds
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## A broken wall, a house without its roof

`brokenWall` of `geometry/props/ruin-parts.js`. What is left of a building: a wall laid in courses and broken down as far as it is told, and the four walls of a house round its floor (what is left of a column is in column-ruins.js). The wall is dressed stone, brick or mud by its `course`, `block` and colours.

```js
import { brokenWall } from 'roamwright/geometry/props/ruin-parts.js';

brokenWall(into, { long: 8, high: 3.2, fallen: 0.5, openings: [[3, 4.4, 0, 2.2]] }); // a doorway 1.4 m wide, 3 m from its left end
```

## A building of several storeys that one walks and flies through, held by its own floors, walls and doors

`createPrismField` of `motion/solids/prism-field.js`. The floors, walls, stairs and furniture of a building of several storeys, for whoever walks or flies through it: each an upright prism over a convex outline. A walker stands on the highest floor under them, goes up what is no higher than a step and is pushed out of all that stands in their way between foot and head; a flyer is kept out of everything, and comes through whatever door a walker does. Pure arithmetic.

```js
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';

const field = createPrismField([
  { points: [[0, 0], [0, 8], [6, 8], [6, 0]], y0: 2.7, y1: 3, floor: true }, // an upper floor
  { points: [[0, 0], [0, 0.2], [6, 0.2], [6, 0]], y0: 3, y1: 5.7 }, // the wall along its edge
]);
const takeAway = spaces.addOverhead(field); // walkers
spaces.solids.add(field); // flyers
```

**Gives back:** `ground` and `push` as `spaces.addOverhead` takes them, `clear` whether a walker has room at a point; the rest a solid for `createKeepOut`.

## A building of several storeys whose rooms one walks into, out of a plan as data

`readBuilding` of `geometry/premises/building-plan.js`. A building told as data (its outline, storeys, rooms, doors, stairs and front) read into what is built, walked through and seen: each room with its walls, each wall with its openings, and which rooms see one another by them. The whole form is in docs/walk-in-buildings.md. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';

const building = readBuilding({
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8, leaves: 2 }] } }],
});
building.rooms.map(room => room.name); // ['hall']
building.doors[0].b; // null: it leads out of doors
```

**Gives back:** All in the plan's own frame, metres, heights counted from its ground floor. A `room` has its `parts`, its `round`, `y` and `height`, its stuffs and the `cell` it belongs to: rooms with no floor between them are one cell. A `wall` has its two rooms `a` and `b` (null: out of doors), the line `from` `to` with b to its right, its `kind` ('wall', 'open', 'glass' or 'outer'), and its `holes`. A `lift` has its shaft and its `stops` (`stopsOf`). **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/ground.js](../../examples/bilkent/ground.js).

## A bus shelter or a sign behind the kerb of the nearest road, the nearest spot on a road, room for something near a place

`besideWay` of `geometry/towns/way-places.js`. Places beside roads and paths, for what stands there one by one: the nearest spot of any way, a spot behind its kerb that looks at whoever passes, and the nearest free one round a place a map or a photograph gives only roughly. Rows that go on along a way are set out by `furnishWays` (furnished-ways.js). Worker-safe.

```js
import { besideWay, roomNear } from 'roamwright/geometry/towns/way-places.js';

const ways = [{ line: [[0, 0], [80, 0]], width: 7 }],
  stop = besideWay(ways, [30, 9], { back: 3 }), // 3 m behind the kerb, looking at the road
  [x, z] = roomNear([50, 2], (px, pz) => Math.abs(pz) > 4); // the nearest place off the road
```

**Gives back:** As `buildFitting` takes it, looking at the way; null where there is none, or no kerb. **Shown by:** [bilkent/furnished.js](../../examples/bilkent/furnished.js), [bilkent/road-looks.js](../../examples/bilkent/road-looks.js).

## A bust or a cast hand as true as a living one

`lifeCast` of `geometry/people/life-casts.js`. Casts in plaster taken from life, for a school of art, a museum or a sculptor's yard: a head on its neck and block, with the face the people of the world have, and a hand that stands up from its wrist. `castsFromLife` makes the engine's plaster kinds so: a world with people hands them to `defineKind`, and every room that has a cast has one from life.

```js
import { castsFromLife, lifeCast } from 'roamwright/geometry/people/life-casts.js';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

lifeCast(new GeometryBuilder(), { shows: 'head', of: 'woman' });
for (const [name, row] of Object.entries(castsFromLife(THINGS))) defineKind('thing', name, row, { replace: true });
```

**Shown by:** [bilkent/dress.js](../../examples/bilkent/dress.js).

## A cabin, a hold or an oar deck that one can go down into, under the decks of a ship

`roomBelow` of `geometry/ships/ship-rooms.js`. What lies under a ship's decks: a room between two bulkheads, floored, lined and beamed out to her own sides, with the masts' heels coming down through it; and the bench a rower sits on. A room is told where it begins and ends and how high its floor lies; its breadth, its sides and what is over it come of her hull, so that it fits any ship.

```js
import { GeometryBuilder } from 'roamwright';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { roomBelow, rowersBench } from 'roamwright/geometry/ships/ship-rooms.js';

const yard = new GeometryBuilder();
const ship = hull(yard, { long: 32, wide: 7, waist: 2.4, aft: [-7, 1.6] });
const oarDeck = roomBelow(yard, { at: ship.deck.at, fits: ship.deck, from: 9, to: -6, floor: 0.3, heels: [2] });
roomBelow(yard, { at: ship.deck.at, fits: ship.deck, from: -7, to: -13, floor: 1.6, steps: [3, 1.2, 0.7], lights: [3, 0.6, 0.65, 1.1, 1.3] });
rowersBench(yard, { at: oarDeck.floor.at, high: 0.5, stretcher: [0.8, 0.12] });
```

## A cabin, a store or a shrine of logs or driftwood, and a walk of branches laid over mud

`logWalls` of `geometry/towns/log-parts.js`. What is laid up of round logs and branches: the walls of a cabin, crossed at their corners, with an opening cut through them, and the beams over it; and a walk of branches side by side over mud. Both are parts of a recipe. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { branchWalk, logWalls } from 'roamwright/geometry/towns/log-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
logWalls(into, { wide: 6, deep: 9, high: 3, door: 1.9, doorHigh: 2.1, round: 1, beams: 9 });
branchWalk(into, { ahead: 4.6, long: 9.5, onGround: true });
```

## A cable's way over a rail and the post it is made fast on: a fairlead, a roller, a bitt with rope wound round it

`cableCheeks` of `geometry/props/ship-cable.js`. Where a cable goes over a ship's side and is made fast: two cheeks of oak that stand out over the rail with a roller between them, and a bitt inboard with the cable's turns on it. A quay, a well's head or a tower's hoist can have them as well.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { cableBitt, cableCheeks } from 'roamwright/geometry/props/ship-cable.js';

const into = new GeometryBuilder();
const { lead } = cableCheeks(into, { at: standing(4, 2.9, 0, Math.PI / 2) }); // out over +x
cableBitt(into, { at: standing(3, 2, 0), from: [1.2, 1, 0] });
```

## A cafe's terrace, a canteen or a garden with tables and chairs that somebody has sat at

`cafeTables` of `geometry/rooms/cafe-tables.js`. The tables of a coffee house set out: chairs round each, not one as straight as the next and here and there one short, and on some of them what people left. As rows of things, for a room's `things`, for what stands `around` a house, or for `furnishRows`.

```js
import { cafeTables } from 'roamwright/geometry/rooms/cafe-tables.js';

const things = cafeTables({ places: [[2, 1], [4.4, 1.3]], paints: [0xc8452f, 0x3f7f8c], bears: [['teaGlass', 2], ['laptop', 0.5]], seed: 3 });
```

**Gives back:** Rows of things. **Shown by:** [bilkent/around/ff-terrace.js](../../examples/bilkent/around/ff-terrace.js).

## A camera for a film that says none

`openMaster` of `rendering/camera/open-master.js`. The camera of a film that tells none: it stands back far enough to have the whole cast in the picture, before the most of their faces, and drifts a little. The closer shots (`createSceneCoverage`) then cut in to whoever does something.

```js
import { openMaster } from 'roamwright/rendering/camera/open-master.js';

openMaster({ ann: { p: [-1, 0], face: [1, 0] }, bob: { p: [1, 0], face: [-1, 0] } }, 12);
// two rows of a film's camera: [second, x, y, z, lookX, lookY, lookZ]
```

**Gives back:** Two rows of a camera, metres from the film's place.

## A camera that does not film into a tree

`createInstanceSight` of `motion/solids/instance-sight.js`. Tells whether trees or rocks drawn as instances stand between the camera and what it films.

```js
import { createInstanceSight } from 'roamwright/motion/solids/instance-sight.js';

const sight = createInstanceSight();
```

**Gives back:** `add` a mesh, `obstructed` for a line of sight, `around` for a camera's own place, and `clear` for a place that is left.

## A camp's fire, a chimney's smoke, mist over a marsh

`createParticleEmitters` of `rendering/effects/particle-emitters.js`. What sends particles up without end: mist over the ground, columns of smoke, fires.

```js
import { createParticleEmitters } from 'roamwright/rendering/effects/particle-emitters.js';

const emit = createParticleEmitters({ spawn, put });
```

**Gives back:** One function to each kind, called for every particle that is due.

## A candle, a lantern, a torch or a hearth that gives light

`createFlameSources` of `rendering/light/flame-sources.js`. What gives light by burning: candles, lamps, torches, hearths and fires, each with its colour, strength and flicker, for the few real lights a scene can afford.

```js
import { createFireSite, createFlameSources } from 'roamwright/rendering/light/flame-sources.js';

const { sourceOf, flicker } = createFlameSources(),
  hearth = sourceOf(createFireSite({ x: 0, y: 0.4, z: 0, size: 0.6 }), 'fire', 0.5);
flicker(hearth, 3.2); // how bright it is just then
```

**Gives back:** `sourceOf`, `flicker`, `hourShare`.

## A car park: bays painted in rows, and where the cars stand in them

`carPark` of `geometry/ground/car-park.js`. A car park as its outline has it: rows of bays at right angles to the aisles one drives in by, painted as lines on the ground, and where in them a car stands. The aisles are the map's where it has them; a lot without any gets its own, along its longer side, as many as it holds. Worker-safe.

```js
import { carPark } from 'roamwright/geometry/ground/car-park.js';
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';

const lot = [[0, 0], [40, 0], [40, 17], [0, 17]],
  { bays, marks } = carPark({ points: lot });
console.log(bays.length); // a car may stand at the `x`, `z` of each, turned by its `yaw`
const ground = layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 48, z1: 32 }, areas: [{ points: lot, surface: 'asphalt', colour: 0x55565a }, ...marks] });
```

**Gives back:** `bays`: the middle of each, `way` how one drives into it and `yaw` the turn of a car that did, its nose along +z at 0; `marks`: the lines between them, areas for `layGround` that come after the lot's own; `fits`: whether there is room for each bay that was tried, a 0 or a 1. **Shown by:** [bilkent/roads.js](../../examples/bilkent/roads.js).

## A card of a fortune teller's or a gambler's pack, with a sign of my own on it

`paintedCard` of `geometry/props/painted-card.js`. Painted cards as things: one with its sign on it, lying or standing, and a pack with its backs up. The painting itself is `buildCardEmblem` of `geometry/props/card-emblem.js`; here it is told in the words and the 0xrrggbb colours of a row of data.

```js
import { GeometryBuilder } from 'roamwright';
import { cardDeck, paintedCard } from 'roamwright/geometry/props/painted-card.js';

const table = new GeometryBuilder();
paintedCard(table, { sign: 'crescent', field: [0x2a2144, 0x0e0b1a], mark: 0xa99bd6 });
cardDeck(table, { count: 30, back: 0x4a1c18 });
```

## A carved pillar

`incisedColumnArrays` of `geometry/towns/incised-column.js`. A round column of worked earth or soft stone with helical incisions cut round it (a burial post, a carved pillar, a twisted ritual shaft): one geometry, made once and drawn as many instances. The grooves are cut into the surface itself, the vertices of each sitting inside the column and their normals following its walls, so they catch the light as a cut does; the girth is irregular and a little swollen, the foot flared and darkened, and the top worn round or broken off. Plain typed arrays, worker-safe.

```js
import { incisedColumnArrays } from 'roamwright/geometry/towns/incised-column.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
const post = geometryOf(incisedColumnArrays({ height: 3.4, grooves: 3, seed: 7 }));
```

**Gives back:** `position`, `normal`, `color`, `index`.

## A cave one walks into through a split in the rock, standing out of a hillside

`cleftCavern` of `geometry/rooms/cleft-cavern.js`. A cave that stands out of the foot of a hill or a cliff and is walked into through a split in its rock, taller than it is wide. It is one closed body: an outer skin, broken and stepped in ledges, whose back runs on into the hill; an inner skin, a rounded vault; and the ragged sides of the split that join the two. Both skins share one grid, so the split is the same cells left out of each and its sides meet them exactly. The split looks to +z. Plain arrays, the same on a page and in a worker.

```js
import { GeometryBuilder } from 'roamwright';
import { cleftCavern, layCavernSkin } from 'roamwright/geometry/rooms/cleft-cavern.js';

const rock = new GeometryBuilder(),
  cave = cleftCavern({ x: -3, z: -20, wide: 8, deep: 9, high: 4, floorAt: () => 0 });
for (const skin of [cave.outside, cave.sides, cave.inside, cave.floor]) layCavernSkin(rock, skin, () => [0.09, 0.06, 0.04]);
console.log(cave.solids.length, cave.roofAt(-3, -20)); // circles that bar the way, open at the split; metres of room over its middle
```

**Gives back:** Its skins; `base`, the ground's height at its middle; the circles that bar the way round it, open at the split; and how high its vault is over the floor at a place, or null where there is none.

## A cave's mouth or a gate that has to be found, marked by light

`createGateLight` of `rendering/light/gate-light.js`. A soft line of light round the mouth of a gate or a cave, by which it is found: up one jamb, round over and down the other. It is faint from close by, whole from further off, and gone from afar.

```js
import { createGateLight } from 'roamwright/rendering/light/gate-light.js';

const light = createGateLight({ a: 0, at: [40, 0, 0], y: 0, half: 3, height: 6 }, { gone: [700, 1100] });
scene.add(light.mesh);
light.update(camera.position, canvas); // each frame: the camera's place in the frame the light's mesh stands in
```

**Gives back:** `mesh`, `update`.

## A cave's or a gate's mouth that leads to another place, in something that moves or stands still

`createGateInRock` of `motion/visitor/gate-in-rock.js`. A gate into what is inside a rock or a wall: whether one who walks or flies has gone in at it, and where one who comes out is set down. It is asked in the gate's own frame, so it may go with a thing that moves.

```js
import { createGateInRock } from 'roamwright/motion/visitor/gate-in-rock.js';

const gate = createGateInRock({ a: 0, at: [40, 0, 0], y: 0, half: 3, height: 6, depth: 10 });
gate.enters(36, 2, 0); // false: he was there already
gate.enters(60, 2, 0); // false, and he is outside
gate.enters(35, 2, 0); // true: he has come in
```

**Gives back:** `enters` is asked each frame and says yes once, for one who was outside before; `disarm` holds whoever is in it now to be there already; `before` is where one who leaves is set down, and `facing` the way out, radians.

## A ceiling of tiles, boards or slats, level or sloping, with places for its lamps and roof lights

`tileCeiling` of `geometry/props/ceiling-parts.js`. Ceilings hung under a roof or a floor: of tiles in a grid with places left for lamps, and of boards or slats, level or rising to one side, with openings for roof lights. Each hangs at its joint, x across, its underside at y 0 and the room below it.

```js
import { GeometryBuilder } from 'roamwright';
import { boardCeiling, tileCeiling } from 'roamwright/geometry/props/ceiling-parts.js';

const into = new GeometryBuilder(),
  { lights } = tileCeiling(into, { wide: 8, deep: 6, lamps: 3 }); // where lamps are let in
boardCeiling(into, { wide: 12, deep: 9, slope: 0.18, gap: 0.02, openings: [[0, 0, 1.2, 3]] }); // rising to the back
```

## A chain between two things that both move

`createHangingChain` of `rendering/props/hanging-chain.js`. A chain of iron links hanging between points (`createHangingChain`): one instanced mesh of a link, drawn along every span between `begin()` and `finish()`, each link turned along the span's sagging curve and the alternate ones a quarter round, so the chain reads as links and not a rod. The caller writes a span's ends into `from` and `to` and calls `addSpan()`: nothing is made in a frame.

```js
import * as THREE from 'three';
import { createHangingChain } from 'roamwright/rendering/props/hanging-chain.js';

const chain = createHangingChain({ parent: new THREE.Group(), spans: 1 });
// each frame, between two things that move
chain.begin();
chain.from.set(0, 2, 0);
chain.to.set(1.5, 1.2, 0);
chain.addSpan();
chain.finish();
```

**Gives back:** `mesh`, `from`, `to`, `begin`, `addSpan`, `finish`, `dispose`. **Ends:** `dispose()`.

## A chain from a wall to a wrist, over a well or under a lamp

`linkShape` of `geometry/shapes/chain-links.js`. Chains, link by link: where each link of one lies from its one end to its other, every other one turned on its side, for an instanced mesh of one link. A wall of irons, a well's chain and a drawbridge's are a few lines and one draw.

```js
import { InstancedMesh, MeshStandardMaterial } from 'three';
import { chainLinks, linkShape } from 'roamwright/geometry/shapes/chain-links.js';

const places = chainLinks([0, 2, 0], [0.3, 0.6, 0.1], { slack: 0.05 });
const chain = new InstancedMesh(linkShape(), new MeshStandardMaterial(), places.length);
places.forEach((place, i) => chain.setMatrixAt(i, place));
```

**Gives back:** A new one.

## A chain of light or of a spell, thrown over a land or round somebody

`createGhostChains` of `rendering/effects/ghost-chains.js`. Great chains drawn in the air by a power, translucent and without weight: across a valley, over a whole land, round somebody who is bound. Each runs in a high arc from its one end to its other, link by link, all in one draw. A chain of iron is `linkedChain` (geometry/shapes/chain-links.js).

```js
import { createGhostChains } from 'roamwright/rendering/effects/ghost-chains.js';

const chains = createGhostChains([{ from: [0, 1, 2], to: [0, 3, 70], arch: 4.5 }], { color: [0.22, 0.32, 0.38] });
scene.add(chains);
chains.visible = true; // while the spell is worked
```

**Gives back:** All of them.

## A chain to a collar or a wrist of somebody who walks about, a hound on its chain, captives before a wagon

`createBoundChains` of `rendering/props/bound-chains.js`. Chains that hold somebody who walks: from a beam, a wall or a post to the collar of a captive, a hound or a mooring that moves, sagging as much as their slack lets them. Each is one instanced mesh of one link, and only a chain whose captive has moved is laid anew, so that a dozen of them cost a frame next to nothing. (One between two things that both move is `createHangingChain`, hanging-chain.js.) What stands still (irons on a wall) is `chainLinks` (geometry/shapes/chain-links.js).

```js
import * as THREE from 'three';
import { createBoundChains } from 'roamwright/rendering/props/bound-chains.js';

const yard = new THREE.Group(),
  iron = new THREE.MeshStandardMaterial({ color: 0x6c6974, metalness: 0.6, roughness: 0.5 }),
  chains = createBoundChains({ parent: yard, material: iron, bonds: [{ hold: [0, 2.2, 0], reach: 6 }] });
// each frame, with where the hound's neck is, in the yard's space
chains.bind(0, 3, 0.7, 2, { round: 0.14, tilt: 0.45 });
```

**Gives back:** `bind(i, x, y, z, collar)` lays the chain `i` to a place in `parent`'s space, its ring there turned by `collar`: `{ round, yaw, tilt }`, times a link's size and radians. `free(i)` leaves of it only what runs on behind its hold. **Ends:** `dispose()`.

## A chair, a stool or a table of bent steel tube, with a moulded shell, an arm to write on or a coated top

`tubeFrame` of `geometry/props/tube-parts.js`. What a seat or a table of bent steel tube is put together from: its frame, a moulded shell to sit in, an arm to write on and a coated top. Each stands upright at its joint, x across and its front to +z, and gives back the joints the next part stands on.

```js
import { GeometryBuilder } from 'roamwright';
import { shellSeat, tubeFrame } from 'roamwright/geometry/props/tube-parts.js';

const into = new GeometryBuilder(),
  { top } = tubeFrame(into, { stance: 'cantilever', high: 0.45, color: 0x2b2d30 });
shellSeat(into, { at: top.at, wide: 0.46, deep: 0.44, shell: 0xb8432f });
```

## A change of the picture that nobody sees happen

`createUnseenMoment` of `rendering/picture/unseen-moment.js`. Tells the moments at which a picture may change without anybody seeing it change: while the lens turns fast, and at a cut.

```js
import { createUnseenMoment } from 'roamwright/rendering/picture/unseen-moment.js';

const isUnseen = createUnseenMoment({ camera });
if (isUnseen(performance.now())) drawMore(); // asked once a frame
```

**Gives back:** Asked once a frame with the frame's time in milliseconds; the first of several frames is never such a moment.

## A check that the highest quality level holds nothing back

`levelFaults` of `runtime/device/level-faults.js`. Says what is wrong with the figures of a world's quality levels: whether the highest, which holds nothing back, really has every figure and none at less than the level below it, and whether anything but the visitor's hand could take it.

```js
import assert from 'node:assert/strict';
import { levelFaults } from 'roamwright/runtime/device/level-faults.js';

const levels = { high: { trees: 75, shadowEvery: 2 }, ultra: { trees: 400, shadowEvery: 1 } };
assert.deepEqual(levelFaults({ levels, fuller: { trees: 'more', shadowEvery: 'less' }, automatic: ['low', 'medium', 'high'] }), []);
```

## A checkout with a conveyor belt, a shopping trolley, baskets, the gate of a supermarket

`beltCounter` of `geometry/props/checkout-parts.js`. Where a shop is left by: the counter with a belt that carries the goods to who sells them, the number over the lane, the arms and posts of the way in, and the basket on wheels. Each stands at its joint, x along it.

```js
import { beltCounter, laneSign, trolleys } from 'roamwright/geometry/props/checkout-parts.js';

const { mast, belt } = beltCounter(into, { wide: 3.4 }); // the buyers pass at its front, +z
laneSign(into, { at: mast.at, isOpen: true }); // its joints `faces` take the number: `letterRow`
trolleys(into, { count: 9 }); // one pushed into the other, the first at the joint
```

## A chilled cabinet, a refrigerator with glass doors or a freezer chest for a shop

`coolWall` of `geometry/props/cold-parts.js`. What keeps goods cold where people take them: a wall of shelves with cold air falling before it, open or behind glass doors, and a chest one looks down into. Each stands at its joint, x along it and its front to +z.

```js
import { coolChest, coolWall } from 'roamwright/geometry/props/cold-parts.js';
import { shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';

const { boards } = coolWall(into, { wide: 5, doors: 0 });
for (const board of boards) shelfGoods(into, { at: board.at, fits: board, goods: 'boxes' });
coolChest(into, { wide: 2.4, lids: 3 });
```

## A circuit board, a soldering station, drawers for small parts, a lens on an arm, a small robot or a drone

`circuitBoard` of `geometry/props/electronics-parts.js`. What lies and stands on a bench where circuits are made: a board with its parts, a station to solder at, a cabinet of small drawers, a lens on an arm; and what comes of it, a robot on wheels and a craft that flies on four or more rotors. Each stands on its joint, its face to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { circuitBoard, multicopter, smallDrawers, solderStation, wheeledRobot } from 'roamwright/geometry/props/electronics-parts.js';

const into = new GeometryBuilder();
circuitBoard(into, { wide: 0.17, deep: 0.06, color: 0xe9e6dc, wires: 9 }); // one to try circuits on
smallDrawers(into, { rows: 12, across: 5 });
multicopter(into, { rotors: 6, wide: 0.8 });
wheeledRobot(into, { wheels: 6, mast: 0 });
```

## A city that burns below, and its light on every wall and roof

`createFarFires` of `rendering/light/far-fires.js`. The glow of a few great fires on everything within sight of them: a quarter that burns under a castle, a line of beacons, a ship alight in a harbour. Each fire adds its light to what a material gives off, turned toward it and falling off with distance. It throws no shadow and takes no light of the budget, so it is for fires that stand above what they light, and reach a town rather than a room.

```js
import * as THREE from 'three';
import { createFarFires } from 'roamwright/rendering/light/far-fires.js';

const fires = createFarFires({ count: 3 });
const walls = fires.light(new THREE.MeshStandardMaterial({ color: 0x8a8378 }));
fires.set(0, { x: 40, y: 9, z: -20, power: 8 });
fires.flicker(1.5); // each frame, by the clock
```

**Gives back:** `light` lets them light a material, whatever else patches it, and gives it back; `set` lights the fire i at `{ x, y, z, power }`, with `pace` its two beats in radians a second and `phase`; `flicker` moves them all on to the clock t, seconds.

## A city's or a fort's wall with a sloping face, in bays and courses; a platform or a hill raised by hand, its sides sloping

`batteredWall` of `geometry/towns/battered-parts.js`. A wall whose outer face leans back as it goes up: the curtain of a city or a fort, a terrace, the foot of a tower. Its face is laid in courses of their own colors, between ribs of stone that part it into bays, so that its stains break at the joints and it does not look like one slab. And a platform whose four sides slope: the revetments a palace stands on, a hill raised by hand. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { batteredPlatform, batteredWall } from 'roamwright/geometry/towns/battered-parts.js';
import { battlement } from 'roamwright/geometry/towns/masonry-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { top, walk } = batteredWall(into, { long: 60, high: 11, deep: 14, leans: 4 });
battlement(into, { at: top.at, long: 60 }); // on its outer edge
console.log(walk.deep); // metres of walk behind it

const hill = batteredPlatform(into, { ahead: 60, wide: 40, deep: 30, high: 4, way: [0, 6] }); // a stair may come up its front
console.log(hill.top.wide); // what is built on it stands there
```

## A clay tablet covered in signs, or a bundle of scribers, arrows or roots bound with cord

`clayTablet` of `geometry/props/writing-parts.js`. What is written with a point and not a pen: a tablet of clay pressed full of signs while it was wet, and a bundle of scribers, or of any other thin rods, bound with cord.

```js
import { GeometryBuilder } from 'roamwright';
import { clayTablet, rodBundle } from 'roamwright/geometry/props/writing-parts.js';

const into = new GeometryBuilder();
const { top } = clayTablet(into, { wide: 0.12, deep: 0.16 });
rodBundle(into, { at: top.at, count: 6 }); // the scribers lie on it
```

## A cliff or a mine that has come down, and the way dug into it

`rockSlide` of `geometry/land/rock-slide.js`. A slide of rock come down against a cliff or a wall, a low hill of blocks highest at its back; with a mouth cleared into its front, where one is wanted, and the blocks that were thrown out of it lying where they rolled.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { rockSlide } from 'roamwright/geometry/land/rock-slide.js';

rockSlide(into, {
  z: 9,
  half: 7.5,
  deep: 5.5,
  high: 4.2,
  mouth: { wide: 1.7, high: 2.3, deep: 3.2 },
  color: 0xa88a64,
  random: mulberry32(1407),
  shapes: createUnitShapes(),
});
```

## A cliff over a lake, wet where water runs down it, with pale flowstone in its channels

`seepingWall` of `rendering/materials/wall-seeps.js`. Water that runs down a cliff or a quarried face over a lake: it follows channels in the stone, wets it, and leaves pale fluted flowstone where it has run for long. Laid over a surface material that lies on three planes (`createSurfaceMaterialFactory`, `kind: 'tri'`).

```js
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';
import { seepingWall } from 'roamwright/rendering/materials/wall-seeps.js';

const { surfaceMaterial } = createSurfaceMaterialFactory(),
  stone = seepingWall(surfaceMaterial({ kind: 'tri', vc: true }), { bank: { x: 40, z: -120, half: 60, level: 3 }, time: { value: 0 } });
```

**Gives back:** The same material.

## A cliff town, a keep inside a hill of rock, galleries with doors one over another

`rockWalls` of `geometry/towns/cliff-parts.js`. A town cut into rock, as parts: the rock itself, standing as a steep hill round what is hollowed out of it, and the floors of galleries that climb its inner face, each with its ledge, its parapet, its doors and its windows. They stand among a house's other parts in one recipe, and are built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { galleryRows, rockWalls } from 'roamwright/geometry/towns/cliff-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 6 });
rockWalls(into, { wide: 40, deep: 30, high: 24, gate: [5, 6] }); // a way in through its front, 5 m wide and 6 m high
galleryRows(into, { ahead: -9, wide: 20, high: 22, floors: 7 });
```

## A cliff with a town or a shore below it, seen from its lip

`raiseLipCliff` of `geometry/land/lip-cliff.js`. A cliff under a line of its own, with the high ground behind it: a weathered face from the lip down to the ground at its foot, and the plateau running back from the lip, over rows further and further apart, down to a shore of its own. It is for a scene seen from the cliff's top or from below it, whose lie is formulas; a land's own cliffs are `createLandCliffs`.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { raiseLipCliff } from 'roamwright/geometry/land/lip-cliff.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const rock = new GeometryBuilder(), turf = new GeometryBuilder(); // its face, and the ground behind its lip
raiseLipCliff({ rock, turf }, { // two builders of vertex colours
  reach: 1100,
  lipAt: x => 5 + 12 * Math.sin(x / 90),
  topAt: () => 58,
  groundAt: () => 3,
  noise: createNoise(7),
});
```

## A cloak to throw on and cast off

`hoodedCloak` of `geometry/people/loose-garment.js`. What somebody throws on over all they wear and casts off again: a wide cloak with an open hood. It hangs from the foot of the neck, so that it can be put on, taken off and left on the ground.

```js
import { GeometryBuilder } from 'roamwright';
import { hoodedCloak } from 'roamwright/geometry/people/loose-garment.js';

const into = new GeometryBuilder();
hoodedCloak(into, { cloth: 0x968467, detail: 1 });
```

## A closed helm with a mesh over the eyes and a neck guard

`lamedHelm` of `geometry/people/lamed-helm.js`. A helm that hides the whole head: a rim over the brow, a slit closed with mesh, plates down the cheeks with breaths cut between them, and a neck guard of lames that lie one over the other down the nape. Built onto the head of a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { lamedHelm } from 'roamwright/geometry/people/lamed-helm.js';

const { buildBody } = createFigureBuilder({ worn: figure => lamedHelm(figure, { metal: 0xa08250, lames: { many: 5 } }) });
const champion = buildBody({ garb: 'armor', helm: 1 }, 2, 0);
```

## A closed house of today on its true outline, told in one row

`houseBody` of `geometry/premises/house-body.js`. The plan of a house nobody walks into, from what a map knows of it: its outline, its storeys and the kind of its fronts. It stands with its feet deep in a slope, may have cellars the slope leaves open, stretches of wall with a front of their own, and shut doors.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { houseBody } from 'roamwright/geometry/premises/house-body.js';

const looks = { flats: { windows: { every: 3.6, width: 1.5, sill: 0.9, head: 2.3 }, crown: { kind: 'parapet', high: 0.4 } } },
  plan = houseBody({ points: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [3, 3, 3], colour: 0xd8cfba, look: 'flats' }, { looks, groundAt: (x, z) => z * 0.05 });
readBuilding(plan); // as `standClosedHouses` builds it
```

**Gives back:** A plan for `readBuilding`. **Shown by:** [bilkent/bodies.js](../../examples/bilkent/bodies.js).

## A cloth spread on the ground, a banner pinned to it

`laidCloth` of `geometry/props/laid-cloth.js`. A cloth that lies on the ground: a blanket, a banner pinned out, a map, a hawker's sheet. It has creases, edges as torn as it is worn, and what is painted or sewn on it.

```js
import { laidCloth } from 'roamwright/geometry/props/laid-cloth.js';

laidCloth(into, { wide: 1.4, deep: 0.9, cloth: 0x5a2430, worn: 0.7, pegs: true, figures: [{ shape: 'star', wide: 0.4, color: 0xd8ccb0 }] });
```

## A coach body with panels, windows and a roof, to make a carriage or a caravan of my own

`coachBody` of `geometry/vehicles/coach-body.js`. The body of a coach, a carriage or a caravan: a box of posts and rails with a floor, panels, shutters or curtains between the posts, and its roof. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { coachBody, coachRoof } from 'roamwright/geometry/vehicles/coach-body.js';

const yard = new GeometryBuilder();
const { top } = coachBody(yard, { long: 2.2, wide: 1.4, high: 1.4, bays: 2, tuck: 0.12 });
coachRoof(yard, { at: top.at, fits: top, rise: 0.2, round: true });
```

## A coat on a peg, a jacket over the back of a chair

`hungCoat` of `geometry/props/coat-parts.js`. Coats and jackets nobody has on: one that hangs from a peg by its collar, its sleeves down its sides, and one thrown over the back of a chair.

```js
import { GeometryBuilder } from 'roamwright';
import { coatOver, hungCoat } from 'roamwright/geometry/props/coat-parts.js';

hungCoat(new GeometryBuilder(), { cloth: 0x39424e, long: 1.05 }); // from a peg at the joint
hungCoat(new GeometryBuilder(), { cloth: 0xefece4, long: 0.95, hood: false, broad: 0.4 }); // a white one for the laboratory
coatOver(new GeometryBuilder(), { cloth: 0x6b2f2a, up: 0.42, behind: 0.22 }); // over a chair whose seat is at the joint
```

## A coffee to carry away: a cup, its sleeve and its lid, and how a hand holds them

`cupHeld` of `geometry/props/paper-cup.js`. A paper cup for a hot drink as a counter hands it out: the cup, a sleeve of card about it, and a lid with a raised rim and a hole to drink through. Each is a part of its own and takes its own words; `cupHeld` says where and how thick a hand finds it, for any figure that is to carry one (rendering/people/held-in-hand.js).

```js
import { GeometryBuilder } from 'roamwright';
import { cupHeld } from 'roamwright/geometry/props/paper-cup.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

const into = new GeometryBuilder();
buildThing(into, 'paperCup', { high: 0.14, sleeve: { color: 0x2f5a46 }, lid: { color: 0xeceae4 } }); // a tall one in a green sleeve
buildThing(into, 'paperCup', { sleeve: null, lid: null }); // a plain one, open
const cups = into.build();
const { round, up } = cupHeld({ high: 0.14 }); // a hand closes to this half thickness, so far over the foot
```

**Gives back:** Half its thickness there, how far over its foot that is, and from there how far up and how far out the edge is that one drinks from, metres.

## A coffin or a tomb of stone, open or shut

`stoneCoffin` of `geometry/props/tomb-parts.js`. What a burial chamber is furnished with: a coffin hollowed out of stone, open or with its lid on, or pushed aside.

```js
import { stoneCoffin } from 'roamwright/geometry/props/tomb-parts.js';

stoneCoffin(into, { long: 2.2, lid: 0.16, aside: 0.7, turned: 0.4 }); // opened
```

## A column of salt, ice or dripstone in a cave

`grownColumn` of `geometry/props/crystal-parts.js`. What grows out of water in a cave: a column of salt, ice or dripstone from the floor to the vault, many shafts grown into one and swollen where they meet the rock.

```js
import { GeometryBuilder } from 'roamwright';
import { grownColumn } from 'roamwright/geometry/props/crystal-parts.js';

const into = { cloth: new GeometryBuilder(), glass: new GeometryBuilder() };
grownColumn(into, { high: 6, thick: 0.9, skin: 'glass', skinTone: [0.6, 0.8, 0.85] });
```

## A comet's tail, a falling star's trail, or a haze about the moon

`createSkyWisps` of `rendering/sky/sky-wisps.js`. Soft lights and hazes far out in a day's sky, beside its suns and moons (sky-bodies.js): the tail of something that burns as it falls, a veil about the moon. Each is a place in the sky, not on the land: nobody gets nearer to it.

```js
import { createSkyWisps } from 'roamwright/rendering/sky/sky-wisps.js';

const tail = createSkyWisps({ wisps: [{ color: 0xffb45c, opacity: 0.9, wide: 0.02, high: 0.12, turn: 0.4 }], parent: scene });
tail.place(0, 1.2, 0.3); // its bearing and its height in the sky, radians
tail.follow(camera.position); // each frame
```

**Gives back:** `place` sets one at a bearing, from +x towards +z, and a height over the horizon, radians; `follow` keeps all of them as far from the eye as they were. **Ends:** `dispose()`.

## A cook who sells in the open: a frame for his canvas, a built hearth, food on a skewer

`skewer` of `geometry/props/cookshop-parts.js`. What a cook who sells in the open has: an open roof of posts to stretch canvas over, a hearth built up of masonry with coals in it, and food on a spit to lay across them.

```js
import { GeometryBuilder } from 'roamwright';
import { skewer } from 'roamwright/geometry/props/cookshop-parts.js';

skewer(new GeometryBuilder(), { long: 0.6, pieces: 5, fruit: null, of: 'wood' });
```

## A couch to be examined on, a hospital bed, a curtain round it, scales, a drip stand

`paddedTop` of `geometry/props/sickroom-parts.js`. What a doctor's room and a ward are furnished with: an upholstered top whose head end can be raised, the rail a curtain runs on round a bed, scales with a rod to measure how tall somebody is, and a stand for a drip.

```js
import { GeometryBuilder } from 'roamwright';
import { hanging } from 'roamwright/geometry/props/hanging-parts.js';
import { curtainRail, paddedTop } from 'roamwright/geometry/props/sickroom-parts.js';

paddedTop(new GeometryBuilder(), { wide: 0.9, deep: 2, raised: 0.7 }); // somebody sits up in it
const { spans } = curtainRail(new GeometryBuilder(), { runs: [[0, 0], [0, 2.2], [1.8, 2.2]] }); // round a corner
hanging(new GeometryBuilder(), { at: spans[0].at, fits: spans[0], long: 1.8 });
```

## A counter people slide a tray along, with sunk pans of food, a glass guard and warm lamps, or a bain-marie of my own

`counterCase` of `geometry/props/serving-parts.js`. What a serving line is put together from: the counter's case, the pans sunk into it, the glass over them, the rail a tray slides along and the lamps that keep the food warm. Each stands upright at its joint, x along the line and its front, where the guests pass, to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { counterCase, sunkPans, trayRail } from 'roamwright/geometry/props/serving-parts.js';

const into = new GeometryBuilder(),
  { opening, front } = counterCase(into, { wide: 2.4, opened: 0.7 });
sunkPans(into, { at: opening.at, fits: opening, pans: 5 });
trayRail(into, { at: front.at, fits: front });
```

## A courtyard, a roof terrace, a wind tower

`courtyardWalls` of `geometry/towns/courtyard-parts.js`. A courtyard house in parts: its walls (one block, four wings round an open court, or a tower of six faces), the buttresses and the stair against them, the parapet, and what stands on the roof: a sleeping gallery, a room, a wind tower, a dome, and the terrace with its awning, washing and jars. Each stands on any flat roof as well as on its own house. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { courtyardWalls, windTower } from 'roamwright/geometry/towns/courtyard-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { eaves } = courtyardWalls(into, { wide: 18, deep: 16, high: 6.4, court: [7, 6] });
windTower(into, { at: eaves.at, fits: eaves, x: -7, z: 6 }); // or in a recipe: { part: windTower, on: 'walls.eaves', x: -7 }
```

## A covered bridge between two houses, storey to storey

`layBridge` of `geometry/premises/covered-bridge.js`. A way from one building to another over what lies between them: glazed, walled with windows, or open with rails. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layBridge } from 'roamwright/geometry/premises/covered-bridge.js';

const [faces, panes] = [new CityFaces(), new CityFaces()];
layBridge({ from: [0, 0], to: [0, 14], y: 4.2, wide: 2.4, high: 2.8, glazed: true }).build(faces, panes);
```

**Gives back:** `solids`, `build`.

## A cow heard from the herd that stands there

`createCallPlaces` of `runtime/sound/call-places.js`. Where the voices of a country come from: herds in their pens, a farm's dog and cock. Each place is put down once, as its beasts are, and calls now and then while the listener is near, so that a low is heard from the herd that stands there and not from an empty field.

```js
import { createCallPlaces } from 'roamwright/runtime/sound/call-places.js';

const places = createCallPlaces();
places.add('meadow', 40, 12, 'low');
places.pick('meadow', 0, 0, Math.random); // the place that calls now
```

**Gives back:** `add` puts a place down, once for one voice at one spot; `release` lets a space's places go; `pick` gives any one of those within reach, or null.

## A crag or a harbour's rock in the same beds as the land's cliffs

`createStrataRock` of `rendering/land/strata-rock.js`. Bedded rock of any shape (a crag, a harbour's cleft, the foot of a sea wall) drawn as the land's own cliffs are: each corner is given its bed by its height, in beds of every thickness that dip, wander a little along the rock and have slipped at faults, some hard and some split in thin laminae, and how far it stands out of the water at its foot, where it is wet and dark.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createStrataRock } from 'roamwright/rendering/land/strata-rock.js';

const palette = {
    ...{ dark: [0.12, 0.08, 0.06], light: [0.42, 0.32, 0.22], iron: [0.3, 0.12, 0.06], shale: [0.1, 0.09, 0.09] },
    ...{ dust: [0.45, 0.36, 0.25], lichen: [0.2, 0.2, 0.12], crust: [0.5, 0.45, 0.38], snow: [0.85, 0.88, 0.92] },
  },
  crag = new GeometryBuilder(),
  rockMesh = createStrataRock({ noise: createNoise(4).vnoise, texture, palette });
crag.box(0, 6, 0, 20, 14, 12, [0.4, 0.4, 0.4]);
scene.add(rockMesh(crag.parts(), { water: 0.5 }));
```

**Gives back:** Makes the mesh of a builder's parts: `water` is the level at its foot, metres; `shade`, the share of the palette's lightness it takes (1), a material to each.

## A crane, a gate or an engine that works by itself

`machineState` of `motion/machines/machine-work.js`. What machines do by themselves: a crane that lifts and lowers all day, a gate that opens in the morning, an engine that is wound and let go. Each is a function of the moment alone, `(state, reach) => void`: it reads the clock in `state` and writes there what the machine does now, which its parts move by (motion/machines/part-moves.js). So a film can go back, and two pages show the same. A kind has one in its row's `works`, or a list of them; one of your own is written the same way. Nothing here makes anything new in a frame. Worker-safe.

```js
import { hoists, machineState } from 'roamwright/motion/machines/machine-work.js';

const work = hoists({ up: 6, turn: 1.6 }), state = machineState(3);
const reach = { lift: 5 };
state.time = 12;
work(state, reach);
state.haul; // metres hauled up at twelve seconds

const drawbridge = state => void (state.open = state.hour > 7 && state.hour < 19 ? 1 : 0); // one of my own
```

**Gives back:** One that does nothing, at noon. **Shown by:** [small-world-crane.js](../../examples/small-world-crane.js).

## A cross or a rack that a giant or a dragon hangs on, with its spikes and chains

`nailingTimber` of `geometry/props/nailed-cross.js`. Whole timbers that something great is nailed to, and what holds it there: a timber run through the points it has to pass, spikes driven into it, chains wound round a neck and drawn to a beam. A cross in the shape of an X, a wrack for a whale, a gibbet for a giant.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { chainRound, chainTo, nailingTimber } from 'roamwright/geometry/props/nailed-cross.js';

const into = new GeometryBuilder();
nailingTimber(into, [[0, 0, 0], [2, 9, 0.4]], { spikes: [[[1.2, 5, 1.4], [1.2, 5, -0.6]]] });
chainRound(into, [0, 6, 1], 0.6);
chainTo(into, [0.6, 6, 1], [2, 9, 0], { slack: 0.25 });
```

## A cross, a crescent, a ball or a weather vane on top of a roof

`finial` of `geometry/towns/finial.js`. What crowns a dome, a cone, a gable or a tent's pole: balls on a rod, and over them a cross, a crescent or a vane. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { finial } from 'roamwright/geometry/towns/finial.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 4 });
finial(into, { up: 6, high: 1.2, ends: 'crescent' }); // on a dome
finial(into, { aside: 4, up: 9, high: 1.6, ends: 'cross', balls: 1 }); // on the gable of a church
finial(into, { aside: 8, up: 7, high: 1.4, ends: 'vane', gilt: 0x4a4c4e, turn: 0.7 }); // on a town hall
```

## A crowd of the undead, mourners or pilgrims in shrouds that reach out for one

`shroudedFigure` of `geometry/people/shrouded-figure.js`. One of the risen dead, a mourner, a leper or a ghost in a torn shroud: stooped under its hood, its bare skull lifted, its arms held out for what goes by. It stands still, so that a crowd of hundreds is a few of them drawn as copies.

```js
import { GeometryBuilder } from 'roamwright';
import { shroudedFigure } from 'roamwright/geometry/people/shrouded-figure.js';

shroudedFigure(new GeometryBuilder(), { high: 1.7, reach: 0.9, stoop: 0.5, cloth: 0x5b544c });
```

## A crust, silt or a pond that keeps out of the ravines cut through its ground

`levelGround` of `geometry/land/level-ground.js`. Where the ground of a sheet lies level enough to hold what only dries or stands on the flat: a pan's crust, a flood's silt, a pond.

```js
import { levelGround } from 'roamwright/geometry/land/level-ground.js';

const sheet = { heights: new Float32Array(33 * 33), stride: 33, spacing: 6 },
  level = levelGround(sheet, { left: 8, top: 8, width: 10, height: 10 });
level[0]; // 1: nothing near that point stands over it
```

**Gives back:** How far each point of the window, row by row, is level ground, 0 to 1.

## A curtain, a banner, a flag or an awning's poles for a thing of my own

`hanging` of `geometry/props/hanging-parts.js`. What hangs and what flies: a cloth from its upper edge (a curtain, a banner, a tapestry, washing), a flag from its pole, and what they are carried by: a rod, a pole with its yard, a frame of four posts. All of it is told how the wind takes it, so a cloth material moves it (rendering/materials/cloth-material.js) and any other lets it hang still.

```js
import { flag, hanging, pole } from 'roamwright/geometry/props/hanging-parts.js';

const { hoist, yard } = pole(into, { high: 5, yard: 1.2 });
hanging(into, { at: yard.at, fits: yard, long: 2.4, hem: 'swallow', cloth: 0x5a2430, border: 0.08, figures: [{ shape: 'disc', wide: 0.6 }] });
flag(into, { at: hoist.at, long: 1.8, high: 1 });
```

## A curved bench, seats round a council's floor

`ringSeat` of `geometry/props/ring-seat.js`. A bench that follows a ring, as they stand round a council's floor or along a round hall's wall: its board bent to the ring, on supports that look to the middle, with a back if it is told one.

```js
import { ringSeat } from 'roamwright/geometry/props/ring-seat.js';

ringSeat(into, { radius: 6, arc: 2.4, high: 0.45, back: 0.5 }); // the middle of the ring is at the joint
```

## A curved or spiral stair with solid sides and stone treads, and how high its steps are for whoever climbs it

`stepOfRoundStair` of `geometry/props/round-stair.js`. A stair built of masonry that winds round an open well, between two solid strings: treads with a nosing on a smooth soffit, a parapet on both its sides and a handrail over it. With a narrow well it is a stairwell's, with a broad one the grand curve of an entrance hall. (An open one of metal is `windingStair` of winding-stair.js.)

```js
import { GeometryBuilder } from 'roamwright';
import { roundStair, stepOfRoundStair } from 'roamwright/geometry/props/round-stair.js';

const told = { high: 3.6, well: 0.5, wide: 1.2, turn: 5 };
roundStair(new GeometryBuilder(), told);
stepOfRoundStair(told, 0.2, 1.1); // the height of the tread there, or null beside the stair
```

**Gives back:** Metres over its foot; null where the stair does not go.

## A curved sheet from a formula: a sail, a vault, a slide

`sampleSurface` of `geometry/shapes/sampled-surface.js`. Tessellate a parametric sheet into triangles with smooth normals for a geometry builder.

```js
import { GeometryBuilder } from 'roamwright';
import { sampleSurface } from 'roamwright/geometry/shapes/sampled-surface.js';

const ground = new GeometryBuilder();
sampleSurface(ground, 8, 8, (u, v) => [16 * u, 2 * Math.sin(u * Math.PI), 16 * v], [0.3, 0.5, 0.2]);
const parts = ground.parts(); // 128 triangles
```

## A dais of steps for a throne, an altar or a statue; a throne of stone, whole or smashed; an armillary or a clockwork of nested rings; the marks of claws

`steppedDais` of `geometry/props/ruined-seats.js`. What stood at the heart of a dead city: a dais of stepped courses with its paving heaved, a throne of stone smashed as far as it is told, and an instrument of nested rings that still counts, on its spindle; and the scores a beast's claws left on a stone's foot.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { ringInstrument, smashedThrone, steppedDais } from 'roamwright/geometry/props/ruined-seats.js';

const { top } = steppedDais(into, { half: 6 });
smashedThrone(into, { at: top.at.clone().multiply(standing(0, 0, -4)), wreck: 0.7 }); // its front to +z
ringInstrument(into, { at: top.at });
```

## A darkness, a haze or smoke that lies over a whole town, seen from a hill

`createDarkDome` of `rendering/sky/dark-dome.js`. A dome of darkness over a town or a wood, seen from outside: thickest where one looks straight through it and gone at its rim and its crown, so that what is under it sinks into the night while the sky over it stays clear. In a pale colour it is a haze of dust or smoke that lies over a place.

```js
import { createDarkDome } from 'roamwright/rendering/sky/dark-dome.js';

const night = createDarkDome({ wide: 580, high: 24 });
night.position.set(town.x, groundAt(town.x, town.z) - 4, town.z);
scene.add(night);
```

## A dead beast that lies on the ground, neither sunk in it nor over it

`layOnSide` of `motion/people/figure-rest.js`. Where a figure rests on its side. A body turned over about the line it stands on would sink or float by whatever its lowest point comes to: how far that lies below the figure's origin once it is rolled belongs to the body (a paw's reach to the side, a flank's depth), so it is read from the figure's own points, as it stands, and kept for its geometry.

```js
import * as THREE from 'three';
import { layOnSide } from 'roamwright/motion/people/figure-rest.js';

const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.3)),
  group = new THREE.Group().add(body);
layOnSide({ seed: 0.7, yaw: 0, hi: body }, { lean: 0, size: 1 }, group, 1); // over on its side, its lowest point on the ground
```

## A dead or frozen beast of a scene, in a pose of its own

`settleActing` of `rendering/animals/acting-still.js`. A beast in the middle of what it does, and still: thrown dead on a path, frozen at a blow, turned to stone. Its own acting (motion/acting/) brings it there; then it is drawn where it stands, or as plain geometry without its bones, one or a hundred.

```js
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { createSaurianActing } from 'roamwright/motion/acting/saurian-acting.js';
import { settleActing } from 'roamwright/rendering/animals/acting-still.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';

const beast = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) }),
  fallen = settleActing(beast, createSaurianActing({ ground: (x, z) => 0 }), { pose: 'dead', x: 2, z: 5 });
scene.add(fallen.group);
```

**Gives back:** The figure as the actor that has moved: all it had, and where it stands.

## A deck that sailors can work: pin rails, ladders, pumps, bitts

`ladder` of `geometry/ships/ship-deck-gear.js`. The working gear of a decked ship, each a part: pin rails inside her bulwarks where her ropes come down, their spare line hung in coils; a ladder up to a raised deck; the pumps by her mainmast and the bitts at her bow. All of it stands at her sides and about her masts: the middle of her deck is left clear to walk and work on.

```js
import { GeometryBuilder } from 'roamwright';
import { bitts, ladder } from 'roamwright/geometry/ships/ship-deck-gear.js';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';

const quay = new GeometryBuilder();
const { aft, stem } = hull(quay, { long: 26, wide: 7, aft: [-7, 1.6] });
ladder(quay, { at: aft.at, fits: aft });
bitts(quay, { at: stem.at, fits: stem });
```

## A deck, a castle or bulwarks on a hull of my own

`deck` of `geometry/ships/ship-decks.js`. What stands on a hull inside her rail: her decks of planks, the boarded fronts of her castles, her bulwarks with their timberheads and cap rail; or, in an open boat, her ribs, bottom boards and thwarts. Each is a part and stands on a joint of `hull` (ship-hull.js).

```js
import { GeometryBuilder } from 'roamwright';
import { bulwarks, castle, deck } from 'roamwright/geometry/ships/ship-decks.js';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';

const yard = new GeometryBuilder();
const ship = hull(yard, { long: 26, wide: 7, fore: [8, 1.4] });
deck(yard, { at: ship.deck.at, fits: ship.deck, hatch: [2, 2.6, 3.4] });
castle(yard, { at: ship.fore.at, fits: ship.fore });
bulwarks(yard, { at: ship.rail.at, fits: ship.rail });
```

**Shown by:** [small-world-kinds.js](../../examples/small-world-kinds.js).

## A desk on end panels, a steel case with drawers or doors, shelves on steel uprights

`steelCase` of `geometry/props/desk-parts.js`. What an office, a school or a store keeps its things in and works at: a table on end panels, a case of sheet steel with drawers or doors, and shelves on steel uprights. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { steelCase } from 'roamwright/geometry/props/desk-parts.js';

steelCase(new GeometryBuilder(), { wide: 0.46, high: 1.32, rows: 4, labels: true }); // a filing cabinet
steelCase(new GeometryBuilder(), { wide: 0.6, high: 1.6, rows: 0, doors: 2, glazed: true, color: 0xe6e8e6 }); // a cabinet with glass doors
```

## A dog, a wolf or a great cat of my own that acts in a film

`createCanineActing` of `motion/acting/canine-acting.js`. An animal on the four-legged skeleton (rendering/animals/animal-canine-figure.js) as one of a film's cast: a dog, a wolf, a great cat, a bear. Its body rises and falls on its own legs, it prowls, guards, sits, cowers and strikes as a scene asks, and dead it lies on its side.

```js
import { createCanineActing } from 'roamwright/motion/acting/canine-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { wolf: createCanineActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `flees`, `bearing`, `place`.

## A doll or a thing that is one of the cast

`createPlainFigure` of `rendering/bodies/plain-figure.js`. A figure of one piece for a film's cast, without a joint: a doll, an idol, a thing that acts.

```js
import { createPlainFigure } from 'roamwright/rendering/bodies/plain-figure.js';

const doll = createPlainFigure(geometry, { material, height: 0.24, kind: 'doll' });
```

**Gives back:** The figure.

## A doll, a puppet's body, or a toy animal of cloth and fur

`clothDoll` of `geometry/props/toy-parts.js`. Toys and charms of cloth: a doll in a gown, hooded or with hair of yarn, and a beast sewn of rag and fur. A child's plaything, a witch's poppet, an offering at a shrine.

```js
import { GeometryBuilder } from 'roamwright';
import { clothDoll, ragBeast } from 'roamwright/geometry/props/toy-parts.js';

const into = new GeometryBuilder();
const { crown } = clothDoll(into, { cloth: 0x4a4552, hair: 0x241b15 });
ragBeast(into, { fur: 0x6d6459, ears: 0.05, tooth: 0xf3ecd8 });
```

## A dome of copper or bronze plates, whole or half buried; a crown worked in metal on a wall, a door or a shield

`metalDome` of `geometry/props/metal-dome.js`. A dome of metal plates laid between ribs, whole over a hall or sunk to its shoulder in ash or sand; and a crown of a band and tall points worked into such a curve, for the arms of who built it.

```js
import { metalDome, wroughtCrown } from 'roamwright/geometry/props/metal-dome.js';

const { side } = metalDome(into, { radius: 8, down: 1.3 }); // its middle on the ground, so that much of it stands out
wroughtCrown(into, { at: side.at, wide: 4 });
```

## A dome on a tower, a gatepost or a rotunda; a dome of stained glass, from outside or within

`capDome` of `geometry/towns/dome-parts.js`. Domes as parts of a great building: a plain half sphere for a turret, a gatepost or a lantern, and one of leaded panes between broad ribs, seen from outside or, where it is over a hall, from within; and one whose crown has fallen in. (A dome laid in gores on its ring, whole or still building, is `domeRoof` of house-parts.js.) Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { capDome, paneDome } from 'roamwright/geometry/towns/dome-parts.js';
import { drumMass, pillar } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { top } = drumMass(into, { wide: 12, high: 5 });
paneDome(into, { at: top.at, wide: 11.6, high: 5.4, panes: [0x884a44, 0x426666, 0xa07839] });
const posts = pillar(into, { aside: 9, pair: true, square: true, high: 2 });
for (const post of posts) capDome(into, { at: post.top.at, fits: post.top, over: 0.05 });
```

## A domed hall, a chapel, a mosque or a reading room with light from above, walked into

`buildLanternOutside` of `geometry/premises/lantern-roof.js`. A lantern over a hall: its ceiling rises in rows of three-cornered facets from many sides to a ring, and on the ring stands a dome of glass within a lattice of ribs; from outside, a roof that falls to every side of the hall with the same dome on it. One word of a room, `lantern`, tells both. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { buildLanternOutside } from 'roamwright/geometry/premises/lantern-roof.js';

const lantern = { foot: 7, eye: 3.4, rise: 4, dome: { high: 3.4 } }, // a hall of prayer, a reading room
  chapel = { sides: 4, foot: 5, eye: 1.8, rise: 5, tiers: 1, dome: { high: 4.5, point: 0.6, ribs: 8 } },
  market = { sides: 12, foot: 9, eye: 5, rise: 3, tiers: 3, dome: null }; // a round light of glass in the roof
const building = readBuilding({
  name: 'Reading room',
  outline: [[0, 0], [0, 18], [18, 18], [18, 0]],
  storeys: [{ height: 6, rooms: { name: 'room', lantern, doors: [{ at: [9, 18] }] } }],
});
const [room] = building.rooms, // room.lantern.top: metres its dome rises to
  faces = new CityFaces();
buildLanternOutside(faces, room.lantern); // as `buildOutside` does for the whole house
```

## A door by itself: pulled back against a wall, broken in, fallen

`plankLeaf` of `geometry/props/door-leaf.js`. The leaf of a door as a thing by itself: planks on ledges, with iron straps, hanging open on one hinge, leaning where it was put or lying where it fell. A door in its doorway is a `house` part of a town (geometry/towns/house-kinds.js) or a room's (geometry/rooms/room-openings.js).

```js
import { GeometryBuilder } from 'roamwright';
import { plankLeaf } from 'roamwright/geometry/props/door-leaf.js';

plankLeaf(new GeometryBuilder(), { wide: 1.1, high: 2.1 });
plankLeaf(new GeometryBuilder(), { split: 0.4, hangs: 0.06 }); // broken in, and off its upper hinge
```

## A door mat, an air conditioner's box on a wall, a fire extinguisher with its sign

`doormat` of `geometry/props/doorside-parts.js`. What lies and hangs by a door and along a corridor of today: a mat, the box of an air conditioner on an outside wall with its pipe, a fire extinguisher under its sign.

```js
import { coolingBox, doormat, extinguisher } from 'roamwright/geometry/props/doorside-parts.js';

doormat(into, { wide: 1.8, deep: 0.9 });
coolingBox(into, { pipe: 3 }); // on a wall, its joint under the box
extinguisher(into, {}); // on a wall, its joint on the floor
```

## A door of today: flush, panelled or glazed, one leaf or two, with its case, handle and closer

`hungLeaf` of `geometry/props/hung-doors.js`. Doors of a school, an office, a shop or a flat: a leaf with its panes, its grille, its handle and its closer, and the case it hangs in. The leaf is a part by itself, so that whatever swings or slides doors moves it, and it looks as it should from both its sides.

```js
import { GeometryBuilder } from 'roamwright';
import { doorCase, hungLeaf } from 'roamwright/geometry/props/hung-doors.js';

const into = new GeometryBuilder(),
  { leaves } = doorCase(into, { wide: 1.8, high: 2.3, leaves: 2, color: 0x222427 }); // each joint says how wide, how high, and which hand
for (const fits of leaves) hungLeaf(into, { at: fits.at, fits, panes: [1, 1], handle: 'pull', color: 0x222427, open: 0.6 });
```

## A door that revolves, its drum and its wings, or a turnstile of bars

`drumWalls` of `geometry/props/revolving-parts.js`. What a door that revolves is made from: the drum it stands in, with its two mouths, and the wings that turn in it about their shaft. Both stand upright on the floor at the shaft, one mouth to +z. The drum never moves; the wings are built into a builder of their own where they are to turn, as `createDoorRevolving` (`motion/rooms/door-revolving.js`) says. The same two make a hotel's door, a wide one with a motor, and a turnstile of bars as high as a man.

```js
import { GeometryBuilder } from 'roamwright';
import { doorDrum, drumWalls, revolvingWings } from 'roamwright/geometry/props/revolving-parts.js';

const still = new GeometryBuilder(),
  turning = new GeometryBuilder();
doorDrum(still, { radius: 1.1, high: 2.2, color: 0x4a3222 });
revolvingWings(turning, { radius: 1.1, high: 2.2, color: 0x4a3222 }); // a mesh whose rotation.y is the door's angle
const solids = drumWalls({ radius: 1.1 }); // what stops a visitor, beside the wings: `[x0, z0, x1, z1]` each
```

**Gives back:** `[x0, z0, x1, z1]` metres from the shaft, one mouth to +z.

## A door that revolves, pushed by whoever walks through it or driven by a motor, or a turnstile

`createDoorRevolving` of `motion/rooms/door-revolving.js`. How a door of wings about a shaft turns for whoever goes through it: pushed on by the one who walks in it, or driven slowly as somebody comes, never into the back of anyone, and left to run down until its wings close both its mouths again. It is asked and answers as a leaf on a hinge does (`door-swing.js`), so whatever hangs the one can hang the other. Pure: no meshes, no world.

```js
import { createDoorRevolving } from 'roamwright/motion/rooms/door-revolving.js';

const door = createDoorRevolving({ x: 0, z: 0, y: 0, nx: 0, nz: 1, radius: 1.1, height: 2.2 }),
  walker = { x: 0.6, y: 0, z: 1, vx: 0, vz: -1.1, radius: 0.24 };
door.carry(walker, walker); // in the drum one goes round with the door, and not against its shaft
door.step(0.016, [walker]); // each frame; then turn what is drawn by `door.angle` about the upright
```

**Gives back:** `angle` is how far its wings are turned about the upright, `rate` how fast they go. `step` moves them and answers whether they moved; `hold(angle)` keeps them at an angle for a script, `hold(null)` lets them go; `settle` closes its mouths at once. `crosses` says whether a straight step goes through a wing, `bars` whether a circle at a point touches one. `carry` writes into `out.vx` and `out.vz` how one in the drum goes round with it, or on its threshold steps clear of a wing, in place of straight on, and answers whether it did. `passage` gives the line of a walk through it, `[x, z]` each, in by the mouth at `side` (1 at `nx, nz`, -1 opposite) and out by the other, for people who go by a route.

## A door that slides open for whoever comes, as a shop's or a station's

`createDoorSliding` of `motion/rooms/door-sliding.js`. How a door slides for whoever comes to it: its leaves draw apart as soon as somebody is near and going its way, stay open while anyone is in it, and close behind them. It keeps to the contract of `createDoorSwing` (door-swing.js), so that what drives doors need not know which it has. Pure: no meshes, no world.

```js
import { createDoorSliding } from 'roamwright/motion/rooms/door-sliding.js';

const door = createDoorSliding({ x: 0, z: 0, y: 0, nx: 0, nz: 1, width: 1.8, height: 2.3 });
door.step(1 / 60, [{ x: 0, y: 0, z: 1.5, vx: 0, vz: -1.2, radius: 0.3 }]);
door.angle; // how far it stands open, 0 shut to 1
```

**Gives back:** `angle` is the share of its way that is open, 0 to 1; the rest as `createDoorSwing` has it.

## A door, a gate or a shutter that opens and shuts on a cue

`createCalledDoor` of `motion/rooms/called-door.js`. A door that a script opens and shuts, with nobody's hand on it: the leaf of a house that lets in whom it chooses, a gate a guard has open in a film. It gathers way, slows before it is as far as it goes and comes to its frame softly, and a wide leaf goes more slowly than a narrow one, as every door of the engine's (`door-swing.js`). It is told by a share, so a cue needs no angle. Pure: it says how far the leaf stands open, and whoever drew it turns it.

```js
import { Group } from 'three';
import { createCalledDoor } from 'roamwright/motion/rooms/called-door.js';

const hinge = new Group(); // the leaf hangs in it
const door = createCalledDoor({ width: 1.2 }, angle => (hinge.rotation.y = angle));
door.open(); // on a cue; `door.open(0.4)` leaves it ajar, `door.open(0)` lets it fall to
door.tick(0.016); // each frame, the seconds since the last
door.reset(); // shut at once, for a scene that starts again
```

**Gives back:** `open` says how far it is to stand open from then on, 0 to 1; `tick` moves it and answers whether it moved; `reset` shuts it at once.

## A double-deck bus, open or closed

`upperDeck` of `geometry/vehicles/upper-deck.js`. The upper deck of a bus as a part on the `inside` of a body: a floor over the lower roof, a wall round it with rounded corners in the vehicle's paint, rows of seats; open to the sky, covered over a part of its length, or closed all along with windows. Those who sit up there are seen from the street (its joint `seats`). Worker-safe.

```js
import { upperDeck } from 'roamwright/geometry/vehicles/upper-deck.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
upperDeck(into, { along: [0.3, 9], floor: 2.5, rows: [[1.6, 8.6]] }); // open
upperDeck(into, { along: [0.3, 9], floor: 2.5, rows: [[1.6, 8.6]], cover: [0.3, 3.4] }); // a roof over the front third
upperDeck(into, { along: [0.1, 9], floor: 2.4, rows: [[1.2, 8.6]], cover: [0, 9] }).seats.length; // closed: 40
```

## A dragon far off that costs next to nothing

`wearRemoteSkin` of `rendering/animals/remote-skin.js`. A third, lightest skin for a great beast, worn while it is a small thing in the picture.

```js
import * as THREE from 'three';
import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { wearRemoteSkin } from 'roamwright/rendering/animals/remote-skin.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';

const beast = createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, material: creatureMaterial(true) });
const wear = wearRemoteSkin(beast.lo, async () => saurianAtOnce(THEROPOD, { level: 0 })); // asked for once, when it is first that far
wear(camera.position.distanceTo(beast.group.position), beast.group.scale.y); // each frame
```

**Gives back:** Called each frame with how far the beast is and how much nearer the lens brings it.

## A dragon that flies, lands and fights in a film

`createWingedActing` of `motion/acting/winged-acting.js`. A great winged beast of limbs, a dragon, as one of a film's cast. A scene gives it a place for the middle of its body, in the air or on the ground; near the ground it stands on it. What it is asked by a pose: `strike`, it strikes with what it has, from the air with its talons; `guard`, `point` and `roar`; `skim`, it keeps the wing however low it goes; `carry`; `lie` and `dead`: killed in the air it falls, on the ground it goes over. It comes down feet first.

```js
import { createWingedActing } from 'roamwright/motion/acting/winged-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { dragon: createWingedActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `flier`, `motion`, `bearing`, `place`.

## A drain across a square, a gully by a kerb, a gully's cover or a manhole in paving or a road

`slotDrain` of `geometry/ground/drains.js`. What lies flush in paving: a drain with its slot along pale slabs, a round or a square cover of iron. Areas for `layGround`, laid over what is there.

```js
import { ironCover, kerbIron, slotDrain } from 'roamwright/geometry/ground/drains.js';
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';

const paving = { points: [[-20, 0], [-20, 12], [20, 12], [20, 0]], y: 0, surface: 'flags', colour: 0x9a948b };
const road = { line: [[-24, -2], [24, -2]], width: 6, surface: 'asphalt', colour: 0x55565a };
layGround({ areas: [paving, road, ...kerbIron(road), ...slotDrain([[-20, 4], [20, 4]], { y: 0 }), ...ironCover(3, 8, { y: 0 })], rect: { x0: -24, z0: -8, x1: 24, z1: 16 } });
```

**Gives back:** Areas, the slot after its slabs or one strip of slotted covers. **Shown by:** [bilkent/roads.js](../../examples/bilkent/roads.js), [bilkent/things.js](../../examples/bilkent/things.js).

## A drainpipe, a ventilation unit or a vent for a large house of today

`downPipe` of `geometry/props/facade-parts.js`. What a house of today has on its outer walls and its roof: the pipe that brings the rain down, the case that airs its rooms, the hood over a shaft.

```js
import { GeometryBuilder } from 'roamwright';
import { downPipe, roofUnit, ventHood } from 'roamwright/geometry/props/facade-parts.js';

downPipe(new GeometryBuilder(), { high: 9, hopper: true }); // of zinc, from a box under the eave
downPipe(new GeometryBuilder(), { high: 6, square: true, color: 0x3a3c3e, spills: false }); // flat, into the drain
roofUnit(new GeometryBuilder(), { wide: 4.2, fans: 3, duct: 2.5 });
ventHood(new GeometryBuilder(), { wide: 0.5, high: 0.9 });
```

## A drawing, a plan, a poster, a painting or a page of print for a wall, a table or a board, each another

`drawnSheet` of `geometry/props/drawn-sheet.js`. A sheet of paper, card or canvas with something on it: a plan of a building, a page of words, a sketch of a head or a pot, blocks of colour, a hill against a sky, a poster, a notice that can be read. What is on it comes from its seed, so a wall of them has no two alike.

```js
import { drawnSheet } from 'roamwright/geometry/props/drawn-sheet.js';

drawnSheet(into, { wide: 0.84, high: 0.59, shows: 'plan' }); // pinned to a wall, its lower edge at the joint
drawnSheet(into, { wide: 0.6, high: 0.8, shows: 'fields', paper: 0xd8c7a0, inks: [0x8a3b2a, 0x274a5e, 0xd09a3a], lies: true });
drawnSheet(into, { text: 'Chess club\nThursday 17.30\nroom 104', paper: 0xf2e39a }); // a notice, its first row the largest
```

## A drawn shadow, a burn, a dark opening, or a line drawn in the sand or on a wall while somebody watches

`createLaidShapes` of `rendering/land/laid-marks.js`. Marks laid on the ground or on a wall while a scene is shown: flat shapes one can see through (a shadow drawn by hand, a burn, the dark of an opening), and lines that are drawn before one's eyes (a finger in the sand, a dagger on a wall, chalk on a floor).

```js
import { createDrawnLine, createLaidShapes } from 'roamwright/rendering/land/laid-marks.js';

scene.add(createLaidShapes([[[0, 0], [0.4, -0.1], [0.5, 0.2], [0.1, 0.1]]], { color: 0x140e10, opacity: 0.55, up: 0.012 }));
const hull = [[-0.2, 0, 0], [0, 0, 0.1], [0.2, 0, 0]], mast = [[0, 0, 0.1], [0, 0, -0.2]];
const { mesh, drawStrokes } = createDrawnLine([hull, mast], { thick: 0.02, color: 0x77603f, ridge: { color: 0xd9c39a } });
scene.add(mesh);
drawStrokes(1.5); // the hull, and half of the mast
```

**Gives back:** Seen from both sides, unlit; it hides nothing behind it and casts no shadow.

## A drawn shore that strays into headlands, bays and coves

`createCoastWander` of `geometry/land/coast-wander.js`. How far nature moves a shore from the line it was drawn as: headlands where the rock is hard and wide bays between them, smaller bays and points on those, the long arcs no straight reach outlasts, and the coves of a rocky coast.

```js
import { createCoastWander } from 'roamwright/geometry/land/coast-wander.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wander = createCoastWander({ noise: createNoise(7), hard: 0.6 });
```

**Gives back:** `swingAt`: the headlands and wide bays, about -1 to 1 and to be multiplied by `headland[1]`; `rockAt`: how rocky the shore is, 0 to 1, on a headland (its `swing`) more than in a bay; `detailAt`: metres the shore's finer shape moves it, for that rock.

## A drinking fountain in a wall at a street corner, or a long trough under spouts for beasts

`wallFountain` of `geometry/towns/wall-fountain.js`. A fountain in a wall: a niche under an arch between piers of dressed stone, spouts of bronze in its back, a tablet over them, and a trough before it, under eaves or a plain coping. One finds it at the corner of a street, in a court, by a stable or on a road over a hill. Its water is the page's: a joint stands at each spout, and one on the trough's water. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { wallFountain } from 'roamwright/geometry/towns/wall-fountain.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 2 });
const { spouts } = wallFountain(into, { wide: 2.8, tablet: true, eaves: 0.5 }); // at a street's corner
wallFountain(into, { aside: 6, wide: 1.5, high: 1.6, pointed: 0, trough: 0.4 }); // a plain one for whoever goes by
wallFountain(into, { aside: 14, wide: 7, high: 2, spouts: 4, trough: 5.6, pointed: 0 }); // where a herd drinks
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A face alone, for a mask or a relief

`faceSculpt` of `geometry/people/face-grid.js`. The grid a head is sculpted on: rows by height and columns by angle round from the front, crowded where a face needs them (the lids, the nose, the lips). Behind the face only some of the rows go on, joined to the rest without a gap.

```js
import { faceSculpt } from 'roamwright/geometry/people/face-grid.js';
import { FACE_COARSE } from 'roamwright/geometry/people/figure-face-grids.js';
import { HEAD_PRESETS } from 'roamwright/geometry/people/head-presets.js';
import { headFn } from 'roamwright/geometry/people/head-shape.js';

const { P, N, idx } = faceSculpt(headFn(HEAD_PRESETS.man, false), FACE_COARSE); // positions, normals and triangles
```

**Gives back:** Positions, normals, channels and triangles.

## A face sculpted from its features

`headFn` of `geometry/people/head-shape.js`. The face of a figure drawn from its features: brow, eyes, nose, lips, jaw, ears' roots, and the marks of age and scars.

```js
import * as THREE from 'three';
import { HEAD_PRESETS } from 'roamwright/geometry/people/head-presets.js';
import { headFn } from 'roamwright/geometry/people/head-shape.js';

const face = headFn({ ...HEAD_PRESETS.woman, nose: 1.2 }),
  at = new THREE.Vector3();
face(new THREE.Vector3(0, 0, 1), at, {}); // where the face lies straight ahead, metres from the head's middle
```

## A face, in any skin and of any cast

`face` of `geometry/people/face-part.js`. A face by itself, with the skull and the neck it goes on into: the one sculpted head everybody in the engine has, in any skin, of any age, build and cast. The seed makes it somebody's, and a few words of its traits a whole people's. Its eyes and its hair are parts of their own (eye-part.js, hair-part.js), which stand on its joints; head-part.js puts all of them together.

```js
import { GeometryBuilder } from 'roamwright';
import { eye } from 'roamwright/geometry/people/eye-part.js';
import { face } from 'roamwright/geometry/people/face-part.js';

const into = new GeometryBuilder(),
  { eyes } = face(into, { skin: 0x3f6fae, earPoint: 1, traits: { cheek: 1.5, jaw: 0.2 } });
for (const fits of eyes) eye(into, { iris: 0xc9a13b, at: fits.at, fits });
```

**Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## A farm or a house in ruins, its roof fallen in

`fallenRoof` of `geometry/towns/fallen-roof.js`. A roof that has come down into the house it covered: the posts and the plates at the eaves still stand, and the boards hang from them down to the floor in the middle, those there broken or gone.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { fallenRoof } from 'roamwright/geometry/towns/fallen-roof.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { solids } = fallenRoof(into, { wide: 7, deep: 9, high: 2.4, gone: 0.4 }); // both of its slopes, on the ground of a ruin
console.log(solids.length);
```

## A fiddle, a viol or the bow either is played with

`fiddle` of `geometry/props/fiddle-parts.js`. What is played with a bow: a fiddle, its back and belly arched, its waist cut in for the bow, its neck, its strings; and the bow itself. Told of another length, waist or number of strings it is a viol, a child's fiddle or a rebec.

```js
import { GeometryBuilder } from 'roamwright';
import { fiddle, fiddleBow } from 'roamwright/geometry/props/fiddle-parts.js';

const into = new GeometryBuilder();
const { grip, bridge } = fiddle(into, { wood: 0x7c4a26 }); // its foot, where a chin rests, at the joint, its neck along +z
fiddleBow(into, { at: grip.at }); // lying along its neck
```

## A field littered with bones, or a mound of bones and skulls under a throne or a gate

`litterBones` of `geometry/props/littered-bones.js`. Bones by the hundred: single ones littered over a wide ground, and a mound of them with skulls among them, that something may stand on. Both go into any sink that takes a shape and its place: a kit's builder, or `createRemains`, which draws them as instances. A few bones strewn about are the thing `strewnBones` (docs/make-a-thing.md).

```js
import { createUnitShapes } from 'roamwright';
import { scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';
import { boneMound, litterBones } from 'roamwright/geometry/props/littered-bones.js';
import { createRemains } from 'roamwright/geometry/props/remains.js';

const bones = createRemains();
const shapes = createUnitShapes();
const colorOf = () => [0.7, 0.66, 0.56];
litterBones(bones, shapes, scatteredPlaces({ count: 900, area: [-20, -8, 20, 8] }), { colorOf });
boneMound(bones, shapes, { x: 0, z: 30, wide: 8, rise: 0.6, colorOf });
console.log(bones.count);
```

## A figure or a line of boulders laid out on the ground: a stone serpent, an alignment, the edge of a plot; a rough wall against the wind; a vein of quartz over rock

`stoneLine` of `geometry/props/laid-stones.js`. What is laid out over the ground in a line: boulders that somebody rolled together into the body of a beast, with moss and cobbles between them; a rough wall of them to break the wind; and a vein of paler stone that runs over bare rock. Each lies on the ground wherever that goes.

```js
import { GeometryBuilder } from 'roamwright';
import { dryWall, stoneLine, stoneVein } from 'roamwright/geometry/props/laid-stones.js';

const into = new GeometryBuilder();
const points = Array.from({ length: 13 }, (_, i) => [0.5 * Math.sin(i * 0.8), -i / 2]);
stoneLine(into, { points, from: 0.04, to: 0.53, head: 0.9 }); // a serpent, its head at the far end
stoneVein(into, { points: [[-3, 1], [3, 2.6]] });
dryWall(into, { points: [[-3, 4], [0, 5], [3, 4]], high: 1.1 });
```

## A figure, a mark or a stain painted on a tree, a post or a column

`roundPaint` of `geometry/props/round-paint.js`. What is painted on something round and upright: a trunk, a post, a column. Strokes and dabs follow its girth, their edges as uneven as a brush or a finger leaves them, and what is stuck in it (a nail, a peg) finds its places there.

```js
import { roundPaint } from 'roamwright/geometry/props/round-paint.js';

// a face on a column 0.6 m across, 1.7 m up
roundPaint(into, {
  wide: 0.6,
  up: 1.7,
  dabs: [{ at: [0, 0], wide: 0.3, high: 0.4, color: 0xd8d0b8 }, { at: [-0.06, 0.05], wide: 0.04 }, { at: [0.06, 0.05], wide: 0.04 }],
  strokes: [{ line: [[-0.07, -0.08], [0, -0.11], [0.07, -0.08]], wide: 0.02 }],
  color: 0x2a2420,
});
```

## A fireplace in a hall, a kitchen or an inn, with its mantel and its hood

`chimneyBreast` of `geometry/props/chimney-parts.js`. A fireplace against a wall: two piers with a mantel over them, a hood of stone drawing in to the flue, its back black with soot, and a pair of iron dogs to lay the logs on. The fire itself, the pot over it and what stands on the mantel are parts of their own, on its joints.

```js
import { GeometryBuilder } from 'roamwright';
import { chimneyBreast } from 'roamwright/geometry/props/chimney-parts.js';
import { coals } from 'roamwright/geometry/props/fire-parts.js';

const into = new GeometryBuilder();
const { hearth, shelf } = chimneyBreast(into, { wide: 2.9, high: 1.5, hood: 1.9, stone: 0xa89c84 });
coals(into, { at: hearth.at, wide: 0.7 });
```

## A first frame that does not wait for the card to build what draws it

`createPipelineWarmup` of `rendering/loading/warm-pipelines.js`. Pipeline warm-up: hands the card, one draw at a time and only while the page waits, every program a scene's first frame draws into its target (and any full-screen post-processing passes into theirs), so the card builds its pipelines behind the loading bar instead of in that frame's wait.

```js
import { createPipelineWarmup } from 'roamwright/rendering/loading/warm-pipelines.js';

const pipelines = createPipelineWarmup({
  renderer,
  scene,
  camera,
  target: () => null,
  useProgram: program => program.getUniforms(),
});
pipelines.enqueue();
await pipelines.flush();
```

## A first frame that waits for no shader and no pipeline

`createSceneWarmup` of `rendering/loading/scene-warmup.js`. All that a graphics card has to make for a scene before its first frame, in one: the programs of what stands in it, compiled again as more is built, and the pipelines each draw of them needs, handed to the card one by one behind the loading bar.

```js
import { createSceneWarmup } from 'roamwright/rendering/loading/scene-warmup.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';
import { createFirstUse } from 'roamwright/runtime/loading/first-use.js';

const { putToUse, useProgram } = createFirstUse({ renderer }),
  shaders = createShaderWarmup({ renderer, scene, camera, useProgram, onReady: () => warm.onLinked() }),
  warm = createSceneWarmup({ renderer, scene, camera, shaders, putToUse, useProgram });
warm.beginWarm(); // as the first parts of the land stand
warm.warmPipelines({ cull: false });
await warm.finishPipelineWarmup(); // now the first frame waits for none of them
```

**Gives back:** `warmShaders(roots, { blocking })` compiles what was built and promises when it is in use; `beginWarm()` begins with the whole scene, and again every 150 ms until the end of the warm-up, so that what a long step has built so far links while it builds the rest. `warmPipelines(options)` queues what the scene is drawn with, as `enqueue` of `createPipelineWarmup` takes them, and `warmPostPipelines()` the passes'; both give how many. `onLinked()` hands over what has just linked. `finishPipelineWarmup()` promises when all of the queue is on the card, `stopPipelineWarmup()` leaves the rest, for the first frame is about to be drawn; `pipelinesBusy()` whether any waits. `drawPipelinesNow(roots)` draws things and their shadows into a pixel now, hidden as they may be, and promises when the card has.

## A first guess at what a device can draw

`createDeviceQuality` of `runtime/device/device-quality.js`. The first guess at how much a device can draw, made before any frame is timed, and the choices that follow from it: the presets offered, how the picture is finished, when the ground is drawn.

```js
import { createDeviceQuality } from 'roamwright/runtime/device/device-quality.js';
import { readDevice } from 'roamwright/runtime/device/device.js';

const { deviceQuality } = createDeviceQuality({ renderer, device: readDevice() });
deviceQuality(); // 'low', 'medium' or 'high'
```

**Gives back:** `deviceQuality`, `drawnInSoftware`.

## A first visit's compiling measured again on a browser that knows the page

`renewShaders` of `rendering/loading/shader-renewal.js`. A first visit's shaders, on a browser that has compiled this build before: its shader cache would serve them, and the page would load as a later visit does. Installed before the world loads, this renames main in every shader with the salt (the same work, other text), so that no cache can serve it, and with `parallel` asks the driver for parallel shader compilation. The function must stand on its own with nothing from this module: Playwright tools also inject its source into a page.

```js
import { renewShaders } from 'roamwright/rendering/loading/shader-renewal.js';

renewShaders({ salt: Date.now() % 1e6 }); // before the world loads
```

## A fish of my own

`fishKind` of `geometry/animals/fish-kinds.js`. Fishes as kinds of creature: the forms of fish-breeds.js by name with their length, and new ones told by how they differ from one that is there.

```js
import { fishKind } from 'roamwright/geometry/animals/fish-kinds.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createFishFigure } from 'roamwright/rendering/animals/fish-figure.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'silt whiskerer', {
  title: 'Silt whiskerer',
  breed: { like: 'catfish', long: 2.2, deep: 1.2, barbels: 1.6, tail: 0.8 },
  coat: { color: 0x6a5a3a, back: 0x2c2820, belly: 0xb8a888 },
});
const { rig, group } = createFishFigure(fishKind('silt whiskerer'), creatureMaterial(true)); // or createCreature('silt whiskerer')
```

**Gives back:** Its form, as fish-body.js draws it; metres from the snout to the tail's tips; its colours over the form's; and whether it is one of a shoal, which has no jaw to open and is bent as it is drawn.

## A fish, a roast bird, a joint of meat or slices of it for a table, a fist or a market's board; a drumstick or a strip of dried meat in a hand

`fish` of `geometry/props/meal-parts.js`. What is cooked and served: a fish, a roast fowl or its leg, cut or dried meat, a joint on its bone, and the fork it is taken with. Each lies on whatever it is put on, a dish, a grill or a board.

```js
import { GeometryBuilder } from 'roamwright';
import { drumstick, fish, roastFowl } from 'roamwright/geometry/props/meal-parts.js';

const into = new GeometryBuilder();
fish(into, { long: 0.3, skin: 0x8a9298 });
roastFowl(into, {});
drumstick(into, { long: 0.18 }); // for a hand, its middle at the bone
```

## A flare, a bloom or a glint in the air or under water, with no lamp in it

`createGlowSprites` of `rendering/light/glow-sprites.js`. Soft patches of light that hang in the air and always look at the eye: the flare of a sorcery under water, the broken glint of a surface far above, the tail of something that falls burning. They are added to what is behind them and light nothing; one bundle shines and dims as one.

```js
import { Scene } from 'three';
import { createGlowSprites } from 'roamwright/rendering/light/glow-sprites.js';

const scene = new Scene();
const bloom = createGlowSprites({ places: [{ size: 6 }, { x: 0.8, y: 0.6, size: 2 }], color: 0x22ff95, parent: scene });
bloom.shine(0.4);
```

**Gives back:** `shine` makes all of it so strong, and at 0 it is not drawn; `dispose` leaves a `map` it was given to its owner. **Ends:** `dispose()`.

## A flat roof with a parapet, a dome on a drum or a dome of patched tiles, for a house of my own kind

`flatRoof` of `geometry/towns/roof-parts.js`. Roofs that are lived on or looked at: a flat one with its parapet, a room, washing and pots, a hall's dome on a drum with lights round it, and a great dome laid in tiles that have gone two colors. Parts of a house as those of house-parts.js. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { drumWall } from 'roamwright/geometry/towns/house-parts.js';
import { flatRoof } from 'roamwright/geometry/towns/roof-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const recipe = { walls: { part: drumWall, high: 6, wide: 5 }, roof: { part: flatRoof, on: 'walls.eaves', wide: 3.4, deep: 3.4, empty: true } };
defineKind('house', 'waterTower', { title: 'Water tower', recipe });
const houses = createHouseKit({ shapes: createUnitShapes() });
flatRoof(houses.site(houses.kitNew()), { wide: 6, deep: 4, parapet: 1.1 }); // or by itself, on whatever you have built
```

## A flight at a doorway with floors to walk on and solid rails

`stepPrisms` of `geometry/premises/entrance-steps.js`. Steps at a raised doorway. The floor of the lower room stays level except immediately before the sill. Worker-safe.

```js
import { stepPrisms } from 'roamwright/geometry/premises/entrance-steps.js';

const flight = { from: [0, 3], to: [0, 0], y0: 0, y1: 0.36, width: 5, steps: 3, returns: true, rail: {} };
const { floors, rails } = stepPrisms(flight);
```

**Gives back:** Prisms for createPrismField in the flight's frame. Where steps overlap the highest stands first.

## A flint flake, a shard of glass or obsidian, a splinter of a broken blade

`flake` of `geometry/props/flake-part.js`. A flake broken off something hard and brittle, as a tool, a weapon or a find: its broken faces, its fresh edges and its point.

```js
import { GeometryBuilder } from 'roamwright';
import { flake } from 'roamwright/geometry/props/flake-part.js';

const { tip } = flake(new GeometryBuilder(), { long: 0.2, stone: 0x2c2f38, seed: 4 });
```

## A floating mountain or island of rock, torn out of the ground, that is seen from every side

`createTornRockShape` of `geometry/land/torn-rock-shape.js`. The outline of a whole mountain that hangs free, torn out of the earth: how far its walls stand out on every bearing at every height, with its fangs, gullies, ledges and sheared cliffs, its crown of peaks round a flat bench, the hollows set into it and a gate cut level into its wall. It is told in the rock's own frame, y up, metres and radians, a bearing from +x towards +z. The rock itself is made within it (torn-rock.js).

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createTornRockShape } from 'roamwright/geometry/land/torn-rock-shape.js';

const shape = createTornRockShape({
  low: -60, high: 40,
  profile: [[-60, 0], [-30, 22], [0, 34], [25, 24], [40, 6]], // how far out it reaches at each height
  fangs: [[8, -6, -55, 12, -20]],
  crown: { from: 22, base: 24, rise: 12, foot: 28, bench: { at: [0, 0], half: [8, 8], level: [30, 0, 0] }, peaks: [[-12, -10, 40, 8]] },
}, { noise: createNoise(7), seed: 7 });
shape.within(0, 0, 0); // true: rock
```

**Gives back:** `within(x, y, z)`, whether there is rock; `cover`, how many metres of it at least lie round a point; `axisAt(y, out)`; `bench(x, z)`; `gate` with where it is (`at`); the `hollows`; `sheared(x, y, z)`, how far a point is on a sheared face, and `under(x, y, z)`, how near under a hollow's mouth, both 0 to 1.

## A flood that comes over a plain, a burst dam, a great wave running up a shore

`createSurgeFront` of `rendering/water/surge-front.js`. The front of a flood running over a land: a wall of churned water with a ragged lip and a crest that breaks white, falling back to deep water behind it, which thins out over the last of the way to its sides and to where it came from. Laid anew for each moment, in place.

```js
import { Scene } from 'three';
import { createSurgeFront } from 'roamwright/rendering/water/surge-front.js';

const scene = new Scene(), front = createSurgeFront({ from: -120, to: 120, back: -200, ground: (x, z) => 0.02 * z });
scene.add(front.mesh);
front.at(-40, { clock: 1.5, high: 9 }); // its lip has come to z = -40
```

**Gives back:** `at` lays it with its lip at that z, `high` metres over the land, wavering with `clock`, seconds; the water behind the lip lies no higher than `top`, level, as it fills a basin. `fade` is how much of it one sees.

## A flood that comes up over ramps and banks, a causeway a tide covers

`createPosedEarth` of `rendering/land/posed-earth.js`. Forms of heaped earth that a rising water takes: ramps, a road's bank, ridges, each laid once from its rows and set for any level of the water, with the decks filed from them. A form is settled into the land as the water nears and dives into it at the water's edge (geometry/land/earth-drowning.js).

```js
import { MeshBasicMaterial, Group } from 'three';
import { rampRows } from 'roamwright/geometry/land/earth-rows.js';
import { createPosedEarth } from 'roamwright/rendering/land/posed-earth.js';

const ground = x => Math.max(0, 8 - x * 0.2), group = new Group(), earth = createPosedEarth(ground);
earth.take('ramp', [rampRows({ from: [0, 0], to: [40, 0], wide: [8, 14], level: [8.2, 0], ground })], () => [0.5, 0.4, 0.3]);
earth.mesh({ ramp: new MeshBasicMaterial({ vertexColors: true }) }, group);
earth.at(3); // the water stands three metres high
```

**Gives back:** `take`, `mesh`, `ridges`, `at`.

## A floor a few steps up within a room, with a low wall along its edge

`readRaised` of `geometry/premises/raised-floor.js`. A part of a room that lies a few steps higher than the rest: a café behind a low wall, a dais, the front of a shop. Its top is of boards, its steps go up before its edge, and where the edge stands free a low wall or none runs along it, open at the steps. Worker-safe.

```js
import { raisedFloor, readRaised } from 'roamwright/geometry/premises/raised-floor.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('cafe', { x: 0, z: 0 }, { surfaces: ['wood', 'polished'] }),
  told = readRaised({ area: [1.2, 0, 8, 6], steps: [{ at: [1.2, 3], wide: 1.8 }] }),
  { floors, walls } = raisedFloor(room, told, [[[0, 0], [0, 6], [8, 6], [8, 0]]]);
```

**Gives back:** The same with each step's `from`, `out` and `many` worked out.

## A floor in stripes of two colours, a band of black stone or pebbles let into a floor

`stripedFloor` of `geometry/premises/floor-stripes.js`. A floor laid in more stuffs than one: in bands of two by turns, stone or boards, counted from the plan's own middle, so that they run on from room to room; and with strips and shapes of others let into it at any slant: black granite across a court, pebbles along a wall, brass in a hall. Worker-safe.

```js
import { laidFloor, stripedFloor } from 'roamwright/geometry/premises/floor-stripes.js';

const { own, other } = stripedFloor([[[0, 0], [0, 3], [4, 3], [4, 0]]], { wide: [0.9, 0.3], along: 'x' });
other.length; // 2: bands 0.3 m broad that run along x, each after 0.9 m of the floor's own
const court = laidFloor([[[0, 0], [0, 9], [9, 9], [9, 0]]], { surface: 'flags', inlays: [{ line: [[0, 0], [9, 9]], wide: 0.5, surface: 'granite', colour: 0x2b2d2f }] });
court.map(({ stuff }) => stuff.surface); // ['flags', 'granite']
```

**Gives back:** Convex parts again.

## A floor of mosaic in panels, each with its own picture, without end or for a hall; a picture of my own laid in small stones; a hole broken in a floor

`createMosaicFloor` of `rendering/land/mosaic-floor.js`. A floor of mosaic that runs to the horizon: square panels of small coloured stones, each with a picture of its own inside a border, set in dark grout. The panels are drawn once on a sheet, and the card picks one of them for each place of the floor, so none repeats beside itself. One panel can be a picture of your own, laid in the same stones; and holes can open in the floor, which is an inch thick over nothing.

```js
import { Scene } from 'three';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createFloorHole, createMosaicFloor } from 'roamwright/rendering/land/mosaic-floor.js';

const random = mulberry32(7),
  { fbm } = createNoise(createHash(7)),
  sheet = { random, noise: fbm, palettes: [['#8a3a2a', '#c8a060', '#2a3a5a', '#d8d0b8']], panels: 2 };
new Scene().add(createMosaicFloor({ ...sheet, panel: 8, reach: 400 }), createFloorHole(random));
```

## A floor of patterned stone in a temple, a hall or a tomb, whole or damaged

`figuredFloor` of `geometry/towns/floor-parts.js`. Floors with a pattern: eight-sided flags with small squares between them, plain or each cut with a figure, scored and torn up where something has been across them; and square flags in bands of two stones about the middle, with what was dug through them left open. A floor of plain square flags is `flagFloor` (masonry-parts.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { bandedFloor, figuredFloor } from 'roamwright/geometry/towns/floor-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
figuredFloor(into, { wide: 10.4, eight: true, rise: 0.45, size: 1.3, stone: 0x9a8a74, between: 0x4a3e38, figured: 1, scored: 0.5 });
bandedFloor(into, { ahead: 14, wide: 9, eight: true, bed: 1.2, open: [[2, 1, 0.95, 2.1, 0.4]] }); // and one with a grave dug through it
```

## A floor or a deck of planks that follows the ground under it

`buildPlankedFloor` of `geometry/towns/planked-floor.js`. Build continuous planked wooden floors and decks that conform to sagged, cambered, or uneven height functions without radial gaps.

```js
import { GeometryBuilder } from 'roamwright';
import { buildPlankedFloor } from 'roamwright/geometry/towns/planked-floor.js';

const wood = new GeometryBuilder();
buildPlankedFloor(wood, { xMin: -4, xMax: 4, zMin: -4, zMax: 4 }, (x, z) => -0.2 * Math.exp(-(x * x + z * z) * 0.1), {
  color: [0.35, 0.26, 0.18],
});
```

## A floor that rises in rows, for a lecture hall, a cinema or a stand, with steps up its aisles

`rowsPlan` of `geometry/props/raised-rows.js`. A floor that rises in rows, straight or bent round its front, with ways up through it: under the seats of a lecture hall, a cinema, a chapel or a stand by a playing field. The first row lies at the joint, its front edge to +z; each further one lies behind it and higher.

```js
import { raisedRows, rowsPlan } from 'roamwright/geometry/props/raised-rows.js';

const told = { wide: 12, rows: 11, rise: 0.3, aisles: [[-0.96, 1.1], [0.96, 1.1]] };
const { rows } = raisedRows(into, told); // a joint for each stretch of seats
const { heightAt } = rowsPlan(told); // how high the floor is, for whoever walks there
raisedRows(into, { wide: 14, rows: 9, rise: 0.25, radius: 11, aisles: [[0, 1.2]] }); // a theatre's, bent round its stage
raisedRows(into, { wide: 24, rows: 5, deep: 0.7, rise: 0.42, base: 0.42, open: true, thick: 0.05, floor: 0x7a6248 }); // boards by a tilting yard
```

**Gives back:** The stretches between the aisles and the ways themselves, `from` and `to` as shares of half the breadth; `place` the point at a depth and a share.

## A floor with walls that carries whoever stands on it up and down

`liftedField` of `motion/solids/lifted-field.js`. A field of solids that goes up and down as one: the cabin of a lift, the platform of a stage. What stands on it is borne at its height now.

```js
import { liftedField } from 'roamwright/motion/solids/lifted-field.js';
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';

const floor = createPrismField([{ points: [[0, 0], [0, 2], [2, 2], [2, 0]], y0: -0.1, y1: 0, floor: true }]),
  cabin = liftedField(floor, { up: () => 3.2, low: 0, high: 7.2 });
console.log(cabin.ground(1, 1, 5)); // 3.2
```

**Gives back:** For `spaces.addOverhead` and `spaces.solids.add`.

## A folding rest for a book, or strings of beads on pegs

`bookRest` of `geometry/props/reading-rest.js`. Two small things by a place where people sit down and read or are quiet: a low rest of two crossed boards that holds an open book, and a row of pegs with strings of beads.

```js
import { GeometryBuilder } from 'roamwright';
import { beadRow, bookRest } from 'roamwright/geometry/props/reading-rest.js';

const into = new GeometryBuilder();
const { book } = bookRest(into, { high: 0.3 }); // an open book lies at `book`
bookRest(into, { wide: 0.6, deep: 0.4, high: 1.05 }); // for one who stands and sings
beadRow(into, { strings: 9 }); // its back at the wall
```

## A folding stool or chair, or cloth slung between two rails

`crossedLegs` of `geometry/props/folding-parts.js`. What folding seats are joined from: two pairs of legs that cross on a pin, and the cloth slung between their rails. A stool takes the legs and a seat, a chair has them run on into a back.

```js
import { GeometryBuilder } from 'roamwright';
import { crossedLegs, slungCloth } from 'roamwright/geometry/props/folding-parts.js';

const into = new GeometryBuilder();
const { seat, rest } = crossedLegs(into, { wide: 0.55, back: 0.5 });
slungCloth(into, { at: seat.at, fits: seat, cloth: 0x8b2f3a });
slungCloth(into, { at: rest.at, fits: rest, cloth: 0x8b2f3a, sag: 0.02 });
```

## A footpath that fades on rock, in a bog and at the water

`createTrailWear` of `geometry/land/trail-wear.js`. How far the ground holds a foot trail's tread: it shows on earth and fades out on bare rock, in a bog's peat and at the water's edge.

```js
import { createTrailWear } from 'roamwright/geometry/land/trail-wear.js';

const wear = createTrailWear({ groundAt: (x, z) => x * 0.1, depthAt: () => -20 });
wear(4, 9); // 1: a gentle dry slope holds it
```

**Gives back:** 0 to 1, as a road's ribbon takes it (`wear`).

## A frame of posts and braces, boards for a wall, a floor or a lean-to, a ladder, a wreck's splinters

`timberFrame` of `geometry/towns/woodwork-parts.js`. The carpentry of a building and its yard: a frame of posts, rails and braces on a wall, single posts and beams, boards laid side by side as a floor, a wall or a roof, struts and ladders, whole or with boards gone, and broken wood in a heap. Each stands on its joint, its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { boarding, timberFrame } from 'roamwright/geometry/towns/woodwork-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
boarding(into, { stands: true, wide: 4, long: 2.4, count: 12, missing: 0.1, wood: 0x6b5236 }); // a wall of planks, some gone
timberFrame(into, { ahead: 0.15, posts: [-2, 2], high: 2.6, rails: [0.3, 2.3], braces: [[-2, 0.3, 2, 2.3]] });
boarding(into, { up: 2.6, wide: 4.2, long: 3, count: 9 }); // and its roof
```

## A fruit, an onion, an egg or a roll of my own, or a ball of clay

`roundFood` of `geometry/props/round-food.js`. What is round and eaten: a fruit, an onion, an egg, a roll of bread. A market's stalls are heaped with it.

```js
import { GeometryBuilder } from 'roamwright';
import { roundFood } from 'roamwright/geometry/props/round-food.js';

roundFood(new GeometryBuilder(), { wide: 0.09, high: 0.08, color: 0xc77f2a });
```

## A fume cupboard, a reagent shelf, gas taps, a rack of test tubes, an emergency shower

`serviceShelf` of `geometry/props/lab-parts.js`. What a laboratory has beside its benches and cases: the shelf for reagents that stands along a bench, its taps for gas and water, the cabinet whose air is drawn off behind a sliding pane, a rack of glass tubes, and the shower one steps under when something was spilt. All but the shower and the cabinet stand on a top.

```js
import { GeometryBuilder } from 'roamwright';
import { drawnCabinet, serviceShelf } from 'roamwright/geometry/props/lab-parts.js';

serviceShelf(new GeometryBuilder(), { wide: 3, tiers: 2 }); // over the middle of a bench 3 m long
drawnCabinet(new GeometryBuilder(), { wide: 1.2, open: 0.6, duct: 0 }); // its pane pushed up more than half way
```

## A further arm that goes as the first two do

`FollowingBone` of `motion/bodies/arm-follow.js`. How the further arms of somebody with more than two go (geometry/people/more-arms.js): each does what the first arm of the other side does, less far and further out from the body. In a stride it then swings against the arm above it, and in a gesture the lower pair answers the upper one. Who poses a figure turns its first two arms alone.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { FollowingBone, armOut } from 'roamwright/motion/bodies/arm-follow.js';

const { figure } = createPerson({ garb: 'tunic' }, { detail: 1 }),
  shoulder = figure.armL.parent;
const further = shoulder.add(new FollowingBone(figure.armL)); // what hangs from it goes as the left arm does, on the other side
const lean = armOut(0); // radians out from the body, where its shoulder is a further arm's
```

## A gallery with battlements or a railing round the head of a tower

`galleryRing` of `geometry/towns/tower-head-parts.js`. What stands on a great round tower: a gallery thrust out on corbels, behind merlons, a plain parapet or an iron rail; a tall cone of lead or copper sheets with standing seams, dormers and a finial; and a stair that climbs round the tower's foot to a door above the ground. Each takes its breadth from what it stands on, or is told it. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { piercedDrum } from 'roamwright/geometry/towns/pierced-drum.js';
import { galleryRing, seamedCone, stairAround } from 'roamwright/geometry/towns/tower-head-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { top } = piercedDrum(into, { wide: 9, high: 14 });
const { floor } = galleryRing(into, { at: top.at, fits: top, out: 0.8 });
seamedCone(into, { at: floor.at, wide: 8, rise: 7, dormers: [{ up: 1.2, count: 4 }] });
stairAround(into, { round: 9, high: 3, from: 1.2, to: 0 }); // up to a door in its front
```

## A garden wall, a screen wall before a front or a gate in a wall beside a house of today

`layFreeWall` of `geometry/premises/free-wall.js`. A wall of today that stands free beside a house: the screen before a front, the wall round a garden, a yard or a school, with its openings, a deep frame round a gate and a coping. Told in `around` as `walls`. The old lime-rendered one is `gardenBoundary`, a city's is `geometry/towns/town-wall.js`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layFreeWall } from 'roamwright/geometry/premises/free-wall.js';

const faces = new CityFaces(),
  gate = { at: [0, 0], wide: 4, to: 3.6, frame: { broad: 0.6, deep: 2 } };
layFreeWall({ line: [[-12, 0], [12, 0]], high: 4.6, surface: 'travertine', openings: [gate, { every: 2.6, wide: 0.5, from: 1, to: 3.4 }] }).build(faces); // a screen
layFreeWall({ line: [[0, 6], [0, 18], [16, 18], [16, 6]], high: 1.9, surface: 'brick', colour: 0x9a5a40 }).build(faces); // round a garden
layFreeWall({ line: [[20, 0], [28, 0], [28, 8], [20, 8]], closed: true, high: 0.5, thick: 0.45, cap: { high: 0.06, colour: 0x8a5f3a, surface: 'wood' } }).build(faces); // to sit on
```

**Gives back:** `solids`, `build`.

## A gargoyle or a stone beast on a pillar; a statue of a robed figure; what is left of a fallen colossus; masks carved up a doorway; a coiled serpent carved on a wall; the arms and horns of a great idol; beasts carved round a door

`grotesque` of `geometry/towns/carved-parts.js`. Carved stone on a front or in a square: a grotesque crouching on a capital or a gatepost, masks between curled leaves in a column of blocks, a worm or a serpent coiled in relief, a standing figure in a long robe, the feet of a colossus that is gone, a limb or a horn along a line of its own, and any shape a world has, a beast or a flower, as a border round a door. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { carvedMasks, grotesque, robedFigure } from 'roamwright/geometry/towns/carved-parts.js';
import { pillar } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
for (const { top } of pillar(into, { aside: 2.2, pair: true, square: true, high: 7 })) grotesque(into, { at: top.at, stone: 0x585453 });
carvedMasks(into, { aside: 3.3, pair: true, count: 6 });
robedFigure(into, { ahead: 4, high: 2.1 }); // a statue before it
```

## A garment of my own, told once and worn by anybody

`garmentOf` of `geometry/people/garment-kinds.js`. The garments there are, by the name a look's `wears` or a part's `cut` calls them: the engine's own, and those a world told of (`defineKind('garment', name, row)`). A garment is most often one of the engine's with other numbers.

```js
import { GARMENTS, garmentOf } from 'roamwright/geometry/people/garment-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('garment', 'surcoat', { ...GARMENTS.tunic, title: 'Surcoat', usual: { hem: 0.36, sleeve: 0, cuffs: false } });
defineKind('garb', 'squire', look => [{ cut: 'hose', colour: 0x2a2622 }, { cut: 'surcoat', colour: look.c1 }]); // and who wears it
const { usual } = garmentOf('surcoat'); // what it is like, by its name
```

**Gives back:** Its row.

## A gate, a portcullis, a drawbridge or a barrier of my own

`gateway` of `geometry/machines/gate-parts.js`. What shuts a way and opens it: the posts of a gateway, a leaf of planks or of bars, a portcullis, the deck of a bridge that is drawn up or turned aside, a barrier's boom. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { gateway, leaf } from 'roamwright/geometry/machines/gate-parts.js';

const wall = new GeometryBuilder();
const { hinges } = gateway(wall, { wide: 3.4, high: 3 });
for (const fits of hinges) leaf(wall, { at: fits.at, fits, iron: 0x2f3033 }); // both, shut
```

## A gesture of my own that a person does once

`defineAct` of `motion/people/define-act.js`. A one-off gesture or blow passes through moments with anticipation, follow-through, and shoulder-to-elbow-to-wrist lag while keeping exact cue, sheath, and grasp timing. Its moments name the parts of a gesture (figure-gestures.js): angles in radians, the hips' sink and shift in figure units.

```js
import { defineAct } from 'roamwright/motion/people/define-act.js';

const nod = defineAct(1.2, 'right', [[0.4, { nod: 0.3 }]]);
// a person does it by its name, in a film and alone: defineKind('movement', 'nod', { title: 'Nod', act: nod })
```

**Gives back:** The act.

## A giant, or a people heavier than others, who is not just a large man

`giantBuild` of `geometry/people/giant-build.js`. How somebody larger or heavier than a common person is built. A giant told by height and breadth alone is a stout man made larger, with a waist as broad as his chest and a head too small for him; a few measures here give the rest that goes with them.

```js
import { giantBuild } from 'roamwright/geometry/people/giant-build.js';

const troll = { person: {}, h: 1.5, w: 1.1, garb: 'fur', proportions: giantBuild({ heads: 6.4, shoulders: 1.25, chest: 1.2, waist: 1.05, limbs: 1.3, neck: 1.1 }) };
```

## A giant's or a buried statue's finger rising out of sand, snow or water

`colossusFinger` of `geometry/towns/colossus-finger.js`. A finger of a colossus standing out of the ground, all that is seen of a hand that is buried: its joints with their knuckles and the folds of skin over them, its nail, and the stone's veins. Its feet are `colossusFeet` in `geometry/towns/carved-parts.js`. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { colossusFinger } from 'roamwright/geometry/towns/colossus-finger.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { tip } = colossusFinger(into, { long: 12, thick: 2.6, leans: 0.3, stone: 0x6f7a72 });
```

## A glass front with doors in it, straight or curved, for a hall, a shop or a station

`glazedFront` of `geometry/props/glazed-front.js`. A wall of framed panes with doors in it: the front of a school's hall, a shop, a station or a winter garden, or a glass wall between two rooms. Its columns and rows are told as data, it stands straight or bent to a round, and it is planned by itself (`planGlazedFront`) for whoever draws its panes in another way, cuts its hole or needs to know where nobody walks through.

```js
import { GeometryBuilder } from 'roamwright';
import { glazedFront } from 'roamwright/geometry/props/glazed-front.js';
import { hungLeaf } from 'roamwright/geometry/props/hung-doors.js';

const into = new GeometryBuilder(),
  { leaves } = glazedFront(into, { wide: 5, high: 3.4, across: 5, up: [2.3, 1.1], doors: [{ column: 2, leaves: 2, columns: 2 }] });
for (const fits of leaves) hungLeaf(into, { at: fits.at, fits, panes: [1, 1], handle: 'pull', color: 0x232528 });
```

## A glow in the air, holy or uncanny, that gathers and lights what is round it

`createGlowCloud` of `rendering/light/glow-cloud.js`. A light that hangs in the air with no lamp in it and no edge to it: what rises out of a dying saint, a spirit before it takes a shape, the warmth over a holy spring. It gathers over some seconds, drifts within itself, and lights what is round it.

```js
import { createGlowCloud } from 'roamwright/rendering/light/glow-cloud.js';

const { group, light, update } = createGlowCloud({ color: [1, 0.68, 0.24], gathers: 9 });
scene.add(group);
update(4); // seconds from its beginning; `light.power` is what a lamp there would give now
```

**Gives back:** The glow, the light it sheds, for a lamp of the world's own to follow, and what sets both as they are so long after its beginning.

## A grave or a barrow of my own shape

`graveMound` of `geometry/props/grave-parts.js`. The mound over a grave: earth thrown up long and low along x, the head to +x, with joints for what is set up at the head and the foot.

```js
import { graveMound } from 'roamwright/geometry/props/grave-parts.js';

const { head } = graveMound(into, { long: 2, wide: 0.9, earth: 0x5d4a35 });
```

## A great flat head that is all mouth, for a monster of my own

`shieldHead` of `geometry/animals/shield-head.js`. The head of a great beast of the sea or the mud: a flat blunt shield of shell whose whole front edge is a mouth, with rows of thin saw-edged plates for teeth, eyes in clusters on two knobs, feelers from its corners, short arms that push the prey in, and barnacles. The jaw is a skin of its own on a bone of its own.

```js
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { shieldHead } from 'roamwright/geometry/animals/shield-head.js';

const builder = new HideBuilder();
shieldHead(builder, { half: 1.5, long: 2, tall: 0.6, hinge: 0.35, scale: 0.2, barnacles: 20 });
const arrays = builder.parts();
```

## A great insect, or a part of one for a creature of my own

`ringedTail` of `geometry/animals/insect-parts.js`. What an insect is put together from when it is large or seen from close by: a chest of plates, a head with its eyes, feelers, jaws and palps, a jointed limb with spines, a tail of rings with claspers at its tip, and a clear wing with its root. Each is drawn into one skin (`HideBuilder`) in the place its numbers say, so the parts of two animals can be mixed.

```js
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { insectLimb, ringedTail } from 'roamwright/geometry/animals/insect-parts.js';

const builder = new HideBuilder();
ringedTail(builder, { from: [0, 0.3, 0], to: [0, 0.5, -2], thick: [0.2, 0.05], rings: 9, hues: [0x2a524c, 0x5e5030], rim: 0x10161a });
for (const side of [-1, 1])
  insectLimb(builder, { joints: [[side * 0.2, 0.3, 0], [side * 0.5, 0.7, 0.2], [side * 0.6, 0, 0.3]], thick: [0.05, 0.03, 0.01], colour: 0x22342c });
const geometry = geometryOf(builder.parts({ skinned: false }));
```

## A great old furrowed trunk, of wood or of stone; a face carved in a tree or in a standing stone

`furrowedTrunk` of `geometry/props/old-trunk-parts.js`. Trunks as old as a wood: thick, furrowed from foot to crown and turned on themselves, living or long since stone; and a face cut into one, or into a standing stone, brows and eyes, a nose and the folds of its cheeks. Each is as round as what it is cut into.

```js
import { GeometryBuilder } from 'roamwright';
import { cutFace, furrowedTrunk } from 'roamwright/geometry/props/old-trunk-parts.js';

const into = new GeometryBuilder();
const { face } = furrowedTrunk(into, { high: 7, thick: 2.6, furrows: 9, looks: 2.6 });
cutFace(into, { at: face.at, fits: face, wide: 1.6, high: 2.2 });
```

## A great reptile that fights, carries and flies in a film

`createSaurianActing` of `motion/acting/saurian-acting.js`. A great reptile on two legs (rendering/animals/saurian-figure.js), with arms or with wings, as one of a film's cast. What a scene asks by a person's pose: `guard` and `strike` (after `carry` it hurls what it held); `reach`, a hand goes out and closes; `carry`, it holds up what it has seized; `restrain`, something has hold of it and it staggers and claws; `prone`, thrown down and fighting to rise; `point`, it roars; `dead`. In the mood `pain` one arm hangs broken.

```js
import { createSaurianActing } from 'roamwright/motion/acting/saurian-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { raptor: createSaurianActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** One with wings needs `flier: true` beside them.

## A great round tower with windows let deep into its wall, bands of brick and an uneven face

`piercedDrum` of `geometry/towns/pierced-drum.js`. The shaft of a great round tower, or any stretch of a round wall: smooth and a little uneven, drawing in as it rises, of several stones one over another, ringed by bands, and pierced by windows, slits and doors that are truly let into it, with jambs as deep as you say and a ring of stones about their heads. Several of it stand on one another: a shaft, a drum over its gallery, an attic. (`drumWall` of house-parts.js is a windmill's walls with a house's windows on them; `coursedTower` is laid block by block and far heavier.) Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { piercedDrum } from 'roamwright/geometry/towns/pierced-drum.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const shaft = piercedDrum(into, {
  wide: 12,
  high: 24,
  narrows: 0.94,
  bands: [{ up: 9, high: 0.6, stone: 0x9a5b42 }], // of brick
  openings: [
    { up: 5, count: 5, wide: 0.3, high: 1.5 }, // slits
    { up: 17, count: 8, wide: 1.1, high: 2.6, head: 'pointed', trim: 0xa8674c },
  ],
});
piercedDrum(into, { at: shaft.top.at, wide: 8, high: 4, openings: [{ up: 1, count: 12, wide: 1, high: 2.2, head: 'round' }] }); // a lantern on it
```

## A great wave that rises out of a sea or a lake: a flood, a tidal bore, a spirit of the water

`comber` of `geometry/land/comber.js`. A comber: one great wave that stands up over its trough, the lip curled over and broken into veins of foam. Its height, its place and its lean are the mesh's own, so that it runs in, rises and falls as one draw: a sea's wall before a coast, a lake lifted out of its bed. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { comber, COMBER_RIBS } from 'roamwright/geometry/land/comber.js';

const water = new GeometryBuilder();
comber(water, { ribs: COMBER_RIBS, long: 224, taper: 43, seed: 6 }); // one metre high: the mesh's scale says how high it stands
console.log(water.count / 3); // corners
```

## A green wall of living plants, in a hall or on a house

`plantWall` of `geometry/props/plant-wall.js`. A wall grown over with plants in pockets: broad leaves, ferns, grasses and what trails down, each kind in drifts that run into the next, dark in its depth and light at its tips. It stands with its back at the joint, its front to +z, and goes up from there.

```js
import { GeometryBuilder } from 'roamwright';
import { plantWall } from 'roamwright/geometry/props/plant-wall.js';

plantWall(new GeometryBuilder(), { wide: 6, high: 3, kinds: ['fern', 'broad'], full: 0.8 });
```

## A grenade of clay, a bone whistle, an eel or a small child in somebody's arms

`clayBomb` of `geometry/props/carried-parts.js`. Small things that change hands in a film: a clay bomb with its wax plug, two of them lashed over their spikes, a whistle cut from a bone, an eel that hangs from a fist, a child in the crook of an arm and one in its wrappings. Each has its middle or the place it is held by at its joint.

```js
import { GeometryBuilder } from 'roamwright';
import { boneWhistle, clayBomb } from 'roamwright/geometry/props/carried-parts.js';

const held = new GeometryBuilder();
clayBomb(held, { wide: 0.11, clay: 0x4d3a30 });
boneWhistle(held, { long: 0.14, holes: 3 });
```

## A grove of old trees by a town, or a nursery of young ones in rows; palms leaning over a beach

`growTownGroves` of `geometry/towns/town-groves.js`. The trees a town grows outside its walls: groves of old ones standing about a middle, and nursery rows of young ones set out in lines to be lifted and sold; and the palms that lean out over a beach either side of its walls. It says where each stands, on dry ground only; which tree it is, is whoever draws them's.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { growBeachPalms, growTownGroves } from 'roamwright/geometry/towns/town-groves.js';

const kit = { f: { water: 0, world: (u, v) => [u, -v] }, Y: () => 4, solid: () => {} },
  trees = growTownGroves(kit, { groves: [{ u: 0, v: 40, r: 30, n: 9 }], nursery: [{ u: 60, v: 0, rows: 4, per: 12, gap: 1.4, row: 2 }] }, mulberry32(3)),
  palms = growBeachPalms({ ...kit, Y: (u, v) => v * 0.1 }, { from: 60, reach: 90 }, mulberry32(3));
```

**Gives back:** Sixteen numbers a tree, its place in the land; a tree of scale 1 is an old one of full height.

## A haircut with clipped sides, a parting and a front line of one's own

`cutOf` of `geometry/people/hair-choice.js`. Which hair somebody has: the cut and the beard their look asks for, a parting of their own, how long it is, how a barber clipped its sides and which side it is combed over to.

```js
import { cutOf } from 'roamwright/geometry/people/hair-choice.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const wearing = hair => scene.add(createPerson({ person: { hair } }).group);
wearing({ cut: 'combed', combed: 'left', fade: { from: 98, to: -6, sides: 9 }, quiff: 7 }); // brushed up and over, the sides clipped
wearing({ cut: 'combed', combed: 'right', hairline: { temples: 6 } }); // flat to the other side, all of one length
wearing({ cut: 'curly', fade: { from: 60, to: 5, least: 0.5 }, hairline: { square: 1, edge: 4 } }); // curls over a high fade, lined with a blade
cutOf({ cut: 'short', fade: { from: 60, to: 5 } }).long(76, 10, -20); // how long it is over the ear, millimetres, for a cap to sit on
```

**Gives back:** The cut; null for a bald head.

## A hall or a cave hewn out of columns of rock

`hewnHall` of `geometry/rooms/hewn-hall.js`. A hall hewn out of rock that stands in columns: wherever `openAt` says there is room over the floor the columns are cut away, their ends broken overhead and worn level underfoot. `createRoomHewn` cuts a passage out of plain rock instead.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { hewnHall } from 'roamwright/geometry/rooms/hewn-hall.js';

const room = startRoom('vault', { x: 0, z: 0 });
// a vault 12 m across and 8 m high, 30 m long
const openAt = (x, z) => (Math.abs(x) < 6 && Math.abs(z) < 15 ? 8 * (1 - 0.5 * (x / 6) ** 2) : 0);
hewnHall(room, { openAt, area: { x0: -9, x1: 9, z0: -18, z1: 18 }, roof: 11, rock: 0x4a4c52 });
```

**Gives back:** How many triangles of it are seen, and so kept.

## A hand cut off, lying about or thrown

`severedHand` of `geometry/people/severed-hand.js`. A hand cut off, for a scene that shows one lying about or thrown: a part, its grip at the origin.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { severedHand } from 'roamwright/geometry/people/severed-hand.js';

const into = new GeometryBuilder();
severedHand(into, { skin: 0x8a5a3c });
```

## A hand drawn out of blood, mud, paint or dough

`coverHand` of `rendering/people/covered-hand.js`. What covers somebody's hand to the wrist, blood, mud, flour, gilt, cut to the hand as its fingers lie at that moment and hung on it, a little larger than the skin under it. Its fingertips are told, for what drips from them (`createFallingDrops`, effects/falling-drops.js).

```js
import { Object3D, Scene } from 'three';
import { coverHand } from 'roamwright/rendering/people/covered-hand.js';

const scene = new Scene(), wrist = new Object3D(); // a figure's own: `figure.handR`, with the grip of its fingers, `figure.gripR`
scene.add(wrist);
const { group, tips } = coverHand({ wrist, color: 0x6e1210 });
console.log(tips.length); // 5
group.removeFromParent(); // washed off
```

**Gives back:** What hangs on the wrist, and in its frame where each fingertip is, the thumb's last.

## A hand, empty or round what it holds

`hand` of `geometry/people/hand-part.js`. A hand by itself: the one sculpted hand everybody in the engine has, of any skin, size, age and build, with two to six fingers, at rest or closed on what it holds. A statue, a puppet, a glove on a shelf or a people of one's own takes it as it is; the bodies of the engine's own people end in it too (figure-hands.js).

```js
import { GeometryBuilder } from 'roamwright';
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { haft } from 'roamwright/geometry/props/tool-parts.js';

const into = new GeometryBuilder();
hand(into, { skin: 0x3f6fae }); // a blue hand
const { held } = hand(into, { skin: 0x3f6fae, grip: 0.0145, side: 'left' }); // closed on a stick 29 mm thick, whose middle is at held.at
haft(into, { at: held.at });
```

**Shown by:** [scenes-bench.js](../../examples/scenes-bench.js), [scenes-tailor.js](../../examples/scenes-tailor.js).

## A handle, a blade, or a tool's head

`haft` of `geometry/props/tool-parts.js`. What tools and weapons are put together from: a haft or a hilt for the hand, and what stands on its end. The middle of the grip is the origin and +z the way to the working end, as in a hand; x is the way a blade's flats face, and y runs across the knuckles, edge to edge.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { haft } from 'roamwright/geometry/props/tool-parts.js';

const into = new GeometryBuilder();
const { top } = haft(into, { ahead: 0.6, wood: 0x8a6a44 }); // where a head stands: top.at
```

**Shown by:** [scenes.js](../../examples/scenes.js).

## A harbour's horns, a tram's bell, a lute, and singing from far off

`noteOver` of `runtime/sound/sound-town.js`. The sounds of a town and its harbour: a ship's horn, a tram's or a church's bell, a car's horn and a siren, a glass set down, a plucked string with whole phrases for it, and a voice that sings without words, heard from far. Each is made of oscillators and noise as it is asked for; no recording is played.

```js
import { noteOver } from 'roamwright/runtime/sound/sound-town.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: {}, listenerAt: () => camera.position });
sound.placed(120, 9, 400, () => sound.shipHorn(1, { pitch: 118, blasts: [1.6, 0.5] }), 900);
sound.bell(1, { pitch: 1050, strokes: 2, every: 0.16 }); // a tram that asks for the way
sound.bell(1, { pitch: 262, strokes: 6, every: 1.9, rings: 5 }); // a church's
sound.bell(0.7, { pitch: noteOver(262, 7), strokes: 5, every: 2.3, rings: 5 }); // and one a fifth higher
sound.lute(1, { root: 147, notes: [0, 1.5, 3, 5, 3, 1.5, 0], pace: 0.21 });
sound.farSong(1, { root: 196, line: [[0, 1.2], [5, 2.4], [7, 3], [5, 1]] });
```

**Gives back:** Hertz.

## A harness, a sling, reins or a belt laid where I say; an iron crook, a hook, a stay or a rail

`strapThrough` of `geometry/props/strap-part.js`. What is laid through places: a strap, as of a harness over a chest, a sling, reins, a belt that lies where it was dropped, flat on what it goes round, broad side outwards, worn paler at its edges, sound or torn at its ends; and a rod, as of a crook, a hook, a rail or a stay.

```js
import { GeometryBuilder } from 'roamwright';
import { rodThrough, strapThrough } from 'roamwright/geometry/props/strap-part.js';

// over a shoulder and down to the hip, its broad side away from the middle of the chest
const through = [[-0.1, 0, 0.09], [0.05, 0.26, 0.11], [0.1, 0.4, 0], [0.05, 0.24, -0.1]];
strapThrough(new GeometryBuilder(), { through, about: [[-0.09, 0.2, 0], [0.09, 0.2, 0]], broad: 0.034 });
rodThrough(new GeometryBuilder(), { through: [[0, 0, 0], [0, 1.8, 0], [0.05, 1.94, 0], [0.22, 1.9, 0]], thick: 0.016 }); // a crook
```

## A hat, a cap or a helmet of my own over a head

`onCrown` of `geometry/people/headwear-crown.js`. The crown of what is worn on a head, as numbers and as a sheet of cloth laid on it: what caps of today (headwear-today.js) and what was worn before them (headwear-of-old.js) are both made with.

```js
import { onCrown } from 'roamwright/geometry/people/headwear-crown.js';

const shape = { half: [0.09, 0.106], middle: 0, top: 1.82, rim: () => 1.7, round: [0.6, 1] };
const brow = onCrown(shape, 0, 0); // the middle of its rim before the forehead: [x, y, z], metres on somebody 1.8 m high
```

**Gives back:** [x, y, z], metres on somebody 1.8 m high.

## A head with its face, eyes, hair and beard, in any skin

`head` of `geometry/people/head-part.js`. A head of one's own: a face, its eyes, its hair and its beard put together, each of which may be told something of its own, or have another in its place. It stands on the foot of its neck, for a statue, a doll, a puppet, or a people whose bodies are your own.

```js
import { GeometryBuilder } from 'roamwright';
import { head } from 'roamwright/geometry/people/head-part.js';

const into = new GeometryBuilder();
head(into, { skin: 0x3f6fae, hairColour: 0xe8e4da, cut: 'long', earPoint: 1, eyes: { iris: 0xc9a13b } });
head(into, { age: 65, beardCut: 'full', grey: 0.6, hair: null, seed: 7 }); // an old man, bald
```

**Gives back:** The joints of each part by its name: a hat stands on `face.crown`, a horn on `face.brow`. **Shown by:** [scenes-bench.js](../../examples/scenes-bench.js), [scenes-tailor.js](../../examples/scenes-tailor.js).

## A head-frame, a bucket or an ore tub for a mine of my own

`tub` of `geometry/machines/mine-parts.js`. What a mine lifts and rolls its ore with: the raking legs over its shaft, the bucket that goes down it, a tub on four wheels. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { tub } from 'roamwright/geometry/machines/mine-parts.js';
import { wheel } from 'roamwright/geometry/vehicles/cart-wheel.js';

const yard = new GeometryBuilder();
const { ends } = tub(yard, { long: 1.9, wide: 1.2 });
for (const fits of ends) wheel(yard, { at: fits.at, fits, spokes: 0 });
```

## A headstone, a tablet or the back of a stone throne with a round, pointed or shouldered head

`standingSlab` of `geometry/towns/slab-parts.js`. One slab of stone that stands on edge, its head cut to a shape and its rim bevelled: a headstone, a boundary stone, the high back of a stone throne, a tablet on a wall. A slab with a square head and no more is a `wallMass` (stonework-parts.js).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standingSlab } from 'roamwright/geometry/towns/slab-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
standingSlab(into, { wide: 0.7, high: 1.1, thick: 0.14, lean: 0.06 }); // an old headstone, leaning back
standingSlab(into, { aside: 4, wide: 1.2, high: 1.7, head: 'shouldered', thick: 0.16 }); // the back of a throne
```

## A heap of bones and ash

`ashBoneMound` of `geometry/props/bone-heaps.js`. Bones by the heap: a mound of ash and bone, one that still glows, and charred bones strewn over the ground.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { ashBoneMound } from 'roamwright/geometry/props/bone-heaps.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const builder = new GeometryBuilder();
ashBoneMound(builder, createUnitShapes(), mulberry32(4), { x: 0, z: 0, radius: 2, heightAt: () => 0 }); // metres
```

## A heap of fallen rock, a wrecked tower's stones, a wall of crags round a hollow, the stone lip of a trench

`heapRocks` of `geometry/land/rock-heaps.js`. Rocks by the dozen where they stand together: tumbled about a middle and highest there, as a fallen tower, a wreck or a crag's foot leaves them; or shoulder to shoulder along a line, as the wall of a canyon, the seam of a cliff or the lip of a trench. Each is given to a sink with `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`). What lies singly over open ground is `strewGrit` of `geometry/land/ground-litter.js`.

```js
import { createUnitShapes, GeometryBuilder } from 'roamwright';
import { heapRocks, lineRocks } from 'roamwright/geometry/land/rock-heaps.js';

const { rock } = createUnitShapes(),
  ground = () => 0,
  stones = new GeometryBuilder();
heapRocks(stones, { shape: rock, ground, count: 26, reach: 12, wide: [2, 5], high: 9 });
lineRocks(stones, { shape: rock, ground, line: [[-30, -20], [0, -24], [30, -20]], every: 3, wide: [3, 5], deep: 4, high: [6, 10] });
```

**Gives back:** Those that were laid, for what must not go through them.

## A heap of rubbish in an alley, behind a kitchen or under a window

`refuseHeap` of `geometry/towns/refuse-parts.js`. What a street throws out: a heap of household rubbish under a wall, with what is still to be known in it. Boards off broken crates, rags, pots in pieces and the peelings of a kitchen lie over one another on a bed of trodden muck. A part of a recipe, as those of rough-parts.js, where `spoil` is earth and stones dug out of the ground. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { refuseHeap } from 'roamwright/geometry/towns/refuse-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
refuseHeap(into, { ahead: 2, wide: 3.4, deep: 2, high: 0.6, rags: 9, cloths: [0x6b5a48, 0x7d4a38] });
```

## A heap of severed heads, on a deck, before a gate or at a gallows' foot

`headHeap` of `geometry/props/head-heap.js`. A low heap of heads struck from their bodies, as a conqueror or an executioner leaves one: most lie face up or on a cheek, their faces turned out of the heap. Their eyes are told, for irises that follow whoever goes by (`createWatchingEyes`, rendering/people/watching-eyes.js).

```js
import { GeometryBuilder, createUnitShapes } from 'roamwright';
import { headHeap } from 'roamwright/geometry/props/head-heap.js';

const builder = new GeometryBuilder();
const eyes = headHeap(builder, createUnitShapes(), { count: 64, wide: 1.3, looks: [{ skin: 0x1f1c1c, braids: 6 }, { skin: 0x9a7a62 }] });
console.log(eyes.length); // 128
```

**Gives back:** Their eyes, in the sink's frame.

## A hearth for the middle of a hall

`buildLonghouseHearth` of `geometry/towns/longhouse-hearth.js`. A long hearth of kerbed stone, for the middle of a hall or a longhouse: ash, embers, logs, and firedogs with their spit. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { buildLonghouseHearth } from 'roamwright/geometry/towns/longhouse-hearth.js';

const stone = new GeometryBuilder(),
  wood = new GeometryBuilder();
const { fireSite } = buildLonghouseHearth({ stone, wood }, { x: 2, z: -1 }); // where its fire and its smoke are
```

**Gives back:** `bounds`, `fireSite`. **Shown by:** [camps-longhouse.js](../../examples/camps-longhouse.js).

## A hedge, a green wall or a heap of leaves that costs less from afar

`thinWithDistance` of `rendering/premises/thin-with-distance.js`. Draws less of a thing made of many alike pieces the farther one stands from it: a wall of plants with half its leaves from across a hall. Its pieces must lie in the geometry so that every first part of them is spread over the whole, as `plantWall` lays its leaves.

```js
import { BoxGeometry, Mesh } from 'three';
import { shareAt, thinWithDistance } from 'roamwright/rendering/premises/thin-with-distance.js';

const leaves = new BoxGeometry(4, 3, 0.2, 40, 30); // in its place what `plantWall` lays
thinWithDistance(new Mesh(leaves)); // all of it up to 6 m, a third of it from 30 m
```

**Gives back:** The same. A mirror or a second eye draws it by its own distance; its shadow is that of the least share.

## A helm with a mail visor, greaves, vambraces, gauntlets, a quilted gambeson folded on a stool

`visoredHelm` of `geometry/props/harness-parts.js`. The pieces of a plate harness as they lie on a table or hang on a stand once they are taken off: a helm with a skirt of plates over the nape, mail before the eyes and hinged cheeks; a guard for a shin or a forearm; a gauntlet; and the quilted cloth worn under it all, folded. A breastplate is `cuirass` (arms-parts.js).

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { gauntlet, limbGuard, quiltedCloth, visoredHelm } from 'roamwright/geometry/props/harness-parts.js';

const into = new GeometryBuilder();
visoredHelm(into, { color: 0xe1a151, edge: 0xffda87 });
limbGuard(into, { at: standing(0.4, 0, 0), long: 0.435, wide: 0.17, knee: 0.045 });
gauntlet(into, { at: standing(0.7, 0, 0) });
quiltedCloth(into, { at: standing(1.2, 0, 0), layers: 3 });
```

## A hill, a keep or a great block of obsidian, jet or ice, broken in curving planes

`glassMount` of `geometry/land/glass-mount.js`. A mass of black glass as large as a hall or a hill: obsidian as it breaks, in curving planes that meet in sharp edges, rippled where they were struck, some corners crushed white, and one broad face left dull by the weather. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { glassMount } from 'roamwright/geometry/land/glass-mount.js';

const glass = new GeometryBuilder();
glassMount(glass, { wide: 40, high: 18, deep: 42, seed: 3 }); // its weathered face to +z
```

**Gives back:** The middle of the face's foot, or of its front where it has none.

## A hole broken through a wall, with its bricks lying before it

`holeThrough` of `geometry/props/wall-hole.js`. Where something has gone through a wall: a hole with the broken ends of its courses, the dark behind it, and its bricks on the ground before it.

```js
import { GeometryBuilder } from 'roamwright';
import { holeThrough } from 'roamwright/geometry/props/wall-hole.js';

holeThrough(new GeometryBuilder(), { wide: 2.4, high: 2, brick: [0.5, 0.25, 0.3], stone: 0xb9ad98, fallen: 30 }); // a wall of blocks
```

## A hole burnt through a floor, its edge still alight

`createBurntHole` of `rendering/effects/burnt-hole.js`. A hole burnt through a floor, a deck or a sail: black where it is gone, a rim that glows and cools, and char about it.

```js
import { createBurntHole } from 'roamwright/rendering/effects/burnt-hole.js';

const hole = createBurntHole({ gone: 0.16, seed: 3, parent: scene });
hole.cool(2.5); // in every frame, the seconds since it was burnt
```

**Gives back:** The hole, and what sets it for the seconds since it was burnt.

## A hole stove in a ship's or a boat's side, by a ram, a rock or a shot

`stoveHole` of `geometry/ships/stove-hull.js`. The hole in a ship's side where she was rammed or struck a rock: the dark of her hold in it, and round it the broken ends of her strakes, each snapped off where it gave way and sprung out of the line of the hull. It lies on her side, which looks to +z: turned to it, on a whole hull.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { shipLines } from 'roamwright/geometry/ships/ship-lines.js';
import { onHullSide, stoveHole } from 'roamwright/geometry/ships/stove-hull.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
stoveHole(into, { up: 0.8, wide: 4.8, high: 3.6, wood: 0x221e1c }); // what a ram has done
stoveHole(into, { aside: 8, wide: 1.2, high: 0.5, strake: 0.12, wood: 0x5a4a3a }); // a boat's side on a rock
const lines = shipLines({ L: 9, beam: 2, draught: 0.9, waist: 0.7, stern: 'pointed' });
stoveHole(into, { at: onHullSide(lines, { along: 3, up: 0.6, side: -1 }), wide: 1, high: 0.4 }); // where her planks run there
```

## A hole torn in the air that someone comes or goes through

`createAirRent` of `rendering/effects/air-rent.js`. A tear in the air as high as a person, dark inside with a ragged, shining edge: a way out of the world that opens, waits and shuts.

```js
import { createAirRent } from 'roamwright/rendering/effects/air-rent.js';

const { group, update } = createAirRent({ rim: 0x6b33d9 });
scene.add(group);
update(seconds, 1); // wholly open
```

**Gives back:** The tear, and what is called each frame with the time and how far it is open, 0 to 1; at 0 it is not drawn.

## A hollow with a ridge at its back, to camp or to build in

`createRidgedHollow` of `geometry/land/ridged-hollow.js`. A sheltered hollow in open country with a broken ridge along one side: ground for a ruin, a camp or a shrine that the wind passes over. It eases the land's own height into a rough floor, and lets the ridge rise and its crags break out on the way to the rim.

```js
import { createRidgedHollow } from 'roamwright/geometry/land/ridged-hollow.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const groundAt = createRidgedHollow({ noise: createNoise(7) });
groundAt({ x: 100, z: 40 }, 130, 60, 34); // the ground at (130, 60) in the hollow about (100, 40), 34 m without it
```

**Gives back:** The ground at (x, z) eased into the hollow about `middle`, `height` its own without it, in metres.

## A hoop, a net, wall bars, a table for table tennis, weights or a treadmill

`ballHoop` of `geometry/props/sport-parts.js`. What stands in a sports hall or a yard to play and train at: a hoop on its arm, a net between posts, bars up a wall, a table to play over, benches and racks of weights, a moving belt to run on.

```js
import { ballHoop, courtNet, wallBars } from 'roamwright/geometry/props/sport-parts.js';

ballHoop(into, { held: 'wall', reach: 1.6 }); // its joint is the foot of the wall; the ring hangs before it
ballHoop(into, { held: 'post', high: 2.6, board: 1.1 }); // in a schoolyard
courtNet(into, { wide: 9.5, high: 2.43, deep: 1 }); // volleyball's
courtNet(into, { wide: 10, high: 1.1, deep: 1.05, broad: 0.2 }); // stretched across a stream to catch what comes down it
wallBars(into, { bays: 6 });
```

## A horn heard from the landing, a bell from the tram, music from who plays it

`createSoundPlaces` of `runtime/sound/sound-places.js`. What sounds where in a place, how often and at which hours: a ship's horn at its landing, a bell at its stop, a player on his stool, glasses at the café tables. Each is a row of data; one that moves gives its place anew each time.

```js
import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: {}, listenerAt: () => camera.position }),
  tram = { position: [4, 2, 9], speed: 3 };
const places = createSoundPlaces([
  { voice: 'shipHorn', with: { pitch: 120 }, at: [104, 8, 452], every: [70, 140], heard: 900 }, // one place
  { voice: 'gull', at: [[-40, 6, 420], [60, 8, 440]], every: [3, 9], hours: [6, 20] }, // any one of several, by day
  { voice: 'bell', at: () => tram.position, every: [20, 40], when: () => tram.speed > 0 }, // where it is just now
]);
places.play(sound, sky.getHour()); // each frame, or as `also` of `createWorldSound`
```

**Gives back:** `play`, a few times a second while the soundscape sounds. **Shown by:** [istanbul-today/sounds.js](../../examples/istanbul-today/sounds.js).

## A horse's tail, a tassel or a plume of hair that hangs from something

`tassel` of `geometry/props/tassel-parts.js`. Hair and yarn that hang in a bunch: a horse's tail on a standard, a tassel on a curtain or a harness, a plume, a fly whisk.

```js
import { GeometryBuilder } from 'roamwright';
import { tassel } from 'roamwright/geometry/props/tassel-parts.js';

tassel(new GeometryBuilder(), { long: 0.7, thick: 0.07, hair: 0x2b211b }); // a horse's tail, tied at its root
```

## A house among others of which only the entrance hall is worth walking into

`hallOnlyPlan` of `geometry/premises/hall-only-plan.js`. The plan of a house whose entrance hall is all one may walk into: its other rooms are there behind their windows, and the doors to them are shut. Worker-safe.

```js
import { hallOnlyPlan } from 'roamwright/geometry/premises/hall-only-plan.js';

const plan = hallOnlyPlan({
  name: 'laboratory',
  at: [30, -12],
  outline: [[0, 0], [0, 12], [18, 12], [18, 0]],
  storeys: [4.2, 3.6, 3.6],
  hall: [6, null, 12, 5],
  door: { at: [9, 0], wide: 1.8, leaves: 2 },
}); // as `readBuilding` takes it
```

**Gives back:** A plan, as `readBuilding` takes it. **Shown by:** [bilkent/buildings/ab.js](../../examples/bilkent/buildings/ab.js), [bilkent/buildings/nanotam.js](../../examples/bilkent/buildings/nanotam.js).

## A house raised while somebody walks by, with no frame lost to it

`createPreShow` of `rendering/loading/pre-show.js`. Paced GPU pre-upload and shadow-reveal helpers for hidden or newly arriving subtrees.

```js
import { createPreShow } from 'roamwright/rendering/loading/pre-show.js';

const preShow = createPreShow({ renderer, scene, camera });
```

**Gives back:** `prepare` (its promise is kept when all is on the card), `reveal`, `warm`, `markUploaded`, `isUploaded` and `dispose`. **Ends:** `dispose()`.

## A house struck by a siege engine, a mine or a spell

`breachedWall` of `geometry/towns/breached-wall.js`. A hole blown in the front of a house, to stand against the wall it broke: the dark of the rooms behind, torn courses of stone round its edge, and a floor cut off half way up with its joists sticking out.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { breachedWall } from 'roamwright/geometry/towns/breached-wall.js';

breachedWall(into, { random: mulberry32(67) });
```

## A huge moon low over the land, or one that comes up out of the dark

`createHungMoon` of `rendering/sky/hung-moon.js`. A moon hung in a scene, far too near: a pale disc with its darker seas, and rings of light about it. It is no body of the sky, as `createSkyBodies`' are, but a thing with a place, a size and a height, for the night a spell pulls it down over the hills, or for a painted heaven.

```js
import { createHungMoon } from 'roamwright/rendering/sky/hung-moon.js';

const { group, show } = createHungMoon({ radius: 34 });
group.position.set(-34, 58, -330);
scene.add(group);
show(0.5); // half come up out of the dark
```

**Gives back:** The moon, and what makes it come up out of the dark: 0 not there, 1 as it is.

## A hull of planks, large or small, that decks, masts and oars can stand on

`hull` of `geometry/ships/ship-hull.js`. A vessel's hull and her rudder. The hull is her planking (ship-planking.js), her transom (ship-stern.js), keel, stem and sternpost, the posts she carries over her rail (ship-head.js), her wales and skids. Her joints carry her lines (ship-lines.js) to all that stands on her: deck, castles, masts, oars and gear ask her how high and how broad she is where they stand.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';

const yard = new GeometryBuilder();
hull(yard, { long: 9, wide: 2.8, planks: 'clinker', prow: { rise: 1 } }); // floats round the origin, her bow to +z
```

**Shown by:** [small-world-kinds.js](../../examples/small-world-kinds.js).

## A hunt's meat, hides and bones being worked in the open

`dryingRack` of `geometry/props/hunters-camp.js`. The work of a people after a great hunt, out on the open ground: meat cut thin and hung on racks over a slow fire, hides pegged out to scrape, bones boiled for their fat in a skin slung in a ring of stones. Each stands on the ground of its place, on a slope too.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { boilingPit, dryingRack, peggedHide } from 'roamwright/geometry/props/hunters-camp.js';

const place = { shapes: createUnitShapes(), groundAt, random: mulberry32(5) };
dryingRack(into, { x: 4, z: -9, turn: 0.2, ...place });
peggedHide(into, { x: 0, z: -5, turn: 0.4, ...place });
boilingPit(into, { x: 2, z: 1, ...place });
```

## A kind of bird of my own

`birdKind` of `geometry/animals/bird-breeds.js`. Birds as breeds: a kind of bird is told by how it differs from one that is there, in a few words, and whoever takes a bird's name takes it: a figure, a flock, a herd, a single wing.

```js
import { birdKind } from 'roamwright/geometry/animals/bird-breeds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'ledge crow', {
  title: 'Ledge crow',
  breed: { like: 'crow', size: 1.1, tail: 0.24, bill: { length: 0.07 } }, // metres; of a bill or a plumage only what differs
  coat: { color: 0x20242c, belly: 0x8d8a84, leg: 0xa8423c },
});
const wingspan = birdKind('ledge crow').span; // metres
```

**Gives back:** The row; the same one for the same name. It is shared: do not change it.

## A ladder to lean, a globe, a lectern, a wooden panel for a wall, a slate of debts, a keg's tap, a poker and tongs, or a plate on its edge

`lectern` of `geometry/props/chamber-parts.js`. What stands about a study, a council's chamber and a tavern besides the furniture: a ladder leant on the shelves, a globe of the heavens in its ring, a speaker's lectern, a wall's panel of carved wood, the slate where debts are kept, a keg's tap, a fire's poker and tongs, and a plate stood on its edge.

```js
import { GeometryBuilder } from 'roamwright';
import { lectern, tallySlate } from 'roamwright/geometry/props/chamber-parts.js';

const { top } = lectern(new GeometryBuilder(), { high: 1.1 }); // a book lies on it at `top`
tallySlate(new GeometryBuilder(), { wide: 0.7, high: 0.5, seed: 3 }); // on the wall behind it
```

## A lake or a pool in a cavern with a light under it

`createLitLake` of `rendering/water/lit-lake.js`. A lake lit from below: still as glass, in a cavern or under a keep, a light welling up through it unevenly and as slowly as breath. Seen aslant it is dark, from above one looks into it.

```js
import { Scene } from 'three';
import { createLitLake } from 'roamwright/rendering/water/lit-lake.js';

const scene = new Scene();
const lake = createLitLake({ wide: 40, long: 26, deep: [0.01, 0.11, 0.11], bright: [0.05, 0.5, 0.42], parent: scene });
lake.mesh.position.set(0, -12, 0);
lake.update(3); // each frame, the seconds
```

**Gives back:** `mesh`, `update`.

## A lake, a sea or a stream to be drawn where it stands

`waterMesh` of `rendering/water/water-meshes.js`. Sheets and ribbons of water as meshes: on the layer of the waters, which mirrors leave out, drawn after the land and never moving.

```js
import { waterMesh } from 'roamwright/rendering/water/water-meshes.js';
import { waterPlane } from 'roamwright/rendering/water/water-material.js';

const lake = waterMesh(waterPlane(200, 120), material, { y: 4.5 });
```

**Gives back:** The mesh.

## A lake's sheet, and a river that runs into it without a seam

`lakeSheet` of `rendering/water/still-water.js`. A land's still water where it meets its shore and the rivers that run into it: a lake's sheet of water for the open-water material (`water-material.js`), fading under its shore; and a river's ribbon where it runs into a lake, or into the sea, carried on past the river's end over the still water until it has faded out, or let go where its river comes to nothing on dry land. The ribbon's line and levels are made here; its geometry by `streamGeometry` (`geometry/land/stream.js`), which takes them.

```js
import { lakeSheet } from 'roamwright/rendering/water/still-water.js';

const lake = { x: 0, z: 0, rx: 120, rz: 80, level: 4 },
  { position } = lakeSheet(lake).attributes;
```

## A lake's shore that changes from shingle to mud to bare bank along its length

`createShoreSediment` of `geometry/land/shore-sediment.js`. What the shore of a lake or a quiet sea is made of, place by place: shingle where the waves have a long way to come, mud in the sheltered bays, bare bank where the ground is steep.

```js
import { createShoreSediment } from 'roamwright/geometry/land/shore-sediment.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const sedimentAt = createShoreSediment({ noise: createNoise(7) }),
  [shingle, mud, bank] = sedimentAt(120, 40, 0.1, [0, 0, 0]);
```

**Gives back:** Writes [shingle, mud, bare bank], 0 to 1 each, into `out` for a place where the ground rises `slope` metres in a metre, and returns it.

## A lamp beside somebody lights their face by night from its own side, and costs the rest of the scene nothing

`lampsBeside` of `rendering/light/lamps-beside.js`. The light of the one or two lamps somebody stands beside, on them alone: it comes from where the lamp is, so that a face has a bright and a dark side by night. What else a town's lamps throw is read from their map (`putUnderLamps`, lamp-light.js), which knows no direction. No real light is made, which every surface of the scene would pay for: only what is told stands in it.

```js
import * as THREE from 'three';

const keeper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.4), new THREE.MeshStandardMaterial()),
  beside = lampsBeside([{ x: 2, y: 3.5, z: 1 }], { uNight: { value: 1 } }); // the uniforms of a town (`cityUniforms`), or a night of your own
beside.shineOn(keeper); // once, before they are first drawn
```

**Gives back:** `under` lets a material that is lit take it, over whatever it does to its shader itself, and `shineOn` all that are drawn below an object, each before it is first drawn.

## A lamp's shadow drawn again only when something near it has moved

`createCasterMotion` of `rendering/shadows/caster-motion.js`. Tells whether anything that throws a shadow near a lamp has moved, so that the lamp's shadow is drawn again only when it has.

```js
import { createCasterMotion } from 'roamwright/rendering/shadows/caster-motion.js';

const motionNear = createCasterMotion({ scene, elapsed: () => performance.now() / 1000 });
```

**Gives back:** `stirsOf`, `forget`.

## A lamp's shadow of walls and furniture for the price of what moves

`createStaticPointShadow` of `rendering/shadows/static-point-shadow.js`. Draws a lamp's shadow of the walls and furniture once, and only what moves each time after.

```js
import * as THREE from 'three';
import { createStaticPointShadow } from 'roamwright/rendering/shadows/static-point-shadow.js';

const lamps = createStaticPointShadow(renderer);
lamps.keep(new THREE.PointLight(0xffc890, 40)); // the walls about it are marked still (`markStill`)
```

**Gives back:** `keep` marks what stands still; `stale` tells whether the kept shadow must be drawn again. **Ends:** `dispose()`.

## A land or a place raised in a fixed order, part of it by workers

`inTurn` of `runtime/loading/in-turn.js`. A long arrival told as a list: what is raised one after another, each waited for before the next begins, while what was put to the workers goes on beside it.

```js
import { inTurn } from 'roamwright/runtime/loading/in-turn.js';

const coming = {},
  raise = inTurn([
    () => 'the ground',
    () => void (coming.woods = Promise.resolve('the woods')), // begun, and not waited for
    () => 'the town',
    () => coming.woods, // now it is
  ]);
await raise();
```

**Gives back:** Runs them in their order, each after the last has settled; it fails with the first that does.

## A land's ground baked on every core

`createLandBake` of `runtime/workers/land-bake.js`. Baking a land's ground on every core. A bake is rows of arithmetic over noise, each row worked out from the land's layout alone: the rows are handed to a pool's workers a band at a time, whichever worker is free taking the next, and each band is put in its place as it comes back (`grid-rows.js`). The numbers are the same to the last bit whoever works them out, so where there are no workers, or one fails, the page bakes the rows itself, a few between two frames. Whole-grid stages that follow the rows (rain's wear, horizon angles) go to one worker the same way, and the finished grids are kept between visits (`grid-cache.js`).

```js
import { createLandBake } from 'roamwright/runtime/workers/land-bake.js';

const bake = createLandBake({ pool, yieldFrame: () => new Promise(requestAnimationFrame) });
```

## A land's ground read from its sheet: desert or green country with towns, tels, fields, rock, a shore and what lies past its edge

`createSheetGround` of `rendering/land/sheet-ground.js`. The ground of a land read from its sheet's maps, in one material: sand, scrub, cracked hardpan, salt crust, irrigated fields, towns laid out street by street, tels in their layers, bare rock and scree, the sea's shore and bed, dust and the wet after rain, and past the sheet's edge the look of its border, a belt of dunes, or a wild country running on to the haze.

```js
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createGroundLight } from 'roamwright/rendering/land/ground-light.js';
import { createSheetGround } from 'roamwright/rendering/land/sheet-ground.js';

const { uniforms, shadowGLSL } = createCloudField(),
  ground = createSheetGround({
    slots: 1,
    shared: { uTime: { value: 0 }, uNight: { value: 0 }, uDamp: { value: 0 }, uDust: { value: 0 }, uHorizonLight: { value: [0, 1, 0, 0] } },
    light: createGroundLight({ uniforms: { uGroundLift: { value: 0.2 } } }),
    clouds: { uniforms, shadeGLSL: shadowGLSL },
    seaBed: { tone: [0.18, 0.27, 0.22], beach: [0.73, 0.62, 0.41], weed: [0.12, 0.16, 0.1] },
  }),
  own = ground.uniformsOf({ x0: 0, z0: 0, spacing: 4, stride: 257, rows: 257 }, { waterLevel: 0, wind: [1, 0] }),
  desert = ground.material(own, { key: 'desert' });
// ground.fill(own, sheet), once the sheet is baked
```

**Gives back:** - `streets`, the atlas of its towns (`createStreetAtlas`); - `uniformsOf(sheet, { waterLevel, wind, dunes, isInner, fields })`, a sheet's own uniforms: the sea's level, the wind's direction `[x, z]`, a belt of `dunes` past its western edge (`{ z, within: [inner, outer], tone }`, `tone` in sRGB bytes), whether it lies past another sheet's edge and takes the outer land's look along its rims, and the fields' uniforms; - `material(uniforms, look)`, the material of a sheet or of a mesh laid on it: `key` (a different one for every look), `grain` (the soil's texture), `laid` (a name of ``tones` (`SHEET_TONES`), `flags` (`FLAGSTONES`), `wet`, how much darker the sea leaves its strand (0.5), `beddedStone`, `snowy`, `openPlain`, `beach` and `country` (`{ glsl, step, uniforms, drawWith ``); - `fill(uniforms, sheet)`, which packs a baked sheet into its maps once, and returns whether it did; - `readBorder(sheet, options)`, which gives the country past the edge the look of the land's border (`borderLook`).

## A large chandelier: rings of globes or candles, or hoops of light, under a high ceiling

`ringChandelier` of `geometry/props/ring-lights.js`. A chandelier of rings, one over another, hung on rods that gather under the ceiling: with small globes, with candles, or with one line of light round each ring.

```js
import { GeometryBuilder } from 'roamwright';
import { ringChandelier } from 'roamwright/geometry/props/ring-lights.js';

const into = new GeometryBuilder(); // its joint is where it hangs
ringChandelier(into, { wide: 9, rings: 3, apart: 0.7, drop: 8 }); // under the dome of a great hall
ringChandelier(into, { wide: 1.4, rings: 2, apart: 0.35, drop: 2.2, of: 'candles' }); // in a manor
ringChandelier(into, { wide: 1.8, rings: 1, drop: 1.6, of: 'strip', color: 0x2b2d2f }); // over a table of today
```

## A large mesh sent to the graphics card over several frames

`createHandOver` of `runtime/workers/hand-over.js`. Hands buffers to the graphics card a part at a time, so that a large mesh that has just been built does not hold the frame that first draws it.

```js
import { createHandOver } from 'roamwright/runtime/workers/hand-over.js';

const handOver = createHandOver({ painted: () => new Promise(requestAnimationFrame), frameShare: () => 2e6 });
```

**Gives back:** The share, in bytes: `frameShare()` is all of it, `shareLeft()` what is left, `frameFull()` whether none is; `countHanded(bytes)` takes from it, `nextShare(paint)` promises the next frame's, and `frameDrawn()`, after each frame, gives it. The work: `handToCard(roots, signal)` promises when all of `roots` is on the card; `paced(steps, signal)` runs a generator that yields the bytes it wrote at each step, a share a frame, and `drain(steps, signal)` runs one to its end at once. `heldBytes(geometry)` is what a geometry has still to hand over, `hasPending()` whether any work waits, `anyFrameDrawn()` whether a frame has been drawn yet, and `framesDrawn()` how many, for work worth doing once a drawn frame and not at every step of the world. **Shown by:** [from-map.js](../../examples/from-map.js).

## A lathe, a milling machine or a grinder for a machine shop

`turningLathe` of `geometry/props/machine-tool-parts.js`. What metal is cut on: a lathe that turns it, a mill that cuts it flat, a grinder on its post. For a machine shop of a school, a garage, a ship's own workshop, a works of a hundred years ago. Each stands on its joint, whoever works at it before it at +z.

```js
import { GeometryBuilder } from 'roamwright';
import { postGrinder, turningLathe, uprightMill } from 'roamwright/geometry/props/machine-tool-parts.js';

const into = new GeometryBuilder();
turningLathe(into, { wide: 2.4, metal: 0x4f6b5a }); // a long one, green
uprightMill(into, { high: 1.9, table: 1.1 });
postGrinder(into);
```

## A lattice or fretted screen, a folding screen, a grille of stars, or a round of stars on a wall

`frettedScreen` of `geometry/props/star-work.js`. Work of straight bars and lines that cross into figures: a lattice screen of one leaf or of many that fold, and a round of stars for a wall.

```js
import { GeometryBuilder } from 'roamwright';
import { frettedScreen, starRoundel } from 'roamwright/geometry/props/star-work.js';

const into = new GeometryBuilder();
frettedScreen(into, { wide: 4, high: 1.6, leaves: 4, fold: 0.3 }); // stands folded, and by itself
frettedScreen(into, { wide: 0.6, high: 0.9, pattern: 'diamond', each: 0.12 }); // the grille of a confessional
frettedScreen(into, { wide: 2, high: 2, pattern: 'square', each: 0.25, foot: 0 }); // what a rose climbs up
starRoundel(into, { wide: 1.2, points: 16, skip: 6 }); // its back at the wall, its middle at the joint
```

## A lean-to or a porch roofed with thatch, reeds or palm leaves

`thatchSlope` of `geometry/towns/thatch-slope.js`. One slope of thatch over a porch, a lean-to or a market's shade, laid as it is by hand: in courses from the eave up, each lapping the one under it, bundle beside bundle and no two of a length, so that its eave hangs ragged. It is seen from below too.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { thatchSlope } from 'roamwright/geometry/towns/thatch-slope.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
thatchSlope(into, { up: 2.6, wide: 12, deep: 4.5, rise: 0.8 }); // its low side to the front
```

## A ledge, an eave or a base that goes round a corner

`neighbourOf` of `geometry/premises/front-corners.js`. What runs along the walls of a house and stands out of them (a base, a band, an eave, a parapet's cap) goes round its corners in one: each wall's piece is cut off on the line where the two meet. Else their ends lie over each other in one plane at every corner, and flicker. Worker-safe.

```js
import { CityFaces, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { layMitred, neighbourOf } from 'roamwright/geometry/premises/front-corners.js';

const faces = new CityFaces(),
  outline = [[0, 0], [0, 8], [12, 8], [12, 0]],
  { fronts } = readBuilding({ name: 'House', outline, storeys: [{ height: 3, rooms: { name: 'hall', doors: [{ at: [4, 0] }] } }] }),
  [front] = fronts,
  { at } = neighbourOf(front, fronts, 0, false);
faces.place(wallFrame(front.from, front.to, 0).frame);
layMitred(faces, { across: [0, front.length], up: [3, 3.2], deep: [0, 0.3], ends: [{ at, deep: [0, 0.3] }, null] });
```

**Gives back:** `at` as `cornerOf` gives it, null where it goes on in one line. Null: none meets it there.

## A leg or an arm that ends where I say, with its knee or elbow pointing where I say

`limbTo` of `motion/bodies/limb-to-place.js`. A limb of two bones brought to a place in space, its knee or elbow to a side one chooses: the turns of its first bone and the bend of its joint. For poses that lie in no one plane, as a leg folded under one who sits on the ground. Worked out once for a body, and then kept.

```js
import { limbTo } from 'roamwright/motion/bodies/limb-to-place.js';

// a left leg of a person's size, the ankle before the other knee and its own knee out to the side
const { turns, bend } = limbTo({ long: [0.46, 0.39], from: [-0.1, 0.13, 0], to: [0.1, 0.07, 0.3], joint: [-1, 0.3, 0.5] });
```

**Gives back:** The first bone's turns about x, y and z (in the order XYZ, from hanging straight down), and the second's about x.

## A leg, with a foot on it

`leg` of `geometry/people/leg-part.js`. A leg by itself, bare, from the hip to the ankle: the leg of the sculpted body everybody in the engine has, of any skin, size, build and length, straight or bent at the knee. A foot stands under its ankle and takes on its form there, so that the two are one skin.

```js
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { foot } from 'roamwright/geometry/people/foot-part.js';
import { leg } from 'roamwright/geometry/people/leg-part.js';

const into = new GeometryBuilder(),
  { ankle } = leg(into, { skin: 0x3f6fae, bend: 0.4 }); // a blue leg, bent
foot(into, { skin: 0x3f6fae, at: ankle.at, fits: ankle }); // and its foot
// the same as a recipe, told once
assemble(into, { leg: { part: leg, bend: 0.4 }, foot: { part: foot, on: 'leg.ankle' } }, { skin: 0x3f6fae });
```

**Shown by:** [scenes-bench.js](../../examples/scenes-bench.js).

## A lens that is sharp on one face and soft behind it

`createDepthOfField` of `rendering/picture/dof.js`. Depth of field, as a long lens has it in a scene's closer shot: the subject sharp, what stands behind softening the further it lies, and what passes close before the lens soft too. A scene's shot names its focus each frame (focusOn); with none named this frame the pass is skipped and costs nothing. The picture is gathered at half size, each pixel from a disk of samples as wide as its circle of confusion, each sample counting only as far as its own circle reaches this pixel (so a sharp subject does not smear over the blurred ground behind it); the final pass mixes that in by the circle.

```js
import { createDepthOfField } from 'roamwright/rendering/picture/dof.js';

const lens = createDepthOfField();
lens.focusOn(4.5); // metres, each frame the shot asks for it
```

**Gives back:** `dof` holds the pass's target and material; `focusOn(metres, frame, options)` names the distance that is sharp this frame. Where nobody names one, the pass costs nothing.

## A lid, a shelf, a board or a table's top of planks

`plankTop` of `geometry/props/plank-top.js`. Boards laid side by side: a table's top, a seat, a counter, a shelf, and the words every wooden part takes. A street's stalls are made with it, and a page's first load has it; legs, backs and arms are in `furniture-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { plankTop } from 'roamwright/geometry/props/plank-top.js';

plankTop(new GeometryBuilder(), { wide: 1.2, deep: 0.8, thick: 0.03, planks: 5, ends: true }); // the lid of a crate
```

## A lift called by whoever comes to it, on a phone as with keys, and told its storey by a look at the button

`createLiftCallers` of `motion/rooms/lift-callers.js`. Who calls a lift, and where to, with no key to press: whoever comes to its doors or waits before them calls it, and one within chooses a storey by looking at its button. Pure: no meshes, no world.

```js
import { createLiftCallers } from 'roamwright/motion/rooms/lift-callers.js';
import { createLiftRun } from 'roamwright/motion/rooms/lift-run.js';

const stops = [0, 3.6],
  run = createLiftRun({ stops }),
  callers = createLiftCallers({ run, stops, wide: 1.4, deep: 1.4, front: 0.95, door: 0.9 });
callers.step(1 / 60, [{ off: 0, out: 2, up: 3.6, comes: 1.2 }]); // somebody walks towards its door on the upper floor
console.log(run.calls.has(1)); // true
```

**Gives back:** `step` takes each of the people about as `off` and `out`, metres across from the cabin's middle and out from it through its door, `up`, the height of their feet, and `comes`, metres a second towards it; and the `gaze` of one within as a ray in the same frame, from the cabin's floor. `gazed` is the button looked at now, `share` how much of the time it takes has gone.

## A lift door, an elevator, its call button, the number of the floor over it

`liftFront` of `geometry/props/lift-parts.js`. What of a lift is seen from the floor: its opening with the leaves that slide, the plate with its buttons, the lamp that tells where it is. All have the wall behind them at z = 0 and the floor at y = 0. The leaves stand as far open as they are told; behind them is the car.

```js
import { GeometryBuilder } from 'roamwright';
import { liftButtons, liftFront } from 'roamwright/geometry/props/lift-parts.js';

const into = new GeometryBuilder(),
  { plate, head } = liftFront(into, { wide: 1.1, open: 0.4 });
liftButtons(into, { at: plate.at, ways: 2, lit: [0] });
```

## A lift that comes when it is called and carries whoever stands in it

`createLiftRun` of `motion/rooms/lift-run.js`. How a lift runs: it comes where it is called, draws its doors apart, waits, shuts them behind whoever went in and carries them on, to the storey they choose, or from one to the next if they choose none. Pure: no meshes, no world.

```js
import { createLiftRun } from 'roamwright/motion/rooms/lift-run.js';

const lift = createLiftRun({ stops: [0, 3.6, 7.2] }); // metres
lift.call(2);
for (let i = 0; i < 1200; i++) lift.step(1 / 60);
console.log(lift.y); // 7.2
```

**Gives back:** `y` is the height of its floor now, `open` the share its doors stand apart, 0 to 1, and `at` the stop it stands at or left last; `goal` is the one it goes to. `call` has it come to a stop, or go to it for one who `isAboard`. `step` is told whether somebody is `aboard` and whether somebody stands in the doors, and says whether anything moved.

## A light in the sky over the horizon, to one side of the world

`createLightCurtain` of `rendering/sky/light-curtain.js`. A light that stands over the horizon and flickers in curtains, brightest at its foot, with a bolt in it now and then: a storm that is not of this world, or the lights of the far north.

```js
import { createLightCurtain } from 'roamwright/rendering/sky/light-curtain.js';

const { group, update } = createLightCurtain({ far: 900, high: 430, bolts: 0 });
scene.add(group);
update(seconds);
```

**Gives back:** The light, and what moves it, to be called each frame.

## A lighthouse, a round tower that swells and narrows, or splintered rock about its foot

`turnedMass` of `geometry/towns/turned-parts.js`. What is round and of no one breadth, and rock that stands up in splinters: the shaft of a lighthouse with its foot, waist and gallery, a well head, a chimney, a stack of basalt, the jagged ribs of a tower that was never dressed. Built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { shards, turnedMass } from 'roamwright/geometry/towns/turned-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const site = houses.site(houses.kitNew(), { seed: 5 });
const { top } = turnedMass(site, { shape: [[9, 0], [8, 1], [5.4, 18], [7.4, 19], [7.4, 19.6]], sides: 20 });
shards(site, { count: 40, wide: 26, inner: 9, high: 6, falls: 0.7 });
```

## A loading bar that moves with the time a world really takes

`createWorldProgress` of `rendering/world/world-progress.js`. How far a world is while it is made: its steps in their words on the loading bar, the bar as full as the time they really take and never at a stand while one of them runs, and how long each took. A device that is slower than thought is seen to be so by its first steps. The times are kept in the browser, so that the next visit's bar goes by those of this device.

```js
import { createWorldProgress } from 'roamwright/rendering/world/world-progress.js';

const progress = createWorldProgress({ steps: ['land', 'build', 'settling'], words: { land: 'Laying the land', build: 'Building the place' } });
progress.show({ show: (step, steps, text, { full, until }) => console.log(`${step} of ${steps}, ${text}: ${full} to ${until}`) });
progress.tell();
```

**Gives back:** `show(bar)`: where it is told, as `createLoadingBar` makes one; `begin(step)`, a promise; `tell(text)`: other words for the step it is at; `clock(step)`: the time goes to that one from here; `everyOne(parts)`: waits for them all, by name; `raised(parts)`: how much stands of what the world goes on raising, by the words for each, 0 to 1 or `{ all, inSight }`, true once all does; `isRaising()`: whether what is in sight is still waited for, as it is while more of it comes; `end()`: all stands, and the bar is full; `took`: the times.

## A long beard with an outline of my own, or a moustache over it

`beardOutline` of `geometry/people/beard-outline.js`. The outline of a long beard: where a lock ends that springs from a place of the jaw, by a few numbers. The hairs of one that is seen near by are laid to it (facial-hair.js), the closed body it is from afar is hung in it (far-beard.js), and a moustache lies on its face (moustache.js).

```js
import { beardOutline } from 'roamwright/geometry/people/beard-outline.js';
import { createHair } from 'roamwright/rendering/people/hair.js';

// a spade: short at the cheeks, long on the chin, cut nearly straight below
const shape = { cheek: 6, jaw: 40, narrow: 0.8, round: 4 };
createHair({ beardCut: { parts: {}, long: 90, full: 10, bend: 0.75, lift: 0.7, shape }, moustacheCut: 'handlebar' });
beardOutline(90, shape).low; // how far under the eyes such a beard ends (millimetres), for a chain or a collar worn below it
```

**Gives back:** `endOf` by the root and by how deep within the beard the lock lies (0 to 1); `frontAt` how far forward its front stands at a height, `halfAt` half its breadth there.

## A long bridge or causeway of stone that climbs over an abyss or runs raised over a plain, and a gate of two leaning piers under a lintel

`easedProfile` of `geometry/towns/causeway-parts.js`. A way of great stones over nothing: a bridge or a causeway of slabs that climbs and falls as its profile says, on masses of masonry that go down out of sight or on a bank that stands on the ground under it, with no parapet unless one is told; and a gate of two piers that lean together under one lintel. Both are parts of a recipe. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { easedProfile, leaningGate, slabWay } from 'roamwright/geometry/towns/causeway-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const points = [[0, 14], [-110, 20.5], [-210, 8.5]]; // so high, so far along it
slabWay(into, { points, wide: 7.7, piers: 24 });
slabWay(into, { points: [[0, 0], [60, 3]], banked: true, facing: 0.6, walked: true }); // and one on a bank, that carries a visitor
leaningGate(into, { ahead: -210, up: 8.5, wide: 9, high: 7.8 });
console.log(easedProfile(points)(-55)); // the height underfoot, for whoever walks on it
```

**Gives back:** How high it is there.

## A long stone bench with worn edges and things left on it

`stoneBench` of `geometry/towns/stone-bench.js`. A long bench of stone as a public square has it: blocks set one beside the other with a joint between, their edges rounded and rubbed pale by who sits there, and what people have put down on it for a moment: a paper cup, a bag, yesterday's paper. A kind of `buildFitting`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { stoneBench } from 'roamwright/geometry/towns/stone-bench.js';

const faces = new CityFaces();
stoneBench(faces, { long: 8, left: 5, pick: 0.4 }); // about the middle of the frame, five things on it; among the things of a street: `{ kind: 'wedgeBench', ... }`
stoneBench(new CityFaces(), { long: 2, low: 0.45, high: 0.45, left: 0 }); // a garden seat
stoneBench(new CityFaces(), { long: 14, low: 0.9, high: 0.9, every: 2, left: 0 }); // a terrace wall
```

## A lookout's basket on a mast, a tower or a tree; a steering sweep over the stern of a ship, a boat or a raft

`lookoutBasket` of `geometry/props/ship-lookout.js`. What a ship's people rig up for themselves: a wide basket about a mast for a lookout, higher or broader than any crow's nest she was built with, and a long sweep over her stern to steer her by. Neither asks for a hull of the engine's: each stands wherever it is put, so that a tree, a tower or a raft can have one.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { lookoutBasket, sternSweep } from 'roamwright/geometry/props/ship-lookout.js';

const into = new GeometryBuilder();
lookoutBasket(into, { at: standing(0, 17, 0), wide: 2.6 }); // its floor seventeen metres up
sternSweep(into, { from: [0, 3.4, 8], to: [0, -0.8, 13] }); // from the helmsman's hands to under the water
```

## A low wall of piled stones round a yard or beside a lane, or an iron gate in one

`fieldstoneWall` of `geometry/towns/yard-bound-parts.js`. What bounds a yard nobody has cared for: a low wall of field stones piled without mortar, and a gate of iron bars under a hoop. Each is a part of a recipe; the wall follows the ground it is piled on. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { barredGate, fieldstoneWall } from 'roamwright/geometry/towns/yard-bound-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
fieldstoneWall(into, { round: 14, open: 3 }); // once round a yard, open to the front
barredGate(into, { ahead: 14, wide: 2.8, ajar: 0.7 });
```

## A low wall or a screen between two parts of one room, a balustrade of masonry, a bed of plants that parts a hall

`lowWall` of `geometry/props/room-divider-parts.js`. What parts a large room without shutting it: a low wall with a coping, which may hold earth for plants along its top, or a screen of glass. It stands upright at its joint, x along it, alike from both sides.

```js
import { GeometryBuilder } from 'roamwright';
import { lowWall } from 'roamwright/geometry/props/room-divider-parts.js';

lowWall(new GeometryBuilder(), { wide: 4, high: 1.05, screen: 0.5 });
```

## A lump of ice, or icicles under an eave

`iceBlock` of `geometry/props/ice-parts.js`. Ice by the piece: a block of it half sunk in the ground, and icicles along an edge. Both go into a builder drawn with `createIceMaterial` (`rendering/land/ice-material.js`), whose colours are no colours: how white a place is with rime, how much dirt is in it, how stained it is, each 0 to 1.

```js
import { GeometryBuilder } from 'roamwright';
import { iceBlock, icicles } from 'roamwright/geometry/props/ice-parts.js';

const into = { ice: new GeometryBuilder() };
iceBlock(into, { wide: 5, high: 2.6, deep: 4, dirt: 0.4 });
icicles(into, { wide: 6, up: 4, count: 20, long: 1.8 }); // under the edge of a roof
```

## A lying dragon, a wreck or a fallen tree that nobody walks through

`bodySolids` of `motion/solids/body-solids.js`. What of a great shape stops a walker: a dragon asleep, a fallen tree, a wreck. It is read from the shape's own corners, a row of boxes at a time, so that one can walk between a leg and a wing and under a raised neck.

```js
import { BoxGeometry } from 'three';
import { bodySolids } from 'roamwright/motion/solids/body-solids.js';

const log = new BoxGeometry(1.2, 1, 9, 2, 2, 18).translate(3, 0.5, 0);
for (const { x, z, hx, hz } of bodySolids(log.attributes.position.array)) console.log(x, z, hx, hz);
```

**Gives back:** The middle of each, and half its breadth and depth.

## A mace, a flail, or a ball on a chain

`flangedHead` of `geometry/props/mace-parts.js`. The heavy heads of weapons: a mace's flanges, a ball with its spikes, and the slack chain a flail's ball hangs on. Each stands on a haft's top (tool-parts.js).

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { flangedHead } from 'roamwright/geometry/props/mace-parts.js';
import { haft } from 'roamwright/geometry/props/tool-parts.js';

const into = new GeometryBuilder();
flangedHead(into, { at: haft(into, { ahead: 0.5 }).top.at }); // on the top of a haft half a metre ahead
```

## A machine that stands still, half open or let down, in one shape with what is round it

`assembleAs` of `geometry/builder/posed-build.js`. A whole whose parts can move, built as it stands at one moment: a bridge half drawn up, an engine wound, a hook let down. For what never moves in a picture; it is then part of what it is built into, and costs nothing of its own. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { GATES } from 'roamwright/geometry/machines/gate-kinds.js';
import { assembleAs } from 'roamwright/geometry/builder/posed-build.js';

const { recipe, moves } = GATES.barrier;
assembleAs(new GeometryBuilder(), recipe, moves, {}, { open: 0.5 });
```

**Gives back:** The joints of each part, where they then are.

## A many-legged beast of my own that acts in a film

`createLimbedActing` of `motion/acting/limbed-acting.js`. A beast of any count of limbs (rendering/animals/limbed-figure.js) as one of a film's cast: it goes on its own legs where it is sent and does what a scene asks by a person's pose. `guard` and `strike`; `reach`, a hand goes out and closes; `carry`, it holds up what it has seized; `restrain`, it is held and rakes about it; `point` and `roar`; `prowl` and `crouch`, it slinks; `climb`, it goes up what is before it; `prone`, thrown down and fighting to rise; `lie` and `dead`.

```js
import { createLimbedActing } from 'roamwright/motion/acting/limbed-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { troll: createLimbedActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `motion`, `bearing`, `place`.

## A map on a table, spread out and weighted at its corners

`spreadMap` of `geometry/props/map-parts.js`. A map drawn on a hide or a sheet, spread over a table with its rivers, its roads and its towns in faded ink, or one town's walls in rings and a wash of colour over its quarters, and what holds its corners down.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { standing } from 'roamwright/geometry/props/craft.js';
import { spreadMap } from 'roamwright/geometry/props/map-parts.js';

const sheet = new GeometryBuilder();
spreadMap(sheet, { at: standing(0, 0.8, 0), wide: 1.5, deep: 0.86 });
```

## A map or a sea chart spread out on a table

`chart` of `geometry/props/chart-part.js`. A chart as it lies spread on a table: one large sheet, its edges curling a little, with coasts, a compass rose and the course that was sailed drawn on it in ink. Whoever sees it knows it for a chart from across a cabin, and reads nothing on it.

```js
import { GeometryBuilder } from 'roamwright';
import { chart } from 'roamwright/geometry/props/chart-part.js';

const table = new GeometryBuilder();
chart(table, { wide: 1.2, deep: 0.8, course: 0x7a2a20, seed: 4 });
```

## A market pitch with cast-off goods on an old door

`trestleBoard` of `geometry/towns/market-parts.js`. A poor trader's pitch, as parts of a recipe: a board on trestles, and the odds and ends laid out on it. The better stalls, with their awnings, are the kind `stall` (geometry/props/street-kinds.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { oddWares, trestleBoard } from 'roamwright/geometry/towns/market-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { top } = trestleBoard(into, { wide: 2.6, deep: 1.1 });
oddWares(into, { at: top.at, wide: 2.4, count: 5 });
```

## A mask, a bandage, a dressing or a padded cap that nobody wears yet; blood or wine soaked into a shirt; a skull broken in

`faceMask` of `geometry/props/worn-parts.js`. What a head wears, made to lie, hang or be worn by itself: a mask with what is painted on it and where it is cracked, a strip of cloth wound round a brow, a padded cap sewn of gores; and what a body bears: a stain in its shirt, a wound in its skull. A person's own hat and mask are fitted to the head (`people/`); these are things, to be found on a table, at a belt or on a body that is not the engine's.

```js
import { GeometryBuilder } from 'roamwright';
import { dressing, faceMask, goredCap, soakedStain, woundBand } from 'roamwright/geometry/props/worn-parts.js';

const into = new GeometryBuilder();
faceMask(into, { color: 0xe4ddcf, marks: [{ points: [[0.6, 0], [0.66, -0.5]], wide: 0.09, color: 0xa31d19 }] }); // one red stroke on a cheek
goredCap(into, { gores: 12, cloth: 0xb03a4a, other: 0xd8b45a });
woundBand(into, { turns: 3, stain: 0x6a3a2c });
dressing(into, { towards: 0.7, stain: 0x7a6048 }); // under its turns, over one side of the face
soakedStain(into, { wide: 0.05, aside: 0.1, color: 0x692327 }); // on a shirt, over the ribs
```

## A mast, a jib, sheer-legs or a cage for a crane or a lift of my own

`mast` of `geometry/machines/lifting-parts.js`. What holds a load up in the air: sheer-legs on a quay, a mast and the jib that turns on it, of timber or of a lattice of iron, and the guides and the cage of a lift. Each says with its `hook` or `cage` joint how far its load can go up. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { jib, mast } from 'roamwright/geometry/machines/lifting-parts.js';

const site = new GeometryBuilder();
const { top } = mast(site, { high: 24, wide: 1.6, lattice: true, wood: 0xc79a2c });
jib(site, { at: top.at, long: 18, lattice: true, wood: 0xc79a2c });
```

## A mast, a sail or a ship's rigging, aboard or ashore

`mast` of `geometry/ships/ship-rig.js`. A square rig as parts: a mast with its top and topmast, its yards with their sails and running rigging (braces, lifts, sheets) brought down to the rail, its shrouds set up with deadeyes, the fife rail at its foot, its stays, and a bowsprit. A lateen's are in ship-lateen.js. A mast may stand on a hull or by itself ashore, as a flagstaff or a crane's: its ropes then come down to the ground about it.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { mast, shrouds, yard } from 'roamwright/geometry/ships/ship-rig.js';

const pole = new GeometryBuilder();
const flagstaff = mast(pole, { high: 10, yards: [[0.86, 7, 6]] }); // ashore; aboard it stands on the `deck` of a hull
yard(pole, { at: flagstaff.yards[0].at, fits: flagstaff.yards[0], sail: 0x9c3b2a });
shrouds(pole, { at: flagstaff.head.at, fits: flagstaff.head });
```

**Shown by:** [small-world-kinds.js](../../examples/small-world-kinds.js).

## A material for a creature, its hair or its scales

`creatureMaterial` of `rendering/animals/creature-material.js`. What creatures are drawn with where a world has no surface material of its own: hair, a bare hide, and the hide of small animals that move their own bodies.

```js
import * as THREE from 'three';
import { creaturePart } from 'roamwright/geometry/animals/creature-cut.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';

const head = new THREE.Mesh(geometryOf(creaturePart('wyvern', 'head')), creatureMaterial(true)); // true: a bare hide
```

**Gives back:** The material. **Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js), [small-world-life.js](../../examples/small-world-life.js).

## A mattress, a cover and pillows on a bed

`bedLinen` of `geometry/props/bedding.js`. What lies on a bed: the mattress, a cover, pillows and a canopy.

```js
import { bedLinen } from 'roamwright/geometry/props/bedding.js';

const linen = [0.7, 0.66, 0.58];
bedLinen(into, 0, 0.55, 0, { width: 1.1, length: 1.9, tick: 0.16, cover: 1.4, drop: 0.2, linen, ticking: linen, coverTone: linen });
```

## A meadow that is trodden bare where a camp stands and grows over again when it has gone

`createRegrowth` of `rendering/plants/regrowth.js`. Ground that is bare for a time and then grown over again: the strips a camp, a market or a field of battle keeps clear while it stands. The grass over each is laid afresh as it is trodden bare or grows again, and only there.

```js
import { indexRoads } from 'roamwright/geometry/towns/road-index.js';
import { createRegrowth } from 'roamwright/rendering/plants/regrowth.js';

const index = indexRoads([]); // what the grass keeps off
const patch = { refresh: (x0, z0, x1, z1) => console.log('laid again', x0, z0, x1, z1) }; // a tuft patch
const camp = { from: 3, strips: [{ w: 40, pts: [[0, 0], [60, 0]] }] };
const settle = createRegrowth({ index, patch, groups: [camp], margin: 4 });
settle(({ from }) => from <= 2); // whether each stands: on the second day the camp has not come yet
```

**Gives back:** Asks of each whether it stands now, and lays again the grass of those that have come or gone.

## A mesa, a butte or a block of rock with ledges down its face that is part of the ground

`createLedgedMass` of `math/land/ledged-mass.js`. How high a blunt block of bedded rock rises over a plain: a mesa, a butte, a scarp's end. Its outline wanders, its face is a stair of ledges, each a sheer riser and a narrow shelf, split by cracks, and its top is broken. A height by place: add it to the ground's.

```js
import { createLedgedMass } from 'roamwright/math/land/ledged-mass.js';

const riseAt = createLedgedMass({ z: -46, wide: 60, deep: 30, high: 17 });
console.log(riseAt(0, -46), riseAt(0, 0)); // some 17 on its top, 0 on the plain
```

**Gives back:** How far the rock stands over the plain there; 0 off it.

## A minaret, a bell tower or a clock tower of today beside a house

`layCladTower` of `geometry/premises/clad-tower.js`. A slim tower of today beside a house, clad in slabs: square with its corners cut, narrowing in stages, with narrow slots that are lit at night, small box balconies on its four sides and a tall pointed cap. A minaret, the bell tower of a church, the clock or stair tower of a school. An old one of many sides, in a builder's stone, is `slenderTower` (geometry/towns/slender-tower.js). Told in `around` as `towers`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layCladTower } from 'roamwright/geometry/premises/clad-tower.js';

const faces = new CityFaces(),
  slots = [{ from: 4, to: 12, wide: 0.3 }];
layCladTower({ at: [0, 0], wide: 3.3, stages: [{ to: 16, wide: 2.8, slots }, { to: 30, wide: 1.8 }], balconies: [{ up: 16 }], cap: { high: 8 } }).build(faces); // a minaret
layCladTower({ at: [12, 0], wide: 4, cut: 0, stages: [{ to: 14, wide: 4, slots: [{ from: 10, to: 13, wide: 2 }] }], cap: { high: 3, ends: 'cross' } }).build(faces); // bells
layCladTower({ at: [24, 0], wide: 3, stages: [{ to: 12, wide: 3 }], wall: { surface: 'brick', colour: 0x9a5a40 }, cap: null }).build(faces); // a stair
```

**Gives back:** `top` is its height with its cap.

## A minaret, a factory chimney or a slim light on a quay

`slenderTower` of `geometry/towns/slender-tower.js`. A tower far higher than it is broad: a square foot, a many-sided shaft that narrows, balconies on corbels in steps, a set-back head and a pointed cap. The same call is a minaret, the chimney of a works or a light over a harbour. A broad round tower with windows is `greatTower` (great-tower.js). One of today, square and clad in slabs, is `layCladTower` (geometry/premises/clad-tower.js). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { slenderTower } from 'roamwright/geometry/towns/slender-tower.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 4 });
slenderTower(into, { high: 18 }); // a minaret with one balcony
slenderTower(into, { aside: 20, high: 34, wide: 2.6, sides: 16, balconies: [], head: 0, cap: 0, crown: 0.7, foot: 5, stuff: 'brick', wall: 0x8c4c38 }); // a chimney
slenderTower(into, { aside: 40, high: 15, wide: 3.4, sides: 8, narrows: 0.7, footWide: 4.4, head: 2.2, headStuff: 'glass', cap: 1.4, ends: 'ball' }); // a harbour light
```

## A monster like one there is, but heavier, leaner or with more arms

`reshapeTrunk` of `geometry/animals/limbed-reshape.js`. One limbed beast made from the numbers of another (limbed-body.js): its trunk and flesh broader or deeper, a limb heavier, moved, or built a second time elsewhere.

```js
import { SIX_HANDED } from 'roamwright/geometry/animals/limbed-builds.js';
import { reshapeFlesh, reshapeLimb, reshapeTrunk } from 'roamwright/geometry/animals/limbed-reshape.js';

const heavier = {
  ...SIX_HANDED,
  trunk: reshapeTrunk(SIX_HANDED.trunk, { wide: 1.2, deep: 1.1 }),
  limbs: SIX_HANDED.limbs.map(limb => reshapeLimb(limb, { girth: 1.3, out: 0.05 })),
};
```

## A mound of old settlements, a barrow, a banked road or a quarry on a land's ground

`createEarthworks` of `geometry/land/land-earthworks.js`. Ground that people raised or dug, laid over a land's own height: flat-topped mounds of old settlements (tels), which may have a cliff on one side; barrows, cones of heaped earth; the bank a road is carried on, with a ditch down each side and a flat-topped dyke beyond it; shallow hollows; and quarried pits cut in benches, with a ramp out and cuts driven into their walls. Plain arithmetic over seeded noise, the same on a page and in a worker.

```js
import { createEarthworks } from 'roamwright/geometry/land/land-earthworks.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { fbm, vnoise } = createNoise(7),
  earthworks = createEarthworks({ fbm, vnoise });
earthworks.layOut({ tels: [{ x: 0, z: 0, r: 90, h: 14 }] }, () => 20);
earthworks.heightAt(0, 0, 20); // the ground of twenty metres with the mound on it
```

## A musician who plays a fiddle, a viol or a rebec under the chin

`createFiddlePlaying` of `motion/people/fiddle-playing.js`. Someone who plays the fiddle: where the fiddle and its bow are from moment to moment, and where the two hands have to be. The body sits on the collarbone under the chin, the left hand closes at the head of the neck, and the bow goes over the strings in long strokes, a little uneven, as a player's are.

```js
import { createFiddlePlaying } from 'roamwright/motion/people/fiddle-playing.js';

const playing = createFiddlePlaying({ stroke: 2.5 });
playing.set(seconds, { left: 1, high: 1.43 }); // his left is +x here, and his shoulders are so high
// by the chest's own matrix: `playing.fiddle` lays a `fiddle` whose foot is at its origin, `playing.bow` a `fiddleBow`; the right hand goes to
// `playing.bowHand` and the left to `playing.neckHand`
```

**Gives back:** Where both are and where the palms go, all kept and filled anew by `set`, which is told the moment, on which side the left is (1 for +x, -1 for -x) and how high the shoulders are.

## A name over a door, a room's number, a word on a sign, a shop or a plinth

`letterRow` of `geometry/props/stroke-letters.js`. Letters made of strokes: a name over a door, the number of a room, a word on a plinth. Painted flat or standing out as solid letters, in capitals with figures, marks and the accents of many tongues; the breadth of the stroke, the space between letters and how broad they run are told. Up close they are true edges, with no picture to blur.

```js
import { GeometryBuilder } from 'roamwright';
import { letterRow } from 'roamwright/geometry/props/stroke-letters.js';

letterRow(new GeometryBuilder(), { text: 'LIBRARY', high: 0.4, out: 0.04, of: 'iron', color: 0x2b2d30 }); // solid, on a wall
letterRow(new GeometryBuilder(), { text: 'B-204', high: 0.05, stroke: 0.12, color: 0x1d3557 }); // painted, on a door's plate
```

## A narrow way split through rock, partly roofed, and a hewn wall across it

`rockCleft` of `geometry/land/rock-cleft.js`. A cleft split through rock: broken slabs shoulder to shoulder on both its sides, ledges along their foot, higher ones behind, and a stretch where slabs that lean together close over it; and a wall across it, faced with such slabs.

```js
import { stoneShape } from 'roamwright/geometry/stones/stones.js';
import { rockCleft } from 'roamwright/geometry/land/rock-cleft.js';

const slab = stoneShape('broken', { seed: 4 });
rockCleft(into, slab, { halfWidth: z => 3 + Math.sin(z * 0.2), from: -40, to: 20, roofed: z => z < -10, tones: [0x6a6867, 0x81776b] });
```

## A nest of silk in a tree's forks

`silkNest` of `geometry/props/silk-nest-part.js`. The bags caterpillars spin in the forks of a bush or a tree, ragged and grey.

```js
import { bole } from 'roamwright/geometry/props/growth-parts.js';
import { silkNest } from 'roamwright/geometry/props/silk-nest-part.js';

const { boughs } = bole(into, { high: 4, boughs: 7, top: 'whole' });
for (const { at } of boughs) silkNest(into, { at, long: 0.7, odds: 0.5 }); // in every other fork
```

## A net slung across a harbour, over a pit or under a high bridge

`createSlungNet` of `rendering/towns/slung-net.js`. A net slung between ropes, seen from near and from far: one sheet through its knots, drawn with a card of knotted cord cut out by its alpha, so the mesh reads as netting at its own fine scale and goes thread-like with distance, rather than being built cord by cord.

```js
import { createSlungNet } from 'roamwright/rendering/towns/slung-net.js';

const net = createSlungNet({
  position: new Float32Array([0, 2, 0, 4, 1.4, 0, 0, 2, 3]),
  uv: new Float32Array([0, 0, 4, 0, 0, 3]), // metres
  index: new Uint32Array([0, 2, 1]),
});
```

## A net, a cage or a web of fire, thrown over somebody by a spell

`createFireNet` of `rendering/effects/fire-net.js`. A net of fire thrown over somebody or something by a power: strands of flame knotted into a mesh of diamonds, hung in rings from its foot to its head and drawn in wherever a ring is told narrower, with tongues that lick from its knots. All of it flickers, and is drawn in three goes.

```js
import { createFireNet } from 'roamwright/rendering/effects/fire-net.js';

const net = createFireNet([[0.05, 0.9], [0.9, 0.8], [1.6, 0.5], [1.9, 0.2]], { knots: 12 }); // over a man on his knees
scene.add(net.group);
net.update(1 / 60);
```

**Gives back:** Its group, and what makes it flicker: called each frame with the seconds since the last.

## A newsstand, newspaper boxes, crowd barriers, a subway entrance, a sidewalk shed, a steam stack

`stairHole` of `geometry/towns/avenue-things.js`. What stands on the pavements of a great city's avenue: boxes that sell newspapers, a newsstand with its magazines, steel fences that hold a crowd back, a stair down to the underground railway, the shed of planks and poles under a house that is being mended, a striped stack that carries steam over the road. Kinds of `buildFitting`, each by its numbers. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { stairHole, stairSolid } from 'roamwright/geometry/towns/avenue-things.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  stair = { kind: 'subwayStair', x: 8, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, long: 6.5, name: 'SUBWAY' };
buildFitting(faces, { kind: 'newsstand', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3, name: 'NEWS  SNACKS' });
buildFitting(faces, stair);
const holes = [stairHole(stair)]; // what `layGround` is to leave open for it
const solids = [stairSolid(stair)]; // and what `addHouses` is to keep visitors out of
```

**Shown by:** [times-square/pavement.js](../../examples/times-square/pavement.js).

## A notice board with its papers, in a corridor, at a gate, a harbour or a village green

`noticeBoard` of `geometry/props/notice-parts.js`. A board with what people have pinned to it: sheets of many sizes, a little askew, over each other's edges where it is full. In a frame on a wall, behind glass, or out of doors on two posts under a little roof.

```js
import { noticeBoard } from 'roamwright/geometry/props/notice-parts.js';

noticeBoard(into, { wide: 2.4, full: 0.9 }); // a corridor's, in term time
noticeBoard(into, { wide: 1.9, stands: true, both: true }); // in the middle of a hall, read from both its sides
noticeBoard(into, { wide: 1.2, stands: true, roofed: true, surface: 0x4a3626, shows: ['words'] }); // a village's
```

## A pack on someone's back or on the ground by a fire

`marchPack` of `geometry/props/pack-parts.js`. A soldier's or a traveller's pack: a soft sack that sags to its foot, drawn in under a flap that is buckled down before it, with straps to go over the shoulders behind and a pouch at each side it is told. A bedroll, a pan or a spade goes on its `top`, or at its `sides`.

```js
import { GeometryBuilder } from 'roamwright';
import { marchPack } from 'roamwright/geometry/props/pack-parts.js';

const leather = new GeometryBuilder();
const { top } = marchPack(leather, { wide: 0.4, high: 0.42, pouches: 'right' });
```

## A padded wall, an acoustic panel, an upholstered headboard or door

`paddedPanel` of `geometry/props/padded-panel.js`. A panel stuffed and covered with cloth, its edges and corners round: on the walls of a hall so that no word echoes, at the head of a bed, on a door.

```js
import { GeometryBuilder } from 'roamwright';
import { paddedPanel } from 'roamwright/geometry/props/padded-panel.js';

paddedPanel(new GeometryBuilder(), { wide: 1.2, high: 0.6, thick: 0.05, cloth: 0x6b4238 }); // the wall behind it
```

## A page that turns, a cup that goes to the mouth, a book looked for on its shelf

`setArm` of `motion/people/pastime-moves.js`. What goes on while people pass the time: a page turns, a hand goes to the mouth, to the back of a book on its shelf or along a broom, a head nods. Each by the figure's own clock, over the arms and the head as `poseHands` (pastimes.js) has set them. A world adds a row for what it adds to `HANDS` (pastime-places.js).

```js
import { DOING, setArm } from 'roamwright/motion/people/pastime-moves.js';

DOING.wave = ({ right }, { turns }, { t }) => setArm(right, turns, 0.5 + 0.5 * Math.sin(t * 6));
```

## A painted picture of food on a board, a sign or a menu

`layFoodPicture` of `geometry/towns/food-pictures.js`. Pictures of food as a sign painter does them, flat on a board: each thing its shade, itself and the light on it, in coats a hair apart. For the boards of a cart, a shop's sign, a menu by a door. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layFoodPicture } from 'roamwright/geometry/towns/food-pictures.js';

const faces = new CityFaces();
layFoodPicture(faces, 'cup', { at: [0, 1.2, 0.01], size: 0.2 }); // on a wall that looks along `out`
layFoodPicture(faces, 'cone', { at: [1, 1.2, 0.01], size: 0.2, tones: { upper: [0x4f7a3a, 0x9cc76a, 0xd6ecb8] } }); // of another taste
```

## A painter at work out of doors: an easel, a painting half done

`easel` of `geometry/props/easel-parts.js`. A painter's easel, and the board that stands on it with what has been painted so far: two colors that meet along a rough line, as a horizon, a hill against a sky or a field against another does.

```js
import { GeometryBuilder } from 'roamwright';
import { easel, paintedBoard } from 'roamwright/geometry/props/easel-parts.js';

const into = new GeometryBuilder();
const { ledge } = easel(into, { wide: 1.1, high: 1.7 });
paintedBoard(into, { at: ledge.at, wide: 1, high: 0.7, paints: [0x4c6a3a, 0x9fb7c8], meets: [[0, 0.3], [0.6, 0.55], [1, 0.4]] });
```

## A palace's or a fort's gate barred from inside, whole or battered

`barredGate` of `geometry/rooms/barred-gate.js`. A gateway under a round arch, shut from inside: its two leaves of heavy planks, one leaning in on a broken hinge, a bar across them in iron brackets, boards nailed over the worst of the splits, planks closing the arch over them and the arch's stones round it. It is the fill of a wall's opening as high as the arch's crown.

```js
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { barredGate } from 'roamwright/geometry/rooms/barred-gate.js';

const { startRoom, shell } = createRoomKit(),
  wide = 3.2,
  spring = 3.4;
shell(startRoom('gatehouse', { x: 0, z: 0 }), {
  high: 8,
  look: { of: 'stone' },
  walls: [{ from: [-4, -4], to: [4, -4], gaps: [{ at: 4, wide, high: spring + wide / 2, fill: barredGate({ spring, battered: 0.3 }) }] }],
});
```

**Gives back:** The fill, for `wallRun` or a row of `shell`.

## A panel, a window, a tray, a canopy, a lamp, a seat or handlebars for a vehicle of my own

`tray` of `geometry/vehicles/vehicle-fixtures.js`. Plain parts to put a vehicle of today, or one of days to come, together with: a panel or a pane, a tray to load, a canopy on its posts, a lamp, a seat and handlebars. Each stands on any joint of a chassis, a body or another part, `aside`, `up` and `ahead` of it by so many metres, and thins out by itself farther off. Worker-safe.

```js
import { lamp, seat, tray } from 'roamwright/geometry/vehicles/vehicle-fixtures.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { floor, front } = tray(into, { long: 2, wide: 1.2, up: 0.5 }); // half a metre over the ground
seat(into, { at: floor.at, ahead: 0.4, people: 2 });
lamp(into, { at: front.at, pair: 0.9 });
```

## A parasol over a table or a stall

`buildParasol` of `geometry/towns/parasol.js`. The large parasols that stand over tables and stalls: a pole in a weighted foot, ribs, and cloth in as many breadths that sinks between them, round or square, wide or small, with a hem or none, a vent at its top or none, open or folded up. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildParasol } from 'roamwright/geometry/towns/parasol.js';

const faces = new CityFaces();
buildParasol(faces, { x: 2, y: 0, z: 1, sides: 4, reach: 1.9 }); // square, over a table of a tea garden
buildParasol(faces, { x: 6, y: 0, z: 1, sides: 8, reach: 1.2, colours: [[0.5, 0.06, 0.05], [0.8, 0.78, 0.7]], lean: 0.2 }); // a street seller's
buildParasol(faces, { x: 9, y: 0, z: 1, sides: 6, reach: 1.5, open: 0 }); // folded up and tied
```

## A part of a ship that the engine has not, written by myself

`aboard` of `geometry/ships/ship-vessel.js`. What the parts of a ship share: the numbers of her hull, which her joints carry to all that stands on her; the builders she is written into; and the frame she is built in. A part of a ship goes ahead along +z, as every part does. The shipwright's own arithmetic behind it has her middle at the origin on the waterline, her bow to -z and starboard to +x: a half turn lies between the two. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { definePart } from 'roamwright/geometry/builder/assemble.js';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { buildShip } from 'roamwright/geometry/ships/ship-kinds.js';
import { aboard, shipUnder } from 'roamwright/geometry/ships/ship-vessel.js';

// a chest that stands before the middle of her deck, whatever the ship
const chest = definePart('chest', { long: [1.2, 0.4, 3, 'm'] }, (into, own) => {
  const vessel = shipUnder(own, 'a chest stands on the "deck" of a hull');
  aboard(into, vessel, parts => parts.deck.box(0, vessel.lines.deck(-1), -1, own.long, 0.6, 0.6, [0.2, 0.13, 0.08]));
  return {};
});
buildShip(new GeometryBuilder(), { recipe: { hull: { part: hull, long: 12 }, chest: { part: chest, on: 'hull.deck' } } });
```

**Gives back:** What it returns.

## A part of my own, and a whole put together from parts

`definePart` of `geometry/builder/assemble.js`. Parts, and wholes put together from them. A part is a plain function that writes its shape into a builder at the place it is told, and gives back its joints: the places where other parts stand on it. A recipe is a table of parts by name, each with the joint it stands on, and `assemble` builds a whole from one. Both run in a worker as on the page, and nothing of them is alive in a frame.

```js
import * as THREE from 'three';
import { assemble, definePart, jointAt } from 'roamwright/geometry/builder/assemble.js';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';

const knob = definePart('knob', { size: [0.05, 0.01, 1, 'm'], wood: [0x6b5236] }, (into, { at, size, wood }) => {
  into.M = at;
  into.box(0, 0, size / 2, size, size, size, new THREE.Color(wood).toArray());
  into.M = null;
  return { top: jointAt({ at }, size, size, size) };
});
const into = new GeometryBuilder();
assemble(into, { foot: { part: knob, size: 0.2 }, knob: { part: knob, on: 'foot.top' } }, { wood: 0x3f6fae });
```

**Gives back:** `(into, options) => joints`. Its parameters can be read from its `takes`. **Shown by:** [scenes-bench.js](../../examples/scenes-bench.js), [scenes-tailor.js](../../examples/scenes-tailor.js).

## A patch of rock, rubble or ash, or a few boulders, put down on any ground for as long as they are shown

`layOnGround` of `rendering/land/laid-on-ground.js`. Things that lie on the ground wherever they are shown, for a film or a play that puts them down where the land has none: beds of rock, rubble or ash whose every vertex follows the ground, and stones each set at the ground's height under it.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { groundBed } from 'roamwright/geometry/land/ground-bed.js';
import { layOnGround } from 'roamwright/rendering/land/laid-on-ground.js';

const ash = groundBed({ rings: 5, sides: 20, reach: [3, 3], random: mulberry32(2), rise: () => 0.03, tint: () => [0.1, 0.1, 0.1] }),
  prop = layOnGround([ash], { material, groundAt });
prop.position.set(12, groundAt(12, 4), 4);
prop.userData.tick();
```

## A path from every door to the next way, and steps as broad as the place between two lawns

`leadToWays` of `geometry/ground/fitted-ways.js`. Ways fitted to what stands round them: from the foot of a door's steps to the next way there is, past the houses between; and steps, a gate or a bridge as broad as the gap they stand in. A map draws the lines of paths and knows neither. Worker-safe.

```js
import { fillGap, leadToWays } from 'roamwright/geometry/ground/fitted-ways.js';

const { paths, ways } = leadToWays({
  doors: [{ x: 6, z: 8, nx: 0, nz: 1, width: 2 }], // where, and the way out of it
  ways: [{ line: [[-20, 20], [40, 20]], width: 3 }],
  houses: [[[0, 0], [0, 8], [12, 8], [12, 0]]],
});
paths[0].line; // [[6, 8], [6, 11], [6, 20]]; `ways[0].line` has that last point too, so that `gradeWays` joins the two

const beds = [[[-9, 0], [-9, 9], [-4, 9], [-4, 0]], [[5, 0], [5, 9], [9, 9], [9, 0]]];
fillGap({ line: [[0, 3], [0, 5]], width: 2 }, { outlines: beds }); // { line: [[0.5, 3], [0.5, 5]], width: 9 }
```

**Gives back:** The new paths, each with the numbers of its door and of the way it comes to; and the ways as they were, with a point where a path meets them. A door that stands on a way already, or finds none, has no path. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/levels.js](../../examples/bilkent/levels.js).

## A pedal cab, a rickshaw or a carrier's tricycle

`cabBench` of `geometry/vehicles/pedal-cab.js`. What a cab that is pedalled is made of, as parts on the `inside` of a `chassis` with one wheel ahead and two behind: `pedalFrame`, the tubes, fork, bars, saddle and cranks its driver sits on, and `cabBench`, a bench for two with its mudguards and, over it, a folding hood. With a box for goods in the bench's place it is a carrier's tricycle. Worker-safe.

```js
import { cabBench } from 'roamwright/geometry/vehicles/pedal-cab.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
cabBench(into, { wide: 1.1, hood: 0.8 }).seats.length; // 2
```

## A pendant, a charm or an amulet on a chain round somebody's neck, or on a table

`pendant` of `geometry/people/pendant-part.js`. A pendant: a small picture in relief on a loop, for a chain round somebody's neck, a key ring or a jeweller's tray. The head of an eagle, a leaf, a sun, a drop and a plain disc are the engine's; any other is drawn in strokes of your own (geometry/shapes/drawn-relief.js).

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { pendant } from 'roamwright/geometry/people/pendant-part.js';

const into = new GeometryBuilder();
pendant(into, { form: 'eagle', metal: 0xb9bcc0, dark: 0.8 }); // of old silver, 28 mm high
pendant(into, { form: 'sun', high: 0.034, deep: 0.003, metal: 0xc9a13b, dark: 0.3 }); // broad and thin, of gold
pendant(into, { form: 'leaf', high: 0.05, wide: 0.7, looks: 'left', metal: { color: 0x8a5a34, of: 'iron' } }); // long, of copper
pendant(into, { strokes: [{ line: [[0, 0], [0, 1]], wide: [0.2, 0.05], high: 0.15 }] }); // one stroke of one's own
```

## A pergola, an arbour, a covered walk or a vine on a trellis in a garden or before a house

`pergola` of `geometry/towns/arbour-parts.js`. A walk under leaves: two rows of posts with beams along them and laths across, a climber grown up the posts and over the top, hanging where it has passed the edge, with its fruit under the laths. The plants go into the site's `plant`, a list the world grows with its others; without one the timber stands bare. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
import { pergola } from 'roamwright/geometry/towns/arbour-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const plant = createPlantList({ frame: houses.kitFrame });
const into = houses.site({ ...houses.kitNew(), plant }, { seed: 2 });
pergola(into, { long: 7, wide: 2.8, high: 2.6 }); // with a vine and its grapes
pergola(into, { aside: 8, long: 4, fruit: null, overgrown: 0.4 });
```

## A person does one of the known acts by its name

`actOf` of `motion/people/figure-acts.js`. The acts any person can do, by name, and how one is begun and followed as it goes: what is under way passes into what comes after it. How an act is made is define-act.js.

```js
import { actOf, startAct } from 'roamwright/motion/people/figure-acts.js';

startAct(actor, 'halt');
const parts = actOf(actor, 1 / 60); // each frame, by the seconds gone: the parts of the act (gesture-parts.js), or null when none is under way
```

**Gives back:** Its parts as an array of ACT_PARTS values (the arms' as values to take, as far as HAS_LEFT and HAS_RIGHT say; the rest as amounts to add; GRASP the radius of what the right hand holds), shared by every call; or null if it is over or has not begun.

## A picture finished as a film is: glow, shade in the corners, a grade

`createPostProcessing` of `rendering/picture/post.js`. Post-processing: HDR scene, occlusion and light shafts, bloom -> ACES filmic, grade, vignette, sRGB.

```js
import { createPostProcessing } from 'roamwright/rendering/picture/post.js';

const post = createPostProcessing({ renderer, camera, scene, fxScene, skyMask, createComposer, getFrame });
```

**Gives back:** `post` with its targets and materials, `grade` with the shared colour uniforms, and the functions that size, draw and change the chain.

## A picture on the browser's tab for a page or a world

`tabIcon` of `runtime/pages/tab-icon.js`. The small picture on a page's tab: drawn, and written into the page as a data address, so that a browser asks the server for none.

```js
import { tabIconLink, tabIcon } from 'roamwright/runtime/pages/tab-icon.js';

const link = tabIconLink(tabIcon('tower', { ground: '#1d3b4f', ink: '#ffd577' })); // for a page's head
```

## A picture that fits its page and no more pixels than the device can draw

`createViewportSizer` of `rendering/gpu/viewport.js`. The size the picture is drawn at: the page's own, at the screen's density, and never more than the limit of the device (`runtime/device/picture-limits.js`).

```js
import { createViewportSizer } from 'roamwright/rendering/gpu/viewport.js';

const viewport = createViewportSizer({ renderer, width: () => innerWidth, height: () => innerHeight });
viewport.resize();
viewport.setShare(0.75); // from the next sizing on, a level of quality that draws less
```

**Gives back:** `setShare`: the share of each side of the limit that is drawn from the next sizing on; a screen under that keeps its own pixels. `drawnSize`: the picture's size, pixels.

## A picture that keeps its frame rate on every device

`createQualityFit` of `runtime/device/quality-fit.js`. Finds, while the world is shown, the best preset the device can hold: it times the graphics card once a second and moves a step down or up.

```js
import { createQualityFit } from 'roamwright/runtime/device/quality-fit.js';
import { createGpuTiming } from 'roamwright/runtime/frames/gpu-timing.js';

const page = { state, post, store, emit, noteLog: console.log },
  card = createGpuTiming(renderer),
  fit = createQualityFit({ ...page, ...card, deviceQuality, applyQuality, setDrawScale, warmShaders });
fit.startQuality();
```

**Gives back:** `cardTime` is called round each drawn frame, `chooseQuality` when a visitor picks a preset by hand; `levelNow` is the level in use, a preset or one of the ladder's; `suggestedQuality` the preset Automatic draws with, and `recommendedQuality` what to tell a visitor would suit the device, which may be the one of `offers`; the rest starts, stops and reads the fit.

## A pier or a column clad in folded panels, for a hall

`foldedPier` of `geometry/props/folded-pier.js`. A pier clad in panels set in folds: its plan runs in and out along its front and its back, and its courses of panels stand a little off a dark core, so that every joint is a line of shadow.

```js
import { GeometryBuilder } from 'roamwright';
import { foldedPier } from 'roamwright/geometry/props/folded-pier.js';

const into = new GeometryBuilder();
foldedPier(into, { wide: 2, deep: 0.8, high: 9, folds: 4 }); // timber, in a hall of prayer or of music
foldedPier(into, { wide: 1.2, deep: 0.5, high: 3.4, folds: 3, course: 0, of: 'iron', color: 0x8b8e91 }); // sheets as high as the storey
foldedPier(into, { wide: 1.6, deep: 0.7, high: 7, folds: 3, spreads: 0.4, of: 'stone', color: 0xd8ccb4 }); // broader at its head
```

## A pilaster, a cornice or a beam seated in a cliff's face

`wallSeat` of `geometry/land/wall-seat.js`. Where a stone sits in a wall of the land: how far in the rock begins behind the length of a pilaster, a cornice or a beam's end, so that it goes into the wall all along and stands out of it evenly, however the wall leans and curves. `faceOpening` is for what is cut into it. Plain arithmetic.

```js
import { wallSeat } from 'roamwright/geometry/land/wall-seat.js';

const wall = (x, z) => Math.max(0, z * 5); // it climbs towards +z
const seat = wallSeat(wall, { x: 0, z: 0, nx: 0, nz: -1 }, { wide: 4, low: 5, high: 6 });
// seat.near and seat.far about 1.2, seat.bend 0: looked for every 0.4 m, the rock is 1.2 m in
```

**Gives back:** How many metres in from the foot the rock begins at the nearest and the farthest, measured at the stone's middle where it bends, and the radians it is turned by. None, where some of it has no wall behind it.

## A pillar of light over a place the visitor may go to

`createWaypointBeacons` of `rendering/marks/waypoint-beacons.js`. Waypoint beacons: pillars of coloured light standing on the places a visitor may go to, seen from afar over roofs and trees. Each finds its own height: in the open it rises over what stands about it (read back by `heightProbe`) and over the rim of a basin it stands in, so that it shows from outside; under a roof it is as tall as it is given. Near the eye they give the place room: a beacon close by stands short, rising to its height with distance, and of those in the open near the eye only a few, apart from one another on the screen, are drawn at once, the rest narrowing away until the view moves (beacons far off, as from the air, are all drawn). A beacon may be given a look of its own, one that goes out altogether with distance and as the eye rises over its foot, so that from the air a skyline of them reads as the town.

```js
import { createWaypointBeacons } from 'roamwright/rendering/marks/waypoint-beacons.js';

const beacons = createWaypointBeacons({ camera, ground: () => 0, heightProbe: async () => 6, time: () => 0, night: () => 0 });
```

**Gives back:** `favour` names the beacon drawn first however crowded (the one the visitor is led to), or none. **Shown by:** [scenes.js](../../examples/scenes.js).

## A place along a canal, and which way it runs there

`canalSampleAt` of `geometry/towns/canal-line.js`. A canal as a line through a town: a place along it, and the strip a town plan keeps free for it.

```js
import { canalSampleAt } from 'roamwright/geometry/towns/canal-line.js';

const canal = [[0, 0], [60, 0], [90, 40]], // prettier-ignore
  { u, v, ang } = canalSampleAt(canal, 70); // 70 m from its beginning
```

**Gives back:** `u`, `v`, `du`, `dv`, `nu`, `nv`, `ang`, `s`.

## A place on a beast's body where it holds a thing or carries a rider

`addSocket` of `rendering/bodies/sockets.js`. Places on a body where something is held or somebody sits: an object of its own on a bone, turned as what goes there wants it, so that a fist, a claw or a back carries what a scene puts in it wherever the bone goes.

```js
import * as THREE from 'three';
import { addSocket } from 'roamwright/rendering/bodies/sockets.js';

const hand = new THREE.Bone(),
  fist = addSocket(hand, { at: [0, -0.11, 0.035], turn: [0, -Math.PI / 2, 0], size: 0.5 });
fist.add(new THREE.Mesh(geometry)); // held, and turned with the hand
```

**Gives back:** The place, empty.

## A place that is busy at the change of a lesson, at noon and when offices close

`shareAt` of `motion/towns/place-hours.js`. The hours a place keeps: how much of something there is by the clock, as a table of hours and shares; such a table for a place that is run by a timetable of lessons or shifts, whose ways fill when one ends and the next begins; and one for a hall where people gather at set hours, a prayer, a service or a concert, and that is quiet between.

```js
import { gatheringHours, lessonHours, shareAt } from 'roamwright/motion/towns/place-hours.js';

const out = lessonHours({ first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9, during: 0.4, between: 1 });
shareAt(out, 9.4); // 1: a lesson has just ended
const sung = gatheringHours([{ at: 9, long: 0.5, share: 0.3 }, 11], { long: 1.2 }); // two services on a Sunday
shareAt(sung, 10.8); // a third of them are there already
```

**Shown by:** [bilkent/life/mosque.js](../../examples/bilkent/life/mosque.js).

## A plait, a garland or a braided chain, and a band wound round a post or a tree

`plait` of `geometry/props/plait-parts.js`. Plaits: three strands of cloth, straw or hair laid over one another, hung from one place to another or laid along a line, and what is wound round a post, a trunk or a column, plaited or plain. The wind takes what is slack of a plait, as it does rope.

```js
import { bole } from 'roamwright/geometry/props/growth-parts.js';
import { plait, wrap } from 'roamwright/geometry/props/plait-parts.js';

const { foot } = bole(into, { high: 1.4, thick: 0.4, flare: 0, narrows: 1 });
const { round } = wrap(into, { at: foot.at, up: 0.9, wide: 0.42, turns: 3 });
plait(into, { at: round.at, to: [3, 0.2, 0], sag: 0.4, cloth: 0x3f5a6a });
```

## A plank bridge from one bank to another, with piles and rails

`plankBridge` of `geometry/towns/bridge-parts.js`. A bridge of planks over a ditch, a brook or a cut: the planks on their bearers, piles down to whatever the ground does under it, and a rail on either side. It lies along its joint's front, the middle of its deck at the joint, level or rising from one bank to the other, and is built into a house's site (`houseKit.site`). A walk along or round a water is `boardwalk`. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { plankBridge } from 'roamwright/geometry/towns/bridge-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site({ ...houses.kitNew(), groundAt: (aside, ahead) => -3 + Math.abs(ahead) / 3 }, { seed: 2 });
plankBridge(into, { wide: 3, long: 18, climbs: 0.6, piles: 5, rails: [0.5, 1] });
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A plank door in its frame with hinges, a lock and a handle; a porthole or a round window with a brass rim

`plankDoor` of `geometry/props/plank-door.js`. A door of planks shut in its frame, for a cabin, a cellar, a hut or a gate's wicket: strap hinges with their studs, a lock and a handle; and a round light with a metal rim for the wall beside it. For a door that swings on a cue there is `createCalledDoor`.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { plankDoor, roundLight } from 'roamwright/geometry/props/plank-door.js';

const into = new GeometryBuilder();
plankDoor(into, { at: standing(0, 0, 0), wide: 0.9, high: 2, hinged: 'left' });
roundLight(into, { at: standing(1.4, 1.4, 0), wide: 0.5 });
```

## A plank to go aboard a ship by, a cleated ramp, a few wooden steps

`gangplank` of `geometry/props/boarding-parts.js`. What one goes aboard by: a plank with cleats across it, from a quay up over a rail or from bank to bank, and a few steps knocked together of boards for the other side of the rail.

```js
import { boardSteps, gangplank } from 'roamwright/geometry/props/boarding-parts.js';

gangplank(into, { to: [0, 1.4, -3.3], wide: 0.8, cleats: 7 });
boardSteps(into, { high: 0.75, steps: 3 });
```

## A plant in a pot, ivy that hangs from a balcony or a shelf

`archingLeaves` of `geometry/props/house-plant.js`. Green indoors: the arching leaves of a plant in a pot, and stems that hang over an edge with their leaves on them.

```js
import { GeometryBuilder } from 'roamwright';
import { archingLeaves, hangingStems } from 'roamwright/geometry/props/house-plant.js';

const green = new GeometryBuilder();
archingLeaves(green, { high: 1.6, leaves: 26 }); // a tall one with broad leaves on stalks
archingLeaves(green, { high: 0.5, leaves: 30, stalk: 0, broad: 0.08 }); // blades from the ground, as a spider plant has
archingLeaves(green, { high: 1.4, leaves: 26, stalk: 0.14, broad: 0.23, trunk: 0.8 }); // one over another up a stem, as a rubber plant's
hangingStems(green, { wide: 2, long: 1.4 }); // ivy over a rail
```

## A planter, a flower tub, a stone trough of plants, topiary, a clipped bush in a pot

`planter` of `geometry/props/planter-parts.js`. What stands planted before a door: a box or a bowl of earth, and a plant clipped to a shape.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { clippedPlant, planter } from 'roamwright/geometry/props/planter-parts.js';

const into = new GeometryBuilder(),
  { soil } = planter(into, { wide: 2.4, deep: 0.9, high: 0.7, of: 'stone' });
clippedPlant(into, { at: soil.at, shape: 'spiral', high: 1.4, wide: 0.7 });
```

## A plaster bust, a cast hand or drawing solids for a studio, a museum or a study

`plasterCast` of `geometry/props/plaster-parts.js`. What is drawn after in a school of art, cast in plaster: a head on its neck and block as an old sculptor cuts one, a hand that stands up from its wrist, and the plain solids every beginner draws first, a cube, a ball, a cone, a cylinder and a prism. Cast from a living head and hand they are in `geometry/people/life-casts.js`.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { plasterCast } from 'roamwright/geometry/props/plaster-parts.js';

const into = new GeometryBuilder();
plasterCast(into, { shows: 'head' });
plasterCast(into, { shows: 'solids', seed: 3 }); // set out for a class
```

## A playing card or a tarot card with a sigil on it

`buildCardEmblem` of `geometry/props/card-emblem.js`. Procedural playing, tarot and heraldic card-face geometry. Builds ornate bordered card faces, corner pips, title cartouches, and a central sigil purely from layered coloured triangles with zero external textures or Three.js dependencies. The sigil is drawn by a caller's function through the card's own drawing helpers (see `a few plain heraldic sigils come as presets in {@link CARD_SIGILS`.

```js
import { CARD_SIGILS, buildCardEmblem } from 'roamwright/geometry/props/card-emblem.js';

buildCardEmblem(into, { sigil: CARD_SIGILS.tower, width: 0.07, length: 0.12, thickness: 0.001 }); // into a geometry builder
```

## A ploughed field or a kitchen garden close by, with its ridges

`tilledBed` of `geometry/land/tilled-bed.js`. A tilled bed: low ridges side by side over a piece of ground, planted rows between bare earth, for a field, a garden or what is left of one. It stays to be seen where the plants on it are too small to draw. One surface, laid on the ground. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { tilledBed } from 'roamwright/geometry/land/tilled-bed.js';

tilledBed(new GeometryBuilder(), { x: 0, z: 0, wide: 30, deep: 20, ground: () => 0 });
```

## A point so far along a street and so far to its side, with the height of the ground there

`sidedWay` of `math/plane/sided-way.js`. A street's middle line with the ground's height along it, asked for any point beside it: a lane's, a gutter's, a landing place to its right.

```js
import { sidedWay } from 'roamwright/math/plane/sided-way.js';

const street = sidedWay([[0, 0], [60, 0], [80, 30]], [2, 3.5, 3]);
street.at(20, 2.5); // [20, -2.5, 2.5]: 20 m along it, 2.5 m to its right, and the ground there
```

**Gives back:** `[u, v, height]` so many metres along it and `side` metres to the right of its way, u to the right of v as x is of y; past either end it runs on as its last leg does, at that end's height.

## A pool of still, dark water in a basin or a hollow

`addStillPool` of `rendering/water/still-pool.js`. Still water or another liquid lying flat in a basin, a spring or a hollow: dark and glossy, one mesh, without waves or a mirror.

```js
import { addStillPool } from 'roamwright/rendering/water/still-pool.js';

addStillPool(scene, { x: 4, y: 0.3, z: -2, width: 3.2, depth: 2.4 }); // a round one
addStillPool(scene, { x: 9, y: 0.3, z: -2, width: 3, depth: 5, square: true, material }); // within a kerb, in the page's own water
```

## A pool or a fountain's basin of any outline in a square, a park or a garden, sunk or raised

`roundOutline` of `geometry/ground/basin.js`. A basin of water in a ground: of any outline, sunk under the paving or standing over it, with a rim of stone and a floor. It is given as an area for `layGround` and the sheet of water that lies in it, which `createBasinWater` draws. Worker-safe. (`kerbedPool` is a square one of a house's own stones.)

```js
import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';

const round = basinArea({ points: roundOutline(0, 0, 4), y: 0, rise: 0.45, jets: [{ x: 0, z: 0, high: 2.5 }] }), // a fountain one may sit on
  long = basinArea({ points: [[-9, 8], [9, 8], [9, 11], [-9, 11]], y: 0, rise: 0, depth: 0.25, rim: { width: 0.3 } }), // a still sheet, level with the paving
  deep = basinArea({ points: [[-6, 20], [6, 20], [6, 33], [-6, 33]], y: 0, rise: 0.05, depth: 1.8, full: 0.9, floor: { surface: 'tile', colour: 0x7fc4cf } }); // to swim in
// layGround({ areas: [round.area, long.area, deep.area], ... }), createBasinWater({ basins: [round, long, deep] })
```

**Shown by:** [bilkent/square.js](../../examples/bilkent/square.js), [bilkent/things.js](../../examples/bilkent/things.js).

## A pool, a basin or a fountain's trough in a court or a garden

`kerbedPool` of `geometry/towns/basin-parts.js`. Water kept in a court: a pool with its kerb of dressed stone and its floor of glazed tiles. The water is a sheet of its own, for the page's own material lies on it: the joint `water` says where and how large (`addStillPool`, rendering/water/still-pool.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { kerbedPool } from 'roamwright/geometry/towns/basin-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { water } = kerbedPool(into, { wide: 3.7, deep: 5, high: 0.42, tile: [0x2f6f78, 0x3f8a86, 0xd8cfb4] });
console.log(water.wide, water.deep); // of the sheet to lay at water.at
```

## A porch on piers over a door, or a terrace that stands free of the ground

`layPorch` of `geometry/premises/level-decks.js`. Level slabs in the open beside a house: a porch, which is a roof on piers one walks under, and a deck, which is a way one walks over with a rail or a parapet round it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layDeck, layPorch } from 'roamwright/geometry/premises/level-decks.js';

const faces = new CityFaces();
const porch = layPorch({ outline: [[0, 0], [0, 4], [8, 4], [8, 0]], under: 3.2, piers: { places: [[0.5, 3.5], [7.5, 3.5]] } }),
  deck = layDeck({ outline: [[0, 4], [0, 9], [8, 9], [8, 4]], y: 1.2, rail: {}, open: [[4, 9]] });
for (const made of [porch, deck]) made.build(faces);
```

**Gives back:** `solids`, `build`.

## A portico, a colonnade or a curved screen of columns

`layColonnade` of `geometry/premises/colonnade.js`. A row of columns under a beam along any line, bent as it likes: before the front of a house with a roof back to its wall, or free in a square as a screen. Columns stand one by one or in pairs, and others, slender, may stand at a gap before a door. The beam may project beyond the end columns. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layColonnade } from 'roamwright/geometry/premises/colonnade.js';

const faces = new CityFaces();
const made = layColonnade({ line: [[0, 0], [8, 1], [14, 5]], high: 4.6, every: 4, overhang: 1, pair: 0.85, column: { kind: 'square', broad: 0.55 } });
made.build(faces);
```

**Gives back:** `columns` with their `x`, `z`, `kind` and `broad`.

## A pose of a figure that sits, kneels, rides, hangs or lies

`sitPose` of `motion/walking/body-poses.js`. What a body does that stays where it is, as poses of any skeleton (geometry/bodies/skeleton.js): sit on a seat or on the ground, kneel and tend a fire, ride, hang, turn a crank, go down on the knees and lie fallen. A pose writes the turns of the bones and the root's place; lengths and places are the body's own. The crowd's people and a movement had alone (movement.js) are posed by the same functions.

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { sitPose } from 'roamwright/motion/walking/body-poses.js';

const body = bindBody(skeletonOf({ high: 4 })); // a giant
sitPose(body, 0, 0.5); // breath at rest, looking half to one side
```

## A pot, a jar or a cask of my own shape among a building's parts

`vessel` of `geometry/props/vessel-parts.js`. What pots, cups and barrels are made from: a body thrown or turned from a profile, one of staves and hoops, and a bail to carry it by. Each stands upright with its foot at the joint. Streets are full of them, so a page's first load has it; baskets, handles and corks are in `ware-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { vessel } from 'roamwright/geometry/props/vessel-parts.js';

const into = new GeometryBuilder();
vessel(into, { wide: 0.3, high: 0.4 });
const pot = into.build();
```

## A pot, a tankard or a carved cup

`revolveProfile` of `geometry/shapes/lathed-vessel.js`. Build revolved vessels, hooped stave tankards, curved handles, and carved tabletop pieces for a geometry builder.

```js
import { GeometryBuilder } from 'roamwright';
import { revolveProfile } from 'roamwright/geometry/shapes/lathed-vessel.js';

const pottery = new GeometryBuilder();
revolveProfile(pottery, [[0, 0], [0.08, 0], [0.12, 0.14], [0.07, 0.26], [0.09, 0.3]], {
  wallThickness: 0.012,
  color: [0.52, 0.34, 0.22],
});
```

## A pouch or a satchel at a belt

`pouch` of `geometry/people/bag-parts.js`. What hangs from a belt: a pouch, and a satchel with its flap and buckle. Each hangs from the joint it is given, its front along +z.

```js
import { GeometryBuilder } from 'roamwright';
import { pouch } from 'roamwright/geometry/people/bag-parts.js';

pouch(new GeometryBuilder(), { colour: 0x7a4a2a, form: [0.14, 0.12, 0.05] });
```

**Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## A prayer room or a hall of assembly: a rowed carpet, a niche, steps to speak from

`rowedCarpet` of `geometry/props/devotion-parts.js`. What a hall of prayer or of assembly is fitted with: a carpet woven in rows, one for each line of people, a niche in the wall that all look towards, high steps to speak from.

```js
import { rowedCarpet, speakingSteps, wallNiche } from 'roamwright/geometry/props/devotion-parts.js';

rowedCarpet(into, { wide: 12, deep: 9.6, each: 1.2, places: 0.6 }); // rows with a place woven for each who stands there
rowedCarpet(into, { wide: 2, deep: 8, each: 8, places: 0, border: 0.18 }); // a runner down a corridor
wallNiche(into, { wide: 1.1, high: 2.5, arch: 'pointed' });
wallNiche(into, { wide: 0.6, high: 1.2, up: 0.9, arch: 'round', of: 'stone' }); // for a statue or a lamp
wallNiche(into, { wide: 1.3, high: 3, tiers: 5, taper: 0.12 }); // a head of small cells, tier over tier, in a surround that narrows upwards
speakingSteps(into, { steps: 7 });
speakingSteps(into, { steps: 12, canopy: 2.1, cap: 'dome', gate: 2.2, figure: 0xc9a05c }); // the tall steps of a great hall, roofed and carved
```

## A print shop's machines: etching press, screen printing table, drying rack, plotter, laser cutter

`etchingPress` of `geometry/props/print-parts.js`. What prints are pulled with: a press with its great wheel, bed and felts, a table with a screen on hinges, a rack of wire shelves where wet sheets dry, a printer as wide as a drawing, a cutter that works by light under its lid, and the enlarger of a dark room.

```js
import { dryingRack, etchingPress, laserCutter, screenTable, widePrinter } from 'roamwright/geometry/props/print-parts.js';

etchingPress(into, { wide: 0.7, bed: 1.4 });
screenTable(into, { open: 0.7, ink: 0xb3352a }); // its frame up, a sheet under it
dryingRack(into, { shelves: 24, full: 0.6 });
```

## A prisoner grown into a wall, a statue that struggles out of the stone, or a beast held by roots

`heldCaptive` of `geometry/props/held-captive.js`. Somebody or something taken into a wall and held there: a gaunt body straining out of it at the waist, its head bowed or thrown back, a man's or a beast's, horned or not, arms that claw at the air, and what holds it wound over its breast and throat.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { heldCaptive } from 'roamwright/geometry/props/held-captive.js';

heldCaptive(into, { at: standing(0, 0, 0.4), size: 2.1, seed: 9 });
```

## A prisoner's irons, or some of them

`shackles` of `geometry/people/shackles.js`. The irons a prisoner wears: a strap round the waist, cuffs on wrists and ankles, and a press that holds the jaw shut.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { shackles } from 'roamwright/geometry/people/shackles.js';

const into = new GeometryBuilder();
shackles(into, { ankles: false, iron: 0x7a4a2c }); // on a person at rest
```

## A profile with a natural nose, lips and chin, of one's own

`toProfile` of `geometry/people/face-profile.js`. The line of a face seen from the side, in measures: how far forehead, brow, root and tip of the nose, lips and chin stand before or behind the foot of the nose, for a man, a woman and a child, with what people differ by. `toProfile` gives a head's traits (head-traits.js) those of one person and leaves the measures it has from before (face-measures.js) as they are.

```js
import { toProfile } from 'roamwright/geometry/people/face-profile.js';
import { headWarp } from 'roamwright/geometry/people/head-traits.js';

const plain = toProfile({}, 'men'), // the middle one
  fleeing = toProfile({}, 'women', { told: { chin: -9, forehead: -18 } }), // a chin that flees, under a forehead that does
  snub = toProfile({}, 'children', { told: { tipUp: 13 } });
[plain, fleeing, snub].map(traits => headWarp(traits)([0, -105, 95], [0, 0, 0])); // where each has the chin
```

**Gives back:** The same traits.

## A puddle, or something spilt on the ground

`puddle` of `geometry/props/puddle-parts.js`. Something wet that lies on the ground: rain in a hollow, spilt oil, blood, what thaws out of a carcass. Its edge is ragged and it stands no higher than a finger.

```js
import { GeometryBuilder } from 'roamwright';
import { puddle } from 'roamwright/geometry/props/puddle-parts.js';

const into = { cloth: new GeometryBuilder() };
puddle(into, { wide: 2.4, deep: 1.5, wet: 0x1f1714, rim: 0x3a2a20 });
```

## A punt or a flat boat drawn up on a bank, or afloat on still water

`flatBoat` of `geometry/props/flat-boat.js`. A flat-bottomed boat of planks, as anybody can nail one together for a lake or a marsh: a punt, a scow, a duck boat. Its bottom rises to a square end at either side of a flat middle, its sides lean out, and a few boards across it are what one sits on.

```js
import { GeometryBuilder } from 'roamwright';
import { flatBoat } from 'roamwright/geometry/props/flat-boat.js';

flatBoat(new GeometryBuilder(), { long: 5, wide: 1.5, seats: 3 }); // its bottom at the origin, its bow to +z; the thing `punt` is one
```

## A quality change with cancellation and a time limit

`createLevelChange` of `rendering/picture/level-change.js`. Keeps drawing at the current quality while the next level’s programs link. A newer request cancels the pending one. If linking fails or takes too long, the current level stays in use. The timeout can run only when the page’s thread is free.

```js
import { createLevelPrograms } from 'roamwright/rendering/loading/level-programs.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';
import { createLevelChange } from 'roamwright/rendering/picture/level-change.js';

const warmup = createShaderWarmup({ renderer, scene, camera });
const change = createLevelChange({
  isAnother: (from, to) => from.post !== to.post,
  link: createLevelPrograms({ warmup, scene, camera, sun }),
  draw: (figures, told) => console.log(told.name),
  onGivenUp: told => console.log(`still at ${told.name}`),
});
change.to({ post: true }, { name: 'medium' }); // the first level is drawn at once
change.to({ post: false }, { name: 'low' }); // wait for the new programs
change.now({ post: true }, { name: 'medium' }); // cancel the change and draw immediately
```

**Gives back:** `to` changes when all is ready, and a newer change takes the place of one that waits; `now` changes at once, whatever it costs.

## A quay, a stone jetty with bollards, a river bank with a walk on piles, a town's stone bridge, a bridge on piers over a moat

`quayFront` of `geometry/towns/waterside-parts.js`. The stonework along a harbour or a river in a town, as parts: a quay's front with its coping and fenders, a jetty with mooring posts, a bank built up in brick with a walk of planks on piles before it, a bridge of one flat arch or on piers. Each has its joint on what people walk on and goes down from there into the water, its front to +z, and is built into a house's site (`houseKit.site`). A whole harbour from a line of data is `createHarbourKit` (harbour-kit.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { embankment, flatBridge, pierBridge, quayFront, stoneJetty } from 'roamwright/geometry/towns/waterside-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
quayFront(into, { long: 60, open: [[26, 34]] }); // no facing where the jetty meets it
stoneJetty(into, { long: 40, wide: 7 });
flatBridge(into, { aside: -55, ahead: 14, turn: Math.PI / 2, long: 28, span: 20 });
pierBridge(into, { aside: 40, up: 6, long: 30, climbs: 1.5, piers: [-6, 6] }); // over a dry moat
embankment(into, { line: [[-60, 0], [-50, 1], [-40, 0], [-30, 0]] });
```

## A queue, or people at a stall

`waitingLine` of `geometry/towns/who-waits.js`. Who stands waiting in a street: a queue along a line, where some talk to the next and some look at their phones; the one who sells at a cart and those who buy. Places for `fillCityStreets` (`seats` of its walkers). Worker-safe.

```js
import { atCart, waitingLine } from 'roamwright/geometry/towns/who-waits.js';

const staying = [
  ...waitingLine([[0, 0], [0, 12], [2, 12], [2, 0]]), // before a ticket booth at 0, 0, once round
  ...waitingLine([[20, 0], [20, 3], [24, 7]], { count: 9, pairs: 0.4, wander: 0.5, thins: 0.6 }), // at a kiosk nobody has put ropes before
  ...atCart({ x: 8, z: 3, yaw: 0.4 }),
];
```

**Gives back:** The first first. Of a queue that thins the last are only there when the day is full (`home`). **Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js), [times-square/crowd.js](../../examples/times-square/crowd.js).

## A quiver with arrows in it, leaning on a rock, on a peg or on a back

`quiver` of `geometry/props/quiver-part.js`. A quiver: a case of leather bound at its mouth and its foot, its strap down one side, and the arrows in it with their feathers out.

```js
import { GeometryBuilder } from 'roamwright';
import { quiver } from 'roamwright/geometry/props/quiver-part.js';

quiver(new GeometryBuilder(), { arrows: 12, feather: 0x8f3a2a });
```

## A rack for arms or cloaks against a wall, a post to strike at; armour that was taken off

`armsFrame` of `geometry/props/arms-parts.js`. What an armoury and a practice yard are put together from: a frame with rails and pegs against a wall and a post to strike at. What hangs on the pegs is `hungTool` (hung-tools.js). And armour that lies about: a breastplate and a shoulder piece.

```js
import { armsFrame, cuirass, practicePost } from 'roamwright/geometry/props/arms-parts.js';
import { standing } from 'roamwright/geometry/props/craft.js';

armsFrame(into, { wide: 2.4, count: 6 });
practicePost(into, { at: standing(4, 0, 0) });
cuirass(into, { at: standing(2, 0, 0), straps: 2 }); // on its back, its straps loose
```

## A radiator, a hose cabinet, an alarm, a socket, a switch or a room's plate for a wall

`radiatorBody` of `geometry/props/wall-fittings.js`. What is fixed to the walls of a corridor or a room of today: radiators, cases with a door for a hose or first aid, small boxes with a button, sockets or switches, and the plate with a room's number.

```js
import { GeometryBuilder } from 'roamwright';
import { radiatorBody, wallCase } from 'roamwright/geometry/props/wall-fittings.js';

radiatorBody(new GeometryBuilder(), { wide: 1.4, high: 0.6 });
wallCase(new GeometryBuilder(), { color: 0xb3261e, holds: 'hose', open: 1.2 });
```

## A rail of clothes, a mannequin in a shop's window

`clothesRail` of `geometry/props/clothes-parts.js`. What clothes are sold from: a rail on feet or along a wall, with room under it for what hangs there, and a figure that wears them in the window. Each stands at its joint, x along it.

```js
import { clothesRail, dressForm } from 'roamwright/geometry/props/clothes-parts.js';
import { shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';

const { hung } = clothesRail(into, { wide: 1.6 });
for (const side of hung) shelfGoods(into, { at: side.at, fits: side, goods: 'hung' });
dressForm(into, { coat: 0x7a2a3a });
```

## A ramp beside the steps to a door

`layRamp` of `geometry/ground/outdoor-ramp.js`. A ramp in the open: up to a door for a wheelchair or a cart, with low walls or a rail at its sides. It answers as a flight of steps does (`outdoor-flight.js`), so `layGround` takes it among its `flights`, where it says `isRamp`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layRamp } from 'roamwright/geometry/ground/outdoor-ramp.js';

const faces = new CityFaces();
layRamp({ from: [5, 1.3], to: [1.2, 1.3], y0: -0.22, y1: 0, width: 1.5, rail: { at: [1] } }).build(faces);
```

**Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## A ramp of heaped earth down from a height, a landslide one can walk

`slumpedRampRows` of `geometry/land/slumped-ramp.js`. A ramp of earth as slides and feet leave it: heaped over the ground it runs down, coming to its height from under the brow it leans on, its edges and its toe ragged where they slump into the bed.

```js
import { createNoise } from 'roamwright';
import { slumpedRampRows } from 'roamwright/geometry/land/slumped-ramp.js';

const ground = x => Math.max(0, 12 - x * 0.2);
const rows = slumpedRampRows({ from: [0, 0], to: [70, 0], wide: [10, 24], level: [12, 0], ground, noise: createNoise(7).vnoise });
```

## A renderer, a scene and a camera to begin a world with

`createRenderContext` of `rendering/gpu/context.js`. Create the Three.js renderer, scenes and camera used by a Roamwright world, and define the default Three.js visibility layer numbers shared across rendering passes.

```js
import { createRenderContext } from 'roamwright/rendering/gpu/context.js';

const { renderer, scene, camera } = createRenderContext(document.querySelector('canvas'));
```

**Gives back:** The renderer, main scene, camera, world group and a separate scene for effects. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js), [stage.js](../../examples/stage.js).

## A ring of light over a table or a hall, or a wheel of candles

`hangingHoop` of `geometry/props/hoop-parts.js`. A hoop that hangs level by its cords: of loose strips wound round each other with light between them, of one plain band, or of a timber rim that candles stand on. It hangs at its joint, on the ceiling, y up.

```js
import { GeometryBuilder } from 'roamwright';
import { hangingHoop } from 'roamwright/geometry/props/hoop-parts.js';

hangingHoop(new GeometryBuilder(), { wide: 1.6, drop: 2.2, strips: 16 });
```

## A ring of stones round a fire's ash, or a felled log to sit on

`stoneHearth` of `geometry/props/hearth-parts.js`. What a fire on open ground is made from: a ring of stones round its ash and embers, and a felled log to sit on beside it. The legs, the pot and the chain over it are parts of light-parts.js and vessel-parts.js.

```js
import { stoneHearth, trunk } from 'roamwright/geometry/props/hearth-parts.js';
import { standing } from 'roamwright/geometry/props/craft.js';

// a camp's fire at [4, 7] on `groundAt`, and a charred log beside it, in a kit of builders
stoneHearth(kit, { at: standing(4, groundAt(4, 7), 7) });
trunk(kit, { at: standing(5.4, groundAt(5.4, 7), 7, 1.2), long: 1.8, bark: 0x1e1a17 });
```

## A ring to chain somebody to, to moor a boat or tie a horse

`ringBolt` of `geometry/props/ring-bolt.js`. An iron ring on an eye that is let into stone or wood: what a prisoner, a boat, a bull or a hawser is made fast to, on a wall's top, on a quay, in a stable's floor. Its eye stands at the joint, and the ring has fallen over to one side; hung from a wall it is turned to look out of it.

```js
import { GeometryBuilder } from 'roamwright';
import { ringBolt } from 'roamwright/geometry/props/ring-bolt.js';

ringBolt(new GeometryBuilder(), { wide: 0.45, thick: 0.08, plate: 0.3 });
```

## A river along a line

`streamGeometry` of `geometry/land/stream.js`. Build river ribbons from a centreline, a water level and a sampled bed.

```js
import { streamGeometry } from 'roamwright/geometry/land/stream.js';

const channel = [[0, 0], [1, 8], [3, 16]];
const water = streamGeometry(channel, 4, t => 3 - t, [2.4, 1.8, 1.2]);
// Pass water to a mesh using the stream material, then dispose it on removal.
water.dispose();
```

**Gives back:** An owned BufferGeometry with position, flow, current and bank attributes for the stream material.

## A river that goes on past the edge of the ground it was drawn for

`runRiverOn` of `geometry/land/river-run.js`. A river's line carried on past the ground it was drawn for. A land draws a river to its edge; the country past that edge goes on (`land-edge.js`), and so does the river: upstream to a source in rising ground, downstream to the sea or out of sight, in bends as wide as its water makes them, its level following the ground.

```js
import { runRiverOn } from 'roamwright/geometry/land/river-run.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const river = {
    id: 'beck',
    width: 12,
    pts: [
      [0, 0],
      [300, 40],
    ],
    level: [40, 30],
  },
  mouth = { metres: 900, toward: [1, 0] },
  long = runRiverOn(river, { mouth, ground: () => 20, sea: 0, vnoise: createNoise(7).vnoise });
```

**Gives back:** The longer river: its levels are marks along its `line`, `own` is the stretch of it (fractions of its length) that was drawn, whose water, width and `dryBank` stay as they were, and with a run from its mouth that does not come to the sea it `dies` on dry land.

## A river's banks kept fine from further off than the open country

`heldAlong` of `geometry/land/held-lines.js`. Keeps the ground along a line (a river's banks) in a fine mesh further from the eye than the open country round it.

```js
import { heldAlong } from 'roamwright/geometry/land/held-lines.js';

const held = heldAlong(
  [
    [0, 0],
    [400, 60],
    [900, 40],
  ],
  { reach: 40 },
); // `held` of `terrainChunks`
```

## A road's bank and ditches with sides that hold, where the land's mesh is too coarse

`createDitchedGround` of `geometry/land/land-ditches.js`. The ground of a banked road with ditches, laid finer than the land's mesh. A heightfield with a point every few metres cannot hold a ditch and the dyke beyond it, a few metres each: its triangles stand over the ditch's floor and cut its sides into a zigzag. So beside such a road the ground is laid again as its earthworks are shaped (`land-earthworks.js`), a row every few metres along it and a column every metre or less across, from the road's middle out over the plain, and the land's mesh is drawn lower wherever it lies under that ground (`which `terrainChunks` asks), so that none of it shows through. Over the plain at its edges the finer ground lies a little over the mesh, and tucks under it at the very edge. What stands or walks on the ground stands on the finer ground ({@link DitchedGround.relief`).

```js
import { createDitchedGround } from 'roamwright/geometry/land/land-ditches.js';
import { createEarthworks } from 'roamwright/geometry/land/land-earthworks.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { fbm, vnoise } = createNoise(7),
  earthworks = createEarthworks({ fbm, vnoise }),
  ditched = createDitchedGround({ earthworks });
```

## A rock, a boulder or a cave of my own shape in the same layered stone as the cliffs

`createBeddedMesh` of `rendering/land/bedded-mesh.js`. A rock of any shape drawn in layered stone, as `createStrataMaterial` draws a land's cliffs: each of its corners is told which bed it is in by its place, so that a ledge, a boulder as large as a house or the skin of a cave shows the same beds as the face behind it.

```js
import * as THREE from 'three';
import { createBeddedMesh } from 'roamwright/rendering/land/bedded-mesh.js';
import { createStrataMaterial } from 'roamwright/rendering/land/strata-material.js';

const strata = createStrataMaterial({ texture: rock, palette }),
  boulder = new THREE.IcosahedronGeometry(6, 4);
scene.add(createBeddedMesh(boulder, strata, (x, y, z) => ({ bed: 0.45 * (y + 0.05 * x), tone: 0.5, clear: (y + 6) / 3 })));
```

## A rod: a haft, a pipe, a stem, round or flat, thick or thin along its length

`rod` of `geometry/shapes/rod.js`. A rod of rings along a part's own way out: a haft, a hilt, a blade, a pipe's stem.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { rod } from 'roamwright/geometry/shapes/rod.js';

const into = new GeometryBuilder();
rod(into, {}, [[0, 0.02, 0.02, [0.4, 0.3, 0.2]], [0.6, 0.012, 0.012, [0.4, 0.3, 0.2]]]);
```

**Shown by:** [scenes-movement.js](../../examples/scenes-movement.js), [scenes.js](../../examples/scenes.js).

## A roof of boards over an open shed or a hall with no ceiling, its rafters seen from within

`beamRoof` of `geometry/towns/shed-parts.js`. The roof of a shed, a smithy, a barn or a hall that is open to its rafters: two slopes of boards on their beams, seen from beneath as well as from above. It runs along its joint's front, its springing at the joint's height, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { beamRoof } from 'roamwright/geometry/towns/shed-parts.js';
import { post } from 'roamwright/geometry/towns/woodwork-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
post(into, { aside: 4, pair: true, row: 3, gap: 4, rowAlong: 'ahead', wide: 0.4, high: 3.6, sunk: 0.4 });
beamRoof(into, { up: 3.6, wide: 8, deep: 8, rise: 2.4, rafters: 5, ties: 3, boards: 7 });
```

## A roof over a door or an entrance: a flat, folded, arched or glass canopy, on posts or hung from the wall

`entranceCanopy` of `geometry/props/canopy-parts.js`. The roof over an entrance: a slab, a slope, folded concrete, a barrel or the quarter-round of an awning, of any stuff or of glass on ribs, held by posts, by rods from the wall or by nothing to be seen, with lamps in its underside and a face for the name of the house.

```js
import { entranceCanopy } from 'roamwright/geometry/props/canopy-parts.js';

const { face, lamps } = entranceCanopy(into, { wide: 7, deep: 3, high: 3.1, posts: 3, shape: 'folded', of: 'stone' });
entranceCanopy(into, { wide: 2.2, deep: 1.1, shape: 'sloped', held: 'rods', glazed: true }); // a pane over a side door
entranceCanopy(into, { wide: 2.4, deep: 1.6, high: 2.2, shape: 'sloped', rise: 0.6, of: 'wood', color: 0x5a4330, posts: 2, post: 'square', broad: 0.14, thick: 0.06 }); // a farmhouse porch
```

## A roof whose tiles are seen one by one, whole or with a hole in it

`tiledSlope` of `geometry/towns/tiled-slope.js`. One slope of a roof, tile by tile: courses of tiles, slates or shingles that lie one over another, a hole blown or fallen through them, and what of them is strewn about it. For a roof that is seen from close by or stood upon; a street's roofs have their tiles in the picture on them (`gableRoof`).

```js
import { GeometryBuilder } from 'roamwright';
import { tiledSlope } from 'roamwright/geometry/towns/tiled-slope.js';

const roof = new GeometryBuilder();
// two slopes of a ridge 2.4 m over eaves 8 m apart, the one torn open
tiledSlope(roof, { ahead: 4, wide: 9, long: 4.66, pitch: 0.54, hole: { x: 1, up: 2.6, wide: 2, long: 1.6 } });
tiledSlope(roof, { ahead: -4, turn: Math.PI, wide: 9, long: 4.66, pitch: 0.54 });
```

## A roof, a floor or a bridge that gives way under someone

`createBreakingFloor` of `rendering/props/breaking-floor.js`. A floor or a flat roof that opens along a fissure and goes down into what is under it: it sags, and the pieces nearest the fissure fall first.

```js
import * as THREE from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBreakingFloor } from 'roamwright/rendering/props/breaking-floor.js';

const { group, update } = createBreakingFloor({
  x: [-2, 2],
  z: [-3, 3],
  drop: 2.4,
  material: new THREE.MeshStandardMaterial({ vertexColors: true }),
  random: mulberry32(8),
  piece: (builder, wide, deep) => builder.box(0, -0.2, 0, wide, 0.2, deep, [0.4, 0.34, 0.28]),
});
scene.add(group);
update(seconds); // from when it begins to give way
```

**Gives back:** The floor, and what puts its pieces where they are so long after it began to go.

## A room or a cavern in living rock, with ways out of it, and what of it stops a visitor

`rockChamber` of `geometry/land/rock-chamber.js`. A chamber in living rock: four walls with the ways out of them, a floor worn by feet and a roof that hangs, each as rough as rock breaks. Several that share a side make a hold under the ground, and `hewnPassage` (room-hewn.js) runs from one's way out to the next one's. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { rockChamber } from 'roamwright/geometry/land/rock-chamber.js';

const rock = new GeometryBuilder();
// a hall 20 m long with an arched way to the east, and the water-worn cave it opens on
const { solids } = rockChamber(rock, {
  ...{ x0: -20, x1: 0, z0: -4, z1: 4, floor: 3, high: 5 },
  ways: [{ side: 'east', from: -2, to: 2, high: 3 }],
});
rockChamber(rock, {
  ...{ x0: 0, x1: 40, z0: -20, z1: 20, floor: 3, high: 14, damp: { to: 6, color: 0x2a3026 } },
  ways: [{ side: 'west', from: -2, to: 2, high: 3 }],
});
```

**Gives back:** What stops a visitor: its walls, not its ways.

## A rope that hangs between two places, or lies coiled down

`hangRope` of `geometry/ships/ship-ropes.js`. Round things swept along a line, for the ship kit: masts and yards that taper, ropes that hang by their own weight between the two places they are made fast, line coiled down on a deck or hung in a coil on a pin, a sail bundled along its yard, casks. Plain arrays, for workers and the page alike.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { coilDown, hangRope } from 'roamwright/geometry/ships/ship-ropes.js';

const line = new GeometryBuilder();
hangRope(line, [0, 3, 0], [6, 2, 0], { radius: 0.02, colour: [0.25, 0.19, 0.1], slack: 0.05 });
coilDown(line, [6.4, 0, 0], { radius: 0.3, rope: 0.02, turns: 4, colour: [0.25, 0.19, 0.1] });
```

## A rope, a line for washing or pennants, a coil, a net

`rope` of `geometry/props/rope-parts.js`. Rope: a line from one place to another that sags by its own weight, one that hangs with its end tied, a coil of it, guy ropes let go, and netting, hung or heaped. Hemp by default, in any colour and thickness: a thread, a cable, a creeper. The wind takes what is slack of it, as it does cloth.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { hanging, pole } from 'roamwright/geometry/props/hanging-parts.js';
import { rope } from 'roamwright/geometry/props/rope-parts.js';

const left = pole(into, { at: standing(-3, 0, 0), high: 2.4 }), right = pole(into, { at: standing(3, 0, 0), high: 2.4 });
const { hangs } = rope(into, { at: left.top.at, joins: right.top, sag: 0.3, hangs: 6 });
for (const fits of hangs) hanging(into, { at: fits.at, fits, wide: 0.5, long: 0.8 });
```

## A round hall: tiers of seats about a floor, and a cone of a roof with a smoke hole

`staveCone` of `geometry/towns/round-hall-parts.js`. A round hall for a gathering: the cone of its roof in overlapping courses with the smoke hole left open, and the tiers people sit on round its floor. Each stands on its joint, the middle of the hall, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { seatTiers, staveCone } from 'roamwright/geometry/towns/round-hall-parts.js';
import { post } from 'roamwright/geometry/towns/woodwork-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
seatTiers(into, { rings: [5, 7, 9, 11], rise: 0.45 }); // three tiers round a floor 10 m across
post(into, { ring: 24, ahead: 11, high: 6, wide: 0.6, round: true });
staveCone(into, { up: 6, wide: 24, hole: 2.4, pitch: 0.6 });
```

## A round roof for a barn or a boathouse, a net of strands and stones under a vault

`barrelRoof` of `geometry/towns/vault-parts.js`. Curved roofs: the round roof of a barn or a boathouse with its ribs, closed at both ends; and a net of gilt strands with a stone at each crossing, hung under a vault. Each runs along its joint's front, its springing at the joint's height, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { hollowWalls } from 'roamwright/geometry/towns/stonework-parts.js';
import { barrelRoof, vaultNet } from 'roamwright/geometry/towns/vault-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { top } = hollowWalls(into, { wide: 14, deep: 20, high: 5, doorWide: 4, doorHigh: 3.6 });
barrelRoof(into, { at: top.at, fits: top, rise: 5, ribs: 6 });
vaultNet(into, { ahead: 30, wide: 10, rise: 3, long: 24 });
```

## A round tent of hides, a wigwam or a bender, whole, burnt or fallen in

`hoopTent` of `geometry/props/hoop-tent.js`. A round tent of hides on bent poles, as people build who carry it on their backs: poles stuck in the ground in a ring, bent in at the shoulder and tied together at the crown, and hides hung between them, open at the front. One that has been burnt and thrown down shows its poles.

```js
import { GeometryBuilder } from 'roamwright';
import { hoopTent } from 'roamwright/geometry/props/hoop-tent.js';

const into = new GeometryBuilder();
hoopTent(into, { wide: 3.9, high: 2.5 });
hoopTent(into, { wide: 3.9, high: 2.5, burnt: 0.45, gone: 0.3, fallen: 0.8, seed: 3 });
```

## A round tower of stone that is seen from close by, or climbed past, whole or fallen in

`coursedTower` of `geometry/towns/coursed-tower.js`. A round tower laid block by block, for one that is seen from near: courses of dressed stone on a dark core, drawing in as they rise, some of them weathered back; string courses, slits winding up it, corbels under its head, a parapet, and a low dome inside that. Told `broken` it is a ruin: hollow, open to the sky, one side of it come down. `roundTower` (masonry-parts.js) is the same from afar, smooth and far lighter. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coursedTower } from 'roamwright/geometry/towns/coursed-tower.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { top } = coursedTower(into, { wide: 6.6, high: 27, strings: [0.33, 0.67], slits: 7, dome: 2.4, stone: 0xcfc3a4 });
coursedTower(into, { aside: 14, wide: 10, high: 8, course: 0.9, blocks: 14, deep: 1.3, broken: 0.8, brokenTo: 0.6 }); // of rough blocks, long fallen in
```

## A round wall of logs, a ring of boulders or a roof of turf

`boulderRing` of `geometry/towns/turf-parts.js`. The parts of a round house under turf: a ring of boulders laid dry, walls of logs with a door of planks, and a thick roof of sod with a hole at its crown for the smoke. Parts of a house as those of house-parts.js; the way in, to +z, breaks the stone and the timber. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { boulderRing, logRing, turfRoof } from 'roamwright/geometry/towns/turf-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { floor } = boulderRing(into, { wide: 7 });
const { eaves } = logRing(into, { at: floor.at, fits: floor, high: 2.8, wall: 0x7a6248 });
turfRoof(into, { at: eaves.at, fits: eaves, rise: 2.4, roof: 0x5a6b3c });
```

## A row of folding seats, for a lecture hall, a theatre, a cinema or a stand; the long desk before one

`tipSeats` of `geometry/props/hall-seat-parts.js`. What an audience sits in: a row of seats that tip up, bolted to the floor, and the long desk before them. Both run along a straight row or a bent one, so they stand on the joints of `raisedRows` with nothing told.

```js
import { rowDesk, tipSeats } from 'roamwright/geometry/props/hall-seat-parts.js';

const { seats } = tipSeats(into, { wide: 6, filled: 'padded', cloth: 0x7a2430, arms: true, tipped: 0.4 }); // a cinema's, some of them up
tipSeats(into, { wide: 3, high: 0.5, tall: 0.75, tipped: 1, foot: 'none', wood: 0x3d2718 }); // choir stalls, hung from the wall behind
rowDesk(into, { wide: 6 }); // a lecture hall's, with a skirt before the knees
rowDesk(into, { wide: 3, front: 'open', slope: 0.3, high: 1, wood: 0x3d2718 }); // a lectern as long as a pew
```

## A rubbish tip, a broken wheel, a path of flagstones, an old road's broken paving, a kerb round a lawn, a street's cobbles or a burial mound beside a house

`kerbStones` of `geometry/towns/rough-parts.js`. What lies about where nobody clears up, and what has stood too long: spoil tipped over a hollow, the wheel of a broken cart, stones laid for a path or round a lawn, a street's cobbles, a mound of clay over a grave, a dead tree's limbs. Each is a part of a recipe, and those that lie on the ground follow it. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { cartWheel, flagPath, graveMound, heavedPaving, kerbStones, spoil } from 'roamwright/geometry/towns/rough-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
spoil(into, { wide: 9, deep: 7, count: 60, onGround: true });
cartWheel(into, { aside: 2, up: 0.2, wide: 1.1, spokes: 9 });
flagPath(into, { points: [[0, 4], [1, 9], [4, 12]], wide: 1.6 });
heavedPaving(into, { ahead: 24, lanes: 4, drifts: 0.3 }); // an old road, half under sand
graveMound(into, { ahead: -6, wide: 4.6, limb: 4 });
kerbStones(into, { ahead: 20, points: [[-6, -4], [6, -4], [6, 4], [-6, 4]], gaps: [[0, -4, 2.4]] }); // round a lawn, a walk into it
```

## A rug, a cloth over a table, clothes let fall, straw or a sack

`heapedCloth` of `geometry/props/cloth-parts.js`. Cloth that is a thing by itself: a rug, lengths of it folded, clothes let fall or heaped, the cloth of a table, and a sack of grain. Each lies at its joint, its breadth along x.

```js
import { GeometryBuilder } from 'roamwright';
import { heapedCloth } from 'roamwright/geometry/props/cloth-parts.js';

heapedCloth(new GeometryBuilder(), { wide: 0.9, deep: 0.6, high: 0.18, cloth: 0x4a5a6b });
```

## A saddle of shell or horn for a mount of my own

`shellPad` of `geometry/animals/shell-saddle.js`. Seats of shell for riders on a beast's back: a pad with rolls before and behind the seat, and a cowl of ribs drawn round behind a rider's hips.

```js
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';
import { shellCowl, shellPad } from 'roamwright/geometry/animals/shell-saddle.js';

const builder = new HideBuilder(),
  hues = { colour: 0x34271c, rim: 0x5a4430 };
shellPad(builder, { at: [0, 0.54, 0.4], long: 0.36, wide: 0.33, ...hues });
shellCowl(builder, { at: [0, 0.42, -0.1], ...hues });
```

## A scarecrow or an effigy on its stake, or a field of bound figures seen from far off

`raggedFigure` of `geometry/props/ragged-figure.js`. A small figure in rags with its arms up and out and its legs apart, looking to +z: a scarecrow on its stake, an effigy, somebody bound, for a field of them seen from far off. It has no face and little shape; near ones are rounded.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { raggedFigure } from 'roamwright/geometry/props/ragged-figure.js';

raggedFigure(into, { at: standing(4, 1.3, 0), size: 0.9 });
```

## A scorpion near the camera that walks and stings

`createScorpionActing` of `motion/acting/scorpion-acting.js`. A scorpion on its own skeleton (rendering/animals/scorpion-figure.js), or two locked together, as one of a film's cast: its legs step as far as it has gone, and in the pose `strike` its tail comes over.

```js
import { createScorpionActing } from 'roamwright/motion/acting/scorpion-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { scorpion: createScorpionActing() } });
```

**Gives back:** `motion`, `place`.

## A screen, a keyboard, a laptop, a telephone, a projector and its sheet, for an office, a school, a shop or a control room

`flatScreen` of `geometry/props/screen-parts.js`. Screens and what is typed on: a flat screen on a foot, on a wall or on an arm, a keyboard, a mouse, a computer that opens, its case, a telephone, a projector under a ceiling and the sheet it throws its picture on. A lit screen shows a page, lines of code, a chart or a picture of plain blocks, which no two have alike; it glows by itself, and lights nothing.

```js
import { GeometryBuilder } from 'roamwright';
import { flatScreen } from 'roamwright/geometry/props/screen-parts.js';

flatScreen(new GeometryBuilder(), { wide: 1.4, high: 0.8, foot: 'wall', shows: 'chart', seed: 4 }); // on a wall, its middle at the joint
```

## A sea serpent, a giant worm or a centipede as long as a ship, whose body follows the way its head has gone

`createTrailingBeast` of `rendering/animals/trailing-beast.js`. A great beast of many segments that follows its own head: wherever the head is moved, each segment lies where the head was when it had come that much less far, so it winds after it through the water, over the ground or in the air, and slides under after it; where the head has not yet been, the body lies straight behind. Over that its back rises and falls in humps that run down its length, it winds from side to side, its limbs row in waves, and its head does what its mood has it do: it tosses, rears, gapes and snaps.

```js
import { BoxGeometry, Float32BufferAttribute, Group, MeshStandardMaterial, Uint16BufferAttribute } from 'three';
import { createTrailingBeast } from 'roamwright/rendering/animals/trailing-beast.js';

// a skin whose corners hang on the bones: 0 the head, 1 the jaw, then a bone for each segment, then each limb's two
const skin = new BoxGeometry(2, 1, 12).translate(0, 0, -6),
  { count } = skin.attributes.position;
skin.setAttribute('skinIndex', new Uint16BufferAttribute(new Uint16Array(count * 4).fill(2), 4));
skin.setAttribute('skinWeight', new Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
const worm = new Group(),
  { update } = createTrailingBeast(worm, skin, new MeshStandardMaterial(), { head: 4, hinge: 1, middles: [-3, -5, -7], rides: [0, 0, 0] });
worm.position.set(10, 0, 40);
update(1 / 60, 0);
```

**Gives back:** `update` is called each frame while it is shown, `hide` once when it is not: it forgets the way it came.

## A sea, a lake or a river as a mirror is told of it

`sampleLake` of `rendering/mirrors/planar-water-bodies.js`. The shapes of water a planar reflection is offered (`createPlanarReflection`'s `registerWater`): where a body of water lies, sampled as the points weighed for its share of the view and the cells the mirror is drawn over. A world gives each body's outline (a height grid, a sea's test, a lake's ellipse, a river's line, a rectangle, or the water sheets of a space) and adds its own tuning (id, uniforms, materials, fades and priorities) to what these return.

```js
import { sampleLake } from 'roamwright/rendering/mirrors/planar-water-bodies.js';

const pond = sampleLake({ x: 0, z: 0, rx: 60, rz: 40, level: 4 }, (x, z) => 4 - 3 * (1 - Math.hypot(x / 60, z / 40)));
```

**Gives back:** `{ bounds, samplePoints, patchArea, waterCells, cellSize, cameraInside }`, or null where it is dry.

## A sea, a lake or a stream one can see into

`createWaterMaterials` of `rendering/water/water-material.js`. Shader materials and vertex attributes for open water and flowing streams.

```js
import * as THREE from 'three';
import { seaParameters } from 'roamwright/rendering/water/sea-shaders.js';
import { createWakes } from 'roamwright/rendering/water/wakes.js';
import { createWaterMaterials } from 'roamwright/rendering/water/water-material.js';

const walls = seaParameters({ moleCount: 0, quayCount: 0, moleReach: 0, moleWidth: 0 }),
  { waterMat, streamMat } = createWaterMaterials({
    depthRect: new THREE.Vector4(-500, -500, 1000, 1000),
    level: 0,
    seaParameters: walls,
    wakes: createWakes(),
  });
```

## A shape that stirs behind dark glass, a hanging cloth in a drowned room

`veilDrift` of `rendering/effects/veil-drift.js`. Something that hangs behind glass, in water or in still air and is never quite at rest: it drifts to and fro along one line, two slow swings that never meet, and rises and sinks a little.

```js
import * as THREE from 'three';
import { veilDrift } from 'roamwright/rendering/effects/veil-drift.js';

const veil = new THREE.Object3D();
const drift = veilDrift(veil, { angle: Math.PI / 4, far: 0.6 });
drift(1 / 60); // each frame, with its seconds
```

**Gives back:** Moves it on by a frame.

## A shark or a great fish that swims and strikes in a film

`createSwimmerActing` of `motion/acting/swimmer-acting.js`. A great fish on its skeleton (rendering/animals/fish-figure.js) as one of a film's cast: its strokes follow how far it is sent, it comes round no faster than a body in water can, and in the poses `strike` and `carry` it opens its jaws and tips up to feed.

```js
import { createSwimmerActing } from 'roamwright/motion/acting/swimmer-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { shark: createSwimmerActing({ kinds: { shark: { tips: 1.17, shakes: 0.15 } } }) } });
```

**Gives back:** `motion`, `place`.

## A sharp shadow under the people a film looks at

`createShadowMiddle` of `rendering/shadows/shadow-middle.js`. Where the sun's near shadow is laid: about the viewer, or about what a film looks at while it is near enough to be all in one map.

```js
import { createShadowMiddle } from 'roamwright/rendering/shadows/shadow-middle.js';

const middleOf = createShadowMiddle({ eye: camera.position, ground: () => 0 });
middleOf({ range: 90, focus: { x: 40, z: 0, r: 12, frame: 7 } }, 8); // about the forty metres off that a shot was set on
```

**Gives back:** Give it the shadow's `range` in metres, the `focus` with its radius `r` and the `frame` it was named in, and the frame now. It gives a point on the ground, always the same object.

## A sheet of cloth the wind has torn loose

`createLooseCloth` of `rendering/props/loose-cloth.js`. A sheet of cloth torn loose and carried by the wind: a tent off its pegs, a sail out of its bolt-ropes, a shawl. It bellies out and ripples, trailing what is left of its cords.

```js
import { createLooseCloth } from 'roamwright/rendering/props/loose-cloth.js';

const { group, update } = createLooseCloth({ wide: 3.4, high: 2.6, color: 0xa8926c });
scene.add(group);
update(1 / 60);
```

**Gives back:** Its group, and what moves it: called each frame with the seconds since the last.

## A shelter where people wait for a tram or a bus

`buildStop` of `geometry/towns/street-stop.js`. A stop of a tram or a bus on a pavement: a shelter open to the road, with a roof, a bench, a frame of panes or boards behind it, a poster lit from inside by night and a strip of light under the roof; or a post with a plate alone, where there is no room for more. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildStop } from 'roamwright/geometry/towns/street-stop.js';

const faces = new CityFaces();
faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
buildStop(faces); // of glass and steel, with a poster at its end
buildStop(faces, { long: 3, back: 'boards', roof: 'arched', poster: false, paint: [0.02, 0.09, 0.05] }); // of timber, in a village
buildStop(faces, { long: 0 }); // a post with a plate
```

**Shown by:** [bilkent/stops.js](../../examples/bilkent/stops.js).

## A shield, to lean, lie or hang by itself

`shield` of `geometry/props/shield-parts.js`. A shield by itself, to lean on a wall, lie on a table or hang in a hall: a board, round, oblong or drawn out to a point, bent a little about the arm behind it, in one colour or in the fields of a device, with its rim, its boss and the grip and strap at its back.

```js
import { GeometryBuilder } from 'roamwright';
import { shield } from 'roamwright/geometry/props/shield-parts.js';

const into = new GeometryBuilder();
shield(into, { wide: 0.85, fields: [0x7a2f26, 0xc9b98a], leans: 0.25 }); // round, in halves, leaning on what is behind it
shield(into, { wide: 0.6, high: 1.05, shape: 'kite' });
```

## A ship becalmed or hove to, that one walks aboard of while she moves

`createShipAtSea` of `motion/ships/ship-at-sea.js`. A whole ship that lies in one place on an open sea: she rolls, pitches and heaves with it, what hangs in her swings, and she carries whoever walks her deck. The sea may change under her: write to `sea` and she follows.

```js
import { shipStops, createShipAtSea } from 'roamwright/motion/ships/ship-at-sea.js';

const spec = { L: 12, beam: 3, draught: 1.6, masts: [{ z: -2 }] };
const ship = { group: null, deckAt: () => 1.4, half: z => 3 * Math.sqrt(Math.max(0, 1 - (z / 12) ** 2)) }; // what the ship kit's buildShip gives
const lies = createShipAtSea(ship, { spec, x: 40, z: 10, sea: { open: 0.4 } });
lies.sea.open = 1.4; // a storm
console.log(lies.deckHeight(41, 12, 3.5)); // metres, 3.5 s on the clock
console.log(lies.deckHeight(90, 12, 3.5)); // null: beside her
console.log(shipStops(ship, { spec, x: 40, z: 10 }).length); // her rails and masts
```

**Gives back:** `update` sets her where she is at a time of the clock; `deckHeight`, of her deck then, null beside her.

## A ship that lies in the water, not on the picture of it

`createHullWater` of `rendering/water/hull-water.js`. The water as it meets the hulls near the eye. A sheet of water is drawn flat, its waves only in its light, so a hull's waterline was ruled along her side and she seemed to stand on the picture of a sea. Each of the nearest hulls is given a collar of water (geometry/people/hull-collar.js) in the very material of the sheet she floats on: there the waves rise and wash along her planking, with foam where they slap it, her shade on the water, and her side seen in it where no mirror is drawn (`HULL_WATER_GLSL`, read by water-material.js).

```js
import { createHullWater } from 'roamwright/rendering/water/hull-water.js';

const collars = createHullWater({ scene, camera, elapsed: () => performance.now() / 1000 });
```

**Gives back:** `update` each frame, once the world matrices are worked out; `forget` lets go of what was listed (a place was left).

## A ship's lanterns, flag, fenders, nets and stores

`sternLantern` of `geometry/ships/ship-stores.js`. What a ship carries that hangs over her side, flies from her masts or is stowed on her deck, each a part: fenders, a flag, her stern lantern and the riding light of one that lies moored, a fishing boat's nets, casks, and coils of line.

```js
import { GeometryBuilder } from 'roamwright';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { casks, sternLantern } from 'roamwright/geometry/ships/ship-stores.js';

const quay = new GeometryBuilder();
const { deck, stern } = hull(quay, { long: 12, wide: 4 });
casks(quay, { at: deck.at, fits: deck, ahead: 1 });
sternLantern(quay, { at: stern.at, fits: stern });
```

**Shown by:** [small-world-kinds.js](../../examples/small-world-kinds.js).

## A shop or a coffee house: a menu board, a queue, tables, tub chairs and bins

`menuBoard` of `geometry/props/shop-parts.js`. What a shop or a café of today is fitted with beside its counter and its shelves (goods-shelves.js): a board over the counter with what there is, rails to queue between, a round table on one foot, a chair like a tub, bins in a row by what goes into them.

```js
import { footTable, menuBoard, sortingBins, tubChair } from 'roamwright/geometry/props/shop-parts.js';

tubChair(into, { cloth: 0x3f5a4a });
menuBoard(into, { panels: 3 }); // its joint is under its lower edge, on a wall
footTable(into, { wide: 0.7 });
sortingBins(into, { colors: [0x2f5f9a, 0x3f7a4a, 0xc79a2f] });
```

## A shrouded body, a bundle, a bedroll, a cloth over something

`boundCloth` of `geometry/props/bound-cloth.js`. Cloth round something: a dead man in his shroud, a bundle tied at its neck, a bedroll in its straps, and a cover thrown over whatever stands under it: a tarpaulin over goods, a pall over a bier.

```js
import { boundCloth, cover } from 'roamwright/geometry/props/bound-cloth.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

boundCloth(into, { shape: 'shroud', long: 1.8 });
const { lid } = buildThing(into, 'chest');
cover(into, { at: lid.top.at, fits: lid.top, hangs: 0.4, cloth: 0x2b2a33 });
```

## A sign over a door, a round of rings on a wall, or cloth hung down a front

`hangingSign` of `geometry/towns/sign-parts.js`. What hangs on a front to be seen from the street: a round of rings, a boss, a board hung out on its arm, and strips of cloth. Each lies on a wall's face, its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { hangingSign } from 'roamwright/geometry/towns/sign-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
hangingSign(into, { at: wallMass(into, { wide: 6, deep: 8, high: 6 }).front.at, up: 3 });
```

## A signpost or direction board, a wall clock, a scoreboard

`wayBoard` of `geometry/props/telling-parts.js`. What tells people something from afar: a board with the ways to places, a clock on a wall, the points of a game.

```js
import { GeometryBuilder } from 'roamwright';
import { clockFace, pointsBoard, wayBoard } from 'roamwright/geometry/props/telling-parts.js';

wayBoard(new GeometryBuilder(), { rows: ['< LIBRARY', 'SPORTS HALL >'] }); // on two posts
wayBoard(new GeometryBuilder(), { rows: ['EXIT >'], posts: 0, wide: 0.9, each: 0.25, high: 0.3, color: 0x1f7a4a }); // on a wall
clockFace(new GeometryBuilder(), { wide: 0.4, hour: 10.15 });
pointsBoard(new GeometryBuilder(), { home: 48, away: 52, left: '07:35' });
```

## A skeletal spiral stair of bronze or iron, or a narrow winding stair of planks

`windingStair` of `geometry/towns/winding-stair.js`. An open stair of metal or wood that winds round a newel in the middle of a room or up the inside of a tower, seen through from every side: treads fanned round the newel, a post at the outer end of each and a rail that climbs with them. A stair of stone that fills its shaft is `spiralStair` of a room (geometry/rooms/room-stairs.js).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { windingStair } from 'roamwright/geometry/towns/winding-stair.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
windingStair(into, { up: 0.1, high: 13, turns: 3.6, metal: 0xad8f6f }); // it hangs from the vault, its foot off the floor
windingStair(into, { wide: 3, high: 5.6, turns: 1.7, pierced: true, above: 1.2, metal: 0x34302e }); // of iron gratings, up through a floor
```

## A skeleton of my own proportions for a movement to turn: a child, a giant, a puppet, four arms

`skeletonOf` of `geometry/bodies/skeleton.js`. A skeleton told by the names of its bones and the lengths between them, and nothing else of the body: what every movement (motion/people/movement.js) and every pose of a crowd is told. A child, a giant, a puppet and somebody with four arms are each one such row.

```js
import { bindBody, jointsOf, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';

const fourArmed = skeletonOf({ high: 2.4, arm: 1.1, shoulders: [1.43, 1.2] }), // 2.4 m, longer arms, and two pairs of them
  joints = jointsOf(fourArmed); // { name, on, at }: what to make bones or groups of, and where each stands on the one that carries it
const body = bindBody(fourArmed); // the bones a movement turns; hand it yours: bindBody(fourArmed, name => group.getObjectByName(name))
```

**Shown by:** [scenes-movement.js](../../examples/scenes-movement.js).

## A skirt or a dress on somebody who sits

`foldSkirt` of `motion/people/seated-skirt.js`. How the back of a skirt goes with whoever sits down or walks. Before, a skirt lies on the thighs and goes with them; behind, it hangs from the seat on a bone of its own. As the thighs come up that bone turns with them, so that the cloth lies flat under them, pressed on the seat, instead of standing out behind. Of one who walks the leg that is behind pushes it back.

```js
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { restPose } from 'roamwright/motion/people/pastimes.js';
import { foldSkirt } from 'roamwright/motion/people/seated-skirt.js';

const body = bindBody(),
  back = { rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } }; // the bone, which turns where the thighs do
restPose(body, 'sit', { t: 0, own: 0, rest: 0, shift: 0 });
foldSkirt(back, body);
```

**Gives back:** How far it lies, 0 hanging to 1 pressed on the seat.

## A skirting, a line along a painted wall, a frame round a doorway

`trimWall` of `geometry/premises/wall-trim.js`. What is fixed along the walls of a room: the skirting at their foot, the line that ends a painted band, and the casings round their doorways. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { trimWall } from 'roamwright/geometry/premises/wall-trim.js';

const faces = new CityFaces(),
  door = { u0: 2, u1: 3, v0: 0, v1: 2.1, kind: 'door' };
faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
trimWall(faces, { across: [0, 6], foot: 0, holes: [door], skirting: { high: 0.1, colour: 0x5d5a55 }, casing: { wide: 0.09, colour: 0x6b4a30 } });
```

## A skull of my own, of a person or a beast

`beastSkull` of `geometry/props/bone-parts.js`. Skulls, of a person and of a beast, on the ground with their faces to +x. The rest of the bones are in skeleton-parts.js; what is told of `skeleton` and `carcass` puts them together (remains-kinds.js).

```js
import { beastSkull } from 'roamwright/geometry/props/bone-parts.js';

beastSkull(into, { long: 0.5, horns: 0.35 });
```

## A slaughtered sheep, a goat or game hung up by its hind legs

`strungBeast` of `geometry/props/strung-beast.js`. A dead beast strung up by its hind legs: a sheep or a goat at a butcher's, a hare or a deer from the hunt, an offering on a pole. It hangs straight down from its joint, whatever way that looks.

```js
import { GeometryBuilder } from 'roamwright';
import { bole } from 'roamwright/geometry/props/growth-parts.js';
import { strungBeast } from 'roamwright/geometry/props/strung-beast.js';

const into = new GeometryBuilder(),
  { top } = bole(into, { high: 4, thick: 0.14, lean: 0.4 });
strungBeast(into, { at: top.at, drop: 0.5, hide: 0x8a7e68, horns: 0.2 });
strungBeast(into, { long: 0.32, legs: 1.5, drop: 0.1, hide: 0x7a6448 }); // a hare
```

## A sleeping gallery on a flat roof

`galleryParts` of `geometry/towns/house-kit-courtyard-roof.js`. What stands on a courtyard house's roof: a wind tower, a ribbed dome on its drum (or a built one, in a look of its town's), a room set back from the front, an open sleeping gallery, and the terrace's awning, washing, jars and pigeon cote. Worker-safe.

```js
import { galleryParts } from 'roamwright/geometry/towns/house-kit-courtyard-roof.js';

const [wall, cap] = [[0.42, 0.34, 0.24], [0.3, 0.24, 0.17]];
galleryParts({ x: 0, z: 0, w: 4, h: 2.4, d: 3, cap }, wall, (x, y, z, w, h, d, colour) => into.box(x, y, z, w, h, d, colour));
```

## A sloping eave on ribs along a wall, a cloister or a platform

`layRibbedEave` of `geometry/premises/ribbed-eave.js`. A long eave that slopes, on ribs: along the wall of a court, over a platform, before a row of shops, round a cloister. It follows any line, mitred where that bends; light may be hidden where it meets the wall. A level roof on piers is a `porch`, one on columns a `colonnade`. Told in `around` as `eaves`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layRibbedEave } from 'roamwright/geometry/premises/ribbed-eave.js';

const faces = new CityFaces();
layRibbedEave({ line: [[0, 0], [16, 0], [16, 12]], y: 7, out: 2.6, fall: 0.25, seams: 0.6, glow: {} }).build(faces); // a court
layRibbedEave({ line: [[0, 20], [60, 20]], y: 4.4, out: 4, fall: -0.08, ribs: { every: 3, broad: 0.16 } }).build(faces); // a platform, its roof rising outward
layRibbedEave({ line: [[0, 40], [20, 40]], y: 3, out: 2, surface: 'pantiles', colour: 0xa85a3c, ribs: { every: 0.8 } }).build(faces); // a veranda
```

**Gives back:** `lights`, `solids`, `build`.

## A smoke detector, a camera, an air vent, an air conditioner, a cable duct or a waste bin

`ceilingHead` of `geometry/props/service-parts.js`. The small services of a house of today, under its ceilings and along its walls: what warns of smoke, watches or carries the network, grilles for the air, the duct that wires run in, the unit that cools a room, and the bin by the door.

```js
import { GeometryBuilder } from 'roamwright';
import { airGrille, airUnit, ceilingHead, wasteBin, wireDuct } from 'roamwright/geometry/props/service-parts.js';

ceilingHead(new GeometryBuilder(), {}); // it warns of smoke
ceilingHead(new GeometryBuilder(), { wide: 0.14, drop: 0.05, dome: 0.045, eye: 0x101214 }); // a camera
airGrille(new GeometryBuilder(), { wide: 0.6, deep: 0.6, make: 'rings' });
wireDuct(new GeometryBuilder(), { wide: 3, sockets: 1.2 });
airUnit(new GeometryBuilder(), {});
wasteBin(new GeometryBuilder(), { square: true, lid: 'swing', high: 0.62 });
```

## A smooth face of rock before a land's own steep wall

`rolledWall` of `geometry/land/kept-wall.js`. The wall of a height field's own ground, as a rock face laid before it stands where that wall is kept: rolled smooth. The triangles of a sheer wall that runs aslant of its grid stand in teeth, each as wide as a cell; a face that followed them would be toothed too, and one laid clear of them would bury what is built on the wall. So it lies on the foremost of them and bows only a little into the gaps between, as a great wheel rolled along the wall would. Whatever is set on such a wall is seated by the same ground. Plain arithmetic, the same on a page and in a worker.

```js
import { rolledWall } from 'roamwright/geometry/land/kept-wall.js';

const wall = rolledWall((x, z) => (x + 0.3 * z < 0 ? 12 : 0), 1, 0); // a wall that faces +x, in teeth where it runs aslant of the grid
wall(0.5, 3); // the height there with the rolled face over it
```

**Gives back:** Its height with the wall's rolled face over it.

## A spider's web across a street, a gorge or a ruined tower, seen from below or from far off

`buildHungWeb` of `geometry/animals/hung-web.js`. A great web hung between two high places: its rim slung from one to the other in two sagging lines, spokes to a hub that is off its middle, rings of thread that hang a little between the spokes, drops of rain on its lower rim, and by chance something wrapped up in it.

```js
import { GeometryBuilder } from 'roamwright';
import { buildHungWeb } from 'roamwright/geometry/animals/hung-web.js';

const silk = new GeometryBuilder();
buildHungWeb(silk, [-20, 30, 0], [20, 34, 6], { deep: 5, sag: 8, seed: 3 });
const web = silk.build();
```

**Gives back:** The points of its rim, along the upper line and back along the lower, and its hub.

## A spiders' lair, or someone wrapped in web

`createSilkFall` of `rendering/props/spider-silk.js`. Spiders' silk: threads let down out of the dark by the hundred, each settling to its own length and swaying a little; and a web that draws itself on over whatever lies there, from the middle outwards, under a skin of finer stuff.

```js
import * as THREE from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { LYING_PERSON, createSilkFall, createWebOver, overLying } from 'roamwright/rendering/props/spider-silk.js';

const material = new THREE.MeshBasicMaterial({ color: 0xdde6f6, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
const silk = createSilkFall({ count: 170, material, random: mulberry32(250) });
const web = createWebOver({
  over: overLying(LYING_PERSON),
  material,
  random: mulberry32(256),
});
scene.add(silk.mesh, web.mesh);
silk.update(seconds);
web.update(0.5); // half spun
```

**Gives back:** The threads, and what moves them, to be called each frame.

## A sprig of juniper, a branch in a jug, green on a grave

`sprig` of `geometry/props/sprig-part.js`. A sprig broken off a bush: a twig that droops, with its needles or its leaves, to be stuck in a hat, laid on a grave or hung over a door.

```js
import { GeometryBuilder } from 'roamwright';
import { sprig } from 'roamwright/geometry/props/sprig-part.js';

const green = new GeometryBuilder();
sprig(green); // juniper
sprig(green, { long: 0.18, leaf: 0.03, broad: 0.5, leaves: 9, green: 0x6d8a4a }); // an olive branch
```

## A square lit by its screens and advertisements, by day, at dusk and by night

`createLitScreens` of `rendering/light/lit-screens.js`. The screens of a square in one call: drawn, moving, and lighting the ground, the fronts, the cars and the people round them. By day they are as bright as a white wall in the shade and hardly light anything; at dusk they take over, and by night the place has its light from them.

```js
import { createLitScreens } from 'roamwright/rendering/light/lit-screens.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const uniforms = cityUniforms(); // of the materials round them
const screens = createLitScreens([{ line: [[0, 0], [14, 0]], up: [5, 13] }, { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }], {
  ...{ words: ['OROLO', 'Tansy'], lines: ['Rain by nightfall'], renderer, uniforms, bounds: { x0: -40, x1: 60, z0: -40, z1: 60 } },
});
scene.add(screens.mesh);
onFrame(seconds => screens.update(seconds, 0.2)); // the day, from 1 at noon to 0 by night
```

**Gives back:** The screens. `update` once a frame: at which second, and how much day there is, 1 to 0; it films the cast it was given by `setCast` too.

## A square or a court paved in fields with bands between them

`bandedPaving` of `geometry/ground/banded-paving.js`. A court laid in squares of slabs between bands of another stone, as the `aprons` of a plan's `around` or of a laid ground, and where its squares and the crossings of its bands have their middles, for the columns, trees or lamps that stand in them. Worker-safe.

```js
import { bandedPaving } from 'roamwright/geometry/ground/banded-paving.js';

const court = bandedPaving({ at: [2, -10], bays: [4, 2], bay: [6, 5], band: 0.5, y: -0.5, slab: { surface: 'flags', colour: 0xdad7ce }, strip: { surface: 'setts', colour: 0x6f5644 } });
export const around = { aprons: court.aprons, things: [{ thing: 'column', y: -0.5, places: court.middles }] };
```

**Gives back:** `middles` of the squares and `crossings` of the bands as `[x, z, 0]`, row by row; `size` is the whole's. **Shown by:** [bilkent/buildings/fc.js](../../examples/bilkent/buildings/fc.js).

## A square, a court or a walk on a slope, paved from steps to steps in level terraces

`steppedPaving` of `geometry/ground/stepped-paving.js`. The height of a broad paving with steps in it: it meets what lies round it, both ends of every flight and the sill of every door, and runs smoothly from one to the other, without the bumps of the land under it. Worker-safe.

```js
import { steppedPaving } from 'roamwright/geometry/ground/stepped-paving.js';

// a yard that falls by one flight; `grade` goes among the `grades` of `layGround`, before the landings of its steps
const grade = steppedPaving({
  points: [[0, 0], [0, 30], [20, 30], [20, 0]],
  heightAt: (x, z) => z * -0.05,
  flights: [{ from: [10, 14], to: [10, 16], width: 6, y0: -0.4, y1: -1.2 }],
});
```

**Gives back:** A grade for `layGround` and `workedHeights`. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js).

## A squat tower of rough slabs, a broch, a hunched or bowed wall, fossils in a stone face

`rakedWalls` of `geometry/towns/raked-parts.js`. Squat, misshapen towers of rough slabs: four faces that rake in from a broad foot, each bowed its own way, hunched over to one side, course on course of slabs no two of which lie true; and the shells and backbones of old seas that stand out of the stone. A broch, a hermit's tower, a worn stepped tomb. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { fossils, rakedWalls } from 'roamwright/geometry/towns/raked-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
// `spots` are places on its faces: a window left open in the front, a door at the foot of the back, a hook on the right
const walls = { wide: 10, high: 11, head: 0.35, lean: 0.9 };
const slit = { face: 'front', up: 8, wide: 1.4, high: 1.3 }, way = { face: 'back', wide: 1.2, high: 2 }, hook = { face: 'right', up: 3 };
const { spots, faces, top } = rakedWalls(into, { ...walls, spots: [slit, way, hook] });
fossils(into, { at: faces.at, fits: faces, count: 80 });
```

## A stack of logs, or the blocks and shores under a ship on the slip

`logStack` of `geometry/towns/timber-yard-parts.js`. What lies in a timber yard and on a building slip: logs stacked on bearers, sorted by length, and the blocks and shores that hold a hull upright while it is planked. Each stands on its joint and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { hullCradle, logStack } from 'roamwright/geometry/towns/timber-yard-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
logStack(into, { long: 12, count: 5, courses: 2 });
hullCradle(into, { ahead: 9, long: 14, wide: 4 }); // for a hull 14 m long that lies along x
```

## A stain, a burn, a pool or a drawn shadow of any outline on the ground

`laidOutlines` of `geometry/shapes/laid-outlines.js`. Flat shapes from their outlines, lying on the ground or on a wall in one shape: a cast shadow drawn by hand, a stain, a burn, a pool, the dark of an opening. Each outline may bend inward, and has a height of its own, so that one lies over another.

```js
import { DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import { laidOutlines, raggedRing } from 'roamwright/geometry/shapes/laid-outlines.js';

const black = new MeshBasicMaterial({ color: 0x140e10, transparent: true, opacity: 0.55, depthWrite: false });
const shadow = new Mesh(laidOutlines([[[0, 0], [0.4, -0.1], [0.5, 0.2], [0.1, 0.1]]], { up: 0.012 }), black);
const burn = new Mesh(laidOutlines([raggedRing(0.2, { seed: 4 })]), black);
```

**Gives back:** With its places and which way they look.

## A stair or a walk up and round a natural hill, a path cut into a hillside with its retaining walls

`hillStair` of `geometry/towns/slope-parts.js`. Ways built into a slope of living ground: a stair that climbs a hillside from corner to corner, each step on the ground under it, and a path cut level across a bank with the walls that hold it. They read the ground they stand on, so they suit a hill as it is and need no terrace first; for a flight between two levels take `stairFlight` (masonry-parts.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { benchedPath, hillStair } from 'roamwright/geometry/towns/slope-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const groundAt = (x, z) => Math.max(0, 9 - Math.hypot(x, z) * 0.4); // metres over the building's own ground
const site = houses.site({ ...houses.kitNew(), groundAt }, { seed: 3 });
hillStair(site, { onGround: true, points: [[20, 4], [10, 9], [4, 2]], parapet: 0.6 });
const round = Array.from({ length: 48 }, (_, i) => [Math.sin(i / 7.64) * 13, Math.cos(i / 7.64) * 13]);
benchedPath(site, { onGround: true, points: round, closed: true, gaps: [[12, 7, 4]] });
```

## A stair, a tunnel or a niche cut through rock

`createRoomHewn` of `geometry/rooms/room-hewn.js`. Passages cut through living rock inside a room: a stair hewn down into the dark, the low tunnel it ends in, the niches cut in its walls for whatever is kept there. A passage follows a line of stations through the room's frame; between two stations its floor slopes, lies level or is cut in rough steps, and its walls and low arched roof are one sheet of chisel-scarred rock that narrows, widens, lowers or rises from station to station. Each builds into a room started with `startRoom`, in its frame, and notes the rock round it as light-blocking boxes and its walls as what bars a walker's way.

```js
import { createRoomHewn } from 'roamwright/geometry/rooms/room-hewn.js';

const { hewnPassage } = createRoomHewn(),
  stations = [{ x: 0, z: 0, floor: 0, half: 1, height: 2.4 }, { x: 0, z: 9, floor: -3, half: 1, height: 2.4, steps: 14 }];
hewnPassage(room, { stations }); // a stair of fourteen steps, three metres down
```

**Gives back:** `hewnPassage`, `passageAt`.

## A stand of fruit and vegetables, a bed of ice with fish, a pile of goods on a pallet

`layGoods` of `geometry/props/laid-goods.js`. Goods that lie: fruit heaped in crates that lean to whoever buys, loaves in a basket, fish on ice, packs in a freezer; and the stands they lie on.

```js
import { layGoods, leaningBeds } from 'roamwright/geometry/props/laid-goods.js';

const LEMONS = { form: 'ball', wide: 0.062, high: 0.07, deep: 0.058, color: 0xe6c02f },
  APPLES = { form: 'ball', wide: 0.075, high: 0.073, deep: 0.07, color: 0xb3261e };
const { beds } = leaningBeds(into, { wide: 2.4, rows: 2 });
beds.forEach((bed, i) => layGoods(into, { at: bed.at, fits: bed, goods: [LEMONS, APPLES], seed: i }));
```

## A stand of steps to sit on and look out from: glowing glass, boards or stone

`stepStand` of `geometry/towns/step-stand.js`. A stand of broad steps in the open, on which people sit and look out over a square: as wide at the back as at the foot or wider, its steps of stone, of boards or of glass with light under it, panes or walls at its sides and a wall behind. One climbs it as any ground: its steps are areas of a laid ground (`layGround`), and its sides are faces and bars that stand on them. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { stepStand } from 'roamwright/geometry/towns/step-stand.js';

// glass steps alight from within, spreading towards the back, panes at the sides
const glow = stepStand({ x: 0, z: 0, yaw: 0, width: 10, back: 16, deep: 18, high: 5, steps: 28, tread: { surface: 'signal', colour: 0xc8102e }, strip: {} });
// three high rows of boards on a court
stepStand({ x: 30, z: 0, yaw: Math.PI / 2, width: 24, deep: 4, high: 1.5, steps: 3, tread: { surface: 'wood', colour: 0x9a7650 }, sides: 'none' });
// steps of stone before a hall, low walls beside them
stepStand({ x: 0, z: 40, yaw: Math.PI, width: 30, deep: 8, high: 2.4, steps: 15, tread: { surface: 'stone', colour: 0xb9b1a2 }, nose: { width: 0.08, colour: 0x6d6a64 }, sides: 'wall' });
const walls = new CityFaces(), glass = new CityFaces();
glow.build(walls, glass);
```

**Gives back:** `areas` for `layGround`, after those it stands on; `outline` its ground plan; `solids` what holds a walker at its sides and its back, for `addHouses`; `build` adds the sides and the back; `seats({ taken, seed, from, ways, doing })` tells who sits on its steps, for `createOpenWalkers`: the share of its places taken, by parties, from which step up; how often each way to sit is met (`ground`, `cross`) and what they do there (`phone`, `chat`, `eat`, `drink` ..., '' for nothing). **Shown by:** [times-square/ground.js](../../examples/times-square/ground.js).

## A statue, a scarecrow, a doll or a body broken in pieces on the ground

`breakBody` of `geometry/people/broken-body.js`. A body broken in pieces: a statue thrown down, a straw man torn apart, a warrior of dry bone and hide that was struck to bits. The figure is modelled whole and standing, cut by a rule of its own, and each piece laid on its back where it fell.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { breakBody, layPiece } from 'roamwright/geometry/people/broken-body.js';

const body = new THREE.CapsuleGeometry(0.3, 1.2).translate(0, 0.9, 0), // or `posedFigureGeometry(figure, attitude)`
  { head, trunk } = breakBody(body, (x, y) => (y > 1.4 ? 'head' : 'trunk')),
  lying = new GeometryBuilder();
layPiece(lying, trunk, { yaw: 1.9, pivot: [0, 0.7, 0], crushed: { above: 0.9, to: 0.3 } });
layPiece(lying, head, { x: -2, yaw: 2.6, pivot: [0, 1.5, 0], torn: [{ at: [0, 1.4, 0] }] });
```

## A storey parted into rooms by a few lines

`cutRooms` of `geometry/premises/plan-rooms.js`. The rooms of a storey out of the cuts a plan tells: an outline cut by lines into parts, and those again. Worker-safe.

```js
import { cutRooms } from 'roamwright/geometry/premises/plan-rooms.js';

const rooms = cutRooms({ cut: 'z', at: [5], parts: [{ name: 'hall' }, { cut: 'x', into: 3, part: { name: 'class' } }] }, [[0, 0], [0, 12], [18, 12], [18, 0]]);
// hall, class1, class2, class3, each with the convex `parts` of its floor and the lines `round` it
```

**Gives back:** `parts` are convex pieces of its floor, `round` the lines round it, to the middle of the walls between two rooms.

## A storm's cloud that closes over the whole sky and opens again

`createCloudLid` of `rendering/sky/cloud-lid.js`. A lid of cloud that closes over the stars, the moon and the sun, for a storm that comes up over one place while its scene is played.

```js
import { Color, Scene } from 'three';
import { createCloudLid } from 'roamwright/rendering/sky/cloud-lid.js';

const lid = createCloudLid({ radius: 1900 });
new Scene().add(lid.mesh);
lid.close(0.8, new Color(0x5a616c));
```

**Gives back:** `close` says how much of the sky it hides, 0 to 1, and its colour.

## A stove, a steel worktop, a hood, a sink, wire shelves or a refrigerator, for a kitchen, a laundry or a laboratory

`stoveBody` of `geometry/props/kitchen-parts.js`. What a large kitchen is put together from: a worktop on legs, a stove with its burners, a hood that draws off the steam, a sink with its tap, a rack of wire shelves and a cold cabinet. Each stands upright at its joint, x across and its front, where the cook stands, to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { burners, stoveBody } from 'roamwright/geometry/props/kitchen-parts.js';

const into = new GeometryBuilder(),
  { top } = stoveBody(into, { wide: 1.6, ovens: 2 });
burners(into, { at: top.at, fits: top, across: 4 }); // where pots stand: its `rings`
```

## A street lamp with one arm or two, a mast on a median, a lamp for a car park or a path

`roadLampLights` of `geometry/towns/road-lamps.js`. The lamps of roads and car parks: a mast with one arm or two, straight or bent over like a neck, each with a flat head; a low post under a dish; a post with a coloured band and a lit head, as new squares have them. Kinds of `buildFitting` (street-fittings.js). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { roadLampLights } from 'roamwright/geometry/towns/road-lamps.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  here = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...here, kind: 'roadLamp', x: 0 }); // one bent arm out over the road
buildFitting(faces, { ...here, kind: 'roadLamp', x: 10, arms: 2, up: 10, bend: 'straight' }); // on a median
buildFitting(faces, { ...here, kind: 'dishLamp', x: 20 });
buildFitting(faces, { ...here, kind: 'bandLamp', x: 30, colour: 0xa8322c });
const [light] = roadLampLights({ ...here, kind: 'roadLamp', x: 0 }); // where it shines from, over the lane
```

**Gives back:** One place for each head, metres.

## A street or a lane of an old town that climbs in long low steps with worn stones at their edges

`steppedStreet` of `geometry/towns/stepped-street.js`. A street that climbs its hill in long low steps: paved treads, each held at its front by a row of dressed stones that feet have rounded. A tread is level along the street and leans across it as the hill does, so the doors on both sides stay at its height. Worker-safe.

```js
import { steppedStreet } from 'roamwright/geometry/towns/stepped-street.js';

const { treads, stones, decks } = steppedStreet({ line: [[0, 0], [2, 30], [0, 60]], width: 4, riser: 0.15 }, (x, z) => z * 0.12);
decks.length; // the treads, as `createDeckSurface` takes them: how high one stands on the street
```

**Gives back:** Triangles, three corners each: the paving with its sides, and the stones at the edges, `tone` how light each is; `decks` as `createDeckSurface` takes them. **Costs:** some 80 triangles a step of a street four metres wide

## A stretcher, or somebody asleep or sick under a blanket

`carryingPoles` of `geometry/props/stretcher-parts.js`. What the sick and the hurt are carried on: two poles with the bars that hold them apart, and somebody who lies under a blanket, seen by the shape of it: for a stretcher, a hospital's cots, a camp asleep. Risen at one end and drawn together there, the poles are a travois.

```js
import { GeometryBuilder } from 'roamwright';
import { sling } from 'roamwright/geometry/props/bed-parts.js';
import { carryingPoles, underBlanket } from 'roamwright/geometry/props/stretcher-parts.js';

const into = new GeometryBuilder();
const { slung } = carryingPoles(into, { long: 2.4 });
sling(into, { at: slung.at, fits: slung });
const { neck } = underBlanket(into, { at: slung.at, cloth: 0x6d6654 }); // where a head goes, its face up
```

## A string of bulbs over tables, or a slack line to hang things on, set down as a thing of a room or a yard

`strungLine` of `geometry/props/strung-line.js`. A line hung between two hooks, slack as a rope is, with places all along it for what hangs there: small bulbs over the tables of a yard, lanterns, a row of washing or of paper flags. It runs along x, its hooks at the height of its joint.

```js
import { GeometryBuilder } from 'roamwright';
import { glowGlobe } from 'roamwright/geometry/props/light-parts.js';
import { strungLine } from 'roamwright/geometry/props/strung-line.js';

const into = new GeometryBuilder(),
  { hooks } = strungLine(into, { wide: 8, sag: 0.5, every: 0.7 });
for (const { at } of hooks) glowGlobe(into, { at, wide: 0.07 });
```

## A strip of pebbles, a bed of gravel or a heap of small stones

`pebbleBed` of `geometry/props/pebble-bed.js`. A bed of loose stones on the ground, in a kerb or without: white pebbles along a wall, gravel round a post, a heap of coal.

```js
import { GeometryBuilder } from 'roamwright';
import { pebbleBed } from 'roamwright/geometry/props/pebble-bed.js';

pebbleBed(new GeometryBuilder(), { wide: 6, deep: 0.8 });
```

## A student or another young person of today who is seen from near by

`todaysPeople` of `geometry/people/young-today.js`. Somebody of today between eighteen and twenty-five who is seen from near by, told by what is their own: how tall they are, their face, hair and clothes. What the young share is laid under it: soft cheeks, clear skin, hair that grows low at the brow, fingers that bend.

```js
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysPeople, youngToday } from 'roamwright/geometry/people/young-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const words = youngToday({ seed: 31, fem: true, tall: 1.68, age: 21, hairStyle: 'wavy', wears: [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x5f7896), wear('jersey', 0x7d2f34)] });
scene.add(createPerson(words, todaysPeople()).group);
```

**Gives back:** `kinds`, `kit`. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js).

## A studio: a drafting table, a painter's easel, a photographer's backdrop and lights

`draftingTable` of `geometry/props/studio-parts.js`. What a studio of drawing, painting or photography is fitted with: a table whose board tilts under a rule, an easel on a frame that rolls, a wide paper that comes down a wall and runs out over the floor, lamps in soft boxes on their stands.

```js
import { backdropSweep, draftingTable, frameEasel, softLight } from 'roamwright/geometry/props/studio-parts.js';

const { board } = draftingTable(into, { tilt: 0.35 }); // a `drawnSheet` lies on it by that joint
frameEasel(into, { high: 2.2 });
backdropSweep(into, { wide: 2.7, paper: 0xdedbd4 });
softLight(into, { high: 2.1, aim: -0.5, lit: true });
```

## A subway grating, cellar doors in a pavement, a steel plate over a trench, a utility's paint marks

`strewIron` of `geometry/towns/street-iron.js`. The iron of a large city's streets, and what is done to it: gratings over the shafts of an underground railway, the steel doors of cellars in the pavement, plates laid over a trench in the road, the coloured lines by which it is told what runs below. Kinds of `buildFitting`, beside the lids and gullies of underfoot-things.js; `strewIron` spreads them along kerbs and lanes. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { strewIron } from 'roamwright/geometry/towns/street-iron.js';

const faces = new CityFaces();
buildFitting(faces, { kind: 'grating', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.2, size: [6, 1.5], bays: 4 }); // over a shaft
buildFitting(faces, { kind: 'cellarDoors', x: 0, y: 0, z: 4, ax: 1, az: 0, pick: 0.6, ajar: 0.9 }); // one leaf stands open
const rows = strewIron({ kerbs: [[[0, 0], [80, 0]]], roads: [{ line: [[0, 8], [80, 8]], width: 12 }], seed: 3 }); // for `placeThings`
```

**Gives back:** Rows for `placeThings`.

## A swarm that settles, rises and follows in a film

`createSwarmActing` of `motion/acting/swarm-acting.js`. A swarm of small fliers as one of a film's cast: one actor is the whole swarm (rendering/animals/swarm-actor.js), which goes where the actor is sent. It is on the wing, or, of a kind that settles, down on its places until it is sent or told to `fly`.

```js
import { createSwarmActing } from 'roamwright/motion/acting/swarm-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { wasps: createSwarmActing({ settles: () => true }) } });
```

**Gives back:** `motion`, `place`.

## A table for a meeting, a padded bench along a wall, a desk where guests are received, or a till

`shapedTable` of `geometry/props/meeting-parts.js`. What people sit down to together, or stand before to ask: a long table with ends of any roundness, a padded bench along a wall, the raised front of a desk where one is received, and a till. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { longBench, shapedTable } from 'roamwright/geometry/props/meeting-parts.js';

const into = new GeometryBuilder(),
  { places } = shapedTable(into, { wide: 4.2, deep: 1.4, belly: 0.3, ends: 0.2 }); // a chair to each of its places
longBench(into, { wide: 5, cloth: 0x2a2422 });
```

## A table, a seat or a bed of my own, joined from legs, a back, arms and cushions

`trestles` of `geometry/props/furniture-parts.js`. What tables and seats are joined from: legs with their rails, a trestle, a top of planks, a back, arms and a cushion. Each stands upright at its joint, x across and its front to +z, and gives back the joints the next part stands on.

```js
import { cushion, trestles } from 'roamwright/geometry/props/furniture-parts.js';

const { top } = trestles(into, { wide: 1.8, deep: 0.8, high: 0.72 }); // into a geometry builder
cushion(into, { at: top.at, wide: 0.4, deep: 0.4, thick: 0.1 }); // on what lies over them
```

**Shown by:** [scenes-room.js](../../examples/scenes-room.js).

## A tail, for a beast of my own

`tail` of `geometry/animals/creature-tail.js`. A creature's tail, for a body put together from parts (creature-parts.js).

```js
import { trunk } from 'roamwright/geometry/animals/creature-parts.js';
import { buildOfShape, createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';
import { tail } from 'roamwright/geometry/animals/creature-tail.js';

const shape = createCreatureShape();
const { dock } = trunk(shape, { high: 1.4 }); // metres; the dock is where a tail stands
tail(shape, { at: dock.at, fits: dock, long: 0.9, brush: 0.2 });
const build = buildOfShape(shape);
```

**Shown by:** [small-world-creatures.js](../../examples/small-world-creatures.js).

## A tanner's, a dyer's or a lime burner's pit, or a kerbed pool

`soakingPit` of `geometry/towns/pit-parts.js`. A pit let into the ground and kerbed with stones, full of water, bark liquor, lime or dye, a pole left in it: a tanner's or a dyer's yard is a few of them in a row. Built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { soakingPit } from 'roamwright/geometry/towns/pit-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
soakingPit(houses.site(houses.kitNew(), { seed: 2 }), { row: 3, gap: 5, liquor: 0x4c2e1d });
```

## A teacher before a class

`beforeClass` of `motion/towns/before-class.js`. Where one stands who teaches: before the first row of a room's seats with the face to them, and up at the board on the wall they look at. Found from the seats themselves, whatever the room.

```js
import { beforeClass } from 'roamwright/motion/towns/before-class.js';

const seats = [-1, 0, 1].flatMap(x => [3, 4, 5].map(z => ({ x, z, yaw: Math.PI }))), // three rows that look to -z
  floor = [[[-3, 0], [3, 0], [3, 6], [-3, 6]]];
beforeClass({ seats, solids: [], floor }); // [[0, 1.4, 0], [-0.4, 0.55, Math.PI, 'board'], ...]: `spots` for `createPosts`
```

**Gives back:** `[x, z, yaw]` where one speaks to the class, and where one writes, `[x, z, yaw, 'board']`; none where the seats look every way or there is no room before them.

## A tear in the sky, a wound between worlds, a rent that opens in the air

`createSkyRent` of `rendering/sky/sky-rent.js`. A rent torn in the sky, or in the air of a room: a ragged hole into some other place. Its lips are shreds that glow and thin out into the air round it, light winds about it as cloud does about a storm's eye, and what lies behind stands back in layers, so that the hole has a depth as one walks past. All of it drifts, slowly and for ever. Its lips may burn, and storms may wind out of it in long arms. One draw, no texture.

```js
import { createSkyRent } from 'roamwright/rendering/sky/sky-rent.js';

const rent = createSkyRent({ width: 210, height: 100, edge: [0.45, 0.8, 0.2], ragged: 0.4 });
rent.mesh.position.set(0, 180, -400); // it faces +z
rent.update(12.5); // each frame, with the clock's seconds
rent.update(13, 0.5); // half torn open

const wound = createSkyRent({ reach: 2.4, flames: { high: 0.3 }, arms: { count: 9 } }); // fire along its lips, and arms of cloud
```

**Gives back:** `update` sets it to a moment; `open` (0 shut, 1 whole) lets it tear open or heal. **Ends:** `dispose()`.

## A temple or a guildhall set beside its street, and the ground of a town's plan that no house may take

`plotOnStreet` of `math/plane/plots.js`. The plots of a town's plan: a building set beside its street and turned to it, the ground each one keeps free of houses, and the ground a town gained when a stretch of its wall was moved. Plain arithmetic with no state, so that a world's data hold the few measures and take the rest from here. A plan's points are `[u, v]`, u east and v north; a building's `rot` turns it from facing south.

```js
import { groundGained, plotGround, plotOnStreet } from 'roamwright/math/plane/plots.js';

const street = [[0, 0], [40, 60]];
const shrine = { id: 'shrine', ...plotOnStreet(street, { along: 30, side: 'left', back: 14 }), w: 12, d: 16, garden: [-30, 20, 14, 10] };
const kept = plotGround([shrine]); // its own ground, paved, and its garden's
const outline = [[0, 0], [90, 0], [90, 80], [0, 80]];
const strips = groundGained({ outline, earlier: [[90, 0], [70, 30], [90, 80]] }); // what the wall took in there
```

**Gives back:** `u`, `v`, `rot`.

## A temple, a palace or a great hall: walls with bands, pillars, steps before the door, a roof of solid stone

`wallMass` of `geometry/towns/stonework-parts.js`. The stonework of a great building: a mass of wall with its bands, the four walls of a house one can walk into, a drum with its bands, a pillar, a flight of steps before a door, a wall round a yard with its piers, a solid wedge for a roof of slabs. Single stones, laid or fallen, are in block-parts.js. They are few large shapes, for palaces, temples and halls that are seen from all over a town, and stand among the house's own parts (house-parts.js) in one recipe. Each stands upright on its joint, its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { gableRoof } from 'roamwright/geometry/towns/house-parts.js';
import { doorSteps, pillar, wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { top, front } = wallMass(into, { wide: 12, deep: 18, high: 9, wall: 0xb39d82, bands: [[0, 0.5, 0.3], [8.5, 0.4, 0.25]] });
gableRoof(into, { at: top.at, fits: top, rise: 3, lights: false });
doorSteps(into, { at: front.at, wide: 12, count: 5, deep: 5 });
pillar(into, { at: front.at, ahead: 2, up: 0.95, row: 4, gap: 3.4, high: 8 }); // four in a row
```

## A thing hung from a cord, a hook or a beam

`hungThing` of `geometry/props/hung-thing.js`. Any thing hung up by one of its ends: a bundle by its neck, a skull or a jug on a cord, feathers with their quills up, hams under a beam.

```js
import { hungThing } from 'roamwright/geometry/props/hung-thing.js';
import { hangingRope } from 'roamwright/geometry/props/rope-parts.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { assemble } from 'roamwright';

assemble(into, {
  cord: { part: hangingRope, long: 0.6, thick: 0.012, loose: 0 },
  charm: { part: hungThing, on: 'cord.end', thing: THINGS.bundle, by: 'right', told: { long: 0.3 } },
});
hungThing(into, { thing: THINGS.jug, by: 'foot' }); // by itself, upside down
```

## A thing of my own on a figure's bone: a standard, a strap, a trophy

`part` of `geometry/people/gear-part.js`. A part of what a person wears or carries, laid on a bone: shapes, rods and tubes in a frame of its own on the body.

```js
import * as THREE from 'three';
import { HAND_R } from 'roamwright/geometry/bodies/figure-bones.js';
import { part } from 'roamwright/geometry/people/gear-part.js';

const pole = part(into, HAND_R, new THREE.Matrix4()); // into the figure's builder
pole.rod([[0, 0.015, 0.015, [0.14, 0.07, 0.03]], [1.8, 0.012, 0.012, [0.14, 0.07, 0.03]]]); // rings along z: where, how thick, how broad, its colour
```

**Gives back:** The part, each method returning it again.

## A thing of my own set in a room, against its wall or in its way

`startRoom` of `geometry/rooms/room-frame.js`. A room in the making, and the placing helpers every room builder shares: a room is laid out in its own frame (metres east along x and south along z of its origin, y up from its floor) into one geometry builder per surface, and gathers as it is laid out what bars a walker's way and what its baked light is worked out from (windows, lamps and the boxes that block light). The surfaces, the openings, the lights and the furniture of `createRoomKit` all build into such a room.

```js
import { bar, put, startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('cell', { x: 20, z: 5 });
put(room.B.wood, room, 1.2, 0, 0.4, 0.5, 0.45, 0.5, [0.14, 0.07, 0.03]); // a stool half a metre wide, by the room's own metres
bar(room, 1.2, 0.4, 0.25, 0.25); // which nobody walks through
```

**Gives back:** The room: `{ id, O, g, detail, solid, fireboxes, windows, lamps, occluders, doors, wallSpans, tops, seats, maxTopY, B }`, `seats` where one can sit (`furnish`), `B` its builders by surface. **Shown by:** [scenes-room.js](../../examples/scenes-room.js).

## A thing set on a beast's head, by the head's own lengths

`beastHeadFrame` of `geometry/animals/beast-skull.js`. The head of a clawed beast (a cat, a bear, a rat) or of a reptile as parts of a field (creature-field.js), from a table of its own measurements: the crown, the cheeks, the brow and the socket, the muzzle with its lips and its nose, and the lower jaw hanging open on its hinge with the mouth between. A table's lengths are the head's own: 1 is from the back of the skull to the tip of the nose.

```js
import { beastHeadFrame, hung } from 'roamwright/geometry/animals/beast-skull.js';

const head = { long: 0.42, slope: 0.5, gape: 0.4, hinge: [0, -0.1, 0.2] }; // of the beast's build, as `poll`, where its neck meets the skull
const place = beastHeadFrame({ poll: [1.05, 0.8] }, head);
place(0, 0.1, 0.6); // on the bridge of the nose, however the head hangs
place(...hung(head, 0, -0.1, 0.8)); // on the lower jaw, which is sculpted open
```

**Gives back:** The frame.

## A thing with a broad foot on a slope

`lieOnGround` of `geometry/land/ground-lie.js`. How a thing with a broad foot lies on uneven ground: a waggon, a siege engine or a beached boat rests on the slope under all of it, not on the height at its middle. Plain arithmetic, for a page, a worker or Node.

```js
import { lieOnGround } from 'roamwright/geometry/land/ground-lie.js';

const hillside = (x, z) => 0.2 * x;
const { y, tip, roll } = lieOnGround(hillside, 10, 0, 0, { wide: 2.4, deep: 4.6 });
// y 2, tip 0, roll 0.197: level along its length, tipped with the hill across it
```

**Gives back:** The ground's height under its middle, metres; its tip about its own x and its roll about its own z, radians, in the order `TRS` takes them.

## A throne or a seat made of bones, for a goddess, a necromancer or a chief

`boneThrone` of `geometry/props/bone-throne.js`. A throne of bones: a plain seat of blocks gone into shadow, clad on every side in long bones that lean and cross, some of them healed wrong, its arms ending in fists of small ones and its back going up past the head in ribs that lean out and turn back on themselves.

```js
import { GeometryBuilder } from 'roamwright';
import { boneThrone } from 'roamwright/geometry/props/bone-throne.js';

boneThrone(new GeometryBuilder(), { wide: 1.7, back: 2.5 });
boneThrone(new GeometryBuilder(), { wide: 1, deep: 0.9, seat: 0.45, back: 1.4, crown: 0, thickly: 0.6 }); // a chief's
```

## A timber hall, a roof of shingles or bark, or shields and bones under its eaves

`timberHall` of `geometry/towns/longhouse-parts.js`. The parts of a longhouse: a hall of posts and planks on a sill of stone, its boarded gables, a roof laid in tiers of shingle or bark far out over the walls, the louvre its smoke leaves by, and what hangs under its eaves. Parts of a house as those of house-parts.js. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { tieredRoof, timberHall } from 'roamwright/geometry/towns/longhouse-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 6 });
const { eaves } = timberHall(into, { wide: 7, deep: 16, high: 3, wall: 0x7a6248 }); // its door is to be at the end, to +z
tieredRoof(into, { at: eaves.at, fits: eaves, rise: 3, laid: 'bark' });
```

## A tor, a stack or a stretch of cliff that stands by itself

`crag` of `geometry/props/crag-part.js`. A crag of bedded rock that stands by itself: a tor, a sea stack, a stretch of cliff with ground all round it. The kinds `crag` and `rockFace` (rock-kinds.js) are made with it.

```js
import { crag } from 'roamwright/geometry/props/crag-part.js';

const { front, top } = crag(into, { wide: 14, high: 7, beds: 6, dip: 0.2, stone: 0x8f8a80 });
```

## A torc, an arm ring or a bangle of twisted wire

`torc` of `geometry/props/torc-part.js`. A torc: a ring of metal strands twisted together, open on one side, with a knob on each of its ends, for an arm or a neck.

```js
import { GeometryBuilder } from 'roamwright';
import { torc } from 'roamwright/geometry/props/torc-part.js';

const jewels = new GeometryBuilder();
torc(jewels); // for an arm, of silver
torc(jewels, { wide: 0.15, thick: 0.013, strands: 3, metal: 0xb8932f }); // for a neck, of gold
```

## A torn banner on the spear somebody carries

`tornBanner` of `geometry/people/torn-banner.js`. A banner in the hand of whoever carries its pole, torn from the outer edge back: bands of cloth sewn one under the other, each ending where it gave way. Built onto a figure that is being made and holds a spear or a staff, from `worn` of `createFigureBuilder` (figure-body.js). A whole flag on a pole of its own is `flag` (geometry/props/hanging-parts.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { tornBanner } from 'roamwright/geometry/people/torn-banner.js';

const { buildBody } = createFigureBuilder({ worn: figure => figure.L.item && tornBanner(figure, { bands: [0x6b2a24, 0xb8a98a] }) });
const bearer = buildBody({ garb: 'leather', item: 'spear' }, 6, 0);
```

## A tower that leans over the roofs of its town

`addLeaningTower` of `geometry/towns/leaning-tower.js`. A tall round tower that leans as its foot sinks: a battered plinth, a slender shaft with a string course every second storey, paired windows under hoods, a door raised so that its sill lies level with the ground once all has tilted, a ring of merlons and a pointed cap. It leans towards its door, along +z of the builder's frame, and gives back what a visitor bumps into. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { addLeaningTower } from 'roamwright/geometry/towns/leaning-tower.js';

const stone = new GeometryBuilder();
const { rounds, porch } = addLeaningTower(stone, { x: 0, z: 0, radius: 2.5, height: 44, lean: 0.17 });
```

**Gives back:** What a visitor bumps into, in the builder's frame: the sunk plinth and its overhang at a walker's height, and the door's jambs.

## A town of single stones in one draw, each hidden or taken out by itself

`createPieceBatch` of `rendering/batches/piece-batch.js`. Many different still pieces of one material in one draw, each added, hidden and taken out by itself: a town of single stones.

```js
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';

const PieceBatch = createPieceBatch({ renderer, camera });
```

**Gives back:** A mesh constructor. Create one instance per batch material. **Shown by:** [from-map-town.js](../../examples/from-map-town.js), [from-map.js](../../examples/from-map.js).

## A town's or a castle's wall along a line of my own, over falling ground, with a walk and merlons

`rampart` of `geometry/towns/rampart.js`. A wall of old masonry along any line, over whatever ground there is: rubble with courses of brick, a little uneven, a walk along its top that climbs with the land, a parapet and merlons that step with it, whole or long fallen in. Closed, it is a square tower, a keep's bailey or a churchyard's wall. A town's whole wall with its towers and gates is `townWall` (town-wall.js), made of these. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { rampart } from 'roamwright/geometry/towns/rampart.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site({ ...houses.kitNew(), groundAt: (x, z) => -0.12 * x }, { seed: 2 });
rampart(into, { line: [[-30, 0], [0, 4], [28, -3]], high: 8, thick: 2, courses: { from: 2, every: 1.8 } }); // a hill town's
rampart(into, { line: [[-20, 20], [10, 24]], high: 2.2, thick: 0.6, parapet: 'none', ruin: 0.7 }); // an old yard's, half down
rampart(into, { line: [[20, 20], [27, 20], [27, 27], [20, 27]], closed: true, high: 12, thick: 1.2, level: 12 }); // a square tower's walls
```

## A town's own directions on a land: along its front, inland from it, out of its gates

`townFrame` of `geometry/towns/town-frame.js`. A town's own frame on a land: `u` along its front, `v` inland from it, the frame of each of its gates, and how far a place lies in or about the town. Plain arithmetic, the same on a page and in a worker.

```js
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';

const plan = { yaw: 0.3, half: 160, depth: 220, quayHalf: 90, quay: 3, rise: 10, gates: [] },
  frame = townFrame({ id: 'port', x: 400, z: -200, water: 0, plan });
const [x, z] = frame.world(0, 80); // eighty metres inland of the middle of its front
```

**Shown by:** [small-world-town.js](../../examples/small-world-town.js).

## A town's trees, pillars or posts, each fine near by and plain far off

`standCells` of `rendering/batches/cells-of-copies.js`. Copies of a thing that stands all over a place, as the trees of a town or the pillars of a burial ground: cut into cells, each drawn in full near the eye and by its plain model beyond, so that a whole town's trees are not drawn to their last leaf while the eye is anywhere among them. What shows them is told by a note: `for a place whose groups are shown by distance (`updateNearGroups`), {@link cellNote` for one that hands its copies over one by one (`createCellLod`).

```js
import * as THREE from 'three';
import { nearNote, standCells } from 'roamwright/rendering/batches/cells-of-copies.js';

const models = [{ near: new THREE.SphereGeometry(2, 24, 16), far: new THREE.SphereGeometry(2, 6, 4) }],
  matrices = new Float32Array([...new THREE.Matrix4().setPosition(4, 0, 0).elements, ...new THREE.Matrix4().setPosition(300, 0, 0).elements]),
  cells = standCells(models, { matrices }, { material: new THREE.MeshStandardMaterial(), parent: new THREE.Scene(), side: 70 }),
  groups = cells.map(cell => nearNote(cell, 95)); // for updateNearGroups, once a frame
```

**Gives back:** The cells, their plain copies hidden until a note's reader shows them.

## A town's wall or a cloister of domed rooms, seen from far away

`frameOf` of `geometry/towns/far-shore-parts.js`. Parts of a far shore (`buildFarShore`), seen from half a kilometre and more: a town's wall with its towers, and a court of small domed rooms. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { farCells, farWall, frameOf } from 'roamwright/geometry/towns/far-shore-parts.js';

const faces = new CityFaces();
faces.place(frameOf({ x: 0, z: -900 }, 12));
farCells(faces, { width: 40, deep: 34 }); // a school or an inn
farWall(faces, { line: [[-80, -700], [90, -720]], height: 10 }, { heightAt: () => 2 });
```

**Gives back:** Its place, the way along its front and the way out of it.

## A traffic sign, a no-parking sign, a direction board, a notice with words, the sign of a car park, a street's name on a post

`signFace` of `geometry/towns/road-signs.js`. The signs of a road of today: round, three-sided, eight-sided and square ones on a post, each with its face; boards that say which way to go, a plank to a place; panels with lines of words on posts; the board of a car park with its name; a stone with a name in it; the plate with a street's name. Kinds of `buildFitting` (street-fittings.js). A sign looks out of its frame, towards whoever is to read it, and says what its row says, in capitals and small letters. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { signFace } from 'roamwright/geometry/towns/road-signs.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  here = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...here, kind: 'roadSign', face: 'giveWay', x: 0 });
buildFitting(faces, { ...here, kind: 'roadSign', face: ['hump', 'keepRight'], plate: 'SLOW', x: 2 }); // one over the other
buildFitting(faces, { ...here, kind: 'roadSign', drawing: signFace('stop', { text: 'HALT' }), x: 3.5 }); // a face of the world's own
buildFitting(faces, { ...here, kind: 'wayBoard', x: 5, rows: [{ text: 'Library', arrow: 'left' }, { text: 'Garden Market', arrow: 'ahead', colour: 0x2c7a52 }] });
buildFitting(faces, { ...here, kind: 'wordPanel', x: 9, lines: [{ text: 'STOP', high: 0.2, colour: 0xb02a2a, boxed: true }, { text: 'People on foot go first.' }] });
buildFitting(faces, { ...here, kind: 'lotBoard', x: 12, name: 'B2', over: 'CAR PARK', words: ['IN AN EMERGENCY', '555 0100'] });
buildFitting(faces, { ...here, kind: 'streetPlate', x: 15, text: '14. STREET', under: 'HILLSIDE' });
```

**Gives back:** For a `roadSign`'s `drawing`.

## A travois, a drag sledge of poles for a wounded or a sleeping person

`buildTravois` of `geometry/props/travois.js`. A travois: two shafts with leather webbing laced between them and a bar lashed across at either end, slings at its head for those who draw it; and the straps that hold somebody on it, by themselves, for they may be cut or snap. Both are laid against the back of whoever lies on it: heels at the origin, head up y, face to +z.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildTravois, buildTravoisStraps } from 'roamwright/geometry/props/travois.js';

const frame = new GeometryBuilder();
buildTravois(frame, { shaft: 0x6a5438 });
const straps = new GeometryBuilder();
buildTravoisStraps(straps); // hidden when he breaks them
```

## A tray with a meal on it, a pile of trays, or a trolley for the used ones

`tray` of `geometry/props/tray-parts.js`. A tray and what lies on it: the tray itself, the settings of a meal in their places, a pile of trays, and the trolley the used ones are pushed into. Each stands upright at its joint, x across and the eater's side to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { cutlery, tray } from 'roamwright/geometry/props/tray-parts.js';

const into = new GeometryBuilder(),
  { places } = tray(into, { wide: 0.46, deep: 0.36, color: 0x6b4a34 });
cutlery(into, { at: places[3].at }); // a fork, a knife and a spoon beside the plates
```

## A trodden road, a drove or a causeway of mud over a plain or a flood, with ragged edges

`beatenWay` of `geometry/props/beaten-way.js`. Ways that feet and hooves have made: a broad strip of trodden earth, paler or redder than the land beside it, whose edges are ragged and whose middle lies a little higher. It lies on level ground, or floats on a flood; the clods and rags that come away from its sides are a part of their own, so that a scene may let them drift.

```js
import { GeometryBuilder } from 'roamwright';
import { beatenWay, wayRags } from 'roamwright/geometry/props/beaten-way.js';

const told = { long: 118, wide: 5.4, spreads: 0.02, wanders: 0.8, earth: 0x8f6150 };
beatenWay(new GeometryBuilder(), told);
wayRags(new GeometryBuilder(), { ...told, side: -1 });
```

## A trunk, a bough, a root, a stalk or a cap, for a plant or a dead tree of my own

`bole` of `geometry/props/growth-parts.js`. What grows, and what is left of it: a trunk whole, sawn or snapped, standing or fallen, its boughs and roots, the plate of earth a storm tears up with them, a stalk and a mushroom's cap. Each goes on from its joint: a bough and a root along its front, the rest upright.

```js
import { bole, bough } from 'roamwright/geometry/props/growth-parts.js';

const { boughs, roots } = bole(into, { high: 5, thick: 0.4, boughs: 6, roots: 5, top: 'whole' });
for (const fits of boughs) bough(into, { at: fits.at, fits, forks: 3 });
```

## A trunk, a neck, a head or legs, for a beast of my own

`trunk` of `geometry/animals/creature-parts.js`. What a creature's body is put together from: a trunk, a neck, a head, legs, and a tail (creature-tail.js). Each is told in plain words and metres, writes its bones and its flesh into a creature's shape (creature-shape.js), and gives back the places where others stand on it. What lies on the skin (horns, hooves, a mane, a coat) is in creature-wear.js.

```js
import { leg, trunk } from 'roamwright/geometry/animals/creature-parts.js';
import { buildOfShape, createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';

const shape = createCreatureShape();
const { hips, shoulders } = trunk(shape, { high: 1.4 }); // metres; what it gives back are the places where others stand on it
leg(shape, { at: hips.at, fits: hips, foot: 'cloven' }); // a pair
leg(shape, { at: shoulders.at, fits: shoulders, foot: 'cloven' });
const build = buildOfShape(shape); // what its skins, its skeleton and its steps are made from
```

**Shown by:** [small-world-creatures.js](../../examples/small-world-creatures.js).

## A tuft of a plain's or a dry land's grass, near and far

`tussockGeometry` of `geometry/plants/plant-tussock.js`. A tussock of bunch-grass as a shape to instance, near and far: stiff blades by the hundred out of a few crowns grown together, last year's hanging in a skirt about them, seed stalks standing over it, and at its foot the soil it holds, dead leaves and young grass. Drawn by `rendering/plants/plant-material.js`. Worker-safe.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { GRASSES, tussockGeometry } from 'roamwright/geometry/plants/plant-tussock.js';

const [near, far] = [false, true].map(far => tussockGeometry(mulberry32(7), far, GRASSES.bunchGrass));
console.log(near.attributes.position.count > far.attributes.position.count);
```

**Gives back:** In the layout of `geometry/plants/plant-parts.js`, its root at the origin.

## A turban, a tall felt cap, a beret, a brimmed hat or a fur cap on somebody's head

`crownOfOld` of `geometry/people/headwear-of-old.js`. What was worn on heads before the caps of today: a cloth wound round and round over a cap, a tall cap of felt, one whose end falls down the back, a skullcap, a soft flat bonnet, a round hat with a brim, a cap edged with fur. Each is a crown of numbers with a wound cloth, a rolled edge, a brim or a fall to it, so that other numbers make another: a rank's, a trade's, a people's. A look has one as `has: [['turban', 0xe8e2d4, { turns: 9 }]]` (crowd-today.js).

```js
import { crownOfOld } from 'roamwright/geometry/people/headwear-of-old.js';

// a wide hat of straw for work in the field, from the numbers of a round one
const look = { name: 'reaper', does: ['walk'], wears: [{ cut: 'tunic', colour: 0x8a7a5a }], has: [['round hat', 0xc8a860, { cloth: 'knit', brim: { out: 0.17, droop: 0.03 } }]] };
const { half } = crownOfOld('round hat'); // half its breadth and half its depth, metres
```

## A turnstile with three arms, a card gate of a library, a station or a sports hall

`armGate` of `geometry/props/gate-parts.js`. What stands across a way in and lets one through at a time: a case with three arms that turn, or with panes that slide aside, and a place to hold a card to.

```js
import { armGate } from 'roamwright/geometry/props/gate-parts.js';

armGate(into, {}); // the way is at its right, as one goes towards -z
armGate(into, { closed: 'pane', pane: 0.45 }); // a library's
armGate(into, { closed: 'none', shown: 0xb8402c }); // the last of a row, or one that is out of use
```

## A value that follows keys in time, easing from one to the next

`easedKeys` of `math/numbers/eased-keys.js`. What a row of keys says at a moment: each key is a time and as many numbers as one likes, and between two keys every number goes over smoothly, at rest at both. The way of a thing through a film, a light that rises, a door that opens and shuts.

```js
import { easedKeys } from 'roamwright/math/numbers/eased-keys.js';

const WAY = [[0, 0, -20], [4, 0, 2], [9, 30, 2]]; // seconds, x, y
const at = [0, 0];
easedKeys(WAY, 2, at); // at is now [0, -9]
```

**Gives back:** `out`.

## A visitor or people standing on something that moves and turns under them

`createMovingGround` of `motion/solids/moving-ground.js`. Ground that drifts and turns: what a visitor walks on and is stopped by on a flying rock, a great raft or a beast's back. The ground is known in the thing's own frame; here it is asked in the world's.

```js
import { createMovingGround } from 'roamwright/motion/solids/moving-ground.js';

const raft = { position: { x: 100, y: 2, z: 0 }, rotation: { y: 0.4 } }, // a mesh or a group
  ground = createMovingGround(raft, { reach: 10, below: -1, above: 6, on: () => ({ heightAt: () => 0.3, blocked: () => false }) });
ground.at(101, 0, Infinity); // 2.3
```

**Gives back:** `at(x, z, ceiling)`, the height of its ground under a ceiling, or -Infinity; `wallBetween(x, z, toX, toZ, feet)`; and `point([x, z])`, a place of its own in the world.

## A visitor who flies in at a door

`createCloseQuarters` of `motion/visitor/close-quarters.js`. Flying into a building and about in it: how near a flyer is to going in at a door, or that they are within, and which way that door draws them, so that one who flies at it goes through it and not against the wall beside. `createPlayer` asks it as `quarters` of its space: near a door and indoors it flies slowly and closer to the walls than under the open sky.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { createCloseQuarters } from 'roamwright/motion/visitor/close-quarters.js';

const school = {
  name: 'School',
  at: [0, 0],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
};
const quarters = createCloseQuarters([readBuilding(school)]);
quarters({ x: 6.8, y: 4, z: 13, yaw: 0 }).share > 0; // true: before the door, and looking at it
quarters({ x: 6.8, y: 4, z: 13, yaw: Math.PI }).share; // 0: looking away
```

**Gives back:** Where a flyer is, `y` at their eyes: `share` is 0 under the open sky and 1 within or in a door, and the rest are the metres to the middle of the way through that door. The same object is given each time.

## A wagon, a rock or a crate that slides off a bridge, a cliff or a deck

`createEdgeFall` of `motion/physics/over-edge.js`. A heavy thing that slides over an edge: a wagon off a bridge, a boulder off a ledge, a chest off a deck. It creeps, gathers speed, tips about the edge as its middle passes it, and falls with the speed and the turn it has by then. No Three.js; metres, seconds and radians.

```js
import { createEdgeFall } from 'roamwright/motion/physics/over-edge.js';

const wagon = createEdgeFall({ reach: 2.9, slides: 3.6 }),
  way = { out: 0, down: 0, turned: 0 };
wagon.at(5, way);
console.log(way.down > 1); // true: half a second into its fall
```

**Gives back:** `at`: how far it has gone out over the edge, how far down, and how far it has turned over, so long after it is let go; `falls`: when it leaves the edge.

## A waiter with a tray, a street seller, a street musician, a police officer, a ticket seller or an angler among a town's people

`tradesOf` of `geometry/people/street-trades.js`. Those whose work is in the streets of today, as looks beside the everyday ones (looks-today.js): a waiter with a tray, sellers in their aprons' colours, a player with a long-necked lute, one in a cap and one in a scarf, anglers with their rods, police with belt and cap, and who sells tickets in red to those who pass. They are met only where a world puts them, by the part they have there: a seat whose `role` is `serve`, `sell`, `play`, `fish`, `guard` or `hawk`, or whose `look` names them (`createOpenWalkers`' `seats`).

```js
import { tradesOf } from 'roamwright/geometry/people/street-trades.js';

const trades = tradesOf('waiter', 'lute player'); // for `createStreetLife({ characters: trades, ... })`
const seats = [{ x: 4, z: 2, yaw: 0, role: 'serve' }, { x: 9, z: -3, yaw: 1.2, role: 'play' }];
const mine = { ...trades[1], name: 'my player', has: [['lute', 0x3a2a1c], ['cap', 0x7a2f2a]] }; // another player, by a row of one's own
```

**Gives back:** For `characters` of `createStreetLife` or `todaysCrowd`. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [times-square/crowd.js](../../examples/times-square/crowd.js).

## A walk of boards on piles round a pond or along a bank

`boardwalk` of `geometry/towns/boardwalk-parts.js`. A walk of boards on piles along a bank, as a part of a recipe: straight, bent, or right round a pond. It lies level and its piles go down to whatever is under them. It says what carries a walker, what stops one, and where a lamp hangs. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { boardwalk } from 'roamwright/geometry/towns/boardwalk-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 }); // with `groundAt(x, z)` its piles reach the bed
boardwalk(into, { round: [22, 17], pieces: 36, tall: [5, 17, 27] }); // round a pond, three of its piles tall enough for a lamp
boardwalk(into, { points: [[0, 30], [8, 34], [20, 34]], wide: 2 });
```

## A wall corner without a sharp edge, a worn edge of plaster

`layBead` of `geometry/premises/soft-corners.js`. Where two walls meet and stand out into a room their edge is rounded, as plaster is by hand and by the years: a narrow bead shaded as one curve, and the same round the edge of a window's opening. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { layBead } from 'roamwright/geometry/premises/soft-corners.js';

const faces = new CityFaces();
faces.use(SURFACE.paint, [0.8, 0.8, 0.76], 0.2, 0);
layBead(faces, { at: [4, 2], looks: [[0, 1], [1, 0]], up: [0, 3] }); // of two walls that look along z and along x
```

## A wall of dressed stone, a buttress, a round tower, an arched gateway, a long stair, a paved floor, a parapet with merlons, spikes on a wall against climbers

`courseWall` of `geometry/towns/masonry-parts.js`. Dressed masonry as parts: a wall laid in courses, whole or ruined and with an opening, a wall with an arched way through it, a stepped buttress, a round tower, a long flight of steps, a floor of flags, a parapet with its merlons, spikes along a wall's head. They stand among a house's own parts in one recipe, each on its joint, its front to +z, and are built into a house's site (`houseKit.site`). Where a wall is seen only from afar, `yardWall` (stonework-parts.js) is one block and far lighter. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { battlement, courseWall, flagFloor, roundTower, stairFlight } from 'roamwright/geometry/towns/masonry-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { top } = courseWall(into, { long: 14, high: 4, thick: 1, opening: [6, 8, 2.6] }); // a doorway 2 m wide in its middle
battlement(into, { at: top.at, long: 14 });
flagFloor(into, { ahead: 3, wide: 14, deep: 5, size: 1.2 });
roundTower(into, { aside: 9, pair: true, wide: 5, high: 9, loops: 6 });
stairFlight(into, { ahead: -9, long: 6, rise: 3, wide: 4, cheek: 0.5 }); // up to its back
```

## A wall of moving light on a front, round a corner or round a drum

`arcLine` of `geometry/towns/screen-walls.js`. Walls of moving light as shapes: a screen follows any line on the ground plan, so it lies flat on a front, bends with it, folds round a corner or closes round a drum; it can be one picture or a wall of boards, have windows left free in it, stand before the wall on a frame of steel. What it shows is `rendering/light/screens.js`'s. Worker-safe.

```js
import { arcLine, buildScreens } from 'roamwright/geometry/towns/screen-walls.js';

const { panels, face } = buildScreens([
  { line: [[0, 0], [14, 0]], up: [5, 13] }, // flat, looking to +z
  { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }, // folded round a corner
  { line: arcLine([50, 0], 9, 0.2, Math.PI - 0.2), up: [10, 40], holes: { size: 1.7, apart: [5, 6] } }, // round a drum
  { line: [[60, 0], [100, 0]], up: [4.5, 17], cells: [4, 2] }, // eight boards
]);
panels.length; // 11
face.index.length / 3; // its triangles
```

**Gives back:** The points, as `ScreenRow` wants them. **Shown by:** [times-square/signs.js](../../examples/times-square/signs.js).

## A wall of obsidian or black glass in a cliff, with shapes that move inside it

`glassCut` of `geometry/land/glass-cut.js`. A cut through a vein of black glass in a mountainside: one upright polished face, thirty paces or so long, under a broken crest, with a smoky sheet behind it, steps of native rock that go back into the mountain, and blurred figures that seem to stand within the glass. Obsidian, jet, a wall of frozen magma. The rocks heaped at its ends and along its crest are the world's own: the function gives back where they belong. Worker-safe.

```js
import { GeometryBuilder, mulberry32 } from 'roamwright';
import { glassCut } from 'roamwright/geometry/land/glass-cut.js';

const [glass, smoke, shades, rock] = [1, 2, 3, 4].map(() => new GeometryBuilder());
const { point, crest } = glassCut({ glass, smoke, shades, rock }, { x: 0, z: 0, ground: 12, high: 9, random: mulberry32(3) });
console.log(point(0, 0, crest(0.5))); // the lip over its middle
```

**Gives back:** `point` is the place so far behind the face, along it and up in the world; `crest` the height of its lip at a share of its length, 0 to 1; `half` half that length.

## A wall of sorcery or energy that stands up across a road or before an army

`createEnergyBreakers` of `rendering/effects/energy-breakers.js`. Two walls of light that break against each other: a spell raised over a road, a power let loose along a front, a reactor's leak. Each is a curtain with an irregular crest, veined where it flickers and dark at its foot, and they run to and fro against one another, so that where they cross keeps changing. One material, two draws, nothing allocated while they run.

```js
import { createEnergyBreakers } from 'roamwright/rendering/effects/energy-breakers.js';

const breakers = createEnergyBreakers({ long: 80, high: 9, seed: 4 });
scene.add(breakers.group);
breakers.update(1 / 60, 0.5); // each frame: half as high as they can be
```

**Gives back:** `update` moves them on by `dt` seconds; where the group itself is scaled to raise them, tell it that scale as `rise` and the front keeps its length.

## A wall or a fence that steps with the ground, or how uneven the ground is under something

`steppedLengths` of `geometry/ground/stepped-lengths.js`. What stands over uneven ground in pieces: a straight run cut into lengths that each step with the ground under it, a wall, a fence, a row of palings; and how far the ground rises and falls under something with a level foot, to bed it by or to leave it out.

```js
import { groundSpan, steppedLengths } from 'roamwright/geometry/ground/stepped-lengths.js';

const groundAt = (x, z) => 0.1 * x + 0.02 * z;
const rows = steppedLengths([0, 0], [30, 8], 4).map(({ x, z, turn, long }) => ({ kind: 'fieldWall', x, z, turn, parts: { wall: { long } } }));
const [low, high] = groundSpan(groundAt, { x: 12, z: 3, wide: 2, deep: 1.2, turn: 0.4 });
const isLevel = high - low < 0.3;
```

**Gives back:** The middle of each, and its turn: its own x runs along the way.

## A wall or a maze of living roots, or roots that lie over the ground like a net

`rootWall` of `geometry/plants/root-wall.js`. Walls of living roots as high as a house, for a maze, a hedge round something that keeps itself shut, or the bank of a drowned wood: a dark mat with a ragged top at the heart, great roots that rise out of the ground along it like boles, and others woven along its faces; and single roots that lie over the ground, now under the earth and now out of it.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { groundRoot, rootNet, rootWall } from 'roamwright/geometry/plants/root-wall.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const [roots, crowns] = [new GB(), new GB()],
  random = mulberry32(4);
rootWall(roots, crowns, { from: [-10, 0], to: [10, 4], height: 7, way: 1, random, noise: createNoise(4) });
groundRoot(roots, { x: 0, z: 9, turn: 0.4, length: 14, radius: 0.3, depth: 1, random, groundAt: () => 0 });
rootNet(roots, { count: 40, place: random => [random() * 60 - 30, 20 + random() * 30], random, groundAt: () => 0 });
```

## A wall or a tower that leans before it falls, or a slab, a lid or a door that is heaved over on its edge

`createFootLean` of `motion/machines/heavy-lean.js`. Leans what is heavy about its foot or its edge, as a scene tells it: a tower that groans, sinks and hangs over before it falls, a slab that people heave over against a wall. How fast it goes is the caller's: rows of a cue (`createSetMotion`), its own weight (`createTopple`, motion/physics/topple.js) or the hands that push it.

```js
import { Group, Mesh, BoxGeometry, Vector3 } from 'three';
import { createEdgeTurn, createFootLean } from 'roamwright/motion/machines/heavy-lean.js';

const tower = new Mesh(new BoxGeometry(4, 12, 4).translate(30, 6, 8)), // built where it stands
  lean = createFootLean(tower, { axis: new Vector3(0, 0, 1) });
lean(0.07, 0.3); // a little toward -x, its foot 0.3 m down
lean(0); // upright again

const carried = new Group(), // what the scene moves
  slab = new Group(), // its far edge at its origin, the slab before it
  turn = createEdgeTurn(carried, slab, { half: 1.5 });
carried.position.z -= 0.75; // its middle is half-way to the edge
console.log(turn()); // 0.5: and it stands half over on that edge, which has not moved
```

**Gives back:** Sets it so many radians over and so many metres down, counted from how it was built.

## A wall that leans outward, a battered wall, an outside wider at its top than at its foot

`leansOf` of `geometry/premises/leaning-fronts.js`. Fronts that lean: a front that says `lean` (radians, outward; less than 0 is a batter, inward) keeps its foot where the plan has it and goes out as it rises, and its neighbours go with it at the corner. What fills its holes stays upright, so its windows and doors lie the deeper in it the higher they are. Worker-safe.

```js
import { buildOutside } from 'roamwright/geometry/premises/building-outside.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { leansOf } from 'roamwright/geometry/premises/leaning-fronts.js';

const building = readBuilding({
  name: 'Gallery',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 5, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
  front: { lean: 0.06 },
});
console.log(leansOf(building.fronts).size, buildOutside(building).faces.faces > 0); // 4 true: its walls stand out 0.3 m at the top
```

**Gives back:** For those that move, the way each of their ends goes in a metre of height, `[x, z]`.

## A wall under ivy or creeper

`wallCreeper` of `geometry/props/wall-creeper.js`. A creeper that covers a wall: its stems fork up from a foot, and over them its leaves lie like slates, thick in the middle and thin at the rim.

```js
import { GeometryBuilder } from 'roamwright';
import { wallCreeper } from 'roamwright/geometry/props/wall-creeper.js';

const green = new GeometryBuilder();
wallCreeper(green, { wide: 5, high: 9, top: 0.3 }); // a green cone up the end wall of a house
wallCreeper(green, { wide: 8, high: 3, top: 1, leaf: [0x8a2f22, 0xa4452a] }); // a whole low wall, red in October
```

## A wall with round-headed openings in tiers, a barrel skylight, the parapet or rail of a gallery, a terrace or a stair

`piercedWall` of `geometry/props/hall-parts.js`. What gives a hall of several storeys its shape: a wall with openings in tiers, their heads round, pointed, flat or a shallow bow; a skylight over it, round like a barrel or pitched; and the edge of a gallery or a stair, a solid parapet, rails, bars or glass, along any line. Stations, arcades, stores, cloisters, palm houses and schools are made of these.

```js
import { GeometryBuilder } from 'roamwright';
import { barrelSkylight, edgeRail, piercedWall } from 'roamwright/geometry/props/hall-parts.js';

piercedWall(new GeometryBuilder(), { wide: 18, high: 10.5, across: 5, tiers: [{ foot: 0, high: 3 }, { foot: 3.5, high: 3 }, { foot: 7, high: 3 }] });
piercedWall(new GeometryBuilder(), { wide: 3, high: 6, across: 1, thick: 0.4, tiers: [{ foot: 0.8, high: 4.8 }], bars: [3, 6] }); // one tall window
barrelSkylight(new GeometryBuilder(), { wide: 8, long: 20 });
edgeRail(new GeometryBuilder(), { line: [[-4, 0, 0], [4, 0, 0], [4, 0, 6]], make: 'solid' });
```

## A wall, a gate or a court sheathed in the light of a power

`createWallSheen` of `rendering/effects/wall-sheen.js`. A sheen of light that stands over a line on the ground, as a power does over the walls it guards: brightest at its foot and fading to nothing at its head, over every side of a court or along one wall. It adds light and hides nothing. One draw.

```js
import { createWallSheen } from 'roamwright/rendering/effects/wall-sheen.js';

const sheen = createWallSheen([[-30, 20], [30, 20], [30, -20], [-30, -20]], { closed: true, rise: 19, color: [0.78, 0.66, 0.92] });
scene.add(sheen);
sheen.material.opacity = 0.4 + 0.1 * Math.sin(seconds); // it breathes
```

**Gives back:** Its foot on the ground; the opacity of its material may be set at each frame.

## A wall, a roof, a door or a chimney for a house of my own kind

`drumWall` of `geometry/towns/house-parts.js`. The parts of a house: walls round a box or a drum, a gabled, hipped, coned or domed roof, a cornice, a corbelled head, a chimney, a door and a window. The house kit's own houses are made of these, and a kind of your own takes them too. A part stands upright on its joint, its front to +z, and is built into a house's site (`houseKit.site`). Whatever it is not told, it takes from the house's style. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coneRoof, drumWall } from 'roamwright/geometry/towns/house-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const kit = houses.kitNew();
const into = houses.site(kit, { seed: 4 }); // a tower with no house and no recipe round it
const { eaves } = drumWall(into, { high: 7, wide: 5, narrows: 0.8, wall: 0xb9ae98 });
coneRoof(into, { at: eaves.at, fits: eaves, rise: 3, roof: 0x8c4c38 });
```

**Shown by:** [small-world-mill.js](../../examples/small-world-mill.js).

## A waste bin with a lid or a bag, a wet floor sign, a mop and bucket

`lidBin` of `geometry/props/cleaning-parts.js`. What a house is kept clean with: a bin with its lid, square on wheels or round with a bag in it, the folded sign that warns of a wet floor, a mop in its bucket. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { lidBin, mopBucket } from 'roamwright/geometry/props/cleaning-parts.js';

const into = new GeometryBuilder();
lidBin(into, { round: true, wide: 0.5, high: 0.7, opened: 0 });
mopBucket(into, { color: 0x2f6fb0 });
```

## A waterskin or a wineskin lying in a camp, in a boat or on a saddle, full or empty

`waterskin` of `geometry/props/waterskin-part.js`. A skin for water or wine, lying where it was put down: the hide of a small beast sewn along its sides, a neck of horn with its stopper, and the cord it is carried by. The one a figure holds upright in its hand is the thing `heldWaterskin`.

```js
import { GeometryBuilder } from 'roamwright';
import { waterskin } from 'roamwright/geometry/props/waterskin-part.js';

const { neck } = waterskin(new GeometryBuilder(), { long: 0.6, full: 0.4, hide: 0x4a3626 });
```

## A weather vane in the shape of a winged beast or a demon, on a pike at a parapet

`wingedVane` of `geometry/props/winged-vane.js`. A weather vane beaten into a grinning winged demon, bat's wings, horns and a barbed tail, that swings on the end of an old pike; and the pike itself, clamped to the face of a wall. The vane is a thing by itself, so that a page can turn it after the wind.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { clampedStaff, wingedVane } from 'roamwright/geometry/props/winged-vane.js';

const iron = new GeometryBuilder();
const { tip } = clampedStaff({ metal: iron }, { high: 3.15 }); // stands before the wall behind it
const vane = new GeometryBuilder(); // a mesh of its own, set down at `tip` and turned about y
wingedVane({ metal: vane }, { span: 1.5 });
```

## A weathervane, a flag's staff or a sign that turns with the wind

`vaneInWind` of `motion/weather/vane-turn.js`. A weathervane that swings with the wind: it eases round to it the shorter way, and trembles a little at its end.

```js
import { vaneInWind } from 'roamwright/motion/weather/vane-turn.js';

const vane = { rotation: { y: 0 } }, // a mesh, its head along +z
  turn = vaneInWind(vane);
turn({ x: 3, y: 1 }, 12.5, 1 / 60); // each frame: the wind along x and z, the seconds so far, this frame's own
```

**Gives back:** To be called each frame; `wind.y` is the wind along z.

## A weaver's or a tailor's room: loom, dress form, sewing machine, cloth and yarn

`floorLoom` of `geometry/props/textile-parts.js`. What cloth is woven, cut and sewn with: a loom that stands on the floor with its warp and what is woven of it, a dress form with a half-made garment pinned to it, a sewing machine, rolls of cloth on end, cones of yarn.

```js
import { clothRolls, tailorsForm, floorLoom, sewingMachine, yarnCones } from 'roamwright/geometry/props/textile-parts.js';

floorLoom(into, { wide: 1.5, warp: 0xe5dcc8, wefts: [0x8a3b2a, 0x2f4f6a] });
tailorsForm(into, { draped: 0xf0ece0 }); // a first fitting in plain cotton
sewingMachine(into, { body: 0x2f3034 });
```

## A well whose bucket goes up and down

`createWellGear` of `rendering/props/well-gear.js`. What moves at a well: the crank on its windlass, the bucket and the rope it hangs by, in step with whoever of a crowd turns the crank (`windlass`, motion/crowds/crowd-pose.js). The well itself is a still thing (`propWell`, or the `well` of the things); this hangs its gear in it. All the wells of a place share their shapes, and a well out of sight is neither drawn nor moved.

```js
import { Group, MeshStandardMaterial } from 'three';
import { createWellGear } from 'roamwright/rendering/props/well-gear.js';

const square = new Group(),
  wells = createWellGear({ parent: square, material: new MeshStandardMaterial({ vertexColors: true }) });
wells.add({ x: 4, z: -2 });
wells.add({ x: 30, z: 11, phase: 5 }); // so far on in its turn: the `phase` of the one who turns it
wells.tick(12.5, { x: 0, z: 0 }); // each frame: the seconds gone by, and the place it is seen from
```

**Gives back:** `add` hangs a well's gear, its foot at `x`, `y`, `z`; `tick` moves what is near the eye, making nothing. **Ends:** `dispose()`.

## A well, a drinking trough, a bale of straw, straw on a stable's floor, a plough left standing

`wellCurb` of `geometry/props/farmyard-parts.js`. What stands about a farmyard, a stable or an inn's court: a well with its curb of stones and its windlass, a trough of stone or of planks, a bale of straw or hay in its cords, straw strewn over a floor, and a plough.

```js
import { GeometryBuilder } from 'roamwright';
import { bale, trough, wellCurb, windlass } from 'roamwright/geometry/props/farmyard-parts.js';

const yard = new GeometryBuilder();
const { foot } = wellCurb(yard, { wide: 2, high: 0.8, stone: 0xb3a78c });
windlass(yard, { fits: foot, high: 2.3 }); // its posts stand on either side of the curb
trough(yard, { long: 3, full: 0.7 });
bale(yard, { round: true, long: 1.2 });
```

## A wheel for a car, a cart with an engine or a machine that drives, or a chassis with two, three or more of them

`roadWheel` of `geometry/vehicles/vehicle-running.js`. What a vehicle of today runs on, as parts: `chassis`, which draws a plain frame or nothing and says where the wheels and all else stand, and `roadWheel`, a tyre on its rim with the dark well round it. A wheel turns by the way the vehicle goes, and one that steers turns into the bend, since every corner of it carries its axle: nobody has to move it. Worker-safe.

```js
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';
import { chassis, roadWheel } from 'roamwright/geometry/vehicles/vehicle-running.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { wheels } = chassis(into, { long: 2.4, wide: 1.1, axles: [0.3, 2], tracks: [0, 1.1], rails: 0.06 }); // three wheels
for (const wheel of wheels) roadWheel(into, { at: wheel.at, fits: wheel });
```

## A wheel of wood, for a cart, a barrow or a wall to lean on

`wheel` of `geometry/vehicles/cart-wheel.js`. The wheel of a cart, a wagon, a coach, a barrow or an engine of war: a hub turned from one block, spokes that lean out to a rim of felloes, and a tyre of iron round it; or, without spokes, a disc of planks. Worker-safe.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { wheel } from 'roamwright/geometry/vehicles/cart-wheel.js';

const yard = new GeometryBuilder();
wheel(yard, { high: 1.4, spokes: 12 });
wheel(yard, { at: new THREE.Matrix4().makeTranslation(2, 0, 0), high: 0.5, spokes: 0 }); // a disc of planks
```

## A wheel, a glass case, a grill with a flue or a striped roof for a stand or a cart in a street

`layWheels` of `geometry/towns/cart-parts.js`. The parts of a cart that sells in a street of today, in the frame of its middle: wheels, body with its painted boards, handle, case, grill with its flue, roof, and the walls of a wagon. `buildStreetCart` (`geometry/towns/street-cart.js`) puts them together. Each takes the whole of a `CartForm` and leaves out what that does not have. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { cartForm } from 'roamwright/geometry/towns/cart-forms.js';
import { layRoof, layWheels } from 'roamwright/geometry/towns/cart-parts.js';

const faces = new CityFaces(),
  stand = cartForm({ base: 'grill', wheels: { count: 4, radius: 0.2 } });
layWheels(faces, stand); // the wheels alone, under a counter of your own
layRoof(faces, stand); // and its striped roof
```

## A whiteboard or a blackboard on a wall, sliding in pairs or on wheels, with writing on it

`writingBoard` of `geometry/props/writing-board.js`. A board to write on before a class: white, black or green, fixed to a wall, in pairs that slide over each other, or on a stand with castors. What was written on it is lines, rows of words and a drawn figure or two, in the hand of its seed.

```js
import { writingBoard } from 'roamwright/geometry/props/writing-board.js';

writingBoard(into, { wide: 4.8, across: 2, sliding: 2 }); // a lecture hall's: two pairs of boards, one before the other
writingBoard(into, { surface: 0x2c4a3e, ink: [0xe8e6da], written: 0.8, frame: 0x6a4a30, stand: 'castors' }); // a schoolroom's of long ago
writingBoard(into, { wide: 0.6, high: 0.9, surface: 0x222424, ink: [0xe8e6da], stand: 'legs', tray: false }); // an inn's slate at its door
```

## A whole land's ground: turf, rock, fields, trails, a paved town, a camp, a lake's shore, and the plain past its border

`createSettledGround` of `rendering/land/settled-ground.js`. The ground of a settled country in one material: turf and scree in the colours its mesh carries, bare rock on its steeps, farmland, dry washes and herds' trails, a paved town with its gardens and lamps, a camp, the shore and the bottom of a lake, and the same plain running on past the border to the haze. Every part but the grain and the cover is laid only where a world gives it.

```js
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createGroundLight } from 'roamwright/rendering/land/ground-light.js';
import { groundMap } from 'roamwright/rendering/land/ground-maps.js';
import { createSettledGround } from 'roamwright/rendering/land/settled-ground.js';

const { uniforms, packedShadowGLSL } = createCloudField(),
  ground = createSettledGround({
    size: 2000,
    grain: groundMap(new Uint8Array(4).fill(180), 1, 1),
    cover: { map: groundMap(new Uint8Array(4), 1, 1), points: 1 },
    weather: { uniforms: { ...uniforms, uTime: { value: 0 }, uDamp: { value: 0 } }, shadeGLSL: packedShadowGLSL },
    light: createGroundLight({ uniforms: { uGroundLift: { value: 0.2 } } }),
    horizonLight: { value: [0, 0, 0, 1] },
  });
// ground.materialFor() for a mesh with `color`, `uv`, `aHorizon0` and `aHorizon1` attributes
```

**Gives back:** The ground's plain material; `bed`, for the bottom of a lake; `materialFor({ fields, trails, camp })`, the material of a piece that reaches those parts; `past()`, the materials of the plain past the border, near and far; and `patch(step, key)`, which adds a step to the shader of the ground and of all its variants (`patchLandMaterial`).

## A wicker or rattan chair for a garden, a court or a terrace

`wovenChair` of `geometry/props/woven-seat.js`. An armchair woven of cane, straw or plastic: its back and its arms are one wall round whoever sits in it, each strand before one upright and behind the next.

```js
import { GeometryBuilder } from 'roamwright';
import { wovenChair } from 'roamwright/geometry/props/woven-seat.js';

wovenChair(new GeometryBuilder(), { cane: 0x7a5836, cushion: 0xd8cfb8 });
```

## A windlass, a rope, a hook with its load or a counterweight for a machine of my own

`trestles` of `geometry/machines/gear-parts.js`. What turns, hangs and pulls in a machine: drums and the trestles they turn in, a wheel that men tread, blocks, ropes and chains, a hook with what it carries, a counterweight. A gate, a crane, a mill and an engine of war take them alike. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { drum, trestles } from 'roamwright/geometry/machines/gear-parts.js';

const yard = new GeometryBuilder();
const stand = trestles(yard, { wide: 1.4, high: 0.9 });
drum(yard, { at: stand.drum.at, fits: stand.drum, spikes: 4 });
```

**Shown by:** [small-world-crane.js](../../examples/small-world-crane.js).

## A windowless palace, a jumbled keep: blind masses of stone with thrust-out upper walls, ledges and broken roofs

`blindMass` of `geometry/towns/blind-parts.js`. A blind mass of stone, with neither window nor door: one block of a palace nobody people know built, of a jumbled keep, of a crag cut into walls. Set several of unlike breadths and turns against one another, and no two corners agree. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { blindMass } from 'roamwright/geometry/towns/blind-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const masses = blindMass(into, { wide: 30, deep: 38, high: 26, wall: 0x686964, places: [[0, 0, 0], [22, 0, 6, 0.4]] });
console.log(masses.length, masses[0].solids); // one of each place, and what bars a walker there
```

## A wing, a feather or a bird's head by itself

`birdPart` of `geometry/animals/bird-parts.js`. Parts of a bird to be had alone: its head, an open or a shut wing, a leg, its tail, one feather. Any kind's, or one's told in place: an eagle's wings for a statue, a goose's feather for a pen or a hat, a cock's tail on a mask. Each comes about the place where it joins: the neck, the shoulder, the knee, the root of the tail, the end of the quill. Metres, the bird's nose to +z.

```js
import * as THREE from 'three';
import { birdPart } from 'roamwright/geometry/animals/bird-parts.js';
import { birdGeometry } from 'roamwright/rendering/animals/bird-geometry.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';

const wing = new THREE.Mesh(birdGeometry(birdPart({ like: 'hawk', size: 3 }, 'wing')), creatureMaterial());
```

**Gives back:** Its arrays, for `birdGeometry`.

## A wood seen from afar, each tree one picture of itself

`bakeTreeImpostorRow` of `rendering/batches/tree-impostor-row.js`. Rasterize one real tree prototype into an impostor-atlas row, with no renderer or shader state.

```js
import { bakeTreeImpostorRow } from 'roamwright/rendering/batches/tree-impostor-row.js';

const oak = { geometry: tree, silhouette: 'round', crownColor: [0.1, 0.16, 0.05], trunkColor: [0.14, 0.1, 0.07] },
  { rgba, species } = bakeTreeImpostorRow(oak, { headings: 8, tileSize: 64 }); // on a worker
```

**Gives back:** `rgba`: the row's texels, `headings * tileSize` wide and `tileSize` tall, each channel as the atlas's; `species`: what the material reads of the tree (as `createTreeImpostorAtlas` gives it, its crown and trunk colours as `[r, g, b]`). **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js).

## A wooden jetty or a pier on piles, sound or broken off

`timberJetty` of `geometry/towns/timber-jetty.js`. A jetty of timber on piles, sound or wrecked: bays of planks between two rows of mooring piles, and past the last sound one, where a storm or a fire has had the rest, splintered boards that hang down, leaning piles broken off over the water and planks that drift.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { timberJetty } from 'roamwright/geometry/towns/timber-jetty.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
timberJetty(into, { bays: 4 }); // out over the water to +z
timberJetty(into, { aside: 20, bays: 1, lost: 3, water: 1.8 });
```

## A workshop's machines and its bench: a vice, a drill, a band saw, a kiln, a potter's wheel

`workBench` of `geometry/props/workshop-parts.js`. What a workshop of today is fitted with: a heavy bench with a vice, a board that keeps every tool in its place, a drill on its column, a band saw, a kiln, a potter's wheel driven by a motor. For a school of art or of building, a garage, a restorer's.

```js
import { bandSaw, benchVice, columnDrill, kiln, throwingWheel, workBench } from 'roamwright/geometry/props/workshop-parts.js';

const { edge } = workBench(into, { wide: 2, drawers: 2 });
benchVice(into, { at: edge.at });
columnDrill(into, { stands: 'floor' }); // or on a bench, by that bench's joint `top`
kiln(into, { round: true, high: 0.95 }); // one that opens upwards
```

## A wound where a blade or an arrow went in, on a body or a carcass

`wound` of `geometry/people/wound-part.js`. An open wound on somebody, or on a beast: torn flesh with a ragged rim, dark and wet at its middle, that stands a little proud of the skin round whatever made it. It lies on what it is worn on; blood soaked into cloth is `soakedStain` (geometry/props/worn-parts.js).

```js
import { GeometryBuilder } from 'roamwright';
import { wound } from 'roamwright/geometry/people/wound-part.js';

const into = new GeometryBuilder();
wound(into, { wide: 0.03 }); // where an arrow went in
wound(into, { wide: 0.02, high: 0.09, ragged: 0.4 }); // a cut
```

## A yurt or a ger: the tent of a people of the plains

`feltTent` of `geometry/props/plains-tents.js`. The tent of people who live by herds on open grass: felt lashed over a round wall of lattice, with a low cone of a roof and a painted door. For hides over poles, a cone or a dome, see `hideTent` of geometry/props/tent-parts.js.

```js
import { GeometryBuilder } from 'roamwright';
import { feltTent } from 'roamwright/geometry/props/plains-tents.js';

const into = new GeometryBuilder();
feltTent(into, { wide: 6.2, wall: 1.6, rise: 1.3, door: 0x8a3a24 });
```

## An anchor, a grapnel or a load let down on a rope while one looks

`createAnchorCable` of `rendering/ships/anchor-cable.js`. An anchor that is let down and hove up again on its cable, with knots on it to climb by if they are wanted: from a ship, an airship, a crane. The cable runs straight down from where it leaves her side.

```js
import { Group, MeshLambertMaterial } from 'three';
import { createAnchorCable } from 'roamwright/rendering/ships/anchor-cable.js';

const ship = new Group(), wood = new MeshLambertMaterial({ vertexColors: true });
const cable = createAnchorCable({ from: [-4.4, 3.1, 4.6], size: 1.8, knots: [12, 19], material: wood, parent: ship });
cable.pay(24); // so many metres of it are out
```

**Gives back:** `pay` says how much cable is out. **Ends:** `dispose()`.

## An ape that beckons, roars, climbs and shows what it holds

`createPrimateActing` of `motion/acting/primate-acting.js`. An ape (rendering/animals/primate-figure.js) as one of a film's cast. It walks on its knuckles, sits and strikes as its body does of itself; what else a scene asks by a pose is here: `reach`, it lifts one knuckle and beckons; `roar`; `climb`; lying down, it lies on its belly, and one that lies awake and is told whom to `watch` turns its head to them, waits, and then holds up what is in its fist for them to see. Dead, it lies on its side.

```js
import { createPrimateActing } from 'roamwright/motion/acting/primate-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { ape: createPrimateActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `bearing`, `place`.

## An aqueduct from a pump house, a walk on arches between two buildings

`arcadeWay` of `geometry/towns/arcade-parts.js`. An aqueduct or a raised way as a part of a recipe: a course on arches that runs straight out from what it lies on, dry or with water in it, and says where its piers stop a walker and where it ends. The arches are those of `buildArcadeBridge` (arcade-bridge.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { arcadeWay } from 'roamwright/geometry/towns/arcade-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 12, deep: 10, high: 13 });
const { end } = arcadeWay(into, { at: front.at, high: 8, long: 30, spans: 3, water: 0x45645d }); // `end`: over its last pier
```

## An arm, with a hand on it

`arm` of `geometry/people/arm-part.js`. An arm by itself, bare, from the shoulder to the wrist: the arm of the sculpted body everybody in the engine has, of any skin, size, age, build and length, straight or bent at the elbow. A hand stands on its wrist and takes on its form there, so that the two are one skin.

```js
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { arm } from 'roamwright/geometry/people/arm-part.js';
import { hand } from 'roamwright/geometry/people/hand-part.js';

const into = new GeometryBuilder(),
  { wrist } = arm(into, { skin: 0x3f6fae, bend: 0.6 }); // a blue arm, bent
hand(into, { skin: 0x3f6fae, at: wrist.at, fits: wrist }); // and its hand
// the same as a recipe, told once
assemble(into, { arm: { part: arm, bend: 0.6 }, hand: { part: hand, on: 'arm.wrist' } }, { skin: 0x3f6fae });
```

**Shown by:** [scenes-bench.js](../../examples/scenes-bench.js).

## An arrow on a road, a speed hump's paint, a disabled parking bay, yellow hatching

`roadArrow` of `geometry/ground/road-symbols.js`. What is painted on a road besides lines: arrows, humps in two colours, a bay for the disabled with its wheelchair, a hatched corner where nobody may stop. Each is told where it lies and which way it is read, and is given as areas for a laid ground. Worker-safe.

```js
import { roadArrow, roadHump, disabledBay, hatchedCorner } from 'roamwright/geometry/ground/road-symbols.js';

const areas = [
  ...roadArrow({ at: [0, 20], way: [0, -1] }), // straight on
  ...roadArrow({ at: [3, 20], way: [0, -1], turn: 1 }), // to the right
  ...roadHump({ from: [-3.5, 0], to: [3.5, 0] }), // rows of dashes from kerb to kerb
  ...roadHump({ from: [-3.5, -30], to: [3.5, -30], form: 'stripes', deep: 4 }), // a table with stripes along the way one drives
  ...disabledBay({ x: 10, z: 0, way: [0, 1] }),
  ...hatchedCorner({ points: [[12.5, -2.5], [12.5, 2.5], [14, 2.5], [14, -2.5]] }),
];
```

**Gives back:** Areas for `layGround`. **Shown by:** [bilkent/road-looks.js](../../examples/bilkent/road-looks.js).

## An awning over a shop or a window

`buildAwning` of `geometry/towns/city-awning.js`. The awnings over the shops and windows of a town of today: canvas over ribs and a front bar, sagging a little between them, on folding arms, on straight arms that let it drop steeply, or over the bows of a hood that is closed at its sides; plain, striped or edged, its front hanging in scallops or straight, let down more or less far. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildAwning } from 'roamwright/geometry/towns/city-awning.js';

const work = { walls: new CityFaces(), level: 0, dress: { awning: { colour: [0.02, 0.05, 0.2] }, wear: 0.3, seed: 4 } }; // as a house gives it
buildAwning(work, [0.3, 4.7], 3.4, 0.8); // on folding arms, as the house is dressed
buildAwning(work, [0.3, 4.7], 3.4, 1, { kind: 'drop', pattern: 'edged', edge: 'straight' });
buildAwning(work, [0.3, 1.9], 2.9, 1, { kind: 'hood', out: 0.9, fall: 0.9, pattern: 'plain' });
```

## An engine of war of my own

`mangonelFrame` of `geometry/machines/siege-parts.js`. What the engines of a siege are made of: the frames of a trebuchet and a mangonel, the arm, the sling and the shot they throw, a great bow's stand, stock and arms, a tower that is rolled to a wall, a ram's house and its log. All face +z, where they throw and strike. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { mangonelFrame, throwingArm } from 'roamwright/geometry/machines/siege-parts.js';

const camp = new GeometryBuilder();
const { skein } = mangonelFrame(camp, { long: 3.2, wide: 1.2 });
throwingArm(camp, { at: skein.at, fits: skein, cup: true });
```

## An entrance hall, a foyer or a coffee house furnished with groups of things and not with single ones

`studyTables` of `geometry/rooms/furniture-groups.js`. Things that belong together, set down as one: chairs round a table, tables to study at, a corner to wait in, a porter's desk with all that is on it, what is before an outer door, a coffee house. Each gives rows of data, as a room's `things` or as a use. Worker-safe.

```js
import { lounge, porterDesk, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';

const things = [...porterDesk([2, 1.4, 0], { color: 0x8a5c38 }), ...lounge(0xd8702a, [6, 3]), ...studyTables(0x3b5a78, [6, 8], [9, 8])];
const plan = { name: 'house', storeys: [{ height: 3.4, rooms: { name: 'hall', things, doors: [{ at: [4, 0], wide: 1.8 }] } }] };
```

**Gives back:** Rows for a room's `things`. **Shown by:** [bilkent/buildings/a-h-ma.js](../../examples/bilkent/buildings/a-h-ma.js), [bilkent/buildings/ab.js](../../examples/bilkent/buildings/ab.js).

## An exercise bicycle, a cable machine, a pile of mats, a mirror along a wall, a trophy

`pedalBike` of `geometry/props/gym-parts.js`. What fills a room to train in, beside the weights and the belts of sport-parts.js: a bicycle that stays where it is, a tower with a cable to pull, a pile of mats, a mirror along a wall, and the cup that was won.

```js
import { pileOfMats, pedalBike, pullTower, wallMirror, wonCup } from 'roamwright/geometry/props/gym-parts.js';

pedalBike(into, { shown: 0x7fb7c8 }); // its joint is the floor under its middle; who rides it faces -z
pullTower(into, { seat: 0 }); // without its bench, to stand at
pileOfMats(into, { many: 9, colors: [0x2f5f9a, 0x2b2d33] });
wallMirror(into, { wide: 6, panes: 4 }); // its joint is the middle of its own foot, the wall behind it: hang it as high as it is to be
wonCup(into, { high: 0.42 });
```

## An exhibition, a museum or a showroom: plinths, glass cases, screens, framed pictures and the lamps on them

`plinth` of `geometry/props/exhibit-parts.js`. What an exhibition is hung on and stands on: a plinth, a glass case over it, a screen on feet with pictures on both sides, a frame round a picture, a rail under the ceiling with lamps that point where they are told.

```js
import { displayScreen, framedPicture, plinth, vitrine } from 'roamwright/geometry/props/exhibit-parts.js';

const { top } = plinth(into, { wide: 0.4, high: 1.05 });
vitrine(into, { at: top.at, fits: top, high: 0.35 }); // glass over what lies there
framedPicture(into, { wide: 0.7, high: 0.9, shows: 'fields', frame: 0x1c1b1a }); // on a wall, its middle at the joint
```

## An eye that opens in a dark room and closes in the sun

`createEyeAdaptation` of `rendering/picture/eye-adapt.js`. The eye's adaptation: how bright the picture is, metered on the card each frame (centre-weighted, as a camera meters) and followed slowly, so that stepping from the street into a dark room opens the eye over a second or two, and facing a bright sky closes it. The meter never leaves the card (no reading back, which would stall the frame): the scene is boiled down to one texel of mean log brightness, and a second texel follows it over time; the final pass reads that one (tEye). The eye adapts only round what the hour leads one to expect (ref, from the sun's height), and by a part of the difference, held within a stop or so: night stays night and noon noon, as they were graded; what changes is a dark room, a bright sky.

```js
import { createEyeAdaptation } from 'roamwright/rendering/picture/eye-adapt.js';

const { adaptEye } = createEyeAdaptation();
```

**Gives back:** `adaptEye(renderer, sceneTexture)` once a frame with the picture before tone mapping; `eye.level` is a texture of one texel that the final pass reads; `eyeMaterials` are its passes, to be compiled ahead.

## An eye, in a face or by itself

`eye` of `geometry/people/eye-part.js`. An eye by itself: the ball with its clear dome, its white, iris and pupil. It lies between the lids of a face (face-part.js), or in whatever else has an eye: a doll, a mask, a third one in a brow, a beast of one's own.

```js
import { GeometryBuilder } from 'roamwright';
import { eye } from 'roamwright/geometry/people/eye-part.js';

const into = new GeometryBuilder();
eye(into, { iris: 0xc9a13b, pupil: 'slit' }); // a cat's
```

## An insect, a spider or a swarm of my own

`insectCrowd` of `geometry/animals/insect-kinds.js`. Small many-legged things as kinds of creature: flies, wasps, bees, moths, butterflies and dragonflies, and on foot ants, beetles, spiders and crabs, by name with their length; and new ones told by how they differ from one that is there. For one alone `createCreature` (rendering/animals/creature-figure.js); for many `insectCrowd`, whose answer is spread into what a swarm or a crowd of walkers takes.

```js
import { insectCrowd } from 'roamwright/geometry/animals/insect-kinds.js';
import { movingHide } from 'roamwright/rendering/animals/creature-material.js';
import { createInsectSwarm } from 'roamwright/rendering/animals/insect-swarm.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('creature', 'fen hornet', {
  title: 'Fen hornet',
  breed: { like: 'wasp', long: 0.04, stout: 1.2, wing: 1.3 },
  coat: { color: 0x2a3a2a, mark: 0x9ac23a },
});
const swarm = createInsectSwarm({ ...insectCrowd('fen hornet'), count: 30, manner: 'hover', anchors: [0, 1, 0], eye: camera.position, material: movingHide });
```

**Gives back:** Its skins; its length and how near one has its full skin, metres; and how it moves.

## An iron cap to put on and take off

`skullcap` of `geometry/people/skullcap.js`. An iron cap that is put on and taken off. It stands on its brim, where it meets the head.

```js
import { GeometryBuilder } from 'roamwright';
import { skullcap } from 'roamwright/geometry/people/skullcap.js';

skullcap(new GeometryBuilder(), { iron: 0x645f54 });
```

## An iron fence round a garden, a park or a monument in a town of today

`buildIronFence` of `geometry/towns/iron-fence.js`. A fence of iron bars round a garden, a yard or a monument in a town of today, as the town's own faces: posts with their knobs, two rails, upright bars between them with points, rings or nothing on their heads, on a low wall or on the ground. It follows its line round any corner and over any slope, and leaves open what it is told to. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { IRON_FENCES, buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';

const faces = new CityFaces();
buildIronFence(faces, { line: [[0, 0], [9, 0], [12, 5]] }); // knee-high round a planted bed
buildIronFence(faces, { ...IRON_FENCES.park, line: [[0, 20], [30, 20]], open: [[13, 16]] }); // tall and pointed on a low wall, with a way in
buildIronFence(faces, { ...IRON_FENCES.hoops, line: [[0, 40], [14, 40]], heightAt: x => x * 0.06 }); // bent hoops along a lawn, up a slope
```

**Gives back:** What one cannot walk through, for `addHouses`. **Shown by:** [istanbul-today/garden.js](../../examples/istanbul-today/garden.js).

## An obelisk, a needle of stone or a tall pyramid, whole or withered on all sides but one

`needle` of `geometry/towns/needle-parts.js`. A needle of one stone: an obelisk, or a pyramid drawn out tall. It may be withered by weather or fire on every side but its front, which was dressed smooth and keeps its lines for whatever is cut into it.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { needle } from 'roamwright/geometry/towns/needle-parts.js';
import { signRows } from 'roamwright/geometry/towns/wall-marks.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { face } = needle(into, { wide: 2.6, head: 0.5, high: 9.5, withered: 0.5 });
signRows(into, { at: face.at, up: 1.4, columns: 8, rows: 11, line: 0.6, narrows: 0.6 });
```

## An old painted wall whose wash has faded and run; a wall that a catapult's stones have struck

`fadedWash` of `geometry/towns/aged-parts.js`. What age and war have left on the face of a great wall: its wash faded in patches and streaked by the rain, and the wounds where heavy stones struck it. Each lies on a wall's face (`wallMass`, `boxWall`, `stand`), its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { fadedWash, stoneWound } from 'roamwright/geometry/towns/aged-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 46, deep: 40, high: 30, wall: 0xa06e60 });
fadedWash(into, { at: front.at, wide: 46, high: 30, wash: 0xa06e60, faded: 0xa8806f });
stoneWound(into, { at: front.at, up: 18, aside: -8 });
```

## An old paved road on a bank through a desert or a marsh, half its slabs heaved or gone

`causewayHeights` of `geometry/towns/paved-causeway.js`. An old road raised over sand or marsh on a bank of dressed stone: its paving of squared slabs, some gone, its kerbs, the courses of its banks laid back at a slope. It is built in pieces along x, each at a height of its own that follows the ground and steps little from the last.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { causewayHeights, causewayPiece } from 'roamwright/geometry/towns/paved-causeway.js';

const ground = x => Math.sin(x * 0.05) * 2;
causewayHeights({ pieces: 4, long: 12, heightAt: ground }).forEach((y, i) => {
  const middle = (i - 1.5) * 12;
  causewayPiece(into, { at: standing(middle, y, 0), stands: y - ground(middle), seed: i + 1 });
});
```

**Gives back:** The height of each one's paving.

## An open bag or satchel standing on the ground or held in two arms

`openSatchel` of `geometry/props/satchel-part.js`. A satchel of hide, open, with room in its mouth for what sticks out of it: letters, cards, scrolls, herbs. One that hangs shut at a belt is `satchel` in `geometry/people/bag-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { scroll } from 'roamwright/geometry/props/book-parts.js';
import { openSatchel } from 'roamwright/geometry/props/satchel-part.js';

const into = new GeometryBuilder();
const { mouth } = openSatchel(into, { wide: 0.36 });
scroll(into, { at: mouth.at, long: 0.3 });
```

## An optical table with lenses, mirrors and a beam on it, a microscope of today or of brass

`holedSlab` of `geometry/props/optics-parts.js`. What one looks and measures with: a slab full of threaded holes on heavy legs, what is screwed down on it to hold a lens, a mirror or a lamp, and a microscope.

```js
import { GeometryBuilder } from 'roamwright';
import { holedSlab, microscopeBody, rodMount } from 'roamwright/geometry/props/optics-parts.js';

const into = new GeometryBuilder(),
  { top } = holedSlab(into, { wide: 1.2, deep: 0.6 });
rodMount(into, { at: top.at, holds: 'mirror' });
microscopeBody(new GeometryBuilder(), { eyes: 1, color: 0x8a6a2c }); // of brass, with one eyepiece
```

## An ornament to crown a back, a gate or a chest with, or bands of metal round its posts; a badge, a token or a brooch like a wheel; wings on a helm or a standard

`sunburst` of `geometry/props/ornament-parts.js`. What only pleases the eye: a sunburst, rays round a disc over a rail, to crown a chair's back, a gate or a chest; metal bands round its posts; a small wheel of metal, a token, a badge or a brooch; and a pair of spread wings for a helm, a staff's head or a skull.

```js
import { sunburst, wheelToken } from 'roamwright/geometry/props/ornament-parts.js';

sunburst(into, { wide: 1.4, reach: 0.5, heart: 0x4f8a79 }); // or a row of a recipe: { part: sunburst, on: 'back.crest' }
wheelToken(into, { wide: 0.11, spokes: 6 }); // it lies flat
```

## An oscilloscope, a power supply, a rack of machines, a mixing desk or a microphone, for a laboratory, a studio, a bridge of a ship

`instrumentCase` of `geometry/props/instrument-parts.js`. Instruments with a face to read and knobs to turn: a case for a bench with its lit screen, a frame full of such cases, a desk of sliders and a microphone on its arm. What stands on them is worked out from a few words, so that no two in a row need be alike. Each stands upright at its joint, its face to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { instrumentCase, sliderDesk } from 'roamwright/geometry/props/instrument-parts.js';

const into = new GeometryBuilder();
instrumentCase(into, { shows: 'trace', knobs: [2, 4], sockets: 4 }); // an oscilloscope
sliderDesk(into, { wide: 1.4, strips: 24 });
```

## An ox or a sheep that grazes, tosses its horns, goes down and dies in a film

`createCattleActing` of `motion/acting/cattle-acting.js`. An ox, a sheep, a goat (rendering/animals/animal-cattle-figure.js `buildCattleFigure`) as one of a film's cast. It walks and grazes of itself, and takes a person's poses in its own way: `search`, its head down at the grass; `strike`, its head flung up as at a blow it gives with its horns; `crawl`, its hindquarters down, dragged by the rest; `kneel`, its forelegs gone too, down on its brisket; `dead`, over on its side.

```js
import { createCattleActing } from 'roamwright/motion/acting/cattle-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { ox: createCattleActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `bearing`, `place`.

## An upper floor of timber that leans out over the street on brackets or struts

`rubbleStorey` of `geometry/towns/overhung-parts.js`. What an old town's houses are made of where the street is narrow and the ground falls: a ground floor of rubble with courses of brick and barred windows; timber storeys thrust out over the street on brackets, each farther than the one below, boarded or plastered, with a bay, rows of tall windows, lattices and shutters; and a low roof whose broad eaves sag a little. Any of them stands by itself or in a recipe of your own; `OVERHUNG_HOUSES` puts them together as kinds. At `detail: 1` each is plain enough to stand by the hundred across a valley. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { overhungStorey, ridgedRoof, rubbleStorey } from 'roamwright/geometry/towns/overhung-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { eaves } = rubbleStorey(into, { wide: 7, deep: 8, high: 3 });
const upper = overhungStorey(into, { at: eaves.at, fits: eaves, out: 0.8, bay: { wide: 2.8, out: 0.6 }, lattice: 0.5 });
ridgedRoof(into, { at: upper.eaves.at, fits: upper.eaves, over: 0.8 });
```

## Another head, hand, arm, leg or foot for a person, or horns, a tail and wings beside them

`putParts` of `geometry/people/person-parts.js`. What a person is put together from: the trunk, and on its joints the head, the arms with their hands and the legs with their feet. A people's row (motion/crowds/crowd-kinds.js) or a single look has `parts`: another part in the place of any of these, words for the engine's own (a hand with three fingers), null for none, or parts beside them, each on the joint it names. The body is built as it always is, what stands in for one of its parts takes that one's place on its bones, and everything else is the person's own: clothes, face, size, and the way they move.

```js
import { BONES } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { putParts } from 'roamwright/geometry/people/person-parts.js';

const parts = { feet: { toes: 3 }, leftHand: null, third: { part: hand, on: 'trunk.back' } };
const body = createFigureBuilder({ putParts }).buildBody({ garb: 'tunic', parts }, 7, 1); // for all it builds: the look has them
const other = createFigureBuilder().buildBody({ garb: 'tunic' }, 7, 1); // or on one body, by itself
const bends = { left: -1, right: -1, bones: BONES }; // no fingers of theirs bend
putParts(other, { parts }, { detail: 1, seed: 7, skin: [0.6, 0.4, 0.3], bends, hand: { count: 4 }, larger: 1 });
console.log(other.joints.head.crown);
```

## Balconies of iron, stone or glass on a house front, with flowers, washing and air conditioners

`buildBalcony` of `geometry/towns/city-balconies.js`. The balconies of a town of today and what people keep on them. `says where a front has them: in columns, along whole storeys, in the middle or here and there, some left out and some of another make than the house's own. {@link buildBalcony` makes one, one window broad or many: behind iron bars, straight or bellied, behind stone balusters, a wall or glass, glazed in, or no more than a rail before a door; on brackets, on mouldings or on iron struts; with flowers, washing and an air conditioner. More plainly farther off. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildBalcony } from 'roamwright/geometry/towns/city-balconies.js';
import { CITY_STYLES, dressHouse } from 'roamwright/geometry/towns/city-styles.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const walls = new CityFaces(),
  random = mulberry32(3),
  style = CITY_STYLES.apartment,
  work = { walls, glass: new CityFaces(), style, dress: dressHouse(style, 110, random), level: 0, chance: createHash(3) };
buildBalcony(work, [0, 1.8], 4); // iron bars on two brackets
buildBalcony(work, [3, 9], 4, { kind: 'stone', foot: 'moulding', depth: 0.9, things: { plants: 0.7 } }); // a long one, of a great house
buildBalcony(work, [10, 12.4], 4, { kind: 'closed', foot: 'struts', things: { cooler: 1 } }); // glazed in to win a room
buildBalcony(work, [13, 15], 4, { kind: 'bellied', things: { washing: 1, plants: 0.4 } });
```

## Barnacles on a beast, a hull or a rock

`barnacle` of `geometry/animals/barnacles.js`. Barnacles: small craters of pale plates grown on whatever lives or lies in the sea, singly or in clusters.

```js
import { barnacle } from 'roamwright/geometry/animals/barnacles.js';
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';

const builder = new HideBuilder();
barnacle(builder, { at: [0, 1, 0], out: [0, 1, 0], size: 0.05, colour: 0x9c9886 });
```

## Barnacles, mussels or other growth on the hull of a ship that has long been at sea

`hullShells` of `geometry/props/hull-growth.js`. What the sea has set on a hull: shells in clusters along the waterline, each a small cone with its mouth open, turned as the planks under it turn. They follow a ship's lines, so that they sit on her whatever her shape.

```js
import { GeometryBuilder } from 'roamwright';
import { hullShells } from 'roamwright/geometry/props/hull-growth.js';
import { shipLines } from 'roamwright/geometry/ships/ship-lines.js';

const into = new GeometryBuilder(), lines = shipLines({ L: 16, beam: 3.8, draught: 2.4, waist: 2 });
hullShells(into, { lines, clusters: 60, along: [-11, 11], up: [-1, 0.4] });
```

## Beams of light that stream out of a hand, a lamp, a gem or a gate, or tongues of cold fire along something

`shaftsAbout` of `rendering/light/light-shafts.js`. Shafts of light that stream from one place, soft at their sides and fading as they go: from the palm of a hand, a lamp that is a wonder, a gate, a gem. As tongues they burn along what they stand on, as fire does. Many such bundles are one draw.

```js
import { Matrix4, Scene } from 'three';
import { createLightShafts, shaftsAbout } from 'roamwright/rendering/light/light-shafts.js';

const scene = new Scene();
const rays = createLightShafts({ shafts: shaftsAbout({ count: 7, long: [4, 7], wide: 0.6, leans: 0.2, colors: [0x76ffad] }), parent: scene });
rays.set(0, new Matrix4().makeTranslation(0, 1.2, 0));
rays.shine(0.8);
```

**Gives back:** For `createLightShafts`.

## Beasts or soldiers lying where they fell at the foot of a cliff

`fallenDrift` of `geometry/land/fallen-drift.js`. Where bodies come to lie that fell or were driven down a cliff: in a long drift along its foot, heaped against the rock and thinning out over the flat. None stays on ground too steep for it: it comes down to where a body will lie, and lies along the slope there.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { fallenDrift } from 'roamwright/geometry/land/fallen-drift.js';

const lying = [...fallenDrift({ count: 40, x: [-12, -4], z: [-24, 24], groundAt, random: mulberry32(9) })];
```

**Gives back:** Where each lies, for a shape that lies on its side with its lowest point at the origin. One at a time, so that whoever lays them may draw what else each is like from the same numbers.

## Birds that sit in the crown of a tree

`crownRoosts` of `geometry/plants/crown-roosts.js`. Where birds sit in a broad crown: places by chance along its boughs, for a flock that has settled in a tree. Worker-safe.

```js
import { crownRoosts } from 'roamwright/geometry/plants/crown-roosts.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

// a dozen birds in an acacia that is drawn twice its size
const places = crownRoosts({ x: 4, y: 0.6, z: -9, size: 2, count: 12, random: mulberry32(7) });
console.log(places[0]); // { x, y, z, yaw }, as a flock at rest takes them
```

**Gives back:** Metres, and radians about the upright.

## Blood, dust, sparks and splashes thrown out at one moment

`createParticleBursts` of `rendering/effects/particle-bursts.js`. One burst of particles for each blow, step, splash and spell: what is thrown, how fast, and in which colour.

```js
import { createParticleBursts } from 'roamwright/rendering/effects/particle-bursts.js';

const burst = createParticleBursts({ spawn, put, pools, groundColor: () => [0.3, 0.25, 0.2] });
```

**Gives back:** `burst`, `darkPuff`, `whirl`, `pall`.

## Blood, paint or mud sprayed over the walls and the ceiling of a room or a cave

`createSprayStain` of `geometry/land/spray-stain.js`. What burst or was flung from one point over the walls, the roof and the floor round it: streaks that run out from there and thin with the distance, flecks between them, and heavy splashes high on a wall that have run down in drips. It is a share by place, for a vertex colour: blood, paint, pitch or mud. Worker-safe.

```js
import { createSprayStain } from 'roamwright/geometry/land/spray-stain.js';

const paint = createSprayStain({ from: [0, 1.4, 2], reach: 6.5 });
console.log(paint.on(1, 2.6, -1), paint.under(0.5, 2)); // 0 to 1, on a wall and on the floor
```

**Gives back:** The share of the place that is stained: `on` the walls and the roof, `y` over the floor; and spattered on the floor `under` it.

## Blood, water or oil that drips from a hand, a blade or a roof's edge

`createFallingDrops` of `rendering/effects/falling-drops.js`. Drops that gather, one by one, at places that may move, a hand's fingertips, a blade's point, an eaves' edge, swell there, let go and fall to what is under them, then gather again.

```js
import { Object3D } from 'three';
import { createFallingDrops } from 'roamwright/rendering/effects/falling-drops.js';

const room = new Object3D(),
  drops = createFallingDrops({ parent: room, waits: [0.2, 0.75, 0.45], color: 0x84150f });
drops.start();
drops.update(1 / 60, (which, out) => out.set(0.02 * which, 1.1, 0), 0.8); // every frame: where each gathers, and the height it falls to
```

**Gives back:** `update` is told where each drop gathers now, in the parent's frame, and the height it falls to.

## Bones lying about over an open ground

`strewBones` of `geometry/props/bone-field.js`. Bones lying loose over ground where many have died or been eaten: a battlefield years after, a beast's lair, the floor under a tower. Long bones and skulls, each of a shade of its own; near or far they are one drawn batch. (A few bones on a floor are the kind `strewnBones`; a heap is `emberBoneHeap` or `ashBoneMound`, geometry/props/bone-heaps.js.)

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { strewBones } from 'roamwright/geometry/props/bone-field.js';

strewBones(into, createUnitShapes(), { x: 0, z: 0, outer: 20, count: 300, groundAt, random: mulberry32(7) });
```

## Bones, splinters or spent arrows flying through the air

`stickShower` of `geometry/props/stick-shower.js`. A sheet of short sticks with knobs at their ends, thrown every way through the air: bones, splinters, spent arrows, a storm's litter. One sheet is one geometry, to be drawn many times over, staggered, as it falls.

```js
import { stickShower } from 'roamwright/geometry/props/stick-shower.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const sheet = stickShower(mulberry32(4), { count: 60, size: [10, 6, 4], colour: () => [0.5, 0.45, 0.36] }); // drawn many times over, staggered
```

**Gives back:** The sheet, coloured by vertex.

## Books on a shelf of my own, a scroll, papers, a bunch of feathers

`bookRow` of `geometry/props/book-parts.js`. What is written and read: books shut, open and in a row, scrolls, papers and quills. Each lies or stands at its joint, its front to +z.

```js
import { bookRow, quills } from 'roamwright/geometry/props/book-parts.js';

quills(into, { count: 3, long: 0.3, feather: 0x1c1c24 }); // a crow's
bookRow(into, { wide: 0.8 });
```

## Bread, fruit, nuts, cans, bottles or cut flowers set out on a shelf in a street

`layGoods` of `geometry/towns/cart-goods.js`. What a cart or a stand of today has to sell, as faces for a town's material: rings of bread, rolls, cobs, a heap of nuts with paper cones in it, fruit in a pyramid, cans, bottles, flowers in buckets. `layGoods` fills a shelf of any size with one of them. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layGoods } from 'roamwright/geometry/towns/cart-goods.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const faces = new CityFaces().place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
layGoods(faces, { what: 'cans', across: [-0.5, 0.5], deep: [-0.2, 0.2], up: 0.9, random: mulberry32(3) });
```

## Breakers over a reef or a bar at a river's mouth

`createReefSurf` of `rendering/water/reef-surf.js`. The surf on a reef in hard weather: short, steep combs with torn white lips, in ranks that rise, run in and break one after another. A lane through the middle may be left open, for a boat. (A sea's own swell at its shore is the water's; one great wave alone is `comber` of geometry/land/comber.js.)

```js
import { MeshLambertMaterial } from 'three';
import { mulberry32 } from 'roamwright';
import { createReefSurf } from 'roamwright/rendering/water/reef-surf.js';

const surf = createReefSurf({ material: new MeshLambertMaterial({ vertexColors: true }), lane: 6, random: mulberry32(9) });
scene.add(surf.group); // the reef lies along x, the sand towards -z
onFrame(seconds => surf.tick(seconds));
```

**Gives back:** `tick` moves it on by so many seconds.

## Broad or far things that cast a shadow at the high levels only

`createCastSwitch` of `rendering/shadows/cast-switch.js`. Casters that go into the sun's shadow map only while the quality level lets them: broad earth and a far camp, which a slow graphics card should draw once and not again for the sun. A mesh follows the level as it changes; under a watched root so does what is hung there later.

```js
import { Group, Mesh } from 'three';
import { createCastSwitch } from 'roamwright/rendering/shadows/cast-switch.js';

let high = true;
const switched = createCastSwitch({ casts: () => high }), hill = switched.mesh(new Mesh()), camp = switched.under(new Group());
high = false;
switched.changed(); // when the level has changed
console.log(hill.castShadow); // false
```

**Gives back:** `mesh(mesh)` and `under(root)` give back what they were given; one under a root casts again as it was made to, one given by itself always.

## Broken pottery lying about, on a rubbish heap, a ruin or the floor of a kitchen

`potsherd` of `geometry/props/potsherd.js`. A broken piece of a pot's wall, as a shape to strew by the hundred: curved as the pot was, its edges snapped, a thicker lip on one from its rim. It is as wide as one metre and lies on its back, its lowest point at the origin.

```js
import { strewGrit } from 'roamwright/geometry/land/ground-litter.js';
import { potsherd } from 'roamwright/geometry/props/potsherd.js';
import { createRemains } from 'roamwright/geometry/props/remains.js';

const heap = createRemains();
for (const [seed, color] of [0xa75839, 0xead6af, 0x433b35].entries())
  strewGrit(heap, { shape: potsherd({ seed, rim: seed === 1 }), count: 90, area: [-4, -4, 4, 4], ground: () => 0, size: [0.08, 0.26], colors: [color], seed });
console.log(heap.count);
```

**Gives back:** Its corners with their normals, and its bounding box.

## Buildings that stop a flier exactly where they are drawn, their doors and arches open

`bakeSolidShell` of `motion/solids/solid-shell.js`. Buildings as they are drawn, for whoever flies among them: the faces of their own meshes, kept in squares of the ground, and how far a point is from the nearest. What is drawn stops a flier and nothing else does, so a door, an arch, a lane and a gate are open and a wall or a roof is not, without a number set by hand. For rock, whose broken face is best met at a distance, a baked field is the lighter way (`motion/solids/solid-field.js`). Pure arithmetic, worker-safe.

```js
import * as THREE from 'three';
import { bakeSolidShell, createSolidShell } from 'roamwright/motion/solids/solid-shell.js';

const { attributes, index } = new THREE.BoxGeometry(10, 10, 10),
  shell = createSolidShell(bakeSolidShell({ meshes: [{ position: attributes.position.array, index: index.array }] }));
```

**Gives back:** The middle and the step corners are told in; the squares, their first corner, how many each way, the faces in each (`starts` into `faces`) and the heights those lie between. Null where no face is large enough.

## Cargo on a deck or a cart, covered and tied down

`lashedCover` of `geometry/props/lashed-cover.js`. A cover of canvas drawn over cargo and lashed down: what is under it shows only as a swelling with creases across it. Two cords go over it, and its hem has eyelets with their ends of line.

```js
import { GeometryBuilder } from 'roamwright';
import { lashedCover } from 'roamwright/geometry/props/lashed-cover.js';

lashedCover(new GeometryBuilder(), { wide: 2.7, deep: 3, high: 0.8 });
```

## Cars and buses that stop for whoever is on the road, and people who wait until a car has gone

`createRoadWatch` of `motion/towns/road-watch.js`. What is on the road before whoever drives there: people on foot, wherever they go over it, and vehicles that something else drives, a bus on its own round among cars. And for people on foot, whether a vehicle is where they are about to step.

```js
import { createRoadWatch } from 'roamwright/motion/towns/road-watch.js';

const people = [{ ax: 9.4, ground: 0, az: 0.3, out: 1 }], // as `figures` of `createPlacePeople`
  watch = createRoadWatch({ onFoot: () => people, vehicles: () => [{ x: 30, y: 0, z: 0, yaw: Math.PI / 2, length: 12, width: 2.5 }] });
watch.look(); // once a frame
const ahead = (metres, out) => Object.assign(out, { x: metres, z: 0 }); // the way it takes
watch.room(ahead, { y: 0, half: 0.9, sight: 25 }); // 9 metres, to the one on foot
watch.isDriven(29, 0.5); // true: nobody steps there now
```

**Gives back:** `look`, once a frame, sees where those on foot are. `room`: metres along a way, `placeAhead` telling where one is so far on, to the first person or vehicle on it, Infinity where it is free; `half` is half the breadth of what goes there and `self` itself among the vehicles; who `isSqueezed` has stood beside another long enough and goes past it. `isDriven`: whether a vehicle is at a place or will be within a second or so.

## Carved pieces for armies on a map, or pawns of a game of war

`carvedPawn` of `geometry/props/map-pawns.js`. The carved pieces that stand for armies on a commander's map table: a foot regiment, a body of horse with a horse's head and neck, and a commander, each turned and carved on a moulded plinth.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { carvedPawn } from 'roamwright/geometry/props/map-pawns.js';

const pieces = new GeometryBuilder();
carvedPawn(pieces, { origin: [0, 0.8, 0], kind: 'cavalry', height: 0.165, color: [0.24, 0.07, 0.05], yaw: 0.2 });
```

## Carved writing, a painted sign, a scrawl, moss, soot or runoff on a wall

`signRows` of `geometry/towns/wall-marks.js`. What is cut, scratched or painted on a wall: rows of signs that nobody can read any more, a drawing told as its strokes, the print of a hand; and the moss that grows there, the soot over an opening that smoke came out of and the runoff under a ledge or out of a joint. Each lies on a wall's face, its front to +z, and is a thin layer of flat strokes. It is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
import { handPrint, mossPatches, signRows, wallDrawing, wallSoot, wallStains } from 'roamwright/geometry/towns/wall-marks.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { front } = wallMass(into, { wide: 3, deep: 0.6, high: 2 });
signRows(into, { at: front.at, up: 1.1, columns: 9, rows: 3 });
const boat = [[[-0.5, 0.2], [-0.3, 0], [0.3, 0], [0.5, 0.2]], [[0, 0], [0, 0.7]]]; // a hull and its mast
wallDrawing(into, { at: front.at, up: 0.2, lines: boat, color: 0x7a2c1e });
handPrint(into, { at: front.at, aside: 1.2, up: 0.9 });
mossPatches(into, { at: front.at, fits: front, high: 2, count: 5 });
mossPatches(into, { aside: 6, ahead: 2, round: 2, wide: 12.5, high: 7, count: 20 }); // all round a tower of 2 m
wallSoot(into, { at: front.at, up: 1, high: 1, coats: 3 }); // over a window that burned
wallStains(into, { at: front.at, up: 1.8, columns: [-0.8, 0.8], wide: 1, strips: 5, ragged: 0.2 }); // out of a joint that weeps
```

## Cast-off shackles, leg irons on the floor of a cell or a slave pen

`looseIrons` of `geometry/props/irons-part.js`. Irons nobody wears: two cuffs and the chain between them, where they were struck off and thrown down. For those on a body see `shackles` (geometry/people/shackles.js), for a chain by itself `linkedChain` (geometry/shapes/chain-links.js).

```js
import { GeometryBuilder } from 'roamwright';
import { looseIrons } from 'roamwright/geometry/props/irons-part.js';

looseIrons(new GeometryBuilder(), { open: 0.9 }); // leg irons as they fell; { cuff: 0.066, links: 5 } for a wrist's
```

## Cattle and sheep that stand still as cattle do, in one draw

`castArrays` of `rendering/animals/animal-cattle-cast.js`. Cattle and sheep as plain geometry, cast from a beast on its skeleton (rendering/animals/animal-cattle-figure.js) after a few moments of standing or grazing, so that it stands as cattle stand: weight off a hind leg, ears and tail at rest. One model of each build is made where it is first wanted (a worker casting a land's herds, or the page a little a frame), for each world's options: its near skin for the beasts close by, its middle and its far one for the rest. Nothing here touches the page, so a worker can do all of it.

```js
import { castArrays } from 'roamwright/rendering/animals/animal-cattle-cast.js';

const [cow] = castArrays({ build: 'cow', casts: [[true]] }); // one that grazes, as arrays, on the page or on a worker
```

## Chain in a heap, over a grave, in a smithy or by an anchor

`chainHeap` of `geometry/props/chain-heap.js`. A heap of chain: strand over strand of it thrown down on one place, highest in its middle, as over something that is not to rise again, in a smithy's corner or by an anchor's windlass. One that hangs is the thing `chain`.

```js
import { GeometryBuilder } from 'roamwright';
import { chainHeap } from 'roamwright/geometry/props/chain-heap.js';

chainHeap(new GeometryBuilder(), { wide: 2.2, deep: 1, high: 0.5 }); // as long as somebody who lies under it
chainHeap(new GeometryBuilder(), { wide: 0.7, deep: 0.6, high: 0.2, strands: 6, link: 0.07 }); // what an ox was tied with
```

## Chairs and tables that stand on their floor and do not float over it

`footShades` of `rendering/shadows/foot-shades.js`. The soft dark on a floor under furniture that no sun and no baked light is fine enough to show: a field under each thing, as broad as the thing, that fades out round it, fainter the higher its underside is. One mesh for a whole room.

```js
import * as THREE from 'three';
import { footShadeMaterial, footShades, wornWays } from 'roamwright/rendering/shadows/foot-shades.js';

const room = new THREE.Group();
const shades = footShades([{ x: 2, y: 0.71, z: 3, hx: 0.6, hy: 0.03, hz: 0.4, floor: 0 }]); // the top of a table
if (shades) room.add(new THREE.Mesh(shades, footShadeMaterial()));
const worn = wornWays([{ points: [[0, 3], [0.5, 3], [1, 3], [1.5, 3]], share: 1, width: 1.2 }], { floor: 0 }); // a path many feet have dulled (`walkedLines`)
if (worn) room.add(new THREE.Mesh(worn, footShadeMaterial()));
```

**Gives back:** With four numbers to a colour, the last its strength; null where nothing casts any.

## Clothes with nobody in them, or on a body of my own

`clothes` of `geometry/people/garment-part.js`. Clothes by themselves, cut and hung as those of the engine's people are: one garment, or all that somebody wears, one thing over another. For a stand in a shop, a scarecrow, a doll, a statue, or a body of your own.

```js
import { GeometryBuilder } from 'roamwright';
import { clothes, garment } from 'roamwright/geometry/people/garment-part.js';

const into = new GeometryBuilder();
garment(into, { cut: 'coat', colour: 0x3f6fae, hem: 0.3, buttons: 0xc9a13b });
clothes(into, { wears: [{ cut: 'hose', colour: 0x2a2622 }, { cut: 'tunic', colour: 0x7a4a2a }, { cut: 'belt', colour: 0x33261a }] });
```

**Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## Coins lying about, a heap of them in a chest or on a floor, or rows of coins, discs or scales over a body, a limb or a helmet

`layCoin` of `geometry/props/coin-parts.js`. Struck coins, one by one or laid in rows over something round: a hoard, a mask of gold, a shirt of discs sewn on, the scales of a costume. They go into any sink with `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`), which draw a thousand of them as one. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { coinHeap, layCoin, layCoinRows } from 'roamwright/geometry/props/coin-parts.js';

const into = new GeometryBuilder();
layCoin(into, { at: [0.4, 0, 0], wide: 0.03 }); // one lying on its face
// a sleeve of them down a forearm, bare on the side that lies against the body
layCoinRows(into, { stations: [[0, 0.046, 0.047], [-0.14, 0.038, 0.04], [-0.24, 0.028, 0.033]], from: -0.6, to: 3.8, wide: 0.034 });
coinHeap(into, { wide: 0.7, deep: 0.45, high: 0.06, count: 90 }); // what fills a chest
```

## Cold or pale flames along the rim of a gate, a ring or a pit

`createEdgeFlames` of `rendering/effects/edge-flames.js`. Small tongues of pale fire that lick along an edge: the rim of a gate into somewhere else, a ring drawn on a floor, the lip of a pit. They sway and stretch where they are, each in its own time, and are one draw. They cast no light by themselves.

```js
import { MeshBasicMaterial, Scene } from 'three';
import { createEdgeFlames } from 'roamwright/rendering/effects/edge-flames.js';

const scene = new Scene();
const rim = createEdgeFlames({ line: [[1.5, 0, 0], [1.5, 3, 0], [-1.5, 3, 0], [-1.5, 0, 0]], material: new MeshBasicMaterial({ color: 0xdadada }), parent: scene });
rim.update(1.2); // each frame, the seconds
```

**Gives back:** `dispose` leaves the material to its owner. **Ends:** `dispose()`.

## Costly work left out for what stands behind a wall

`createVisibilityQueries` of `runtime/frames/seen.js`. Asks the graphics card whether a mesh can be seen at all or stands behind something, so that costly work for hidden things can be left out.

```js
import { createVisibilityQueries } from 'roamwright/runtime/frames/seen.js';

const { isSeen } = createVisibilityQueries({ renderer, camera, frame: () => frame });
```

## Country past a land's own sheet, so that no horizon is empty

`landEdgeGrid` of `geometry/land/land-edge.js`. Land past a land's edge, so that no horizon is empty. Two things, each plain arrays that the caller makes meshes of:

```js
import { landEdgeHeightAt } from 'roamwright/geometry/land/land-edge-height.js';
import { landEdgeGrid } from 'roamwright/geometry/land/land-edge.js';

const sheet = { x0: -1000, z0: -1000, size: 2000 },
  grid = landEdgeGrid({ sheet, groundAt: (x, z) => 12 + 0.002 * x, sea: 0 });
landEdgeHeightAt(grid, 1600, 0); // the height of what is seen out there
```

## Crabs, shore birds, lizards or mice that stand, dart and keep out of one's way

`createSkittering` of `rendering/animals/skittering.js`. Small beasts that go about one place each: crabs over a wreck, sandpipers on a beach, mice in a barn. Each stands a while, runs a hand's breadth or two, stands again, and gives way before whoever comes near, and is back when they have gone. What it is and how it moves its legs are the crowd's own (`createWalkerCrowd`): this says only where each is.

```js
import { mulberry32 } from 'roamwright';
import { createSkittering } from 'roamwright/rendering/animals/skittering.js';

const random = mulberry32(5),
  places = Array.from({ length: 40 }, () => ({ x: 20 * random(), z: 6 * random(), size: 0.1 }));
const step = createSkittering({ crowd: beetles, places, ground: () => 0, eye: camera.position, random }); // `beetles`: a `createWalkerCrowd` of 40
onFrame(seconds => step(seconds));
```

**Gives back:** Draws them as they are at the second `t`; called once a frame. It allocates nothing.

## Crates, benches and other props before a building; the ground worn before its door; a tilled bed; a patch of grass, mud or bare earth; cloths hung from a line or a ceiling; shade strung over a lane

`kitProp` of `geometry/towns/yard-parts.js`. What stands and lies about a building, as parts of its recipe: any prop a kit makes with a function of its own (crates, a bench, a cart), and the ground worn dark where many pass, tilled in furrows or of another kind altogether, and cloths hung up or slung across a lane. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { hangingCloth, kitProp, laidGround, sunCloth, tilledGround, trodGround } from 'roamwright/geometry/towns/yard-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const crate = (kit, random) => kit.wood.box(0, 0, 0, 0.9, 0.7 + 0.3 * random(), 0.9, [0.3, 0.2, 0.12]);
kitProp(into, { make: crate, row: 3, gap: 1.2, solid: [0.9, 0.9] }); // three of them, each by its own chance
trodGround(into, { ahead: 2, wide: 7, deep: 3 });
laidGround(into, { ahead: 9, wide: 12, deep: 8, color: 0x8a7a3a, onGround: true }); // dry grass
tilledGround(into, { aside: 9, wide: 6, deep: 12 }); // the kitchen garden beside it
hangingCloth(into, { up: 2.4, wide: 0.9, long: 1.6, row: 3, gap: 0.3 }); // from a line, a lintel, a ceiling
sunCloth(into, { ahead: 6, up: 3.5, wide: 3.2, deep: 1.3, row: 4, gap: 2.2, rowAlong: 'ahead', cloths: [0xc8b890, 0x2c3a5a] });
```

## Crystals, ore or glints of quartz in the walls of a cave or a cliff

`setVeinCrystals` of `geometry/props/small-crystals.js`. Small crystals sunk in rock or in the ground, each a low facet that stands little out of it, so that they glitter as the light finds them and lie nowhere loose: set in the veins of a rock face, or packed in a patch on the ground. Worker-safe.

```js
import { GeometryBuilder, createUnitShapes } from 'roamwright';
import { cleftCavern } from 'roamwright/geometry/rooms/cleft-cavern.js';
import { setVeinCrystals, strewCrystals } from 'roamwright/geometry/props/small-crystals.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const glints = new GeometryBuilder(), // drawn by `createShinyMaterial('wet')`, for one
  crystals = { shape: createUnitShapes().pyr, random: mulberry32(3) };
setVeinCrystals(glints, cleftCavern().inside, { ...crystals, count: 400 });
strewCrystals(glints, { ...crystals, z: 12, wide: 6 });
```

## Cushions of moss round a pool, a spring or a flagstone

`mossCushions` of `geometry/props/moss-part.js`. Moss where it is wet: low soft cushions of it, over a piece of ground or round the rim of a pool.

```js
import { mossCushions } from 'roamwright/geometry/props/moss-part.js';

mossCushions(into, { wide: 3, ring: true, count: 9, moss: [0x55603a, 0x4a5a33] }); // round a pool three metres wide
```

## Daylight falling through a hole in a roof, seen in the air

`createLightShaft` of `rendering/rooms/light-shaft.js`. Daylight that falls through a rift, a skylight or a hole in a roof into a dim place below: the bright opening itself, and the shaft of lit air under it, wider towards the floor. It lights nothing by itself; a world sets its own light where it falls.

```js
import { Group } from 'three';
import { createLightShaft } from 'roamwright/rendering/rooms/light-shaft.js';

const cavern = new Group();
const shaft = createLightShaft({ parent: cavern, at: { x: 4, y: 0, z: -2 }, high: 11, opening: 1.5, spread: 3.4 });
shaft.air.material.opacity = 0.02; // as the day outside goes
```

**Gives back:** `air`, `opening`, `dispose`. **Ends:** `dispose()`.

## Daylight from above in a room under a flat roof

`roofLightsOver` of `geometry/premises/roof-lights.js`. Glass let into the flat roof over a room: the hole through ceiling and roof with its lined shaft, the frame that stands out of the roof round it, and its pane. A plan says `rooflights` in a room; `readBuilding` reads them, the room's own faces and the outside's build each their side. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { roofLightsOver } from 'roamwright/geometry/premises/roof-lights.js';

const building = readBuilding({
  name: 'Drawing room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.6, rooms: { name: 'room', rooflights: { at: [[4, 4, 1, 3], [8, 4, 1, 3]], high: 0.4 }, doors: [{ at: [6, 8] }] } }],
});
console.log(roofLightsOver(building.storeys[0]).length); // 2
```

**Gives back:** Each with the `cell` it lights.

## Detail that comes and goes as one, though a world keeps it in several lists

`listTogether` of `runtime/frames/listed-together.js`. Puts what one thing has in several lists of a world into them at once, and takes it out again at once: the near groups, the cells and the ticks of a town's detail, which come as the visitor nears it and go when it is long behind.

```js
import { listTogether } from 'roamwright/runtime/frames/listed-together.js';

const ticks = [], groups = ['the road'],
  detail = listTogether([[ticks, [() => {}]], [groups, ['a stall', 'a cart']]]);
detail.add(); // three groups, one tick
detail.remove(); // 'the road' alone again
```

**Gives back:** `add` puts them at the ends of their lists; `remove` takes them out, wherever they are.

## Dice or coins cast, that must fall as told

`createThrownThings` of `rendering/props/thrown-things.js`. Small things thrown out of a hand on to a table or a floor: they fall, bounce twice, lower each time, then spin and skid to where they lie. Dice, knucklebones, coins, stones of a game. Where each comes to rest is given, so that what was thrown can be read.

```js
import * as THREE from 'three';
import { createThrownThings } from 'roamwright/rendering/props/thrown-things.js';

const dice = [new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material)];
const { group, update } = createThrownThings(
  dice.map((thing, i) => ({ thing, x: 0.75 + i * 0.13, z: 1.5, yaw: i })),
  { lift: 0.014 },
);
scene.add(group);
update(seconds); // from the throw on
```

**Gives back:** The things, and what puts them where they are so long after the throw began.

## Doors one can enter by, told from the others by light

`createDoorLights` of `rendering/world/door-lights.js`. The doors one can go in by, told by light: a warm glow along the case of the leaves that open and on the ground before it, and one pillar of light for each building at its main door, which is seen from afar and from the air. Close by both are faint, so that the door is a door. A building with no light on it is not entered.

```js
import * as THREE from 'three';
import { createDoorLights } from 'roamwright/rendering/world/door-lights.js';

const lights = createDoorLights({
  parent: new THREE.Group(),
  camera: new THREE.PerspectiveCamera(),
  doors: [{ x: 4, y: 0, z: 8, nx: 0, nz: 1, wide: 1.8, high: 2.3, isMain: true }],
});
lights.update(1 / 60, { night: 0 }); // each frame
```

**Gives back:** `night` is 0 by day and 1 by night; not shown, as to one who is indoors, there is no light at all. **Ends:** `dispose()`.

## Doors, windows, painted panels, lamps, a driver's box and a roof rail for a coach of my own

`coachDoor` of `geometry/vehicles/coach-fittings.js`. What makes a body into a coach: its doors and windows, the lamps, the box its driver sits on, a boot, and a rail for what lies on the roof. Each finds its place on the joint it stands on, and has one by itself. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { coachBody } from 'roamwright/geometry/vehicles/coach-body.js';
import { boxSeat, coachDoor, roofRail } from 'roamwright/geometry/vehicles/coach-fittings.js';

const yard = new GeometryBuilder();
const { sides, front, top } = coachBody(yard, { long: 2.4, high: 1.5 });
coachDoor(yard, { at: sides[0].at, fits: sides[0], ahead: 0.2 });
boxSeat(yard, { at: front.at, fits: front });
roofRail(yard, { at: top.at, fits: top });
```

## Drops of rain that glitter in the light under street lamps

`createLampDrizzle` of `rendering/towns/lamp-drizzle.js`. The rain that is seen under the lamps of a town by night: in the light that falls from each a cone of fine drops, brightest right under the lamp and lost before it comes to the ground. One draw for all lamps, and none by day or when it is dry.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createLampDrizzle } from 'roamwright/rendering/towns/lamp-drizzle.js';

const drizzle = createLampDrizzle({ lamps: [{ x: 4, y: 7.5, z: -2, high: 7.5 }], uniforms: cityUniforms() });
scene.add(drizzle.mesh);
drizzle.update(12.5, 0.8); // each frame: the clock, and how hard it rains
```

**Gives back:** `update`, once a frame: the clock, and how hard it rains, 0 to 1. **Ends:** `dispose()`.

## Dry stream beds and the trails of herds over a plain

`createLandTrails` of `geometry/land/land-trails.js`. The dry beds water has left across a plain and the trails its herds have worn.

```js
import { stampPath } from 'roamwright/geometry/ground/path-field.js';
import { createLandTrails } from 'roamwright/geometry/land/land-trails.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const trails = createLandTrails({ noise: createNoise(7).vnoise, stamp: stampPath });
```

**Gives back:** `plan({...})` lays the washes and trails out and allocates the grids; `washDistance()`, `trailDistance()` and `cover()` give them (null before `plan` and after `forget`); `siteDistance(x, z)` is the metres to the nearest scene ground; `clear(x, z)` whether a place lies far enough from one.

## Dunes laid by one wind, in a sand sea or thinly over a plain

`createDuneField` of `geometry/land/land-dunes.js`. Dunes, shaped by one wind. Two models, for two kinds of ground:

```js
import { createDuneField } from 'roamwright/geometry/land/land-dunes.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const dunes = createDuneField({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
```

## Dust and mud thrown up in the colour of the ground they come from

`createGroundAlbedo` of `geometry/land/ground-albedo.js`. The colour of the ground under a point wherever the visitor is, for what the ground throws up: a burst's dust, a hoof's, mud from a wheel. It is read off the baked colours of whichever land the visitor stands on, and in a space without one is a loose tone of its own.

```js
import { createGroundAlbedo } from 'roamwright/geometry/land/ground-albedo.js';

let place = 'valley';
const groundAlbedo = createGroundAlbedo({
  lands: [{ here: () => place === 'valley', colourAt: (x, z, out) => Object.assign(out, [120, 108, 80]) }],
  loose: () => [190, 170, 130],
});
groundAlbedo(10, 20, [0, 0, 0]); // the valley's ground as linear light
```

**Gives back:** Writes the ground's colour at (x, z), in metres of the space the visitor is in, into `out` as linear red, green and blue, 0 to 1, and returns it.

## Edges without stairs on whoever walks close by

`createNearWalkers` of `rendering/people/near-walkers.js`. Who walks near the lens in a frame, and where they were drawn: temporal anti-aliasing carries their points back by their own steps (`carryWalkers`, rendering/picture/taa.js), or what is a dozen pixels further on in each frame would show the hard stairs of one frame alone at its hems and arms.

```js
import { createNearWalkers } from 'roamwright/rendering/people/near-walkers.js';

const near = createNearWalkers();
near.begin(); // each frame, before the crowd is laid
near.note({ name: 'whoever comes by' }, { x: 2, y: 0, z: 3, scale: 1, distanceSquared: 13 }); // whoever walks and is drawn
console.log(near.list.length); // 1
```

**Gives back:** `list`, `begin`, `note`.

## Edges, hair and rigging that do not crawl

`createTemporalAA` of `rendering/picture/taa.js`. Temporal anti-aliasing: the lens is moved by a fraction of a pixel each frame (eight points of the Halton 2, 3 sequence), so that over a few frames every pixel sees its whole span, and the final pass keeps a running picture of what it saw: last frame's picture, carried to where each pixel's point now stands (by the scene's depth and the lens's own motion), takes a sixteenth of this frame. What last frame's picture holds that this frame's pixel and the eight round it do not (a person who walked on, smoke that drifted, a place first uncovered) is clipped back to the spread of that neighbourhood, so nothing leaves a trail. What moves by itself, as a beast that walks before a lens that stands, is found by its depth, which the running picture keeps beside its light: where a smooth surface lies otherwise than its own slope and the lens's motion tell, it has slid, by as many pixels as the difference is slopes. There the picture is most of all this frame, or it would be a smear of the sixteen before it. Grass blades, leaf edges, roof tiles, railings and glints that crawled and flickered as the lens moved settle. Only the scene is drawn with the lens moved: the names drawn after it, the sky's mask and anything worked out from the lens between frames see it where it stands. The running picture is light before tone mapping, exposed and squashed into 0 to 1 by its brightest channel (SQUASH), so a blinding lamp weighs no more than white and cannot flicker through the clip; the present pass (post-shaders.js) undoes that and tone-maps it.

```js
import { createTemporalAA } from 'roamwright/rendering/picture/taa.js';

const taa = createTemporalAA(camera);
```

## Embers or stones for eyes

`eyeEmbers` of `geometry/people/eye-embers.js`. Lights in the sockets of a dried face or a bare skull, instead of eyes: embers, stones, candle flames. Built onto a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { eyeEmbers } from 'roamwright/geometry/people/eye-embers.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const { buildBody } = createFigureBuilder({ worn: figure => eyeEmbers(figure, { colour: 0x9fd6ff }) });
const wight = buildBody({ skull: 1, garb: 'robe' }, 9, 0);
```

## Every shader of a group ready before the group is shown

`createShaderWarmup` of `rendering/loading/shader-warmup.js`. Has the shaders of a scene built before it is shown, so that nobody waits for them in the middle of a frame.

```js
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';

const warmup = createShaderWarmup({ renderer, scene, camera, useProgram: program => program.getUniforms() });
await warmup.compiled(scene, camera, scene);
```

**Gives back:** The scene, shadow and post-pass warm-ups, their incremental and sliced forms, and their disposal.

## Every shader of a picture made of several scenes and passes, compiled before the first frame

`createSceneCompiles` of `rendering/loading/scene-compiles.js`. Everything a page's picture is drawn with, handed to the card's driver to compile in one go: the scene, what is laid over it, the depths and passes round it. What a compilation schedule calls to begin.

```js
import { createCompilationSchedule } from 'roamwright/rendering/loading/compilation-schedule.js';
import { createSceneCompiles } from 'roamwright/rendering/loading/scene-compiles.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';

const warmup = createShaderWarmup({ renderer, scene, camera, postMaterials, useProgram }),
  beginCompiles = createSceneCompiles({ renderer, scene, camera, warmup, onScreen: () => [names] }),
  schedule = createCompilationSchedule({ renderer, scene, beginCompiles, putToUse, useProgram });
await schedule.warmShaders(scene, { blocking: true });
```

**Gives back:** As `createCompilationSchedule` calls it. Once the land is `warmed`, what is built while the world is drawn is compiled a program at a time, unless it is `blocking`; `paced` is a slice of a few milliseconds at a time, so a loading bar can be drawn between.

## Everyday clothes of today for a person or a crowd

`wear` of `geometry/people/looks-today.js`. How everyday people of a big city of today are dressed, as rows for the crowd (crowd-today.js), and how often each is met: by the city, the season and the quarter. A world adds rows of its own, changes the numbers, or takes a few by name.

```js
import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const wears = [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x2f3d55), wear('crew tee', 0x7d2f34, { hem: 0.94 })]; // the innermost first
scene.add(createPerson({ wears }, { kinds: todaysGarments() }).group);
```

**Gives back:** For a look's `wears`. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js).

## Everything a land bakes once and then reads, in one square grid

`createLandSheet` of `geometry/land/land-sheet.js`. A land's sheet: one square grid of points holding everything a land bakes once and then reads (heights, normals, the horizon's angles for low-sun shadows, and whatever channels the land names: colours, covers, water depth). The meshes (`terrainChunks`), what walks on the land and its map all read the same sheet, on the page and in workers.

```js
import { LAND_CHANNELS, bakeSheetNormals, bakeSheetRows, createLandSheet } from 'roamwright/geometry/land/land-sheet.js';

const sheet = createLandSheet({ x0: -640, z0: -640, spacing: 10, stride: 129, cells: 32, channels: LAND_CHANNELS });
bakeSheetRows(sheet, 0, 129, (land, k, x, z) => (land.heights[k] = 8 + 4 * Math.sin(x / 90)));
bakeSheetNormals(sheet);
```

## Fallen leaves, weeds in the joints of a kerb, chewing gum, cigarette ends, scraps and stains on a square, a pavement or a platform

`strewPaving` of `geometry/ground/strewn-paving.js`. What lies on paving that people use: leaves under the trees and blown together along kerbs and steps, weeds that came up in the joints there, chewing gum trodden flat, cigarette ends, a ticket or a cup, and the stains of years, darker where things drip and stand. Numbers for two meshes; `createStrewnPaving` (rendering/land/strewn-paving.js) draws them.

```js
import { strewPaving } from 'roamwright/geometry/ground/strewn-paving.js';

const { things, films } = strewPaving({
  groundAt: () => 0,
  leaves: [{ x: 4, z: 2, reach: 5, count: 200, colours: [0x7a3325, 0x9a5a2c] }], // under a tree
  kerbs: [{ line: [[-20, 9], [20, 9]], each: 6, reach: 0.5 }], // leaves blown against it, so many a metre
  weeds: [{ line: [[-20, 9], [20, 9]], each: 0.3 }], // and what grows at its foot
  trodden: [{ points: [[-20, -9], [20, -9], [20, 9], [-20, 9]], gum: 0.5, ends: 0.05, papers: 0.004, stains: 0.03 }], // so many a square metre
});
```

**Gives back:** `things` lie on the paving, their colours linear; `films` are in it, their colours with a fourth number, how much they cover.

## Far fields, some green and some ripe, as the colours of a plain

`fieldPatchwork` of `geometry/land/field-patchwork.js`. The colours of a plain of fields seen from a height or from afar, where no crop stands on the ground: plots green or ripe, each its own, with the furrows faintly across them.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { fieldPatchwork } from 'roamwright/geometry/land/field-patchwork.js';

const { fbm } = createNoise(7);
const tint = fieldPatchwork({ fbm, plot: [43, 72], green: [65, 99, 48], ripe: [197, 153, 87] });
tint(120, -40); // [red, green, blue], 0 to 255
```

## Far trees drawn as pictures of themselves, one atlas for all who plant the same kinds

`cardRows` of `rendering/plants/tree-cards.js`. The rows of a land's trees in the atlas of pictures that stand in for them far off (`batches/tree-impostor-atlas.js`): which row each kind's first model has, and the atlas itself, baked once for the same kinds however many lands or towns ask for it.

```js
import { cardRows, createTreeCards } from 'roamwright/rendering/plants/tree-cards.js';

const trees = { palm: [{ impostor: {} }, { impostor: {} }], cedar: [{ impostor: {} }] },
  cardsOf = createTreeCards({ bake: async models => ({ rows: models.length }) });
cardRows(trees, ['palm', 'cedar']); // { palm: 0, cedar: 2 }
cardsOf(trees, ['palm', 'cedar']) === cardsOf(trees, ['palm', 'cedar']); // true: one atlas
```

**Gives back:** The row of each kind's first model.

## Farmland parted into fields, each put to its use, with its yards and tracks

`createFieldSurvey` of `geometry/towns/field-survey.js`. Parts a farmed land into parcels, as people have parted it over a long time, and says what each is put to.

```js
import { createFieldSurvey } from 'roamwright/geometry/towns/field-survey.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const survey = createFieldSurvey({ noise: createNoise(7).vnoise, height: () => 15 });
```

**Gives back:** `USE`, `bend`, `unbend`, `plan`, `boundary`, `yardAt`, `trackAt`, `layOut`, `draw`, `maps`, `lot`, `points`, `pixel`, `cleared`.

## Fibres or rags of bark hanging from a tree

`hungBark` of `geometry/props/hung-bark.js`. Bark that peels: long pale fibres that hang in loops and rags from the lower bole of a tree, as on a cedar, a melaleuca or an old birch.

```js
import { GeometryBuilder } from 'roamwright';
import { hungBark } from 'roamwright/geometry/props/hung-bark.js';

hungBark(new GeometryBuilder(), { high: 1.4, girth: 0.22, strips: 9 });
```

## Fields that keep to the ground a farmer could work

`createWorkedGround` of `geometry/land/worked-ground.js`. Where a land can be farmed, and what parcel lies there: fields only on the plain, clear of the shore, of rivers' banks, of higher ground, of sand and waste and of all that is built, dug or heaped. While a land is baked, `workAt` works a place out from the record of it (`land-site.js`) and leaves there how far it could be worked and how near a river is; those two numbers are kept in the sheet's `worked` channel, and `fieldAt` reads a place's parcel back from them between the sheet's points, as the ground's shader does, for whatever is planted in the fields.

```js
import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
import { createFarmPlots } from 'roamwright/geometry/land/farm-plots.js';
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createWorkedGround } from 'roamwright/geometry/land/worked-ground.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { vnoise } = createNoise(7),
  fields = createIrrigatedFields({ noise: vnoise, hash: createHash(7) }),
  plots = createFarmPlots({ noise: vnoise, parcelMiddle: fields.parcelMiddle }),
  site = createLandSite(),
  worked = createWorkedGround({ fields, plots, site });
plots.layOut({ farms: [{ x: 0, z: 0, rx: 400, rz: 300 }] });
worked.layOut({ plotsOnly: true });
worked.workAt(60, 40, 900, 0); // how far (60, 40), 900 m inland on level ground, is a worked parcel
```

**Gives back:** `layOut` says whether only the land's farms are worked, or its whole plain. `workAt` says how far a place is a worked parcel and leaves its `worked` and `riverD` in the record, which `write` puts into point k of a sheet's `worked` channel. `fieldAt` is the parcel read back: the fields' `field`, its `k` how far the place is one. `riverBytes` is the channel's steps to a metre of `riverReach`.

## Fields, plots of young wood and lone trees in open country round a place

`countryPatches` of `geometry/land/country-patches.js`. What an open country is to the eye round a place that stands in it: ground in patches of a few kinds, long the way they are ploughed, young wood planted on some, trees along the roads and here and there one alone. The patches are areas for `layGround` or for `round` of `createLaidLand`.

```js
import { countryPatches, countryTrees } from 'roamwright/geometry/land/country-patches.js';

const inside = (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 400,
  grounds = [{ surface: 'grass', colour: 0xa3966a }, { surface: 'soil', colour: 0x8f7859 }, { surface: 'grass', colour: 0x5f6a42 }],
  patches = countryPatches({ seed: 61, count: 40, near: 460, far: 1400, grounds });
countryTrees({ seed: 17, reach: 1600, inside, planted: patches.filter((_, i) => i % 3 === 2), roads: [] }); // [{ x, z, isPlanted, size }, ...]
```

**Gives back:** Areas with their `points`; the later lie over the earlier. **Shown by:** [bilkent/country.js](../../examples/bilkent/country.js).

## Fire on something that is carried, thrown or put down

`createHeldFlames` of `rendering/effects/held-flames.js`. Flames on a thing that is carried, thrown or set down in a film: a torch in a hand, a burning spear, an arrow alight, a watch fire's coals. Each tongue is a small shape that adds its light to what is behind it and licks from its own root, so it goes with whatever holds it; a fire that stays where it burns has the world's particles instead (`fireOnCoals`, runtime/towns/effect-sites.js).

```js
import { createHeldFlames, tonguesOnCoals } from 'roamwright/rendering/effects/held-flames.js';

const torch = createHeldFlames([{ x: 0, y: 0.36, z: 0, high: 0.32 }, { x: 0.03, y: 0.36, z: -0.02, high: 0.28 }]),
  watchFire = createHeldFlames(tonguesOnCoals({ y: 1, wide: 0.6 }));
scene.add(torch.group, watchFire.group);
torch.update(1 / 60);
```

**Gives back:** Their group, and what makes them lick: called each frame with the seconds since the last.

## Flags on the fronts of a street

`frontFlags` of `geometry/towns/front-flags.js`. Flags on poles that lean out from the fronts of a street's houses, as hotels, theatres and great shops have them: where each hangs. `createFrontFlags` (rendering/towns/front-flags.js) draws them, moving in the wind. Worker-safe.

```js
import { frontFlags } from 'roamwright/geometry/towns/front-flags.js';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';

const { houses } = planQuarter({ seed: 7 });
const rows = frontFlags(houses, { every: 30, kinds: ['striped', 'halves'] }); // a shopping street
const parade = frontFlags(houses, { every: 9, kinds: ['disc'], seed: 4 }); // a festival
const port = frontFlags(houses, { every: 60, colours: [[0x113855, 0xffffff, 0xb27540]] }); // the quays
```

**Shown by:** [times-square/signs.js](../../examples/times-square/signs.js).

## Flags that wave on houses or on roofs

`createFrontFlags` of `rendering/towns/front-flags.js`. Flags on their poles, moving in the wind: each cloth hangs from a pole that leans out of a wall or stands on a roof, its folds run out from the pole to its free end and it lifts with the gusts. One draw for all of them.

```js
import { createFrontFlags } from 'roamwright/rendering/towns/front-flags.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const flags = createFrontFlags([
  { x: 0, y: 7, z: 0, ax: 0, az: 1, kind: 'striped', colours: [0x9c1c28, 0xe9e5da, 0x20305c] },
  { x: 8, y: 12, z: 0, ax: 0, az: 1, kind: 'disc', lean: Math.PI / 2, long: 5 }, // roof mast
  { x: 2, y: 1, z: 4, ax: 1, az: 0, kind: 'halves', size: [0.4, 0.6], long: 1 }, // course marker
], { uniforms: cityUniforms(), wind: [2, 0.6] });
scene.add(flags.mesh);
flags.update(seconds); // each frame
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## Fog or blown snow that closes round a place

`createMistWalls` of `rendering/effects/mist-wall.js`. Walls of mist round whoever stands within them: a whiteout, a fog called up at sea, the edge of what a dream shows. Each is a ring of torn vapour, the nearest the thinnest, so that what comes through them fades in; they thin towards the foot or towards the head, and leave no hard line on water or against the sky.

```js
import { createMistWalls } from 'roamwright/rendering/effects/mist-wall.js';

scene.add(createMistWalls({ high: 18, head: 6, rings: [{ radius: 32, opacity: 0.96 }, { radius: 15, opacity: 0.42 }] }));
```

**Gives back:** Seen from within only. It writes no depth.

## Footprints, a great beast's clawed tracks or a horse's hoofprints in dust, ash or snow; grit and cinders over a plain; the broken edge of a hole

`strewGrit` of `geometry/land/ground-litter.js`. What lies loose on open ground, laid piece by piece on whatever shape the ground has: the prints of those who walked or rode over it, grit and cinders, and the broken slabs round the lip of a hole. Each is given to a sink with `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`), which draw thousands of them as one.

```js
import { createUnitShapes } from 'roamwright';
import { layFootprints, strewGrit } from 'roamwright/geometry/land/ground-litter.js';
import { createRemains } from 'roamwright/geometry/props/remains.js';
import { gravelStone } from 'roamwright/geometry/stones/stones.js';

const ground = (x, z) => 0.2 * Math.sin(x) * Math.cos(z),
  pieces = createRemains();
strewGrit(pieces, { shape: gravelStone(), count: 400, area: [-10, -10, 10, 10], ground });
layFootprints(pieces, { shape: createUnitShapes().sph, line: [[0, 8], [1, 0], [0, -8]], ground, seed: 2 });
console.log(pieces.count);
```

## Footprints, scorched and bloodied earth

`createGroundMarks` of `rendering/land/ground-marks.js`. What feet and blows leave on the ground: prints, scorched and bloodied earth, thrown stones, all faded after a while.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createGroundMarks } from 'roamwright/rendering/land/ground-marks.js';

const marks = createGroundMarks({
  parent: scene,
  ground: () => 0,
  groundColor: () => [0.3, 0.26, 0.2],
  noise: createNoise(7).tfbm,
});
marks.build();
marks.addMark('fire', 0, 0, 0, 2);
```

## Fruit, eggs, shot or shellfish piled up

`tieredHeap` of `geometry/props/tiered-heap.js`. Small things piled by hand, each tier a little smaller than the one it lies on: fruit on a stall, eggs, loaves, shellfish with their halves a little open, shot beside a gun.

```js
import { GeometryBuilder } from 'roamwright';
import { tieredHeap } from 'roamwright/geometry/props/tiered-heap.js';

tieredHeap(new GeometryBuilder(), { across: 5, along: 8, tiers: 3, tones: [0xa95132, 0xc28d42] });
tieredHeap(new GeometryBuilder(), { each: [0.115, 0.066, 0.21], split: true, tones: [0xb1a389, 0x4a4840] });
```

## Fur, sacks, earth, coins, blades, crowns, polished stone, obsidian, coals

`createMatteMaterial` of `rendering/materials/bright-materials.js`. Three plain materials: one for what is dull, as hide, cloth and earth; one that takes the light as metal, polished stone or something wet does, by the name of its look, and one that no light changes, for coals, a light in ice, or a shadow that goes by itself. All take the colours of the builders' corners.

```js
import { createMatteMaterial, createShinyMaterial, createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';

const coins = createShinyMaterial('struck'),
  embers = createUnlitMaterial(),
  rats = createMatteMaterial(), // the cheapest that takes the light
  shadow = createUnlitMaterial({ opacity: 0.24 }),
  threads = createUnlitMaterial({ color: 0xdde6f6, opacity: 0.4, both: true });
```

## Gear or tattoos that few of my people have, not in the first load

`createRareGear` of `geometry/people/rare-gear.js`. What only a few of a world's people wear or paint on themselves, fetched with the first of them who is to be built: a crown, a harness, a clan's tattoos. Nobody else's page or worker waits for it.

```js
// gear-of-mine.js, which every page and worker may load at once
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { createRareGear } from 'roamwright/geometry/people/rare-gear.js';

export const gear = createRareGear({ words: ['tattoo', 'crown'], load: () => import('./crowns.js') });
export const { buildBody } = createFigureBuilder({ paints: gear.paints, worn: gear.worn, finish: gear.finish });

// crowns.js, which only the crowned wait for
gear.tell({ worn: { crown: (figure, words) => crown(figure.body, words) }, paints: { clan: { colour: [0, 0, 0.2], at: () => 1 } } });
```

## Ghosts, birds or lights that circle somebody, each on a way of its own

`createCirclingShapes` of `rendering/effects/circling-shapes.js`. Shapes that circle somebody or something: ghosts about a man in a pit, kites over a carcass, lanterns round a shrine. Each has its own oval way, height, pace and size, leans into its flight and bobs as it goes; all of them are one draw.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { cowledShade } from 'roamwright/geometry/props/cowled-shade.js';
import { createCirclingShapes } from 'roamwright/rendering/effects/circling-shapes.js';
import { createFaintMaterial } from 'roamwright/rendering/materials/faint-material.js';

const shade = new GeometryBuilder();
cowledShade(shade);
const ghosts = createCirclingShapes({
  geometry: shade.build(),
  material: createFaintMaterial({ opacity: 0.6, both: true }),
  orbits: [{ x: 0, z: 0, wide: 2.4, deep: 1.9, high: 0.6, speed: 0.4 }, { x: 0, z: 0, wide: 2.7, deep: 2.1, high: 0.8, speed: -0.3, from: 2 }],
});
const group = new THREE.Group(); // the one they circle: hung under it, they follow it
group.add(ghosts.mesh);
ghosts.at(seconds, { reach: 0.8 }); // each frame: the seconds since they began
```

**Gives back:** The mesh, and what puts them where they are at a time, seconds: `reach` times their ovals' size, `pace` times their speed, the middle of each moved by its own of `asides`, metres in x and z.

## Ghosts, wraiths or shadows that run over the ground

`shadeKnot` of `geometry/props/torn-shade.js`. A torn shade: a hunched hood, flared shoulders and a mantle that tears into points behind, its sleeves streaming. A ghost, a wraith, a shadow that runs before an army. `shadeKnot` is several of them close together that shear away from one another at the hem, one shape for a stream of hundreds (`createGroundStream`). It faces +z, its foot at the origin, about 2 m high. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { shadeKnot } from 'roamwright/geometry/props/torn-shade.js';

const shades = new GeometryBuilder();
shadeKnot(shades, { members: [[0, 0, 1], [1.8, 4, 0.83]], tones: { hem: 0xdfe5ea, fold: 0xb9c2ca, dark: 0x929da8 } }); // pale ones
console.log(shades.count / 3); // corners
```

## Glasses of any outline, on a face or on a shelf

`glasses` of `geometry/people/glasses-part.js`. Glasses: two rims round lenses of any outline, the bridge between them and the arms to the ears. Reading glasses, a round wire pair, dark ones for the sun and goggles for work are one part with other numbers.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { glasses } from 'roamwright/geometry/people/glasses-part.js';

const into = new GeometryBuilder();
glasses(into, { frame: 0x111111, tint: 0xc8641e }); // for a show case
glasses(into, { lens: [0.046, 0.046], square: 0, rim: 0.0012, frame: { color: 0xb8a878, of: 'iron' } }); // round, of wire
glasses(into, { lens: [0.054, 0.028], square: 0.9, flat: 0.6, lenses: false, frame: 0x5a2c1c }); // narrow and square, with no glass in them
```

## Glasses with real lenses, on somebody's face or on a table

`createGlasses` of `rendering/people/glasses.js`. Glasses whose lenses are looked through: the engine's part (geometry/people/glasses-part.js) with a frame that shines, metal that is polished and tinted glass that colours what is behind it, mirrors the sky faintly and throws a thinner shadow than its frame.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { createGlasses, wearGlasses } from 'roamwright/rendering/people/glasses.js';

const pair = createGlasses({ tint: 0xc8641e, tintAbove: 0x6a3a1c, inlay: 0xd0d4d8 });
scene.add(pair.group);
const reader = createPerson({ age: 60 });
wearGlasses(reader, { frame: 0x141210 }); // or on a person of createPerson, fitted to their nose and ears
```

**Gives back:** The pair, resting with its bridge on the origin and looking along +z. **Ends:** `dispose()`. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js), [bilkent/graduate.js](../../examples/bilkent/graduate.js).

## Glowing stones, crystals or panels in the walls of a vault, a mine or a buried keep

`shiningStones` of `rendering/light/shining-stones.js`. Stones that shine of themselves, let into a wall: plates a hand deep, brightest at their middle, with veins of light through them. All of a place are one draw. What they light is the world's own: a lamp of its room before each.

```js
import { shiningStones } from 'roamwright/rendering/light/shining-stones.js';

scene.add(shiningStones([{ x: 0, y: 1, z: -4, wide: 0.5, high: 1.5 }], { light: [0.17, 0.27, 0.29] }));
```

## Grass and flowers on a mound, a roof or a plot, and the nest of ants; a heap of mud that slumps; a stain of blood, soot or mud on a deck or a floor

`sward` of `geometry/props/ground-parts.js`. What grows and is thrown up on open ground: tufts of grass with flowers among them, over a mound or on the level, the nest of a colony of ants with its runs, a heap of wet earth, and what has run or been trodden into a floor.

```js
import { graveMound } from 'roamwright/geometry/props/grave-parts.js';
import { antNest, sward } from 'roamwright/geometry/props/ground-parts.js';

const { back } = graveMound(into, { long: 2.2 });
sward(into, { at: back.at, fits: back, count: 20, flowers: 0.3 });
antNest(into, { wide: 0.7 });
```

## Ground trodden by a camp, burnt by a siege or rutted by carts

`createCampWear` of `rendering/land/camp-ground.js`. The ground of an army's camp before a town, and of the siege round it: grass trodden thin between the tents and worn to mud along the lanes, the narrow ways between the tents and the rings round the cookfires, a cart track with its ruts from the camp to the town, soot where fire fell on the ground, and drifted ash. The marks are laid once, baked into distance fields, and drawn as a step of the ground's shader; the shader's own noise is added to the distances, so an edge is ragged at any size.

```js
import { createCampWear } from 'roamwright/rendering/land/camp-ground.js';

const camp = createCampWear({
  town: { x: 0, z: 0, r: 60 },
  camp: { x: 0, z: 160, r: 50 },
  tents: { from: -40, every: 5, rows: [-30, -14, 14, 30, 44] },
});
camp.marks.lanes[0].set(0, -40, 0, 40); // from (x, z) to (x, z), about the camp's middle
camp.marks.laneWidths[0] = 1.6; // half the lane's width, metres
camp.marks.fires[0].set(-8, 6);
camp.bake(); // once every mark is laid
// createSettledGround({ ..., camp }) draws it
```

**Gives back:** `marks`, to lay before the bake: `lanes` (from x, z to x, z about the camp's middle) with `laneWidths` (half widths, 0 for none), `fires` (x, z about it), `track` (the cart track, from x, z to x, z on the land) and `scars` (x, z, radius on the land, radius 0 for none); what its shader reads, declares and does; `reaches(x0, z0, x1, z1)`, whether it shows on a piece of ground; and `bake()`.

## Hair or a beard on a head made of parts

`hair` of `geometry/people/hair-part.js`. The hair of a head and a beard, as shapes painted in one builder with the head they lie on: for a doll, a statue, a puppet, a crowd of one's own. They lie on the engine's face (face-part.js), or on a head of your own. For hair seen from close by as single strands there is rendering/people/hair.js, a mesh with a material of its own; the words are the same.

```js
import { GeometryBuilder } from 'roamwright';
import { beard, hair } from 'roamwright/geometry/people/hair-part.js';

const into = new GeometryBuilder();
hair(into, { cut: 'long', hairColour: 0x7a4a34 }); // a wig, where the head would be
beard(into, { beardCut: 'full', hairColour: 0x7a4a34, grey: 0.4 });
```

## Hair, a beard, brows and lashes on any head

`createHair` of `rendering/people/hair.js`. Hair by itself: a head of hair, a beard, brows and lashes for any head, one mesh a world sets where it likes. With nothing passed it is short brown hair on the engine's own head. A person of the engine (createFigureBuilder, geometry/people/figure-body.js) has theirs already.

```js
import { createHair } from 'roamwright/rendering/people/hair.js';

const hair = createHair({ cut: 'cropped', beardCut: 'short', hairColour: 0x7a4a34, grey: 0.25 });
scene.add(hair.mesh);
```

**Gives back:** The mesh, in the measure and from the origin of `head`, to be added beside it (without one: metres, from the middle of the head at the height of its pupils); `scalpAt` how thick hair stands over a point of the engine's head (millimetres); `shadeScalp` tints the colours of a head (three linear numbers a point) where hair stands on it, so that no bare skin shows between the locks; `dispose` lets its arrays go. **Ends:** `dispose()`.

## Hands that hold a book, a cup, a telephone, a ring of bread, a pen

`fingersAbout` of `motion/people/pastime-grasps.js`. How a hand holds what somebody reads, drinks or eats: told once for a kind of thing, it says where the arm brings the hand for the thing to be in its place, where the thing hangs on a hand that carries it away, and how each finger lies: a book's cover on the fingers and the thumb on its page, a telephone in the palm, a cup in the fist, the fingers' ends on the keys. So hand and thing are never told apart, and never come apart.

```js
import { GRASPS, fingersAbout } from 'roamwright/motion/people/pastime-grasps.js';
import { handOf } from 'roamwright/motion/people/figure-fingers.js';

const pose = fingersAbout(handOf(), GRASPS.page, 0.4); // the hand at the edge of an open book
```

**Gives back:** The pose.

## Hands that hold a cup, show a telephone, read a watch or tell something

`rowsOf` of `motion/people/hand-places.js`. Where the hands of somebody who stands go for what they do with them: a cup held before them and at the mouth, a telephone looked at or shown, a wrist whose watch is read, the strap of a pack, and the gestures of one who speaks. Each is a place, the way the thumb's side of the hand points and the way its back looks, in metres on the figure as it is modelled, told for a hand at x > 0; `rowsOf` brings the arms of one body to them, once.

```js
import { rowsOf } from 'roamwright/motion/people/hand-places.js';

const rows = rowsOf({ breadth: 0.17, eyes: [0, 1.6, 0.08] }, ['cup', 'sip']);
rows.sip[1]; // the seven angles of the arm at x > 0 with the cup at the lips
```

**Gives back:** By name the row of the arm at x < 0 and that of the one at x > 0, in the order of `HABITS` (crowd-idle.js).

## Hands that open or close by themselves, a giant's or a statue's, many at one draw

`createOpeningHands` of `rendering/effects/opening-hands.js`. Hands that open and close, one or a hundred at a draw: a giant's that reach out of the sea, a statue's that wakes, the dead's in a crypt. They are the engine's sculpted hand and arm (hand-part.js, arm-part.js), bent on the graphics card from one grip to another, so that a finger turns at its joints and keeps its length.

```js
import { Matrix4, Scene } from 'three';
import { createOpeningHands } from 'roamwright/rendering/effects/opening-hands.js';

const scene = new Scene();
const hands = createOpeningHands({ count: 2, color: 0x7d8f86, arm: { gaunt: 0.5 }, parent: scene });
const place = new Matrix4().makeScale(90, 90, 90); // as tall as a tower
function frame(seconds) {
  for (let i = 0; i < 2; i++) hands.set(i, place.setPosition(i * 40, 0, 0), 0.5 + 0.5 * Math.sin(seconds + i));
}
```

**Gives back:** `set` puts one at its place, open from 0 to 1; `shine` says how bright the veins are now. **Ends:** `dispose()`.

## Herd trails and dry stream beds drawn on a ground finer than its mesh

`createTrailMarks` of `rendering/land/land-trail-surface.js`. Dry stream beds and the trails herds tread, drawn on the ground's material from a small baked map.

```js
import { createTrailMarks } from 'roamwright/rendering/land/land-trail-surface.js';

const marks = createTrailMarks({ bounds: { x0: 0, z0: 0, x1: 600, z1: 400 } });
```

**Gives back:** `uniforms`, `reaches`, `bake`, `glsl`.

## Horns, ears, a mane, a coat of hair or a hide of scales for a beast

`horns` of `geometry/animals/creature-wear.js`. What a creature wears on its body (creature-parts.js): ears, horns, a crest of blades, a mane, and the coat of hair or the hide of scales it is covered in.

```js
import { head } from 'roamwright/geometry/animals/creature-parts.js';
import { coat, horns } from 'roamwright/geometry/animals/creature-wear.js';
import { createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';

const shape = createCreatureShape();
const { brow } = head(shape, { long: 0.5 });
horns(shape, { at: brow.at, fits: brow, long: 0.9, curl: -1.4 }); // a pair, for they stand on the brow
coat(shape, { color: 0x6b4a32, back: 0x35261c, long: 0.07 });
```

**Shown by:** [small-world-creatures.js](../../examples/small-world-creatures.js).

## Houses far off that light their windows by night

`createPlainHouseMaterials` of `rendering/towns/plain-houses.js`. What the plain houses of a settlement are drawn with, as they stand past the reach of their detail (`createTowns`): walls that paint their own windows, doors and timber where the house near by has them, and roofs in its colour.

```js
import { createPlainHouseMaterials } from 'roamwright/rendering/towns/plain-houses.js';

const night = { value: 0 }, // 1 when it is dark
  plain = createPlainHouseMaterials({ night }); // `walls`, `roofs`, `gables` and `distant`, for `standPlaceTown({ plain })`
```

**Gives back:** For `standPlaceTown`'s `plain`, or a `Town`'s walls and roofs, `createTowns`' gables and its mesh for the distance. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## Houses with plain walls that a fire blackened, for the morning after a sack

`sootOnHouses` of `rendering/towns/burned-houses.js`. The soot a fire leaves on the walls of houses that were burned and still stand: the whole wall smoked darker towards its top, over each opening of each storey a plume that narrows as it climbs, a band under the parapet where the fire came over it, and a splash of ash at the wall's foot. One mesh for a street of them, its patches fading into the wall, laid on whatever the walls are drawn with; put up and taken away as a scene asks.

```js
import { Scene } from 'three';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { sootOnHouses } from 'roamwright/rendering/towns/burned-houses.js';

const { fbm } = createNoise(createHash(3)),
  houses = [{ x: 0, y: 0, z: 0, w: 9, d: 7, h: 6.2, rot: 0.3 }]; // their middles on the ground, how large they are and how they are turned
new Scene().add(sootOnHouses(houses, { random: mulberry32(5), noise: fbm }));
```

**Gives back:** In the world's own metres, moved by nothing.

## How far each place lies from what people built, for what wears or roughens the ground

`wildness` of `geometry/land/land-wildness.js`. How wild each point of a land's grid is: how far it lies from what people built and laid out (towns and landmarks, the grounds its scenes are played on, roads, the channels of streams, farmland, water, the land's own edge). What wears or roughens the ground reads it: erosion (`erosion.js`) and the relief near the eye (`land-near-relief.js`) each touch only what it leaves wild, each with its own reach.

```js
import { wildness } from 'roamwright/geometry/land/land-wildness.js';

const stride = 65,
  far = new Float32Array(stride * stride).fill(400),
  wild = wildness({
    grid: { x0: 0, z0: 0, spacing: 10, stride, rows: stride },
    ...{ heights: new Float32Array(stride * stride).fill(20), waterLevel: 0, roadDistance: far, riverDistance: far },
    ...{
      clear: { places: 40, sites: 20 },
      reach: { above: [1, 6], road: [8, 60], river: [6, 40], place: [20, 90], site: [10, 50], edge: [0, 40] },
    },
  });
```

**Gives back:** One number to a grid point, 0 (tame) to 1 (wild).

## How high whatever stands at a place reaches, read off the graphics card

`createHeightProbe` of `rendering/land/height-probe.js`. Asks the graphics card how high the ground, or whatever stands on it, is under a square of the world, for things no height function knows.

```js
import { createHeightProbe } from 'roamwright/rendering/land/height-probe.js';

const probe = createHeightProbe(renderer, scene, { layer: 9, size: 32, above: 110, below: 10 }),
  top = await probe.measure(0, 0, 0, 12);
```

## Ivy up a wall, weeds by a path, reeds by the water, plants in tubs or in walled beds beside a house, a clipped hedge, weeds or flowers over a piece of ground

`climber` of `geometry/towns/garden-parts.js`. What grows about a building, as parts of its recipe: a creeper up its wall, weeds along a path, reeds at the water's edge, tubs with small trees and bushes on a roof, fruit trees in tubs on a terrace, beds walled in stone, a clipped hedge, weeds and flowers over a piece of ground. The plants themselves go into the site's `plant`, a list of plants (`createPlantList`, geometry/plants/plant-garden.js) that the world grows with its others; without one the stems, tubs and walls stand alone. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
import { climber, clippedHedge, fruitTub, grownPlants, planter, reedClumps, tubPlant, weedTufts } from 'roamwright/geometry/towns/garden-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const plant = createPlantList({ frame: houses.kitFrame });
const into = houses.site({ ...houses.kitNew(), plant }, { seed: 2 });
climber(into, { wide: 5, high: 6, runners: 9 });
weedTufts(into, { ahead: 2, wide: 6, deep: 2, count: 30 });
reedClumps(into, { ahead: 3, wide: 6, deep: 1, count: 9 });
tubPlant(into, { ahead: 5, row: 4, gap: 1.8 });
planter(into, { ahead: 8, wide: 2.3, deep: 5 });
fruitTub(into, { ahead: 11, aside: 2, pair: true });
clippedHedge(into, { ahead: 13, long: 6 });
grownPlants(into, { ahead: 18, wide: 6, round: true, grows: ['nettle', 'sedge'], count: 30 });
const orders = plant.orders(); // for the world's plants
```

## Ivy, a vine or a creeper on a wall, a fence or a tower in a town of today

`buildIvy` of `geometry/towns/wall-ivy.js`. A creeper on a wall of a town of today, as the town's own faces: leaves that lie over one another on their stems, thick where it has long hold and thin at its rim, with the wall bare between. Told by the wall's own shape, so that it goes round a tower as well as up a fence. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildIvy } from 'roamwright/geometry/towns/wall-ivy.js';

const faces = new CityFaces().place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
buildIvy(faces, { at: (along, up) => ({ point: [along, up, 0], looks: [0, 0, 1] }), long: 8, high: 3 });
// a vine in autumn, on the lower half of a round tower
const round = (along, up) => ({ point: [5 * Math.sin(along / 5), up, 5 * Math.cos(along / 5)], looks: [Math.sin(along / 5), 0, Math.cos(along / 5)] });
buildIvy(faces, { at: round, long: 14, high: 6, share: 0.4, leaf: 0.13, greens: [0x8a2f1c, 0xa4481f, 0x6f5a24] });
buildIvy(faces, { at: (along, up) => ({ point: [along, up, 0], looks: [0, 0, 1] }), long: 3, high: 2, share: 0.95, hangs: true }); // over a coping, hanging down
```

## Jade, amber or alabaster lit from within, a statue or a spirit whose edges shine in the dark

`createLitRimStone` of `rendering/materials/lit-rim-stone.js`. Stone that glows from within: jade, amber or alabaster with a light in it. It is polished and takes the light of its place, gives back a colour of its own out of its depth where one looks straight at it, and is brightest along its rims, where light would come through. So a thing of it reads against the dark from far off.

```js
import { Mesh, SphereGeometry } from 'three';
import { createLitRimStone } from 'roamwright/rendering/materials/lit-rim-stone.js';

const amber = createLitRimStone({ color: 0x9a5a14, glow: 0x3a1a04, rim: [1, 0.6, 0.2], heart: [0.12, 0.05, 0.01] });
const bead = new Mesh(new SphereGeometry(0.2), amber);
const husk = createLitRimStone({ opacity: 0.4 }); // seen through, but for its rims
```

**Gives back:** Two of one look share their program.

## Ladles on a rail, knives on a rack, a chopping board, a pile of plates, a rack of glasses, bottles on a shelf, salt and napkins, a price card

`hookRail` of `geometry/props/cookware-parts.js`. What lies and hangs about where many are cooked for: a rail of ladles, a rack of knives, a board with something cut on it, dishes in a pile, glasses in a rack, a stand with salt and napkins, a card that tells a price. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { dishPile, hookRail } from 'roamwright/geometry/props/cookware-parts.js';

const into = new GeometryBuilder();
dishPile(into, { count: 30, wide: 0.24 }); // plates
hookRail(into, { wide: 0.8, tools: ['pan', 'pan', 'whisk'] }); // its joint is on the wall
```

## Leaves on a tree or a shrub of my own, a dry palm frond on the ground

`leafClump` of `geometry/props/leaf-parts.js`. Leaves on a bough, for a tree that is written into the same shape as what stands about it: a clump of single leaves near by, and one soft mass of them from afar. (The trees of a wood, drawn by the thousand, are `growTree`'s: geometry/plants/tree-grow.js.)

```js
import { bole, bough } from 'roamwright/geometry/props/growth-parts.js';
import { leafClump } from 'roamwright/geometry/props/leaf-parts.js';

const { boughs } = bole(into, { high: 5, thick: 0.4, boughs: 6, top: 'whole' });
for (const fits of boughs) leafClump(into, { at: bough(into, { at: fits.at, fits }).tip.at, wide: 1.8, leaf: 0x5a6a34 });
```

## Levels of quality between Medium and High, one small part of the picture at a time

`createQualityLadder` of `runtime/device/quality-ladder.js`. The levels between two quality presets, one small step of the picture at a time: what is hardly seen and costs much goes first, and comes back last.

```js
import { createQualityLadder } from 'roamwright/runtime/device/quality-ladder.js';

const glow = { name: 'glow', settings: [{ glow: 1 }, { glow: 0.5 }], down: [{ card: 0.4, loss: 0.3 }] },
  grass = { name: 'grass', settings: [{ grass: 42 }, { grass: 14 }], down: [{ card: 0.3, loss: 3.3 }] },
  ladder = createQualityLadder({ steps: [glow, grass] });
ladder.figuresOf('medium+card1'); // { glow: 0.5, grass: 42 }: the glow is the first to go
```

**Gives back:** `orders`: every level from the lowest, for each side. `placeOf`, `figuresOf`: the settings and figures of a level, null for a preset off the ladder. `timesOf`: how many times what `from` costs `to` is reckoned to cost, the steps that are `idle` in this place left out, or null where it is not known. `reduced`: what a level has at less than the upper preset, in words, the most missed first.

## Light out of doors and windows on the ground before a house by night

`frontGlows` of `geometry/premises/front-glows.js`. What light falls out of a house's doors and low windows by night onto the ground before them, as `lightStreets` (rendering/towns/street-light-map.js) takes it as `more`.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { frontGlows } from 'roamwright/geometry/premises/front-glows.js';

const building = readBuilding({
  name: 'Hut',
  outline: [[0, 0], [0, 6], [8, 6], [8, 0]],
  storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [4, 6], wide: 1 }] } }],
  front: { windows: { every: 2, width: 1.2, sill: 0.9, head: 2.2 } },
});
frontGlows(building); // [{ x, z, to, out, channel, strength, reach }, ...]
```

**Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Light winding in the faces of a crystal, a gate or a gem as large as a house

`createFacetLights` of `rendering/light/facet-light.js`. Light that moves in cut crystal: on each facet it winds down into a dark hole, in bands of every colour, as if one looked along a shaft inside the stone. All facets are one shape, each in a tint of its own. One draw, no texture; it needs no lamp.

```js
import { createFacetLights } from 'roamwright/rendering/light/facet-light.js';

const cut = createFacetLights({ wide: 2.8, high: 5.2, round: { count: 12, out: 5.6 }, tints: [[0.55, 0.83, 0.92], [0.87, 0.49, 0.29]] });
cut.mesh.position.set(0, 2.6, 0); // the middle of the crystal
```

**Gives back:** `mesh`, `dispose`. **Ends:** `dispose()`.

## Lines along the edge of a road, a yellow kerb line, a pavement beside a road, a paved median or traffic island

`dressKerbs` of `geometry/ground/kerb-side.js`. What follows a kerb: the lines painted along it, the pavement behind it, the paving of the islands it goes round. A kerb is one closed line round all roads and yards (`roadSurface`); here each stretch of it is told by the road it borders and the side it is on, so that a line and a pavement go round every corner and island as the kerb does. Worker-safe.

```js
import { dressKerbs } from 'roamwright/geometry/ground/kerb-side.js';
import { roadSurface } from 'roamwright/geometry/ground/road-surface.js';

const roads = [{ line: [[-60, 0], [60, 0]], width: 7 }, { line: [[0, 0], [0, 50]], width: 6 }],
  { kerbs } = roadSurface({ roads }),
  { marks, walks } = dressKerbs({
    kerbs, roads, rise: -0.13,
    lookOf: (road, side) => ({ paint: { width: 0.15 }, ...(side > 0 && { walk: { width: 1.8, surface: 'flags', colour: 0x9a948b } }) }),
  });
// for `layGround`: `walks` before the road's own areas, `marks` after them
```

**Gives back:** Areas for `layGround`: `walks` and `islands` before those of the roads, `marks` after them; `sides` are the stretches themselves, what lies behind the kerb to their right. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/road-looks.js](../../examples/bilkent/road-looks.js).

## Lines painted on a floor, a board or a page: a court's, a car park's, a drawing's

`arcOf` of `geometry/props/painted-line.js`. Flat lines of an even breadth written into a builder: the lines of a playing court, a marker's words on a board, the plan on a drawing table, a border on a carpet. Corners are mitred, so a rectangle has whole ones.

```js
import { arcOf, paintedLine } from 'roamwright/geometry/props/painted-line.js';

paintedLine(into, [[-7, 4], [7, 4], [7, -4], [-7, -4]], { wide: 0.05, closed: true, lies: true }, [1, 1, 1]);
paintedLine(into, arcOf(1.8), { wide: 0.05, closed: true, lies: true }, [1, 1, 1]);
```

**Gives back:** The points.

## Living roots that seize a man, a house or a grave; a burnt body

`graspingRoots` of `geometry/props/grasping-roots.js`. What closes on a thing and drags it down: roots that weave in and out of the soil from one place to another and rise there round what lies in their grasp; and the burnt, twisted body of one who was caught by fire, his limbs drawn up and embers still in his cracks.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { burntRemains, graspingRoots } from 'roamwright/geometry/props/grasping-roots.js';

const wood = new GeometryBuilder(), char = new GeometryBuilder(), flame = new GeometryBuilder();
graspingRoots({ wood }, { reach: 12, count: 5 }); // from the origin along +z
burntRemains({ cloth: char, flame }, { at: new THREE.Matrix4().makeTranslation(0, 0, 12) }); // in their grasp: `at`, the frame it lies in
```

## Lockers, a changing bench, showers, a row of taps or a shoe rack

`lockers` of `geometry/props/washroom-parts.js`. What one changes, washes and leaves one's things at: lockers, a bench under pegs, a row of taps over a channel or a trough, a row of showers, a rack with a pair of shoes in each of its places. Each stands with a wall behind it, its front to +z.

```js
import { changingBench, lockers, shoeRack, tapRow } from 'roamwright/geometry/props/washroom-parts.js';

lockers(into, { across: 8, tiers: 2, ajar: 0.1, metal: 0x4d6b86 });
changingBench(into, { wide: 2.4, sides: 2 }); // free in the middle of a room, pegs to both sides
tapRow(into, { taps: 5, stools: true }); // one sits to wash one's feet
tapRow(into, { taps: 4, stools: false, up: 0.75, high: 1.1 }); // a school's washing trough
shoeRack(into, { across: 6, down: 4, full: 0.6 });
```

## Many dead or sleeping beasts over hilly ground

`layBodies` of `rendering/props/fallen-bodies.js`. The dead of an old battlefield, or beasts asleep, as copies of one posed body: each lies as it fell, on its own bearing, tipped with the slope of the ground it lies on, no two of one size or shade. One draw for all that share a shape. (`strewFallen` of geometry/props/remains.js lays a field of bodies built one by one; a crowd that moves is another matter.)

```js
import { BoxGeometry, MeshLambertMaterial } from 'three';
import { mulberry32 } from 'roamwright';
import { layBodies } from 'roamwright/rendering/props/fallen-bodies.js';

layBodies({
  parent: scene,
  geometry: new BoxGeometry(1, 0.5, 4), // a posed body, lying along z
  material: new MeshLambertMaterial({ vertexColors: true }),
  places: [[0, 0], [9, 4]],
  ground: (x, z) => 0.1 * x,
  random: mulberry32(4),
});
```

## Many goods in a shop or a store without a mesh for each

`gatherStock` of `geometry/props/stock-rows.js`. Goods told and not drawn: a shelf that is asked for its goods by a room that has a painter for them (`rendering/props/goods-stock.js`) says what stands in each of its rows, and the painter draws all rows of the room at once. Without a painter a shelf draws its goods itself, as anything else is drawn.

```js
import { Matrix4 } from 'three';
import { GeometryBuilder } from 'roamwright';
import { gatherStock, tellRow } from 'roamwright/geometry/props/stock-rows.js';

const builders = gatherStock({ cloth: new GeometryBuilder(), metal: new GeometryBuilder() });
tellRow(builders, { at: new Matrix4().makeTranslation(0, 1.2, 0) }, { form: 'jar', label: 'honey', size: [0.08, 0.12, 0.08], count: [9, 1, 3] });
builders.stock; // one row of nine jars, three deep
```

**Gives back:** The same.

## Many things set out in a row, strewn, heaped or stacked

`spread` of `geometry/props/spread.js`. Sets things out where there is room for them: in a row on a shelf, strewn over a table, heaped in a bowl, in courses in a hold.

```js
import { GeometryBuilder } from 'roamwright';
import { spread } from 'roamwright/geometry/props/spread.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';

const shelf = new GeometryBuilder();
spread(shelf, { things: [THINGS.jug, THINGS.cup], lay: 'row', wide: 1.4, deep: 0.3, gone: [2] }); // somebody has the third
```

**Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js).

## Marks on a road: crossings, lines between lanes, a strip for bicycles

`roadMarks` of `geometry/ground/road-marks.js`. What is painted on a road, as areas for a laid ground: broad bars where people cross, with studded plates at both kerbs, lines whole or dashed between the lanes, a strip of colour for bicycles, a line to stop at. Each row follows a line of its own, bent as it may be. Worker-safe.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';

const marks = roadMarks([
  { line: [[0, 0], [14, 0]], bars: { long: 3.4, wide: 0.6, gap: 0.6 }, plates: { colour: 0xd8a51f, rise: 0.15, group: 'pavement' } }, // a crossing
  { line: [[7, 4], [7, 90]], at: [-3.3, 0, 3.3], width: 0.12, dash: [3, 9] }, // four lanes
  { line: [[7, 4], [9, 50], [7, 90]], at: [6.2], width: 1.8, colour: 0x3f7f58 }, // a green strip for bicycles
]);
const ground = layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 24, z1: 96 }, areas: marks, base: { surface: 'asphalt', colour: 0x4a4a4c } });
```

**Gives back:** Areas for `layGround`; they come after the road's and the pavement's own, which they lie on. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/road-looks.js](../../examples/bilkent/road-looks.js).

## Meat for many, cooked over an open fire

`spitRoast` of `geometry/props/spit-roast.js`. A beast roasting whole on a spit: two forked uprights, the skewer laid across them, and the carcass on it. Stand it over a hearth (`stoneRing`, `hearthRing`) with a fire's coals under it.

```js
import { spitRoast } from 'roamwright/geometry/props/spit-roast.js';

spitRoast(into, { x: -2.8, z: -1.6, shapes: createUnitShapes() });
```

## Melons, gourds, pumpkins or a wild vine that runs along the ground

`creepingVine` of `geometry/props/creeping-vine.js`. A vine that creeps over the ground: its runners from the root outwards, winding, with its fruit lying along them. It bears no leaves of its own: it gives back where they stand, for the plants of the place, a garden's or a meadow's, to be drawn as copies there.

```js
import { GeometryBuilder } from 'roamwright';
import { creepingVine } from 'roamwright/geometry/props/creeping-vine.js';

const { leaves } = creepingVine(new GeometryBuilder(), { runners: 5, long: 4, fruit: 3, color: 0xbebe6c }); // [{ x, y, z, yaw }, ...]
```

## Mesas and benches of level rock over a plain, their rims worn and their walls clear of roads

`createLandBenches` of `geometry/land/land-benches.js`. A land's benches and mesas from its data: the tableland they raise over its sheet (`mountain-climate.js`), their rims worn in and out by the weather, and the walls beside its places and roads left as they were drawn. Their rock faces are `land-cliffs.js`'s.

```js
import { createLandBenches } from 'roamwright/geometry/land/land-benches.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const benches = createLandBenches({ noise: createNoise(7) }),
  mesa = { outline: [[-300, -200], [300, -200], [300, 200], [-300, 200]], height: 60, apron: 80, lip: 14 },
  sheet = { x0: -1024, z0: -1024, spacing: 8, stride: 257 };
const heightAt = benches.tableland({ benches: [mesa] }, sheet);
heightAt(0, 0); // 60 on its top
```

**Gives back:** `wornAt` makes what says how many metres weather has worn a land's rims in or out, in spurs and coves besides where it names a `benchWander` (`createHeldWander`). `tableland` makes the height of its benches over its sheet, outlined `benchFine` times finer than `LAND_BENCHES` says; `baked` over the sheet for a bake of all its rows, or asked of the outlines for a few places.

## Metal, hide or wet stone in a cellar, a cave or a hall, lit by its lamps

`createRoomPaint` of `rendering/light/room-paint.js`. A painted surface that stands in a room's baked light: metal, iron, hide, whatever is no wall. Damp things give the lamps back when they are seen aslant; the baked light has no direction of its own, so their sheen goes by the eye, stronger on what lies level, as water does.

```js
import { createInteriorLightUniforms } from 'roamwright/rendering/light/interior-bake.js';
import { createRoomPaint } from 'roamwright/rendering/light/room-paint.js';

const light = createInteriorLightUniforms();
const bronze = createRoomPaint(light, { rough: 0.36, metal: 0.12, damp: 0.35 });
const curtain = createRoomPaint(light, { rough: 0.82, both: true });
```

## Mirrors, number plates, lamps, handles or a sign on a vehicle's body

`plates` of `geometry/vehicles/vehicle-fittings.js`. What is fixed to the skin of a vehicle of today, each a part on the `skin` of a body (`vehicle-bodywork.js`): mirrors, plates, the lit sign of a line, what lies behind the glass of its lamps, and its trim: handles, wipers, rails, pipes. Each finds its own place on the skin, so that it fits a body of any shape. Worker-safe.

```js
import { plates } from 'roamwright/geometry/vehicles/vehicle-fittings.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';
import { plainBody } from 'roamwright/geometry/vehicles/vehicle-plain-body.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { skin } = plainBody(into, { long: 4.2, axles: [0.8, 3.4] });
plates(into, { at: skin.at, fits: skin, front: 0.45, rear: 0.6 });
```

## Models of houses in an architect's office or a school, on a table or under glass

`cardModel` of `geometry/props/card-models.js`. A model of a house or of a whole quarter, cut from white card and glued on a board: what stands on the benches and plinths of a school of architecture.

```js
import { cardModel } from 'roamwright/geometry/props/card-models.js';

cardModel(into, { shows: 'house', seed: 4 }); // storeys on posts, its roof lifted off beside it
cardModel(into, { wide: 0.9, deep: 0.7, shows: 'quarter', seed: 9 }); // blocks between streets, trees of wire
```

## Moonlight on a floor, a glow in a window, or one lit window far off, without a lamp

`restless` of `rendering/light/light-patches.js`. Light seen on a surface, or in an opening, where nothing is lit: the moon through an arch on the floor of a dark temple, a storm's glare at two windows, one lit window far up in a fortress. Each patch is a pane with an even or a fading edge; together they are one draw.

```js
import { createLightPatches, restless } from 'roamwright/rendering/light/light-patches.js';

const moon = createLightPatches([{ wide: 1.7, long: 3.4, lies: true, up: 0.03 }], { light: [0.62, 0.76, 1], strength: 0.34, fades: 0.4 }),
  storm = createLightPatches([{ z: -4, up: 1.9 }, { z: 4, up: 1.9 }], { light: [0.16, 0.85, 0.42] });
scene.add(moon.mesh, storm.mesh);
storm.shine(restless(2.5)); // each frame, with the seconds
```

**Gives back:** About 0.34 to 0.88.

## More than two arms on one of a crowd

`poseMoreArms` of `motion/crowds/crowd-more-arms.js`. The further arms of a crowd's people (geometry/people/more-arms.js), posed after everything else of them is: each does what the first arm of the other side does, as a figure's own does (arm-follow.js), so that no pose of a crowd has to know of them.

```js
import { CROWD_BONES } from 'roamwright/geometry/people/crowd-weld.js';
import { CROWD_POSE_WIDTH } from 'roamwright/geometry/people/crowd-own.js';
import { crowdRig } from 'roamwright/rendering/people/crowd-rig.js';
import { walkBones } from 'roamwright/motion/crowds/crowd-bones.js';
import { poseMoreArms } from 'roamwright/motion/crowds/crowd-more-arms.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const rig = crowdRig(createPerson({ garb: 'tunic', shoulders: [1.43, 1.24] }, { detail: 1 }).figure),
  world = new Float64Array(CROWD_BONES * 12);
walkBones(rig, world); // the seventeen that every body has
poseMoreArms(rig, world, 0, new Float32Array(2 * CROWD_POSE_WIDTH * 4)); // and those `rig.more` tells of, in two rows of the poses
```

## My beast to understand the poses my films ask of people

`createPoseWords` of `motion/acting/pose-words.js`. What a film asks of its people by a pose, told to a creature in its own words: a scene says `strike`, `lie` or `restrain` of whoever stands in it, and a beast's motion knows `strike`, `dead` and `held`.

```js
import { createPoseWords } from 'roamwright/motion/acting/pose-words.js';

const tell = createPoseWords({ strike: ['strike', 'bite'], dead: ['dead', 'lie'] });
tell({}, 'bite'); // { strike: true, dead: false }
```

**Gives back:** Sets every one of the words on `act`, true where the pose means it, and gives `act` back.

## My own skeleton to nod, bow, wave, throw or do an act of my own

`gestureAt` of `motion/people/body-gesture.js`. An act of the hands and the back (figure-acts.js: a nod, a bow, a throw, a drink, or a world's own) laid on any skeleton (geometry/bodies/skeleton.js). What it says of the left and the right arm, the first pair does, and each further pair after it a moment later. A near figure's muscles have the same acts for themselves, with what is in the hands (figure-pose.js, startAct).

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { gestureAt, gesturePose } from 'roamwright/motion/people/body-gesture.js';
import { FIGURE_ACTS } from 'roamwright/motion/people/figure-acts.js';

const body = bindBody(skeletonOf({ shoulders: [1.43, 1.2] })), // four arms
  parts = gestureAt(FIGURE_ACTS.bow, 0.6);
if (parts) gesturePose(body, FIGURE_ACTS.bow, 0.6, parts, 1); // 0.6 s into a bow
```

**Gives back:** Shared by every call; none before it begins and after its end.

## Nests and perches for ravens, eagles or gulls on a crag

`rockRoosts` of `geometry/land/rock-roosts.js`. Where great birds nest and sit on a rock: nests in the caves and large hollows of its walls, as far in as a bird has room, and on the open ends of its columns; and the bare places where the rest perch.

```js
import { rockRoosts } from 'roamwright/geometry/land/rock-roosts.js';
import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
import { createTriangleHeightField } from 'roamwright/motion/solids/triangle-height-field.js';
import { createSolidField } from 'roamwright/motion/solids/solid-field.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const rock = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(),
  ground = createTriangleHeightField(); // a height field of its faces
ground.add(rock.position);
ground.seal();
const { distance } = createSolidField(rock.field), // of its solid: how far any point is from its face
  { nests, bare } = rockRoosts({ hollows: rock.hollows, perches: rock.perches, ground, distance });
```

**Gives back:** Each `[x, y, z, the way out in radians]`.

## No shader is made in the middle of a world's first picture

`createWorldWarmup` of `rendering/world/world-warmup.js`. All that a world's first picture is drawn with, linked before it is drawn: what stands in the scene, its shadows, the passes over the picture, the mask its shafts of light are cast from and the names over it. `createWorld` asks for it twice: as soon as all is built, while textures and trees are still on their way from the workers, and again when they are there; what is linked by then costs nothing the second time.

```js
import * as THREE from 'three';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';
import { createWorldWarmup } from 'roamwright/rendering/world/world-warmup.js';

const options = { renderer, scene, camera, make: createShaderWarmup };
const plain = createWorldWarmup(options);
await plain.all(); // a landscape drawn straight to the screen
plain.dispose();
const lit = createWorldWarmup({ ...options, picture }); // a street with shafts of light and names over the shops
await lit.all();
const shop = new THREE.Mesh(geometry, material); // a single object added to the scene later
scene.add(shop);
await lit.link(shop);
lit.dispose();
```

**Gives back:** `link` has the programs of some things linked, with their shadows; `all` those of everything there is. Both promise when the card has done so. `levels` makes a function that prepares a new quality level with the same compiler. **Ends:** `dispose()`.

## Nobody who walks or stands before the eye as a world opens

`keptBefore` of `motion/towns/kept-free.js`. A place kept free of people for a while: before the eyes of whoever opens a world, and between them and what they look at. Ways on foot are bent round it (`createFootLayer`), nobody stays, comes out or keeps a post in it, and after its time it is ground like any other. A whole world makes one of its opening view and gives it to its people as `free`.

```js
import { keptBefore } from 'roamwright/motion/towns/kept-free.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';

const free = keptBefore({ eye: [0, 1.7, 0], look: [0, 2, 9] }, { wide: 5 }), // about the eye, and to 5 m broad where it looks
  people = createPlacePeople({ ways: [{ line: [[-20, 4], [20, 4]] }], doors: [{ x: -20, z: 4 }, { x: 20, z: 4 }], heightAt: () => 0, count: 12, free });
free.begin(); // the visitor sees it: its time runs
free.pass(1 / 60); // each frame
people.update(1 / 60);
console.log(free.isKept(), free.holds(0, 5)); // true true
```

**Gives back:** Null for an eye that looks over people's heads. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## One ghost, wraith or spirit that floats before somebody

`cowledShade` of `geometry/props/cowled-shade.js`. A cowled shade that hangs in the air upright: a narrow pointed cowl, open and hollow in front, gaunt shoulders, a shroud swept back that ends in rags, thin wisps streaming from it and two sleeves that reach ahead. A ghost, a wraith or a soul that circles somebody, where `shadeKnot` of torn-shade.js runs over the ground. It faces +z, its hem over the origin. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { cowledShade } from 'roamwright/geometry/props/cowled-shade.js';

const ghost = new GeometryBuilder();
cowledShade(ghost, { high: 1.8, wisps: 5, tones: { core: 0x9aa4b0, cloth: 0xb9c2ca, rim: 0xdfe5ea } }); // a pale one
```

## One level of quality put to use over a whole picture, and a close view that asks for less

`createPictureQuality` of `rendering/picture/picture-quality.js`. Draws a picture at the level of quality it is told: the sun's shadow, the passes over the picture, how far one sees and the size it is drawn at, all from one preset's figures. A close view, such as a film's in a courtyard, may ask for less while it lasts.

```js
import { createPictureQuality } from 'roamwright/rendering/picture/picture-quality.js';

const figures = { grass: 0 },
  quality = createPictureQuality({
    ...{ figures, taken: ['grass'], camera, sun, shadows: { range: 90, every: 1 }, post },
    apply: { resize },
  });
quality.draw({ shadow: 2048, range: 120, grass: 40, post: true }); // the sun casts, over 120 m, and figures.grass is 40
```

**Gives back:** `draw` puts a level's figures to use. A level the page takes by itself, in the middle of a visit, brings its figures and keeps the shading in use (`kept`, from `shading()`): the lighting, the shadows and the passes, any of which builds nearly every shader anew and holds the picture for seconds. `view` asks for a close view, which sees `far` metres, or for none; `leaveView` puts it off until a level is drawn again.

## One part many times: a pair, a row, or wherever a list says

`placedPart` of `geometry/builder/placed-part.js`. Parts that stand anywhere on a joint, once or many times over: a shift and a turn from the joint, a mirrored pair, a row, a ring, or a list of places. So a front takes four pillars, a rotunda sixteen, a street six lamps and a wall its windows from one line of a recipe, with no loop round it.

```js
import { GeometryBuilder } from 'roamwright';
import { jointAt } from 'roamwright/geometry/builder/assemble.js';
import { placedPart } from 'roamwright/geometry/builder/placed-part.js';

const bollard = placedPart('bollard', { high: [0.9, 0.2, 3, 'm'] }, (into, own) => {
  into.M = own.at;
  into.box(0, 0, 0, 0.3, own.high, 0.3, [0.4, 0.4, 0.38]);
  into.M = null;
  return { top: jointAt(own, 0) };
});
const quay = new GeometryBuilder();
bollard(quay, { row: 5, gap: 2.4 }); // five in a row, their middle on the joint
bollard(quay, { aside: 3, ahead: 4, pair: true }); // and one on either side
bollard(quay, { ring: 12, ahead: 6 }); // twelve in a circle, 6 m from the middle, each facing out
```

**Gives back:** `(into, options) => joints`: a list where it was built more than once.

## One person of my own in clothes of today: shirts, trousers, jackets and coats, cut as I say

`todaysGarments` of `geometry/people/wardrobe-today.js`. The patterns clothes of today are cut by, as kinds of garment beside the engine's older ones (garment-kinds.js): cut straight from the breast to the hem where those are drawn in at the waist, close at the shoulder and the sleeve, closed by a collar at the neck, with their seams told to the material (sewn-lines.js). A look says what someone wears by their names and numbers.

```js
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const kinds = todaysGarments(),
  dressed = shirt => createPerson({ wears: [{ cut: 'trousers', colour: 0x18181b }, { cut: 'buttoned shirt', ...shirt }] }, { kinds, material: sewnClothes() });
dressed({ colour: 0xe9ebee, hem: 0.8, curved: 0.05, lined: 0.3, pocket: true, cuffs: true }); // loose, with round tails and buttoned cuffs
dressed({ colour: 0x35506e, hem: 0.99, wide: 0.98, open: false }); // tucked in and closed to the neck
dressed({ colour: 0xb4502c, sleeve: 0.24, arms: 1.4, open: [[1.47, 0.05], [1.3, 0.002], [1.29, -0.01]] }); // of short wide sleeves, open far down
```

**Shown by:** [bilkent/graduate.js](../../examples/bilkent/graduate.js), [bilkent/statue.js](../../examples/bilkent/statue.js).

## One person who looks at whoever comes near, greets them, and looks about while nobody does

`createAttention` of `motion/people/person-attention.js`. What one person who stands somewhere heeds, laid over a movement had alone (movement.js): they breathe and blink, look at one thing and then another, follow whoever passes, and give their attention to a visitor who comes near: the eyes go first, the head after them and the shoulders last, with a nod for whoever has just come and a smile while they stay. The eyes keep to what is looked at while the head nods or the movement bows it, and to somebody lower they go down more than the head does, so that a brow or the frame of a pair of glasses does not hide them. One who is in a talk minds whom they talk with: a visitor is looked up at and greeted, and the talk goes on, with a look at them now and then (people-talking.js tells whom they mind). Only the bones of a figure are turned, so it goes with `createPerson` and with any figure of the same skeleton.

```js
import { createAttention } from 'roamwright/motion/people/person-attention.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const guide = createPerson({ seed: 4 }),
  heeds = createAttention(guide.figure, { seed: 0.4, near: 4, sights: [{ x: 3, y: 5, z: 9 }] });
// each frame, after the movement: guide.update(seconds); heeds.update(seconds, { visitor: camera.position, others: people.bodies });
```

**Gives back:** `update` is called after the movement has posed them: `visitor` is where the visitor's eyes are, `others` whoever moves about, their places at their feet and how fast they go. `minds`: whether a visitor has their attention.

## One picture of many trees from every side, for woods far off

`createTreeImpostorAtlas` of `rendering/batches/tree-impostor-atlas.js`. The pictures far trees are drawn from: each tree of a list seen from eight sides, side by side in one texture that keeps the leaves' cover as it grows small.

```js
import * as THREE from 'three';
import { createTreeImpostorAtlas } from 'roamwright/rendering/batches/tree-impostor-atlas.js';

const atlas = createTreeImpostorAtlas([new THREE.ConeGeometry(1.4, 6)]); // a row to each tree given; `atlas.dispose()` frees it
```

**Gives back:** Baked impostor atlas `{ texture, speciesTexture, mipmaps, width, height, tileSize, headings, columns, rowsPerColumn, species, dispose }`.

## One table of what every level of quality draws with on each device

`createQualityLevels` of `runtime/device/quality-levels.js`. All the levels of quality of a world on the device it is shown on, in one table: what each draws with, the steps Automatic goes between them, and the level this browser keeps.

```js
import { createQualityLevels } from 'roamwright/runtime/device/quality-levels.js';

const boats = { name: 'boats', words: 'boats', settings: [{ boats: 40 }, { boats: 12 }], down: [{ card: 1, script: 0.2, loss: 2 }] },
  levels = createQualityLevels({ name: 'harbour', desk: { steps: [boats] }, whole: { ultra: { boats: 200 } } });
levels.figuresOf('medium'); // { boats: 12 }: what a level draws with
levels.store.keptChoice(); // the level a visitor picked on a former visit, or null
```

**Gives back:** `figuresOf(level)`; `presets` by name and `steps`, the parts here; `ladder` for `createQualityFit`, null without steps; `store`; `reduced(level)` in words; `start` and `full`, the places on the steps a tool begins at and measures against, and `figuresAt(place, under)`, what such a place draws with, over the preset `under`; `opensDirect()`, whether this page may open with its picture drawn straight on the canvas, which then has to be smooth itself: only a preset with `post` needs none.

## One wall of a large building, its windows with their bars, its piers and its crown

`buildFront` of `geometry/premises/front-faces.js`. The faces of a large building's wall as it is seen from outside: the wall round its holes, the bars of its windows, panels, ledges, piers, fins, its foot and its crown (`planFront` plans the holes). Behind the holes is nothing: a room's own walls (`buildCell`) meet them from within, and the panes are told by where they stand, for whoever draws them painted or clear. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFront } from 'roamwright/geometry/premises/front-faces.js';
import { planFront } from 'roamwright/geometry/premises/front-plan.js';

const front = { from: [0, 0], to: [24, 0], levels: [0, 3.6, 7.2], words: { windows: { every: 3 } } },
  faces = new CityFaces();
front.holes = planFront(front.words, { length: 24, levels: front.levels });
buildFront(faces, front, { foot: -1 });
```

## One wide still mesh of which only what is in view is drawn

`tiledMesh` of `rendering/batches/frustum-tiles.js`. A large static mesh drawn in tiles that the frustum test culls one by one (`geometry/meshes/triangle-tiles.js` splits it). Every tile is its own geometry with its own bounds, but all of them read the source's attribute buffers and one reordered index, each through its own draw range: the card holds the vertices and the triangles once, as before the split.

```js
import * as THREE from 'three';
import { tiledMesh } from 'roamwright/rendering/batches/frustum-tiles.js';

const plain = tiledMesh(new THREE.PlaneGeometry(900, 900, 200, 200), new THREE.MeshStandardMaterial());
```

## Only the rooms drawn that can be seen, through doors and windows

`createRoomSight` of `geometry/premises/room-sight.js`. Which rooms of a building can be seen: from the room the eye is in through every doorway, window and open side, and on from there, each time only by what is left of the picture; from out of doors through the windows and doors near enough. Pure arithmetic.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { createRoomSight } from 'roamwright/geometry/premises/room-sight.js';

const sight = createRoomSight(readBuilding({
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
}));
sight.look({ eye: [4, 1.7, 3], matrix, reach: 40 }); // `matrix`: the camera's projection times its view; a Set of the numbers of the cells that are seen
```

**Gives back:** `look` takes the eye in the plan's frame, the matrix from that frame to the picture (sixteen numbers, column by column), how far off a window is still looked through from outside (40 metres), which doors are shut and not seen through, and which are closed and seen through only by the pane in their leaves (`look.peep`); its set is its own and changes with the next look. `cellAt` is the cell a point is in, null out of doors. `next` has the cells beside each, `wide` those of them that lie behind an open side.

## Outcrops and fallen rock along the uphill side of a mountain road

`trailCuttings` of `geometry/land/trail-cuttings.js`. Where rock stands out over a trail that is cut into a slope: along each length of it, on the side where the ground goes up steeply, the outcrops the frost has loosened, the largest highest up and the rest falling towards the foot. Plain numbers, for a world to stand its own rocks on. Worker-safe.

```js
import { mulberry32 } from 'roamwright';
import { trailCuttings } from 'roamwright/geometry/land/trail-cuttings.js';

const ground = x => Math.max(0, x) * 0.8; // it rises to the east
for (const { x, z, size } of trailCuttings([[0, 0], [0, -60]], { ground, random: mulberry32(2) })) console.log(x, z, size);
```

**Gives back:** Each outcrop's place, how large it is, the bearing of the trail there, the side it stands on, its course from the top, and the length of the trail it belongs to.

## Paint, tattoos or a pattern on the skin of a body

`mixSkin` of `geometry/people/skin-paint.js`. Colour laid on the bare skin of a body that is built already: a paler front, the grain of bark, coils drawn round the arms, hands of another stuff. It goes into the colours of the points, so it costs a frame nothing, and it is as fine as the points are; what must be fine near by is a pattern of the skin's own material (skin-pattern-tags.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { frontShare, mixSkin } from 'roamwright/geometry/people/skin-paint.js';

const { buildBody } = createFigureBuilder({ finish: parts => mixSkin(parts, 0xd8c38e, frontShare({ breadth: 1 })) });
const swimmer = buildBody({ bare: 1, skin: 0x2f4a78 }, 3, 0);
```

## Palms a flood takes, a wood a blast lays flat

`createFallingTrees` of `rendering/plants/falling-trees.js`. A stand of trees that a wind, a flood or a blast takes: they wave the harder it blows, then go over one after another, the way it runs, each as long about it as its height makes it, and lie. A few shapes are shared by all of them.

```js
import { MeshStandardMaterial, Scene } from 'three';
import { DATE_PALM, growPalm } from 'roamwright/geometry/plants/plant-palm.js';
import { createFallingTrees } from 'roamwright/rendering/plants/falling-trees.js';

const palms = createFallingTrees({
  grown: [7, 9].map(height => ({ height, parts: growPalm(height, { ...DATE_PALM, height }).near })),
  material: new MeshStandardMaterial({ vertexColors: true }),
  places: Array.from({ length: 12 }, (_, k) => [k * 6, 0, (k % 3) * 4]),
});
new Scene().add(palms.group);
palms.at(2.5, 1); // two and a half seconds after it struck
```

**Gives back:** `at` sets them `run` seconds after the strike (before it, less than 0), waving with `wind`, 0 to 1. They go down towards +z of the group.

## People at prayer, a congregation, a class that bows together

`restsInRite` of `motion/people/rites.js`. What a gathering does together, all at the same moment: the rounds of a prayer, a congregation that stands to sing and sits to hear, a class that bows. Each rite is a round of ways of holding oneself, so many seconds of each; who keeps it goes from one to the next by the ways between them, up over the feet and down onto the knees, with no jump. Everybody has the time from one clock, and is a breath early or late by a draw of their own.

```js
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { ritePose, restsInRite } from 'roamwright/motion/people/rites.js';

const body = bindBody(),
  now = { t: 40, own: 0.4, rest: 0, shift: 0 };
ritePose(body, 'prostrations', 40, now); // forty seconds into it
restsInRite('prostrations', 40); // whether one may join or leave without a jump just then
```

## People at work with their hands: hammering at a boat, mending a net, stirring a pot

`tellTrades` of `motion/people/trade-movements.js`. What people do at their work with their hands, kneeling, sitting on the ground or standing: a caulker who drives oakum into a seam, a fisherman who mends his net, one who stirs a pot. A world tells of them once, and then any row of its people `does` them by name.

```js
import { tellTrades } from 'roamwright/motion/people/trade-movements.js';

tellTrades(); // before `createWorld`
// people: { list: [{ x: 4, z: 2, rot: 1.6, does: 'caulk' }, { x: 9, z: 2, does: 'mend' }] }
```

**Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## People in the same clothes who are not each other's doubles

`personsOf` of `geometry/people/persons-today.js`. The persons one look of today is worn by: the same clothes on up to four people, each with a face, an age, a cut of hair and a beard of their own, so that nobody stands beside their double. They are the look's choices (`either`, crowd-either.js): one body for the graphics card, of which each person's row says whose head it wears, near and far.

```js
import { TODAY_CUTS, personsOf, wornBy } from 'roamwright/geometry/people/persons-today.js';

const student = { name: 'student', hairStyle: 'curls', age: 0.1, wears: [], does: ['walk'] };
personsOf(student, 7); // four of them: { faceSeed, hairStyle, beard, stubble, has, person }, the first as the look has it
personsOf(student, 7, { count: 2, cuts: { ...TODAY_CUTS, man: { young: ['crew', 'fade'] } } }); // two, shorn as a barber near by does it
personsOf(student, 7, { cuts: null }); // four faces and ages, all with the hair and the beard the look says, as in another time
wornBy({ ...student, hairStyle: 'bald' }, 7); // the look with its choices: under a headscarf no hair is told, only four faces and ages
```

**Gives back:** What each has over the look: `faceSeed` (person-of.js), `hairStyle`, `beard`, `stubble`, `has`, and as `person` how old the face is and how broad its neck, which is one for all of them: the same collar goes round it. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## People round a fire who talk with one another, without a crowd or a film

`settleToTalk` of `motion/people/fireside-talk.js`. People who sit in a round and talk: each looks from one to another, nods, and raises a hand when it is their turn. For figures that sit there already and do nothing else, as those far off round a camp's hearth; one that a crowd or a film moves has its own ways.

```js
import { Object3D } from 'three';
import { settleToTalk, talkInTurn } from 'roamwright/motion/people/fireside-talk.js';

const part = () => new Object3D();
const sitter = { group: part(), head: part(), chest: part(), armL: part(), armR: part(), foreL: part(), foreR: part() };
settleToTalk(sitter, { phase: 1.2 });
talkInTurn(sitter, 12.5, { phase: 1.2 }); // each frame, with the seconds of the scene
```

## People who go round posts, walls, rails and benches

`blocksOf` of `motion/towns/foot-blocks.js`. What bars people's way, as the round `blocks` that ways on foot are laid round (foot-net.js): posts, walls and rails told as the prisms of a house or of what stands round it, and as the boxes of a flight's rails.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { blocksOf, heightOnFloors } from 'roamwright/motion/towns/foot-blocks.js';

const blocks = blocksOf(
  [
    { points: [[0, 0], [0, 0.2], [6, 0.2], [6, 0]], y0: 0, y1: 1.1 }, // a wall of 6 m
    ...layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 8, z1: 8 }, areas: [], flights: [{ from: [2, 5], to: [2, 2], y0: 0, y1: 0.9, width: 5, steps: 6, rail: { at: [0.5] } }] }).solids,
  ],
  { heightAt: () => 0 },
); // `blocks` of `createPlacePeople`
const heightAt = heightOnFloors(() => 0, [{ points: [[0, 5], [0, 8], [4, 8], [4, 5]], y0: -0.2, y1: 0.8, floor: true }]); // over a landing before a door: 0.8 at 2, 6
```

**Gives back:** One for a post, a row of them along what is longer, and along each side of what is broad. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js), [bilkent/standing.js](../../examples/bilkent/standing.js).

## People who keep hours, and change places at once when the visitor turns the clock

`createDailyClock` of `motion/crowds/daily-clock.js`. Who is out of doors at which hour, and whether the visitor has just turned the clock.

```js
import { createDailyClock } from 'roamwright/motion/crowds/daily-clock.js';

let frame = 0,
  hour = 0.3;
const clock = createDailyClock({ getFrame: () => frame, getHour: () => hour });
```

**Gives back:** `hourNow()`, `clockTurned()`, `isOut(...)` and `shareOut(...)`, who or how many are out at that hour, and `hoursApart(a, b)`.

## People who read, write, eat, lie on the grass, sit cross-legged, lean at a wall

`restPose` of `motion/people/pastimes.js`. What people do who stay in a place for a while: how the body rests (cross-legged on a lawn, on the back, on the front over a book, leaning at a wall, beside the seat and the ground of body-poses.js) and what the hands are at meanwhile (reading, writing, typing, eating, talking, listening). The two are told apart, so whoever sits, lies or leans can read; what they read is drawn where the pose has it (`thingOf`). How one sits down there and gets up again is in settling-down.js. The arms are brought to their places once for a body (arm-to-place.js); a frame only sets them.

```js
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { poseHands, restPose } from 'roamwright/motion/people/pastimes.js';

const body = bindBody(),
  now = { t: 12, own: 0.4, rest: 0, shift: 0 };
restPose(body, 'prone', now); // on the front, up on the elbows
poseHands(body, 'prone', 'read', now);
```

## People who sit down, lie down and get up again

`standsBefore` of `motion/people/settling-down.js`. Sitting down and getting up again: on a seat, on the ground or a step, back on the heels, onto the back, onto the front over hands and knees, against a wall. A body goes from how it stands to how it rests (pastimes.js) and back, its feet staying where they are until its weight is off them.

```js
import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
import { settlePose, settlesIn, standsBefore } from 'roamwright/motion/people/settling-down.js';

const body = bindBody(),
  now = { t: 12, own: 0.4, rest: 0, shift: 0 };
standsBefore('sit'); // 0.6: where one stands, metres before the seat
settlePose(body, 'sit', 0.7 / settlesIn('sit'), now); // 0.7 s into it
```

**Gives back:** Metres; less than 0 behind it, where one goes down on hands and knees first.

## People who sit on uneven ground, on steps and at edges, and never on air

`spotsOnGround` of `motion/towns/spots-on-ground.js`. Fits the places where people come to rest to the ground as it lies there: whoever sits on a lawn leans with its slope, whoever sits on a step, a wall or a bench has their feet on what is before it, and a place that would hold somebody up in the air, half over an edge or inside a wall is left out.

```js
import { rowAlong } from 'roamwright/motion/towns/place-spots.js';
import { spotsOnGround } from 'roamwright/motion/towns/spots-on-ground.js';

const heightAt = (x, z) => (z > 0 ? 0 : 0.45); // a wall to sit on, whose edge runs along x
const stays = rowAlong({ line: [[0, 0], [9, 0]], y: 0.45, back: 0.3, rest: 'ground' });
const [{ spots }] = spotsOnGround(stays, { heightAt }); // `perch` 0.45: their feet are on the ground before it
```

**Gives back:** Without the places that nothing holds, and without the groups that have none left, or nobody to talk to.

## People with four arms, or six

`growArms` of `geometry/people/more-arms.js`. Further pairs of arms, for a people whose row says at which heights its `shoulders` are: [1.43, 1.2] is somebody with four arms. Each pair is the person's own arms once more, with their skin, their sleeves and their hands, on bones of its own.

```js
import { BONES } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { growArms } from 'roamwright/geometry/people/more-arms.js';

const built = createFigureBuilder().buildBody({ garb: 'tunic' }, 7, 1);
growArms(built, [1.43, 1.24], { bends: { left: -1, right: -1, bones: BONES }, fingers: 4 }); // the first height is that of the arms it has
```

## People, beasts or machines of my world on its screens, posters and advertisements, moving

`createScreenCast` of `rendering/light/screen-cast.js`. What screens show of a world itself: its people, beasts and machines, each filmed by a camera of its own, moving, cut out from what is behind them, on one sheet that all screens read. A few of them are filmed anew each frame by turns, so a dozen screens with people on them cost two small pictures a frame.

```js
import * as THREE from 'three';
import { createPerson } from 'roamwright/rendering/people/person.js';
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';

const dancer = createPerson({ seed: 4 });
dancer.move('cheer');
const cast = createScreenCast({
  faces: [{ object: dancer.group, from: [0.3, 1.66, 1.4], at: [0, 1.6, 0], high: 0.42 }],
  figures: [{ object: dancer.group, from: [0, 1.2, 6], at: [0, 0.95, 0], high: 2, update: seconds => dancer.update(seconds % 1.8) }],
  things: [{ object: new THREE.Mesh(new THREE.TorusKnotGeometry(0.3, 0.1), new THREE.MeshStandardMaterial()), from: [0, 1, 3], at: [0, 0, 0], high: 1 }],
});
onFrame(seconds => cast.update(renderer, seconds)); // and `screens.setCast(cast)`
```

**Gives back:** The sheet, how many faces, figures and things are on it one after the other, what readies the card for them without a halt, and what films them, once a frame. The objects stay their maker's. **Ends:** `dispose()`. **Shown by:** [times-square/actors.js](../../examples/times-square/actors.js).

## Pictures that climb with a stair, something on the wall of a landing

`climbsAlong` of `geometry/premises/stair-walls.js`. The walls beside a building's stairs, and how high its treads and landings are along them: for what hangs there, which climbs with them. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { stretchesOf } from 'roamwright/geometry/premises/room-dressing.js';
import { climbsAlong } from 'roamwright/geometry/premises/stair-walls.js';

const storey = { height: 3.2, rooms: { name: 'hall', doors: [{ at: [1.6, 0] }] } },
  outline = [[0, 0], [0, 7], [3.2, 7], [3.2, 0]],
  house = readBuilding({ name: 'House', outline, storeys: [{ ...storey, stairs: [{ area: [0.4, 1, 1.4, 6], up: '+z' }] }, storey] }),
  [hall] = house.rooms,
  climbs = stretchesOf(house, hall).flatMap(stretch => climbsAlong(house, hall, stretch));
console.log(climbs[0].part, climbs[0].footAt(climbs[0].u0)); // flight, and how high one stands at that end
```

**Gives back:** Round stairs have none.

## Places a land keeps as they are, off which its fields and its rain stay

`createClearings` of `geometry/land/land-clearings.js`. Ground a land keeps as it is. `holds circles round the places a world's story uses (a scene's ground, a landmark), which whatever spreads over the land keeps off: fields, runoff. {@link createLineClearings` holds strips along lines the same way: roads, with their banks and ditches, which the rain's wear is taken off again (`layBack` in erosion.js). `createRainRule` says how far rain may wear each point of a land (the mask `erosion.js` takes): only its higher ground, back from the shore, clear of rivers, of the land's edge, of the clearings, and of everything a land has laid out there.

```js
import { createClearings } from 'roamwright/geometry/land/land-clearings.js';

const clearings = createClearings({ fade: 60 });
clearings.set([[0, 0, 40]]); // forty metres about the well
clearings.clearOf(70, 0); // half way back to what covers the land
```

## Places for people to sit in a ring, on a step, on a wall, about a lawn

`ringOf` of `motion/towns/place-spots.js`. Where people come to rest about a place, as groups of spots for `createPlacePeople`: a ring on a lawn or on a square, a row along a step, a wall or a kerb, the places round a bench that is told, people strewn over a lawn, rows that face one way on the floor of a hall.

```js
import { inRows, onFlight, ringOf, rowAlong, seatsOf, strewn } from 'roamwright/motion/towns/place-spots.js';

const stays = [
  ringOf({ x: 4, z: 8, count: 4, wide: 0.9, rest: 'cross' }), // four on the grass
  ringOf({ x: -6, z: 2, count: 3, wide: 0.6, rest: 'talk' }), // three who stand and talk
  ...rowAlong({ line: [[0, 0], [9, 0]], y: 0.48, perch: 0.48, rest: 'ground' }), // on a low wall, their feet on the ground
  ...onFlight({ from: [0, -4], to: [0, -7], y0: 0, y1: 1.5, steps: 10, width: 9, count: 5 }), // at the sides of a stair, where nobody walks
  ...strewn({ area: [[10, 10], [30, 10], [30, 30], [10, 30]], count: 8, seed: 3 }),
  ...inRows({ x: 0, z: 40, yaw: 0, wide: 12, rows: 4, rest: 'heels' }), // side by side on a carpet, the front row the first to fill
];
const seats = seatsOf(stays, { taken: 0.6, seed: 5 }); // or, of the same places, who is there all day, for `createOpenWalkers`
```

**Shown by:** [bilkent/life/entrances.js](../../examples/bilkent/life/entrances.js), [bilkent/life/mosque.js](../../examples/bilkent/life/mosque.js).

## Plain painted things, or far stand-ins, with no texture

`createDullMaterial` of `rendering/materials/dull-material.js`. The plainest material: dull, with no texture, in the colours of the builders' corners or in one of its own.

```js
import { createDullMaterial } from 'roamwright/rendering/materials/dull-material.js';

const posts = createDullMaterial(),
  farTrees = createDullMaterial({ roughness: 1 });
```

## Planks and spars afloat after a wreck, jammed in a channel or heaped along a flood's edge

`flotsam` of `geometry/props/flotsam-parts.js`. Wreckage afloat: broken planks, spars and shingles that ride just awash, thrown together any way or carried along by a current. Each lies half under, a little tipped.

```js
import { flotsam } from 'roamwright/geometry/props/flotsam-parts.js';

flotsam(into, { wide: 40, deep: 26, count: 120 }); // after a wreck, on open water
flotsam(into, { wide: 12, deep: 80, count: 300, along: 0, strays: 0.5, keeps: (x) => Math.abs(x) > 3 }); // down both sides of a channel
```

## Posts, people or trees at even or uneven steps along a line

`placesAlong` of `math/plane/along-line.js`. Places along a drawn line, one after another: posts on a kerb, people in a queue. Free of three.

```js
import { placesAlong } from 'roamwright/math/plane/along-line.js';

placesAlong([[0, 0], [0, 8]], 1.6).length; // 6: both ends and what lies between
placesAlong([[0, 0], [3, 0], [3, 3]], i => 1 + i * 0.1)[1]; // { x: 1, z: 0, yaw: ... }: the way back along the line
```

**Gives back:** Each place, and the way to look, radians from +z towards +x, for whoever faces the line's beginning. **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Quality for phone and desk that fits itself to the device

`createWorldQuality` of `rendering/world/world-quality.js`. How finely a world is drawn on the device it is shown on: three levels with everything they change, a first guess from the device, the frames timed on its graphics card and the level moved until they hold, and the visitor's own choice, kept for the next visit.

```js
import { createWorldQuality } from 'roamwright/rendering/world/world-quality.js';
import { createFrameLoop } from 'roamwright/runtime/frames/frame-loop.js';

const quality = createWorldQuality({ renderer, sky, picture, resize, name: 'harbour' });
quality.start(); // before the first picture
quality.settle(); // once the first pictures have been drawn: from here the frames are timed
const loop = createFrameLoop({ step, render, fit: quality.timing });
```

**Gives back:** `start()`, `settle()`, `rest()` after a resize; `timing` for `createFrameLoop`; `getName()`, `getLevel()` with its figures, and `levelNow()`, which names a ladder's too; `suggestedQuality()`, `recommendedQuality()`, `chosenQuality()`, `chooseQuality(name | null)` and `reducedNow()`, for `qualitySetting`; `cardTime()`; `hold(who, held)`; `store`; `byHand`, as `createLevelFit` gives it, for a tool that measures what each part gains and loses (`createWorldTable`).

## Quarters of tall flats on the horizon

`buildFarFlats` of `geometry/towns/far-flats.js`. Blocks of flats a kilometre off, as a city's edge is seen from outside it: each a dark body with a pale band of balconies round every storey, which is all one sees of it from there. Of nearer ones `planQuarter` (city-quarter.js) has the houses.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFarFlats } from 'roamwright/geometry/towns/far-flats.js';

const faces = new CityFaces();
buildFarFlats(faces, { quarters: [{ x: -900, z: 300, over: [200, 300], count: 20, storeys: [8, 14] }], groundAt: () => 0, seed: 29 });
```

**Shown by:** [bilkent/country.js](../../examples/bilkent/country.js).

## Reed walls and thatch for a hut

`reedWall` of `geometry/towns/reed-parts.js`. The parts of a hut of reeds: walls of bundled reeds bound with withies on a low bank of earth, and a roof of thatch in layers. Parts of a house as those of house-parts.js. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { reedWall, thatchRoof } from 'roamwright/geometry/towns/reed-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const kit = houses.kitNew(); // the builders of the kit: `wood`, `wall`, `stone` and the others
const into = houses.site(kit, { x: 3, z: 1, seed: 8 });
const { eaves } = reedWall(into, { wide: 4, deep: 3.4, high: 2.3 });
thatchRoof(into, { at: eaves.at, fits: eaves, rise: 1.9 });
```

## Rings on a pool or a pond where a hand, a stone or a foot touches it, at a moment of a film's own

`createWaterRings` of `rendering/water/water-rings.js`. Rings that spread on water from where something went in, came out or stirs: a hand, a stone, an oar's blade, the first drops of rain. Each grows and fades by itself; the oldest gives way to the next.

```js
import { Object3D } from 'three';
import { createWaterRings } from 'roamwright/rendering/water/water-rings.js';

const pond = new Object3D(), rings = createWaterRings({ parent: pond, seconds: 2.6, reach: 0.8 });
rings.spread(0.4, 0.2, -1); // now, there, at the height of the water
rings.update(1 / 60); // every frame
```

**Gives back:** `spread` begins one, metres in the parent's frame; `clear` stills the water at once.

## Rivers in valleys of their own and lakes in basins, cut into a land

`createLandWaters` of `geometry/land/land-waters.js`. A land's inland waters, cut into its ground: rivers in valleys of their own, and lakes in basins.

```js
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createLandWaters } from 'roamwright/geometry/land/land-waters.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const waters = createLandWaters({ vnoise: createNoise(7).vnoise, site: createLandSite() });
```

## Roots, boughs or withies in a shape of my own; threads or webs slung between branches; vines, creepers or lianas hung between two trees

`bentLimbs` of `geometry/props/line-parts.js`. What is told by its lines alone: roots, withies or boughs that have grown or were bent into a shape of one's own; and fine strands slung from place to place, spiders' threads, gossamer, blown fleece; and a web of vines sagging from one tree to the next.

```js
import { GeometryBuilder } from 'roamwright';
import { bentLimbs, slungThreads, vineWeb } from 'roamwright/geometry/props/line-parts.js';

bentLimbs(new GeometryBuilder(), { limbs: [{ points: [[0, 0, 0], [0.1, 0.9, 0], [0.6, 1.4, 0]], thick: 0.12 }], bark: 0x382b22 });
vineWeb(new GeometryBuilder(), { from: [-3, 4.4, 0], to: [3, 3.8, 0], ropes: 9 });
slungThreads(new GeometryBuilder(), { points: [[0, 2, 0], [3, 2.4, 1], [6, 2.1, 0]], strands: 3 });
```

## Rows of windows, a gate of two leaves, a balcony or barred shutters on a wall

`windowRows` of `geometry/towns/front-parts.js`. What stands on the front of a great building: rows of windows, a ring of stones over an arch, a door of one or two strapped leaves between its jambs, a fanlight, a balcony, barred shutters (its signs are in sign-parts.js). Each lies on a wall's face (`wallMass`, `boxWall`), its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { balcony, leafDoor, windowRows } from 'roamwright/geometry/towns/front-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 14, deep: 10, high: 9 });
windowRows(into, { at: front.at, columns: [-4.5, 0, 4.5], sills: [1.2, 5.4], arched: true, but: [[1, 0]] }); // a door is in the middle
leafDoor(into, { at: front.at, leaves: 2, wide: 2.2, high: 3 });
balcony(into, { at: front.at, up: 5.2, wide: 4 });
```

## Rubble, dust or wreckage that hangs in the air without weight

`createHangingStones` of `rendering/effects/hanging-stones.js`. Stones, dust and rubble that hang in the air and do not fall: where weight has gone, in a wreck adrift, about a place out of the world. Each turns so slowly about its own way that only a second look shows it. All are one draw.

```js
import { BoxGeometry, MeshStandardMaterial, Scene } from 'three';
import { createHangingStones } from 'roamwright/rendering/effects/hanging-stones.js';

const scene = new Scene();
const rubble = createHangingStones({ shape: new BoxGeometry(), material: new MeshStandardMaterial(), count: 200, reach: [12, 5, 12], parent: scene });
rubble.update(3); // each frame, the seconds
```

**Gives back:** `dispose` leaves shape and material to their owner. **Ends:** `dispose()`.

## Sand or gravel raked in rings round a pool or a stone, a garden of dry stones

`rakedSand` of `geometry/props/raked-sand.js`. Fine sand on a floor of stone, raked or blown into low ripples that run in rings round a pool, a stone or a tree, here and there swept away.

```js
import { rakedSand } from 'roamwright/geometry/props/raked-sand.js';

rakedSand(into, { from: 5.2, rings: 14, within: 8.7 }); // round a pool, on a square of flagstones 17.4 m wide
rakedSand(into, { from: 0.8, rings: 9, gone: 0, sand: 0xd8d0c0 }); // round a stone in a garden of gravel
```

## Sand or snow banked against a wall, a road or a wreck, or a tongue of it over a pavement

`windDrift` of `geometry/props/wind-drift.js`. Sand or snow that the wind has laid against something or over it: a low mound with a long flank to the wind and a short one behind its crest, thinning to nothing at its edge, on the ground under it.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { windDrift } from 'roamwright/geometry/props/wind-drift.js';

windDrift(into, { at: standing(2, 0, 0), wide: 6, deep: 3, high: 0.7 }); // the wind comes from +z
```

## Scales on a merchant's, an apothecary's or a tax collector's table

`pairOfScales` of `geometry/props/scales-part.js`. A pair of scales: a turned foot and pillar, a beam that tips on its pivot, and a pan on three chains under each end.

```js
import { GeometryBuilder } from 'roamwright';
import { pairOfScales } from 'roamwright/geometry/props/scales-part.js';

const { pans } = pairOfScales(new GeometryBuilder(), { high: 0.5, tips: 0.12, metal: 0xb49658 }); // `pans[0]` is the lower one
```

## Scooters and motorbikes parked along a street

`layScooter` of `geometry/towns/scooter.js`. Small motorcycles as they stand at every kerb of a southern town: a scooter with its shield, a courier's with his box, a motorbike. One is a form of a few numbers, built about its frame's origin with its nose along the frame, leaning on its stand. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { SCOOTERS, layScooter } from 'roamwright/geometry/towns/scooter.js';

const faces = new CityFaces();
faces.place({ x: 4, y: 0, z: 2, ax: 1, az: 0, nx: 0, nz: 1 });
layScooter(faces, SCOOTERS.scooter);
layScooter(faces, { ...SCOOTERS.courier, paint: 0x2f6f9a });
layScooter(faces, SCOOTERS.motorbike);
```

## Scree, grit and pebbles on a rock, seen from near by only

`createLooseStones` of `rendering/land/loose-stones.js`. The small stones that lie on a rock (`restStones`), drawn only as far as each is seen: a stone comes in over the last part of its reach, growing.

```js
import * as THREE from 'three';
import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
import { createLooseStones } from 'roamwright/rendering/land/loose-stones.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { grit, stones } = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(), // its small stones, by kind
  group = new THREE.Group(),
  loose = createLooseStones({ grit, stones, material }); // the rock's own material
group.add(...loose.meshes);
loose.update(camera.position); // each frame: the camera's place in the group's frame
```

**Gives back:** `solidFaces` gives the faces of those as large as `least`, laid as they lie, for the ground that is walked on.

## Screens and advertisements that move, lit walls, letters that run round a building

`createScreens` of `rendering/light/screens.js`. Walls of moving light: any number of screens of any shape (`geometry/towns/screen-walls.js`), each with pictures of its own that move and are cut one to the next, letters that run along it, and near by the lamps it is made of; all in one draw. The light they throw on what is round them is `screen-light.js`'s. In a grid of panels, give two kinds of picture for neighbours to alternate, three or more for staggered cuts, or one for all of them to play variations on the same theme.

```js
import { createScreens } from 'roamwright/rendering/light/screens.js';

const screens = createScreens(
  [
    { line: [[0, 0], [14, 0]], up: [5, 13], show: { shots: ['silk', 'bottle'], words: [0, 1] } },
    { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }, // folded round a corner, all kinds by turns
    { line: [[0, 0.1], [14, 0.1]], up: [3.4, 4.4], show: { run: 3, colours: 6 } }, // letters that run
  ],
  { words: ['VELOUR', 'Nimbus', 'KITE & CO'], lines: ['Rain by nightfall', 'The harbour line is open again'] },
);
scene.add(screens.mesh);
onFrame(seconds => screens.update(seconds));
```

**Gives back:** `mesh`: all of them; `update` shows them as they are at a time; `setCast` gives them people and things to show (`screen-cast.js`), without whom the pictures `face`, `show`, `walk` and `thing` are others. **Ends:** `dispose()`.

## Sea shells, on a beach, an altar or a sill

`fanShell` of `geometry/props/shell-parts.js`. What a shore gives and people carry off: a fan shell with its ribs, and a whorled one, as large as is blown for a horn.

```js
import { GeometryBuilder } from 'roamwright';
import { fanShell, whorledShell } from 'roamwright/geometry/props/shell-parts.js';

fanShell(new GeometryBuilder(), { wide: 0.14, ribs: 7 });
whorledShell(new GeometryBuilder(), { long: 0.3, turns: 5 }); // a conch
```

## Seams, pockets and creases in the clothes of one person of today who is seen near by

`sewnClothes` of `rendering/materials/sewn-clothes.js`. The material of somebody seen near by in clothes of today: the weave, seams, plackets, pockets, buttoned cuffs and creases of what they wear (clothes-surface.js), on the plain colours of their body.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { sewnClothes } from 'roamwright/rendering/materials/sewn-clothes.js';
import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';

const wears = [{ cut: 'jeans', colour: 0x2f3d55 }, { cut: 'buttoned shirt', colour: 0xe9ebee, pocket: true }];
const friend = createPerson({ wears }, { kinds: todaysGarments(), material: sewnClothes() });
```

**Gives back:** Do not dispose of it. **Shown by:** [bilkent/graduate-company.js](../../examples/bilkent/graduate-company.js), [bilkent/graduate.js](../../examples/bilkent/graduate.js).

## Seats side by side on one beam, for a waiting room or a station

`seatBeam` of `geometry/props/beam-seats.js`. A steel beam that carries seats side by side, on feet that leave the floor free to sweep: waiting rooms, stations, the rows of a stand.

```js
import { GeometryBuilder } from 'roamwright';
import { seatBeam } from 'roamwright/geometry/props/beam-seats.js';
import { shellSeat } from 'roamwright/geometry/props/tube-parts.js';

const into = new GeometryBuilder(),
  { seats } = seatBeam(into, { count: 4, tables: [3] }); // the last place is kept for a small table
for (const { at } of seats) shellSeat(into, { at, shell: 0x2f6d8f });
```

## Seats, a dashboard and a steering wheel, or the inside of a bus

`carSeats` of `geometry/vehicles/vehicle-inside.js`. What is seen through the windows of a vehicle of today, as parts on the `inside` of a body or a chassis: `carSeats`, with the dashboard and the wheel, `doorCards`, and `busRoom` with rows of seats, poles and lamps. They are drawn near by only, but tell at every distance where people sit (their joints `seats`, the driver's first), and `rendering/vehicles/vehicle-riders.js` seats them there. Worker-safe.

```js
import { carSeats } from 'roamwright/geometry/vehicles/vehicle-inside.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { seats } = carSeats(into, { hip: 0.5, front: 1.6, rear: 2.5, dash: 1.1 }); // metres behind the nose
```

## Seats, doors or guards at even distances round a hall or a fire

`placesOnArc` of `math/plane/arc-places.js`. Places at even distances round an arc: the seats of a tier, the doors of a round hall, those who stand about a fire.

```js
import { placesOnArc } from 'roamwright/math/plane/arc-places.js';

const seats = placesOnArc({ count: 14, radius: 11, from: Math.PI, to: 2 * Math.PI }); // fourteen, on the north half
```

**Gives back:** Each `[x, z]`.

## Several geometries of one material as one mesh

`joinGeometries` of `geometry/meshes/joined-geometry.js`. Several geometries as one, so that what is always seen together is one draw: the parts of a wall that stand until it falls, the pieces of a cart.

```js
import { BoxGeometry } from 'three';
import { joinGeometries } from 'roamwright/geometry/meshes/joined-geometry.js';

const post = new BoxGeometry(0.2, 2, 0.2),
  gate = joinGeometries([post, post.clone().translate(1.6, 0, 0)]);
```

**Gives back:** A new geometry sharing no source arrays.

## Several storeys with the same walls and other rooms in them, their doors numbered

`roomsTold` of `geometry/premises/rooms-told.js`. One plan of walls for many storeys: the cuts of a storey told once, and for each storey what its rooms are, by their names. Worker-safe.

```js
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';

const WALLS = {
  ...{ cut: 'z', at: [5] },
  parts: [{ name: 'corridor' }, { cut: 'x', into: 2, parts: [{ name: 'west', doors: [{ to: 'corridor', sign: 1 }] }, { name: 'east', doors: [{ to: 'corridor', sign: 2 }] }] }],
};
export const storeys = [
  { height: 3.4, rooms: roomsTold(WALLS, { west: { use: 'office' }, east: { use: 'classroom' } }, { signs: 'A-1' }) }, // A-101 and A-102
  { height: 3.4, rooms: roomsTold(WALLS, { west: { use: 'store' }, east: { use: 'computerRoom' } }, { signs: 'A-2' }) },
];
```

**Gives back:** The same cuts with the rooms' own words. **Shown by:** [bilkent/buildings/fa.js](../../examples/bilkent/buildings/fa.js), [bilkent/buildings/fb.js](../../examples/bilkent/buildings/fb.js).

## Shader programs for a new quality level

`createLevelPrograms` of `rendering/loading/level-programs.js`. The programs of a scene for a level of quality it is not drawn at yet, linked while the picture goes on at the level it has.

```js
import { createLevelPrograms } from 'roamwright/rendering/loading/level-programs.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';

const warmup = createShaderWarmup({ renderer, scene, camera });
const linkLevel = createLevelPrograms({ warmup, scene, camera, sun });
await linkLevel({ post: false, shadow: 0 }); // straight to the canvas
await linkLevel({ post: true, shadow: 0 }); // post-processing without shadows
await linkLevel({ post: true, shadow: 1024 }); // a shadowed scene
warmup.dispose(); // when the scene is done
```

**Gives back:** Kept once every program of the scene for such a level has linked; an aborted `signal` stops the asking for more.

## Shaders all built behind the loading bar, and a few at a time after it

`createCompilationSchedule` of `rendering/loading/compilation-schedule.js`. Decides when shaders are compiled: all at once behind a loading screen, and a few at a time once somebody walks about.

```js
import { createCompilationSchedule } from 'roamwright/rendering/loading/compilation-schedule.js';

const beginCompiles = root => renderer.compileAsync(root, camera, scene),
  schedule = createCompilationSchedule({ renderer, scene, beginCompiles, putToUse: async () => {}, useProgram: () => {} });
await schedule.warmShaders(scene, { blocking: true });
```

## Shaders put to use a few at a time, so that none holds a frame

`createFirstUse` of `runtime/loading/first-use.js`. Shader programs put to use before they are needed. A driver finishes a program only when it is first used, which can hold a frame for tens of milliseconds; here that happens a few at a time, behind other work.

```js
import { createFirstUse } from 'roamwright/runtime/loading/first-use.js';

const { useAtFrameStart } = createFirstUse({ renderer });
useAtFrameStart(); // at the head of each frame
```

**Gives back:** `useAtFrameStart()` at the start of each frame; `putToUse(programs, signal)` gives a promise kept when they have been used; `schedule`, `useProgram` and `hasWaiting` are the steps it is made of.

## Shadows, rats or husks that pour over the ground and are gone

`createGroundStream` of `rendering/effects/ground-stream.js`. A stream of shapes that pours over the ground for a while and is gone: shadows before an army, blown husks, a run of rats. Each shape sets out a little after the first, skims the ground at its own pace, swaying, and shrinks away at the end of its way. All are one instanced draw.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createGroundStream } from 'roamwright/rendering/effects/ground-stream.js';

const step = createGroundStream({ geometry, material, parent: scene, ground: groundAt, random: mulberry32(3), x: 20, z: -50, width: 40, count: 30, start: 10, end: 40 });
step(seconds); // each frame
```

**Gives back:** Steps the stream to the second `t`. It allocates nothing.

## Shafts of sunlight, and the dazzle of looking into the sun

`createSunInPicture` of `rendering/sky/sun-in-picture.js`. Where the sun stands in the picture, for what it does to the lens: shafts of light round it, and the dazzle of looking into it.

```js
import { createSunInPicture } from 'roamwright/rendering/sky/sun-in-picture.js';

const aimSun = createSunInPicture(camera);
const beforePasses = (post, env) => aimSun(post, env); // each frame, given what createPostProcessing and createDayCycle made
```

**Gives back:** Told the passes and the sky's figures once a frame, before the passes are drawn: it sets the lens, the sun and its shafts in the last pass, and the dazzle in the bloom. `isUnderSky` is false in a closed room.

## Shafts, a pole, a yoke or collars for a beast to pull by

`pole` of `geometry/vehicles/cart-draught.js`. What a cart or a wagon is drawn by: a pair of shafts for one beast, a pole for a team, the yoke of oxen and the collars and traces of horses. Each gives the places where its beasts stand. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { pole, yoke } from 'roamwright/geometry/vehicles/cart-draught.js';

const harness = new GeometryBuilder();
const { tip } = pole(harness, { long: 3.4, high: 1.3 });
const { beasts } = yoke(harness, { at: tip.at, beasts: 2 }); // where the oxen stand
```

## Shelves along a wall, or a counter's panelled front

`shelving` of `geometry/props/shelf-parts.js`. Shelves, the panelled front of a counter and the rail before it. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { shelving } from 'roamwright/geometry/props/shelf-parts.js';

const { boards } = shelving({ wood: new GeometryBuilder() }, { wide: 3, high: 2.2, shelves: 5, bays: 2, back: false });
console.log(boards.length); // where what stands on them goes
```

## Shelves full of goods, books or bottles, in a shop or a store room

`shelfGoods` of `geometry/props/goods-shelves.js`. Shelves of a shop with their goods: books, boxes, tins, bottles, cakes or folded cloth, in runs of one kind as a shop has them.

```js
import { displayShelves, shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';

const { boards } = displayShelves(into, { sides: 2, goods: null }); // bare ones, to be filled shelf by shelf
shelfGoods(into, { at: boards[0].at, fits: boards[0], goods: 'books' });
displayShelves(into, { goods: 'bottles', wide: 1.2, high: 2, metal: 0x4a3626 }); // a wine merchant's
```

## Shields along a ship's side, or a beast's head carved on her stem

`hungShields` of `geometry/ships/ship-war-gear.js`. What a ship of war shows on her outside, each a part: the shields of her crew hung along her sides, and the carved head of a beast on her stem.

```js
import { GeometryBuilder } from 'roamwright';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { beastHead, hungShields } from 'roamwright/geometry/ships/ship-war-gear.js';

const warship = new GeometryBuilder();
const { rail, stem } = hull(warship, { long: 24, wide: 5, stern: 'pointed' });
hungShields(warship, { at: rail.at, fits: rail, count: 14, round: true });
beastHead(warship, { at: stem.at, fits: stem, size: 1.4, ears: 0.3 });
```

## Ships sailing past in the distance, or something adrift on the water

`createShipsPassing` of `motion/ships/afloat.js`. What moves on the water by itself: ships that go by far off, one after another and over again, and a thing adrift that comes and goes about its place. Each is worked out from the time alone, so that a film may begin anywhere in it.

```js
import { Object3D } from 'three';
import { createAdrift, createShipsPassing } from 'roamwright/motion/ships/afloat.js';
import { hullDimensions, hullPeriods } from 'roamwright/motion/ships/hull-hydrostatics.js';

const ships = [new Object3D(), new Object3D()],
  spec = { L: 12, beam: 3, draught: 1.6 }; // half her length and half her breadth
const sail = createShipsPassing(ships, { from: [-900, 400], to: [900, 400], speed: 4, hull: hullPeriods(hullDimensions(spec)) });
const float = createAdrift({ x: 3, z: -8, wander: [0.4, 0.9] });
sail(12.5); // seconds: every ship is where she is then
float(12.5, ships[1].position);
```

## Shops along my streets of which no two neighbours sell the same, with signs in my own words

`dealShops` of `geometry/towns/quarter-houses.js`. What the houses of a quarter owe each other, however it was planned: no two neighbours alike, and no two shops side by side that sell the same. Worker-safe.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { dealShops } from 'roamwright/geometry/towns/quarter-houses.js';
import { SQUARE_TRADES } from 'roamwright/geometry/towns/shop-trades.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { houses } = planQuarter({ seed: 7 });
dealShops(houses, mulberry32(5), { trades: SQUARE_TRADES, places: ['TIMES', 'GRAND'], apart: 26 }); // each house now has its `trades`, for `buildHouse`
```

**Shown by:** [times-square/towers.js](../../examples/times-square/towers.js).

## Small farms in open country, their fields ending in no straight edge and their yards left free

`createFarmPlots` of `geometry/land/farm-plots.js`. The farms of a green land: small plots of worked parcels in open country, whose fields thin out toward a wandering edge, and which leave the yard of each farmstead and the gardens of each hamlet free. A plot is an ellipse in the land's data; which parcel belongs to it is asked at the parcel's middle, so an edge takes a field whole or leaves it (`irrigated-fields.js` lays the parcels out). Plain arithmetic, the same on a page and in a worker.

```js
import { createFarmPlots } from 'roamwright/geometry/land/farm-plots.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const plots = createFarmPlots({ noise: createNoise(7).vnoise });
plots.layOut({ farms: [{ x: 0, z: 0, rx: 300, rz: 200, yard: 30 }], hamlets: [{ x: 260, z: 0, houses: 6 }] });
plots.farmedAt(90, 20); // 1 among its fields, 0 in its yard and past its edge
```

**Gives back:** `layOut` takes a land's farms; `laid` says whether it has any. `inFarms` says how far a place lies in some plots, 0 to 1, and `within` how far in the land's own; `clearOfYards` how far it lies clear of every yard and garden, 1 everywhere in a land without farms; `farmedAt` how far the parcel it lies on belongs to a farm.

## Small steps of quality all the way from High to Low

`createWholeLadder` of `runtime/device/whole-ladder.js`. The levels all the way from High to Low, one small step of the picture at a time: a ladder between each two presets (`createQualityLadder`), joined at Medium.

```js
import assert from 'node:assert/strict';
import { createWholeLadder } from 'roamwright/runtime/device/whole-ladder.js';

const grass = { name: 'grass', settings: [{ grass: 42 }, { grass: 14 }, { grass: 5 }], down: [{ card: 0.3, loss: 3 }, { card: 0.2, loss: 2 }] },
  glow = { name: 'glow', settings: [{ glow: 1 }, { glow: 0.5 }], down: [{ card: 0.4, loss: 0.3 }] },
  people = { name: 'people', settings: [{ people: 1 }, { people: 0.5 }], down: [{ card: 1, loss: 5, last: true }] },
  lamps = { name: 'lamps', settings: [{ lamps: 1 }, { lamps: 0.5 }], down: [{ card: 0.3, loss: 1 }] },
  ladder = createWholeLadder({ steps: [grass, glow, people, lamps], medium: { grass: 1, people: 0, lamps: 0 } });
assert.deepEqual(ladder.orders.card, ['low', 'low+card1', 'medium', 'medium+card1', 'high']);
assert.deepEqual(ladder.figuresOf('low'), { grass: 5, glow: 0.5, people: 0.5, lamps: 0.5 }); // people go at Low itself, with the last step
```

**Gives back:** One ladder: its `orders` and `names` go from Low to High. `reduced` tells all that a level has at less than High.

## Smoke, dust and flames by the thousand, moved by the graphics card

`createParticleSystem` of `rendering/effects/particles.js`. Smoke, dust, sparks, flames and mist: thousands of small sprites moved by the graphics card alone, in two draws.

```js
import { createParticleSystem } from 'roamwright/rendering/effects/particles.js';

const particles = createParticleSystem({ scene, pointScale: { value: 600 }, sceneDepth: { value: null }, elapsed: () => 0 });
```

**Gives back:** `emberMaterial`, `fxU`, `makeParticles`, `pFlush`, `pReset`, `pSpawn`, `spawn`. **Shown by:** [scenes.js](../../examples/scenes.js).

## Smoke, fires and mist driven once a frame by the sky and the wind

`createEffectsFrame` of `rendering/effects/effects-frame.js`. Per-frame particle effects driver: synchronises sky, sun, fog, and wind uniforms for particle shaders, runs the effect-site schedule (`createSiteSchedule`), applies camera shake (`shakeCamera`), runs optional post-step hooks (e.g. smoke shadows), and flushes the additive and alpha particle pools. Zero per-frame allocations.

```js
import { createEffectsFrame } from 'roamwright/rendering/effects/effects-frame.js';

const pools = { uniforms, emitters, schedule, sites, fx, flush },
  sky = { camera, wind, env, sun, hemi, fogDensity: () => 0.0004, elapsed: () => seconds },
  place = { spaceId: () => 'world', groundOfSite: () => heightAt, qualityFx: () => 1, hearthShare: () => 1 },
  updateEffects = createEffectsFrame({ ...pools, ...sky, ...place });
updateEffects(1 / 60);
```

## Smoke, sparks or spray that goes on through a film, at many places or along a front that moves, without a loop

`burstSteps` of `runtime/films/burst-steps.js`. The bursts of a film that go on for a while: smoke off a row of fires, spirits that circle somebody, the spray and the silt along a wave that runs over the land. Told once with its beat, its places and what changes on the way, in place of a loop over seconds. Each gives rows of a scene's script (`scene-script.js`), to be put among the others.

```js
import { burstSteps, frontSteps } from 'roamwright/runtime/films/burst-steps.js';

burstSteps({ kind: 'smoke', from: 4, to: 9, every: 1.5, at: [[0, 2, 0], [6, 2, 1]], count: 10, size: 2 }); // by turns off two fires
// a wall of water, 12 m high at first and 3 m at last, comes 200 m nearer in ten seconds
frontSteps({ kind: 'spray', from: 20, to: 30, every: 0.8, marks: [[20, -200], [30, 0]], along: [-40, 0, 40], over: [12, 3], count: 50, size: [6, 3], speed: [12, 7] });
```

**Gives back:** The steps: `[second, 'burst', kind, where, count, size, speed]`.

## Snow, grit or spores that drift past the camera

`createSpecks` of `rendering/effects/blown-specks.js`. Specks that hang in air or in water, or are blown through it: snow on the wind, the grit a river carries. They fill a box, as one cloud of points; with `wrap` the cloud can be blown along x without end.

```js
import { createSpecks } from 'roamwright/rendering/effects/blown-specks.js';

const snow = createSpecks({ box: [20, 8, 30], count: 2400, size: 0.022, color: 0xf2f6ff, wrap: 3 });
scene.add(snow);
function frame(seconds) {
  snow.position.x = (snow.position.x + seconds * 7) % 20;
}
```

## Somebody in a costume with a big soft head

`plushCostume` of `geometry/people/costume-heads.js`. The heads of costumes: a large soft one worn over one's own, of no known character. A row of numbers makes a bear, a rabbit, a horned thing or one with a fin, for who plays to the public in a square or hands out leaflets before a shop. With clothes of one colour and `skin` of the same (looks-today.js) the whole figure is of one stuff.

```js
import { plushCostume } from 'roamwright/geometry/people/costume-heads.js';

const bear = plushCostume({ name: 'bear', colour: 0x3f7fc1, face: 0xe9dcc0 });
const imp = plushCostume({ name: 'imp', colour: 0xb8322f, ears: 'horns', trim: 0x2b2320, snout: 0.2, eyes: 0.05 });
const hare = plushCostume({ name: 'hare', colour: 0xd9d2c4, ears: 'long', snout: 0.6, does: ['sell'] }); // before a shop, with leaflets
// `createStreetLife({ characters: [bear, imp, hare], ... })`, and a seat of `createOpenWalkers` with `role: 'beckon'` or 'sell'
```

**Gives back:** The character: a look as looks-today.js has them. **Shown by:** [times-square/crowd.js](../../examples/times-square/crowd.js).

## Somebody who stands for a long time and does not look rooted to the ground

`createSmallSteps` of `motion/people/small-steps.js`. The small steps of somebody who stands: now and then the foot that bears nothing is lifted a little, set down a hand's breadth from where it was and turned a little, as people do who have stood for a while. A foot moves only while the weight is on the other, and never while it is on the ground.

```js
import { createSmallSteps } from 'roamwright/motion/people/small-steps.js';

const steps = createSmallSteps({ seed: 0.3 }),
  feet = { ahead: 0.06, moved: steps.moved }; // what `plantBothFeet` and the movement `stand` take
steps.update(12, -0.8); // each frame: the clock, and which leg bears them (standing-weight.js)
```

**Gives back:** `moved` is written by `update`, which is told the clock and where the weight is: -1 on the leg at -x to 1 on that at +x.

## Somebody who stands or paces about a camp

`inCamp` of `geometry/towns/camp-primitives.js`. Low-level encampment geometry primitives: local camp transforms, open-ground clearance, footprint strips, look routing, pitched tent grids, wagon lines, and fortified earthen ramparts with stakes. Worker-safe (no Three.js imports).

```js
import { campWalker, inCamp } from 'roamwright/geometry/towns/camp-primitives.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const [x, z] = inCamp({ x: 40, z: -20, turn: 0.4 }, 6, -2), // 6 m to the camp's right and 2 m back from its middle
  sentry = campWalker(mulberry32(3), x, z, { dx: 12, pace: 0.8 });
```

**Shown by:** [camps-longhouse.js](../../examples/camps-longhouse.js), [camps-shelters.js](../../examples/camps-shelters.js).

## Something laid over the ground that is fine up close and costs little far off, without a jump between the two

`raiseNearAndFar` of `rendering/batches/near-and-far.js`. Pieces drawn fine near the eye and coarse beyond, the two handed over pixel by pixel across a band (`material-lod.js`): a road's ditches, a wall's courses, a ploughed bank. A piece of either is drawn, and casts its shadow, only while some of it lies on its side of the band.

```js
import * as THREE from 'three';
import { raiseNearAndFar } from 'roamwright/rendering/batches/near-and-far.js';

const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(),
  show = raiseNearAndFar({
    parent: scene,
    pieces: [{ near: new THREE.SphereGeometry(4, 48, 24), far: new THREE.SphereGeometry(4, 8, 5) }],
    material: new THREE.MeshStandardMaterial(),
    mesh: (geometry, material) => new THREE.Mesh(geometry, material),
    camera,
    reach: 60,
  });
show(); // once a frame
```

**Gives back:** Shows each piece's near and far versions as the eye stands; call it once a frame.

## Something large that is built bit by bit as the visitor nears, and must stand when he arrives

`stepsAhead` of `runtime/frames/steps-ahead.js`. What is built ahead of need: a few milliseconds a frame while the visitor is still on the way, made ready to be drawn once it stands, and finished at once if he is there first. It is told as a generator that yields between its slices.

```js
import { stepsAhead } from 'roamwright/runtime/frames/steps-ahead.js';

function* build() { for (const part of ['walls', 'nests']) { raise(part); yield; } }
const raise = part => part,
  ahead = stepsAhead(build(), { prepare: async signal => {} });
ahead.step(); // each frame, as he comes nearer
ahead.finish(); // he is there
```

**Gives back:** `step` builds one slice if there is time in the frame, `stepNow` one whatever the time; `ready` settles when it can be drawn; `between` builds it a slice at a time with the caller's own breaths between, and waits for that; `finish` builds all that is left.

## Something of a scene that falls, hops, leans, grows or sways as its seconds go by

`createTimedPose` of `motion/machines/timed-pose.js`. Where a thing is at a moment of its scene, told as rows and words: what comes down out of the sky and grows as it nears, a pillar of dust that leans and goes over, a sheet of hail that falls again and again, what is flung and hops before it rolls to rest, a shadow that sways. Each of its ways (`x`, `turn`, `size` and so on) is told by itself, and what is not told is left as it was. Any moment may be asked for, in any order. A prop of several parts, built and moved at once, is `createMovingProp`'s (`rendering/props/moving-prop.js`).

```js
import { Object3D } from 'three';
import { createTimedPose } from 'roamwright/motion/machines/timed-pose.js';

const star = new Object3D();
const fall = createTimedPose(star, {
  x: [[0, -40], [16, 150, 'even']],
  y: [[0, 210], [16, 30, 'gathers']],
  size: [[0, 0.7], [16, 3.3, 'gathers']],
  turn: { pace: 0.4 }, // radians a second, without end
  tip: { sways: [0.14, 1] },
  shown: [0, 16],
});
fall(8); // half way
```

**Gives back:** Puts it there; answers whether it is seen. Nothing is moved while it is not.

## Something seen through mist or magic, half there

`createFaintMaterial` of `rendering/materials/faint-material.js`. The material of what is barely there: a hill or a town seen through another world's air, a ghost of a house. It is lit as things are, takes the builders' colors, lets what is behind it through, and thins away towards its foot, so that it stands on nothing.

```js
import { createFaintMaterial } from 'roamwright/rendering/materials/faint-material.js';

const ghost = createFaintMaterial({ opacity: 0.12, foot: 0, whole: 20 });
```

**Gives back:** It writes no depth, so that nothing behind it is lost.

## Something slow made only once, whoever asks

`createOnceEach` of `runtime/workers/once-each.js`. What takes long to make, made once for each thing it is asked of, however many ask: the skins of a kind, a carved block, a map.

```js
import { createOnceEach } from 'roamwright/runtime/workers/once-each.js';

const skinsOf = createOnceEach(async kind => [kind, 'made in a worker']);
skinsOf('moth') === skinsOf('moth'); // true: one order, one promise
```

**Gives back:** Gives what was made. What is asked for is a word, or a row of plain values: two rows that hold the same are one.

## Something that drifts, bobs, sways or goes on its way in a scene, told in numbers

`moveByClock` of `motion/machines/clock-ways.js`. How a thing of a scene goes by the clock: it stands, sways, turns at an even pace, or goes from place to place at moments that are told. What it does is said in numbers and worked out afresh for the moment asked, so a film may be wound back or looked at out of turn.

```js
import { Object3D } from 'three';
import { moveByClock } from 'roamwright/motion/machines/clock-ways.js';

const BUOY = {
  x: 4, // it stays there
  y: { from: 0.2, sways: [[0.3, 5]] }, // up and down 0.3 m, once in 5 seconds
  z: [[0, -20], [12, -3]], // comes nearer in the first twelve
  turn: { pace: 0.1 },
};
const buoy = new Object3D();
moveByClock(buoy, BUOY, 6);
console.log(buoy.position.z.toFixed(1)); // -11.5
```

## Something to hold that is neither a tool nor a weapon

`tankard` of `geometry/props/held-parts.js`. Parts of what is held that is neither haft nor blade: a pipe's bowl, a tankard, a tray, a book, tongs, a throwing star's points, a grapnel and its line. In the frame of the hand, as tool-parts.js says.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { tankard } from 'roamwright/geometry/props/held-parts.js';

const into = new GeometryBuilder();
tankard(into, { pewter: 0x9a8a6a });
```

## Soot, mud or peeling paint in patches on a coach, a wagon or a door; a roof of battered sheets of copper or iron

`facePatches` of `geometry/vehicles/coach-wear.js`. What a hard road leaves on a coach's body: soot and mud in patches over its paint, and the battered sheets its roof was mended with. Each lies on a face of the body, or on any other flat one. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { coachBody, coachRoof } from 'roamwright/geometry/vehicles/coach-body.js';
import { facePatches, roofSheets } from 'roamwright/geometry/vehicles/coach-wear.js';

const yard = new GeometryBuilder();
const { sides, top } = coachBody(yard, { long: 2.4 });
for (const side of sides) facePatches(yard, { at: side.at, fits: side, count: 14, tones: [0x1c1612, 0x3a2214] }); // it drove through a fire
const roof = coachRoof(yard, { at: top.at, fits: top });
roofSheets(yard, { at: roof.top.at, fits: roof.top, tones: [0x8f5236, 0x5c6e58] });
```

## Sparks, blood and sound for the fights of a film

`createFightEffects` of `rendering/films/fight-effects.js`. What a fight throws up, shakes and sounds like: sparks off steel, blood and its stain, the swish of a miss, dust where a foot digs in, a shaft that lodges, and a beam of light that lands. It answers what the engine's fights, projectiles and beams ask of a world, so that one spread of each is the whole of the binding.

```js
import { createFightEffects } from 'roamwright/rendering/films/fight-effects.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: globalThis }),
  { blows, shafts, beams } = createFightEffects({ sound, burst: (kind, x, y, z, count) => console.log(count, kind) });
blows.onParry(0, 1.2, 0, { x: 0, y: 0, z: 0.5 }, 0, 1, false, false); // 18 white, 12 gold, and steel is heard
// a world's fights ask by themselves: createSceneCombat({ ...blows, ... }), createProjectilePool({ ...shafts, ... }), createEnergyBeams({ ...beams, ... })
```

**Gives back:** Options for `createSceneCombat`, `createProjectilePool` and `createEnergyBeams`.

## Spiders, rats or beetles that burst out of one place and are gone

`createCrawlerScatterMotion` of `motion/animals/crawler-scatter.js`. How a crowd of crawlers runs apart: each from its own place in one small patch, every way at once, along a way that bends, until it goes to ground in some crack and is gone. The same seconds give the same places, so a scene can be wound back. No three.js in it, and no work kept from frame to frame.

```js
import { createCrawlerScatterMotion } from 'roamwright/motion/animals/crawler-scatter.js';

const scatter = createCrawlerScatterMotion({ count: 120, far: [1.4, 4.8], pace: [0.9, 2.2] });
const { x, z, yaw, share } = scatter.at(7, 1.5); // the eighth of them, a second and a half after they were let go
```

**Gives back:** Where one is: metres from the middle, the way it is headed, and how much of its size is still to be seen, 0 once it is gone. Given `into` it fills that one.

## Splinters, torn twigs or dry needles on the ground of a wood, under a felled tree, about a chopping block

`woodLitter` of `geometry/props/litter-parts.js`. What falls in a wood and stays: splinters and torn twigs, needles, bark. It lies on the ground however that rises, thicker towards a place if told, and leaves free what is to stay bare. For stones on the ground there are `stones`, for leaves the wind drives `createBlownLeaves`.

```js
import { woodLitter } from 'roamwright/geometry/props/litter-parts.js';

woodLitter(into, { groundAt, wide: 30, deep: 20, count: 300, long: [0.2, 1.4], sprays: 4 }); // splinters
woodLitter(into, { groundAt, wide: 12, deep: 12, count: 1500, long: [0.09, 0.2], thick: 0.012, colors: [0x806545, 0x4d392e], seed: 2 }); // needles
```

## Springs under a body, a step or a brake, for a coach or a wagon of my own

`springs` of `geometry/vehicles/coach-running.js`. What carries a coach's body and stops it: the springs between the frame and the body, steps and ledges on its sides, and brakes on the wheels. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { frame } from 'roamwright/geometry/vehicles/cart-frame.js';
import { coachBody } from 'roamwright/geometry/vehicles/coach-body.js';
import { springs } from 'roamwright/geometry/vehicles/coach-running.js';

const yard = new GeometryBuilder();
const under = frame(yard, { track: 1.6 });
const { top } = springs(yard, { at: under.bed.at, fits: under.bed, apart: 1.8 });
coachBody(yard, { at: top.at, long: 2.4 }); // hangs on them
```

## Squared stone: a block, a slab, or the feet of a stone bench

`dressed` of `geometry/props/dressed-parts.js`. Stone that a mason has squared: blocks and slabs with eased edges, one by itself or several side by side, for benches, altars, plinths.

```js
import { dressed } from 'roamwright/geometry/props/dressed-parts.js';

const { top } = dressed(into, { wide: 1.6, deep: 0.45, high: 0.42, many: 2, thick: 0.22, stone: 0xd9d4c8 }); // two feet
dressed(into, { at: top.at, fits: top, wide: 1.9, high: 0.09, over: 0.03, stone: 0xd9d4c8 }); // and the slab on them
```

## Stacked blocks, a ruined tower's broken head, corner stones, a heap of rubble, riprap before a breakwater

`brokenCrown` of `geometry/towns/block-parts.js`. Single stones: blocks stacked in courses, the stones that show in a wall's face or bond its corners, the jagged head of a tower that has come down, what lies at its foot, and the stones thrown down before a wall in the water. They stand on or beside the walls of stonework-parts.js. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { brokenCrown, riprap, rubbleHeap } from 'roamwright/geometry/towns/block-parts.js';
import { drumMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { top } = drumMass(into, { wide: 5, high: 6 }); // a broken round tower
brokenCrown(into, { at: top.at, fits: top });
rubbleHeap(into, { ahead: 4, wide: 3 });
riprap(into, { ahead: 12, long: 30 }); // along a breakwater
```

## Steam from a manhole, a pipe, a food cart

`createSteam` of `rendering/effects/steam.js`. Steam that rises without end from where it is hot: a manhole in a street in winter, a pipe over a kitchen, the grill of a food cart, a cup. Soft puffs that widen, lean with the air and thin out, all in one draw and moved by the card alone; in a town of today they take the light of its screens and its lamps (`cityUniforms`).

```js
import { createSteam } from 'roamwright/rendering/effects/steam.js';

const steam = createSteam([
  { x: 0, y: 0, z: 0 }, // from a manhole
  { x: 4, y: 2.7, z: 1, wide: 0.12, high: 1.6, seconds: 2.6, much: 0.7 }, // from a cart's flue
  { x: 9, y: 0, z: -3, wide: 0.9, high: 7, seconds: 9, much: 1.4 }, // a leak under the road, as high as a house
], { wind: [0.5, 0.1] });
scene.add(steam.mesh);
onFrame(seconds => steam.update(seconds, 1)); // 1 by day, 0 by night
```

**Gives back:** `update`, once a frame, takes the clock and how light it is, 0 by night to 1. **Ends:** `dispose()`. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js).

## Stepped paving in an open court with level walks beside it

`sunkenCourt` of `geometry/premises/sunken-court.js`. A court with a lower square and steps returning round its corners. The walks round it stay at the sills of the doors. The flights are those of the open ground, but here they stand over a hole in the land, so their treads are floors too.

```js
import { sunkenCourt } from 'roamwright/geometry/premises/sunken-court.js';

const yard = sunkenCourt({ area: [1, 1, 11, 9], depth: 0.36, steps: 3 });
yard.flights.length; // 4
```

**Gives back:** Data in the plan's frame, fit for a worker.

## Steps in the open: before a door, up a park or a lane, with landings, side walls and rails

`layFlight` of `geometry/ground/outdoor-flight.js`. Flights of steps in the open, of today's stone or concrete: any width, landings between, walls at their sides, rails. A flight knows how high one stands on it at every point, so whoever climbs it stands on its steps, and it is laid into a ground (`layGround`) or built by itself. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { flightsAlong, layFlight } from 'roamwright/geometry/ground/outdoor-flight.js';

const faces = new CityFaces();
// before a door
layFlight({ from: [0, 3], to: [0, 0], y0: 0, y1: 0.6, width: 4, steps: 4 }).build(faces);
// up a park, with two landings, low walls and a rail in the middle
layFlight({
  ...{ from: [10, 20], to: [10, 0], y0: 0, y1: 3.6, width: 7, steps: 24, landings: [{ after: 8, long: 2 }, { after: 16, long: 2 }] },
  ...{ cheeks: { width: 0.4, rise: 0.3 }, rail: { at: [0.5] } },
}).build(faces);
// a lane that climbs between houses, in as many steps as it takes
for (const flight of flightsAlong([[20, 0, 20], [21, 2, 12], [24, 5, 0]], { width: 2.2, surface: 'stone' })) layFlight(flight).build(faces);
```

**Gives back:** `begins` is where each step begins, metres from the foot, and the end of the last; `stepAt` is how high one stands on it; `walls` are its cheeks; `solids` its rails as `createSpaces().addSolids` takes them; `build` adds its faces. `treads()` gives the plan and height of each step including any landing. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/levels.js](../../examples/bilkent/levels.js).

## Steps, paths and trees' beds that end at the kerb of a road and never lie on it

`stopsAtKerbs` of `geometry/ground/beside-roads.js`. What keeps off the roads: a path stops at a kerb and goes on from the other, a flight of steps drawn over a road is cut there or moved off it whole, and a tree's bed lies wholly in a yard or not in it at all. Whether a place is on a road is asked of a function, as `coveredBy` (road-surface.js) makes one.

```js
import { coveredBy, roadSurface } from 'roamwright/geometry/ground/road-surface.js';
import { besideRoads, movedOffRoads, stopsAtKerbs, wholeBeside } from 'roamwright/geometry/ground/beside-roads.js';

const isOnRoad = coveredBy(roadSurface({ roads: [{ line: [[-30, 0], [30, 0]], width: 6 }] }).kerbs);
stopsAtKerbs([[0, -10], [0, 10]], isOnRoad).map(({ at }) => at); // [[0, -10], [0, -3.5], [0, 3.5], [0, 10]]
besideRoads([[0, -10], [0, 0], [0, 10]], isOnRoad).length; // 2: steps down to the road, and steps on from it
movedOffRoads([[0, 0, 0], [0, 1, 6]], isOnRoad); // the same steps, begun behind the kerb
wholeBeside([12, 2.8], [0, 1], { isOn: isOnRoad, half: 0.6 }); // a tree's bed, moved on until it clears the kerb
```

**Gives back:** `isLast` where a road begins or ends right beside it. **Shown by:** [bilkent/levels.js](../../examples/bilkent/levels.js), [bilkent/road-looks.js](../../examples/bilkent/road-looks.js).

## Stocks or a pillory on a square, in a court or before a gaol

`stocks` of `geometry/props/stocks-part.js`. Stocks and a pillory: two posts with a board of two halves between them, closed round a neck and two wrists, or round ankles.

```js
import { GeometryBuilder } from 'roamwright';
import { stocks } from 'roamwright/geometry/props/stocks-part.js';

stocks(new GeometryBuilder(), { up: 1.45 }); // a pillory one stands in
stocks(new GeometryBuilder(), { up: 0.4, holes: [[-0.5, 0.12], [-0.2, 0.12], [0.2, 0.12], [0.5, 0.12]] }); // four ankles
```

## Stone stools or still water in a court, a garden or a hall

`drumSeat` of `geometry/props/court-parts.js`. The stone things of a court: a seat turned like the drum of a column, and a basin filled to its brim.

```js
import { brimBasin, drumSeat } from 'roamwright/geometry/props/court-parts.js';

drumSeat(into, { wide: 0.45, high: 0.45, color: 0x222426 }); // a stool of black marble
drumSeat(into, { wide: 0.9, high: 0.4, waist: 0.8, of: 'polished' }); // for two in a museum's hall
brimBasin(into, { wide: 1.5, deep: 8 }); // still water before a door
brimBasin(into, { wide: 0.8, high: 0.9, color: 0xd8d0c0 }); // a font, a birds' bath, a stand to wash one's hands at
```

## Stone, plaster, brick, wood, roofs and people's clothes, all of one family

`createSurfaceMaterialFactory` of `rendering/materials/surface-material.js`. Factory for procedural world surface materials: triplanar stone, plaster, brick, wood and rock, timber-framed facades with window grids, sloped and tiled roofs, foliage crowns, figures with garment, hair and coat shading, cloud shadows, rain wetting, sky occlusion, night wall lift, and optional street-lamp wash.

```js
import { createSurfaceMaterialFactory } from 'roamwright/rendering/materials/surface-material.js';

const { surfaceMaterial } = createSurfaceMaterialFactory(),
  wall = surfaceMaterial({ kind: 'tri', vc: true, tex: stone, scale: 0.17 }),
  cut = surfaceMaterial({ kind: 'tri', vc: true, tex: blocks, scale: 0.34, fine: 1.2, grain: plaster });
```

**Gives back:** `surfaceMaterial`, `lightThrough`.

## Stones that rain out of the sky, slowly and without end

`createFallingStones` of `rendering/effects/falling-stones.js`. Broken stone that keeps falling out of the sky: a world breaking up, a mountain's rain of rock, what a great wind has let go of. Each stone comes from somewhere in a mouth above, turns as it falls at a pace of its own, and begins again at the top once it is down. Wide apart and slow it seems to float, as things do that are very far off and very large.

```js
import { createFallingStones } from 'roamwright/rendering/effects/falling-stones.js';

const fall = createFallingStones({ count: 120, mouth: [90, 30], spread: [180, 60], height: 190, least: 1, most: 6 });
fall.group.position.set(0, 0, -400); // its middle on the ground
fall.update(12.5); // each frame, with the clock's seconds
```

**Gives back:** `group`, `update`, `dispose`. **Ends:** `dispose()`.

## Strings of lights, lanterns, pennants or wires across a street, from house to house

`buildGarland` of `geometry/towns/street-garlands.js`. What hangs on lines over and along a street of any time: strings of bulbs, paper lanterns, pennants and bare wires from wall to wall, and ropes between posts. `finds the walls on both sides of a street to hang them from, {@link buildGarland` makes one, and `garlandGlows` is the light it throws on the ground by night. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildGarland } from 'roamwright/geometry/towns/street-garlands.js';

const faces = new CityFaces();
const span = { from: [0, 5, 0], to: [9, 5.4, 2] };
buildGarland(faces, span); // a string of warm bulbs
buildGarland(faces, { ...span, hangs: 'lanterns', every: 1.5, sag: 0.9, colours: [0xc23a2c, 0xe0a030] }); // paper lanterns for a feast
buildGarland(faces, { ...span, hangs: 'pennants', every: 0.3, colours: [0xb8322c, 0xe8e2d2, 0x2f5d8a] }); // for a fair
buildGarland(faces, { ...span, hangs: 'none', sag: 0.15, thick: 0.012 }); // a wire between two houses
buildGarland(faces, { from: [0, 0.95, 4], to: [2, 0.95, 4], hangs: 'none', sag: 0.22, thick: 0.022, line: 0x7a1f28, posts: 0.95 }); // a rope for a queue
```

**Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js), [istanbul-today/square.js](../../examples/istanbul-today/square.js).

## Tables and chairs of a cafe on a pavement, a terrace or a square

`tableSeats` of `geometry/towns/pavement-tables.js`. Tables and chairs set out on a pavement, in a square or on a terrace: round or square tables on one leg or four, with chairs of bent wood or slats, or with low stools, as many as are told, a few pushed back as people left them, glasses and plates on some. A set knows where one sits at it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildTableSet, tableSeats } from 'roamwright/geometry/towns/pavement-tables.js';

const faces = new CityFaces();
buildTableSet(faces, { x: 0, y: 0, z: 0 }); // a round one with two bent-wood chairs, as before a café
buildTableSet(faces, { x: 3, y: 0, z: 0, form: 'square', size: 0.9, seats: 4, chair: 'slats', colour: 0x7c2f28 });
buildTableSet(faces, { x: 6, y: 0, z: 0, size: 0.55, height: 0.46, seats: 3, chair: 'stool', laid: 1 }); // low, with stools, for tea
const seats = tableSeats({ x: 0, y: 0, z: 0 }); // [{ x, y, z, yaw }, ...]
```

**Gives back:** One a chair. At a low stool one sits as on a step (`role: 'ground'`), the feet `perch` metres lower than the stool. **Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js), [istanbul-today/square.js](../../examples/istanbul-today/square.js).

## Tall grass that does not hide a film's people

`createTreading` of `rendering/plants/treading.js`. Grass that gives way: it lies flat where a film's people stand and along the line its camera looks, so that no screen of blades hides them, and wherever a visitor walks it lies down and rises again behind them.

```js
import { createPressedDiscs } from 'roamwright/rendering/plants/pressed-cover.js';
import { createTreading } from 'roamwright/rendering/plants/treading.js';

const treading = createTreading({ pressed: createPressedDiscs(), eye: () => camera.position, actors: { ann: { x: 2, z: 1, active: true } } });
treading.watch({ ann: {} }, { x: 2, z: 1 }); // each frame of a film, once its camera stands
treading.stand(); // the film is over
```

**Gives back:** `watch` presses it under those of the `cast` on stage and before the lens that looks at `look`, each frame anew; `stand` lets it rise again. `walk`, once a frame before anyone is moved, lets what was trodden rise a little and treads it under a `walker`; `tread` for all others.

## The arches of a porch, a cloister or a bridge whose curve is seen from near by

`archWall` of `geometry/towns/arch-wall.js`. The wall over an arch struck from two centres: its two faces and its soffit follow the curve, and a ring of cut stones stands a little proud of it. With `rise` half the opening it is a round arch; with more, a pointed one (less it cannot be). It is laid in the frame the builder stands in, the wall along x and its thickness about z = 0, the middle of the opening at x = 0. Worker-safe.

```js
import { archWall } from 'roamwright/geometry/towns/arch-wall.js';

archWall(kit.stone, { clear: 2.4, rise: 1.7, spring: 2.2, half: 1.5, top: 4.4, thick: 0.46 }, [0.6, 0.55, 0.45]);
```

**Costs:** some 520 triangles with 9 stones

## The back and the roof of a large house that do not look new from the box

`serviceRows` of `geometry/premises/front-services.js`. What a house of today carries outside because it is in use, set where its windows and doors leave room: drainpipes down the walls, boxes of air conditioners under some windows, ventilation units and hoods on a flat roof. A house has it by the word `services` of what stands `around` it. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { serviceRows } from 'roamwright/geometry/premises/front-services.js';

const plan = { name: 'house', outline: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [9, 0] }] } }] };
const rows = serviceRows(readBuilding(plan), { pipes: 12, boxes: 0.2, units: 2, hoods: 3 }); // as a room's `things`
```

**Gives back:** Rows as a room's `things`, heights over the ground floor.

## The bed of a dried sea, its old shorelines, salt pans and dunes

`createDryBasin` of `geometry/land/land-dry-basin.js`. A dried sea's basin as a desert: inside a round arc the plain steps down over the sea's old shorelines (level terraces, each ending in a scarp) to the bed. On the bed lie salt pans and gravel round its edge, then streaks of sand, then dunes that grow towards its heart (`land-dunes.js`), with mesas standing out of them: each with sand banked against the side the wind strikes and the ground swept bare behind it. Dry wadis cut through the terraces to the bed.

```js
import { createDryBasin } from 'roamwright/geometry/land/land-dry-basin.js';
import { createDuneField } from 'roamwright/geometry/land/land-dunes.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { fbm, vnoise } = createNoise(7),
  dunes = createDuneField({ vnoise, hash2: createHash(7) }),
  basin = createDryBasin({ fbm, vnoise, dunes });
```

## The blade of a scythe or a sickle; the pegs on a scythe's shaft

`sweptBlade` of `geometry/props/reaping-parts.js`. What a scythe or a sickle has that no other tool has: its long swept blade, and the pegs its shaft is held by. The rest of it is a haft and a collar (tool-parts.js).

```js
import { GeometryBuilder } from 'roamwright';
import { shaftPegs, sweptBlade } from 'roamwright/geometry/props/reaping-parts.js';

const into = new GeometryBuilder();
shaftPegs(into, { apart: 0.45 });
const { tip } = sweptBlade(into, { reach: 0.6, bows: 0.4 });
```

## The body of a car, a van or a bus, or a closed box to carry goods in

`cargoBox` of `geometry/vehicles/vehicle-bodywork.js`. The body of a vehicle of today as two parts: `bodywork`, a skin of sheet metal cut into its panels, panes and lamps, with a cabin on it or with windows of its own, and `cargoBox`, a closed box on a frame. On their joints stand the wheels, the lamps, mirrors and plates (`vehicle-fittings.js`) and the seats (`vehicle-inside.js`). All are written into the meshes that `buildVehicle` hands them. Worker-safe.

```js
import { cargoBox } from 'roamwright/geometry/vehicles/vehicle-bodywork.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { roof } = cargoBox(into, { long: 2.4, wide: 1.7, low: 0.5, high: 2.2 });
```

## The body of a van, a cab, a shuttle or a bus of my own from a few measures

`plainBody` of `geometry/vehicles/vehicle-plain-body.js`. A body for a vehicle of one's own that takes a handful of measures and no drawing: `plainBody`, a van, a carrier's cab, a shuttle or a bus, with a windscreen, a row of windows, doors, lamps and a grille where its measures put them. The skin is that of `bodywork` (`vehicle-bodywork.js`), so mirrors, plates, lamps and seats stand on it as on any other. Worker-safe.

```js
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';
import { plainBody } from 'roamwright/geometry/vehicles/vehicle-plain-body.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const shuttle = plainBody(into, { long: 5.2, wide: 1.9, high: 2.3, windows: 4, doors: 1, axles: [0.9, 4.2] });
```

## The broken, piled-up ice of a glacier's back or a frozen sea

`layPressureRidges` of `geometry/land/pressure-ridges.js`. The ridges of a glacier or of sea ice under pressure: broken plates that overlap in short runs, each with the small ones it has thrown off beside it, many small and a few as large as a house, and smaller ones along the ice's own edge. Drawn with the material of ice (`createIceMaterial`).

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { layPressureRidges } from 'roamwright/geometry/land/pressure-ridges.js';

const ice = new GB();
const plates = [...layPressureRidges(ice, { ground: () => 0, ridges: { count: 6 } })].flat(); // a ridge at a time: a frame may be drawn between
```

## The cabin of a lift and its plate of buttons

`buttonPlate` of `geometry/props/lift-cabin.js`. What a lift is made from: the cabin with its lamp, its rail, its looking-glass and its floor, and the plate of buttons that stands in it and beside its doors. Its doors are `hungLeaf` (`hung-doors.js`), its own and those of each landing.

```js
import { GeometryBuilder } from 'roamwright';
import { buttonPlate, liftCabin } from 'roamwright/geometry/props/lift-cabin.js';

const into = new GeometryBuilder(),
  { plate } = liftCabin(into, { wide: 1.4, deep: 1.5, walls: 'wood' });
const { buttons } = buttonPlate(into, { at: plate.at, names: ['-1', '0', '1', '2'] }); // the middle of each, for whoever presses it
console.log(buttons.length); // 4
```

## The campfires of an army or a crowd, seen from far off

`distantFires` of `geometry/props/distant-fires.js`. The fires of a great camp seen from far off: a small flame each, hundreds of them in one mesh, laid on the ground where people sit. They are only what is seen of a fire from hundreds of metres away: one that is come near to is a `cookfire` with its effects and light (docs/make-a-thing.md). Worker-safe.

```js
import * as THREE from 'three';
import { createUnitShapes } from 'roamwright';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';
import { distantFires } from 'roamwright/geometry/props/distant-fires.js';

const flames = new GeometryBuilder();
distantFires(flames, createUnitShapes(), scatteredPlaces({ count: 400, area: [-300, 60, 300, 500] }));
const starscape = new THREE.Mesh(flames.build(), new THREE.MeshBasicMaterial({ color: 0xff8a34 }));
```

## The canvas of a tent of my own, with its poles, doorway and ropes

`ridgeCanvas` of `geometry/props/tent-parts.js`. What a tent is made from: canvas over a ridge pole, sagging in catenaries between the poles, with stitched seams, a doorway with its flaps tied back, and guy ropes to pegs; and hides over a ring of poles, a cone or a dome, that stand out of its crown.

```js
import { ridgeCanvas } from 'roamwright/geometry/props/tent-parts.js';

ridgeCanvas(into, { wide: 1.6, long: 2.4, high: 1.3, eaves: 0.3, door: 1.05, canvas: 0xd8d2c0 }); // low and pale, for one
```

## The colour of a bank, of a ramp worn by feet, of an old reef's rock

`mottledEarth` of `geometry/land/earth-tones.js`. The colours of heaped earth and of weathered rock by place, as what lays them asks for them: linear RGB at a corner.

```js
import { createNoise } from 'roamwright';
import { mottledEarth, reefTone, wornTone } from 'roamwright/geometry/land/earth-tones.js';

const { vnoise: noise } = createNoise(7);
const bank = mottledEarth(0xae9672, { noise, edges: [0, 3] }); // for layEarthRows, layPosedRows
const ramp = wornTone({ earth: 0xd3bc94, worn: 0xa8916c, drift: 0xd2b688, across: 20, noise });
const reef = reefTone({ level: 12, noise }); // for layKnoll
```

## The colours of crops, stubble, gardens and groves for the ground and for what grows on it

`createFieldPaint` of `geometry/land/land-paint-fields.js`. The colours of a land's worked ground, laid over the plain's: each parcel by its use with a cast of its own, and the canals between the parcels. A part of `land-painter.js`, for the ground of a dry land and of a green one alike; the ground's shader and the crops that stand on it take the same uses.

```js
import { createFieldPaint } from 'roamwright/geometry/land/land-paint-fields.js';

const { paint, crop } = createFieldPaint({ field: { use: 'ripe', tone: 0.5, canal: 0, net: 0 }, canalTone: [86, 96, 62] }),
  ground = [182, 154, 116];
paint(ground, 1); // now the gold of ripe grain; crop() says how thick it stands
```

**Gives back:** `paint` lays the parcel's colour over `rgb`, `share` of the way, and its canals; `crop` says how much of the ground's tussocks its crop stands as.

## The corners of a block, a lawn or a plaza rounded off

`softCorners` of `math/plane/soft-corners.js`. An outline with its corners rounded off, as kerbs are laid and worn: a map gives a corner by two or three points, a wheel or a foot goes round it on a curve.

```js
import { softCorners } from 'roamwright/math/plane/soft-corners.js';

const lawn = softCorners([[0, 0], [30, 0], [30, 20], [0, 20]], 3); // its corners now go round over the last 3 m
const island = softCorners([[0, 0], [8, 0], [3, 5]], 0.7); // a traffic island
const pool = softCorners([[0, 0], [5, 0], [6, 0.2], [7, 0.8], [8, 2], [8, 4], [0, 4]], Infinity, { upTo: 0.7 });
const top = softCorners([[0, 0], [2, 0], [2, 1], [0, 1]], 0.05, { bend: 0.05 }); // a table top
```

**Gives back:** The outline, going the same way round. Corners that hardly turn stay as they are. **Shown by:** [times-square/ground.js](../../examples/times-square/ground.js).

## The country and the sea past a land's edge, as meshes

`landEdgeMesh` of `rendering/land/land-edge-meshes.js`. A land-edge grid (`geometry/land/land-edge.js`) drawn: the land past a land's edge, and the sea's sheet over it. The grid is plain arrays; this module makes what a mesh is drawn from, its arrays let go once they are on the card (`cardOnly`), for a mesh that never moves.

```js
import * as THREE from 'three';
import { landEdgeGrid } from 'roamwright/geometry/land/land-edge.js';
import { landEdgeMesh } from 'roamwright/rendering/land/land-edge-meshes.js';

const sheet = { x0: -1000, z0: -1000, size: 2000 },
  grid = landEdgeGrid({ sheet, groundAt: () => 12, sea: 0 }),
  beyond = landEdgeMesh(grid, new THREE.MeshStandardMaterial({ vertexColors: true }));
```

## The dark mouth of a pit, a cellar or a well on ground that is not cut

`layDarkMouths` of `rendering/land/dark-mouths.js`. The dark of holes on ground that is not cut: a pit's mouth, a cellar whose floor fell in, a well seen from above. Each lies on the ground wherever that rises and falls under it, and is drawn over what is laid there by itself (trodden earth, a drape of sand, a stain), but never over the feet of who stands in it.

```js
import { GeometryBuilder } from 'roamwright';
import { placesOnArc } from 'roamwright/math/plane/arc-places.js';
import { layDarkMouths } from 'roamwright/rendering/land/dark-mouths.js';

const pit = placesOnArc({ count: 8, radius: 3, middle: [12, 4] }), cellar = [[0, 0], [5, 0], [5, 3], [0, 3]];
layDarkMouths(scene, [pit, cellar], { builder: new GeometryBuilder(), groundAt: (x, z) => 0.1 * Math.sin(x) });
```

## The depth of a sea or a flood before a coast of my own, for the water's material

`waterDepthMap` of `rendering/water/depth-map.js`. The map a water's material reads its bed from, out of the depth channel of a sheet (`raisedWaterDepth`, or a baked land's own), and where that map lies: for a sea before a coast of its own, a flood, a lake raised by a dam.

```js
import { raisedWaterDepth } from 'roamwright/geometry/land/land-sheet.js';
import { waterDepthMap } from 'roamwright/rendering/water/depth-map.js';

const grid = { x0: -60, z0: 0, cols: 61, rows: 41, step: 2 };
const bytes = raisedWaterDepth({ ...grid, level: 0.5, ground: (x, z) => 2 - z / 10, sea: true });
const { depth, rect } = waterDepthMap(bytes, grid); // the uniforms uDepth and uDepthR of a water's material
```

**Gives back:** The texture, the offset and scale that take a place of the world into it, and the corner its first texel begins at.

## The doors of a building with rooms, hung in its walls and ready to move

`hangDoor` of `geometry/premises/hung-ways.js`. The doors of a building hung in its walls: for each its case (or its drum, or the glazed front it stands in), its leaves as parts of their own that are to move, and how each moves, as `motion/rooms/` takes it.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { hangDoor } from 'roamwright/geometry/premises/hung-ways.js';

const building = readBuilding({
    name: 'Reading room',
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
  }),
  { still, moving } = hangDoor(building.doors[0], building);
```

**Gives back:** `still` in the building's frame; each of `moving` built about its own hinge, which stands at `x`, `y`, `z` in that frame turned by `yaw`; `motion` is what `createDoorSwing`, `createDoorSliding` or `createDoorRevolving` takes, in the world; `plate`, of a lift's door, the joints of the plate it is called by.

## The dress of a place or a time, used by many looks

`tailor` of `geometry/people/tailor.js`. The clothes of a people under their own names: each a garment of the engine or of the world's with the numbers it is always cut to there, so that a look names it with its colour alone.

```js
import { tailor } from 'roamwright/geometry/people/tailor.js';

const { gown, sash } = tailor({ gown: { cut: 'robe', hem: 0.16, belted: 0.1 }, sash: { cut: 'sash', wide: 0.1 } });
const looks = [{ name: 'townsman', does: ['walk'], wears: [gown(0x713229), sash(0xa9843c, { end: 0 })] }];
```

**Gives back:** For each a function that gives a row of a look's `wears`, in that colour, with numbers of its own in place of the usual ones. **Shown by:** [istanbul-1580/people.js](../../examples/istanbul-1580/people.js).

## The dried dead in a net, on a gallows or along a desert road, seen from some way off

`layDriedBody` of `geometry/props/dried-body.js`. A body dried to old leather in a few rags, hung by the neck or lying across what caught it: the dead of a gallows, a net or a desert, seen from some metres away. Dozens of them go into one mesh. One that is come near to is a figure of the engine's own people (docs/make-a-new-people.md).

```js
import { createUnitShapes } from 'roamwright';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { hangDriedBody, layDriedBody } from 'roamwright/geometry/props/dried-body.js';

const dead = new GeometryBuilder();
const shapes = createUnitShapes();
hangDriedBody(dead, shapes, { x: 0, y: 6, z: 0, drop: 2.4, turn: 0.4 });
layDriedBody(dead, shapes, { x: 3, y: 0.1, z: 0, turn: 1.2 });
```

## The ends of a long bridge, down to its banks

`bridgeDecks` of `geometry/towns/bridge-landings.js`. How a long bridge comes down to its banks: at each end a causeway with its parapets, falling from the bridge's deck to the ground, and the abutment it lands on, with wing walls splayed into the bank. For a bridge of `buildArcadeBridge` or any other on such a frame; and the decks a visitor walks on over all of it. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildArcadeBridge } from 'roamwright/geometry/towns/arcade-bridge.js';
import { bridgeDecks, buildBridgeLandings } from 'roamwright/geometry/towns/bridge-landings.js';

const stone = new GeometryBuilder(),
  ground = (x, z) => Math.min(0, Math.abs(x) - 40) * 0.1,
  frame = { x: 0, z: 0, y: 5, len: 80, w: 4, dx: 1, dz: 0 };
buildArcadeBridge(stone, { ...frame, px: 0, pz: 1, rot: 0 }, { ground, spans: 5 });
buildBridgeLandings(stone, frame, { ground, ramp: 30 });
console.log(bridgeDecks(frame, { ground, ramp: 30 }).length); // 3: the span and the two causeways
```

**Gives back:** `{ surface, x, z, hx, hz, c, s, y, k }`, the span's first: `hx` half as wide, `hz` half as long, `k` how it falls to the metre.

## The feathers of an arrow or a bolt, or its head

`fletching` of `geometry/props/arrow-parts.js`. What flies from a bow, by its parts: the vanes at its tail, of feather or of bone, and the head let into its shaft. The shaft is a `haft`.

```js
import { GeometryBuilder } from 'roamwright';
import { fletching } from 'roamwright/geometry/props/arrow-parts.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const into = new GeometryBuilder();
buildTool(into, 'arrow', { fletching: { color: 0x8f3a2a } }); // held at its middle, its point ahead
fletching(into, { vanes: 2, of: 'bone', long: 0.09 }); // vanes for a shaft of my own
```

## The fire and the light of a brazier that stands in the open

`brazierFire` of `geometry/props/brazier-fire.js`. The fire of the engine's own standing brazier (`brazier`, geometry/props/street-kinds.js): where its coals lie over its feet, so that whoever sets one down in a street, on a wall or in a hall gets a fire that sits in its bowl. `fireOnCoals` (runtime/towns/effect-sites.js) is the same for any bed.

```js
import { brazierFire } from 'roamwright/geometry/props/brazier-fire.js';
const site = brazierFire({ x: 10, y: 2, z: 5 });
```

**Gives back:** The site, for the world's list; anything else told goes on it too (`space`, `pool`, `wood`).

## The fires, smokes and mists of a town, only those near by at work

`fireOnCoals` of `runtime/towns/effect-sites.js`. The places effects come from: sites that a world's builders register (a mist over a marsh, a column of smoke, a fire, a lamp), each `{ type, x, y, z, rate, space?, far?, hearth?, ... }`, and the schedule that each frame lets the sites near the viewer send up their particles. And the vertical room a particle has in an enclosed space. No Three.js and no page: a worker or a test can run it.

```js
import { createSiteSchedule, fireOnCoals } from 'roamwright/runtime/towns/effect-sites.js';

const sites = [fireOnCoals({ x: 0, y: 0.6, z: 0 })],
  schedule = createSiteSchedule();
```

**Gives back:** The site, for the world's list. **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## The first picture comes sooner, for the card makes its largest shaders while the page is still building

`drawAhead` of `rendering/loading/draw-ahead.js`. What a first picture will be drawn with, made by the card while the page still builds what is drawn. A card links a program in some tenths of a second and then, as it first draws with it, fits it to what it draws into, which for a large shader takes as long again. Both go on beside the page's own work. So a material that is known before its things are is best sent ahead on a stand-in: one triangle with the same kinds of corners.

```js
import * as THREE from 'three';
import { drawAhead } from 'roamwright/rendering/loading/draw-ahead.js';

const slab = material => new THREE.Mesh(new THREE.PlaneGeometry(), material);
const wall = new THREE.MeshStandardMaterial();
const glass = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.7 });
const lacquer = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
// A plain wall, a shop window in the same target as its street, or a vehicle that might already be in view.
await drawAhead({ renderer, scene, camera, things: [slab(wall)] });
await drawAhead({ renderer, scene, camera, things: [slab(glass)], into: renderer.getRenderTarget() });
const before = renderer.info.render.frame;
await drawAhead({ renderer, scene, camera, things: [slab(lacquer)], isLate: () => renderer.info.render.frame !== before });
```

**Gives back:** How many draws the card was given, once it has done them; 0 where it was too late.

## The floor plan of the storey one stands on, for a map

`sketchFloor` of `geometry/premises/floor-sketch.js`. The floor of a building as a map draws it: its rooms, its walls with the doors left open, its stairs, in the world. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { sketchFloor, storeyAt } from 'roamwright/geometry/premises/floor-sketch.js';

const building = readBuilding({
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
});
const { rooms, walls } = sketchFloor(building, storeyAt(building, [6, 1.7, 4]));
```

**Gives back:** Outlines and lines of `[x, z]`, metres of the world; `reach` as the map's `floor` takes it.

## The floor underfoot and the sounds about, the same question in a land and in a room

`stoneUnder` of `motion/solids/space-conditions.js`. What it is like at a point of a space: the floor underfoot and the sounds about. A land asks its own samplers; a room or a set says it of the whole of itself.

```js
import { heardAt, stoneUnder } from 'roamwright/motion/solids/space-conditions.js';

const cellar = { id: 'cellar', paved: true, surf: 0 },
  coast = { id: 'coast', pavedAt: (x, z) => x > 40, ambienceAt: (x, z, out) => Object.assign(out, { shore: 1, city: 0 }) };
stoneUnder(cellar, 0, 0); // true
heardAt(coast, 0, 0, {}).shore; // 1
```

**Gives back:** True on paving and rock.

## The floor, walls, ceiling and stairs of a room told in a plan

`buildCell` of `geometry/premises/room-faces.js`. The inside of a building's rooms as faces: floors, ceilings, walls with their doorways and window reveals, columns, stairs, rails and lamps, in fields small enough to carry the light that is worked out for each corner. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const building = readBuilding({
    name: 'Reading room',
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
  }),
  { faces, windows, lamps } = buildCell(building, building.cells[0]);
scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
```

**Gives back:** In the plan's frame: the faces of all that does not move, those of glass between rooms, and what its light is worked out from (`bakeInteriorLight`). `floors` has the floor of each of its rooms within the walls, by the room's number.

## The floors of a house that are all but alike, each told in a row

`storeyRooms` of `geometry/premises/storey-pattern.js`. A storey told once and said again with what differs: a pattern of cuts, corridors and stairs that stays, and the rooms that change from floor to floor. All of it is data, so a house of ten floors is one pattern and ten short rows. Worker-safe.

```js
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { SEATS } from 'roamwright/motion/crowds/crowd-gather.js';

const FLOOR = { cut: 'z', at: [6, 8.4], parts: [{ cut: 'x', into: 3, parts: [{ slot: 'north', to: 'corridor' }] }, { name: 'corridor' }, { name: 'hall' }] },
  USES = { classroom: { along: 0.88, sign: '{name}' }, office: { along: 0.3 } };
storeyRooms(FLOOR, { north: ['101', '102', ['deans', 'office']], hall: { things: SEATS } }, { uses: USES, use: 'classroom' });
// the `rooms` of a storey: three rooms with their doors to the corridor, the corridor, and the hall with its seats
```

**Gives back:** The `rooms` of a storey, as `readBuilding` takes them. **Shown by:** [bilkent/buildings/a-h-ma.js](../../examples/bilkent/buildings/a-h-ma.js), [bilkent/buildings/b.js](../../examples/bilkent/buildings/b.js).

## The floors, walls and stairs of a building with rooms, to walk on and be stopped by

`buildingSolids` of `geometry/premises/building-solids.js`. What of a building stands in the way of whoever walks or flies, and what bears them: its floors, walls, stairs, rails and roof as upright prisms (`createPrismField`, motion/solids/prism-field.js), with nothing in its doorways. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { buildingSolids } from 'roamwright/geometry/premises/building-solids.js';
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';

const plan = {
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
};
const field = createPrismField(buildingSolids(readBuilding(plan)));
spaces.addOverhead(field); // walkers
spaces.solids.add(field); // flyers
```

**Gives back:** In the world.

## The foot of a cliff, the way a slope falls, the first spot on a way that is as I want it

`fallOfGround` of `geometry/land/ground-march.js`. Finding a spot by walking over the ground from another: which way it falls, where a wall of the land begins, where one ends at its foot. For what is built against a cliff or cut into it, on a land whose heights only are known. Plain arithmetic, for a page, a worker or Node.

```js
import { fallOfGround, footOfWall, marchTo } from 'roamwright/geometry/land/ground-march.js';

const mesa = (x, z) => Math.max(0, Math.min(20, (60 - Math.hypot(x, z)) * 4));
fallOfGround(mesa, 57, 0); // [1, 0]: down, away from the mesa's middle
footOfWall(mesa, { x: 0, z: 0 }, [1, 0]); // { x: 63, z: 0, far: 63 }
marchTo({ x: 100, z: 0 }, [-1, 0], ({ x, z }) => mesa(x, z) > 2); // the first spot on the way in that is 2 m up
```

**Gives back:** A unit vector down it; none of any length where it is level.

## The foundations of a house or low walls laid bare on uneven ground, an old floor of heaved flagstones

`wallFeet` of `geometry/props/footing-parts.js`. The feet of walls that are gone, and the floors that lay between them: courses that stand no higher than a shin or a knee, block beside block, along as many lines as one likes at once, on whatever ground there is. One wall of them, a house's plan or a whole town's (`planBaredTown` of `bared-town.js`) is one part.

```js
import { wallFeet, wornPaving } from 'roamwright/geometry/props/footing-parts.js';

wallFeet(into, { lines: [[[-4, 3], [-4, -3], [4, -3], [4, 3], [1, 3]]], groundAt }); // a house's plan, open where its door was
wallFeet(into, { lines: [[[-20, 8], [20, 9]]], wide: 0.9, high: [0.5, 0.7], gone: 0.2 }); // what is left of a bank or a yard's wall
wornPaving(into, { wide: 13, round: 1, gone: 0.12, groundAt }); // a temple's floor, its flags heaved and some of them lost
```

## The fragments of a broken giant, moon, crystal or berg that float in the air

`splinteredMass` of `geometry/props/splintered-mass.js`. A great splinter of stone, crystal or ice with what has broken from it about it: one of the pieces of a thing that burst. It is built about its middle, so that it can hang in the air or the dark and be turned any way.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { splinteredMass } from 'roamwright/geometry/props/splintered-mass.js';

const into = new GeometryBuilder();
for (let i = 0; i < 8; i++) splinteredMass(into, { at: standing(9 * Math.sin(i), i, 9 * Math.cos(i), i, 0.4), broad: 3, stone: 0x9fc4cf, seed: i + 1 });
```

## The frame on which a film cuts, so that nothing drags behind it

`createShotCuts` of `rendering/picture/shot-cuts.js`. Tells the frame on which the picture jumps to another view, for everything that follows the camera slowly and must not lag behind a cut.

```js
import { createShotCuts } from 'roamwright/rendering/picture/shot-cuts.js';

const cuts = createShotCuts({ camera });
```

**Gives back:** `inScene`: whether the last ask was in a scene; `poll()`, asked once a frame: whether this frame is a cut; `reset()`: makes the next ask a cut, wherever the camera is.

## The front of a shop in a mall, a roller shutter, wall panels, an open grid ceiling, a sign that hangs over a way

`shopFront` of `geometry/props/arcade-parts.js`. What a hall of shops is dressed with: the front of a shop in its frame with panes, a way in, its name over it and a shutter; walls of framed panels that are all of unlike sizes; an open grid for a ceiling, with boxes of light under it; boards that hang over a way. Each stands at its joint, x along it and its front to +z.

```js
import { shopFront } from 'roamwright/geometry/props/arcade-parts.js';
import { letterRow } from 'roamwright/geometry/props/stroke-letters.js';

const { name } = shopFront(into, { wide: 7, high: 4, door: 2, at: null });
letterRow(into, { at: name.at, text: 'PAPATYA', high: 0.34, of: 'glow', color: 0xffffff });
shopFront(into, { wide: 5, high: 3.4, shut: 1 }); // after hours
```

## The glow of embers in the ruins of burnt houses

`emberBeds` of `rendering/effects/ember-beds.js`. Beds of embers in one mesh: a flat patch of glowing coals between the walls of each of many burnt houses, or on a forge's or a pyre's floor.

```js
import { createParticleSystem } from 'roamwright/rendering/effects/particles.js';
import { emberBeds } from 'roamwright/rendering/effects/ember-beds.js';

const particles = createParticleSystem({ scene, pointScale: { value: 1 }, sceneDepth, elapsed: () => seconds }),
  bed = { corners: [[0, 0], [4, 0], [4, 3], [0, 3]], y: 0.35, phase: 0.2, heat: 1 }; // one bed: four corners in turn
scene.add(emberBeds([bed], particles.emberMaterial(0.07)));
```

## The great gate of a palace or a hall, with its fanlight and arch

`greatGate` of `geometry/towns/gate-parts.js`. The gate of a palace, a college or a bank as one part: two tall leaves bound with metal, jambs with their heads, a glazed fanlight with its bars and the ring of stones over it. It is a recipe of the parts of front-parts.js and stonework-parts.js (`GREAT_GATE` gives it for a size), and any row of it can be changed or left out by its name. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { archLeaf, archway, greatGate } from 'roamwright/geometry/towns/gate-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 16, deep: 12, high: 10 });
greatGate(into, { at: front.at });
greatGate(into, { at: front.at, aside: 5.4, wide: 2, high: 2.8, parts: { bars: null, plates: null } }); // a plainer one beside it
archLeaf(into, { ahead: 26, aside: 6, pair: true, wide: 6, spring: 6, rise: 2, ajar: -1.4 }); // the leaves of a wider gate under a flat arch, thrown open
archway(into, { ahead: 20, wide: 8, deep: 4, high: 9, clear: 6 }); // the way in through the wall before it
```

## The ground a visitor stands on, its cover, colour and water, asked of a baked land

`createLandReaders` of `geometry/land/land-readers.js`. A land as the page reads it once it is baked: the height feet meet (the finest mesh's triangles, the finer ground beside a ditched road, a cliff's rock, the face of a mound), what covers the ground, its colour and the water over it, each read off the land's sheet.

```js
import { createLand } from 'roamwright/geometry/land/land.js';
import { createLandReaders } from 'roamwright/geometry/land/land-readers.js';
import { LAND_CHANNELS } from 'roamwright/geometry/land/land-sheet.js';

const land = createLand({ point: (sheet, k, x) => (sheet.heights[k] = x / 100) });
land.layOut({ frame: { cells: 32, stride: 65, spacing: 4, x0: 0, z0: 0, size: 256, channels: LAND_CHANNELS } });
land.bakeRows(land.sheet, 0, 65);

const readers = createLandReaders({ land });
readers.heightAt(100, 60); // 1
```

**Gives back:** `heightAt` is the ground feet meet, `meshHeightAt` the triangles of its finest mesh alone. `sunkAt` says how many metres that mesh is drawn lower at point k, under finer ground or a cliff's face, at a level of detail. `ditchStrips` is the finer ground in pieces, for its meshes. `cliffMounds` lists the mounds that have a cliff side, and `layMoundFaces` lays their faces, on the page or in a worker. `coverAt` writes what covers a place (sand, scrub, hardpan, town), 0 to 1 each, `moundAt` how far it is a dead city's heap, `waterDepthAt` the metres of water over it, down to -2 where it stands clear, and `colourAt` its colour in sRGB bytes.

## The ground of a walled town: its streets' level, its quay, its gates' aprons

`createTownGround` of `geometry/towns/land-town-ground.js`. A walled town's ground, in the town's own frame: `u` along its front (a port's waterfront), `v` inland from it.

```js
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createTownGround } from 'roamwright/geometry/towns/land-town-ground.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { fbm, vnoise } = createNoise(7),
  keep = { u: -90, v: 170, w: 40, d: 40, terrace: 2 },
  plan = { yaw: 0, half: 160, depth: 220, quayHalf: 90, quay: 3, rise: 10, gates: [], keep },
  frame = townFrame({ id: 'port', x: 0, z: 0, water: 0, plan }),
  ground = createTownGround({ fbm, vnoise, site: createLandSite() });
ground.groundAt(frame, ...frame.world(0, 80), 6); // metres, a street behind the quay
```

## The ground shaking under a blow or a blast, felt by the camera

`sceneImpulse` of `motion/physics/scene-impulse.js`. Pushes that throw the things and people of a scene: a blast, a gust, a blow of the ground.

```js
import { sceneImpulse } from 'roamwright/motion/physics/scene-impulse.js';

const feel = ({ x, z, strength }) => console.log(`a blow at ${x}, ${z}: ${strength}`);
sceneImpulse(feel, 12, 0, -40, 0.6);
```

## The ground's chunks drawn as one mesh, late in the frame where houses and trees cover much of it

`groundBatches` of `rendering/batches/ground-batch.js`. The batch a land's ground is drawn from (`terrain-chunks.js`): one mesh for all the chunks of a material, that casts and takes shadows.

```js
import { groundBatches } from 'roamwright/rendering/batches/ground-batch.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';

const PieceBatch = createPieceBatch({ renderer, camera });
const createBatch = groundBatches(PieceBatch, { renderOrder: 3 }); // for terrainChunks: drawn after the houses that cover it
```

**Gives back:** Makes a material's batch, as `terrainChunks` takes it.

## The hands of a person who stands about, drinks, reads a message or talks

`createStandingHands` of `motion/people/standing-hands.js`. What the hands of somebody who stands do: one holds a coffee and now and then lifts it to drink, a telephone that is looked at or shown, or the strap of a pack; the other hangs, is put on the hip or in a pocket, tells what is being said, or comes up so that the watch on it is read; two that hold nothing are folded or clasped as well. One thing goes over into the next without a stop (arm-travels.js), a cup is kept level all the way to the lips, and the strokes of a hand that speaks fall on the words that are stressed (speech-cadence.js).

```js
import { createStandingHands } from 'roamwright/motion/people/standing-hands.js';
import { createPerson } from 'roamwright/rendering/people/person.js';

const friend = createPerson({ seed: 4, grip: true, leftGrip: true }),
  hands = createStandingHands(friend.figure, { seed: 0.4, holds: { right: { name: 'cup' } } });
// each frame, after `friend.update(seconds)`: whether they speak, and how loud
hands.update(12.5, { voice: 1, mine: true });
hands.now.sips; // how far the cup is at the lips, 0 to 1
```

**Gives back:** `now`: how far the cup is at the lips and whether it goes there, the bone of the hand they look at if they do, whether they show what is in it, and how far a hand is up that speaks. `update` is told whether it is their turn (`mine`), how far their voice is there, how many seconds are `left` of the turn, and how far they laugh.

## The height of a ship's deck, a raft or a platform under somebody's feet while it rides and rolls

`createRidingDeck` of `motion/ships/riding-deck.js`. The deck of something that rides, as one walks on it: a ship at her berth, a raft, a lift, the howdah of a beast. Whoever stands there goes up, down and over with it. Told where it is now and how high its floors are in its own frame, it says how high they are in the world.

```js
import * as THREE from 'three';
import { createRidingDeck } from 'roamwright/motion/ships/riding-deck.js';

const matrix = new THREE.Matrix4(); // where she rides, set each frame
const deck = createRidingDeck(matrix, { half: [2.4, 14], heightAt: (x, z) => (z < -9 ? 3.1 : 1.8) }); // her forecastle and her waist
deck(1.2, -10); // metres, or -Infinity beside her
```

**Gives back:** The height of the floor over a place of the world, metres; -Infinity where there is none.

## The hours of sunrise, noon, sunset and twilight for a place and a day

`dayOfYear` of `math/light/sun-hours.js`. The hours of the sun on a day at a place: when it rises and sets, when it is highest, when the first light comes and the last goes, and when a shadow has grown to a length. By these a lamp is lit, a gate is shut, a muezzin calls and a fast ends. Right to about a minute between the polar circles.

```js
import { dayOfYear, sunHours } from 'roamwright/math/light/sun-hours.js';

const ankara = { latitude: 39.87, longitude: 32.75, zone: 3 };
const sun = sunHours({ ...ankara, day: dayOfYear(6, 23) });
sun.rises; // 5.35 hours: twenty-one minutes past five
sun.shadowOf(1); // when a post's shadow is as much longer than at noon as the post is high
sun.below(18); // [3.3, 22.4]: the sun stands 18 degrees under the edge of the land
```

**Gives back:** 1 on the first of January. **Shown by:** [bilkent/life/mosque.js](../../examples/bilkent/life/mosque.js).

## The houses of an old quarter, no two alike, without telling each

`mixedTownHouse` of `geometry/towns/old-town-mix.js`. Which house stands on a plot of an old hill town, by chance: how many in a hundred are of stone and how many lean out over the street, how high they are, and out of which colours each has its walls, tiles, doors and posts. It gives the words `oldTownHouse` takes. Worker-safe.

```js
import { mixedTownHouse } from 'roamwright/geometry/towns/old-town-mix.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const chance = mulberry32(7);
const words = mixedTownHouse(chance, { share: { stone: 0.9 }, colours: { tiles: [0x6a5f58] } }); // a town of stone under dark tiles
// oldTownHouse(into, { wide: 7, deep: 8, ...words });
```

**Gives back:** What `oldTownHouse` takes besides its place and size. **Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## The houses, streets and people of a world follow its level of quality

`createWorldLevels` of `rendering/world/world-levels.js`. What of a world follows its level of quality: whoever raises a part of it says which steps of the ladder the part has something to give up for, and is told each level from then on. A step that nothing in the view would feel is no answer to a slow frame, and Automatic passes it over.

```js
import { createWorldLevels } from 'roamwright/rendering/world/world-levels.js';

const levels = createWorldLevels();
levels.follow({ houses: true, mirror: () => env.wet > 0 }, ({ reach }) => view.setReach(reach));
levels.tell({ reach: 0.7, mirror: false }); // the level that was taken
levels.idle(); // ['people', 'crowd', 'mirror']: nobody walks here, and no street shines now
```

**Gives back:** `follow`: `parts` by the names of the steps, each true or a function that says whether there is something to give up now; `told` gets the figures of the level (`QUALITY_LEVELS`), at once and at each change; `crowds`: whom it has in the streets (`createCrowdSystem`), for a tool that weighs what the eye loses; what comes back ends it. `crowds()`: those of all. `idle`: the steps of `FOLLOWED_STEPS`, and others that were followed, with nothing to give up now.

## The inside of a cave, with its mouth, that people walk and sit in

`boulderCave` of `geometry/land/boulder-cave.js`. A cave of piled rock that a film or a game goes into: chambers walled and roofed with boulders, open into each other, with one mouth that all its daylight comes in by, on a floor of beaten rock. It is a closed shell and stands on any ground, over the edge of a cliff too, for rock goes down under its walls.

```js
import { GeometryBuilder } from 'roamwright';
import { boulderCave } from 'roamwright/geometry/land/boulder-cave.js';

const [rock, floor] = [new GeometryBuilder(), new GeometryBuilder()];
boulderCave(rock, floor, {
  chambers: [{ x: 0, z: 0, rx: 5.6, rz: 4.6, high: 4.2 }, { x: 0.8, z: -7.4, rx: 3.8, rz: 3.3, high: 3.6 }],
  mouth: { half: 1.6, z: -10.7 }, // in the last chamber's wall, towards -z
  chips: { count: 520, tones: [0xb8b2a4, 0x9a968e] },
});
```

## The keys and the stick a visitor walks and flies by

`createPad` of `motion/visitor/walk-keys.js`. What a visitor asks for by the keys they hold and the thumbs on the glass, as `createPlayer`'s `input` takes it: which way, how fast, up or down, a jump. W A S D or the arrows go, Shift hurries, Space or E rises, Q or C sinks.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createPlayer } from 'roamwright/motion/visitor/player.js';
import { askBy, createPad } from 'roamwright/motion/visitor/walk-keys.js';

const { input, update } = createPlayer(createSpaces({ id: 'meadow', bound: 500 })),
  keys = new Set(['KeyW', 'ShiftLeft']),
  pad = createPad();
askBy(input, keys, pad); // straight on, at a run
update(1 / 60);
```

**Gives back:** The stick, -1 to 1 to the right (`x`) and downwards (`y`), the finger on it (`joyId`, -1 for none) and where that came down (`x0`, `y0`, pixels); the finger that looks about (`lookId`) and where it was last (`lx`, `ly`); `up`, the button that climbs (1) or sinks (-1); `lockFail`, whether the browser refused to hold the mouse; `mouseDown`, and where and when it was pressed (`downX`, `downY`, pixels, `downT`, milliseconds), since a short press that stays there is a click.

## The lamps of a school, an office, a shop, a workshop, a station: ceiling lights, spots, shades, exit signs

`lightCase` of `geometry/props/electric-parts.js`. Lamps that burn by electricity: a case under a ceiling with a milky sheet, a grid of slats or bare tubes; a spot sunk into a ceiling, set under it or turned at a wall; a shade over a bulb on its cord; a low post beside a path; and a sign that shines from within. Lit they glow, unlit they are pale glass; the joint `flame` says where the light is, as with every lamp.

```js
import { GeometryBuilder } from 'roamwright';
import { lightCase } from 'roamwright/geometry/props/electric-parts.js';

lightCase(new GeometryBuilder(), { wide: 0.6, deep: 0.6, front: 'slats' }); // an office's
lightCase(new GeometryBuilder(), { wide: 0.18, deep: 1.5, front: 'tubes', tubes: 1, drop: 0.6 }); // a workshop's, on two wires
```

## The land made to come up to every door of a house, and paths that begin at its steps

`doorsOut` of `geometry/premises/doors-out.js`. The doors of a building that lead out onto the land, where they stand in the world, and the ground before them. Worker-safe.

```js
import { doorsOut, placeBefore } from 'roamwright/geometry/premises/doors-out.js';

// a level place before each door of a plan, among the `grades` of `layGround`
const plan = {
  ...{ name: 'store', at: [40, 10], y: 2, outline: [[0, 0], [0, 8], [12, 8], [12, 0]] },
  storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8 }] } }],
};
const grades = doorsOut(plan).map(door => placeBefore(door));
```

**Gives back:** Those that open: the room number of the court or null for the street, their middles, halfway through the wall, and sills in the world, the way out of them, how broad a way to them is, how large the opening in the wall, and in it the leaves that open, each with its own middle: the rest is a glazed front. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/life/entrances.js](../../examples/bilkent/life/entrances.js).

## The largest box in a room of any outline, and its bays

`boxesOfRoom` of `geometry/premises/room-boxes.js`. The boxes a room is furnished in: the largest that lies within its walls, turned to its door, and then what a bay or a cut corner leaves beside it. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { boxesOfRoom } from 'roamwright/geometry/premises/room-boxes.js';
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';

const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
  building = readBuilding(plan),
  [room] = building.rooms,
  { floors } = buildCell(building, building.cells[0]);
const [main, ...bays] = boxesOfRoom(building, room, floors.get(room.id));
```

**Gives back:** The largest first; the others are at least two metres each way. `yaw` turns a box's +z to the wall of the room's first door; the `doors` in its own frame.

## The legs, feelers, eyes and hairs of an animal in a shell

`chain` of `geometry/animals/arthropod-parts.js`. What animals in a shell are made of: legs in three links that a foot can hold to the ground, plates, eyes, feelers and hairs, laid down by a HideBuilder with both ways of moving them (`limb` for a crowd's shader, `bone` for a skeleton of its own).

```js
import { beadEyes, chain } from 'roamwright/geometry/animals/arthropod-parts.js';
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';

const body = new HideBuilder();
chain(body, [[0.04, 0.2, 0.3], [0.1, 0.3, 0.45], [0.12, 0.26, 0.6]], [0.008, 0.005, 0.002], { color: [0.05, 0.03, 0.02] }); // a feeler
beadEyes(body, [[0.05, 0.2, 0.32, 0.015]]); // on both sides
```

## The level of quality that this graphics card holds, and the visitor's own over it

`createLevelFit` of `rendering/picture/level-fit.js`. Puts the levels of a world to use on the graphics card at hand: a first guess of what it can draw, its frames timed and the level moved until they hold, and the visitor's own pick over it all.

```js
import { createLevelFit } from 'roamwright/rendering/picture/level-fit.js';
import { DESK_STEPS, QUALITY_LEVELS } from 'roamwright/rendering/world/world-quality.js';
import { createQualityLevels } from 'roamwright/runtime/device/quality-levels.js';

const levels = createQualityLevels({ name: 'harbour', desk: { steps: DESK_STEPS }, whole: { ultra: QUALITY_LEVELS.ultra } }),
  fit = createLevelFit({ levels, renderer, camera, post, draw: (figures, { name }) => console.log(name, figures.shadow) });
fit.startQuality(); // before the first picture
fit.settleQuality(); // once the first pictures have been drawn: from here the frames are timed
fit.chooseQuality('ultra'); // the visitor's pick, kept for the next visit; null follows the device again
```

**Gives back:** All that `createQualityFit` gives, and: `start()`, which draws at the level held or found; `applyQuality(level, { byItself })`; `deviceQuality()`, the guess, and `drawnInSoftware()`; `reducedNow()`, in words, what is less than High's now; `timing` for `createFrameLoop`, nothing where the level is held; `byHand`: the `steps`, where this device `start`s on them, what is `full`, and `use(place, share)`, which draws with any place on them at a share of each side of the picture's size, for a tool that measures what each gains and loses; `withSize(resize, sizes)` is the same with one step more, the shares of each side that the world is drawn at, for a device whose levels never give that up.

## The light of lamps on a town's walls by night

`createLampWashMaterial` of `rendering/light/lamp-wash.js`. Lamp light on walls, drawn: the fans of `lampWashArrays` added to what is drawn there, so they brighten the stone round each lamp, and only by night.

```js
import { lampWashArrays } from 'roamwright/geometry/towns/lamp-wash.js';
import { createLampWashMaterial, lampWashMesh } from 'roamwright/rendering/light/lamp-wash.js';

const wash = createLampWashMaterial({ night: { value: 1 } }), // one for all of them
  spots = [0, 2, 0, 1, 0, 3, 1, 0.5, 1]; // a lamp two metres up a wall that faces +x
scene.add(lampWashMesh(lampWashArrays(spots, [1, 0.5, 0.25]), wash));
```

**Gives back:** The material.

## The light of screens and large signs on a street, in their own colours

`createScreenLight` of `rendering/light/screen-light.js`. The light that screens throw on the street: on the ground, the houses, the cars and the people, each in the colours that the screens show at that moment and from the side they stand on. Every time it is told to, the card reckons how bright each screen is by now, and from that the light at every few metres of the place and at several heights, once for all that stands there; a material then only looks it up, so forty screens cost a wall no more than one.

```js
import { createScreenLight } from 'roamwright/rendering/light/screen-light.js';
import { createScreens } from 'roamwright/rendering/light/screens.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const uniforms = cityUniforms(),
  screens = createScreens([{ line: [[0, 0], [14, 0]], up: [5, 13] }], { words: ['OROLO', 'Tansy'] });
const light = createScreenLight(screens, { bounds: { x0: -40, x1: 60, z0: -40, z1: 60 }, uniforms });
onFrame(seconds => {
  screens.update(seconds);
  light.update(renderer);
});
```

**Gives back:** `update`, once a frame, reckons it as the screens are now, one of its heights after the other; all at once the first time, and where it is told `whole`. **Ends:** `dispose()`.

## The lines of a playing court on a floor or a yard, by the measures of its game, or of a ring to fight in

`courtPlan` of `geometry/props/court-lines.js`. The lines of playing courts as data, and the part that paints them: basketball, volleyball, badminton, tennis and handball by their rules' own measures, or a court of a world's own told in the same words. A court lies along x, its middle at the joint.

```js
import { courtLines, courtPlan } from 'roamwright/geometry/props/court-lines.js';

courtLines(into, { court: 'basketball', color: 0xf4f1e8, floor: 0xb98a58, around: 1.5 }); // on a floor of its own
courtLines(into, { court: 'volleyball', color: 0x2f5f9a }); // over another's, in its own color
courtLines(into, { court: { long: 18, wide: 6, lines: [{ ring: [0, 0], radius: 2 }, { from: [0, -3], to: [0, 3] }] } }); // for a duel
const { long, wide } = courtPlan('tennis'); // metres
```

**Gives back:** Its edge first; `[x, z]` metres.

## The look of one of my people, with what their row says of all of them

`ofPeople` of `geometry/people/people-look.js`. What the row of a people (motion/crowds/crowd-kinds.js) says of the bodies of its people: the words all of them share, and the heads they have. Whoever builds, stands up or moves somebody of theirs asks here, so that a people is told once and is the same in a crowd and in a film.

```js
import { ofPeople } from 'roamwright/geometry/people/people-look.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'fullers', { title: 'Fullers', look: { build: 1.1, hands: { skin: 0x3f6fae } }, face: { man: { nose: 1.3 } } });
const look = ofPeople({ people: 'fullers', garb: 'tunic' }); // `w: 1.1` and blue hands, and the tunic it was told
```

## The nest of a large bird, a dragon or a swamp beast, on the ground, a tower or a crag

`stickNest` of `geometry/props/stick-nest.js`. A nest of sticks on the ground or a height, of any size: a mound, stems woven round it from its foot to its rim, and a hollow of trodden earth within the rim. What lies in it, eggs, bones, a hoard, is set at its joint `hollow`.

```js
import { GeometryBuilder } from 'roamwright';
import { stickNest } from 'roamwright/geometry/props/stick-nest.js';

const { hollow } = stickNest(new GeometryBuilder(), { wide: 2.8, high: 0.8 }); // a stork's; hollow.at, and how wide it is
```

## The net a face is sculpted on, near or far

`withSkullDetail` of `geometry/people/figure-face-grids.js`. The grids a face is sculpted on: its rows from the chin up and its columns across, near and far, and where a point of the face lies on them.

```js
import { faceSculpt } from 'roamwright/geometry/people/face-grid.js';
import { FACE, withSkullDetail } from 'roamwright/geometry/people/figure-face-grids.js';
import { HEAD_PRESETS } from 'roamwright/geometry/people/head-presets.js';
import { headFn } from 'roamwright/geometry/people/head-shape.js';

const net = withSkullDetail(FACE); // that of a face near by, with the back of the head as fine
faceSculpt(headFn(HEAD_PRESETS.skull), net); // its points, their normals and its triangles
```

**Gives back:** The finer grid, made once.

## The outline of a lake or a sea that goes on to the horizon from a wandering shore

`openShore` of `geometry/land/open-shore.js`. The outline of open water whose shore wanders: a lake or a sea that goes on out of sight on one side of a line, finely drawn where somebody walks and coarsely far along. Worker-safe.

```js
import { openShore } from 'roamwright/geometry/land/open-shore.js';

// the water lies north (-z) of a shore with bays of some thirty metres
const outline = openShore(x => 30 * Math.sin(x / 90), { out: 4000 });
console.log(outline.length, outline.at(-1)); // a sheet of water laid within it, by `createSimpleWater` for one
```

**Gives back:** Its corners as `[x, z]`, along the shore from -x to +x and back far out at -z.

## The outline of a mesa, a cliff's edge or a shore that wanders, or a fan of scree, from a few points

`wanderedRing` of `math/plane/drawn-edges.js`. Lines and rings of a map given the wander of real ones, from a few points and a seed: a shore, a cliff's rim, the outline of a mesa with its buttresses and bays; what fell from them, fanned out below; and a line cut into even steps or an oval into slices. Plain arithmetic with no state, so that a world's data may hold the few points and take the rest from here, the same in a page, a worker and Node.

```js
import { fannedSpots, steppedLine, wanderedLine, wanderedRing } from 'roamwright/math/plane/drawn-edges.js';

const rim = wanderedLine([[0, 0], [60, 10], [90, 60]], { step: 2, reach: 4, seed: 41 });
const mesa = wanderedRing({ x: 40, y: 80, rx: 18, ry: 11, turn: 0.4, seed: 3 });
const scree = fannedSpots({ x: 60, y: 10, turn: 1.2, long: 20, head: 4, foot: 12, seed: 7 });
const posts = steppedLine(rim, 7);
```

**Gives back:** `[x, y]`, not closed.

## The outside of a building whose rooms are walked into

`buildOutside` of `geometry/premises/building-outside.js`. All of a building that is seen from out of doors, as one batch of faces: its fronts, its roof, the undersides of what stands out over the street; and where its panes are, with the rooms that lie behind each. Worker-safe.

```js
import { buildOutside } from 'roamwright/geometry/premises/building-outside.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const plan = {
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
};
const { faces, panes } = buildOutside(readBuilding(plan));
scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
```

**Gives back:** In the plan's frame. `painted` has one face for each of `panes`, in their order, with a painted room behind it (`createCityGlass`); `cells` are the rooms that are really there, `isDoor` marks one that stands behind a door and is not of glass. `lids` are the roof lights as they look from above while the room under them, `cell`, is not there.

## The pages of a broken book, letters or feathers that fly out and settle on the floor

`createScatteredLeaves` of `rendering/props/scattered-leaves.js`. Loose leaves flung out from one place: the pages of a book that breaks on the floor, letters thrown down, cards, feathers out of a burst pillow. They lift, slide on the air as they turn, and lie where they come down.

```js
import { MeshStandardMaterial } from 'three';
import { createScatteredLeaves } from 'roamwright/rendering/props/scattered-leaves.js';

const material = new MeshStandardMaterial({ vertexColors: true });
const { mesh, update } = createScatteredLeaves({ count: 40, color: 0xe8dcc0, far: [0.4, 2], material });
scene.add(mesh);
update(0.6); // seconds after they were let go
```

**Gives back:** The leaves, and what puts them where they are so long after they were let go.

## The parts of a machine that move, each apart, round the axis it turns on

`splitMoving` of `geometry/builder/moving-parts.js`. A whole whose parts move, taken apart along its joints: what stands still in one builder, and each part that moves in one of its own, built round the axis it turns on. What stands on a moving part goes with it, as the pole with an axle that steers. A renderer draws each as one instanced mesh for all wholes of a kind; nothing of this runs in a frame. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { splitMoving } from 'roamwright/geometry/builder/moving-parts.js';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';

const parts = splitMoving(() => new GeometryBuilder(), CARTS.cart.recipe, { wheels: 'rolls' });
const [still, wheels] = parts; // `wheels.places`, where each is put back
```

**Gives back:** What stands still first, then each moving part after the one it stands on, and the ropes last.

## The people and cameras of a film told along a hall, a shore or a street that lies aslant

`turnedMarks` of `runtime/films/turned-marks.js`. The marks of a film played where nothing lies east and west: a temple's axis, a shore, a street. Its people, bursts and cameras are told along that line and across it, and come out as the film's own metres east and south, written to the hundredth.

```js
import { turnedMarks } from 'roamwright/runtime/films/turned-marks.js';

const hall = turnedMarks({ turn: 0.35 }); // the hall runs so far round from east
hall.spot(8, 0.4); // where somebody stands, 8 m along it and 0.4 m to its right
hall.lens(-3, 1.6, 2); // a camera there, 1.6 m over the film's own ground
hall.over(5, 1.2, 0); // a burst there, 1.2 m over the ground under it
```

**Gives back:** The marks: on the ground, `[x, z]`; in the air, `[x, height, z]`; and so high over the ground of that place, `[x, ['ground', height], z]`.

## The people of a whole town, out in its streets, market, squares and harbour, and a garrison at drill

`townFolk` of `motion/crowds/town-folk.js`. The people of a town as plain data, where they walk and stand: walkers up and down its streets and lanes, knots of talkers at the corners, in the squares and in the market, porters and fishermen on the quay, some who wait at a door or sit against a wall; and the garrison at drill on its parade ground. A page makes its crowd of them, and a worker can work them out.

```js
import { layTown } from 'roamwright/geometry/towns/town-plan.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { paradeFolk, townFolk } from 'roamwright/motion/crowds/town-folk.js';

const plan = layTown({ half: 160, depth: 220, town: { margin: 6, kept: [], squares: [], streets: [{ pts: [[-80, 0], [80, 0]], w: 8 }], districts: [] } }, mulberry32(3)), // a town's ways and squares
  folk = townFolk(city, mulberry32(4), plan), // `city`, the town's kit: a frame `f` and a layout `p`
  garrison = paradeFolk(city, mulberry32(5)); // { drill, ranks }, or null
```

**Gives back:** Rows of a crowd (motion/crowds/crowd-stander.js).

## The plain past a land's border, or a face, a wall or a ditch of a land's own earth, as a mesh

`groundRingsMesh` of `rendering/land/ground-meshes.js`. Meshes of a land's own ground from plain arrays, as workers and the geometry modules make them: the rings of the plain past a land's border, and what is laid over a sheet in its own earth, a cliff's face, a wall's stump or a ditch.

```js
import { landEdgeRings } from 'roamwright/geometry/land/land-edge.js';
import { groundRingsMesh } from 'roamwright/rendering/land/ground-meshes.js';

const rings = landEdgeRings({
    half: 500,
    past: [0, 40, 100, 300, 900],
    along: 50,
    level: 12,
    colourAt: (x, z, out) => ((out[0] = 0.2), (out[1] = 0.24), (out[2] = 0.1), out),
    meanFrom: [40, 300],
    nearRings: 2,
  }),
  plain = groundRingsMesh(rings, [material, material]); // the ground near the border, and the far plain's
```

**Gives back:** The mesh, in two groups.

## The ragged outline of a reef, a tel or a butte, by its bearing

`lobedOutline` of `geometry/land/lobed-outline.js`. The outline of a rise that weather has eaten into: an oval, drawn out along a bearing and lobed by noise, with the heads and the bays of an old reef or a tel. For what asks for a radius by its bearing: `knollRings`, `buildMesaCliff`, `flatHillRows`.

```js
import { createNoise } from 'roamwright';
import { lobedOutline } from 'roamwright/geometry/land/lobed-outline.js';

const radius = lobedOutline({ x: 0, z: 0, wide: 30, stretch: 1.4, bearing: 0.3, noise: createNoise(7).vnoise });
console.log(radius(0), radius(Math.PI / 2));
```

**Gives back:** Its radius at an angle, radians from +x towards +z.

## The rails of a stair and of the floor's edge over it, in one piece round its turns

`stairRails` of `geometry/premises/stair-rails.js`. The rails of a building's stairs: in one piece up the flights, round each turn and on to the next storey, round the edge of the floor over them, and a hand along the wall where a wall is beside them. No side over a drop is left without one. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { stairRails } from 'roamwright/geometry/premises/stair-rails.js';

const building = readBuilding({
  name: 'Two storeys',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [
    { height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] }, stairs: [{ area: [2, 2, 7, 4.8], up: '+x', turns: 1 }] },
    { height: 3.4, rooms: { name: 'gallery' } },
  ],
});
stairRails(building).map(({ byWall, line }) => [byWall, line.length]); // each a line of its hand, for `buildStairRail` to give it bars and posts
```

**Gives back:** In the plan's frame; none of a round stair, whose strings are its rail (that of the hole over it is among `railsOf`), nor of one told without a rail.

## The real houses of a town round a place, by their outlines, seen from there and from the air

`buildPlainHouse` of `geometry/towns/plain-house.js`. A house that is only looked at, from its outline and its storeys: every wall one face, whose windows the panes' shader divides (`frontKind`) and lights by night, on a blind foot; a flat roof behind a parapet with its plant, or a hipped one with eaves; and a door that is shut, under a canopy. A few dozen faces, so that a real town of a thousand can stand by the map's outlines. Solid from its foot to its roof. Worker-safe; `closedSquares` (closed-squares.js) takes such houses among its plans.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildPlainHouse } from 'roamwright/geometry/towns/plain-house.js';

const walls = new CityFaces(),
  panes = new CityFaces();
buildPlainHouse({ walls, panes }, { points: [[0, 0], [0, 12], [20, 12], [20, 0]], y: 0, storeys: 6 });
buildPlainHouse({ walls, panes }, { points: [[40, 0], [40, 9], [60, 9], [60, 0]], y: 0, storeys: 2, roof: { form: 'hipped', colour: 0xa85f45 }, door: true });
console.log(walls.faces, panes.faces);
```

**Gives back:** The house as a solid, for `addHouses`.

## The record a land of my own notes down each place in, for its colours, its rain and its fields to read

`createLandSite` of `geometry/land/land-site.js`. The record of the place a land is working out: what lies there and how much of it. A land's height function fills it as it goes (its waters, `land-waters.js`, its towns, `towns/land-town-ground.js`, its earthworks, and the land itself), and what comes after reads it: the colours and covers (`land-painter.js`), the rain's rule (`land-clearings.js`) and the worked fields (`land-farms.js`). There is one record, written over at every point, because a land asks a million of them.

```js
import { createLandSite } from 'roamwright/geometry/land/land-site.js';

const site = createLandSite();
site.sand = 0.6; // the place the land is working out is sixty hundredths loose sand
```

**Gives back:** The record, a bare level plain with no water near it.

## The ropes a ship, a boat or a balloon is tied up by, which follow it as it rides

`createMooringLines` of `rendering/ships/mooring-lines.js`. The hawsers a ship is made fast by: each from a bollard, which stands still, to a place on her rail, which rides and rolls with her. They are drawn anew as she moves, and not at all from so far off that nobody sees a rope.

```js
import { Matrix4 } from 'three';
import { createMooringLines } from 'roamwright/rendering/ships/mooring-lines.js';

const lines = createMooringLines(scene, { leads: [{ from: [12, 2.8, 7.4], to: [2.1, 3.2, -9] }], name: 'The Gull' });
lines.update(new Matrix4(), camera.position); // each frame, with where she rides
```

**Gives back:** `update` lays them to where she rides now.

## The ropes, plates and cooling cracks of a lava field

`layLavaFlow` of `geometry/land/lava-flow.js`. What makes cooled lava of a dark ground: pahoehoe ropes that lie bent over it, broken plates tilted out of the crust, and the open cracks it cooled along, all on the ground's own height, low enough to be walked over. The ground's shape and colour are the land's; this is what catches the light on it.

```js
import { createUnitShapes } from 'roamwright';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { layLavaFlow } from 'roamwright/geometry/land/lava-flow.js';

const flow = new GeometryBuilder();
layLavaFlow(flow, createUnitShapes(), { groundAt: (x, z) => 0.2 * Math.sin(x * 0.3), wide: 60, deep: 60, seed: 7 });
const geometry = flow.build();
```

## The ruins of a burned house: corners of its walls and the rafters of its roof

`wallCorner` of `geometry/towns/burned-parts.js`. What a fire leaves standing of a house, as parts of a kind of building: a corner where two of its walls still hold each other up, and the charred rafters of a roof that burned through. The rest is made of other parts: a chimney of `wallMass`, fallen beams of `strut`, rubble of `rubbleHeap`. A house of the kit that burned is house-kit-charred.js.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { charredRafters, wallCorner } from 'roamwright/geometry/towns/burned-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
wallCorner(into, { high: 4, places: [[-4, 0, -3], { aside: 4, ahead: 3, turn: Math.PI, high: 5.5 }] }); // two that face each other
charredRafters(into, { up: 3.6, wide: 7.4, deep: 5, rise: 2.2 });
```

## The runnelled cliff face of a mound, finer than the land's mesh can hold it

`createMoundFaces` of `geometry/land/land-mound-faces.js`. The faces of the cliffs of flat-topped mounds (tels, `land-earthworks.js`). A land's mesh, a point every few metres, rounds a mound's brow off over a cell or two and cannot hold the runnels rain cuts down its face, so each mound with a cliff side is given a finer mesh over that side: rows across the face from a little way in on its top to a little way out on the plain, a column every metre or so along it, standing as high as the mound's own shape where the land's mesh lies under it and a little over it elsewhere, and sinking under it at its edges, so that no seam shows. The face is ribbed between runnels; clods and fallen courses stand out from it, and here and there a stretch of it has slumped.

```js
import { createEarthworks } from 'roamwright/geometry/land/land-earthworks.js';
import { createMoundFaces } from 'roamwright/geometry/land/land-mound-faces.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { fbm, vnoise } = createNoise(7),
  faces = createMoundFaces({ vnoise, hash2: createHash(7), earthworks: createEarthworks({ fbm, vnoise }) });
```

## The sails of a windmill, or the wheel of a watermill

`windTurned` of `geometry/towns/mill-parts.js`. What the wind and the water turn: the sails of a windmill, on a shaft that stands out of a roof or a wall, and the wheel of a watermill, on one that stands out over its stream. Parts of a house as any other (house-parts.js); a kind that says in `moves` that they turn has them turned by `createHouseMovers`. `MILLS` (mill-kinds.js) has mills made with them. Worker-safe.

```js
import { HOUSES } from 'roamwright/geometry/towns/house-kinds.js';
import { millSail, windTurned } from 'roamwright/geometry/towns/mill-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const sails = { part: millSail, on: 'roof.axle', long: 5 };
defineKind('house', 'towerMill', { title: 'Tower mill', recipe: { ...HOUSES.round.recipe, sails }, moves: { sails: windTurned() } });
```

**Gives back:** How far it has turned. **Shown by:** [small-world-mill.js](../../examples/small-world-mill.js).

## The same thing standing in many places at one draw, solid or half seen through the air

`standCopies` of `rendering/batches/stand-copies.js`. Stands the copies of an instanced thing where a list says, once and for all: the towers of a far city, posts, graves. For copies that come and go as somebody walks there are the instance windows and the towns' cells.

```js
import { InstancedMesh, MeshStandardMaterial } from 'three';
import { createUnitShapes } from 'roamwright';
import { griddedPlaces } from 'roamwright/geometry/ground/scattered-places.js';
import { standCopies } from 'roamwright/rendering/batches/stand-copies.js';

const places = griddedPlaces({ columns: 6, rows: 4, apart: [12, 12] }).map(({ x, z, turn, share }) => ({ x, z, turn, size: [1, 1 + share, 1] }));
const posts = new InstancedMesh(createUnitShapes().box, new MeshStandardMaterial(), places.length);
standCopies([posts], places, { opacity: 0.5 });
```

**Gives back:** The same meshes, shown, with their bounds worked out.

## The sea or a lake running out through a gap in a wall or a dyke, a weir's head, a sluice that has given way

`createRaceSheet` of `rendering/water/race-sheet.js`. A sheet of open water that runs together to a gap and over its lip: calm out to the horizon, then racing down a narrow way in standing waves that break white towards the drop. A breach in a dyke or a sea wall, the head of a weir, a sluice. The sheet carries what a stream's water reads (`rippledStream`, water-variants.js), so its foam and its ripples go with the current.

```js
import { createRaceSheet } from 'roamwright/rendering/water/race-sheet.js';

const sheet = createRaceSheet({ x: 308, lip: 1496, from: 1314, to: 1336, open: 9000 });
console.log(sheet.attributes.aFlow.itemSize); // 3
```

**Gives back:** With `aCurrent`, `aFlow` and `aBank`.

## The shadow a column of smoke lays on the ground

`createSmokeShadows` of `rendering/effects/smoke-shadows.js`. The shadow a column of smoke lays on the ground, without a shadow map.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createSmokeShadows } from 'roamwright/rendering/effects/smoke-shadows.js';

const shadows = createSmokeShadows({ parent: scene, noise: createNoise(7).tfbm });
shadows.build();
```

**Gives back:** `update(sites, eyeX, eyeZ, sunDirection, sunStrength, windX, windZ, ground, waterLevel, accept)`: `sites` the list of sites; the eye's place; the sun's direction (unit, towards the sun) and how strongly it casts now (0 to 1; 0 draws none); the wind's velocity over the ground in metres a second; `ground(x, z)` the ground's height; `waterLevel` below which no shadow is laid; `accept(site)` to leave sites out.

## The shape of a line drawn by hand in sand, on a wall or on a page, with what the point pushed up beside it

`drawnLine` of `geometry/shapes/drawn-line.js`. A line as a hand draws it: a finger in the sand, a dagger's point on a wall, chalk on a floor, a pen on a page. It is one shape whose corners follow the hand, so that the first of them are the line half drawn (`createDrawnLine`, rendering/land/laid-marks.js, shows it so).

```js
import { Mesh, MeshBasicMaterial } from 'three';
import { drawnLine } from 'roamwright/geometry/shapes/drawn-line.js';

const strokes = [[[-0.2, 0, 0], [0, 0, 0.1], [0.2, 0, 0]], [[0, 0, 0.1], [0, 0, -0.2]]]; // a hull, then its mast
const line = new Mesh(drawnLine(strokes, { thick: 0.02, color: [0.2, 0.13, 0.06] }), new MeshBasicMaterial({ vertexColors: true }));
```

**Gives back:** With places, normals and colours.

## The shortest way on foot through the lanes of a map, a line of their own for each who walks

`footNet` of `motion/towns/foot-net.js`. The ways on foot of a map as a net: where they meet, the shortest way from one place on them to another, and a line of one's own laid along them, round what stands there and in from the walls. For whoever moves people on foot without pavements (open-walkers.js, place-people.js).

```js
import { createFootLayer, createFootRoutes, footNet } from 'roamwright/motion/towns/foot-net.js';
import { footWay } from 'roamwright/motion/towns/pavement-ways.js';

const net = footNet([{ line: [[0, 0], [40, 0]], width: 4 }, { line: [[40, 0], [40, 30]] }]),
  { nearest, route } = createFootRoutes(net),
  { lay } = createFootLayer({ heightAt: () => 0 }),
  way = footWay(); // pavement-ways.js
for (const { link, from, to } of route(nearest(2, 1), nearest(40, 28))) lay(way, net.links[link], from, to, 0.4);
```

**Gives back:** `nodes`, `links`. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## The skeleton of a great beast or a dragon, standing

`standingBones` of `geometry/props/standing-bones.js`. The bones of a great beast that went on two legs like a bird, stood up again as it walked: thigh, shin and long foot, toes with their talons, the hips, a spine with its ribs and a tail that goes where there is room for it. For a hall of learning, a hunter's gate, a dragon's grave.

```js
import { GeometryBuilder } from 'roamwright';
import { standingBones } from 'roamwright/geometry/props/standing-bones.js';

const into = new GeometryBuilder();
// 5 m to its hips; `holds` are places a frame or a rope can hold it by
const { holds, neck } = standingBones(into, { hip: 5, high: 9, tail: [[0, 5.4, -3], [1, 7, -3.4], [-1, 9, -3.2]] });
```

## The skull of a great bird or a beaked lizard, the bones of a wing or a tail on the ground

`beakedSkull` of `geometry/props/beast-bones.js`. Bones of beasts that lie on open ground and follow it: the skull of one with a long parted beak, and the finger of a wing or a tail, bone by bone. Like the rest of the remains (`remains.js`) they write into a geometry builder or into `createRemains`. Worker-safe.

```js
import { createUnitShapes, GeometryBuilder } from 'roamwright';
import { beakedSkull, fingerBones } from 'roamwright/geometry/props/beast-bones.js';

const into = new GeometryBuilder(), shapes = createUnitShapes(), tone = [0.5, 0.45, 0.36];
beakedSkull(into, shapes, { x: 0, y: 0, z: 0, yaw: 0.6, tone, dark: [0.05, 0.04, 0.04] });
fingerBones(into, shapes, { x: 1, z: 0, yaw: 0, tone, groundAt: () => 0 });
```

## The small tools of a studio of drawing, model making or painting, on its tables and walls

`toolBoard` of `geometry/props/atelier-parts.js`. What lies about where people draw, cut and paint: a board that keeps every tool in its outline, a chest of flat drawers for sheets, a mat with its knife and rule among the scraps, pots of pencils and of brushes, tubes round a palette, a table lit from under, a lamp on two arms clamped to a table's edge.

```js
import { armLamp, cuttingSheet, lightTable, paintKit, planChest, pencilPot, toolBoard } from 'roamwright/geometry/props/atelier-parts.js';

toolBoard(into, { wide: 1.6, high: 1 }); // on a wall, its lower edge at the joint
const { top } = planChest(into, { drawers: 7 });
cuttingSheet(into, { at: top.at, seed: 3 });
pencilPot(into, { holds: 'brushes', count: 9 });
```

## The strips of a grid that lie in one outline and not in another

`cellRuns` of `math/plane/cell-runs.js`. The ground between two outlines of one place, as rows of unit cells: what a town gained when its wall was moved, a field a river took. Each run is a strip one cell deep, so that a plan laid on a grid can keep those cells for something, or free of it.

```js
import { cellRuns } from 'roamwright/math/plane/cell-runs.js';

const now = [[0, 0], [12, 0], [12, 8], [0, 8]];
const before = [[0, 0], [9, 0], [9, 8], [0, 8]];
const gained = cellRuns({ within: now, without: before, area: [0, 0, 12, 8] });
// [{ x: 10.5, y: 0.5, wide: 3 }, ...], eight of them
```

**Gives back:** The runs, row by row: a run's middle and how many cells it is wide.

## The tide line of a beach, its dry weed and broken shell; the dead crown of a fallen palm

`wrackLine` of `geometry/props/shore-parts.js`. What the sea and the wind leave on a shore: the strand of weed and shell along the line a tide reached, and the dead crown of a palm that fell.

```js
import { wrackLine } from 'roamwright/geometry/props/shore-parts.js';

wrackLine(into, { lines: [[[-30, 2], [0, 0], [30, 3]]], groundAt }); // dark weed at the line itself
wrackLine(into, { lines: [[[-30, 1], [0, -1], [30, 2]]], wide: 0.12, gone: 0.4, weed: 0x928468, shells: 1.2, groundAt }); // and shell a stride below
```

## The tiled floor of a ruin, or tiles laid bare in the side of a pit

`brokenTiles` of `geometry/props/broken-tiles.js`. A tiled floor that has cracked and lost some of its tiles, following the ground it lies on, its tiles of two colours in turn and some of them with a figure on them.

```js
import { GeometryBuilder } from 'roamwright';
import { brokenTiles } from 'roamwright/geometry/props/broken-tiles.js';

const leaf = [[[-0.2, 0], [0.1, 0.12], [0.1, -0.12]]]; // corners in metres about the middle of its tile
brokenTiles(new GeometryBuilder(), { across: 9, along: 11, figure: leaf, groundAt: (x, z) => 0.1 * z });
```

## The trees, palms, scrub and stones of a whole land raised from where they were planned to stand, near and far

`raisePlantCover` of `rendering/plants/plant-cover.js`. The plants of a whole country raised over its ground, once it is known where each stands: a batch of each kind to a square of ground, drawn only while the eye is within its range. Trees hand over one by one, near model to far to a picture of it, each at its own distance, so that no line shows where one kind of copy gives way to the next (rendering/batches/cell-lod.js); low growth that is told as a `stand` is drawn as one (rendering/plants/plant-stand.js).

```js
import { BoxGeometry, Color, Group, MeshStandardMaterial } from 'three';
import { raisePlantCover } from 'roamwright/rendering/plants/plant-cover.js';

const scrub = { mat: new MeshStandardMaterial(), near: new BoxGeometry(), far: new BoxGeometry(), nearTo: 60, range: 400 },
  placed = [{ kind: 'scrub', tile: 0, matrices: new Float32Array(matrix.elements), colours: new Float32Array(new Color(0x6b7340).toArray()) }],
  reach = () => ({ mid: 1700, high: 135, density: 1, scale: 1, farDistance: 900, impostorDistance: 3200 }),
  cover = await raisePlantCover(new Group(), placed, { kinds: { scrub }, atlas: null, fitted: { camera, reach } });
cover.fit(); // every so often
```

**Gives back:** Its `fit` and the rest.

## The two sides of a gully, a riverbank, a low ridge beside a road, a line that is not ruled

`besideLine` of `geometry/land/heaped-ridges.js`. Rises that earth or sand has been left in along a line, given as rows of points (geometry/land/earth-forms.js lays them): a line that wanders off the straight, a line drawn beside another, and a ridge that comes up out of the plain, rises and falls, and dies into it at both its ends.

```js
import { createNoise } from 'roamwright';
import { besideLine, heapedRidge } from 'roamwright/geometry/land/heaped-ridges.js';

const { vnoise } = createNoise(7), ground = () => 0, gully = [[0, 0], [60, 12], [140, 0]];
const sides = [-1, 1].map(side => heapedRidge({ line: besideLine(gully, side * 14), ground, height: 3, base: 9, noise: vnoise, seed: 20 + side }));
```

## The wall round a round court or an arena, with bays and pilasters

`roundWall` of `geometry/towns/round-wall-parts.js`. The wall round a round court, a ring or an arena, bent to its circle: pieces of dressed stone with a plinth, courses that stand out from its face, a cornice, a coping and pilasters between its bays. Its joint is the court's middle, the middle of its arc is to the front, and each stretch between two gates is one of it, turned. It is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { ironRing } from 'roamwright/geometry/shapes/chain-links.js';
import { roundWall } from 'roamwright/geometry/towns/round-wall-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { bays } = roundWall(into, { round: 20, arc: 5.6, turn: Math.PI, high: 6 }); // open to the front
for (const { at } of bays) ironRing(into, { at, up: 1.2, ahead: 0.1 }); // on its inner face, looking to the middle
```

## The walls of a cleft, a cliff with deep cracks

`splitCrag` of `geometry/rooms/split-crag-part.js`. A cliff split from top to bottom by long fissures, one side of a cleft or a gully: two of them, face to face, make its walls. A crag that lies in beds is `crag` (geometry/props/crag-part.js).

```js
import { GeometryBuilder } from 'roamwright';
import { splitCrag } from 'roamwright/geometry/rooms/split-crag-part.js';

splitCrag(new GeometryBuilder(), { wide: 18, high: 8, cracks: 10, cut: 1.2 });
```

## The walls of a town that was burned or sacked

`sootWalls` of `geometry/towns/burned-walls.js`. The soot a burned town leaves on its own walls (`createCityWalls`): climbing their faces from fires set against them, in a band along their inner foot where the houses beside them burned, and pouring out over the passages of their gates. Each is a skin of the wall's own stone laid a hand's breadth off its face (`stainWallFaces`), so the stone's courses run on through it. Built into a town pass in its frame, `u` across and `v` along, placed at (u, y, -v). Worker-safe.

```js
import { mulberry32 } from 'roamwright';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { sootWalls } from 'roamwright/geometry/towns/burned-walls.js';
import { gateFrame } from 'roamwright/geometry/towns/town-frame.js';

// `town` is the town pass (its stone builder and its ground), `plan` what the town's data tell
sootWalls(town, mulberry32(3), { outline: plan.outline, gates: plan.gates.map(gate => gateFrame(plan, gate)), stone: C(plan.wall) });
```

## The walls, the battlements or the great door of a castle

`deepWall` of `geometry/towns/keep-parts.js`. The parts of a keep, the great tower of an old stronghold: thick walls between buttresses with few openings set deep in them, a battered foot, a crenellated head on corbels, a walk of leads, and a great arched door over low steps. Parts of a house as those of house-parts.js; a wall or a gatehouse of your own takes the head and the door as well. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { crenellatedHead, deepWall } from 'roamwright/geometry/towns/keep-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 9 });
const { eaves } = deepWall(into, { wide: 12, deep: 9, high: 14, doorway: false, wall: 0x8f8a7e });
crenellatedHead(into, { at: eaves.at, fits: eaves, broken: 0.2 }); // a fifth of its merlons have fallen
```

## The water of a fountain, still in its bowls and falling between them

`createFountainWater` of `rendering/towns/fountain-water.js`. The water of a fountain of bowls: still in its basin and in each bowl, and let down between them in round sheets that foam where they land. It takes the joints of the engine's stonework as they are (`gardenBasin`, `fountainTiers`).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { fountainTiers, gardenBasin } from 'roamwright/geometry/towns/terrace-parts.js';
import { createFountainWater } from 'roamwright/rendering/towns/fountain-water.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 3 });
const { water } = gardenBasin(into, { wide: 6 }),
  { bowls } = fountainTiers(into);
const fountain = createFountainWater(scene, { basin: water, bowls }); // `material`: the world's own water
// each frame
fountain.setTime(seconds);
```

**Gives back:** `pools`, `setTime`, `dispose`. **Ends:** `dispose()`.

## The watered fields round a walled city or along a river

`createIrrigatedFields` of `geometry/plants/irrigated-fields.js`. The long parcels of a watered plain: where each lies and what grows on it.

```js
import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { vnoise } = createNoise(7),
  fields = createIrrigatedFields({ noise: vnoise, hash: createHash(7) });
```

**Gives back:** `field`: what `fieldsAt` found at the point it was last asked about (its reach, use, tone, canals, the season's work and the plan's axes); `useAt`: each use with the cumulative share up to and including it.

## The wave and the foam behind a boat under way

`createWakes` of `rendering/water/wakes.js`. The wakes of moving hulls on the water: the wedge of waves behind each and its foam, for the nearest few.

```js
import { createWakes } from 'roamwright/rendering/water/wakes.js';

const wakes = createWakes();
```

**Gives back:** `followWake(object, length, beam, velocity, beaten)` for each hull, `updateWakes(dt, eye)` once a frame, and the shader text and uniforms for the water's material.

## The windows, bands and piers of a school, an office, a hospital or a hall as data

`planFront` of `geometry/premises/front-plan.js`. The front of a large building told as data: which windows it has in which storey, singly, in groups or as one long band, over one floor or two, sunk or flush; its piers, fins and bays; its foot and its crown. From that the holes in each of its walls are planned, the same for whoever draws the wall from the street, whoever draws the room behind it, and what stops a walker. Worker-safe.

```js
import { planFront } from 'roamwright/geometry/premises/front-plan.js';

const holes = planFront({ windows: { every: 3.3, width: 0.9, group: 2, gap: 0.3, sill: 0.9, head: 2.4 } }, {
  length: 24,
  levels: [0, 3.6, 7.2, 10.8], // the floors, and the top of the wall
});
```

**Gives back:** From left to right by storeys: `{ u0, u1, v0, v1, storey, kind: 'window' | 'door', ... }` with what the window or the door says of itself.

## The worn paths on a floor from its doors to its stairs

`walkedLines` of `geometry/premises/walked-lines.js`. Where most feet go on a floor: from door to door, to the foot of the stairs, down the middle of a corridor and up to what stands or hangs along its walls. For what is worn there (`wornWays`), a carpet, or a crowd's own ways. Worker-safe.

```js
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { walkedLines } from 'roamwright/geometry/premises/walked-lines.js';

const building = readBuilding({
    name: 'Hall',
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }, { at: [0, 3] }, { at: [12, 5] }] } }],
  }),
  [hall] = building.rooms;
walkedLines(building, hall, buildCell(building, building.cells[0]).floors.get(hall.id)); // [{ points: [[6, 7.9], ...], share: 1, width: 1.8 }, ...]
```

**Gives back:** In the plan's frame: `points` half a metre apart, how many go there against the busiest (`share`), and how broad the way is.

## The wreck of a ship or a boat: a keel, bare ribs and what is left of her planks

`shipBones` of `geometry/towns/ship-bones.js`. What time leaves of a ship on a shore or on the bed of a sea that has gone: her keel and posts, her ribs, bare or broken off, and the strakes that still hold to them. The ribs follow the same lines a whole hull is planked on, so a wreck and a ship of one size are one ship.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { shipBones } from 'roamwright/geometry/towns/ship-bones.js';

shipBones(into, { long: 22 }); // heeled a little on her bilge
shipBones(into, { at: standing(12, 0, 4, 1.1), long: 7, planked: 0.2, broken: 0.5, weed: 0x3a3a24, bleached: 0xe0ddd0 }); // a boat above the tide
```

## Things of my own standing on a ship, a cart or a lift that ride with it

`createRidingGroup` of `rendering/ships/riding-group.js`. What stands aboard something that rides and goes with it: the great bow on a fore deck, casks, a lookout's basket. Built in the frame of the ship, in a group that takes her matrix each frame, instead of being moved piece by piece.

```js
import { Group, Matrix4 } from 'three';
import { createRidingGroup } from 'roamwright/rendering/ships/riding-group.js';

const matrix = new Matrix4();
const { group, ride } = createRidingGroup(scene, matrix, 'The Gull rigging'); // `matrix` is where she rides
group.add(new Group());
ride(); // each frame, after her matrix was set
```

**Gives back:** The group to fill, and what says that the matrix is another.

## Things set or strewn along a quay, a road or a wall

`placesBeside` of `geometry/towns/beside-line.js`. Places beside a line: along a quay, a road or a wall, one every so many metres, each looking over the line; and things strewn there by chance. For `things` of a planned quarter, birds on an edge, lamps, boats. Worker-safe.

```js
import { kerbBags, placesBeside, strewBeside } from 'roamwright/geometry/towns/beside-line.js';

const block = [[0, 0], [0, 30], [60, 30], [60, 0]]; // prettier-ignore
kerbBags([block]); // bags put out along a residential street
kerbBags([block], { every: 8, count: [3, 7], size: [1.1, 1.5] }); // market after closing
kerbBags([block], { back: [2, 3], colours: [0x556633], count: [1, 2] }); // garden waste
const kerb = [[0, 9], [40, 9], [60, 14]];
placesBeside([[0, 0], [60, 0]], 3, 9); // seats every 9 m, 3 m behind a quay's edge
strewBeside([[0, 0], [60, 0]], { kind: 'nets', every: 10, back: [1.4, 4.5], seed: 3 }); // rows for `planMappedQuarter({ things })`
strewBeside(kerb, { kind: 'bags', every: 14, back: [0.4, 0.6], turns: 0.2, taken: 0.4, seed: 8 });
```

**Gives back:** `[x, z, yaw]` of each: it looks over the line. **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js), [istanbul-today/birds.js](../../examples/istanbul-today/birds.js).

## Things strewn at random that must not lie on each other

`placesApart` of `math/plane/apart.js`. Places by chance over a rectangle, none nearer another than it is told: wrecks over a battlefield, tents about a well, trees of an orchard gone wild.

```js
import { mulberry32, placesApart } from 'roamwright';

const places = placesApart({ count: 20, wide: 700, deep: 500, apart: 34, random: mulberry32(7), keeps: (x, z) => Math.hypot(x, z) > 50 });
console.log(places.length); // 20: fewer where there is no room for so many
```

**Gives back:** `[x, z]` of each.

## Thousands of soldiers or people on the horizon, far too many to draw as people

`distantFigure` of `geometry/props/distant-figure.js`. Somebody too far off for a face: what is left of a soldier, a pilgrim or a herdsman at eighty metres and more, in some two hundred triangles. Thousands of them, each a copy of one of a few, stand for the host behind the ranks one can see.

```js
import { GeometryBuilder } from 'roamwright';
import { distantFigure } from 'roamwright/geometry/props/distant-figure.js';

distantFigure(new GeometryBuilder(), { high: 1.8, cloth: 0x57554b, helm: 0x4e5148, spear: 3.4 });
```

## Threads, strings or webs between two things or loose in the air

`createSlungThreads` of `rendering/effects/loose-threads.js`. Threads that move: a few slung from one thing to another, that sag, stir and are drawn taut, and a skein adrift from where it hangs, that spins away when it is cut. Each is two thin ribbons crossed, so that it is seen from every side.

```js
import { createDriftingThreads, createSlungThreads } from 'roamwright/rendering/effects/loose-threads.js';
import { createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';

const linen = createUnlitMaterial({ color: 0xd9cdb2, both: true }),
  tied = createSlungThreads({ from: [0, 0.14, 0], to: [-0.7, 0.36, 0.1], material: linen }),
  webs = createDriftingThreads({ material: createUnlitMaterial({ color: 0xaeb9d6, opacity: 0.7, both: true }) });
scene.add(tied.group, webs.group);
tied.update(seconds, 1); // drawn taut
webs.update(seconds, 0.4); // cut two fifths of a second ago
```

**Gives back:** `drawn` from 0, slack, to 1, taut.

## Timbers of a wreck on a shore

`brokenTimber` of `geometry/ships/ship-wreckage.js`. What a broken ship leaves on a shore: beams, planks and ribs, each worn, a little sprung and splintered where it gave way. Plain arrays, for workers and the page alike.

```js
import { brokenTimber } from 'roamwright/geometry/ships/ship-wreckage.js';

brokenTimber(into, [0, 0.1, 0], [3.2, 0.3, 0.8], { breadth: 0.22, depth: 0.14, colour: [0.1, 0.08, 0.06], seed: 4 });
```

## To bring the hand of my own skeleton to a place

`leanFor` of `motion/walking/body-reach.js`. A hand of any skeleton brought to a place (geometry/bodies/skeleton.js): the elbow falls out and down as an arm's does, the palm comes to the place and not the wrist, and a place too far or too low has the back and the knees go with it. Numbers only, and nothing new made in a frame. A near figure's hand, on bones of three.js in the world, is `createArmReach` (figure-reach.js).

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { leanFor, reachTo } from 'roamwright/motion/walking/body-reach.js';

const body = bindBody(skeletonOf({ high: 1.9 })),
  cup = [0.25, 0.9, 0.5]; // metres from where it stands
body.chest.rotation.x += leanFor(body, body.right, cup);
reachTo(body, body.right, cup);
```

**Gives back:** Radians forward.

## To draw a floating mountain of columns

`tornRockMesh` of `rendering/land/torn-rock-mesh.js`. The mesh of a mountain that hangs free (`createTornRock`), of basalt columns: one, from every distance.

```js
import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
import { columnRockMaterial } from 'roamwright/rendering/land/column-rock-material.js';
import { tornRockMesh } from 'roamwright/rendering/land/torn-rock-mesh.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const rock = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(); // a mountain as TORN_ROCK has it
scene.add(tornRockMesh(rock, columnRockMaterial({ texture }))); // the grain of its stone
```

## To fit out a ship of my own: a hatch, a deckhouse, a capstan, a tiller, anchors, oars

`capstan` of `geometry/ships/ship-fittings.js`. What a hull carries fixed to her decks and sides, each a part: the coaming over a hatch, a deckhouse, a capstan or a windlass, the tiller and its binnacle, a galley's steering oars, anchors catted at the bow, and her oars. What hangs, floats or is stowed is in ship-stores.js.

```js
import { Matrix4 } from 'three';
import { GeometryBuilder } from 'roamwright';
import { anchor, anchors, capstan } from 'roamwright/geometry/ships/ship-fittings.js';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';

const quay = new GeometryBuilder();
const ship = hull(quay, { long: 12, wide: 4 });
capstan(quay, { at: ship.deck.at, fits: ship.deck, ahead: 2 });
anchors(quay, { at: ship.stem.at, fits: ship.stem });
anchor(quay, { at: new Matrix4().makeTranslation(8, 3, 0), size: 1.6 }); // one by itself
```

**Shown by:** [small-world-kinds.js](../../examples/small-world-kinds.js).

## To have my own skeleton walk, run, sit, fall, reach or make a gesture

`createMovement` of `motion/people/movement.js`. A movement to be had alone, for any skeleton (geometry/bodies/skeleton.js): a walk, a run, a stand, a gesture, sitting, riding, a fall, a hand that reaches. It is told the skeleton's names and lengths, and how fast, how large, how heavy and in what mood; a longer leg then steps longer and slower by itself. The pose is worked out from the time alone, so it can be wound back, and nothing new is made in a frame.

```js
import * as THREE from 'three';
import { jointsOf, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { createMovement } from 'roamwright/motion/people/movement.js';

const troll = skeletonOf({ high: 3, arm: 1.3 }),
  figure = new THREE.Group(),
  bones = {}; // your own bones or groups of three.js, by the skeleton's names
for (const { name, on, at } of jointsOf(troll)) {
  bones[name] = new THREE.Group();
  bones[name].position.set(...at);
  (on ? bones[on] : figure).add(bones[name]);
}
const walk = createMovement('walk', { skeleton: troll, bones, weight: 0.6, mood: 'glad' });
// each frame: walk.pose(seconds); figure.position.z = walk.travels * seconds;
```

**Gives back:** `pose` turns the bones to a moment; `travels` is how fast it goes, metres a second, for whoever moves the figure along; `seconds` how long it takes, or Infinity. **Shown by:** [scenes-movement.js](../../examples/scenes-movement.js).

## To know where a walker bumps into a shape

`footOutlines` of `geometry/ground/foot-outlines.js`. What of a shape stands in a walker's way: the outlines on the ground of all that is between their knees and the top of their head, each piece that stands apart from the others by itself. So one goes through between the posts of a gate and under a crane's jib, and round its feet. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { footOutlines } from 'roamwright/geometry/ground/foot-outlines.js';

const posts = new GeometryBuilder();
for (const x of [-2, 2]) posts.box(x, 0, 0, 0.4, 3, 0.4, [1, 1, 1]);
footOutlines(posts.p); // two, each round a post
```

**Gives back:** Each piece's outline as `[x, z]` points and its foot and top, as `addHouses` takes them (motion/solids/house-solids.js).

## To know where the hook, the leaf or the wheel of a machine is now

`poseParts` of `motion/machines/pose-parts.js`. Where each moving part of a whole is at a moment, by what the whole does: the parts of `splitMoving` (geometry/builder/moving-parts.js), each moved as its kind says and carried by the one it stands on, and the ropes between them. What draws them only copies the frames. It makes nothing new in a frame. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { splitMoving } from 'roamwright/geometry/builder/moving-parts.js';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';
import { poseParts } from 'roamwright/motion/machines/pose-parts.js';

const moves = { fore: 'steers', wheels: 'rolls' };
const posed = poseParts(splitMoving(() => new GeometryBuilder(), CARTS.wagon.recipe, moves));
posed.pose({ travel: 3, steer: 0.2 });
posed.parts[1].frames[0]; // where its fore axle is now
```

**Gives back:** `pose` works out for each part and each of its places `locals`, its frame on the part it stands on, and `frames`, the same in the world if `body`, where the whole stands, is given, else in the whole's own. Of a rope between two parts both are the latter. `lift`: the metres that the part which goes up highest can go, by the joint it hangs on.

## To know whether a place is clear of streets and houses

`clearGround` of `geometry/towns/clear-ground.js`. Where there is still room between a town's streets and houses, for whatever is planned round them: a skyline, trees, stalls. Worker-safe.

```js
import { clearGround } from 'roamwright/geometry/towns/clear-ground.js';

const isFree = clearGround({
  roads: [{ width: 20, line: [[-50, 0], [50, 0]] }],
  houses: [{ footprint: [[0, 40], [20, 40], [20, 20], [0, 20]] }],
});
isFree(0, 8); // false: on the road
isFree(-40, 60); // true
```

**Gives back:** Whether a place is clear. **Shown by:** [times-square/towers.js](../../examples/times-square/towers.js).

## To move the parts of a machine or a vehicle that I draw myself

`tips` of `motion/machines/part-moves.js`. How each moving part of a whole is turned or shifted in a frame, by what the whole does. A kind says in `moves` how each of its parts moves (`splitMoving`, geometry/builder/moving-parts.js): by a word, `'rolls'`; by one of the movements here with numbers of its own, `swings({ to: 2 })`; or by a function of what the whole does, `state => radians`, by which the part turns about the way out of its joint, as a mill's sails by the wind. They keep nothing of their own and make nothing new. Worker-safe.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { splitMoving } from 'roamwright/geometry/builder/moving-parts.js';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';
import { movePart, tips } from 'roamwright/motion/machines/part-moves.js';
import { vehicleLie } from 'roamwright/motion/vehicles/vehicle-rolling.js';

const [, wheels] = splitMoving(() => new GeometryBuilder(), CARTS.cart.recipe, { wheels: 'rolls' });
const at = new THREE.Matrix4().copy(wheels.places[0].at);
movePart(at, 'rolls', wheels.places[0], { ...vehicleLie(), travel: 12 });

const barrier = { boom: tips({ to: 1.2 }) }; // the `moves` of a kind: up as its state's `open` goes from 0 to 1
```

## To stand on the bed of a river or a lake, with the water's surface overhead and silt in it

`createWaterOverhead` of `rendering/effects/water-overhead.js`. Deep water seen from its bed: the ripples of the surface far overhead, lit only where the light falls almost straight down, their edges bent down into the bed so that no long view ends in the open, and the silt that drifts by with the current. For a scene on the floor of a river, a lake or a sea.

```js
import { MeshBasicMaterial, Scene } from 'three';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createWaterOverhead } from 'roamwright/rendering/effects/water-overhead.js';

const { fbm } = createNoise(7),
  material = new MeshBasicMaterial({ vertexColors: true });
const water = createWaterOverhead({ parent: new Scene(), material, fbm, level: 18, size: [160, 220] });
water.update(12.5); // each frame, with the scene's seconds
```

**Gives back:** `group`, `update`.

## To stand or swim under the water of a shallow and see it close overhead

`createWaterVeil` of `rendering/water/water-veil.js`. Water seen from within, near a shore: thin sheets one over another between the bed and the surface, each fainter and darker than the one above, that follow the bed and close to nothing where it rises out of the water. One draw. For a scene under the surface of a shallow, where the sea's own sheet is seen only from above.

```js
import { createWaterVeil } from 'roamwright/rendering/water/water-veil.js';

const veil = createWaterVeil({ parent: scene, ground: (x, z) => 0.1 * z - 2, level: 0, area: [-30, -48, 30, -14] });
veil.visible = false; // once the lens is out of the water
```

## To tell the engine of a kind of my own, once

`defineKind` of `runtime/kinds/kinds.js`. Where a world tells the engine of its own kinds, once: a tool, a house, a machine, a people, a creature, a movement. The engine's own kinds stand as tables in the modules that build them and are not told here, so that a page loads only those it uses; whoever reads a kind asks for both at once.

```js
import { TOOLS } from 'roamwright/geometry/props/tool-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('tool', 'sledge', { title: 'Sledge', recipe: { ...TOOLS.hammer.recipe, head: { ...TOOLS.hammer.recipe.head, size: 1.6 } } });
```

**Shown by:** [bilkent/dress.js](../../examples/bilkent/dress.js), [bilkent/life/staff.js](../../examples/bilkent/life/staff.js).

## To walk many figures of my own skeleton, told how fast each goes and where in its stride it is

`walkManner` of `motion/walking/body-walk.js`. The walk and the run of any skeleton (geometry/bodies/skeleton.js), standing still between them: from how fast it goes and the share of the stride it is in, the hips over the bearing foot, the measured legs (biped-cycle.js), the shoulders against the hips and every arm against its leg. It keeps nothing between frames, so a scene can be wound back, and makes nothing new in one. The crowd's people walk by it (crowd-pose.js), and so does a movement had alone (movement.js); a near figure's feet, which remember where they stand, are the stride of biped-stride.js on the same curves.

```js
import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
import { createBodyWalk, walkManner, walkNow } from 'roamwright/motion/walking/body-walk.js';

const body = bindBody(skeletonOf({ high: 1 })), // a child
  walk = createBodyWalk(body.rig),
  manner = walkManner(),
  go = Object.assign(walkNow(), { speed: 0.9, stride: 1 });
go.phase = ((go.speed * seconds) / go.stride) % 1; // each frame
walk.begin(go, manner, body);
walk.go(body, go, manner);
```

## Tongs, a staff or a rope that reaches from one moving thing to another

`layBetween` of `motion/machines/held-between.js`. Lays something long from one place to another, whichever way that is and however far: tongs from the coin they hold to the hand that holds them, a staff from the ground to a fist, a rope to what it hauls. For what is built standing on its origin along y.

```js
import { Object3D, Vector3 } from 'three';
import { layBetween } from 'roamwright/motion/machines/held-between.js';

const tongs = new Object3D(); // 0.5 m long from its origin up
layBetween(tongs, new Vector3(0, 1, 0), new Vector3(0.3, 1.2, 0), { long: 0.5 });
```

**Gives back:** Metres from the one to the other. Where that is nothing, it is left as it was.

## Towers of every age for a city's skyline, with set-backs, crowns, louvred storeys and full roofs

`towerStyle` of `geometry/towns/tower-styles.js`. The towers of a city of a hundred and thirty years, each age with its own: lofts with a heavy cornice, blocks of stone and brick that step back like a cake, slender shafts of limestone with a crown, dark slabs with their storeys of louvres, white ones of fins, flats with balconies, granite under a pointed roof, blue glass that runs up past its own roof, and needles. Every row is a way of building for `buildHouse`: take it as it is, or change what is to be otherwise. Worker-safe.

```js
import { TOWER_STYLES, towerStyle } from 'roamwright/geometry/towns/tower-styles.js';
import { buildHouse } from 'roamwright/geometry/towns/city-building.js';

const footprint = [[0, 0], [52, 0], [52, -44], [0, -44]];
buildHouse({ footprint, height: 180, age: 95, seed: 3, style: towerStyle({ height: 180, age: 95 }, () => 0.4) });
// the same city in red stone and with green copper roofs
const spire = { ...TOWER_STYLES.spire, walls: [['stone', [0x9a6a58]]], slates: [0x5f8f7c] };
buildHouse({ footprint, height: 230, age: 95, seed: 3, style: spire });
```

**Gives back:** One of the rows; the nearest where none fits. **Shown by:** [times-square/horizon.js](../../examples/times-square/horizon.js), [times-square/towers.js](../../examples/times-square/towers.js).

## Trees that change to their far versions as the visitor moves, turns or looks through a long lens

`createCoverFit` of `rendering/batches/cover-fit.js`. Fits a land's trees and scrub (`createCellLod`) to where the camera is: now and then as the visitor moves, at once when he turns or changes his lens, and held as they are while a scene's shot lasts, so that no tree changes in the middle of it.

```js
import { createCellLod } from 'roamwright/rendering/batches/cell-lod.js';
import { createCoverFit } from 'roamwright/rendering/batches/cover-fit.js';

const cells = [], // each square of ground's trees, as `createCellLod` takes them
  lod = createCellLod(),
  cover = createCoverFit({ lod, cells, camera, reach: () => ({ mid: 400, high: 120, density: 1, scale: 1, far: 380 }) });
await cover.batch(scene);
cover.fit(); // every so often
cover.fitOnTurn(); // each frame
```

**Gives back:** `batch` makes the far copies, and until then nothing is fitted; `refit` fits all of them whatever the shot; `flush` draws the pictures asked for so far.

## Trees whose leaves the light comes through, stirring in the wind

`createTreeMaterial` of `rendering/plants/tree-material.js`. What whole trees are drawn with (`createTrees`, `standPlaceTrees`): leaves the sun shines through, that keep a green light among themselves where it does not reach, each tree a little yellower or bluer than the next; bark with its own ridges; and all of it moving in the wind, its shade with it.

```js
import { createWind } from 'roamwright/motion/weather/wind.js';
import { createTreeMaterial } from 'roamwright/rendering/plants/tree-material.js';

const bark = createTreeMaterial({ wind: createWind() });
bark.update(1 / 60); // elapsed seconds
bark.material.dispose();
```

**Gives back:** `update`, once a frame, with the world's seconds: the wind's time. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

## Trodden ground about a town that ends in tongues and not in a square

`createTownFray` of `geometry/towns/town-fray.js`. How the bare ground about a dry land's town ends: out from where feet and herds have trodden it, in tongues and notches, so that no edge of a field or of the scrub runs square round a town. Never nearer the walls than the mask it is given: what stands there stands on bare ground still.

```js
import { createTownFray } from 'roamwright/geometry/towns/town-fray.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wornAbout = createTownFray({ noise: createNoise(7).vnoise });
wornAbout(0.4, 210, -80); // 0.4 or more: how far the ground is worn there
```

**Gives back:** Takes how far a place is a town's ground by its walls alone (`townMask`, 1 at them to 0) and returns it with its tongues.

## Umbrellas in a stand by a door on a day of rain

`rolledUmbrella` of `geometry/props/umbrella-parts.js`. Umbrellas rolled up, and what they stand in by a door.

```js
import { GeometryBuilder } from 'roamwright';
import { rolledUmbrella, umbrellaTub } from 'roamwright/geometry/props/umbrella-parts.js';

const into = new GeometryBuilder();
const { places } = umbrellaTub(into, { wide: 0.3 });
rolledUmbrella(into, { at: places[0].at, lean: 0.12, cloth: 0x7a2430 });
rolledUmbrella(into, { long: 0.62, handle: 'knob' }); // a lady's
```

## Walls that stop a visitor only while the camp or the barricade stands

`createPassingSolids` of `motion/solids/passing-solids.js`. Walls that are there for a time only: of a camp that is struck, a barricade, a town before it burned. While they are not, nobody walks into them, and they stay in the space's list of what stops a visitor, so that nothing has to be looked for when they come back.

```js
import { createPassingSolids } from 'roamwright/motion/solids/passing-solids.js';

const colliders = [];
const walls = createPassingSolids(box => colliders.push(box));
walls.file([{ x: 4, z: 0, hx: 3, hz: 0.4, rot: 0.2 }]);
walls.show(false); // struck
```

**Gives back:** `file` adds walls, now or later, half their breadth and depth and their turn in radians; `show` says whether all of them stand.

## Walls, roofs, woodwork and windows of an old town that look weathered and not like cardboard

`createBuildingStuffs` of `rendering/towns/building-stuffs.js`. What a town of any time before concrete is built of, as materials ready to wear: cut stone, rubble, plaster, boards, roof tiles, sheets of lead, canvas, window panes with rooms behind them. Each has its texture and its relief, damp at its foot, runs of rain, moss where it stays wet, tiles laid anew here and there; it darkens in the rain and lights its windows at night. They are the materials of a house kit's kinds, and serve as well for a wall, a tower or a boat put together from parts.

```js
import { createBuildingStuffs } from 'roamwright/rendering/towns/building-stuffs.js';

const stuffs = createBuildingStuffs({ seed: 7, age: 0.8 }), // an old, damp town
  { stone, rubble, roof } = stuffs.materials;
await stuffs.ready; // its textures are painted
stuffs.update(12, 1); // each frame: the seconds gone by, and how dark it is
```

**Gives back:** `materials` by the house kit's kinds; `uniforms`, which a sky sets (`createWorldSky({ surfaces })`); `surfaceMaterial`, for one more of the same family, with `texture(name)` for its tile; `ready` once all are painted; `update`, once a frame, with how dark it is, 0 to 1, and the hour, 0 to 24, by which the lamps in the windows go out.

## Washbasins under a mirror, a toilet, cubicles with doors, a soap or towel box, a hand dryer

`basinRow` of `geometry/props/restroom-parts.js`. What a washroom has: basins in a row under a mirror, on a counter, on columns or on the wall; a closet to sit on or to squat over; cubicles with doors; and the box on the wall that gives soap, towels or warm air. Each has the wall at its back and its front to +z, its middle over its joint, x across.

```js
import { GeometryBuilder } from 'roamwright';
import { basinRow, closet, cubicles } from 'roamwright/geometry/props/restroom-parts.js';

const into = new GeometryBuilder(),
  { places } = cubicles(into, { across: 4, ajar: 0.5 });
for (const place of places) closet(into, { at: place.at });
basinRow(into, { basins: 1, stand: 'column', mirror: 0 }); // one alone, on its foot
```

## Washing, a solar water heater, a table under a cloth and pots of plants on a flat roof

`washingLine` of `geometry/towns/roof-life.js`. What people keep on a flat roof they live under: a line of washing between two posts, the sun's own boiler with its tank and panels, a table with chairs under a cloth, pots of plants, and the patches where its covering was mended. Each stands round the origin of a frame on the roof; `buildRoofThing` (city-roof-things.js) takes them by name, and a style's `onRoof` says how often a house has each. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildHouse } from 'roamwright/geometry/towns/city-building.js';
import { LEVEL } from 'roamwright/geometry/towns/city-window.js';
import { washingLine } from 'roamwright/geometry/towns/roof-life.js';

const footprint = [[0, 0], [14, 0], [14, -16], [0, -16]],
  lived = { like: 'slab', onRoof: [['washing', 2], ['sunBoiler', 1], ['seats', 1], ['pots', 1]] },
  bare = { like: 'slab' };
const [full, empty] = [lived, bare].map(style => buildHouse({ footprint, height: 15, seed: 3, age: 50, style }));
console.log(full.walls.position.length > empty.walls.position.length); // true

// or one by itself, in a yard
const walls = new CityFaces().place({ x: 0, y: 0, z: 5, ax: 1, az: 0, nx: 0, nz: 1 });
washingLine({ walls, dress: { seed: 1 }, level: LEVEL.near }, 0.6);
```

## Water in turmoil over one spot of a pond or a mere: something sinks, drowns or rises there

`stirredWater` of `rendering/water/stirred-water.js`. A sheet of still water that something stirs from below: a few steps of it whirl, heap up and foam about one place, and the rest lies calm to the horizon. The outer squares of the same sheet are stretched, so that it is one draw and has no seam. It is drawn with a material of water that reads a stream's current (`aCurrent`, `aFlow`, `aBank`; `streamWater` of terrain and rendering/water).

```js
import { stirredWater } from 'roamwright/rendering/water/stirred-water.js';

const sheet = stirredWater({ wide: 4, span: 400, reach: 1.6 }); // a geometry, about the place that is stirred
console.log(sheet.attributes.aCurrent.count);
```

## Watered fields drawn on the ground, flooded, sprouting, ripe or fallow

`createIrrigatedFieldSurface` of `rendering/land/irrigated-field-surface.js`. The look of watered fields (flooded, sprouting, ripe, fallow) on the ground's material, parcel by parcel.

```js
import { createIrrigatedFieldSurface } from 'roamwright/rendering/land/irrigated-field-surface.js';

const surface = createIrrigatedFieldSurface({ cities: 2, worldSeed: 7 });
```

**Gives back:** `pars`: the declarations and helpers the fields need in the fragment shader's head; `fields`: the fields under a pixel, for the ground's `map_fragment`, which expects `landUv`, `slopes` (the slope map's texel), `spanX` and `spanY` (the ground the pixel spans to its right and upward, taken outside every branch), `cityAt`, the detail samples `d2` and `d3`, `fleck` and `grit`, and `gTH`; `water`: for once the normal and roughness are set, the sky in a canal's still water; `uniforms(frames, { windDrift, sky, grid, rainfed })`: the uniform values the cities' frames fill, `grid` whether the land lays fields of its own (fieldsAt's `grid`), `rainfed` whether its fields go unwatered (a grass headland where a canal would run, no basin about a tree).

## Waves that break on the beach of a small bay, and run up its sand

`createBeachSurf` of `rendering/water/beach-surf.js`. The beaches of a bay whose shore is a formula: the swash runs up the sand and drains back over wet, glossy sand with a lace of foam at its front and a tide line at its highest reach, and the swell breaks into white water over the last metres of the shoals, in time with the swash. For a place of its own whose ground is one mesh; a whole land's sea has its surf in its water (`sea-shaders.js`).

```js
import * as THREE from 'three';
import { createBeachSurf } from 'roamwright/rendering/water/beach-surf.js';

const surf = createBeachSurf({
  coast: x => 40 + 6 * Math.sin(x / 30), // the shore's z at x: the sea lies beyond it
  groundAt: (x, z) => (40 - z) * 0.08,
  uniforms: { uTime: { value: 0 }, uNight: { value: 0 } },
});
const sand = surf.sand(); // its mesh carries `aBeach`, from surf.beachAt
const bay = new THREE.Group();
surf.breakers(bay, [[-200, -20], [20, 200]]); // none before the quay between them
```

**Gives back:** `beachAt` is how much of the shore a point so many metres inland is, for the ground's `aBeach`; `sand` lays the swash into the ground's standard material (a plain one of vertex colours, if none is given), before anything else patches it; `breakers(parent, [[from, to], ...], dress)` lays the white water along those stretches of the shore, its material handed to `dress` first.

## What a statue, a column, a cross or a trophy stands on: steps, a spreading foot, a shaft

`spreadFoot` of `geometry/props/monument-parts.js`. What a monument stands on, block by block: steps all round, a foot that spreads in a hollow curve, a shaft with its edges taken off, square, of many sides or round, and the words cut into it (`letterRow`). Each has the joint `top`, where the next one stands.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { spreadFoot } from 'roamwright/geometry/props/monument-parts.js';

spreadFoot(new GeometryBuilder(), { wide: 3, top: 2.2, high: 0.8, sides: 8 }); // under a column with eight sides
buildThing(new GeometryBuilder(), 'monumentBase', { steps: { count: 3 }, name: { text: 'LIBERTY' }, words: null });
```

## What grows on each square of a wide farmland, in a byte or two

`softenFieldCoverage` of `geometry/towns/field-map.js`. The map of a farmed land as the ground's shader reads it, a few bytes to a square: what grows there, where a path runs.

```js
import { softenFieldCoverage } from 'roamwright/geometry/towns/field-map.js';

const map = new Uint8Array(4 * 64 * 64);
softenFieldCoverage(map, 64, 64); // the fields' edges no longer step from square to square
```

## What I add to a running world does not make it stutter

`createNewcomers` of `rendering/loading/newcomers.js`. Whatever joins a scene that is drawn already waits, unseen, until the card has linked what it is drawn with. A mesh with a new material that is drawn at once has its program linked in the middle of that frame, in the first picture that shows it, a mirror's too: some tenths of a second, for a large shader a whole one, in which the page stands still. Here it joins a few frames later instead, and no frame waits.

```js
import * as THREE from 'three';
import { createNewcomers } from 'roamwright/rendering/loading/newcomers.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';

const warmup = createShaderWarmup({ renderer, scene, camera }),
  newcomers = createNewcomers({
    root: scene,
    link: async those => {
      await Promise.all([warmup.compiledPaced(those, camera, scene), warmup.warmShadowPass(those)]);
    },
  });
scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())); // from now on at any time
newcomers.step(); // each frame, before anything is drawn
```

**Gives back:** `step`, once a frame before the first picture is drawn: sends for what has joined since and lets in what is ready. `waiting`: how many meshes are not seen yet. **Ends:** `dispose()`.

## What is left beside a wine press, or thrown out of a kitchen

`pressedFruit` of `geometry/props/pressed-fruit.js`. A low heap of fruit pressed for its juice: torn halves lying any way up in their pulp, thick in the middle and thin at the edges.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { pressedFruit } from 'roamwright/geometry/props/pressed-fruit.js';

pressedFruit(into, { random: mulberry32(41), shapes: createUnitShapes() });
```

## Where a small boat lies at a pier, and how she leaves it and comes back

`berthAt` of `motion/ships/pier-berths.js`. Berths along a harbour's piers for boats that sail by day (`createBoatSailing`): where each lies, bow out, and her passages: out past the pier's end in the morning, and in the evening in down the water beside the pier, round in a turn at its inner end, and alongside again.

```js
import { course } from 'roamwright/math/plane/ways.js';
import { berthAt, wayHomeTo, wayOutOf } from 'roamwright/motion/ships/pier-berths.js';

const berth = berthAt({ ex: 0, ez: 0, dir: 0 }, { inward: 7, off: 4.4 }), // a pier's end, and the way in along it
  out = wayOutOf(berth, course([[-80, 0], [-120, 30], [-90, 60]]), 10, 1),
  home = wayHomeTo(berth, -90, 20, 1, 0);
```

**Gives back:** Where she lies, bow out (a boat's bow is her -z); `at(out, off)` gives a point `out` metres out from the pier's end and `off` metres from it on her own side.

## Where scree and old snow lie on a mountain

`createMountainCover` of `geometry/land/mountain-cover.js`. Tells, from the finished heights, where broken rock lies on a mountain and how far a point is a hollow or a ridge, so that scree, old snow and bare rock lie where they would. Worker-safe.

```js
import { createMountainCover } from 'roamwright/geometry/land/mountain-cover.js';

const stride = 65; // points a side, 8 m apart: here a valley between two slopes
const heights = Float32Array.from({ length: stride * stride }, (_, k) => 5 * Math.abs((k % stride) - 32));
const coverAt = createMountainCover();
const { scree, hollow } = coverAt({ heights, spacing: 8, stride }, 32 * stride + 34, 5 / 8, 0); // near its foot, where the ground rises 5 in 8
```

**Gives back:** The reader.

## Where to stand many things by chance, or in rows, with the way between them kept free

`scatteredPlaces` of `geometry/ground/scattered-places.js`. Where many things stand on open ground: strewn over it by chance, round a middle or beside a way and thicker near it, or in the ragged rows of a town's plots. Each place has what chance gave it, so that the thing that stands there can be turned, sized or left out by it.

```js
import { asPlaces, griddedPlaces, roundPlaces, scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';

const road = x => 4 * Math.sin(x / 20);
for (const { x, z, turn, share } of scatteredPlaces({ count: 60, area: [-50, -40, 50, 40], but: (x, z) => Math.abs(z - road(x)) < 5 }))
  console.log('a stone', x, z, 'turned', turn, 'and', 0.5 + share, 'm large');
const thicket = scatteredPlaces({ count: 90, round: { from: 6, to: 40, towards: 0.4 }, tries: 12, but: (x, z) => x > 20 }); // the sea to the east
const woods = scatteredPlaces({ count: 200, beside: { line: [[0, 0], [40, 90], [30, 200]], from: 12, to: 55, towards: 0.3 } }); // to its right
const plots = griddedPlaces({ columns: 9, rows: 5, apart: [16, 14], loose: [2, 3], kept: 0.9 });
// round a middle, and as the `places` of one part in a recipe (docs/make-a-house.md)
const heads = asPlaces(roundPlaces({ count: 12, inner: 1.5, outer: 4 }), ({ share }) => ({ up: 0.1 * share }));
```

## Which kind of body a creature's name stands for

`familyOf` of `geometry/animals/creature-names.js`. The names of the engine's own creatures by their family, and which family a kind is of that a world told: all that has to be known of a creature before the body of its family is loaded (creature-families.js), so that a page with a horse has no fish in it.

```js
import { familyOf } from 'roamwright/geometry/animals/creature-names.js';

familyOf('hawk'); // 'bird'; null for a name that is nobody's
```

**Gives back:** `'canine'`, `'hoofed'`, `'bird'`, `'fish'`, `'insect'`, `'saurian'`, or `'limbed'` for one of parts; null if it comes from no body that is known.

## Windows with a furnished room behind each, for a town of today

`awakeAt` of `rendering/towns/city-glass.js`. The windows of a town of today: every pane shows a furnished room that has no geometry, with curtains or blinds of its own, and mirrors the sky over the houses opposite. By night some are alight. The panes come from `CityFaces` with a `ROOM` for a surface.

```js
import { awakeAt, cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const glassUniforms = cityGlassUniforms(cityUniforms(), texture), // the sky the panes mirror
  windows = createCityGlass(glassUniforms);
glassUniforms.uAwake.value = awakeAt(21.5); // how many rooms are alight at half past nine
```

**Gives back:** The share of rooms alight at home, then in offices, 0 to 1: homes fill towards evening and go to bed round midnight, offices empty as they do, but for who works late and who cleans; before the sun is up the first are at breakfast, and the offices fill after them. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## Winged monkeys, or an ape with a bat's wings

`primateFlierWork` of `rendering/animals/primate-flier.js`. The shape of an ape on the wing, for a swarm of them (`createSwarm`): its own light body hung under a bat's open wings, its arms drawn up and its legs trailing.

```js
import { createFlierShapes, createSwarm } from 'roamwright/rendering/animals/flier-swarm.js';
import { primateFlierWork } from 'roamwright/rendering/animals/primate-flier.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const shape = createFlierShapes({ build: () => atOnce(primateFlierWork({ breed: 'ape', h: 0.4 })) })('ape');
```

**Gives back:** The arrays, as `createFlierShapes` binds them.

## Winged riders set down in a street, one pair behind another

`columnWays` of `motion/animals/column-landing.js`. A column of fliers, two abreast, that comes in by one way and settles in the streets of a town: each flier's way down to its place for `createCompanyFlight`, and where its rider stands when he has got off.

```js
import { sidedWay } from 'roamwright/math/plane/sided-way.js';
import { createCompanyFlight } from 'roamwright/motion/animals/company-flight.js';
import { columnWays, dismounts } from 'roamwright/motion/animals/column-landing.js';

const street = sidedWay([[0, 0], [0, 200]], [0, 0]),
  ways = columnWays({ count: 12, lane: 2.5, skim: 18, route: [[0, -300, 14], [0, -20, 9]], rows: [{ street, pairs: 6, first: 30, gap: 7 }] }),
  flight = createCompanyFlight({ ways: ways.map((points, i) => ({ points, start: (i >> 1) * 0.3 })), out: [[0, 40, 40], [0, 34, 400]] }),
  onFoot = dismounts(flight, { count: 12, dismount: 0.7 });
```

**Gives back:** The ways, for `points`.

## Wings of skin for a dragon, a bat or a beast of my own, one pair or many

`wings` of `geometry/animals/creature-wings.js`. Wings of skin for a creature of parts (creature-parts.js): an arm with flesh on it, fingers grown out into struts, and sheets of leather between them and the flank. A beast has as many pairs as its recipe says; each beats after the one before it.

```js
import { trunk } from 'roamwright/geometry/animals/creature-parts.js';
import { createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';
import { wings } from 'roamwright/geometry/animals/creature-wings.js';

const shape = createCreatureShape();
const { shoulders } = trunk(shape, { high: 2 });
wings(shape, { at: shoulders.at, fits: shoulders, span: 14, fingers: 5 }); // a pair
```

## Wings, a visor or trim on somebody's helmet

`raisedVisor` of `geometry/people/helm-crests.js`. What stands on a helmet or belongs to one: a pair of ribbed wings at the temples, a visor raised over the brow, trim down the cheeks. Each is built onto the head of a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { helmWings, raisedVisor } from 'roamwright/geometry/people/helm-crests.js';

const { buildBody } = createFigureBuilder({
  worn(figure) {
    raisedVisor(figure, { colour: 0x695339, bright: 0xb29263 });
    helmWings(figure, { bright: 0xb29263, web: [0x8f724d, 0x695339] });
  },
});
const herald = buildBody({ garb: 'armor', helm: 1 }, 4, 0);
```

## Wood that takes the light and shows its grain

`createTimberMaterial` of `rendering/materials/timber-material.js`. A ship's timber as one ready material: the look of timber-surface.js on its own grain sheet, for a world that builds its ships with the ship kit and has no materials of its own to fit it into.

```js
import * as THREE from 'three';
import { SHIP_PRESETS, createShipKit, createShipMeshes, createTimberMaterial } from 'roamwright';

const scene = new THREE.Scene();
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true });
const glass = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x332211 });
const ships = createShipMeshes({ kit: createShipKit(), materials: { wood: createTimberMaterial(), cloth, glass } });
scene.add(ships.buildShip(SHIP_PRESETS.cog).group);
```

**Gives back:** The material; its `uTex` texture is its own. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## Wooden slats on a wall, a screen or a fence of slats, a lining of battens

`slatPanel` of `geometry/props/slat-parts.js`. Slats of wood in a row, on a wall, before a window or by themselves to part a room: narrow or broad, upright or lying.

```js
import { GeometryBuilder } from 'roamwright';
import { slatPanel } from 'roamwright/geometry/props/slat-parts.js';

slatPanel(new GeometryBuilder(), { wide: 4, high: 2.6, wood: 0xb07a45 }); // before a dark board, on the wall behind it
```

## Woods and meadows with ragged edges, that leave farms and hamlets free

`createLandGrowth` of `geometry/land/land-growth.js`. Where a land's woods and meadows lie: ellipses in its data, whose edges run in lobes and bays and thin out, and which are held back from where people live and farm. The colours of the ground and what is planted on it read the same cover, so trees stand on a wood's floor. Plain arithmetic over seeded noise, the same on a page and in a worker.

```js
import { createLandGrowth } from 'roamwright/geometry/land/land-growth.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const growth = createLandGrowth({ noise: createNoise(7).vnoise });
const wood = { x: 0, z: 0, rx: 400, rz: 260 };
growth.layOut({ hamlets: [{ x: 380, z: 0 }] });
growth.cover([wood], 120, 40); // 1 in the wood, 0 out of it
```

**Gives back:** `layOut` takes a land's data and holds growth back from what stands there; `cover` says how far a place lies in one of some zones, 0 to 1.

## Wreckage, leaves or bones that a whirlwind carries up

`createRisingCoils` of `rendering/effects/rising-coils.js`. What a whirlwind carries up: rings of things thrown together (`stickShower`, a heap of planks, fallen leaves), rising one after another through a column of dust, turning as they go and starting again at its foot. They may be of two shapes, the second taking over partway up: a load that is stripped as it rises.

```js
import { MeshLambertMaterial } from 'three';
import { mulberry32 } from 'roamwright';
import { stickShower } from 'roamwright/geometry/props/stick-shower.js';
import { createRisingCoils } from 'roamwright/rendering/effects/rising-coils.js';

const planks = stickShower(mulberry32(3), { colour: () => [0.3, 0.2, 0.1], size: [14, 6, 14] });
const coils = createRisingCoils({ parent: scene, shapes: [planks], material: new MeshLambertMaterial({ vertexColors: true }), high: 60 });
coils.update(12.5, 1); // each frame: the second, and how much of the column has filled
```

**Gives back:** `update` places them for the second `t`: `filled` is the share of the way up to which any are seen, 0 for none, and `bare` shows only the second shape. It allocates nothing.
