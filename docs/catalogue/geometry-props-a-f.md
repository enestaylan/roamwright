---
title: geometry/props, a-f
---

# geometry/props, a-f

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/props/` whose name begins with a to f, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A backpack, a sports bag or a cloth bag put down on a floor or a bench

`carriedBag` of `geometry/props/carried-bags.js` ([Parts](part.md)). Bags of today where people put them down: a pack for the day, a long bag for sport, a bag of cloth. One part makes them all, by its measures.

```js
import { GeometryBuilder } from 'roamwright';
import { carriedBag } from 'roamwright/geometry/props/carried-bags.js';

carriedBag(new GeometryBuilder(), { color: 0x2f4a6a }); // a pack for the day
carriedBag(new GeometryBuilder(), { wide: 0.58, high: 0.28, deep: 0.27, zip: 'along', handles: 0.16, straps: 0, pocket: 0 }); // for sport
carriedBag(new GeometryBuilder(), { wide: 0.38, high: 0.38, deep: 0.1, zip: 'none', handles: 0.24, straps: 0, pocket: 0 }); // of cloth
```

## A ball, balls on a rack in a sports hall or a shop

`playBall` of `geometry/props/ball-parts.js` ([Parts](part.md)). Balls to play with, and the rack they are kept on between two games.

```js
import { GeometryBuilder } from 'roamwright';
import { ballRack, playBall } from 'roamwright/geometry/props/ball-parts.js';

playBall(new GeometryBuilder(), { wide: 0.24, color: 0xc4622d }); // for basketball
playBall(new GeometryBuilder(), { wide: 0.65, color: 0x4f7fa8, seams: 0 }); // to sit and stretch on
playBall(new GeometryBuilder(), { wide: 0.057, seams: 0, color: 0x265997, caps: 0xfff8db }); // a stripe
ballRack(new GeometryBuilder(), { caged: true }); // wire sides to hold the balls in transit
ballRack(new GeometryBuilder(), { across: 5, down: 3, balls: [0xc4622d, 0xe6e2d4, 0x2f5f9a] });
```

## A bark canoe, a skin boat or a light boat of hide over ribs, whole or stove in

`barkCanoe` of `geometry/props/bark-canoe.js` ([Parts](part.md)). A canoe of bark sewn over ribs, as it lies ashore or floats: a skin in strips with its seams, gunwales lashed along both sides, a keel inside, close ribs and thwarts, and both its ends turned up. One that has been stove in is torn through its belly.

```js
import { GeometryBuilder } from 'roamwright';
import { barkCanoe } from 'roamwright/geometry/props/bark-canoe.js';

barkCanoe(new GeometryBuilder(), { long: 4.4, wide: 0.96, torn: [0.42] }); // along z, a hole in it
```

## A bed of coals, the legs of a brazier, a pot's chain or a torch for a hearth of my own

`coals` of `geometry/props/fire-parts.js` ([Parts](part.md)). What burns out of doors is put together from: splayed legs, a chain to hang a pot by, coals, and the stave of a torch. A camp and a street have braziers and cookfires, so a page's first load has it; lamps and lanterns are in `light-parts.js`. What burns gives back the joint `flame`.

```js
import { Matrix4 } from 'three';
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coals } from 'roamwright/geometry/props/fire-parts.js';

const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
const { flame } = coals(kit, { at: new Matrix4(), wide: 0.9, heap: 0.09, count: 60 });
coals(kit, { at: new Matrix4(), wide: 0.9, heap: 0.12, count: 30, lit: false }); // some have burnt out
```

## A billiard table with pockets, cushions, a cue and balls set up for a break

`billiardBed` of `geometry/props/billiards.js` ([Parts](part.md)). Tables for pool, snooker and three-cushion billiards. The break is played along x. Width and depth include the wooden rails. Height is measured to the cloth.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { billiardBed, billiardBalls, cueStick } from 'roamwright/geometry/props/billiards.js';

buildThing(new GeometryBuilder(), 'poolTable', { felt: 0x286653, shots: [[-0.5, 0, 0], [0.34, 0.22, 8]] });
buildThing(new GeometryBuilder(), 'snookerTable', { cue: null });
buildThing(new GeometryBuilder(), 'caromTable', { balls: null, wood: 0x583224 });
const into = new GeometryBuilder();
const { cloth, rest } = billiardBed(into, { pockets: false });
billiardBalls(into, { at: cloth.at, game: 'carom' });
cueStick(into, { at: rest.at, long: 1.32 });
```

## A blade along a line of my own

`forgeBlade` of `geometry/props/forged-blade.js` ([Parts](part.md)). A blade forged along a line: ridged down the middle and ground to an edge on either side. A sword, straight or curved, a spear's head, an axe's bit; and whatever else is thin and runs along a line, a feather's vane or a pennon.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { forgeBlade } from 'roamwright/geometry/props/forged-blade.js';

const into = new GeometryBuilder();
forgeBlade(into, [[0, 0, 0, 0.04], [0, 0.02, 0.5, 0.05], [0, 0.06, 0.8, 0.004]], { steel: [0.6, 0.6, 0.62], flat: [1, 0, 0] });
```

## A blanket over a sleeper, a wounded man or a bed that is not slept in

`blanketOver` of `geometry/props/blanket-over.js` ([Parts](part.md)). A blanket drawn up over somebody who lies down, or over what was put there to look like somebody: it stands where they are, sinks between them and the ground, and lies in folds round them.

```js
import { GeometryBuilder } from 'roamwright';
import { blanketOver } from 'roamwright/geometry/props/blanket-over.js';

const bed = new GeometryBuilder();
blanketOver(bed); // over one who sleeps, their feet to +z
blanketOver(bed, { long: 1.5, over: [[0, -0.3, 0.5, 0.7, 0.2], [0.1, 0.35, 0.4, 0.5, 0.16]] }); // over two packs
```

## A boiling kettle, a steam oven, a dishwasher, a tea urn, a juice dispenser, an air duct, a floor drain

`steamOven` of `geometry/props/canteen-machine-parts.js` ([Parts](part.md)). The machines of a kitchen that feeds hundreds: a kettle that tilts, an oven of many trays, a washer with a hood that lifts, a tap for tea or for juice, the ducts under its ceiling and the drains in its floor. Each stands upright at its joint, x across and its front, where one works at it, to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { airDuct, steamOven } from 'roamwright/geometry/props/canteen-machine-parts.js';

const into = new GeometryBuilder();
steamOven(into, { high: 1.9, trays: 10 });
airDuct(into, { long: 8, round: true, wide: 0.35 }); // it hangs under its joint, along x
```

## A boot or a shoe that somebody took off or lost

`boot` of `geometry/props/boot-part.js` ([Parts](part.md)). A boot nobody is in: lost in the mud, stood by a bed, hung up to dry. It stands on its sole and is laid down by the row that puts it somewhere.

```js
import { GeometryBuilder } from 'roamwright';
import { boot } from 'roamwright/geometry/props/boot-part.js';

boot(new GeometryBuilder(), { high: 0.4, leather: 0x4a3a2c });
// in a list of things (buildGroup): { thing: 'boot', at: [0.12, 0.05, 0], roll: 1.4, left: true } has fallen over
```

## A bow or a crossbow of my own

`bowStave` of `geometry/props/bow-parts.js` ([Parts](part.md)). What shoots is put together from: a bow's stave, a crossbow's prod and the studs it is wound by. They stand on a haft as a tool's head does (tool-parts.js): the middle of the grip is the origin.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { bowStave } from 'roamwright/geometry/props/bow-parts.js';

const into = new GeometryBuilder();
bowStave(into, {});
```

## A box of boards with a lid and iron on it, whose lid is a shape of its own that opens

`boardBox` of `geometry/props/box-parts.js` ([Parts](part.md)). A box of boards, its lid and its iron: what a crate, a coffer and a chest are made of. Each stands upright at its joint, x across and its front to +z. Streets are full of crates, so a page's first load has it; doors and drawers are in `casework-parts.js`.

```js
import { boardBox, lid } from 'roamwright/geometry/props/box-parts.js';

boardBox(into, { wide: 0.6, deep: 0.35, high: 0.3, wood: 0x6b4a2c });
lid(into, { wide: 0.6, deep: 0.35, bands: 2 }); // into a builder of its own where it turns on its hinge
```

## A broken column, or the drums of a fallen one

`brokenColumn` of `geometry/props/column-ruins.js` ([Parts](part.md)). What is left of a column: the shaft that stands, snapped off, and the drums of one that fell, in the order they lay in it.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { brokenColumn } from 'roamwright/geometry/props/column-ruins.js';

brokenColumn(into, { at: standing(6, 0, 2), high: 2.6, wide: 0.9 });
```

## A camp, whole: tents, a fire, seats and goods, on any ground

`pitchCamp` of `geometry/props/camp.js` ([Groups and places](place.md)). Pitches a camp: tents round a fire with their doors to it, and about the fire what its people have set down: seats, a woodpile, barrels, crates, sacks, bedrolls. It takes the lie of the land from you, and tells where everything stands.

```js
import { pitchCamp } from 'roamwright/geometry/props/camp.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const { flames, solid } = pitchCamp(kit, { x: 40, z: -12, tents: 5, groundAt });
```

**Gives back:** How far it goes from its fire, where everything stands, where its fires burn, where people can sit and which way they look, and what bars the way. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## A ceiling of tiles, boards or slats, level or sloping, with places for its lamps and roof lights

`tileCeiling` of `geometry/props/ceiling-parts.js` ([Parts](part.md)). Ceilings hung under a roof or a floor: of tiles in a grid with places left for lamps, and of boards or slats, level or rising to one side, with openings for roof lights. Each hangs at its joint, x across, its underside at y 0 and the room below it.

```js
import { GeometryBuilder } from 'roamwright';
import { boardCeiling, tileCeiling } from 'roamwright/geometry/props/ceiling-parts.js';

const into = new GeometryBuilder(),
  { lights } = tileCeiling(into, { wide: 8, deep: 6, lamps: 3 }); // where lamps are let in
boardCeiling(into, { wide: 12, deep: 9, slope: 0.18, gap: 0.02, openings: [[0, 0, 1.2, 3]] }); // rising to the back
```

## A checkout with a conveyor belt, a shopping trolley, baskets, the gate of a supermarket

`beltCounter` of `geometry/props/checkout-parts.js` ([Parts](part.md)). Where a shop is left by: the counter with a belt that carries the goods to who sells them, the number over the lane, the arms and posts of the way in, and the basket on wheels. Each stands at its joint, x along it.

```js
import { beltCounter, laneSign, trolleys } from 'roamwright/geometry/props/checkout-parts.js';

const { mast, belt } = beltCounter(into, { wide: 3.4 }); // the buyers pass at its front, +z
laneSign(into, { at: mast.at, isOpen: true }); // its joints `faces` take the number: `letterRow`
trolleys(into, { count: 9 }); // one pushed into the other, the first at the joint
```

## A chilled cabinet, a refrigerator with glass doors or a freezer chest for a shop

`coolWall` of `geometry/props/cold-parts.js` ([Parts](part.md)). What keeps goods cold where people take them: a wall of shelves with cold air falling before it, open or behind glass doors, and a chest one looks down into. Each stands at its joint, x along it and its front to +z.

```js
import { coolChest, coolWall } from 'roamwright/geometry/props/cold-parts.js';
import { shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';

const { boards } = coolWall(into, { wide: 5, doors: 0 });
for (const board of boards) shelfGoods(into, { at: board.at, fits: board, goods: 'boxes' });
coolChest(into, { wide: 2.4, lids: 3 });
```

## A circuit board, a soldering station, drawers for small parts, a lens on an arm, a small robot or a drone

`circuitBoard` of `geometry/props/electronics-parts.js` ([Parts](part.md)). What lies and stands on a bench where circuits are made: a board with its parts, a station to solder at, a cabinet of small drawers, a lens on an arm; and what comes of it, a robot on wheels and a craft that flies on four or more rotors. Each stands on its joint, its face to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { circuitBoard, multicopter, smallDrawers, solderStation, wheeledRobot } from 'roamwright/geometry/props/electronics-parts.js';

const into = new GeometryBuilder();
circuitBoard(into, { wide: 0.17, deep: 0.06, color: 0xe9e6dc, wires: 9 }); // one to try circuits on
smallDrawers(into, { rows: 12, across: 5 });
multicopter(into, { rotors: 6, wide: 0.8 });
wheeledRobot(into, { wheels: 6, mast: 0 });
```

## A coat on a peg, a jacket over the back of a chair

`hungCoat` of `geometry/props/coat-parts.js` ([Parts](part.md)). Coats and jackets nobody has on: one that hangs from a peg by its collar, its sleeves down its sides, and one thrown over the back of a chair.

```js
import { GeometryBuilder } from 'roamwright';
import { coatOver, hungCoat } from 'roamwright/geometry/props/coat-parts.js';

hungCoat(new GeometryBuilder(), { cloth: 0x39424e, long: 1.05 }); // from a peg at the joint
hungCoat(new GeometryBuilder(), { cloth: 0xefece4, long: 0.95, hood: false, broad: 0.4 }); // a white one for the laboratory
hungCoat(new GeometryBuilder(), { folded: true, broad: 0.38 }); // put down on a table
coatOver(new GeometryBuilder(), { cloth: 0x6b2f2a, up: 0.42, behind: 0.22 }); // over a chair whose seat is at the joint
```

## A coffee counter, a pastry case, stacks of paper cups, a low café table, an air conditioner in a ceiling

`barCounter` of `geometry/props/cafe-parts.js` ([Parts](part.md)). What a coffee house is fitted with behind and round its counter: the counter itself, whose top may run out in a round tongue over a scroll; a chilled case with lit tiers behind straight or bowed glass; cups turned over in stacks; a low table with a rim round its inlay; an air cassette let into a ceiling.

```js
import { barCounter, chilledCase, cupStacks } from 'roamwright/geometry/props/cafe-parts.js';

barCounter(into, { wide: 2.6, tongue: 0.7 });
chilledCase(into, { wide: 1.6, bowed: true });
cupStacks(into, { stacks: 5 });
```

## A column of salt, ice or dripstone in a cave

`grownColumn` of `geometry/props/crystal-parts.js` ([Parts](part.md)). What grows out of water in a cave: a column of salt, ice or dripstone from the floor to the vault, many shafts grown into one and swollen where they meet the rock.

```js
import { GeometryBuilder } from 'roamwright';
import { grownColumn } from 'roamwright/geometry/props/crystal-parts.js';

const into = { cloth: new GeometryBuilder(), glass: new GeometryBuilder() };
grownColumn(into, { high: 6, thick: 0.9, skin: 'glass', skinTone: [0.6, 0.8, 0.85] });
```

## A cook who sells in the open: a frame for his canvas, a built hearth, food on a skewer

`skewer` of `geometry/props/cookshop-parts.js` ([Parts](part.md)). What a cook who sells in the open has: an open roof of posts to stretch canvas over, a hearth built up of masonry with coals in it, and food on a spit to lay across them.

```js
import { GeometryBuilder } from 'roamwright';
import { skewer } from 'roamwright/geometry/props/cookshop-parts.js';

skewer(new GeometryBuilder(), { long: 0.6, pieces: 5, fruit: null, of: 'wood' });
```

## A counter, a bench, a canopy or a wall that follows a circle

`softened` of `geometry/props/arc-sweep.js` ([Matter and motion](matter.md)). An outline drawn round a part of a circle: the seat and the back of a round booth, a counter bent to a ring, the hood over it. Where the outline turns little its light runs on; where it turns sharply it has an edge.

```js
import { GeometryBuilder } from 'roamwright';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { arcSweep, softened } from 'roamwright/geometry/props/arc-sweep.js';

const kerb = softened([[2, 0], [2.3, 0], [2.3, 0.4], [2, 0.4]], 0.03); // metres from the middle, metres up
arcSweep(new GeometryBuilder(), kerb, { arc: Math.PI }, C(0x8a5a34));
```

**Gives back:** The new outline.

## A desk on end panels, a steel case with drawers or doors, shelves on steel uprights

`steelCase` of `geometry/props/desk-parts.js` ([Parts](part.md)). What an office, a school or a store keeps its things in and works at: a table on end panels, a case of sheet steel with drawers or doors, and shelves on steel uprights. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { steelCase } from 'roamwright/geometry/props/desk-parts.js';

steelCase(new GeometryBuilder(), { wide: 0.46, high: 1.32, rows: 4, labels: true }); // a filing cabinet
steelCase(new GeometryBuilder(), { wide: 0.6, high: 1.6, rows: 0, doors: 2, glazed: true, color: 0xe6e8e6 }); // a cabinet with glass doors
```

## A door by itself: pulled back against a wall, broken in, fallen

`plankLeaf` of `geometry/props/door-leaf.js` ([Parts](part.md)). The leaf of a door as a thing by itself: planks on ledges, with iron straps, hanging open on one hinge, leaning where it was put or lying where it fell. A door in its doorway is a `house` part of a town (geometry/towns/house-kinds.js) or a room's (geometry/rooms/room-openings.js).

```js
import { GeometryBuilder } from 'roamwright';
import { plankLeaf } from 'roamwright/geometry/props/door-leaf.js';

plankLeaf(new GeometryBuilder(), { wide: 1.1, high: 2.1 });
plankLeaf(new GeometryBuilder(), { split: 0.4, hangs: 0.06 }); // broken in, and off its upper hinge
```

## A door mat, an air conditioner's box on a wall, a fire extinguisher with its sign, a cash machine in a wall, a post that bends when a car touches it

`doormat` of `geometry/props/doorside-parts.js` ([Parts](part.md)). What lies and hangs by a door and along a corridor of today: a mat, the box of an air conditioner on an outside wall with its pipe, a fire extinguisher under its sign, a bank's machine let into a wall and the soft post that keeps cars off the kerb before it.

```js
import { bendingPost, cashMachine, coolingBox, doormat, extinguisher } from 'roamwright/geometry/props/doorside-parts.js';

doormat(into, { wide: 1.8, deep: 0.9 });
coolingBox(into, { pipe: 3 }); // on a wall, its joint under the box
extinguisher(into, {}); // on a wall, its joint on the floor
cashMachine(into, { sign: 'BANK', band: 0x0a4f9e }); // in a wall, its joint on the ground before it
extinguisher(into, { cabinet: true }); // behind glass in a passage
extinguisher(into, { cabinet: true, enamel: 0xe5e2dc, high: 0.32, thick: 0.1, sign: 0 }); // in a small boat
bendingPost(into, {}); // on a road
```

## A drainpipe, a ventilation unit or a vent for a large house of today

`downPipe` of `geometry/props/facade-parts.js` ([Parts](part.md)). What a house of today has on its outer walls and its roof: the pipe that brings the rain down, the case that airs its rooms, the hood over a shaft.

```js
import { GeometryBuilder } from 'roamwright';
import { downPipe, roofUnit, ventHood } from 'roamwright/geometry/props/facade-parts.js';

downPipe(new GeometryBuilder(), { high: 9, hopper: true }); // of zinc, from a box under the eave
downPipe(new GeometryBuilder(), { high: 6, square: true, color: 0x3a3c3e, spills: false }); // flat, into the drain
roofUnit(new GeometryBuilder(), { wide: 4.2, fans: 3, duct: 2.5 });
ventHood(new GeometryBuilder(), { wide: 0.5, high: 0.9 });
ventHood(new GeometryBuilder(), { hood: false, wide: 1.2, high: 16, neck: 0.8, seam: 3 });
```

## A drawing, a plan, a poster, a painting or a page of print for a wall, a table or a board, each another

`drawnSheet` of `geometry/props/drawn-sheet.js` ([Parts](part.md)). A sheet of paper, card or canvas with something on it: a plan of a building, a page of words, a sketch of a head or a pot, blocks of colour, a hill against a sky, a poster, a notice that can be read. What is on it comes from its seed, so a wall of them has no two alike.

```js
import { drawnSheet } from 'roamwright/geometry/props/drawn-sheet.js';

drawnSheet(into, { wide: 0.84, high: 0.59, shows: 'plan' }); // pinned to a wall, its lower edge at the joint
drawnSheet(into, { wide: 0.6, high: 0.8, shows: 'fields', paper: 0xd8c7a0, inks: [0x8a3b2a, 0x274a5e, 0xd09a3a], lies: true });
drawnSheet(into, { shows: 'figure', artSeed: 7, inks: [0x4b4040] }); // a charcoal study
drawnSheet(into, { wide: 0.9, high: 0.6, shows: ['elevation', 'axonometric'], lies: true }); // at a drawing office
drawnSheet(into, { shows: 'stillLife', paper: 0xe2d7c3, inks: [0x503a29, 0xc88a4c, 0x887459] }); // a kitchen print
drawnSheet(into, { text: 'Chess club\nThursday 17.30\nroom 104', paper: 0xf2e39a }); // a notice, its first row the largest
```

## A feather flag or a beach flag before a shop, at a fair, by a club's table

`featherFlag` of `geometry/props/feather-flag.js` ([Parts](part.md)). The tall narrow flag that stands before a shop, a fair or a students' club: a rod that bows over at its top, a cloth sewn on it all the way round the bow, and a flat foot of steel. Worker-safe.

```js
import { featherFlag } from 'roamwright/geometry/props/feather-flag.js';

featherFlag(into, { high: 3.4, wide: 0.7, cloth: 0x4b2a63, figures: [{ shape: 'disc', wide: 0.34, at: [0.5, 0.3] }] });
```

## A fiddle, a viol or the bow either is played with

`fiddle` of `geometry/props/fiddle-parts.js` ([Parts](part.md)). What is played with a bow: a fiddle, its back and belly arched, its waist cut in for the bow, its neck, its strings; and the bow itself. Told of another length, waist or number of strings it is a viol, a child's fiddle or a rebec.

```js
import { GeometryBuilder } from 'roamwright';
import { fiddle, fiddleBow } from 'roamwright/geometry/props/fiddle-parts.js';

const into = new GeometryBuilder();
const { grip, bridge } = fiddle(into, { wood: 0x7c4a26 }); // its foot, where a chin rests, at the joint, its neck along +z
fiddleBow(into, { at: grip.at }); // lying along its neck
```

## A filter coffee brewer, an orange press, a small quick oven

`filterBrewer` of `geometry/props/bar-machines.js` ([Parts](part.md)). The machines that stand on the back bar of a coffee house beside its espresso machine: a brewer of filter coffee with its two urns, a press that squeezes oranges in a glass front, and the quick oven sandwiches are warmed in.

```js
import { filterBrewer, orangePress, snackOven } from 'roamwright/geometry/props/bar-machines.js';

filterBrewer(into, { urns: 2 });
orangePress(into);
snackOven(into);
```

## A fireplace in a hall, a kitchen or an inn, with its mantel and its hood

`chimneyBreast` of `geometry/props/chimney-parts.js` ([Parts](part.md)). A fireplace against a wall: two piers with a mantel over them, a hood of stone drawing in to the flue, its back black with soot, and a pair of iron dogs to lay the logs on. The fire itself, the pot over it and what stands on the mantel are parts of their own, on its joints.

```js
import { GeometryBuilder } from 'roamwright';
import { chimneyBreast } from 'roamwright/geometry/props/chimney-parts.js';
import { coals } from 'roamwright/geometry/props/fire-parts.js';

const into = new GeometryBuilder();
const { hearth, shelf } = chimneyBreast(into, { wide: 2.9, high: 1.5, hood: 1.9, stone: 0xa89c84 });
coals(into, { at: hearth.at, wide: 0.7 });
```

## A flint flake, a shard of glass or obsidian, a splinter of a broken blade

`flake` of `geometry/props/flake-part.js` ([Parts](part.md)). A flake broken off something hard and brittle, as a tool, a weapon or a find: its broken faces, its fresh edges and its point.

```js
import { GeometryBuilder } from 'roamwright';
import { flake } from 'roamwright/geometry/props/flake-part.js';

const { tip } = flake(new GeometryBuilder(), { long: 0.2, stone: 0x2c2f38, seed: 4 });
```

## A folding stool or chair, or cloth slung between two rails

`crossedLegs` of `geometry/props/folding-parts.js` ([Parts](part.md)). What folding seats are joined from: two pairs of legs that cross on a pin, and the cloth slung between their rails. A stool takes the legs and a seat, a chair has them run on into a back.

```js
import { GeometryBuilder } from 'roamwright';
import { crossedLegs, slungCloth } from 'roamwright/geometry/props/folding-parts.js';

const into = new GeometryBuilder();
const { seat, rest } = crossedLegs(into, { wide: 0.55, back: 0.5 });
slungCloth(into, { at: seat.at, fits: seat, cloth: 0x8b2f3a });
slungCloth(into, { at: rest.at, fits: rest, cloth: 0x8b2f3a, sag: 0.02 });
```

## A great cross of lashed timbers with the spike that is driven through it

`boundCross` of `geometry/props/bound-cross.js` ([Parts](part.md)). A cross of whole trunks (`boundCross`), an upright and a crossbeam each of several hewn timbers bound side by side, lashed where they meet, and the great spike that holds a body on it (`forgedSpike`). Pure geometry, worker-safe.

```js
import { boundCross, forgedSpike } from 'roamwright/geometry/props/bound-cross.js';

const { face, beam } = boundCross(into, { seed: 4 });
forgedSpike(into, [0.6, beam, face + 0.3], [0.6, beam, face - 0.2]); // from its head to its point
```

**Gives back:** How far its face stands before the upright's middle, and the crossbeam's height.

## A grenade of clay, a bone whistle, an eel or a small child in somebody's arms

`clayBomb` of `geometry/props/carried-parts.js` ([Parts](part.md)). Small things that change hands in a film: a clay bomb with its wax plug, two of them lashed over their spikes, a whistle cut from a bone, an eel that hangs from a fist, a child in the crook of an arm and one in its wrappings. Each has its middle or the place it is held by at its joint.

```js
import { GeometryBuilder } from 'roamwright';
import { boneWhistle, clayBomb } from 'roamwright/geometry/props/carried-parts.js';

const held = new GeometryBuilder();
clayBomb(held, { wide: 0.11, clay: 0x4d3a30 });
boneWhistle(held, { long: 0.14, holes: 3 });
```

## A heap of bones and ash

`ashBoneMound` of `geometry/props/bone-heaps.js` ([Parts](part.md)). Bones by the heap: a mound of ash and bone, one that still glows, and charred bones strewn over the ground.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { ashBoneMound } from 'roamwright/geometry/props/bone-heaps.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const builder = new GeometryBuilder();
ashBoneMound(builder, createUnitShapes(), mulberry32(4), { x: 0, z: 0, radius: 2, heightAt: () => 0 }); // metres
```

## A ladder to lean, a globe, a lectern, a wooden panel for a wall, a slate of debts, a keg's tap, a poker and tongs, or a plate on its edge

`lectern` of `geometry/props/chamber-parts.js` ([Parts](part.md)). What stands about a study, a council's chamber and a tavern besides the furniture: a ladder leant on the shelves, a globe of the heavens in its ring, a speaker's lectern, a wall's panel of carved wood, the slate where debts are kept, a keg's tap, a fire's poker and tongs, and a plate stood on its edge.

```js
import { GeometryBuilder } from 'roamwright';
import { lectern, tallySlate } from 'roamwright/geometry/props/chamber-parts.js';

const { top } = lectern(new GeometryBuilder(), { high: 1.1 }); // a book lies on it at `top`
tallySlate(new GeometryBuilder(), { wide: 0.7, high: 0.5, seed: 3 }); // on the wall behind it
```

## A map or a sea chart spread out on a table

`chart` of `geometry/props/chart-part.js` ([Parts](part.md)). A chart as it lies spread on a table: one large sheet, its edges curling a little, with coasts, a compass rose and the course that was sailed drawn on it in ink. Whoever sees it knows it for a chart from across a cabin, and reads nothing on it.

```js
import { GeometryBuilder } from 'roamwright';
import { chart } from 'roamwright/geometry/props/chart-part.js';

const table = new GeometryBuilder();
chart(table, { wide: 1.2, deep: 0.8, course: 0x7a2a20, seed: 4 });
```

## A mattress, a cover and pillows on a bed

`bedLinen` of `geometry/props/bedding.js` ([Parts](part.md)). What lies on a bed: the mattress, a cover, pillows and a canopy.

```js
import { bedLinen } from 'roamwright/geometry/props/bedding.js';

const linen = [0.7, 0.66, 0.58];
bedLinen(into, 0, 0.55, 0, { width: 1.1, length: 1.9, tick: 0.16, cover: 1.4, drop: 0.2, linen, ticking: linen, coverTone: linen });
```

## A painter at work out of doors: an easel, a painting half done

`easel` of `geometry/props/easel-parts.js` ([Parts](part.md)). A painter's easel, and the board that stands on it with what has been painted so far: two colors that meet along a rough line, as a horizon, a hill against a sky or a field against another does.

```js
import { GeometryBuilder } from 'roamwright';
import { easel, paintedBoard } from 'roamwright/geometry/props/easel-parts.js';

const into = new GeometryBuilder();
const { ledge } = easel(into, { wide: 1.1, high: 1.7 });
paintedBoard(into, { at: ledge.at, wide: 1, high: 0.7, paints: [0x4c6a3a, 0x9fb7c8], meets: [[0, 0.3], [0.6, 0.55], [1, 0.4]] });
```

## A pier or a column clad in folded panels, for a hall

`foldedPier` of `geometry/props/folded-pier.js` ([Parts](part.md)). A pier clad in panels set in folds: its plan runs in and out along its front and its back, and its courses of panels stand a little off a dark core, so that every joint is a line of shadow.

```js
import { GeometryBuilder } from 'roamwright';
import { foldedPier } from 'roamwright/geometry/props/folded-pier.js';

const into = new GeometryBuilder();
foldedPier(into, { wide: 2, deep: 0.8, high: 9, folds: 4 }); // timber, in a hall of prayer or of music
foldedPier(into, { wide: 2.2, deep: 1.4, folds: 1, fold: 0.5, flatBack: true }); // a broad return against a wall
foldedPier(into, { wide: 1.2, deep: 0.5, high: 3.4, folds: 3, course: 0, of: 'iron', color: 0x8b8e91 }); // sheets as high as the storey
foldedPier(into, { wide: 1.6, deep: 0.7, high: 7, folds: 3, spreads: 0.4, of: 'stone', color: 0xd8ccb4 }); // broader at its head
```

## A plank to go aboard a ship by, a cleated ramp, a few wooden steps

`gangplank` of `geometry/props/boarding-parts.js` ([Parts](part.md)). What one goes aboard by: a plank with cleats across it, from a quay up over a rail or from bank to bank, and a few steps knocked together of boards for the other side of the rail.

```js
import { boardSteps, gangplank } from 'roamwright/geometry/props/boarding-parts.js';

gangplank(into, { to: [0, 1.4, -3.3], wide: 0.8, cleats: 7 });
boardSteps(into, { high: 0.75, steps: 3 });
```

## A playing card or a tarot card with a sigil on it

`buildCardEmblem` of `geometry/props/card-emblem.js` ([Parts](part.md)). Procedural playing, tarot and heraldic card-face geometry. Builds ornate bordered card faces, corner pips, title cartouches, and a central sigil purely from layered coloured triangles with zero external textures or Three.js dependencies. The sigil is drawn by a caller's function through the card's own drawing helpers (see `a few plain heraldic sigils come as presets in {@link CARD_SIGILS`.

```js
import { CARD_SIGILS, buildCardEmblem } from 'roamwright/geometry/props/card-emblem.js';

buildCardEmblem(into, { sigil: CARD_SIGILS.tower, width: 0.07, length: 0.12, thickness: 0.001 }); // into a geometry builder
```

**In `CARD_SIGILS`:** `dagger`, `crossedSwords`, `tower`, `crown`, `wheel`, `crescent`, `flame`, `chains`, `scales`.

## A prayer room or a hall of assembly: a rowed carpet, a niche, steps to speak from

`rowedCarpet` of `geometry/props/devotion-parts.js` ([Parts](part.md)). What a hall of prayer or of assembly is fitted with: a carpet woven in rows, one for each line of people, a niche in the wall that all look towards, high steps to speak from.

```js
import { rowedCarpet, speakingSteps, wallNiche } from 'roamwright/geometry/props/devotion-parts.js';

rowedCarpet(into, { wide: 12, deep: 9.6, each: 1.2, places: 0.6 }); // rows with a place woven for each who stands there
rowedCarpet(into, { wide: 2, deep: 8, each: 8, places: 0, border: 0.18 }); // a runner down a corridor
rowedCarpet(into, { wide: 14.5, deep: 20.8, aslant: 0.33 }); // wall to wall in a house that was not built the way its people face
wallNiche(into, { wide: 1.1, high: 2.5, arch: 'pointed' });
wallNiche(into, { wide: 0.6, high: 1.2, up: 0.9, arch: 'round', of: 'stone' }); // for a statue or a lamp
wallNiche(into, { wide: 1.3, high: 3, tiers: 5, taper: 0.12 }); // a head of small cells, tier over tier, in a surround that narrows upwards
wallNiche(into, { arch: 'flat', high: 3, head: 1.6, tiers: 6, margin: 0.6, splay: 0.3 }); // a square head behind flared jambs
wallNiche(into, { wide: 1.3, aslant: 0.33 }); // on a wall that does not lie the way its people face
speakingSteps(into, { steps: 7 });
speakingSteps(into, { steps: 12, canopy: 2.1, cap: 'dome', capColor: 0xc9a05c, gate: 2.2, figure: 0xc9a05c }); // the tall steps of a great hall, roofed and carved
```

## A printed study for a corridor of a faculty, a fair or a laboratory

`drawStudy` of `geometry/props/drawn-study.js` ([Parts](part.md)). The poster of a study, as it hangs in the halls of a faculty: a band with its title and who made it, columns of small print under headings, a graph with its curves, a chart of bars, a drawing of what was built. `drawnSheet` (drawn-sheet.js) shows it as `study`; its title is one of the sheet's `titles`.

```js
import { drawStudy } from 'roamwright/geometry/props/drawn-study.js';

const drawn = [], // here a pen that only keeps what it is told; `drawnSheet` hands out one that draws
  keep = (...told) => drawn.push(told),
  pen = { line: keep, patch: keep, write: keep, layer: keep };
const inks = [[0.05, 0.06, 0.08], [0.1, 0.3, 0.6]];
drawStudy(pen, inks, Math.random, { ratio: 0.75, high: 1.2, title: 'Light in thin glass' });
```

## A punt or a flat boat drawn up on a bank, or afloat on still water

`flatBoat` of `geometry/props/flat-boat.js` ([Parts](part.md)). A flat-bottomed boat of planks, as anybody can nail one together for a lake or a marsh: a punt, a scow, a duck boat. Its bottom rises to a square end at either side of a flat middle, its sides lean out, and a few boards across it are what one sits on.

```js
import { GeometryBuilder } from 'roamwright';
import { flatBoat } from 'roamwright/geometry/props/flat-boat.js';

flatBoat(new GeometryBuilder(), { long: 5, wide: 1.5, seats: 3 }); // its bottom at the origin, its bow to +z; the thing `punt` is one
```

## A rack for arms or cloaks against a wall, a post to strike at; armour that was taken off

`armsFrame` of `geometry/props/arms-parts.js` ([Parts](part.md)). What an armoury and a practice yard are put together from: a frame with rails and pegs against a wall and a post to strike at. What hangs on the pegs is `hungTool` (hung-tools.js). And armour that lies about: a breastplate and a shoulder piece.

```js
import { armsFrame, cuirass, practicePost } from 'roamwright/geometry/props/arms-parts.js';
import { standing } from 'roamwright/geometry/props/craft.js';

armsFrame(into, { wide: 2.4, count: 6 });
practicePost(into, { at: standing(4, 0, 0) });
cuirass(into, { at: standing(2, 0, 0), straps: 2 }); // on its back, its straps loose
```

## A rail of clothes, a mannequin in a shop's window

`clothesRail` of `geometry/props/clothes-parts.js` ([Parts](part.md)). What clothes are sold from: a rail on feet or along a wall, with room under it for what hangs there, and a figure that wears them in the window. Each stands at its joint, x along it.

```js
import { clothesRail, dressForm } from 'roamwright/geometry/props/clothes-parts.js';
import { shelfGoods } from 'roamwright/geometry/props/goods-shelves.js';

const { hung } = clothesRail(into, { wide: 1.6 });
for (const side of hung) shelfGoods(into, { at: side.at, fits: side, goods: 'hung' });
dressForm(into, { coat: 0x7a2a3a });
```

## A roof over a door or an entrance: a flat, folded, arched or glass canopy, on posts or hung from the wall

`entranceCanopy` of `geometry/props/canopy-parts.js` ([Parts](part.md)). The roof over an entrance: a slab, a slope, folded concrete, a barrel or the quarter-round of an awning, of any stuff or of glass on ribs, held by posts, by rods from the wall or by nothing to be seen, with lamps in its underside and a face for the name of the house.

```js
import { entranceCanopy } from 'roamwright/geometry/props/canopy-parts.js';

const { face, lamps } = entranceCanopy(into, { wide: 7, deep: 3, high: 3.1, posts: 3, shape: 'folded', of: 'stone' });
entranceCanopy(into, { wide: 2.2, deep: 1.1, shape: 'sloped', held: 'rods', glazed: true }); // a pane over a side door
entranceCanopy(into, { wide: 2.4, deep: 1.6, high: 2.2, shape: 'sloped', rise: 0.6, of: 'wood', color: 0x5a4330, posts: 2, post: 'square', broad: 0.14, thick: 0.06 }); // a farmhouse porch
entranceCanopy(into, { held: 'posts', deep: 4, shape: 'arched' }); // a free-standing shelter
```

## A round booth, bottles and glasses over a bar, a round open kitchen with a hood

`roundBooth` of `geometry/props/dining-parts.js` ([Parts](part.md)). What makes one restaurant unlike the next: a buttoned booth that goes round its table, a rack of bottles and glasses hung over a bar, a round kitchen one sits about, under a lit pierced canopy.

```js
import { barRack, canopyKitchen, roundBooth } from 'roamwright/geometry/props/dining-parts.js';

roundBooth(into, { radius: 1.05, cloth: 0x9a6238 }); // its table stands at the joint
barRack(into, { wide: 4, drop: 1.2 }); // the joint is on the ceiling
canopyKitchen(into, { radius: 2.2, arc: 4, head: 4.1 });
```

## A rug, a cloth over a table, clothes let fall, straw or a sack

`heapedCloth` of `geometry/props/cloth-parts.js` ([Parts](part.md)). Cloth that is a thing by itself: a rug, lengths of it folded, clothes let fall or heaped, the cloth of a table, and a sack of grain. Each lies at its joint, its breadth along x.

```js
import { GeometryBuilder } from 'roamwright';
import { heapedCloth } from 'roamwright/geometry/props/cloth-parts.js';

heapedCloth(new GeometryBuilder(), { wide: 0.9, deep: 0.6, high: 0.18, cloth: 0x4a5a6b });
```

## A sheet of cloth with a star, a crescent or a figure of my own sewn on it

`sewnOn` of `geometry/props/cloth-sheet.js` ([Matter and motion](matter.md)). A sheet of cloth with what is sewn on it: its borders end where they are told to, a device lies on it with clean edges however few folds the sheet is made of, both faces are drawn, and each corner tells the wind how it is held. Hangings, banners and flags are written with it.

```js
import { GeometryBuilder } from 'roamwright';
import { FIGURES, clothSheet, sewnOn, threads } from 'roamwright/geometry/props/cloth-sheet.js';

const into = new GeometryBuilder();
const outline = FIGURES.star({ wide: 0.5, high: 0.5, points: 6, inner: 0.6 });
clothSheet(into, {
  across: threads(8), down: threads(6),
  at: (u, v) => [2 * u, 1 - v, 0],
  color: () => [0.05, 0.1, 0.2],
  figures: sewnOn([{ outline, at: [0.5, 0.5], color: 0xf1e5bd }], 2, 1),
});
```

**Gives back:** The outlines in shares of it. **Shown by:** [bilkent/flags.js](../../examples/bilkent/flags.js).

**In `FIGURES`:** `disc`, `diamond`, `bar`, `cross`, `chevron`, `star`, `lune`, `crescent`.

## A shrouded body, a bundle, a bedroll, a cloth over something

`boundCloth` of `geometry/props/bound-cloth.js` ([Parts](part.md)). Cloth round something: a dead man in his shroud, a bundle tied at its neck, a bedroll in its straps, and a cover thrown over whatever stands under it: a tarpaulin over goods, a pall over a bier.

```js
import { boundCloth, cover } from 'roamwright/geometry/props/bound-cloth.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

boundCloth(into, { shape: 'shroud', long: 1.8 });
const { lid } = buildThing(into, 'chest');
cover(into, { at: lid.top.at, fits: lid.top, hangs: 0.4, cloth: 0x2b2a33 });
```

## A skull of my own, of a person or a beast

`beastSkull` of `geometry/props/bone-parts.js` ([Parts](part.md)). Skulls, of a person and of a beast, on the ground with their faces to +x. The rest of the bones are in skeleton-parts.js; what is told of `skeleton` and `carcass` puts them together (remains-kinds.js).

```js
import { beastSkull } from 'roamwright/geometry/props/bone-parts.js';

beastSkull(into, { long: 0.5, horns: 0.35 });
```

## A square leather armchair for a lobby, a lounge or a reading room

`clubChair` of `geometry/props/club-chair.js` ([Parts](part.md)). A low square armchair in smooth hide, as reading rooms and lobbies have them: slabs of arms that rise from the front to the back, a deep seat between them, a rolled head and four short feet.

```js
import { GeometryBuilder } from 'roamwright';
import { clubChair } from 'roamwright/geometry/props/club-chair.js';

clubChair(new GeometryBuilder(), { cloth: 0xb3202c });
clubChair(new GeometryBuilder(), { each: 1.1, of: 'cloth', cloth: 0x6d6a60, rises: 0 }); // for two, in wool, its arms level
```

## A steel arch with lettering between piers, a word round a circle, a polygonal badge with a round hole

`archFrame` of `geometry/props/arch-sign.js` ([Parts](part.md)). A sign hung between two piers. The spring of its arch carries a badge. Two curved rails carry the name, each letter standing upright on its own radius. Its foot is the lowest point of the middle hoop, its back at z = 0.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { archFrame, radialLetters, piercedBadge } from 'roamwright/geometry/props/arch-sign.js';

buildThing(new GeometryBuilder(), 'archSign', { text: 'GARDENS' });
buildThing(new GeometryBuilder(), 'archSign', { wide: 12, text: 'HALL', badge: { sides: 4 }, bays: 10 });
const into = new GeometryBuilder();
const { name, hub } = archFrame(into, { wide: 6, deep: 0.24 });
radialLetters(into, { at: name.at, fits: name, text: 'PIER' });
piercedBadge(into, { at: hub.at, fits: hub, sides: 6 });
```

## A sword or a knife of my own, with its hilt and the sheath that fits it

`bladeKind` of `geometry/props/blade-kind.js` ([Parts](part.md)). A kind of blade of one's own, for a tool or a weapon: its measures and its hilt, and the sheath that fits it.

```js
import { bladeKind } from 'roamwright/geometry/props/blade-kind.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const glaive = bladeKind('Glaive', { long: 1.2, wide: 0.1, steel: 0x8a7a62, guard: 0 }, { r: 0.016, stow: 'back' });
buildTool(into, glaive); // its grip at the origin, its point towards +z
```

**Gives back:** The row. **Shown by:** [scenes.js](../../examples/scenes.js).

## A table, a seat or a bed of my own, joined from legs, a back, arms and cushions

`trestles` of `geometry/props/furniture-parts.js` ([Parts](part.md)). What tables and seats are joined from: legs with their rails, a trestle, a top of planks, a back, arms and a cushion. Each stands upright at its joint, x across and its front to +z, and gives back the joints the next part stands on.

```js
import { cushion, trestles } from 'roamwright/geometry/props/furniture-parts.js';

const { top } = trestles(into, { wide: 1.8, deep: 0.8, high: 0.72 }); // into a geometry builder
cushion(into, { at: top.at, wide: 0.4, deep: 0.4, thick: 0.1 }); // on what lies over them
```

**Shown by:** [scenes-room.js](../../examples/scenes-room.js).

## A terrace of slatted tiles or a duckboard, with a square left open for a tree

`deckTiles` of `geometry/props/deck-tiles.js` ([Parts](part.md)). A deck of slatted tiles laid over a court, a terrace or a wet floor: square ones in basket weave, or all one way, in a frame of stone, with places left open for a tree or a drain.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { deckTiles } from 'roamwright/geometry/props/deck-tiles.js';

deckTiles(new GeometryBuilder(), { wide: 9, deep: 7, open: [[1.2, 0, 1.4, 1.4]] }); // round a tree
deckTiles(new GeometryBuilder(), { wide: 4, deep: 2, woven: false, slats: 3, wood: 0xa98a63, frame: 0 }); // boards before a door
deckTiles(new GeometryBuilder(), { wide: 6, deep: 2, side: 1, slats: 4, open: [[-2, 0, 0.4, 0.4], [2, 0, 0.4, 0.4]] }); // two drains

buildThing(new GeometryBuilder(), 'courtTree', { high: 7 }); // a courtyard
buildThing(new GeometryBuilder(), 'courtTree', { high: 3, boughs: 9, limbs: { forks: 2, rise: 0.32 } }); // an orchard
buildThing(new GeometryBuilder(), 'courtTree', { high: 11, boughs: 34, bark: 0xc2bba8, limbs: { rise: 1.2 } }); // a birch avenue
```

## A thing built from a few recipes, in a page that is not to load all of them

`buildFrom` of `geometry/props/barrel-kind.js` ([Wholes](whole.md)). The barrel's recipe, and the call that builds a thing from a few recipes. A house kit stands barrels by its walls and is in a page's first load: it takes these two, and the furniture, vessels and lamps of `thing-kinds.js` are fetched with the first place that has any.

```js
import { BARREL, buildFrom } from 'roamwright/geometry/props/barrel-kind.js';

buildFrom({ ...BARREL, tun: { title: 'Tun', usual: { wide: 1.4, high: 1.7 }, recipe: BARREL.barrel.recipe } }, into, 'tun');
```

**Gives back:** The joints of its parts, by which more can be set on it.

## A throne or a seat made of bones, for a goddess, a necromancer or a chief

`boneThrone` of `geometry/props/bone-throne.js` ([Parts](part.md)). A throne of bones: a plain seat of blocks gone into shadow, clad on every side in long bones that lean and cross, some of them healed wrong, its arms ending in fists of small ones and its back going up past the head in ribs that lean out and turn back on themselves.

```js
import { GeometryBuilder } from 'roamwright';
import { boneThrone } from 'roamwright/geometry/props/bone-throne.js';

boneThrone(new GeometryBuilder(), { wide: 1.7, back: 2.5 });
boneThrone(new GeometryBuilder(), { wide: 1, deep: 0.9, seat: 0.45, back: 1.4, crown: 0, thickly: 0.6 }); // a chief's
```

## A tool or a weapon, as it is or with a part changed

`buildTool` of `geometry/props/build-tool.js` ([Wholes](whole.md)). The calls that build a tool or a weapon: one of the engine's (tool-kinds.js) or a world's own, its sheath, and one that lies on a table.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const into = new GeometryBuilder();
buildTool(into, 'hammer', { wood: 0x3f6fae, head: { size: 1.4 } });
const hammer = into.build();
```

**Gives back:** The joints of each part. **Shown by:** [scenes-bench.js](../../examples/scenes-bench.js), [scenes-tailor.js](../../examples/scenes-tailor.js).

## A tor, a stack or a stretch of cliff that stands by itself

`crag` of `geometry/props/crag-part.js` ([Parts](part.md)). A crag of bedded rock that stands by itself: a tor, a sea stack, a stretch of cliff with ground all round it. The kinds `crag` and `rockFace` (rock-kinds.js) are made with it.

```js
import { crag } from 'roamwright/geometry/props/crag-part.js';

const { front, top } = crag(into, { wide: 14, high: 7, beds: 6, dip: 0.2, stone: 0x8f8a80 });
```

## A trodden road, a drove or a causeway of mud over a plain or a flood, with ragged edges

`beatenWay` of `geometry/props/beaten-way.js` ([Parts](part.md)). Ways that feet and hooves have made: a broad strip of trodden earth, paler or redder than the land beside it, whose edges are ragged and whose middle lies a little higher. It lies on level ground, or floats on a flood; the clods and rags that come away from its sides are a part of their own, so that a scene may let them drift.

```js
import { GeometryBuilder } from 'roamwright';
import { beatenWay, wayRags } from 'roamwright/geometry/props/beaten-way.js';

const told = { long: 118, wide: 5.4, spreads: 0.02, wanders: 0.8, earth: 0x8f6150 };
beatenWay(new GeometryBuilder(), told);
wayRags(new GeometryBuilder(), { ...told, side: -1 });
```

## A washing machine, a dryer, a built-in oven with a microwave, a bed with drawers under it

`frontLoader` of `geometry/props/dwelling-parts.js` ([Parts](part.md)). What a home of today has that no other room does: a washing machine or a dryer, a column with an oven and a microwave in it, a bed on drawers. Each stands upright at its joint, x across and its front to +z; the bed lies along z, its head to -z.

```js
import { GeometryBuilder } from 'roamwright';
import { frontLoader } from 'roamwright/geometry/props/dwelling-parts.js';

const into = new GeometryBuilder();
frontLoader(into, { ajar: 0.6 }); // its round door stands open
```

## A waste bin with a lid or a bag, a wet floor sign, a mop and bucket, a cage for bags of rubbish

`lidBin` of `geometry/props/cleaning-parts.js` ([Parts](part.md)). What a house is kept clean with: a bin with its lid, square on wheels or round with a bag in it, the folded sign that warns of a wet floor, a mop in its bucket, and the cage of bars where the bags wait to be fetched. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { barredCage, lidBin, mopBucket } from 'roamwright/geometry/props/cleaning-parts.js';

const into = new GeometryBuilder();
lidBin(into, { round: true, wide: 0.5, high: 0.7, opened: 0 });
mopBucket(into, { color: 0x2f6fb0 });
barredCage(into, { wide: 3, deep: 1.1, high: 1.5, every: 0.4 });
```

## A well, a drinking trough, a bale of straw, straw on a stable's floor, a plough left standing

`wellCurb` of `geometry/props/farmyard-parts.js` ([Parts](part.md)). What stands about a farmyard, a stable or an inn's court: a well with its curb of stones and its windlass, a trough of stone or of planks, a bale of straw or hay in its cords, straw strewn over a floor, and a plough.

```js
import { GeometryBuilder } from 'roamwright';
import { bale, trough, wellCurb, windlass } from 'roamwright/geometry/props/farmyard-parts.js';

const yard = new GeometryBuilder();
const { foot } = wellCurb(yard, { wide: 2, high: 0.8, stone: 0xb3a78c });
windlass(yard, { fits: foot, high: 2.3 }); // its posts stand on either side of the curb
trough(yard, { long: 3, full: 0.7 });
bale(yard, { round: true, long: 1.2 });
```

## An abstract sculpture, a great draped or winged mass cut in flat planes

`facetedCast` of `geometry/props/faceted-cast.js` ([Parts](part.md)). A sculpture cut in flat planes: limbs, a cloak, a wing or a wave as angular masses that run into each other, as the abstract bronzes before halls and on squares of the last century have them. Each mass goes along a line, broad and thick as each of its places says, its corners set off by chance so that no two of its planes are alike.

```js
import { facetedCast } from 'roamwright/geometry/props/faceted-cast.js';
import { createStatue } from 'roamwright/rendering/people/statue.js';

const wave = facetedCast({
  seed: 3,
  masses: [
    { line: [[-1, 0, 0, 0.5, 0.3], [-0.6, 2, 0, 0.7, 0.4], [0.6, 2.9, 0, 0.8, 0.3], [1.6, 2, 0, 0.1, 0.1]] }, // up, over and down to a point
    { line: [[-2, 0.2, 0, 0.8, 0.6], [2, 0.2, 0, 0.8, 0.6]], sides: 4, rough: 0 }, // the block under it
  ],
});
const statue = createStatue({ figure: wave, tall: 3, base: null });
```

**Gives back:** Every plane with corners of its own, so that it is lit as a plane. **Shown by:** [bilkent/gate-circle.js](../../examples/bilkent/gate-circle.js).

## An arch or a gate of bones, bundles of them twisted round one another

`archLine` of `geometry/props/bone-arch.js` ([Wholes](whole.md)). An arch of bones that twist together as they climb and meet at its crown, heaped at its feet: a gate of the dead, a hall of tusks, a bridge's end in a charnel land. Its bones go into a sink one by one, so that a world draws them as copies (`createRemains`) or into one mesh. `archLine` says where along it a thing stands: a face that looks out of it, a lamp, a hanging; `archSeat` how a thing lies on it: a body, a vine.

```js
import { archLine, buildBoneArch } from 'roamwright/geometry/props/bone-arch.js';
import { createRemains } from 'roamwright/geometry/props/remains.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const bones = createRemains(), shape = { radius: 2.5, spring: 3.7 };
buildBoneArch(bones, { ...shape, random: mulberry32(7) });
const { long, at } = archLine(shape), crown = at(long / 2, 0.6, 0); // [x, y, z] metres
```

**Gives back:** How long it is, and the place `s` metres along it, `out` metres outside the line and `depth` towards +z.

## An escape stair of steel on the back or the gable of a house of today

`fireStair` of `geometry/props/fire-stair.js` ([Parts](part.md)). A stair of steel on the outside of a house, by which its floors are left when it burns: flights to and fro between landings, each landing at a floor's height before its door, in a cage of four posts with rails; or, where there is only a slot in the wall for it, one that winds round a post.

```js
import { GeometryBuilder } from 'roamwright';
import { fireStair, spiralFireStair } from 'roamwright/geometry/props/fire-stair.js';

fireStair(new GeometryBuilder(), { floors: 5, each: 2.9, color: 0xa8322c }); // five floors, painted red
fireStair(new GeometryBuilder(), { floors: 3, each: 3.2, wide: 5, barred: true }); // with upright bars from top to foot
spiralFireStair(new GeometryBuilder(), { floors: 4, each: 2.9, wide: 2 }); // in a slot two metres broad
```

## An exhibition, a museum or a showroom: plinths, glass cases, screens, framed pictures and the lamps on them

`plinth` of `geometry/props/exhibit-parts.js` ([Parts](part.md)). What an exhibition is hung on and stands on: a plinth, a glass case over it, a screen on feet with pictures on both sides, a frame round a picture, a rail under the ceiling with lamps that point where they are told.

```js
import { displayScreen, framedPicture, pictureSpace, plinth, vitrine } from 'roamwright/geometry/props/exhibit-parts.js';

const { top } = plinth(into, { wide: 0.4, high: 1.05 });
vitrine(into, { at: top.at, fits: top, high: 0.35 }); // glass over what lies there
pictureSpace({ ceiling: true, high: 0.8, wireDrop: 0.2 }); // includes the top half of the rail
framedPicture(into, { ceiling: true, wireDrop: 0.2, broad: 0, mount: 0, shows: 'poster' }); // a banner at an exhibition
framedPicture(into, { wireDrop: 0.6, shows: 'plan', broad: 0 }); // on wires from a picture rail
framedPicture(into, { wireDrop: 1.2, wide: 2, high: 1, shows: 'land' });
framedPicture(into, { wide: 0.7, high: 0.9, shows: 'fields', frame: 0x1c1b1a }); // on a wall, its middle at the joint
```

## Bones lying about over an open ground

`strewBones` of `geometry/props/bone-field.js` ([Parts](part.md)). Bones lying loose over ground where many have died or been eaten: a battlefield years after, a beast's lair, the floor under a tower. Long bones and skulls, each of a shade of its own; near or far they are one drawn batch. (A few bones on a floor are the kind `strewnBones`; a heap is `emberBoneHeap` or `ashBoneMound`, geometry/props/bone-heaps.js.)

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { strewBones } from 'roamwright/geometry/props/bone-field.js';

strewBones(into, createUnitShapes(), { x: 0, z: 0, outer: 20, count: 300, groundAt, random: mulberry32(7) });
```

## Books on a shelf of my own, a scroll, papers, a bunch of feathers

`bookRow` of `geometry/props/book-parts.js` ([Parts](part.md)). What is written and read: books shut, open and in a row, scrolls, papers and quills. Each lies or stands at its joint, its front to +z.

```js
import { bookRow, quills } from 'roamwright/geometry/props/book-parts.js';

quills(into, { count: 3, long: 0.3, feather: 0x1c1c24 }); // a crow's
bookRow(into, { wide: 0.8 });
```

## Bowling balls in two cradles at the mouth of a ball return

`returnRails` of `geometry/props/ball-return.js` ([Parts](part.md)). The scoring end of a bowling alley. A pair of cradles leads out of a hood to a rounded stop. It stands on the approach, its mouth looking towards +z.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { returnRails, bowlingBall } from 'roamwright/geometry/props/ball-return.js';

buildThing(new GeometryBuilder(),'ballReturn',{ count: 7 });
buildThing(new GeometryBuilder(),'ballReturn',{ deep: 1.8, count: 3, shell: 0x707681 });
buildThing(new GeometryBuilder(),'bowlingRack',{ across: 3, down: 3, full: 1 });
const into = new GeometryBuilder();
const { cradles } = returnRails(into,{ count: 1 });
bowlingBall(into,{ at: cradles[0].at, colours: [0x009966] });
```

## Chain in a heap, over a grave, in a smithy or by an anchor

`chainHeap` of `geometry/props/chain-heap.js` ([Parts](part.md)). A heap of chain: strand over strand of it thrown down on one place, highest in its middle, as over something that is not to rise again, in a smithy's corner or by an anchor's windlass. One that hangs is the thing `chain`.

```js
import { GeometryBuilder } from 'roamwright';
import { chainHeap } from 'roamwright/geometry/props/chain-heap.js';

chainHeap(new GeometryBuilder(), { wide: 2.2, deep: 1, high: 0.5 }); // as long as somebody who lies under it
chainHeap(new GeometryBuilder(), { wide: 0.7, deep: 0.6, high: 0.2, strands: 6, link: 0.07 }); // what an ox was tied with
```

## Coins lying about, a heap of them in a chest or on a floor, or rows of coins, discs or scales over a body, a limb or a helmet

`layCoin` of `geometry/props/coin-parts.js` ([Parts](part.md)). Struck coins, one by one or laid in rows over something round: a hoard, a mask of gold, a shirt of discs sewn on, the scales of a costume. They go into any sink with `add(geometry, color, matrix)`: a builder, or the instances of `createRemains` (`geometry/props/remains.js`), which draw a thousand of them as one. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { coinHeap, layCoin, layCoinRows } from 'roamwright/geometry/props/coin-parts.js';

const into = new GeometryBuilder();
layCoin(into, { at: [0.4, 0, 0], wide: 0.03 }); // one lying on its face
// a sleeve of them down a forearm, bare on the side that lies against the body
layCoinRows(into, { stations: [[0, 0.046, 0.047], [-0.14, 0.038, 0.04], [-0.24, 0.028, 0.033]], from: -0.6, to: 3.8, wide: 0.034 });
coinHeap(into, { wide: 0.7, deep: 0.45, high: 0.06, count: 90 }); // what fills a chest
```

## Hands and people that find the table beside them, and keep out of it

`furnitureTop` of `geometry/props/furniture-tops.js` ([Parts](part.md)). Where a place's furniture has its tops: the boards of its tables, benches, counters and beds and the bars of its rails, each noted by whatever builds it, so that people keep their bodies out of it and lay their arms on it (figure-at-furniture.js). Every length is metres in the world, `turn` radians about the vertical.

```js
import { furnitureTop, topsWithin } from 'roamwright/geometry/props/furniture-tops.js';

const tops = [furnitureTop({ x: 2, z: 0, hx: 0.8, hz: 0.5, top: 0.76, under: 0.7 })], // a table 1.6 m by 1 m
  beside = [];
if (topsWithin(tops, { x: 1, z: 0, reach: 0.4, low: 0.5, high: 1.1 }, beside)) console.log(beside[0].top);
```

## Ladles on a rail, knives on a rack, a chopping board, a pile of plates, a rack of glasses, bottles on a shelf, salt and napkins, a price card

`hookRail` of `geometry/props/cookware-parts.js` ([Parts](part.md)). What lies and hangs about where many are cooked for: a rail of ladles, a rack of knives, a board with something cut on it, dishes in a pile, glasses in a rack, a stand with salt and napkins, a card that tells a price. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { dishPile, hookRail } from 'roamwright/geometry/props/cookware-parts.js';

const into = new GeometryBuilder();
dishPile(into, { count: 30, wide: 0.24 }); // plates
hookRail(into, { wide: 0.8, tools: ['pan', 'pan', 'whisk'] }); // its joint is on the wall
```

## Melons, gourds, pumpkins or a wild vine that runs along the ground

`creepingVine` of `geometry/props/creeping-vine.js` ([Parts](part.md)). A vine that creeps over the ground: its runners from the root outwards, winding, with its fruit lying along them. It bears no leaves of its own: it gives back where they stand, for the plants of the place, a garden's or a meadow's, to be drawn as copies there.

```js
import { GeometryBuilder } from 'roamwright';
import { creepingVine } from 'roamwright/geometry/props/creeping-vine.js';

const { leaves } = creepingVine(new GeometryBuilder(), { runners: 5, long: 4, fruit: 3, color: 0xbebe6c }); // [{ x, y, z, yaw }, ...]
```

## Models of houses in an architect's office or a school, on a table or under glass

`cardModel` of `geometry/props/card-models.js` ([Parts](part.md)). A model of a house or of a whole quarter, cut from white card and glued on a board: what stands on the benches and plinths of a school of architecture.

```js
import { cardModel } from 'roamwright/geometry/props/card-models.js';

cardModel(into, { shows: 'house', seed: 4 }); // storeys on posts, its roof lifted off beside it
cardModel(into, { wide: 0.9, deep: 0.7, shows: 'quarter', seed: 9 }); // blocks between streets, trees of wire
```

## One ghost, wraith or spirit that floats before somebody

`cowledShade` of `geometry/props/cowled-shade.js` ([Parts](part.md)). A cowled shade that hangs in the air upright: a narrow pointed cowl, open and hollow in front, gaunt shoulders, a shroud swept back that ends in rags, thin wisps streaming from it and two sleeves that reach ahead. A ghost, a wraith or a soul that circles somebody, where `shadeKnot` of torn-shade.js runs over the ground. It faces +z, its hem over the origin. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { cowledShade } from 'roamwright/geometry/props/cowled-shade.js';

const ghost = new GeometryBuilder();
cowledShade(ghost, { high: 1.8, wisps: 5, tones: { core: 0x9aa4b0, cloth: 0xb9c2ca, rim: 0xdfe5ea } }); // a pale one
```

## Paired bowling lanes with gutters, pin spots, tenpins and a numbered masking unit

`lanePair` of `geometry/props/bowling-lanes.js` ([Parts](part.md)). A pair of lanes from the pin deck to the foul line, facing +z. The middle of their footprint is the origin. The default dimensions follow the USBC Equipment Specifications, figure 28. Both decks share a covered return.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { lanePair, tenpin } from 'roamwright/geometry/props/bowling-lanes.js';

buildThing(new GeometryBuilder(), 'bowlingPair', { first: 5, text: 'Club' });
buildThing(new GeometryBuilder(), 'bowlingPair', { run: 12, left: [7, 10], right: [], mural: null });
const into = new GeometryBuilder();
const { spots } = lanePair(into, { run: 8, maple: 0xdabb8e });
for (const spot of spots) tenpin(into, { at: spot.at, stripe: 0x295470 });
```

**Shown by:** [bilkent/ankuva/cellar.js](../../examples/bilkent/ankuva/cellar.js), [bilkent/data/ankuva.js](../../examples/bilkent/data/ankuva.js).

## Planks and spars afloat after a wreck, jammed in a channel or heaped along a flood's edge

`flotsam` of `geometry/props/flotsam-parts.js` ([Parts](part.md)). Wreckage afloat: broken planks, spars and shingles that ride just awash, thrown together any way or carried along by a current. Each lies half under, a little tipped.

```js
import { flotsam } from 'roamwright/geometry/props/flotsam-parts.js';

flotsam(into, { wide: 40, deep: 26, count: 120 }); // after a wreck, on open water
flotsam(into, { wide: 12, deep: 80, count: 300, along: 0, strays: 0.5, keeps: (x) => Math.abs(x) > 3 }); // down both sides of a channel
```

## Seats side by side on one beam, for a waiting room or a station

`seatBeam` of `geometry/props/beam-seats.js` ([Parts](part.md)). A steel beam that carries seats side by side, on feet that leave the floor free to sweep: waiting rooms, stations, the rows of a stand.

```js
import { GeometryBuilder } from 'roamwright';
import { seatBeam } from 'roamwright/geometry/props/beam-seats.js';
import { shellSeat } from 'roamwright/geometry/props/tube-parts.js';

const into = new GeometryBuilder(),
  { seats } = seatBeam(into, { count: 4, tables: [3] }); // the last place is kept for a small table
for (const { at } of seats) shellSeat(into, { at, shell: 0x2f6d8f });
```

## Squared stone: a block, a slab, or the feet of a stone bench

`dressed` of `geometry/props/dressed-parts.js` ([Parts](part.md)). Stone that a mason has squared: blocks and slabs with eased edges, one by itself or several side by side, for benches, altars, plinths.

```js
import { dressed } from 'roamwright/geometry/props/dressed-parts.js';

const { top } = dressed(into, { wide: 1.6, deep: 0.45, high: 0.42, many: 2, thick: 0.22, stone: 0xd9d4c8 }); // two feet
dressed(into, { at: top.at, fits: top, wide: 1.9, high: 0.09, over: 0.03, stone: 0xd9d4c8 }); // and the slab on them
```

## Stone stools or still water in a court, a garden or a hall

`drumSeat` of `geometry/props/court-parts.js` ([Parts](part.md)). The stone things of a court: a seat turned like the drum of a column, and a basin filled to its brim.

```js
import { brimBasin, drumSeat } from 'roamwright/geometry/props/court-parts.js';

drumSeat(into, { wide: 0.45, high: 0.45, color: 0x222426 }); // a stool of black marble
drumSeat(into, { wide: 0.9, high: 0.4, waist: 0.8, of: 'polished' }); // for two in a museum's hall
brimBasin(into, { wide: 1.5, deep: 8 }); // still water before a door
brimBasin(into, { wide: 0.8, high: 0.9, color: 0xd8d0c0 }); // a font, a birds' bath, a stand to wash one's hands at
```

## The campfires of an army or a crowd, seen from far off

`distantFires` of `geometry/props/distant-fires.js` ([Parts](part.md)). The fires of a great camp seen from far off: a small flame each, hundreds of them in one mesh, laid on the ground where people sit. They are only what is seen of a fire from hundreds of metres away: one that is come near to is a `cookfire` with its effects and light (docs/make-a-thing.md). Worker-safe.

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

## The dried dead in a net, on a gallows or along a desert road, seen from some way off

`layDriedBody` of `geometry/props/dried-body.js` ([Parts](part.md)). A body dried to old leather in a few rags, hung by the neck or lying across what caught it: the dead of a gallows, a net or a desert, seen from some metres away. Dozens of them go into one mesh. One that is come near to is a figure of the engine's own people (docs/make-a-new-people.md).

```js
import { createUnitShapes } from 'roamwright';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { hangDriedBody, layDriedBody } from 'roamwright/geometry/props/dried-body.js';

const dead = new GeometryBuilder();
const shapes = createUnitShapes();
hangDriedBody(dead, shapes, { x: 0, y: 6, z: 0, drop: 2.4, turn: 0.4 });
layDriedBody(dead, shapes, { x: 3, y: 0.1, z: 0, turn: 1.2 });
```

## The feathers of an arrow or a bolt, or its head

`fletching` of `geometry/props/arrow-parts.js` ([Parts](part.md)). What flies from a bow, by its parts: the vanes at its tail, of feather or of bone, and the head let into its shaft. The shaft is a `haft`.

```js
import { GeometryBuilder } from 'roamwright';
import { fletching } from 'roamwright/geometry/props/arrow-parts.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const into = new GeometryBuilder();
buildTool(into, 'arrow', { fletching: { color: 0x8f3a2a } }); // held at its middle, its point ahead
fletching(into, { vanes: 2, of: 'bone', long: 0.09 }); // vanes for a shaft of my own
```

## The fire and the light of a brazier that stands in the open

`brazierFire` of `geometry/props/brazier-fire.js` ([Parts](part.md)). The fire of the engine's own standing brazier (`brazier`, geometry/props/street-kinds.js): where its coals lie over its feet, so that whoever sets one down in a street, on a wall or in a hall gets a fire that sits in its bowl. `fireOnCoals` (runtime/towns/effect-sites.js) is the same for any bed.

```js
import { brazierFire } from 'roamwright/geometry/props/brazier-fire.js';
const site = brazierFire({ x: 10, y: 2, z: 5 });
```

**Gives back:** The site, for the world's list; anything else told goes on it too (`space`, `pool`, `wood`).

## The foundations of a house or low walls laid bare on uneven ground, an old floor of heaved flagstones

`wallFeet` of `geometry/props/footing-parts.js` ([Parts](part.md)). The feet of walls that are gone, and the floors that lay between them: courses that stand no higher than a shin or a knee, block beside block, along as many lines as one likes at once, on whatever ground there is. One wall of them, a house's plan or a whole town's (`planBaredTown` of `bared-town.js`) is one part.

```js
import { wallFeet, wornPaving } from 'roamwright/geometry/props/footing-parts.js';

wallFeet(into, { lines: [[[-4, 3], [-4, -3], [4, -3], [4, 3], [1, 3]]], groundAt }); // a house's plan, open where its door was
wallFeet(into, { lines: [[[-20, 8], [20, 9]]], wide: 0.9, high: [0.5, 0.7], gone: 0.2 }); // what is left of a bank or a yard's wall
wornPaving(into, { wide: 13, round: 1, gone: 0.12, groundAt }); // a temple's floor, its flags heaved and some of them lost
```

## The front of a shop in a mall, a roller shutter, wall panels, an open grid ceiling, a sign that hangs over a way, the names of departments along a wall, a bumper along a counter

`shopFront` of `geometry/props/arcade-parts.js` ([Parts](part.md)). What a hall of shops is dressed with: the front of a shop in its frame with panes, a way in, its name over it and a shutter; walls of framed panels that are all of unlike sizes; an open grid for a ceiling, with boxes of light under it; boards that hang over a way; a band along a wall that names what is sold under it; a kerb with a bumper before what trolleys run into. Each stands at its joint, x along it and its front to +z.

```js
import { shopFront } from 'roamwright/geometry/props/arcade-parts.js';
import { letterRow } from 'roamwright/geometry/props/stroke-letters.js';

const { name } = shopFront(into, { wide: 7, high: 4, door: 2, at: null });
letterRow(into, { at: name.at, text: 'PAPATYA', high: 0.34, of: 'glow', color: 0xffffff });
shopFront(into, { wide: 5, high: 3.4, shut: 1 }); // after hours
```

## The lamps of a school, an office, a shop, a workshop, a station: ceiling lights, spots, shades, exit signs

`lightCase` of `geometry/props/electric-parts.js` ([Parts](part.md)). Lamps that burn by electricity: a case under a ceiling with a milky sheet, a grid of slats or bare tubes; a spot sunk into a ceiling, set under it or turned at a wall; a shade over a bulb on its cord; a low post beside a path; and a sign that shines from within. Lit they glow, unlit they are pale glass; the joint `flame` says where the light is, as with every lamp.

```js
import { GeometryBuilder } from 'roamwright';
import { cordShade, lightCase } from 'roamwright/geometry/props/electric-parts.js';

cordShade(new GeometryBuilder(), { shape: 'drum', wide: 0.92, high: 0.18, twin: true, diffuser: true }); // a gallery
cordShade(new GeometryBuilder(), { shape: 'cone', drop: 0.4 }); // over a kitchen table
cordShade(new GeometryBuilder(), { shape: 'bell', wide: 0.26, color: 0x586b5b, drop: 1.6 }); // a reading booth
lightCase(new GeometryBuilder(), { wide: 0.6, deep: 0.6, front: 'slats' }); // an office's
lightCase(new GeometryBuilder(), { wide: 0.18, deep: 1.5, front: 'tubes', tubes: 1, drop: 0.6 }); // a workshop's, on two wires
```

## The lines of a playing court on a floor or a yard, by the measures of its game, or of a ring to fight in

`courtPlan` of `geometry/props/court-lines.js` ([Parts](part.md)). The lines of playing courts as data, and the part that paints them: basketball, volleyball, badminton, tennis and handball by their rules' own measures, or a court of a world's own told in the same words. A court lies along x, its middle at the joint.

```js
import { courtLines, courtPlan } from 'roamwright/geometry/props/court-lines.js';

courtLines(into, { court: 'basketball', color: 0xf4f1e8, floor: 0xb98a58, around: 1.5 }); // on a floor of its own
courtLines(into, { court: 'badminton', around: 1.2, runoff: 0x395a83 }); // a blue border, existing floor within
courtLines(into, { court: 'volleyball', color: 0x2f5f9a }); // over another's, in its own color
courtLines(into, { court: { long: 18, wide: 6, lines: [{ ring: [0, 0], radius: 2 }, { from: [0, -3], to: [0, 3] }] } }); // for a duel
const { long, wide } = courtPlan('tennis'); // metres
```

**Gives back:** Its edge first; `[x, z]` metres.

## The place a part or a thing stands at, and which way it is turned

`standing` of `geometry/props/craft.js` ([Matter and motion](matter.md)). What the parts of a thing share as they are made: the builder of each stuff, the frame they stand in, and how use has left their wood.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

buildThing(into, 'chair', { at: standing(2, 0, -1, Math.PI / 2) }); // two metres to the right, turned a quarter
```

**Gives back:** A frame of its own. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## The skull of a great bird or a beaked lizard, the bones of a wing or a tail on the ground

`beakedSkull` of `geometry/props/beast-bones.js` ([Parts](part.md)). Bones of beasts that lie on open ground and follow it: the skull of one with a long parted beak, and the finger of a wing or a tail, bone by bone. Like the rest of the remains (`remains.js`) they write into a geometry builder or into `createRemains`. Worker-safe.

```js
import { createUnitShapes, GeometryBuilder } from 'roamwright';
import { beakedSkull, fingerBones } from 'roamwright/geometry/props/beast-bones.js';

const into = new GeometryBuilder(), shapes = createUnitShapes(), tone = [0.5, 0.45, 0.36];
beakedSkull(into, shapes, { x: 0, y: 0, z: 0, yaw: 0.6, tone, dark: [0.05, 0.04, 0.04] });
fingerBones(into, shapes, { x: 1, z: 0, yaw: 0, tone, groundAt: () => 0 });
```

## The small tools of a studio of drawing, model making or painting, on its tables and walls

`toolBoard` of `geometry/props/atelier-parts.js` ([Parts](part.md)). What lies about where people draw, cut and paint: a board that keeps every tool in its outline, a chest of flat drawers for sheets, a mat with its knife and rule among the scraps, pots of pencils and of brushes, tubes round a palette, a table lit from under, a lamp on two arms clamped to a table's edge.

```js
import { armLamp, cuttingSheet, lightTable, paintKit, planChest, pencilPot, toolBoard } from 'roamwright/geometry/props/atelier-parts.js';

toolBoard(into, { wide: 1.6, high: 1 }); // on a wall, its lower edge at the joint
const { top } = planChest(into, { drawers: 7 });
planChest(into, { suspended: true, drawers: 1, foot: 0, open: 0 }); // fixed by its top
cuttingSheet(into, { at: top.at, seed: 3 });
pencilPot(into, { holds: 'brushes', count: 9 });
```

## The tiled floor of a ruin, or tiles laid bare in the side of a pit

`brokenTiles` of `geometry/props/broken-tiles.js` ([Parts](part.md)). A tiled floor that has cracked and lost some of its tiles, following the ground it lies on, its tiles of two colours in turn and some of them with a figure on them.

```js
import { GeometryBuilder } from 'roamwright';
import { brokenTiles } from 'roamwright/geometry/props/broken-tiles.js';

const leaf = [[[-0.2, 0], [0.1, 0.12], [0.1, -0.12]]]; // corners in metres about the middle of its tile
brokenTiles(new GeometryBuilder(), { across: 9, along: 11, figure: leaf, groundAt: (x, z) => 0.1 * z });
```

## Thousands of soldiers or people on the horizon, far too many to draw as people

`distantFigure` of `geometry/props/distant-figure.js` ([Parts](part.md)). Somebody too far off for a face: what is left of a soldier, a pilgrim or a herdsman at eighty metres and more, in some two hundred triangles. Thousands of them, each a copy of one of a few, stand for the host behind the ranks one can see.

```js
import { GeometryBuilder } from 'roamwright';
import { distantFigure } from 'roamwright/geometry/props/distant-figure.js';

distantFigure(new GeometryBuilder(), { high: 1.8, cloth: 0x57554b, helm: 0x4e5148, spear: 3.4 });
```

## Inner parts that several share

- `geometry/props/bed-parts.js`: What beds are made from: a frame of one or more tiers, and what lies on it.
- `geometry/props/casework-parts.js`: What a cupboard is built from beside the box of `box-parts.js`: its doors and its drawers.
- `geometry/props/furniture-kinds.js`: The recipes of the engine's furniture: what people sit on, eat from, sleep in and keep their goods in, each a row of parts.
