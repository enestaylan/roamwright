---
title: Parts
---

# Parts

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

What a whole is put together from: a hand, a garment, a wall, a floor, a wheel. Take one to make a kind of your own.

Level 2 of 6; made of: [Matter and motion](matter.md); goes into: [Wholes](whole.md). [All needs](README.md).

## A balustrade round a terrace or a roof, an urn, a stone bench, a garden pool with a fountain

`balustrade` of `geometry/towns/terrace-parts.js`. What a terrace, a stair head or a formal garden is furnished with in stone: a balustrade of turned balusters between newels, an urn with a clipped bush, a bench, a round basin with its fountain. Each stands on its joint, its front to +z, is built into a house's site (`houseKit.site`), and says what stops a walker. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { balustrade, gardenBasin, stoneBench, stoneUrn } from 'roamwright/geometry/towns/terrace-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { newels } = balustrade(into, { line: [[-6, 0], [-6, 5], [6, 5], [6, 0]] }); // round three sides of a terrace
for (const { at } of newels) stoneUrn(into, { at });
stoneBench(into, { ahead: 2, aside: 3, pair: true });
const { water } = gardenBasin(into, { ahead: 12, wide: 5, spout: 2.2 }); // where the world lays its water, `wide` across
```

## A bank for a road, a dismantled causeway, the rim of a crater, a pit on ground that is not cut

`earthBank` of `geometry/towns/earthwork-parts.js`. Earth that was dug, blown up or heaped, as parts that lie on a land's own ground: the bank of an old road, whole or broken into lengths, the rim of a crater, and the dark mouth of a hole where the ground itself is not cut.

```js
import { craterRim, earthBank, holeMouth } from 'roamwright/geometry/towns/earthwork-parts.js';

earthBank(into, { line: [[0, 0], [60, 20], [140, 10]], runs: [5, 9], gaps: [3, 6], groundAt });
craterRim(into, { wide: 7, groundAt });
holeMouth(into, { wide: 0.9, deep: 1.7, groundAt });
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
import { buildTool } from 'roamwright/geometry/props/tool-kinds.js';

const into = new GeometryBuilder();
const { belt } = beltWith(into, { colour: 0x33261a, pouch: { colour: 0x7a4a2a } });
buildTool(into, 'hammer', { at: belt.leftHung.at });
```

**Gives back:** The joints of each part by its name. **Shown by:** [scenes-tailor.js](../../examples/scenes-tailor.js).

## A bicycle, or a thin wheel with spokes for a light vehicle

`spokedWheel` of `geometry/vehicles/bicycle.js`. The parts of a bicycle: `spokedWheel`, a thin tyre with wires to its hub, and `cycleFrame`, the tubes, fork, bars, saddle and cranks between two of them. Worker-safe.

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

## A bone, a rib cage, a skeleton of my own

`ribcage` of `geometry/props/skeleton-parts.js`. Bones: a long bone, one from a point to another, a cage of ribs on its spine, hips, the bones of an arm or a leg as they lie, a fish's barbed spine. All lie on the ground, along x, the head to +x, as what is told of `skeleton` and `carcass` puts them together (remains-kinds.js).

```js
import { beastSkull } from 'roamwright/geometry/props/bone-parts.js';
import { ribcage } from 'roamwright/geometry/props/skeleton-parts.js';

const { neck } = ribcage(into, { long: 1.1, wide: 0.6, ribs: 12 });
beastSkull(into, { at: neck.at, long: 0.5, horns: 0.35 });
```

## A boot or a shoe that somebody took off or lost

`boot` of `geometry/props/boot-part.js`. A boot nobody is in: lost in the mud, stood by a bed, hung up to dry. It stands on its sole and is laid down by the row that puts it somewhere.

```js
import { GeometryBuilder } from 'roamwright';
import { boot } from 'roamwright/geometry/props/boot-part.js';

boot(new GeometryBuilder(), { high: 0.4, leather: 0x4a3a2c });
// in a list of things (buildGroup): { thing: 'boot', at: [0.12, 0.05, 0], roll: 1.4, left: true } has fallen over
```

## A boulder, a slab, a standing stone, or loose stones strewn, heaped or in a ring

`stone` of `geometry/props/rock-parts.js`. Loose rock to be had by the piece: one stone as large and as worn as it is told, and stones strewn, heaped or laid in a ring. What made a stone (`made`) gives it its shape: `broken`, `block`, `slab`, `field`, `boulder`, `river` or `wind`.

```js
import { stone, stones } from 'roamwright/geometry/props/rock-parts.js';

const { top } = stone(into, { wide: 1.6, high: 0.9, made: 'boulder', stone: 0x7c776d });
stone(into, { wide: 2.4, high: 6, deep: 2.2, made: 'block', wear: 0.5, relief: 0.08 }); // a standing stone, eaten by the weather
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

## A bracket on a wall, a lantern, a fire basket, a wick, or a flame that stands still, for a lamp of my own

`bracket` of `geometry/props/light-parts.js`. What lamps and lanterns are put together from: a bracket on a wall, a lantern's body, a basket for a fire and a wick. Splayed legs, chains, coals and torches are in `fire-parts.js`; bowls, shafts and cups are `vessel` (vessel-parts.js). What burns gives back the joint `flame`, where its fire is: `lamp` (geometry/rooms/room-flames.js) lights a room from there, and any other fire or light can stand on it.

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

## A broken rainbow, a shimmering sky, light in shards over a gate

`createBrokenBow` of `rendering/sky/broken-bow.js`. A rainbow in pieces: shards of coloured light in an arch across the sky, each faded at its edges and standing at a depth of its own, so that they part from each other as one walks by. It sways and breathes, slowly. One draw, no texture.

```js
import { createBrokenBow } from 'roamwright/rendering/sky/broken-bow.js';

const bow = createBrokenBow({ radius: 29, wide: 6 });
bow.mesh.position.set(0, 0, -71); // it faces +z, the middle of its arch at its foot
bow.update(12.5); // each frame, with the clock's seconds
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## A broken wall, a house without its roof, a broken column of my own

`brokenWall` of `geometry/props/ruin-parts.js`. What is left of a building: a wall laid in courses and broken down as far as it is told, the four walls of a house round its floor, a column snapped off, and the drums of one that fell. The wall is dressed stone, brick or mud by its `course`, `block` and colours.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { brokenColumn, brokenWall } from 'roamwright/geometry/props/ruin-parts.js';

brokenWall(into, { long: 8, high: 3.2, fallen: 0.5, openings: [[3, 4.4, 0, 2.2]] }); // a doorway 1.4 m wide, 3 m from its left end
brokenColumn(into, { at: standing(6, 0, 2), high: 2.6, wide: 0.9 });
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

## A camera for a film that says none

`openMaster` of `rendering/camera/open-master.js`. The camera of a film that tells none: it stands back far enough to have the whole cast in the picture, before the most of their faces, and drifts a little. The closer shots (`createSceneCoverage`) then cut in to whoever does something.

```js
import { openMaster } from 'roamwright/rendering/camera/open-master.js';

openMaster({ ann: { p: [-1, 0], face: [1, 0] }, bob: { p: [1, 0], face: [-1, 0] } }, 12);
// two rows of a film's camera: [second, x, y, z, lookX, lookY, lookZ]
```

**Gives back:** Two rows of a camera, metres from the film's place.

## A carved pillar

`incisedColumnArrays` of `geometry/towns/incised-column.js`. A round column of worked earth or soft stone with helical incisions cut round it (a burial post, a carved pillar, a twisted ritual shaft): one geometry, made once and drawn as many instances. The grooves are cut into the surface itself, the vertices of each sitting inside the column and their normals following its walls, so they catch the light as a cut does; the girth is irregular and a little swollen, the foot flared and darkened, and the top worn round or broken off. Plain typed arrays, worker-safe.

```js
import { incisedColumnArrays } from 'roamwright/geometry/towns/incised-column.js';
import { geometryOf } from 'roamwright/geometry/builder/builder.js';
const post = geometryOf(incisedColumnArrays({ height: 3.4, grooves: 3, seed: 7 }));
```

**Gives back:** `position`, `normal`, `color`, `index`.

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

## A change of the picture that nobody sees happen

`createUnseenMoment` of `rendering/picture/unseen-moment.js`. Tells the moments at which a picture may change without anybody seeing it change: while the lens turns fast, and at a cut.

```js
import { createUnseenMoment } from 'roamwright/rendering/picture/unseen-moment.js';

const isUnseen = createUnseenMoment({ camera });
if (isUnseen(performance.now())) drawMore(); // asked once a frame
```

**Gives back:** Asked once a frame with the frame's time in milliseconds; the first of several frames is never such a moment.

## A city's or a fort's wall with a sloping face, in bays and courses

`batteredWall` of `geometry/towns/battered-parts.js`. A wall whose outer face leans back as it goes up: the curtain of a city or a fort, a terrace, the foot of a tower. Its face is laid in courses of their own colors, between ribs of stone that part it into bays, so that its stains break at the joints and it does not look like one slab. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { batteredWall } from 'roamwright/geometry/towns/battered-parts.js';
import { battlement } from 'roamwright/geometry/towns/masonry-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { top, walk } = batteredWall(into, { long: 60, high: 11, deep: 14, leans: 4 });
battlement(into, { at: top.at, long: 60 }); // on its outer edge
console.log(walk.deep); // metres of walk behind it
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

## A curved sheet from a formula: a sail, a vault, a slide

`sampleSurface` of `geometry/shapes/sampled-surface.js`. Tessellate a parametric sheet into triangles with smooth normals for a geometry builder.

```js
import { GeometryBuilder } from 'roamwright';
import { sampleSurface } from 'roamwright/geometry/shapes/sampled-surface.js';

const ground = new GeometryBuilder();
sampleSurface(ground, 8, 8, (u, v) => [16 * u, 2 * Math.sin(u * Math.PI), 16 * v], [0.3, 0.5, 0.2]);
const parts = ground.parts(); // 128 triangles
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

## A dome on a tower, a gatepost or a rotunda; a dome of stained glass, from outside or within

`capDome` of `geometry/towns/dome-parts.js`. Domes as parts of a great building: a plain half sphere for a turret, a gatepost or a lantern, and one of leaded panes between broad ribs, seen from outside or, where it is over a hall, from within. (A dome laid in gores on its ring, whole or still building, is `domeRoof` of house-parts.js.) Worker-safe.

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

## A door, a gate or a shutter that opens and shuts on a cue

`createCalledDoor` of `motion/rooms/called-door.js`. A door that a script opens and shuts, with nobody's hand on it: the leaf of a house that lets in whom it chooses, a gate a guard has open in a film. It gathers way, slows before it is as far as it goes and comes to its frame softly, and a wide leaf goes more slowly than a narrow one, as every door of the engine's (`door-swing.js`). It is told by a share, so a cue needs no angle. Pure: it says how far the leaf stands open, and whoever drew it turns it.

```js
import { createCalledDoor } from 'roamwright/motion/rooms/called-door.js';

const door = createCalledDoor({ width: 1.2 }, angle => (hinge.rotation.y = angle));
door.open(); // on a cue; `door.open(0.4)` leaves it ajar, `door.open(0)` lets it fall to
door.tick(dt); // each frame
door.reset(); // shut at once, for a scene that starts again
```

**Gives back:** `open` says how far it is to stand open from then on, 0 to 1; `tick` moves it and answers whether it moved; `reset` shuts it at once.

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

## A fish, a roast bird or slices of meat for a table or a market's board

`fish` of `geometry/props/meal-parts.js`. What is cooked and served: a fish, a roast fowl, cut meat. Each lies on whatever it is put on, a dish, a grill or a board.

```js
import { GeometryBuilder } from 'roamwright';
import { fish, roastFowl } from 'roamwright/geometry/props/meal-parts.js';

const into = new GeometryBuilder();
fish(into, { long: 0.3, skin: 0x8a9298 });
roastFowl(into, {});
```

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

## A flint flake, a shard of glass or obsidian, a splinter of a broken blade

`flake` of `geometry/props/flake-part.js`. A flake broken off something hard and brittle, as a tool, a weapon or a find: its broken faces, its fresh edges and its point.

```js
import { GeometryBuilder } from 'roamwright';
import { flake } from 'roamwright/geometry/props/flake-part.js';

const { tip } = flake(new GeometryBuilder(), { long: 0.2, stone: 0x2c2f38, seed: 4 });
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

## A heap of rubbish in an alley, behind a kitchen or under a window

`refuseHeap` of `geometry/towns/refuse-parts.js`. What a street throws out: a heap of household rubbish under a wall, with what is still to be known in it. Boards off broken crates, rags, pots in pieces and the peelings of a kitchen lie over one another on a bed of trodden muck. A part of a recipe, as those of rough-parts.js, where `spoil` is earth and stones dug out of the ground. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { refuseHeap } from 'roamwright/geometry/towns/refuse-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
refuseHeap(into, { ahead: 2, wide: 3.4, deep: 2, high: 0.6, rags: 9, cloths: [0x6b5a48, 0x7d4a38] });
```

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

## A hole broken through a wall, with its bricks lying before it

`holeThrough` of `geometry/props/wall-hole.js`. Where something has gone through a wall: a hole with the broken ends of its courses, the dark behind it, and its bricks on the ground before it.

```js
import { GeometryBuilder } from 'roamwright';
import { holeThrough } from 'roamwright/geometry/props/wall-hole.js';

holeThrough(new GeometryBuilder(), { wide: 2.4, high: 2, brick: [0.5, 0.25, 0.3], stone: 0xb9ad98, fallen: 30 }); // a wall of blocks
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

## A horse's tail, a tassel or a plume of hair that hangs from something

`tassel` of `geometry/props/tassel-parts.js`. Hair and yarn that hang in a bunch: a horse's tail on a standard, a tassel on a curtain or a harness, a plume, a fly whisk.

```js
import { GeometryBuilder } from 'roamwright';
import { tassel } from 'roamwright/geometry/props/tassel-parts.js';

tassel(new GeometryBuilder(), { long: 0.7, thick: 0.07, hair: 0x2b211b }); // a horse's tail, tied at its root
```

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

## A lake, a sea or a stream to be drawn where it stands

`waterMesh` of `rendering/water/water-meshes.js`. Sheets and ribbons of water as meshes: on the layer of the waters, which mirrors leave out, drawn after the land and never moving.

```js
import { waterMesh } from 'roamwright/rendering/water/water-meshes.js';
import { waterPlane } from 'roamwright/rendering/water/water-material.js';

const lake = waterMesh(waterPlane(200, 120), material, { y: 4.5 });
```

**Gives back:** The mesh.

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

## A lid, a shelf, a board or a table's top of planks

`plankTop` of `geometry/props/plank-top.js`. Boards laid side by side: a table's top, a seat, a counter, a shelf, and the words every wooden part takes. A street's stalls are made with it, and a page's first load has it; legs, backs and arms are in `furniture-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { plankTop } from 'roamwright/geometry/props/plank-top.js';

plankTop(new GeometryBuilder(), { wide: 1.2, deep: 0.8, thick: 0.03, planks: 5, ends: true }); // the lid of a crate
```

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

## A long bridge or causeway of stone that climbs over an abyss, and a gate of two leaning piers under a lintel

`easedProfile` of `geometry/towns/causeway-parts.js`. A way of great stones over nothing: a bridge or a causeway of slabs that climbs and falls as its profile says, on masses of masonry that go down out of sight, with no parapet unless one is told; and a gate of two piers that lean together under one lintel. Both are parts of a recipe. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { easedProfile, leaningGate, slabWay } from 'roamwright/geometry/towns/causeway-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const points = [[0, 14], [-110, 20.5], [-210, 8.5]]; // so high, so far along it
slabWay(into, { points, wide: 7.7, piers: 24 });
leaningGate(into, { ahead: -210, up: 8.5, wide: 9, high: 7.8 });
console.log(easedProfile(points)(-55)); // the height underfoot, for whoever walks on it
```

**Gives back:** How high it is there.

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

`spreadMap` of `geometry/props/map-parts.js`. A map drawn on a hide or a sheet, spread over a table with its rivers, its roads and its towns in faded ink, and what holds its corners down.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { standing } from 'roamwright/geometry/props/craft.js';
import { spreadMap } from 'roamwright/geometry/props/map-parts.js';

const sheet = new GeometryBuilder();
spreadMap(sheet, { at: standing(0, 0.8, 0), wide: 1.5, deep: 0.86 });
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

## A mask, a bandage, a dressing or a padded cap that nobody wears yet

`faceMask` of `geometry/props/worn-parts.js`. What a head wears, made to lie, hang or be worn by itself: a mask with what is painted on it and where it is cracked, a strip of cloth wound round a brow, a padded cap sewn of gores. A person's own hat and mask are fitted to the head (`people/`); these are things, to be found on a table, at a belt or on a body that is not the engine's.

```js
import { GeometryBuilder } from 'roamwright';
import { dressing, faceMask, goredCap, woundBand } from 'roamwright/geometry/props/worn-parts.js';

const into = new GeometryBuilder();
faceMask(into, { color: 0xe4ddcf, marks: [{ points: [[0.6, 0], [0.66, -0.5]], wide: 0.09, color: 0xa31d19 }] }); // one red stroke on a cheek
goredCap(into, { gores: 12, cloth: 0xb03a4a, other: 0xd8b45a });
woundBand(into, { turns: 3, stain: 0x6a3a2c });
dressing(into, { towards: 0.7, stain: 0x7a6048 }); // under its turns, over one side of the face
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
import { geometryOf } from 'roamwright/geometry/builder/builder.js';

const head = new THREE.Mesh(geometryOf(creaturePart('wyvern', 'head')), creatureMaterial(true)); // true: a bare hide
```

**Gives back:** The material. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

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

## A narrow way split through rock, partly roofed, and a hewn wall across it

`rockCleft` of `geometry/land/rock-cleft.js`. A cleft split through rock: broken slabs shoulder to shoulder on both its sides, ledges along their foot, higher ones behind, and a stretch where slabs that lean together close over it; and a wall across it, faced with such slabs.

```js
import { stoneShape } from 'roamwright/geometry/stones/stones.js';
import { rockCleft } from 'roamwright/geometry/land/rock-cleft.js';

const slab = stoneShape('broken', { seed: 4 });
rockCleft(into, slab, { halfWidth: z => 3 + Math.sin(z * 0.2), from: -40, to: 20, roofed: z => z < -10, tones: [0x6a6867, 0x81776b] });
```

## A pack on someone's back or on the ground by a fire

`marchPack` of `geometry/props/pack-parts.js`. A soldier's or a traveller's pack: a soft sack that sags to its foot, drawn in under a flap that is buckled down before it, with straps to go over the shoulders behind and a pouch at each side it is told. A bedroll, a pan or a spade goes on its `top`, or at its `sides`.

```js
import { GeometryBuilder } from 'roamwright';
import { marchPack } from 'roamwright/geometry/props/pack-parts.js';

const leather = new GeometryBuilder();
const { top } = marchPack(leather, { wide: 0.4, high: 0.42, pouches: 'right' });
```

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

## A pilaster, a cornice or a beam seated in a cliff's face

`wallSeat` of `geometry/land/wall-seat.js`. Where a stone sits in a wall of the land: how far in the rock begins behind the length of a pilaster, a cornice or a beam's end, so that it goes into the wall all along and stands out of it evenly, however the wall leans and curves. `faceOpening` is for what is cut into it. Plain arithmetic.

```js
import { wallSeat } from 'roamwright/geometry/land/wall-seat.js';

const wall = (x, z) => Math.max(0, z * 5); // it climbs towards +z
const seat = wallSeat(wall, { x: 0, z: 0, nx: 0, nz: -1 }, { wide: 4, low: 5, high: 6 });
// seat.near and seat.far about 1.2, seat.bend 0: looked for every 0.4 m, the rock is 1.2 m in
```

**Gives back:** How many metres in from the foot the rock begins at the nearest and the farthest, measured at the stone's middle where it bends, and the radians it is turned by. None, where some of it has no wall behind it.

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

## A plank to go aboard a ship by, a cleated ramp, a few wooden steps

`gangplank` of `geometry/props/boarding-parts.js`. What one goes aboard by: a plank with cleats across it, from a quay up over a rail or from bank to bank, and a few steps knocked together of boards for the other side of the rail.

```js
import { boardSteps, gangplank } from 'roamwright/geometry/props/boarding-parts.js';

gangplank(into, { to: [0, 1.4, -3.3], wide: 0.8, cleats: 7 });
boardSteps(into, { high: 0.75, steps: 3 });
```

## A point so far along a street and so far to its side, with the height of the ground there

`sidedWay` of `math/plane/sided-way.js`. A street's middle line with the ground's height along it, asked for any point beside it: a lane's, a gutter's, a landing place to its right.

```js
import { sidedWay } from 'roamwright/math/plane/sided-way.js';

const street = sidedWay([[0, 0], [60, 0], [80, 30]], [2, 3.5, 3]);
street.at(20, 2.5); // [20, -2.5, 2.5]: 20 m along it, 2.5 m to its right, and the ground there
```

**Gives back:** `[u, v, height]` so many metres along it and `side` metres to the right of its way, u to the right of v as x is of y; past either end it runs on as its last leg does, at that end's height.

## A pool, a basin or a fountain's trough in a court or a garden

`kerbedPool` of `geometry/towns/basin-parts.js`. Water kept in a court: a pool with its kerb of dressed stone and its floor of glazed tiles. The water is a sheet of its own, for the page's own material lies on it: the joint `water` says where and how large (`addStillPool`, rendering/towns/ruins-fittings.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { kerbedPool } from 'roamwright/geometry/towns/basin-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { water } = kerbedPool(into, { wide: 3.7, deep: 5, high: 0.42, tile: [0x2f6f78, 0x3f8a86, 0xd8cfb4] });
console.log(water.wide, water.deep); // of the sheet to lay at water.at
```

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

## A prisoner's irons, or some of them

`shackles` of `geometry/people/shackles.js`. The irons a prisoner wears: a strap round the waist, cuffs on wrists and ankles, and a press that holds the jaw shut.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { shackles } from 'roamwright/geometry/people/shackles.js';

const into = new GeometryBuilder();
shackles(into, { ankles: false, iron: 0x7a4a2c }); // on a person at rest
```

## A puddle, or something spilt on the ground

`puddle` of `geometry/props/puddle-parts.js`. Something wet that lies on the ground: rain in a hollow, spilt oil, blood, what thaws out of a carcass. Its edge is ragged and it stands no higher than a finger.

```js
import { GeometryBuilder } from 'roamwright';
import { puddle } from 'roamwright/geometry/props/puddle-parts.js';

const into = { cloth: new GeometryBuilder() };
puddle(into, { wide: 2.4, deep: 1.5, wet: 0x1f1714, rim: 0x3a2a20 });
```

## A quay, a stone jetty with bollards, a river bank with a walk on piles, a town's stone bridge

`quayFront` of `geometry/towns/waterside-parts.js`. The stonework along a harbour or a river in a town, as parts: a quay's front with its coping and fenders, a jetty with mooring posts, a bank built up in brick with a walk of planks on piles before it, a bridge of one flat arch. Each has its joint on what people walk on and goes down from there into the water, its front to +z, and is built into a house's site (`houseKit.site`). A whole harbour from a line of data is `createHarbourKit` (harbour-kit.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { embankment, flatBridge, quayFront, stoneJetty } from 'roamwright/geometry/towns/waterside-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
quayFront(into, { long: 60, open: [[26, 34]] }); // no facing where the jetty meets it
stoneJetty(into, { long: 40, wide: 7 });
flatBridge(into, { aside: -55, ahead: 14, turn: Math.PI / 2, long: 28, span: 20 });
embankment(into, { line: [[-60, 0], [-50, 1], [-40, 0], [-30, 0]] });
```

## A rack for arms or cloaks against a wall, a post to strike at

`armsFrame` of `geometry/props/arms-parts.js`. What an armoury and a practice yard are put together from: a frame with rails and pegs against a wall and a post to strike at. What hangs on the pegs is `hungTool` (hung-tools.js).

```js
import { armsFrame, practicePost } from 'roamwright/geometry/props/arms-parts.js';
import { standing } from 'roamwright/geometry/props/craft.js';

armsFrame(into, { wide: 2.4, count: 6 });
practicePost(into, { at: standing(4, 0, 0) });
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

## A round tower of stone that is seen from close by, or climbed past

`coursedTower` of `geometry/towns/coursed-tower.js`. A round tower laid block by block, for one that is seen from near: courses of dressed stone on a dark core, drawing in as they rise, some of them weathered back; string courses, slits winding up it, corbels under its head, a parapet, and a low dome inside that. `roundTower` (masonry-parts.js) is the same from afar, smooth and far lighter. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coursedTower } from 'roamwright/geometry/towns/coursed-tower.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { top } = coursedTower(into, { wide: 6.6, high: 27, strings: [0.33, 0.67], slits: 7, dome: 2.4, stone: 0xcfc3a4 });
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

## A rubbish tip, a broken wheel, a path of flagstones, a kerb round a lawn, a street's cobbles or a burial mound beside a house

`kerbStones` of `geometry/towns/rough-parts.js`. What lies about where nobody clears up, and what has stood too long: spoil tipped over a hollow, the wheel of a broken cart, stones laid for a path or round a lawn, a street's cobbles, a mound of clay over a grave, a dead tree's limbs. Each is a part of a recipe, and those that lie on the ground follow it. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { cartWheel, flagPath, graveMound, kerbStones, spoil } from 'roamwright/geometry/towns/rough-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
spoil(into, { wide: 9, deep: 7, count: 60, onGround: true });
cartWheel(into, { aside: 2, up: 0.2, wide: 1.1, spokes: 9 });
flagPath(into, { points: [[0, 4], [1, 9], [4, 12]], wide: 1.6 });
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

## A scorpion near the camera that walks and stings

`createScorpionActing` of `motion/acting/scorpion-acting.js`. A scorpion on its own skeleton (rendering/animals/scorpion-figure.js), or two locked together, as one of a film's cast: its legs step as far as it has gone, and in the pose `strike` its tail comes over.

```js
import { createScorpionActing } from 'roamwright/motion/acting/scorpion-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { scorpion: createScorpionActing() } });
```

**Gives back:** `motion`, `place`.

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

## A sheet of cloth the wind has torn loose

`createLooseCloth` of `rendering/props/loose-cloth.js`. A sheet of cloth torn loose and carried by the wind: a tent off its pegs, a sail out of its bolt-ropes, a shawl. It bellies out and ripples, trailing what is left of its cords.

```js
import { createLooseCloth } from 'roamwright/rendering/props/loose-cloth.js';

const { group, update } = createLooseCloth({ wide: 3.4, high: 2.6, color: 0xa8926c });
scene.add(group);
update(1 / 60);
```

**Gives back:** Its group, and what moves it: called each frame with the seconds since the last.

## A shield, to lean, lie or hang by itself

`shield` of `geometry/props/shield-parts.js`. A shield by itself, to lean on a wall, lie on a table or hang in a hall: a board, round, oblong or drawn out to a point, bent a little about the arm behind it, in one colour or in the fields of a device, with its rim, its boss and the grip and strap at its back.

```js
import { GeometryBuilder } from 'roamwright';
import { shield } from 'roamwright/geometry/props/shield-parts.js';

const into = new GeometryBuilder();
shield(into, { wide: 0.85, fields: [0x7a2f26, 0xc9b98a], leans: 0.25 }); // round, in halves, leaning on what is behind it
shield(into, { wide: 0.6, high: 1.05, shape: 'kite' });
```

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

## A shrouded body, a bundle, a bedroll, a cloth over something

`boundCloth` of `geometry/props/bound-cloth.js`. Cloth round something: a dead man in his shroud, a bundle tied at its neck, a bedroll in its straps, and a cover thrown over whatever stands under it: a tarpaulin over goods, a pall over a bier.

```js
import { boundCloth, cover } from 'roamwright/geometry/props/bound-cloth.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

boundCloth(into, { shape: 'shroud', long: 1.8 });
const { lid } = buildThing(into, 'chest');
cover(into, { at: lid.top.at, fits: lid.top, hangs: 0.4, cloth: 0x2b2a33 });
```

## A skeletal spiral stair of bronze or iron, or a narrow winding stair of planks

`windingStair` of `geometry/towns/winding-stair.js`. An open stair of metal or wood that winds round a newel in the middle of a room or up the inside of a tower, seen through from every side: treads fanned round the newel, a post at the outer end of each and a rail that climbs with them. A stair of stone that fills its shaft is `spiralStair` of a room (geometry/rooms/room-stairs.js).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { windingStair } from 'roamwright/geometry/towns/winding-stair.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
windingStair(into, { up: 0.1, high: 13, turns: 3.6, metal: 0xad8f6f }); // it hangs from the vault, its foot off the floor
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

const houses = createHouseKit({ shapes: createUnitShapes() }),
  hill = (x, z) => Math.max(0, 9 - Math.hypot(x, z) * 0.4), // metres over the building's own ground
  into = houses.site({ ...houses.kitNew(), groundAt: hill }, { seed: 3 });
hillStair(into, { onGround: true, points: [[20, 4], [10, 9], [4, 2]], parapet: 0.6 });
const round = Array.from({ length: 48 }, (_, i) => [Math.sin(i / 7.64) * 13, Math.cos(i / 7.64) * 13]);
benchedPath(into, { onGround: true, points: round, closed: true, gaps: [[12, 7, 4]] });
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

## A swarm that settles, rises and follows in a film

`createSwarmActing` of `motion/acting/swarm-acting.js`. A swarm of small fliers as one of a film's cast: one actor is the whole swarm (rendering/animals/swarm-actor.js), which goes where the actor is sent. It is on the wing, or, of a kind that settles, down on its places until it is sent or told to `fly`.

```js
import { createSwarmActing } from 'roamwright/motion/acting/swarm-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { wasps: createSwarmActing({ settles: () => true }) } });
```

**Gives back:** `motion`, `place`.

## A tanner's, a dyer's or a lime burner's pit, or a kerbed pool

`soakingPit` of `geometry/towns/pit-parts.js`. A pit let into the ground and kerbed with stones, full of water, bark liquor, lime or dye, a pole left in it: a tanner's or a dyer's yard is a few of them in a row. Built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { soakingPit } from 'roamwright/geometry/towns/pit-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
soakingPit(houses.site(houses.kitNew(), { seed: 2 }), { row: 3, gap: 5, liquor: 0x4c2e1d });
```

## A tear in the sky, a wound between worlds, a rent that opens in the air

`createSkyRent` of `rendering/sky/sky-rent.js`. A rent torn in the sky, or in the air of a room: a ragged hole into some other place. Its lips are shreds that glow and thin out into the air round it, light winds about it as cloud does about a storm's eye, and what lies behind stands back in layers, so that the hole has a depth as one walks past. All of it drifts, slowly and for ever. One draw, no texture.

```js
import { createSkyRent } from 'roamwright/rendering/sky/sky-rent.js';

const rent = createSkyRent({ width: 210, height: 100, edge: [0.45, 0.8, 0.2], ragged: 0.4 });
rent.mesh.position.set(0, 180, -400); // it faces +z
rent.update(12.5); // each frame, with the clock's seconds
rent.update(13, 0.5); // half torn open
```

**Gives back:** `update` sets it to a moment; `open` (0 shut, 1 whole) lets it tear open or heal. **Ends:** `dispose()`.

## A temple, a palace or a great hall: walls with bands, pillars, steps before the door

`wallMass` of `geometry/towns/stonework-parts.js`. The stonework of a great building: a mass of wall with its bands, the four walls of a house one can walk into, a drum with its bands, a pillar, a flight of steps before a door, a wall round a yard with its piers. Single stones, laid or fallen, are in block-parts.js. They are few large shapes, for palaces, temples and halls that are seen from all over a town, and stand among the house's own parts (house-parts.js) in one recipe. Each stands upright on its joint, its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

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

## A thing with a broad foot on a slope

`lieOnGround` of `geometry/land/ground-lie.js`. How a thing with a broad foot lies on uneven ground: a waggon, a siege engine or a beached boat rests on the slope under all of it, not on the height at its middle. Plain arithmetic, for a page, a worker or Node.

```js
import { lieOnGround } from 'roamwright/geometry/land/ground-lie.js';

const hillside = (x, z) => 0.2 * x;
const { y, tip, roll } = lieOnGround(hillside, 10, 0, 0, { wide: 2.4, deep: 4.6 });
// y 2, tip 0, roll 0.197: level along its length, tipped with the hill across it
```

**Gives back:** The ground's height under its middle, metres; its tip about its own x and its roll about its own z, radians, in the order `TRS` takes them.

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

## A trunk, a neck, a head, legs or a tail, for a beast of my own

`trunk` of `geometry/animals/creature-parts.js`. What a creature's body is put together from: a trunk, a neck, a head, legs, a tail. Each is told in plain words and metres, writes its bones and its flesh into a creature's shape (creature-shape.js), and gives back the places where others stand on it. What lies on the skin (horns, hooves, a mane, a coat) is in creature-wear.js.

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

## A value that follows keys in time, easing from one to the next

`easedKeys` of `math/numbers/eased-keys.js`. What a row of keys says at a moment: each key is a time and as many numbers as one likes, and between two keys every number goes over smoothly, at rest at both. The way of a thing through a film, a light that rises, a door that opens and shuts.

```js
import { easedKeys } from 'roamwright/math/numbers/eased-keys.js';

const WAY = [[0, 0, -20], [4, 0, 2], [9, 30, 2]]; // seconds, x, y
const at = [0, 0];
easedKeys(WAY, 2, at); // at is now [0, -9]
```

**Gives back:** `out`.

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

## An engine of war of my own

`mangonelFrame` of `geometry/machines/siege-parts.js`. What the engines of a siege are made of: the frames of a trebuchet and a mangonel, the arm, the sling and the shot they throw, a great bow's stand, stock and arms, a tower that is rolled to a wall, a ram's house and its log. All face +z, where they throw and strike. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { mangonelFrame, throwingArm } from 'roamwright/geometry/machines/siege-parts.js';

const camp = new GeometryBuilder();
const { skein } = mangonelFrame(camp, { long: 3.2, wide: 1.2 });
throwingArm(camp, { at: skein.at, fits: skein, cup: true });
```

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

## An ornament to crown a back, a gate or a chest with, or bands of metal round its posts; a badge, a token or a brooch like a wheel

`sunburst` of `geometry/props/ornament-parts.js`. What only pleases the eye: a sunburst, rays round a disc over a rail, to crown a chair's back, a gate or a chest; metal bands round its posts; and a small wheel of metal, a token, a badge or a brooch.

```js
import { sunburst, wheelToken } from 'roamwright/geometry/props/ornament-parts.js';

sunburst(into, { wide: 1.4, reach: 0.5, heart: 0x4f8a79 }); // or a row of a recipe: { part: sunburst, on: 'back.crest' }
wheelToken(into, { wide: 0.11, spokes: 6 }); // it lies flat
```

## An ox or a sheep that grazes, tosses its horns, goes down and dies in a film

`createCattleActing` of `motion/acting/cattle-acting.js`. An ox, a sheep, a goat (rendering/animals/animal-cattle-figure.js `buildCattleFigure`) as one of a film's cast. It walks and grazes of itself, and takes a person's poses in its own way: `search`, its head down at the grass; `strike`, its head flung up as at a blow it gives with its horns; `crawl`, its hindquarters down, dragged by the rest; `kneel`, its forelegs gone too, down on its brisket; `dead`, over on its side.

```js
import { createCattleActing } from 'roamwright/motion/acting/cattle-acting.js';
import { createFigurePose } from 'roamwright/motion/people/figure-pose.js';

const { poseActor } = createFigurePose({ creatures: { ox: createCattleActing({ ground: (x, z) => 0 }) } });
```

**Gives back:** `bearing`, `place`.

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

## Barnacles on a beast, a hull or a rock

`barnacle` of `geometry/animals/barnacles.js`. Barnacles: small craters of pale plates grown on whatever lives or lies in the sea, singly or in clusters.

```js
import { barnacle } from 'roamwright/geometry/animals/barnacles.js';
import { HideBuilder } from 'roamwright/geometry/animals/hide-builder.js';

const builder = new HideBuilder();
barnacle(builder, { at: [0, 1, 0], out: [0, 1, 0], size: 0.05, colour: 0x9c9886 });
```

## Beasts or soldiers lying where they fell at the foot of a cliff

`fallenDrift` of `geometry/land/fallen-drift.js`. Where bodies come to lie that fell or were driven down a cliff: in a long drift along its foot, heaped against the rock and thinning out over the flat. None stays on ground too steep for it: it comes down to where a body will lie, and lies along the slope there.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { fallenDrift } from 'roamwright/geometry/land/fallen-drift.js';

const lying = [...fallenDrift({ count: 40, x: [-12, -4], z: [-24, 24], groundAt, random: mulberry32(9) })];
```

**Gives back:** Where each lies, for a shape that lies on its side with its lowest point at the origin. One at a time, so that whoever lays them may draw what else each is like from the same numbers.

## Bones lying about over an open ground

`strewBones` of `geometry/props/bone-field.js`. Bones lying loose over ground where many have died or been eaten: a battlefield years after, a beast's lair, the floor under a tower. Long bones and skulls, each of a shade of its own; near or far they are one drawn batch. (A few bones on a floor are the kind `strewnBones`; a heap is `emberBoneHeap` or `ashBoneMound`, geometry/props/remains.js.)

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { strewBones } from 'roamwright/geometry/props/bone-field.js';

strewBones(into, createUnitShapes(), { x: 0, z: 0, outer: 20, count: 300, groundAt, random: mulberry32(7) });
```

## Books on a shelf of my own, a scroll, papers, a bunch of feathers

`bookRow` of `geometry/props/book-parts.js`. What is written and read: books shut, open and in a row, scrolls, papers and quills. Each lies or stands at its joint, its front to +z.

```js
import { bookRow, quills } from 'roamwright/geometry/props/book-parts.js';

quills(into, { count: 3, long: 0.3, feather: 0x1c1c24 }); // a crow's
bookRow(into, { wide: 0.8 });
```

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

## Carved pieces for armies on a map, or pawns of a game of war

`carvedPawn` of `geometry/props/map-pawns.js`. The carved pieces that stand for armies on a commander's map table: a foot regiment, a body of horse with a horse's head and neck, and a commander, each turned and carved on a moulded plinth.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { carvedPawn } from 'roamwright/geometry/props/map-pawns.js';

const pieces = new GeometryBuilder();
carvedPawn(pieces, { origin: [0, 0.8, 0], kind: 'cavalry', height: 0.165, color: [0.24, 0.07, 0.05], yaw: 0.2 });
```

## Carved writing, a painted sign, a scrawl or moss on a wall

`signRows` of `geometry/towns/wall-marks.js`. What is cut, scratched or painted on a wall: rows of signs that nobody can read any more, a drawing told as its strokes, the print of a hand; and the moss that grows there. Each lies on a wall's face, its front to +z, and is a thin layer of flat strokes. It is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
import { handPrint, mossPatches, signRows, wallDrawing } from 'roamwright/geometry/towns/wall-marks.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { front } = wallMass(into, { wide: 3, deep: 0.6, high: 2 });
signRows(into, { at: front.at, up: 1.1, columns: 9, rows: 3 });
const boat = [[[-0.5, 0.2], [-0.3, 0], [0.3, 0], [0.5, 0.2]], [[0, 0], [0, 0.7]]]; // a hull and its mast
wallDrawing(into, { at: front.at, up: 0.2, lines: boat, color: 0x7a2c1e });
handPrint(into, { at: front.at, aside: 1.2, up: 0.9 });
mossPatches(into, { at: front.at, fits: front, high: 2, count: 5 });
mossPatches(into, { aside: 6, ahead: 2, round: 2, wide: 12.5, high: 7, count: 20 }); // all round a tower of 2 m
```

## Cast-off shackles, leg irons on the floor of a cell or a slave pen

`looseIrons` of `geometry/props/irons-part.js`. Irons nobody wears: two cuffs and the chain between them, where they were struck off and thrown down. For those on a body see `shackles` (geometry/people/shackles.js), for a chain by itself `linkedChain` (geometry/shapes/chain-links.js).

```js
import { GeometryBuilder } from 'roamwright';
import { looseIrons } from 'roamwright/geometry/props/irons-part.js';

looseIrons(new GeometryBuilder(), { open: 0.9 }); // leg irons as they fell; { cuff: 0.066, links: 5 } for a wrist's
```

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

## Coins, blades, crowns, polished stone, coals

`createShinyMaterial` of `rendering/materials/bright-materials.js`. The two materials of what is not dull: one that takes the light as metal, polished stone or something wet does, by the name of its look, and one that no light changes, for coals, a light in ice, or a shadow that goes by itself. Both take the colours of the builders' corners.

```js
import { createShinyMaterial, createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';

const coins = createShinyMaterial('struck'),
  embers = createUnlitMaterial(),
  shadow = createUnlitMaterial({ opacity: 0.24 }),
  threads = createUnlitMaterial({ color: 0xdde6f6, opacity: 0.4, both: true });
```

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

## Doors, windows, lamps, a driver's box and a roof rail for a coach of my own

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

## Embers or stones for eyes

`eyeEmbers` of `geometry/people/eye-embers.js`. Lights in the sockets of a dried face or a bare skull, instead of eyes: embers, stones, candle flames. Built onto a figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).

```js
import { eyeEmbers } from 'roamwright/geometry/people/eye-embers.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';

const { buildBody } = createFigureBuilder({ worn: figure => eyeEmbers(figure, { colour: 0x9fd6ff }) });
const wight = buildBody({ skull: 1, garb: 'robe' }, 9, 0);
```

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

## Fog or blown snow that closes round a place

`createMistWalls` of `rendering/effects/mist-wall.js`. Walls of mist round whoever stands within them: a whiteout, a fog called up at sea, the edge of what a dream shows. Each is a ring of torn vapour, the nearest the thinnest, so that what comes through them fades in; they thin towards the foot or towards the head, and leave no hard line on water or against the sky.

```js
import { createMistWalls } from 'roamwright/rendering/effects/mist-wall.js';

scene.add(createMistWalls({ high: 18, head: 6, rings: [{ radius: 32, opacity: 0.96 }, { radius: 15, opacity: 0.42 }] }));
```

**Gives back:** Seen from within only. It writes no depth.

## Footprints in dust, ash or snow; grit and cinders over a plain; the broken edge of a hole

`strewGrit` of `geometry/land/ground-litter.js`. What lies loose on open ground, laid piece by piece on whatever shape the ground has: the prints of those who walked over it, grit and cinders, and the broken slabs round the lip of a hole. Each is given to a sink with `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`), which draw thousands of them as one.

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

## Grass and flowers on a mound, a roof or a plot, and the nest of ants; a heap of mud that slumps

`sward` of `geometry/props/ground-parts.js`. What grows and is thrown up on open ground: tufts of grass with flowers among them, over a mound or on the level, the nest of a colony of ants with its runs, and a heap of wet earth.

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

## Light winding in the faces of a crystal, a gate or a gem as large as a house

`createFacetLights` of `rendering/light/facet-light.js`. Light that moves in cut crystal: on each facet it winds down into a dark hole, in bands of every colour, as if one looked along a shaft inside the stone. All facets are one shape, each in a tint of its own. One draw, no texture; it needs no lamp.

```js
import { createFacetLights } from 'roamwright/rendering/light/facet-light.js';

const cut = createFacetLights({ wide: 2.8, high: 5.2, round: { count: 12, out: 5.6 }, tints: [[0.55, 0.83, 0.92], [0.87, 0.49, 0.29]] });
cut.mesh.position.set(0, 2.6, 0); // the middle of the crystal
```

**Gives back:** `mesh`, `dispose`. **Ends:** `dispose()`.

## Many riders on their mounts in one draw, seated, rising and getting down

`createMountedCompany` of `rendering/people/mounted-stances.js`. A company in the saddle, drawn as one: every rider of the same look, seated astride with his soles where the stirrups are, rising as the mount comes down, standing on a slope with one knee more bent than the other, and tucked for the leap off. Each stance is a figure fixed in it (posed-figure.js), and the draw goes from one to the next by how much of each it is told. The one rider the lens is close to may be a mesh of his own, finely made.

```js
import { createMountedCompany, SADDLE } from 'roamwright/rendering/people/mounted-stances.js';

export function ridersOf(buildBody, look) {
  const { mesh } = createMountedCompany({
    ...{ count: 12, look, seed: 3, buildBody, saddle: { ...SADDLE, hip: 1.1 } },
    seated: { bow: 0.3, arms: -0.6, fore: -0.5 },
    stances: [{ reach: [0.3, 0.3], bow: 0.1, arms: 0.1, fore: -0.7 }], // up in the stirrups
  });
  mesh.setMorphAt(0, { morphTargetInfluences: [0.5] }); // the first half risen
  return mesh; // its instances are set as any other's
}
```

**Gives back:** Neither is culled by its bounds; `close` is set by its own matrix.

## Many things set out in a row, strewn, heaped or stacked

`spread` of `geometry/props/spread.js`. Sets things out where there is room for them: in a row on a shelf, strewn over a table, heaped in a bowl, in courses in a hold.

```js
import { GeometryBuilder } from 'roamwright';
import { spread } from 'roamwright/geometry/props/spread.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';

const shelf = new GeometryBuilder();
spread(shelf, { things: [THINGS.jug, THINGS.cup], lay: 'row', wide: 1.4, deep: 0.3, gone: [2] }); // somebody has the third
```

## Meat for many, cooked over an open fire

`spitRoast` of `geometry/props/spit-roast.js`. A beast roasting whole on a spit: two forked uprights, the skewer laid across them, and the carcass on it. Stand it over a hearth (`stoneRing`, `hearthRing`) with a fire's coals under it.

```js
import { spitRoast } from 'roamwright/geometry/props/spit-roast.js';

spitRoast(into, { x: -2.8, z: -1.6, shapes: createUnitShapes() });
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
import { CROWD_BONES, CROWD_POSE_WIDTH, crowdRig } from 'roamwright/rendering/people/crowd-rig.js';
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

## One picture of many trees from every side, for woods far off

`createTreeImpostorAtlas` of `rendering/batches/tree-impostor-atlas.js`. The pictures far trees are drawn from: each tree of a list seen from eight sides, side by side in one texture that keeps the leaves' cover as it grows small.

```js
import * as THREE from 'three';
import { createTreeImpostorAtlas } from 'roamwright/rendering/batches/tree-impostor-atlas.js';

const atlas = createTreeImpostorAtlas([new THREE.ConeGeometry(1.4, 6)]); // a row to each tree given; `atlas.dispose()` frees it
```

**Gives back:** Baked impostor atlas `{ texture, speciesTexture, mipmaps, width, height, tileSize, headings, columns, rowsPerColumn, species, dispose }`.

## Paint, tattoos or a pattern on the skin of a body

`mixSkin` of `geometry/people/skin-paint.js`. Colour laid on the bare skin of a body that is built already: a paler front, the grain of bark, coils drawn round the arms, hands of another stuff. It goes into the colours of the points, so it costs a frame nothing, and it is as fine as the points are; what must be fine near by is a pattern of the skin's own material (skin-pattern-tags.js).

```js
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { frontShare, mixSkin } from 'roamwright/geometry/people/skin-paint.js';

const { buildBody } = createFigureBuilder({ finish: parts => mixSkin(parts, 0xd8c38e, frontShare({ breadth: 1 })) });
const swimmer = buildBody({ bare: 1, skin: 0x2f4a78 }, 3, 0);
```

## People with four arms, or six

`growArms` of `geometry/people/more-arms.js`. Further pairs of arms, for a people whose row says at which heights its `shoulders` are: [1.43, 1.2] is somebody with four arms. Each pair is the person's own arms once more, with their skin, their sleeves and their hands, on bones of its own.

```js
import { BONES } from 'roamwright/geometry/bodies/figure-bones.js';
import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
import { growArms } from 'roamwright/geometry/people/more-arms.js';

const built = createFigureBuilder().buildBody({ garb: 'tunic' }, 7, 1);
growArms(built, [1.43, 1.24], { bends: { left: -1, right: -1, bones: BONES }, fingers: 4 }); // the first height is that of the arms it has
```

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

**Gives back:** `start()`, `settle()`, `rest()` after a resize; `timing` for `createFrameLoop`; `getName()`, `getLevel()` with its figures, and `levelNow()`, which names a ladder's too; `suggestedQuality()`, `chosenQuality()`, `chooseQuality(name | null)` and `reducedNow()`, for `qualitySetting`; `cardTime()`; `hold(who, held)`; `store`.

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

## Roots, boughs or withies in a shape of my own; threads or webs slung between branches

`bentLimbs` of `geometry/props/line-parts.js`. What is told by its lines alone: roots, withies or boughs that have grown or were bent into a shape of one's own; and fine strands slung from place to place, spiders' threads, gossamer, blown fleece.

```js
import { GeometryBuilder } from 'roamwright';
import { bentLimbs, slungThreads } from 'roamwright/geometry/props/line-parts.js';

bentLimbs(new GeometryBuilder(), { limbs: [{ points: [[0, 0, 0], [0.1, 0.9, 0], [0.6, 1.4, 0]], thick: 0.12 }], bark: 0x382b22 });
slungThreads(new GeometryBuilder(), { points: [[0, 2, 0], [3, 2.4, 1], [6, 2.1, 0]], strands: 3 });
```

## Rows of windows, a gate of two leaves, a balcony or barred shutters on a wall

`windowRows` of `geometry/towns/front-parts.js`. What stands on the front of a great building: rows of windows, a ring of stones over an arch, a door of one or two strapped leaves between its jambs, a fanlight, a balcony, barred shutters, a round of rings for a sign, a board hung out over the street. Each lies on a wall's face (`wallMass`, `boxWall`), its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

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

## Sea shells, on a beach, an altar or a sill

`fanShell` of `geometry/props/shell-parts.js`. What a shore gives and people carry off: a fan shell with its ribs.

```js
import { GeometryBuilder } from 'roamwright';
import { fanShell } from 'roamwright/geometry/props/shell-parts.js';

fanShell(new GeometryBuilder(), { wide: 0.14, ribs: 7 });
```

## Seats, a dashboard and a steering wheel, or the inside of a bus

`carSeats` of `geometry/vehicles/vehicle-inside.js`. What is seen through the windows of a vehicle of today, as parts on the `inside` of a body or a chassis: `carSeats`, with the dashboard and the wheel, `doorCards`, and `busRoom` with rows of seats, poles and lamps. They are drawn near by only, but tell at every distance where people sit (their joints `seats`, the driver's first), and `rendering/vehicles/vehicle-riders.js` seats them there. Worker-safe.

```js
import { carSeats } from 'roamwright/geometry/vehicles/vehicle-inside.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { seats } = carSeats(into, { hip: 0.5, front: 1.6, rear: 2.5, dash: 1.1 }); // metres behind the nose
```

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

## Something to hold that is neither a tool nor a weapon

`tankard` of `geometry/props/held-parts.js`. Parts of what is held that is neither haft nor blade: a pipe's bowl, a tankard, a tray, a book, tongs, a throwing star's points, a grapnel and its line. In the frame of the hand, as tool-parts.js says.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { tankard } from 'roamwright/geometry/props/held-parts.js';

const into = new GeometryBuilder();
tankard(into, { pewter: 0x9a8a6a });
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

## Stones that rain out of the sky, slowly and without end

`createFallingStones` of `rendering/effects/falling-stones.js`. Broken stone that keeps falling out of the sky: a world breaking up, a mountain's rain of rock, what a great wind has let go of. Each stone comes from somewhere in a mouth above, turns as it falls at a pace of its own, and begins again at the top once it is down. Wide apart and slow it seems to float, as things do that are very far off and very large.

```js
import { createFallingStones } from 'roamwright/rendering/effects/falling-stones.js';

const fall = createFallingStones({ count: 120, mouth: [90, 30], spread: [180, 60], height: 190, least: 1, most: 6 });
fall.group.position.set(0, 0, -400); // its middle on the ground
fall.update(12.5); // each frame, with the clock's seconds
```

**Gives back:** `group`, `update`, `dispose`. **Ends:** `dispose()`.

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

`ridgeCanvas` of `geometry/props/tent-parts.js`. What a tent is made from: canvas over a ridge pole, sagging in catenaries between the poles, with stitched seams, a doorway with its flaps tied back, and guy ropes to pegs.

```js
import { ridgeCanvas } from 'roamwright/geometry/props/tent-parts.js';

ridgeCanvas(into, { wide: 1.6, long: 2.4, high: 1.3, eaves: 0.3, door: 1.05, canvas: 0xd8d2c0 }); // low and pale, for one
```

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
import { buildTool } from 'roamwright/geometry/props/tool-kinds.js';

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

## The great gate of a palace or a hall, with its fanlight and arch

`greatGate` of `geometry/towns/gate-parts.js`. The gate of a palace, a college or a bank as one part: two tall leaves bound with metal, jambs with their heads, a glazed fanlight with its bars and the ring of stones over it. It is a recipe of the parts of front-parts.js and stonework-parts.js (`GREAT_GATE` gives it for a size), and any row of it can be changed or left out by its name. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { archway, greatGate } from 'roamwright/geometry/towns/gate-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 16, deep: 12, high: 10 });
greatGate(into, { at: front.at });
greatGate(into, { at: front.at, aside: 5.4, wide: 2, high: 2.8, parts: { bars: null, plates: null } }); // a plainer one beside it
archway(into, { ahead: 20, wide: 8, deep: 4, high: 9, clear: 6 }); // the way in through the wall before it
```

## The height of a ship's deck, a raft or a platform under somebody's feet while it rides and rolls

`createRidingDeck` of `motion/ships/riding-deck.js`. The deck of something that rides, as one walks on it: a ship at her berth, a raft, a lift, the howdah of a beast. Whoever stands there goes up, down and over with it. Told where it is now and how high its floors are in its own frame, it says how high they are in the world.

```js
import { createRidingDeck } from 'roamwright/motion/ships/riding-deck.js';

const matrix = new Matrix4(); // where she rides, set each frame
const deck = createRidingDeck(matrix, { half: [2.4, 14], heightAt: (x, z) => (z < -9 ? 3.1 : 1.8) }); // her forecastle and her waist
deck(player.x, player.z); // metres, or -Infinity beside her
```

**Gives back:** The height of the floor over a place of the world, metres; -Infinity where there is none.

## The look of one of my people, with what their row says of all of them

`ofPeople` of `geometry/people/people-look.js`. What the row of a people (motion/crowds/crowd-kinds.js) says of the bodies of its people: the words all of them share, and the heads they have. Whoever builds, stands up or moves somebody of theirs asks here, so that a people is told once and is the same in a crowd and in a film.

```js
import { ofPeople } from 'roamwright/geometry/people/people-look.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'fullers', { title: 'Fullers', look: { build: 1.1, hands: { skin: 0x3f6fae } }, face: { man: { nose: 1.3 } } });
const look = ofPeople({ people: 'fullers', garb: 'tunic' }); // `w: 1.1` and blue hands, and the tunic it was told
```

## The outline of a mesa, a cliff's edge or a shore that wanders, or a fan of scree, from a few points

`wanderedRing` of `math/plane/drawn-edges.js`. Lines and rings of a map given the wander of real ones, from a few points and a seed: a shore, a cliff's rim, the outline of a mesa with its buttresses and bays; what fell from them, fanned out below; and a line cut into even steps. Plain arithmetic with no state, so that a world's data may hold the few points and take the rest from here, the same in a page, a worker and Node.

```js
import { fannedSpots, steppedLine, wanderedLine, wanderedRing } from 'roamwright/math/plane/drawn-edges.js';

const rim = wanderedLine([[0, 0], [60, 10], [90, 60]], { step: 2, reach: 4, seed: 41 });
const mesa = wanderedRing({ x: 40, y: 80, rx: 18, ry: 11, turn: 0.4, seed: 3 });
const scree = fannedSpots({ x: 60, y: 10, turn: 1.2, long: 20, head: 4, foot: 12, seed: 7 });
const posts = steppedLine(rim, 7);
```

**Gives back:** `[x, y]`, not closed.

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

## The ropes a ship, a boat or a balloon is tied up by, which follow it as it rides

`createMooringLines` of `rendering/ships/mooring-lines.js`. The hawsers a ship is made fast by: each from a bollard, which stands still, to a place on her rail, which rides and rolls with her. They are drawn anew as she moves, and not at all from so far off that nobody sees a rope.

```js
import { createMooringLines } from 'roamwright/rendering/ships/mooring-lines.js';

const lines = createMooringLines(harbour, { leads: [{ from: [12, 2.8, 7.4], to: [2.1, 3.2, -9] }], name: 'The Gull' });
lines.update(matrix, camera.position); // each frame, with where she rides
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

## The shape of a line drawn by hand in sand, on a wall or on a page, with what the point pushed up beside it

`drawnLine` of `geometry/shapes/drawn-line.js`. A line as a hand draws it: a finger in the sand, a dagger's point on a wall, chalk on a floor, a pen on a page. It is one shape whose corners follow the hand, so that the first of them are the line half drawn (`createDrawnLine`, rendering/land/laid-marks.js, shows it so).

```js
import { Mesh, MeshBasicMaterial } from 'three';
import { drawnLine } from 'roamwright/geometry/shapes/drawn-line.js';

const strokes = [[[-0.2, 0, 0], [0, 0, 0.1], [0.2, 0, 0]], [[0, 0, 0.1], [0, 0, -0.2]]]; // a hull, then its mast
const line = new Mesh(drawnLine(strokes, { thick: 0.02, color: [0.2, 0.13, 0.06] }), new MeshBasicMaterial({ vertexColors: true }));
```

**Gives back:** With places, normals and colours.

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
import { createRidingGroup } from 'roamwright/rendering/ships/riding-group.js';

const { group, ride } = createRidingGroup(harbour, matrix, 'The Gull rigging'); // `matrix` is where she rides
group.add(rigging);
ride(); // each frame, after her matrix was set
```

**Gives back:** The group to fill, and what says that the matrix is another.

## Thousands of soldiers or people on the horizon, far too many to draw as people

`distantFigure` of `geometry/props/distant-figure.js`. Somebody too far off for a face: what is left of a soldier, a pilgrim or a herdsman at eighty metres and more, in some two hundred triangles. Thousands of them, each a copy of one of a few, stand for the host behind the ranks one can see.

```js
import { GeometryBuilder } from 'roamwright';
import { distantFigure } from 'roamwright/geometry/props/distant-figure.js';

distantFigure(new GeometryBuilder(), { high: 1.8, cloth: 0x57554b, helm: 0x4e5148, spear: 3.4 });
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

## To tell the engine of a kind of my own, once

`defineKind` of `runtime/kinds/kinds.js`. Where a world tells the engine of its own kinds, once: a tool, a house, a machine, a people, a creature, a movement. The engine's own kinds stand as tables in the modules that build them and are not told here, so that a page loads only those it uses; whoever reads a kind asks for both at once.

```js
import { TOOLS } from 'roamwright/geometry/props/tool-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('tool', 'sledge', { title: 'Sledge', recipe: { ...TOOLS.hammer.recipe, head: { ...TOOLS.hammer.recipe.head, size: 1.6 } } });
```

**Shown by:** [scenes-movement.js](../../examples/scenes-movement.js), [scenes-room.js](../../examples/scenes-room.js).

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

## What is left beside a wine press, or thrown out of a kitchen

`pressedFruit` of `geometry/props/pressed-fruit.js`. A low heap of fruit pressed for its juice: torn halves lying any way up in their pulp, thick in the middle and thin at the edges.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { pressedFruit } from 'roamwright/geometry/props/pressed-fruit.js';

pressedFruit(into, { random: mulberry32(41), shapes: createUnitShapes() });
```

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

## Winged monkeys, or an ape with a bat's wings

`primateFlierWork` of `rendering/animals/primate-flier.js`. The shape of an ape on the wing, for a swarm of them (`createSwarm`): its own light body hung under a bat's open wings, its arms drawn up and its legs trailing.

```js
import { createFlierShapes, createSwarm } from 'roamwright/rendering/animals/flier-swarm.js';
import { primateFlierWork } from 'roamwright/rendering/animals/primate-flier.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const shape = createFlierShapes({ build: () => atOnce(primateFlierWork({ breed: 'ape', h: 0.4 })) })('ape');
```

**Gives back:** The arrays, as `createFlierShapes` binds them.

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
