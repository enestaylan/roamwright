---
title: geometry/props, s-z
---

# geometry/props, s-z

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/props/` whose name begins with s to z, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A basket's cane, a handle, a cork, what floats in a bowl, or the sherds of a broken jar

`wickerBody` of `geometry/props/ware-parts.js` ([Parts](part.md)). What else is on a shelf's pots and baskets: a body woven of cane, a handle and a cork; and a pot in pieces. The bodies of pots and casks are in `vessel-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { sherds, wickerBody } from 'roamwright/geometry/props/ware-parts.js';

const into = new GeometryBuilder();
wickerBody(into, { wide: 0.5, high: 0.4 });
sherds(into, { at: standing(1.4, 0, 0), wide: 0.5, flung: 1.6, color: 0xa8623c });
```

## A blind for a window: a roller, slats or upright strips

`windowBlind` of `geometry/props/window-blind.js` ([Parts](part.md)). What is drawn before a window of today: a cloth on a roller, level slats that tilt, or strips that hang side by side.

```js
import { GeometryBuilder } from 'roamwright';
import { windowBlind } from 'roamwright/geometry/props/window-blind.js';

windowBlind(new GeometryBuilder(), { wide: 1.2, high: 1.5, drawn: 0.4 }); // a cloth, let down less than half
windowBlind(new GeometryBuilder(), { wide: 1.2, high: 1.5, make: 'slats', tilt: 0.6, color: 0x9a7650 }); // of wood, half open
windowBlind(new GeometryBuilder(), { wide: 2.4, high: 2.2, make: 'strips', drawn: 0.5, tilt: 1.2 }); // pushed to one side
```

## A bone, a rib cage, a skeleton of my own

`ribcage` of `geometry/props/skeleton-parts.js` ([Parts](part.md)). Bones: a long bone, one from a point to another, a cage of ribs on its spine, hips, the bones of an arm or a leg as they lie, a fish's barbed spine. All lie on the ground, along x, the head to +x, as what is told of `skeleton` and `carcass` puts them together (remains-kinds.js).

```js
import { beastSkull } from 'roamwright/geometry/props/bone-parts.js';
import { ribcage } from 'roamwright/geometry/props/skeleton-parts.js';

const { neck } = ribcage(into, { long: 1.1, wide: 0.6, ribs: 12 });
beastSkull(into, { at: neck.at, long: 0.5, horns: 0.35 });
```

## A cable's way over a rail and the post it is made fast on: a fairlead, a roller, a bitt with rope wound round it

`cableCheeks` of `geometry/props/ship-cable.js` ([Parts](part.md)). Where a cable goes over a ship's side and is made fast: two cheeks of oak that stand out over the rail with a roller between them, and a bitt inboard with the cable's turns on it. A quay, a well's head or a tower's hoist can have them as well.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { cableBitt, cableCheeks } from 'roamwright/geometry/props/ship-cable.js';

const into = new GeometryBuilder();
const { lead } = cableCheeks(into, { at: standing(4, 2.9, 0, Math.PI / 2) }); // out over +x
cableBitt(into, { at: standing(3, 2, 0), from: [1.2, 1, 0] });
```

## A case of sheet metal, a pipe bent to a line, for a kitchen, a laboratory, a rack or a chair of my own

`metalBench` of `geometry/props/sheet-metal.js` ([Matter and motion](matter.md)). Sheet metal and tube: plates folded into cases, and pipes bent to a line with their corners rounded. What a kitchen, a laboratory, a locker, a rack or a steel chair is made from. All of one piece is of one tone, as rolled metal is, and not board by board as wood.

```js
import { GeometryBuilder } from 'roamwright';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { metalBench } from 'roamwright/geometry/props/sheet-metal.js';

const { casing, tube } = metalBench(new GeometryBuilder(), { seed: 1, detail: 0 }, 0xb4b8ba);
casing([-0.3, 0, -0.3], [0.3, 0.85, 0.3]); // a case of sheet steel
tube([[-0.3, 0.9, 0.3], [-0.3, 1, 0.4], [0.3, 1, 0.4], [0.3, 0.9, 0.3]], { thick: 0.025, bend: 0.04 }); // a rail before it
```

**Gives back:** `plate(from, to, wide, thick, more)` lays a plate as `timber` takes it; `casing(low, high, more)` a case between two corners, `more.against` the sides that nobody sees; `tube(points, { thick, bend, closed, sunk })` a pipe. `more.tone` is how bright a piece is beside the rest, `chance` the part's own stream.

## A cash machine, a ticket machine or a machine for parking

`serviceMachine` of `geometry/props/service-machine-parts.js` ([Parts](part.md)). A machine that serves whoever stands before it: a tall case with a lit head for its name, a screen that leans back in a recess, keys, slots with a light round them and a tray. Told small or large it is a bank's machine, one for tickets or for parking, or a post one checks in at.

```js
import { GeometryBuilder } from 'roamwright';
import { serviceMachine } from 'roamwright/geometry/props/service-machine-parts.js';

serviceMachine(new GeometryBuilder(), { wide: 0.7, high: 1.9, color: 0x1f4e79, keys: 0, screen: [0.5, 0.42] }); // for tickets
```

## A cask, a crate, a stall, a tent or a torch on open ground, in a page's first load

`standInStreet` of `geometry/props/street-kinds.js` ([Wholes](whole.md)). The recipes of what stands in streets, markets and camps: casks, crates, a stall and its goods, sacks, tents, a cookfire, a brazier, a torch on a pole. The builders of towns take them from this short list, which is in a page's first load; `THINGS` (thing-kinds.js) has them among all the others, fetched with the first room that has any.

```js
import { standInStreet } from 'roamwright/geometry/props/street-kinds.js';

standInStreet(kit, 'poleTorch', { x: 2, z: -1, long: 3 });
```

**Gives back:** The joints of its parts.

## A ceiling truss, a smoke detector, a camera, an air vent, an air conditioner, a cable duct or a waste bin

`ceilingTruss` of `geometry/props/service-parts.js` ([Parts](part.md)). The small services of a house of today, under its ceilings and along its walls: what warns of smoke, watches or carries the network, grilles for the air, the steel truss that carries the lights, the duct that wires run in, the unit that cools a room, and the bin by the door.

```js
import { GeometryBuilder } from 'roamwright';
import { airGrille, airUnit, ceilingHead, ceilingTruss, wasteBin, wireDuct } from 'roamwright/geometry/props/service-parts.js';

ceilingTruss(new GeometryBuilder()); // a lighting bar
ceilingTruss(new GeometryBuilder(), { long: 22, wide: 1.2, bays: 14, color: 0x918a78 }); // a hall
ceilingTruss(new GeometryBuilder(), { long: 3, wide: 0.16, bays: 12, of: 'wood', color: 0x976440 }); // a model bridge
ceilingHead(new GeometryBuilder(), {}); // it warns of smoke
ceilingHead(new GeometryBuilder(), { wide: 0.14, drop: 0.05, dome: 0.045, eye: 0x101214 }); // a camera
ceilingHead(new GeometryBuilder(), { onWall: true, dome: 0.045 }); // its centre on the wall, looking out
airGrille(new GeometryBuilder(), { wide: 0.6, deep: 0.6, make: 'rings' });
airGrille(new GeometryBuilder(), { make: 'swirl' }); // a round ceiling diffuser
wireDuct(new GeometryBuilder(), { wide: 3, sockets: 1.2 });
airUnit(new GeometryBuilder(), {});
wasteBin(new GeometryBuilder(), { square: true, lid: 'swing', high: 0.62 });
```

## A chair, a stool or a table of bent steel tube, with a moulded shell, an arm to write on or a coated top

`tubeFrame` of `geometry/props/tube-parts.js` ([Parts](part.md)). What a seat or a table of bent steel tube is put together from: its frame, a moulded shell to sit in, an arm to write on and a coated top. Each stands upright at its joint, x across and its front to +z, and gives back the joints the next part stands on.

```js
import { GeometryBuilder } from 'roamwright';
import { shellSeat, tubeFrame } from 'roamwright/geometry/props/tube-parts.js';

const into = new GeometryBuilder(),
  { top } = tubeFrame(into, { stance: 'cantilever', high: 0.45, color: 0x2b2d30 });
shellSeat(into, { at: top.at, wide: 0.46, deep: 0.44, shell: 0xb8432f });
```

## A clay tablet covered in signs, or a bundle of scribers, arrows or roots bound with cord

`clayTablet` of `geometry/props/writing-parts.js` ([Parts](part.md)). What is written with a point and not a pen: a tablet of clay pressed full of signs while it was wet, and a bundle of scribers, or of any other thin rods, bound with cord.

```js
import { GeometryBuilder } from 'roamwright';
import { clayTablet, rodBundle } from 'roamwright/geometry/props/writing-parts.js';

const into = new GeometryBuilder();
const { top } = clayTablet(into, { wide: 0.12, deep: 0.16 });
rodBundle(into, { at: top.at, count: 6 }); // the scribers lie on it
```

## A coffin or a tomb of stone, open or shut

`stoneCoffin` of `geometry/props/tomb-parts.js` ([Parts](part.md)). What a burial chamber is furnished with: a coffin hollowed out of stone, open or with its lid on, or pushed aside.

```js
import { stoneCoffin } from 'roamwright/geometry/props/tomb-parts.js';

stoneCoffin(into, { long: 2.2, lid: 0.16, aside: 0.7, turned: 0.4 }); // opened
```

## A concrete stand with room under it: its slab, parapet, cheeks, rails and raking piers

`shellPlan` of `geometry/props/stand-shell.js` ([Parts](part.md)). What carries a raked stand of concrete and closes it: a parapet before the first row with a cap on it, a cheek beside each end with a rail, the smooth slab one sees from below, and pairs of raking piers, padded where people play or walk between them. Under the high end of the rows is room to use.

```js
import { raisedRows } from 'roamwright/geometry/props/raised-rows.js';
import { shellPlan, standShell } from 'roamwright/geometry/props/stand-shell.js';

const told = { wide: 26, rows: 9, deep: 0.85, rise: 0.42, base: 0.8 };
raisedRows(into, { ...told, open: 'shell' }); // the treads and risers alone
standShell(into, { ...told, piers: 4, pad: 0xa02a30 });
const { underAt } = shellPlan(told); // how high the slab hangs over the floor, for whoever walks under it
```

**Gives back:** `under` its height behind the front of the first row, `underAt` the same by place in the frame of `raisedRows`, 0 beside the stand; `long` how far the stand goes back, `top` the height of its last row.

## A couch to be examined on, a hospital bed, a curtain round it, scales, a drip stand

`paddedTop` of `geometry/props/sickroom-parts.js` ([Parts](part.md)). What a doctor's room and a ward are furnished with: an upholstered top whose head end can be raised, the rail a curtain runs on round a bed, scales with a rod to measure how tall somebody is, and a stand for a drip.

```js
import { GeometryBuilder } from 'roamwright';
import { hanging } from 'roamwright/geometry/props/hanging-parts.js';
import { curtainRail, paddedTop } from 'roamwright/geometry/props/sickroom-parts.js';

paddedTop(new GeometryBuilder(), { wide: 0.9, deep: 2, raised: 0.7 }); // somebody sits up in it
const { spans } = curtainRail(new GeometryBuilder(), { runs: [[0, 0], [0, 2.2], [1.8, 2.2]] }); // round a corner
hanging(new GeometryBuilder(), { at: spans[0].at, fits: spans[0], long: 1.8 });
```

## A counter people slide a tray along, with sunk pans of food, a glass guard and warm lamps, or a bain-marie of my own

`counterCase` of `geometry/props/serving-parts.js` ([Parts](part.md)). What a serving line is put together from: the counter's case, the pans sunk into it, the glass over them, the rail a tray slides along and the lamps that keep the food warm. Each stands upright at its joint, x along the line and its front, where the guests pass, to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { counterCase, sunkPans, trayRail } from 'roamwright/geometry/props/serving-parts.js';

const into = new GeometryBuilder(),
  { opening, front } = counterCase(into, { wide: 2.4, opened: 0.7 });
sunkPans(into, { at: opening.at, fits: opening, pans: 5 });
trayRail(into, { at: front.at, fits: front });
```

## A cushion, the arm of a sofa, anything stuffed that must have no sharp edge

`softBox` of `geometry/props/soft-box.js` ([Parts](part.md)). A stuffed body with four corners: the seat, the arm or the back of a sofa, a pad, a pouffe. Its corners and its edges are round, its top is domed as filling domes it, and its sides belly out a little.

```js
import { GeometryBuilder } from 'roamwright';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { softBox } from 'roamwright/geometry/props/soft-box.js';

softBox(new GeometryBuilder(), [0, 0.2, 0], [0.7, 0.18, 0.65], { crown: 0.03 }, C(0xb08a58));
```

## A doll, a puppet's body, or a toy animal of cloth and fur

`clothDoll` of `geometry/props/toy-parts.js` ([Parts](part.md)). Toys and charms of cloth: a doll in a gown, hooded or with hair of yarn, and a beast sewn of rag and fur. A child's plaything, a witch's poppet, an offering at a shrine.

```js
import { GeometryBuilder } from 'roamwright';
import { clothDoll, ragBeast } from 'roamwright/geometry/props/toy-parts.js';

const into = new GeometryBuilder();
const { crown } = clothDoll(into, { cloth: 0x4a4552, hair: 0x241b15 });
ragBeast(into, { fur: 0x6d6459, ears: 0.05, tooth: 0xf3ecd8 });
```

## A fireplace in the middle of a room, a stove with a hood and a flue

`hoodedStove` of `geometry/props/tiled-stove.js` ([Parts](part.md)). An open stove that stands free in the middle of a room: a body clad in slabs, a firebox with glass before it, a hood that draws in to a neck, and a flue as long as the room is high. Its fire burns behind the glass, or its logs lie there cold.

```js
import { hoodedStove } from 'roamwright/geometry/props/tiled-stove.js';

hoodedStove(into, { wide: 1.1, flue: 2.6, lit: true });
```

## A garden pavilion over tables, a shade sail over a terrace

`roundPavilion` of `geometry/props/shade-parts.js` ([Parts](part.md)). Shade before a café or in a garden, that stands by itself: a round pavilion of iron under a pointed cloth with a scalloped hem, and a sail of taut cloth between masts, high at two corners and low at the other two.

```js
import { GeometryBuilder } from 'roamwright';
import { roundPavilion, shadeSail } from 'roamwright/geometry/props/shade-parts.js';

roundPavilion(new GeometryBuilder(), { wide: 3.6, color: 0x1d7a68 });
shadeSail(new GeometryBuilder(), { wide: 5, deep: 5, color: 0xf0ede4 }); // one of a row
```

## A garden table, a heater for a terrace

`slatTable` of `geometry/props/terrace-parts.js` ([Parts](part.md)). What stands on the terrace of a café beside its parasols: a table with a top of slats that lets the rain through, a heater on a post, and one that glows under the roof.

```js
import { patioHeater, slatTable } from 'roamwright/geometry/props/terrace-parts.js';

slatTable(into, { wide: 1.2, deep: 0.7 });
patioHeater(into, { lit: true });
```

## A glazed gable over an entrance, a mesh or truss facade, a sign on a roof, a flower badge

`gableCanopy` of `geometry/props/steel-front-parts.js` ([Parts](part.md)). What a shopping centre, a station or a stadium wears before its walls: a glass gable on dark steel over its entrance, a screen of steel mesh on crossed struts, the frame of a sign on its roof, a badge of petals. Each stands at its joint, x along it and its front to +z.

```js
import { gableCanopy } from 'roamwright/geometry/props/steel-front-parts.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

gableCanopy(into, { wide: 16, deep: 6, eaves: 8.5, rise: 2.8 });
buildThing(into, 'roofSign', { wide: 20, first: { text: 'NORTH' }, second: { text: 'GATE' } }); // letters on a black board on its legs
```

## A handle, a blade, or a tool's head

`haft` of `geometry/props/tool-parts.js` ([Parts](part.md)). What tools and weapons are put together from: a haft or a hilt for the hand, and what stands on its end. The middle of the grip is the origin and +z the way to the working end, as in a hand; x is the way a blade's flats face, and y runs across the knuckles, edge to edge.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { haft } from 'roamwright/geometry/props/tool-parts.js';

const into = new GeometryBuilder();
const { top } = haft(into, { ahead: 0.6, wood: 0x8a6a44 }); // where a head stands: top.at
```

**Shown by:** [scenes.js](../../examples/scenes.js).

## A harness, a sling, reins or a belt laid where I say; an iron crook, a hook, a stay or a rail

`strapThrough` of `geometry/props/strap-part.js` ([Parts](part.md)). What is laid through places: a strap, as of a harness over a chest, a sling, reins, a belt that lies where it was dropped, flat on what it goes round, broad side outwards, worn paler at its edges, sound or torn at its ends; and a rod, as of a crook, a hook, a rail or a stay.

```js
import { GeometryBuilder } from 'roamwright';
import { rodThrough, strapThrough } from 'roamwright/geometry/props/strap-part.js';

// over a shoulder and down to the hip, its broad side away from the middle of the chest
const through = [[-0.1, 0, 0.09], [0.05, 0.26, 0.11], [0.1, 0.4, 0], [0.05, 0.24, -0.1]];
strapThrough(new GeometryBuilder(), { through, about: [[-0.09, 0.2, 0], [0.09, 0.2, 0]], broad: 0.034 });
rodThrough(new GeometryBuilder(), { through: [[0, 0, 0], [0, 1.8, 0], [0.05, 1.94, 0], [0.22, 1.9, 0]], thick: 0.016 }); // a crook
```

## A hole broken through a wall, with its bricks lying before it

`holeThrough` of `geometry/props/wall-hole.js` ([Parts](part.md)). Where something has gone through a wall: a hole with the broken ends of its courses, the dark behind it, and its bricks on the ground before it.

```js
import { GeometryBuilder } from 'roamwright';
import { holeThrough } from 'roamwright/geometry/props/wall-hole.js';

holeThrough(new GeometryBuilder(), { wide: 2.4, high: 2, brick: [0.5, 0.25, 0.3], stone: 0xb9ad98, fallen: 30 }); // a wall of blocks
```

## A hoop, a net, wall bars, a table for table tennis, weights or a treadmill

`ballHoop` of `geometry/props/sport-parts.js` ([Parts](part.md)). What stands in a sports hall or a yard to play and train at: a hoop on its arm, a net between posts, bars up a wall, a table to play over, benches and racks of weights, a moving belt to run on.

```js
import { ballHoop, courtNet, wallBars } from 'roamwright/geometry/props/sport-parts.js';

ballHoop(into, { held: 'wall', reach: 1.6 }); // its joint is the foot of the wall; the ring hangs before it
ballHoop(into, { held: 'post', high: 2.6, board: 1.1 }); // in a schoolyard
courtNet(into, { wide: 9.5, high: 2.43, deep: 1 }); // volleyball's
courtNet(into, { wide: 10, high: 1.1, deep: 1.05, broad: 0.2 }); // stretched across a stream to catch what comes down it
wallBars(into, { bays: 6 });
```

## A horse's tail, a tassel or a plume of hair that hangs from something

`tassel` of `geometry/props/tassel-parts.js` ([Parts](part.md)). Hair and yarn that hang in a bunch: a horse's tail on a standard, a tassel on a curtain or a harness, a plume, a fly whisk.

```js
import { GeometryBuilder } from 'roamwright';
import { tassel } from 'roamwright/geometry/props/tassel-parts.js';

tassel(new GeometryBuilder(), { long: 0.7, thick: 0.07, hair: 0x2b211b }); // a horse's tail, tied at its root
```

## A jar, a bowl, a barrel or a table leg from its outline

`hollow` of `geometry/props/turned.js` ([Matter and motion](matter.md)). What is made round: thrown on a wheel, turned on a lathe, blown, beaten, put together from staves. Each from a profile, the outline of its side from the foot to the rim; and the bent rod of a handle.

```js
import { hollow } from 'roamwright/geometry/props/turned.js';

const wall = hollow([[0.1, 0, 0.8], [0.18, 0.15, 1], [0.12, 0.32, 1]], 0.01); // up the outside and down within
```

**Gives back:** The whole of it.

## A landing stage on piles, or a track of logs over a bog

`buildTimberDeck` of `geometry/props/timber-deck.js` ([Parts](part.md)). Floors of timber on piles, and a track of logs over soft ground.

```js
import { buildTimberDeck } from 'roamwright/geometry/props/timber-deck.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildTimberDeck(into, { width: 3, length: 8, top: 0.6, bottom: -1.5 }, mulberry32(4));
```

## A lattice or fretted screen, a folding screen, a grille of stars, or a round of stars on a wall

`frettedScreen` of `geometry/props/star-work.js` ([Parts](part.md)). Work of straight bars and lines that cross into figures: a lattice screen of one leaf or of many that fold, and a round of stars for a wall.

```js
import { GeometryBuilder } from 'roamwright';
import { frettedScreen, starRoundel } from 'roamwright/geometry/props/star-work.js';

const into = new GeometryBuilder();
frettedScreen(into, { wide: 4, high: 1.6, leaves: 4, fold: 0.3 }); // stands folded, and by itself
frettedScreen(into, { wide: 0.6, high: 0.9, pattern: 'diamond', each: 0.12 }); // the grille of a confessional
frettedScreen(into, { wide: 2, high: 2, pattern: 'square', each: 0.25, foot: 0 }); // what a rose climbs up
starRoundel(into, { wide: 1.2, points: 16, skip: 6 }); // its back at the wall, its middle at the joint
```

## A lookout's basket on a mast, a tower or a tree; a steering sweep over the stern of a ship, a boat or a raft

`lookoutBasket` of `geometry/props/ship-lookout.js` ([Parts](part.md)). What a ship's people rig up for themselves: a wide basket about a mast for a lookout, higher or broader than any crow's nest she was built with, and a long sweep over her stern to steer her by. Neither asks for a hull of the engine's: each stands wherever it is put, so that a tree, a tower or a raft can have one.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { lookoutBasket, sternSweep } from 'roamwright/geometry/props/ship-lookout.js';

const into = new GeometryBuilder();
lookoutBasket(into, { at: standing(0, 17, 0), wide: 2.6 }); // its floor seventeen metres up
sternSweep(into, { from: [0, 3.4, 8], to: [0, -0.8, 13] }); // from the helmsman's hands to under the water
```

## A market stall that is shut for the night under a cloth

`stallCover` of `geometry/props/stall-cover.js` ([Wholes](whole.md)). A market stall's night cover, by itself: a page lays it over stalls that its workers have built.

```js
import { stallCover } from 'roamwright/geometry/props/stall-cover.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

stallCover(kit, mulberry32(3));
```

## A mask, a bandage, a dressing or a padded cap that nobody wears yet; blood or wine soaked into a shirt; a skull broken in

`faceMask` of `geometry/props/worn-parts.js` ([Parts](part.md)). What a head wears, made to lie, hang or be worn by itself: a mask with what is painted on it and where it is cracked, a strip of cloth wound round a brow, a padded cap sewn of gores; and what a body bears: a stain in its shirt, a wound in its skull. A person's own hat and mask are fitted to the head (`people/`); these are things, to be found on a table, at a belt or on a body that is not the engine's.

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

## A name over a door, a room's number, a word on a sign, a shop or a plinth

`letterRow` of `geometry/props/stroke-letters.js` ([Parts](part.md)). Letters made of strokes: a name over a door, the number of a room, a word on a plinth. Painted flat or standing out as solid letters, in mixed case or capitals with figures, marks and the accents of many tongues; the breadth of the stroke, the space between letters and how broad they run are told. Up close they are true edges, with no picture to blur.

```js
import { GeometryBuilder } from 'roamwright';
import { letterRow } from 'roamwright/geometry/props/stroke-letters.js';

letterRow(new GeometryBuilder(), { text: 'LIBRARY', high: 0.4, out: 0.04, of: 'iron', color: 0x2b2d30 }); // solid, on a wall
letterRow(new GeometryBuilder(), { text: 'Studio', capitals: false, high: 0.25 });
letterRow(new GeometryBuilder(), { text: 'OPEN', high: 0.3, out: 0.03, rim: 0.35, rimColor: 0xd8b25a, color: 0x8a1f1f }); // red letters edged with brass
letterRow(new GeometryBuilder(), { text: 'B-204', high: 0.05, stroke: 0.12, color: 0x1d3557 }); // painted, on a door's plate
```

## A nest of silk in a tree's forks

`silkNest` of `geometry/props/silk-nest-part.js` ([Parts](part.md)). The bags caterpillars spin in the forks of a bush or a tree, ragged and grey.

```js
import { bole } from 'roamwright/geometry/props/growth-parts.js';
import { silkNest } from 'roamwright/geometry/props/silk-nest-part.js';

const { boughs } = bole(into, { high: 4, boughs: 7, top: 'whole' });
for (const { at } of boughs) silkNest(into, { at, long: 0.7, odds: 0.5 }); // in every other fork
```

## A plank or a tile with softly lit edges and few corners

`writeSheet` of `geometry/props/shared-corners.js` ([Matter and motion](matter.md)). Writes the faces of a shape into a builder with the corners they share kept once, so that light runs smoothly over an eased edge and a board of many faces holds fewer corners than a plain box.

```js
import { writeSheet } from 'roamwright/geometry/props/shared-corners.js';

writeSheet(into, [[0, 1, 0], [1, 1, 0], [1, 1, 0.1], [0, 1, 0.1]], [0, 1, 0], [0.4, 0.3, 0.2]); // seen from both sides
```

## A pot, a jar or a cask of my own shape among a building's parts

`vessel` of `geometry/props/vessel-parts.js` ([Parts](part.md)). What pots, cups and barrels are made from: a body thrown or turned from a profile, one of staves and hoops, and a bail to carry it by. Each stands upright with its foot at the joint. Streets are full of them, so a page's first load has it; baskets, handles and corks are in `ware-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { vessel } from 'roamwright/geometry/props/vessel-parts.js';

const into = new GeometryBuilder();
vessel(into, { wide: 0.3, high: 0.4 });
const pot = into.build();
```

## A prop of a film or a play from rows of data, one that changes while it is seen, or a light with no body

`createStageProps` of `geometry/props/stage-props.js` ([Wholes](whole.md)). The props a scene brings with it: a thing built once each time it is asked for, a thing that changes by itself while it is on stage, and a light that stands or is carried without a body of its own. Each is a group with what a stage reads of it in its `userData`: `tick(dt)` called every frame it is seen, `light` the light it sheds, and whatever a hand wants to know of it.

```js
import { createStageProps } from 'roamwright/geometry/props/stage-props.js';
import { createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';
import { MeshStandardMaterial } from 'three';

const plain = new MeshStandardMaterial({ vertexColors: true }),
  unlit = createUnlitMaterial(),
  { solid } = createStageProps({ material: () => plain, glow: () => unlit }),
  // rows of things and tools, as `buildGroup` takes them; what burns in them shines by itself
  supper = solid('Bread and a light', [{ thing: 'loaf' }, { thing: 'lantern', at: [0.3, 0, 0] }]);
scene.add(supper());
```

**Gives back:** `solid(name, build, meta)`: a maker of a prop in one piece. `since(group, step)`: a prop that changes with the seconds it has been shown. `shed(name, light)`: a maker of a light with no body. `moving(name, make, how)`: a maker of a prop that has an `update` of its own. `sinceCue(name)`: how long ago a scene cued something.

## A radiator, a hose cabinet, an alarm, a socket, a switch or a room's plate for a wall

`radiatorBody` of `geometry/props/wall-fittings.js` ([Parts](part.md)). What is fixed to the walls of a corridor or a room of today: radiators, cases with a door for a hose or first aid, small boxes with a button, sockets or switches, and the plate with a room's number.

```js
import { GeometryBuilder } from 'roamwright';
import { radiatorBody, wallCase, wallPlate } from 'roamwright/geometry/props/wall-fittings.js';

radiatorBody(new GeometryBuilder(), { wide: 1.4, high: 0.6 });
wallCase(new GeometryBuilder(), { color: 0xb3261e, holds: 'hose', open: 1.2 });
wallPlate(new GeometryBuilder(), { wide: 0.24, high: 0.24, band: 0, sign: 'warning', color: 0xf1c237 });
```

## A scimitar, a billhook, a stone axe or a war hammer with my own measures

`sweptKind` of `geometry/props/weapon-kinds.js` ([Wholes](whole.md)). Rows of weapons that are made alike and differ in their measures: blades that sweep back or hook over on a wound grip, an axe of two stones, a great hammer. Each gives a row for `defineKind('tool', name, row)`, or for `buildTool` as it is (geometry/props/build-tool.js).

```js
import { buildTool } from 'roamwright/geometry/props/build-tool.js';
import { hookedKind, sweptKind } from 'roamwright/geometry/props/weapon-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('tool', 'corsairBlade', sweptKind('A corsair’s blade', { belly: 0.04, steel: 0x6a6d72 }));
defineKind('tool', 'billhook', hookedKind('A billhook', { long: 0.3, wide: 0.05 }));
buildTool(into, 'corsairBlade');
```

**Gives back:** The row.

## A screen, a keyboard, a laptop, a telephone, a projector and its sheet, for an office, a school, a shop or a control room

`flatScreen` of `geometry/props/screen-parts.js` ([Parts](part.md)). Screens and what is typed on: a flat screen on a foot, on a wall or on an arm, a keyboard, a mouse, a computer that opens, its case, a telephone, a projector under a ceiling and the sheet it throws its picture on. A lit screen shows a page, code, a chart, a picture, a receipt or a menu of tiles. It glows by itself and lights nothing.

```js
import { GeometryBuilder } from 'roamwright';
import { flatScreen } from 'roamwright/geometry/props/screen-parts.js';

flatScreen(new GeometryBuilder(), { wide: 1.4, high: 0.8, foot: 'wall', shows: 'menu', seed: 4 }); // on a wall, its middle at the joint
```

## A shield, to lean, lie or hang by itself

`shield` of `geometry/props/shield-parts.js` ([Parts](part.md)). A shield by itself, to lean on a wall, lie on a table or hang in a hall: a board, round, oblong or drawn out to a point, bent a little about the arm behind it, in one colour or in the fields of a device, with its rim, its boss and the grip and strap at its back.

```js
import { GeometryBuilder } from 'roamwright';
import { shield } from 'roamwright/geometry/props/shield-parts.js';

const into = new GeometryBuilder();
shield(into, { wide: 0.85, fields: [0x7a2f26, 0xc9b98a], leans: 0.25 }); // round, in halves, leaning on what is behind it
shield(into, { wide: 0.6, high: 1.05, shape: 'kite' });
```

## A shop or a coffee house: a menu board, a queue, tables, tub chairs and bins

`menuBoard` of `geometry/props/shop-parts.js` ([Parts](part.md)). What a shop or a café of today is fitted with beside its counter and its shelves (goods-shelves.js): a board over the counter with what there is, rails to queue between, a round table on one foot, a chair like a tub, bins in a row by what goes into them.

```js
import { footTable, menuBoard, sortingBins, tubChair } from 'roamwright/geometry/props/shop-parts.js';

tubChair(into, { cloth: 0x3f5a4a });
menuBoard(into, { panels: 3 }); // its joint is under its lower edge, on a wall
footTable(into, { wide: 0.7 });
sortingBins(into, { colors: [0x2f5f9a, 0x3f7a4a, 0xc79a2f] });
```

## A shop's sign over its door, a marquee's letters of bulbs, a sign lit by lamps on arms

`letterBulbs` of `geometry/props/sign-board-parts.js` ([Parts](part.md)). The sign of a shop: a flat board or a box that stands out of its wall, with rows of letters on it that are painted, raised, edged, lit from within or set with bulbs; the same words on its two ends for whoever comes along the wall; and lamps on arms over it. And the bulbs alone, along the strokes of any word.

```js
import { letterBulbs, signBoard, signLamp } from 'roamwright/geometry/props/sign-board-parts.js';

signBoard(into, { wide: 2.8, high: 0.9, color: 0x17181a, lines: [{ text: 'CINEMA', high: 0.6, bulbs: 0.07 }], lit: true }); // a word in bulbs
signBoard(into, { wide: 4, high: 0.8, deep: 0.9, color: 0x8d9396, arms: 3, ends: [{ text: 'BOOKS', high: 0.2 }], lines: [{ text: 'BOOKS' }] }); // a box
signBoard(into, { wide: 1.6, high: 0.4, of: 'wood', color: 0x5b4028, frame: 0.05, lines: [{ text: 'INN', out: 0.02, color: 0xd8b25a }] }); // cut in wood
signLamp(into, { armOut: 0.45, lit: true }); // over a poster
letterBulbs(into, { text: '24', high: 0.5, every: 0.05 }); // no board: on a wall, a stage, a cart
```

## A signpost or direction board, a directory of a building's floors, a wall clock, a scoreboard

`wayBoard` of `geometry/props/telling-parts.js` ([Parts](part.md)). What tells people something from afar: a board with the ways to places, the floors of a house and what is on each, a clock on a wall, the points of a game.

```js
import { GeometryBuilder } from 'roamwright';
import { clockFace, floorsBoard, pointsBoard, wayBoard } from 'roamwright/geometry/props/telling-parts.js';

wayBoard(new GeometryBuilder(), { rows: ['< LIBRARY', 'SPORTS HALL >'] }); // on two posts
wayBoard(new GeometryBuilder(), { rows: ['EXIT >'], posts: 0, wide: 0.9, each: 0.25, high: 0.3, color: 0x1f7a4a }); // on a wall
wayBoard(new GeometryBuilder(), { rows: ['P'], barred: true, wide: 0.34, each: 0.36, high: 1.1, posts: 1, deep: 0.32 }); // portable
floorsBoard(new GeometryBuilder(), { title: 'TOWN HALL', floors: [{ name: 'First floor', rooms: ['REGISTRY'] }, { name: 'Ground floor', tag: 'East', rooms: ['CASH DESK', 'LIFTS'] }] });
clockFace(new GeometryBuilder(), { wide: 0.4, hour: 10.15 });
pointsBoard(new GeometryBuilder(), { home: 48, away: 52, left: '07:35' });
```

## A single squared stone that is not a perfect box

`workedStone` of `geometry/props/worked-stone.js` ([Matter and motion](matter.md)). A block as a mason leaves it and as years wear it: its edges knocked off, no two of its corners quite alike. It has the corners of a plain box and stands where a box would, for whatever is near enough for its outline to be seen against something else: a door's jambs, a sill, a kerb, a step.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { workedStone } from 'roamwright/geometry/props/worked-stone.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const blocks = new GB();
workedStone(blocks, [0, 0, 0], [0.5, 0.3, 0.25], { chance: mulberry32(4) }, [0.34, 0.29, 0.21]);
```

## A slaughtered sheep, a goat or game hung up by its hind legs

`strungBeast` of `geometry/props/strung-beast.js` ([Parts](part.md)). A dead beast strung up by its hind legs: a sheep or a goat at a butcher's, a hare or a deer from the hunt, an offering on a pole. It hangs straight down from its joint, whatever way that looks.

```js
import { GeometryBuilder } from 'roamwright';
import { bole } from 'roamwright/geometry/props/growth-parts.js';
import { strungBeast } from 'roamwright/geometry/props/strung-beast.js';

const into = new GeometryBuilder(),
  { top } = bole(into, { high: 4, thick: 0.14, lean: 0.4 });
strungBeast(into, { at: top.at, drop: 0.5, hide: 0x8a7e68, horns: 0.2 });
strungBeast(into, { long: 0.32, legs: 1.5, drop: 0.1, hide: 0x7a6448 }); // a hare
```

## A sofa, an upholstered armchair, a seat with a high soft back

`sofa` of `geometry/props/sofa-parts.js` ([Parts](part.md)). A sofa and an armchair of today: a stuffed body on short feet, a cushion to sit on and one to lean against for each who sits there, arms or none.

```js
import { sofa } from 'roamwright/geometry/props/sofa-parts.js';

sofa(into, { seats: 2, cloth: 0xb08a58 });
sofa(into, { seats: 1, cloth: 0x4d5a3a, arms: 0 }); // a chair without arms
```

## A space frame of rods and ball joints under a wide roof

`spaceFrame` of `geometry/props/space-frame.js` ([Parts](part.md)). A space frame: rods in two layers with a ball where they meet, that carries a wide roof over a hall, a station or a showroom and is left to be seen. It hangs under its joint, long along x.

```js
import { spaceFrame } from 'roamwright/geometry/props/space-frame.js';

spaceFrame(into, { long: 25, wide: 9, bay: 2.3, high: 1.1, color: 0xe0ae1c });
```

## A sprig of juniper, a branch in a jug, green on a grave

`sprig` of `geometry/props/sprig-part.js` ([Parts](part.md)). A sprig broken off a bush: a twig that droops, with its needles or its leaves, to be stuck in a hat, laid on a grave or hung over a door.

```js
import { GeometryBuilder } from 'roamwright';
import { sprig } from 'roamwright/geometry/props/sprig-part.js';

const green = new GeometryBuilder();
sprig(green); // juniper
sprig(green, { long: 0.18, leaf: 0.03, broad: 0.5, leaves: 9, green: 0x6d8a4a }); // an olive branch
```

## A stick doll, a charm of twigs, a scarecrow no longer than a hand

`buildTwigDoll` of `geometry/props/twig-doll.js` ([Wholes](whole.md)). A doll of twigs bound with twine: crossed ribs, jointed limbs, every joint knotted, and a head with two dark loops for eyes.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildTwigDoll } from 'roamwright/geometry/props/twig-doll.js';

const doll = new GeometryBuilder();
buildTwigDoll(doll, { twig: 0x8a6a44 });
scene.add(new THREE.Mesh(doll.build(true), material));
```

## A stretcher, or somebody asleep or sick under a blanket

`carryingPoles` of `geometry/props/stretcher-parts.js` ([Parts](part.md)). What the sick and the hurt are carried on: two poles with the bars that hold them apart, and somebody who lies under a blanket, seen by the shape of it: for a stretcher, a hospital's cots, a camp asleep. Risen at one end and drawn together there, the poles are a travois.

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

`strungLine` of `geometry/props/strung-line.js` ([Parts](part.md)). A line hung between two hooks, slack as a rope is, with places all along it for what hangs there: small bulbs over the tables of a yard, lanterns, a row of washing or of paper flags. It runs along x, its hooks at the height of its joint.

```js
import { GeometryBuilder } from 'roamwright';
import { glowGlobe } from 'roamwright/geometry/props/light-parts.js';
import { strungLine } from 'roamwright/geometry/props/strung-line.js';

const into = new GeometryBuilder(),
  { hooks } = strungLine(into, { wide: 8, sag: 0.5, every: 0.7 });
for (const { at } of hooks) glowGlobe(into, { at, wide: 0.07 });
```

## A studio: a drafting table, a painter's easel, a photographer's backdrop and lights

`draftingTable` of `geometry/props/studio-parts.js` ([Parts](part.md)). What a studio of drawing, painting or photography is fitted with: a table whose board tilts under a rule, an easel on a frame that rolls, a wide paper that comes down a wall and runs out over the floor, cameras, lamps on stands or hung from a grid.

```js
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { backdropSweep, cameraBody, draftingTable, frameEasel, softLight } from 'roamwright/geometry/props/studio-parts.js';

const { board } = draftingTable(into, { tilt: 0.35 }); // a `drawnSheet` lies on it by that joint
draftingTable(into, { tilt: 0, rule: false, sideSpace: 0.48 }); // a place beside the drawing for a model
buildThing(into, 'drawingPlace', { tilt: 0, rule: false, sideSpace: 0.52, lamp: null }); // file under the board
frameEasel(into, { high: 2.2 });
backdropSweep(into, { wide: 2.7, paper: 0xdedbd4 });
cameraBody(into, { bodyWidth: 0.08, length: 0.05, finder: false, grip: false }); // compact camera
cameraBody(into, { length: 0.46, grip: false }); // long lens by a hide
buildThing(into, 'studioCamera', { high: 1.45, live: true });
buildThing(into, 'studioCamera', { high: 0.5, wide: 0.42, bodyWidth: 0.09, grip: false }); // tabletop
buildThing(into, 'studioCamera', { high: 1.8, length: 0.5, finder: false }); // at a race
softLight(into, { hung: true, high: 0.5, aim: -0.8 });
softLight(into, { tube: 0.05, tall: 1.4, aim: 0, light: 0xaaddff });
softLight(into, { high: 2.1, aim: -0.5, lit: true });
```

## A table, a chest, a jug: any furniture or small thing, as it is or with a part changed

`buildThing` of `geometry/props/thing-kinds.js` ([Wholes](whole.md)). The engine's things by name, and the one call that builds one of them, or a world's own. Their recipes are in furniture-kinds.js, gathering-kinds.js, stall-kinds.js, vessel-kinds.js, small-kinds.js, goods-kinds.js, light-kinds.js, camp-kinds.js, carried-kinds.js, cookshop-kinds.js, hall-kinds.js, street-kinds.js, cloth-kinds.js, remains-kinds.js, ruin-kinds.js, rock-kinds.js, growth-kinds.js, tube-kinds.js, desk-kinds.js, dining-kinds.js, door-kinds.js, corridor-kinds.js, service-kinds.js, lab-kinds.js, sickroom-kinds.js, hall-room-kinds.js, left-kinds.js, devotion-kinds.js and premises-kinds.js, made of the parts in the `-parts.js` modules beside them.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

const into = new GeometryBuilder();
buildThing(into, 'table', { wide: 1.6, wood: 0x6b4a2c, legs: { shape: 'turned' } });
const table = into.build();
buildThing(new GeometryBuilder(), 'slattedBench', { wide: 2, stone: 0xbfbcb2, board: { wood: 0x845233, planks: 6 } });
```

**Gives back:** The joints of its parts, by which more can be set on it. **Shown by:** [bilkent/dress.js](../../examples/bilkent/dress.js), [camps-shelters.js](../../examples/camps-shelters.js).

**Made of:**

- `geometry/props/atelier-kinds.js`: The recipes of what schools of art, design and building have in their rooms besides tables and easels: the tools and pots of a drawing studio, a weaver's and a tailor's machines, those of a print shop, casts in plaster, and walls where work is pinned up.
- `geometry/props/audience-kinds.js`: The recipes of what an audience and whoever speaks to it have: seats that fold, the desk before them, a floor that rises with both, a board to write on, and the bags they put down beside them.
- `geometry/props/cafe-kinds.js`: The recipes of a coffee house of today, inside and on its terrace: counter and chilled case, cups, sofas, low tables, a stove with a hood; tables of slats, heaters.
- `geometry/props/camp-kinds.js`: The recipes of what a camp is pitched from: tents, up and down, a tipi and a yurt, a hearth, meat drying, a cookfire with its pot, a log to sit on, a woodpile, each a row of parts.
- `geometry/props/carried-kinds.js`: The recipes of what people have in their hands in a film: a waterskin, a phial, a grenade of clay, a whistle, a shell, a brick, a card, a child, and what stands and lies about where they are: a door's leaf, a heap of chain, a throne of bones, a coin.
- `geometry/props/cloth-kinds.js`: The recipes of what hangs, flies and is tied: banners and flags on their poles, curtains and tapestries on their rods, washing and pennants on a line, canopies, nets, ropes, and what is wrapped in cloth.
- `geometry/props/cookshop-kinds.js`: The recipes of what stands where food is sold in the open: a canvas over tables, a grill with its fire, a skewer of meat and fruit.
- `geometry/props/cookware-kinds.js`: The recipes of what lies about where many are cooked for: ladles on their rail, knives, boards, piles of dishes, racks of glasses, bread, salt and napkins for a table, a card with a price, and what the place is kept clean with.
- `geometry/props/corridor-kinds.js`: The recipes of what is on the walls of a corridor and a room of today: radiators, a hose cabinet, first aid, a fuse box, an alarm, switches, sockets, a clock, a room's plate, a board of the house's floors and a name in solid letters, there or on the floor.
- `geometry/props/desk-kinds.js`: The recipes of what people work at and with in an office, a school or a shop: desks, cases of drawers, a filing cabinet, steel shelves, screens, shelves of files, keyboards, a laptop, a telephone, a projector with its sheet, and a whole place at a computer.
- `geometry/props/devotion-kinds.js`: The recipes of what a hall of prayer or of assembly is fitted with: a rowed carpet, a niche, steps to speak from, lattice screens, a round of stars, folded piers, a rest with its book and strings of beads.
- `geometry/props/dining-kinds.js`: The recipes of what makes one restaurant unlike the next: a booth round its table, bottles and glasses over a bar, a round kitchen under a lit hood.
- `geometry/props/door-kinds.js`: The recipes of doors of today as things by themselves: a room's door in its case, with a small pane and a grille or with panels, a pair of glazed doors, and a glass front with doors in it.
- `geometry/props/doorway-kinds.js`: The recipes of the doors that stand by themselves in a front: one that revolves, a wide one with a motor, a turnstile of bars.
- `geometry/props/dwelling-kinds.js`: The recipes of what stands in a home of today and in a residence of many rooms: machines for the laundry, a cupboard with ovens in it, a wardrobe, a bed on drawers, a run of desks under a shelf of boxes, a small refrigerator.
- `geometry/props/entrance-kinds.js`: The recipes of what stands at a public door and hangs over and beside it: canopies, a shop's sign, notice boards.
- `geometry/props/facade-kinds.js`: The recipes of what stands and hangs outside a house of today: drainpipes, what airs it from the roof, boards that show the way.
- `geometry/props/farmyard-kinds.js`: The recipes of what stands about a farmyard, each a row of parts: a well with a bucket on its rope, a trough, a bale, straw on a floor, a plough, a punt on the bank of its pond.
- `geometry/props/game-kinds.js`: Indoor games by name.
- `geometry/props/gathering-kinds.js`: What rooms have where people come together to listen, to learn a craft, to play, to buy or to pray, and what is at their doors, all by their names.
- `geometry/props/goods-kinds.js`: The recipes of what is set out with goods: shelves with jars, bottles and scrolls on them.
- `geometry/props/hall-kinds.js`: The recipes of what stands in a guards' hall, an armoury and a tomb: a rack with its swords, a shield, a helmet, a post to strike at, a fireplace, a coffin of stone and the dead in a shroud.
- `geometry/props/hall-room-kinds.js`: The recipes of what gives a hall of several storeys its shape: a wall with round heads in tiers, a tall window, a skylight, the edge of a gallery and a round stair, the relief on its wall and the green that stands and hangs in it; each may be set down by its name in a plan.
- `geometry/props/kitchen-kinds.js`: The recipes of a large kitchen's things: a stove with pots on it, a worktop, a sink, a hood, wire shelves, a refrigerator, and the machines of one that feeds hundreds.
- `geometry/props/lab-kinds.js`: Benches with cases, shelves, taps and basins, benches on legs with sockets in their aprons, fume cupboards, optical tables, microscopes, glassware and a safety shower.
- `geometry/props/left-kinds.js`: The recipes of what people leave behind them in a house of today: coats on their pegs and over a chair, umbrellas in a stand by the door.
- `geometry/props/library-kinds.js`: Where people read and where the books stand.
- `geometry/props/lift-kinds.js`: The recipes of lifts as one sees them from a floor, with the plate one calls them by and the number over the door.
- `geometry/props/light-kinds.js`: The recipes of what gives light: lamps, lanterns, torches, braziers and a censer, each a row of parts.
- `geometry/props/lived-kinds.js`: The recipes of what makes a room somebody's own: boxes, shoes put off, a rack of clothes to dry, small lights and prints on a wall, a soft toy.
- `geometry/props/lounge-kinds.js`: The recipes of what makes a court, a café or a lobby its own: chairs woven of cane, slats of wood on a wall or by themselves, sound-absorbing panels, beds of pebbles, decks of slatted tiles, round seats of stone, still water in a basin.
- `geometry/props/maker-kinds.js`: The recipes of what is built, soldered and cut where people learn to make things: boards of circuits, a place to solder at, small drawers, a lens on its arm, robots and a craft on rotors, a lathe, a mill and a grinder.
- `geometry/props/mall-kinds.js`: The recipes of what a shopping centre has before it and along its streets: the glass gable over its doors, a screen of mesh, its sign on the roof, its lamps, its water and the boxes with its makers' names.
- `geometry/props/market-kinds.js`: The recipes of a supermarket and of a hall of shops: long shelves, cold cabinets, freezers, stands of fruit, bread and fish, counters under glass, the till with its belt, trolleys and baskets, boards over the aisles, posters with a price, the names of departments along a wall; a shop's front with its name, panels, an open ceiling.
- `geometry/props/monument-kinds.js`: The recipes of what stands in squares to be looked at, without its figure: what a statue stands on, a pillar beside it.
- `geometry/props/music-kinds.js`: The recipes of what a concert, a music school, a church or a club has: pianos with their stools, a keyboard for a band, stands for notes, and the cases left about.
- `geometry/props/planter-kinds.js`: The recipes of what stands planted before a door or on a sill, and what is kept clipped in a garden's own earth.
- `geometry/props/premises-kinds.js`: What houses of today have where many people come: counters and a large kitchen with all that lies about in it, the doors that turn at their gates and the planters before them, tables to meet at, the instruments of a laboratory and a studio, pianos and what else music needs, what things are built and cut with, a washroom, low walls that part a hall, lifts, what a court or a lobby is made pleasant with, and what it is cleaned with, all by their names.
- `geometry/props/remains-kinds.js`: The recipes of what is left of the dead: skulls and bones by themselves, strewn or heaped, a skeleton as it lies, a beast's carcass, a grave.
- `geometry/props/restroom-kinds.js`: The recipes of a washroom: washbasins, closets, cubicles with one in each, and what hangs beside the basins.
- `geometry/props/rock-kinds.js`: The recipes of loose rock: a boulder to lean on, a slab, a stone set on its end, rubble, a cairn, a ring of stones, a crag, and a whole rock face.
- `geometry/props/ruin-kinds.js`: The recipes of ruins: a length of broken wall, a hole through one, a corner of a house, the shell of one with its floor, or burnt out, the footings that are left of it, a column snapped off or fallen.
- `geometry/props/service-kinds.js`: The recipes of the small services of a house of today: blinds, what hangs under a ceiling, a duct for wires, an air conditioner indoors, a card reader, a bin.
- `geometry/props/serving-kinds.js`: The recipes of a serving line and of what is carried away from it: warm, cold and plain counters that join end to end, the till, the stand of cutlery, a tray with a meal on it, a pile of trays, tea, coffee and water, and the trolley for the used ones.
- `geometry/props/shop-kinds.js`: The recipes of a shop's and a café's things: shelves with goods, a menu board, a queue, tables on one foot, tub chairs, bins.
- `geometry/props/sickroom-kinds.js`: The recipes of a doctor's room and a ward: a couch to be examined on, a hospital bed, the curtain round it, scales, a stand for a drip, a cabinet for medicines and a trolley.
- `geometry/props/sport-kinds.js`: The recipes of a sports hall and its changing rooms: courts, hoops, nets, wall bars, weights, a running belt, balls, the points of a game, lockers, benches, showers.
- `geometry/props/studio-kinds.js`: The recipes of what a studio, a workshop and an exhibition have: a drafting table, easels, a photographer's backdrop and lamps, a bench with its vice, machines, a kiln, a potter's wheel, plinths, glass cases, screens and framed pictures, models of card.
- `geometry/props/tube-kinds.js`: The recipes of furniture of bent steel tube: chairs with a moulded shell, with an arm to write on, on a turning star; stools, tables, and seats side by side on one beam.
- `geometry/props/workroom-kinds.js`: The recipes of what rooms for work and for guests have beside their chairs: a table to meet at, a padded chair and bench, a desk where one is received, a till, hoops and strings of light, and the instruments of a laboratory and a studio.

## A torc, an arm ring or a bangle of twisted wire

`torc` of `geometry/props/torc-part.js` ([Parts](part.md)). A torc: a ring of metal strands twisted together, open on one side, with a knob on each of its ends, for an arm or a neck.

```js
import { GeometryBuilder } from 'roamwright';
import { torc } from 'roamwright/geometry/props/torc-part.js';

const jewels = new GeometryBuilder();
torc(jewels); // for an arm, of silver
torc(jewels, { wide: 0.15, thick: 0.013, strands: 3, metal: 0xb8932f }); // for a neck, of gold
```

## A travois, a drag sledge of poles for a wounded or a sleeping person

`buildTravois` of `geometry/props/travois.js` ([Parts](part.md)). A travois: two shafts with leather webbing laced between them and a bar lashed across at either end, slings at its head for those who draw it; and the straps that hold somebody on it, by themselves, for they may be cut or snap. Both are laid against the back of whoever lies on it: heels at the origin, head up y, face to +z.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildTravois, buildTravoisStraps } from 'roamwright/geometry/props/travois.js';

const frame = new GeometryBuilder();
buildTravois(frame, { shaft: 0x6a5438 });
const straps = new GeometryBuilder();
buildTravoisStraps(straps); // hidden when he breaks them
```

## A tray with a meal on it, a pile of trays, or a trolley for the used ones

`tray` of `geometry/props/tray-parts.js` ([Parts](part.md)). A tray and what lies on it: the tray itself, the settings of a meal in their places, a pile of trays, and the trolley the used ones are pushed into. Each stands upright at its joint, x across and the eater's side to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { cutlery, tray } from 'roamwright/geometry/props/tray-parts.js';

const into = new GeometryBuilder(),
  { places } = tray(into, { wide: 0.46, deep: 0.36, color: 0x6b4a34 });
cutlery(into, { at: places[3].at }); // a fork, a knife and a spoon beside the plates
```

## A vestibule, a windbreak at an entrance, or the sides of a covered passage

`vestibuleSides` of `geometry/props/vestibule-sides.js` ([Parts](part.md)). The two short walls of a draught lobby, with a stone skirting on both faces. Its roof and what hangs across its mouth are separate parts.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { vestibuleSides } from 'roamwright/geometry/props/vestibule-sides.js';

const into = new GeometryBuilder();
vestibuleSides(into, {}); // a double door with a fixed light on each side
vestibuleSides(into, { wide: 2, way: 1, leaves: 1, deep: 1.6 }); // a side entrance
vestibuleSides(into, { wide: 5, deep: 6, leaves: 0, skirting: 0 }); // a covered passage

buildThing(new GeometryBuilder(), 'windLobby', { wide: 4, deep: 2.4 }); // double doors
buildThing(new GeometryBuilder(), 'windLobby', { wide: 2, deep: 1.6, way: 1, leaves: 1, color: 0xa4baba }); // a shop
buildThing(new GeometryBuilder(), 'windLobby', { wide: 5, deep: 6, high: 4, leaves: 0, color: 0xc3a579 }); // a passage without doors

buildThing(new GeometryBuilder(), 'weepingFig', { high: 2.1 }); // a lobby
buildThing(new GeometryBuilder(), 'weepingFig', { high: 1.35, boughs: 8, pot: { color: 0x476888 } }); // a window
buildThing(new GeometryBuilder(), 'weepingFig', { high: 3.6, boughs: 32, leaf: [0x869533, 0x50692b], pot: { color: 0xd2c588 } }); // a winter garden
```

## A wall under ivy or creeper

`wallCreeper` of `geometry/props/wall-creeper.js` ([Parts](part.md)). A creeper that covers a wall: its stems fork up from a foot, and over them its leaves lie like slates, thick in the middle and thin at the rim.

```js
import { GeometryBuilder } from 'roamwright';
import { wallCreeper } from 'roamwright/geometry/props/wall-creeper.js';

const green = new GeometryBuilder();
wallCreeper(green, { wide: 5, high: 9, top: 0.3 }); // a green cone up the end wall of a house
wallCreeper(green, { wide: 8, high: 3, top: 1, leaf: [0x8a2f22, 0xa4452a] }); // a whole low wall, red in October
```

## A waterskin or a wineskin lying in a camp, in a boat or on a saddle, full or empty

`waterskin` of `geometry/props/waterskin-part.js` ([Parts](part.md)). A skin for water or wine, lying where it was put down: the hide of a small beast sewn along its sides, a neck of horn with its stopper, and the cord it is carried by. The one a figure holds upright in its hand is the thing `heldWaterskin`.

```js
import { GeometryBuilder } from 'roamwright';
import { waterskin } from 'roamwright/geometry/props/waterskin-part.js';

const { neck } = waterskin(new GeometryBuilder(), { long: 0.6, full: 0.4, hide: 0x4a3626 });
```

## A weather vane in the shape of a winged beast or a demon, on a pike at a parapet

`wingedVane` of `geometry/props/winged-vane.js` ([Parts](part.md)). A weather vane beaten into a grinning winged demon, bat's wings, horns and a barbed tail, that swings on the end of an old pike; and the pike itself, clamped to the face of a wall. The vane is a thing by itself, so that a page can turn it after the wind.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { clampedStaff, wingedVane } from 'roamwright/geometry/props/winged-vane.js';

const iron = new GeometryBuilder();
const { tip } = clampedStaff({ metal: iron }, { high: 3.15 }); // stands before the wall behind it
const vane = new GeometryBuilder(); // a mesh of its own, set down at `tip` and turned about y
wingedVane({ metal: vane }, { span: 1.5 });
```

## A weaver's or a tailor's room: loom, dress form, sewing machine, cloth and yarn

`floorLoom` of `geometry/props/textile-parts.js` ([Parts](part.md)). What cloth is woven, cut and sewn with: a loom that stands on the floor with its warp and what is woven of it, a dress form with a half-made garment pinned to it, a sewing machine, rolls of cloth on end, cones of yarn.

```js
import { clothRolls, tailorsForm, floorLoom, sewingMachine, yarnCones } from 'roamwright/geometry/props/textile-parts.js';

floorLoom(into, { wide: 1.5, warp: 0xe5dcc8, wefts: [0x8a3b2a, 0x2f4f6a] });
tailorsForm(into, { draped: 0xf0ece0 }); // a first fitting in plain cotton
sewingMachine(into, { body: 0x2f3034 });
```

## A whiteboard or a blackboard on a wall, sliding in pairs or on wheels, with writing on it

`writingBoard` of `geometry/props/writing-board.js` ([Parts](part.md)). A board to write on before a class: white, black or green, fixed to a wall, in pairs that slide over each other, or on a stand with castors. What was written on it is lines, rows of words and a drawn figure or two, in the hand of its seed.

```js
import { writingBoard } from 'roamwright/geometry/props/writing-board.js';

writingBoard(into, { wide: 4.8, across: 2, sliding: 2 }); // a lecture hall's: two pairs of boards, one before the other
writingBoard(into, { surface: 0x2c4a3e, ink: [0xe8e6da], written: 0.8, frame: 0x6a4a30, stand: 'castors' }); // a schoolroom's of long ago
writingBoard(into, { wide: 0.6, high: 0.9, surface: 0x222424, ink: [0xe8e6da], stand: 'legs', tray: false }); // an inn's slate at its door
```

## A wicker or rattan chair for a garden, a court or a terrace

`wovenChair` of `geometry/props/woven-seat.js` ([Parts](part.md)). An armchair woven of cane, straw or plastic: its back and its arms are one wall round whoever sits in it, each strand before one upright and behind the next.

```js
import { GeometryBuilder } from 'roamwright';
import { wovenChair } from 'roamwright/geometry/props/woven-seat.js';

wovenChair(new GeometryBuilder(), { cane: 0x7a5836, cushion: 0xd8cfb8 });
```

## A workshop's machines and its bench: a vice, a drill, a band saw, a kiln, a potter's wheel

`workBench` of `geometry/props/workshop-parts.js` ([Parts](part.md)). What a workshop of today is fitted with: a heavy bench with a vice, a board that keeps every tool in its place, a drill on its column, a band saw, a kiln, a potter's wheel driven by a motor. For a school of art or of building, a garage, a restorer's.

```js
import { bandSaw, benchVice, columnDrill, kiln, throwingWheel, workBench } from 'roamwright/geometry/props/workshop-parts.js';

const { edge } = workBench(into, { wide: 2, drawers: 2 });
benchVice(into, { at: edge.at });
columnDrill(into, { stands: 'floor' }); // or on a bench, by that bench's joint `top`
kiln(into, { round: true, high: 0.95 }); // one that opens upwards
```

## An open bag or satchel standing on the ground or held in two arms

`openSatchel` of `geometry/props/satchel-part.js` ([Parts](part.md)). A satchel of hide, open, with room in its mouth for what sticks out of it: letters, cards, scrolls, herbs. One that hangs shut at a belt is `satchel` in `geometry/people/bag-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { scroll } from 'roamwright/geometry/props/book-parts.js';
import { openSatchel } from 'roamwright/geometry/props/satchel-part.js';

const into = new GeometryBuilder();
const { mouth } = openSatchel(into, { wide: 0.36 });
scroll(into, { at: mouth.at, long: 0.3 });
```

## Bars before the windows of a ground floor

`windowGrille` of `geometry/props/window-grille.js` ([Parts](part.md)). Bars before a window of a ground floor: upright rods between two rungs, flat or bulging out below as where a box of flowers stands behind them.

```js
import { GeometryBuilder } from 'roamwright';
import { windowGrille } from 'roamwright/geometry/props/window-grille.js';

windowGrille(new GeometryBuilder(), { wide: 2, high: 1.6 }); // white, bulging
windowGrille(new GeometryBuilder(), { wide: 1, high: 1.4, bulge: 0, color: 0x1b1c1d });
```

## Bones, splinters or spent arrows flying through the air

`stickShower` of `geometry/props/stick-shower.js` ([Parts](part.md)). A sheet of short sticks with knobs at their ends, thrown every way through the air: bones, splinters, spent arrows, a storm's litter. One sheet is one geometry, to be drawn many times over, staggered, as it falls.

```js
import { stickShower } from 'roamwright/geometry/props/stick-shower.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const sheet = stickShower(mulberry32(4), { count: 60, size: [10, 6, 4], colour: () => [0.5, 0.45, 0.36] }); // drawn many times over, staggered
```

**Gives back:** The sheet, coloured by vertex.

## Boulders, dead trees, driftwood or scrub scattered over open country, each on the ground and off the road

`strewThings` of `geometry/props/strewn-things.js` ([Groups and places](place.md)). Things strewn over open country, many of one kind and no two of a size: boulders the ice left, broken trees behind a shore, scrub on a pass. Each stands on the ground where it is, off the roads and out of what must stay clear. For thousands of small stones there is the `scree` of `rock-kinds.js`, which shares its shapes; for a set's own rows, in a ring, of several kinds by turns or each looking a way, `strewnRows` of `strewn-rows.js`. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { strewThings } from 'roamwright/geometry/props/strewn-things.js';

const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
strewThings(kit, [{ kind: 'boulder', x: 0, z: 0, wide: 60, deep: 40, count: 12, least: 0.6, most: 4, told: { moss: 0x69704a }, bars: 1.4 }], {
  groundAt: (x, z) => 0.1 * x,
  keeps: (x, z) => Math.abs(z) > 3, // the track
  block: ({ x, z, r }) => {}, // for the world's colliders
});
```

**Gives back:** Where each of them stands.

## Crystals, ore or glints of quartz in the walls of a cave or a cliff

`setVeinCrystals` of `geometry/props/small-crystals.js` ([Parts](part.md)). Small crystals sunk in rock or in the ground, each a low facet that stands little out of it, so that they glitter as the light finds them and lie nowhere loose: set in the veins of a rock face, or packed in a patch on the ground. Worker-safe.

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

## Fruit, eggs, shot or shellfish piled up

`tieredHeap` of `geometry/props/tiered-heap.js` ([Parts](part.md)). Small things piled by hand, each tier a little smaller than the one it lies on: fruit on a stall, eggs, loaves, shellfish with their halves a little open, shot beside a gun.

```js
import { GeometryBuilder } from 'roamwright';
import { tieredHeap } from 'roamwright/geometry/props/tiered-heap.js';

tieredHeap(new GeometryBuilder(), { across: 5, along: 8, tiers: 3, tones: [0xa95132, 0xc28d42] });
tieredHeap(new GeometryBuilder(), { each: [0.115, 0.066, 0.21], split: true, tones: [0xb1a389, 0x4a4840] });
```

## Furniture and small things on a stage, from a list, with what stops a visitor

`standThings` of `geometry/props/things-on-set.js` ([Groups and places](place.md)). Things stood on a set from rows of data, each on the ground under it, with what stops a visitor handed to the set: the furniture of a hawker's place, what lies about a yard. A set is any stage that knows its ground and holds a kit (`createSetFrame`, runtime/loading/lazy-sets.js); `raiseHouses` does the same for houses.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standThings } from 'roamwright/geometry/props/things-on-set.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const space = { ground: () => 0, group: null };
const set = createSetFrame({ space, origin: { x: 100, z: 40 }, createKit: houses.kitNew });
standThings(set, [
  { kind: 'marketShade' },
  { kind: 'table', x: 1.6, z: -0.5, stops: [0.8, 0.45], told: { wide: 1.5, wood: 0x614436 } },
  { kind: 'jug', x: 1.4, up: 0.76, z: -0.5 },
]);
console.log(set.solid); // for the colliders
```

**Gives back:** The joints of each one's parts, by their names.

## Ghosts, wraiths or shadows that run over the ground

`shadeKnot` of `geometry/props/torn-shade.js` ([Parts](part.md)). A torn shade: a hunched hood, flared shoulders and a mantle that tears into points behind, its sleeves streaming. A ghost, a wraith, a shadow that runs before an army. `shadeKnot` is several of them close together that shear away from one another at the hem, one shape for a stream of hundreds (`createGroundStream`). It faces +z, its foot at the origin, about 2 m high. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { shadeKnot } from 'roamwright/geometry/props/torn-shade.js';

const shades = new GeometryBuilder();
shadeKnot(shades, { members: [[0, 0, 1], [1.8, 4, 0.83]], tones: { hem: 0xdfe5ea, fold: 0xb9c2ca, dark: 0x929da8 } }); // pale ones
console.log(shades.count / 3); // corners
```

## Lockers, a changing bench, showers, a row of taps or a shoe rack

`lockers` of `geometry/props/washroom-parts.js` ([Parts](part.md)). What one changes, washes and leaves one's things at: lockers, a bench under pegs, a row of taps over a channel or a trough, a row of showers, a rack with a pair of shoes in each of its places. Each stands with a wall behind it, its front to +z.

```js
import { changingBench, lockers, shoeRack, tapRow } from 'roamwright/geometry/props/washroom-parts.js';

lockers(into, { across: 8, tiers: 2, ajar: 0.1, metal: 0x4d6b86 });
changingBench(into, { wide: 2.4, sides: 2 }); // free in the middle of a room, pegs to both sides
tapRow(into, { taps: 5, stools: true }); // one sits to wash one's feet
tapRow(into, { taps: 4, stools: false, up: 0.75, high: 1.1 }); // a school's washing trough
shoeRack(into, { across: 6, down: 4, full: 0.6 });
```

## Many goods in a shop or a store without a mesh for each

`gatherStock` of `geometry/props/stock-rows.js` ([Parts](part.md)). Goods told and not drawn: a shelf that is asked for its goods by a room that has a painter for them (`rendering/props/goods-stock.js`) says what stands in each of its rows, and the painter draws all rows of the room at once. Without a painter a shelf draws its goods itself, as anything else is drawn.

```js
import { Matrix4 } from 'three';
import { GeometryBuilder } from 'roamwright';
import { gatherStock, tellRow } from 'roamwright/geometry/props/stock-rows.js';

const builders = gatherStock({ cloth: new GeometryBuilder(), metal: new GeometryBuilder() });
tellRow(builders, { at: new Matrix4().makeTranslation(0, 1.2, 0) }, { form: 'jar', label: 'honey', size: [0.08, 0.12, 0.08], count: [9, 1, 3] });
builders.stock; // one row of nine jars, three deep
```

**Gives back:** The same.

## Many of one thing strewn about, in a ring or along a line, from one row of data

`strewnRows` of `geometry/props/strewn-rows.js` ([Groups and places](place.md)). Rows for `standThings` out of one line of data: so many of a thing strewn round a place, set in a ring or laid along a line, each turned and sized by its own chance. The same seed lays the same rows. What country grows and sheds by itself, built straight into a kit: `strewThings` of `strewn-things.js`. Worker-safe.

```js
import { strewnRows } from 'roamwright/geometry/props/strewn-rows.js';

// twenty skulls in a ring that look out, and graves over the slope beyond them
const rows = [
  ...strewnRows({ kind: 'skull', count: 20, from: 8, to: 10, even: true, faces: 'out', seed: 3 }),
  ...strewnRows({ kind: 'grassyGrave', count: 46, from: 11, to: 50, seed: 4, between: { long: [1.9, 2.5] }, among: { earth: [0x7c7a4a, 0x6e7046] } }),
];
```

**Gives back:** The rows, in the order of its kinds.

## Many things set out in a row, strewn, heaped or stacked

`spread` of `geometry/props/spread.js` ([Parts](part.md)). Sets things out where there is room for them: in a row on a shelf, strewn over a table, heaped in a bowl, in courses in a hold.

```js
import { GeometryBuilder } from 'roamwright';
import { spread } from 'roamwright/geometry/props/spread.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';

const shelf = new GeometryBuilder();
spread(shelf, { things: [THINGS.jug, THINGS.cup], lay: 'row', wide: 1.4, deep: 0.3, gone: [2] }); // somebody has the third
```

**Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js).

## Meat for many, cooked over an open fire

`spitRoast` of `geometry/props/spit-roast.js` ([Parts](part.md)). A beast roasting whole on a spit: two forked uprights, the skewer laid across them, and the carcass on it. Stand it over a hearth (`stoneRing`, `hearthRing`) with a fire's coals under it.

```js
import { spitRoast } from 'roamwright/geometry/props/spit-roast.js';

spitRoast(into, { x: -2.8, z: -1.6, shapes: createUnitShapes() });
```

## Planks, posts and boards that look sawn, with darker ends

`timber` of `geometry/props/timber.js` ([Matter and motion](matter.md)). Sawn wood: a board or a post between two points, and a flat piece of any outline. Their edges are eased as a plane or long use leaves them, their cut ends are darker than their sides, and their tone runs a little unevenly from end to end. A forged iron strap and a dressed stone slab are made the same way.

```js
import { timber } from 'roamwright/geometry/props/timber.js';

timber(into, [0, 0, 0], [0, 2.4, 0], { wide: 0.14, thick: 0.14 }, [0.36, 0.25, 0.15]);
```

## Plastic shell seats in a row, for a stand, a waiting room or a stop, in blocks of colour

`shellSeats` of `geometry/props/shell-seats.js` ([Parts](part.md)). A row of plastic seats in one piece, as they are bolted along the steps of a stand, on a school's beam or in a waiting room. Seat and back are one bent sheet with its sides turned up. They stand on the joints of `raisedRows` with nothing told, whole blocks of them in another colour.

```js
import { shellSeats } from 'roamwright/geometry/props/shell-seats.js';

shellSeats(into, { wide: 6, colour: 0xc23a2a });
shellSeats(into, { wide: 12, others: [{ row: 7, colour: 0xe2c21e }] }); // on `floor.rows`: the eighth row and all behind it are yellow
```

## Sand or snow banked against a wall, a road or a wreck, or a tongue of it over a pavement

`windDrift` of `geometry/props/wind-drift.js` ([Parts](part.md)). Sand or snow that the wind has laid against something or over it: a low mound with a long flank to the wind and a short one behind its crest, thinning to nothing at its edge, on the ground under it.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { windDrift } from 'roamwright/geometry/props/wind-drift.js';

windDrift(into, { at: standing(2, 0, 0), wide: 6, deep: 3, high: 0.7 }); // the wind comes from +z
```

## Scales on a merchant's, an apothecary's or a tax collector's table

`pairOfScales` of `geometry/props/scales-part.js` ([Parts](part.md)). A pair of scales: a turned foot and pillar, a beam that tips on its pivot, and a pan on three chains under each end.

```js
import { GeometryBuilder } from 'roamwright';
import { pairOfScales } from 'roamwright/geometry/props/scales-part.js';

const { pans } = pairOfScales(new GeometryBuilder(), { high: 0.5, tips: 0.12, metal: 0xb49658 }); // `pans[0]` is the lower one
```

## Sea shells, on a beach, an altar or a sill

`fanShell` of `geometry/props/shell-parts.js` ([Parts](part.md)). What a shore gives and people carry off: a fan shell with its ribs, and a whorled one, as large as is blown for a horn.

```js
import { GeometryBuilder } from 'roamwright';
import { fanShell, whorledShell } from 'roamwright/geometry/props/shell-parts.js';

fanShell(new GeometryBuilder(), { wide: 0.14, ribs: 7 });
whorledShell(new GeometryBuilder(), { long: 0.3, turns: 5 }); // a conch
```

## Several things as one: an armful, a load on a back, a laid table, a hoard

`buildGroup` of `geometry/props/thing-group.js` ([Wholes](whole.md)). Several things and tools as one: what somebody carries in their arms or on their back, a laid table, what is thrown into a pit. Each is a row of data that names it, says where it is and what differs of it.

```js
import { GeometryBuilder } from 'roamwright';
import { buildGroup } from 'roamwright/geometry/props/thing-group.js';

const into = new GeometryBuilder();
const [plate, bread, sword] = buildGroup(into, [
  { thing: 'plate', wide: 0.28 },
  { thing: 'loaf', at: [0.02, 0.03, 0], turn: 0.4, size: 0.7 },
  { tool: 'sword', at: [0.4, 0.9, 0], towards: [0, -1, 0], sheathed: true }, // hanging by its hilt, in its scabbard
]);
```

**Gives back:** The joints of each one's parts, by their names, in the rows' order.

## Shelves along a wall, or a counter's panelled front

`shelving` of `geometry/props/shelf-parts.js` ([Parts](part.md)). Shelves, the panelled front of a counter and the rail before it. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { shelving } from 'roamwright/geometry/props/shelf-parts.js';

const { boards } = shelving({ wood: new GeometryBuilder() }, { wide: 3, high: 2.2, shelves: 5, bays: 2, back: false });
console.log(boards.length); // where what stands on them goes
```

## Shelves of a library or a bookshop whose books are all different

`shelveBooks` of `geometry/props/shelved-books.js` ([Matter and motion](matter.md)). The books on one shelf as data: each of its own cloth, breadth and height, white call labels at the foot of their backs, sets of one binding among them, a gap where one is out, the last ones leaning, a few lying flat, or a bookend. They are cut out of a few long rows made once (`bookTapes`), so that a hall of many thousand books costs a handful of numbers a shelf. Who draws them reads the same rows: `shelfBooks` as solids, `rendering/props/book-rows.js` on the card. Worker-safe.

```js
import { booksOf, shelveBooks } from 'roamwright/geometry/props/shelved-books.js';

const shelf = shelveBooks({ wide: 0.8, high: 0.31, seed: 4, labels: 0.8 });
booksOf(shelf).map(({ x, wide, high, lean, cloth }) => [x, wide, high, lean, cloth]); // from the left end to the right
```

## Solar panels on a roof or in a field

`sunPanels` of `geometry/props/sun-panels.js` ([Parts](part.md)). Panels that make current of the sun, on a flat roof or in a field: rows of dark glass in frames of metal, tilted a little on low feet.

```js
import { GeometryBuilder } from 'roamwright';
import { sunPanels } from 'roamwright/geometry/props/sun-panels.js';

sunPanels(new GeometryBuilder(), { across: 6, rows: 2 });
sunPanels(new GeometryBuilder(), { across: 12, rows: 5, tilt: 0.5, apart: 2.4 }); // in a field
```

## Something for sale: scent, a watch, headphones, a shoe, a cup, an ice cream, glasses, a handbag, a ring, a burger

`shopGood` of `geometry/props/shop-goods.js` ([Wholes](whole.md)). Goods that a shop shows or a screen advertises, each made to be looked at close by: a flask of scent, a wrist watch, headphones, a trainer, a paper cup, an ice cream, sunglasses, a handbag, a ring with a stone, a burger. Each stands on the ground at the middle, about a metre high whatever it is, and looks along +z, so a picture or a stand takes them all alike; scale it down for a window. Worker-safe.

```js
import * as THREE from 'three';
import { shopGood } from 'roamwright/geometry/props/shop-goods.js';

const geometry = shopGood('watch', { colour: 0x2a3a5c, second: 0xd8b36a });
const watch = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }));
watch.scale.setScalar(0.12);
```

**Gives back:** One shape with `color` to a corner, and `shine`: how much of a metal it is there and how smooth, each 0 to 1.

## Stacks of books or files, an end panel, sloped shelves for journals, a cart for returns

`bookRun` of `geometry/props/stack-parts.js` ([Parts](part.md)). Shelves of a library, a cart for returns and a stand for current issues. A row of volumes fits one bay. A room with a painter for goods draws the same rows as stock.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { bookRun, shelfEnd, slopingRack, cartShelves } from 'roamwright/geometry/props/stack-parts.js';

const hall = new GeometryBuilder();
buildThing(hall, 'bookStack', { wide: 5.4, text: 'QA 76\nQA 90' });
buildThing(new GeometryBuilder(), 'bookStack', { sides: 1, shelves: 4, high: 1.4, wood: 0xe4e2da }); // children's books
buildThing(new GeometryBuilder(), 'bookStack', { wide: 1.8, goods: 'files', run: 8, full: 1 }); // records
bookRun(new GeometryBuilder(), { full: 0.6 });
shelfEnd(new GeometryBuilder(), { text: 'A - F' });
slopingRack(new GeometryBuilder(), { rows: 2, high: 0.94 }); // sheet music
buildThing(new GeometryBuilder(), 'journalRack', { wide: 2.4 });
buildThing(new GeometryBuilder(), 'journalRack', { rows: 3, shows: ['plan'], full: 1 }); // maps
cartShelves(new GeometryBuilder(), { tiers: 2 });
buildThing(new GeometryBuilder(), 'bookCart', { full: 0.4 });
buildThing(new GeometryBuilder(), 'bookCart', { metal: 0xd0d2cf, goods: 'boxes', tiers: 2 }); // supplies
```

## Stocks or a pillory on a square, in a court or before a gaol

`stocks` of `geometry/props/stocks-part.js` ([Parts](part.md)). Stocks and a pillory: two posts with a board of two halves between them, closed round a neck and two wrists, or round ankles.

```js
import { GeometryBuilder } from 'roamwright';
import { stocks } from 'roamwright/geometry/props/stocks-part.js';

stocks(new GeometryBuilder(), { up: 1.45 }); // a pillory one stands in
stocks(new GeometryBuilder(), { up: 0.4, holes: [[-0.5, 0.12], [-0.2, 0.12], [0.2, 0.12], [0.5, 0.12]] }); // four ankles
```

## The canvas of a tent of my own, with its poles, doorway and ropes

`ridgeCanvas` of `geometry/props/tent-parts.js` ([Parts](part.md)). What a tent is made from: canvas over a ridge pole, sagging in catenaries between the poles, with stitched seams, a doorway with its flaps tied back, and guy ropes to pegs; and hides over a ring of poles, a cone or a dome, that stand out of its crown.

```js
import { ridgeCanvas } from 'roamwright/geometry/props/tent-parts.js';

ridgeCanvas(into, { wide: 1.6, long: 2.4, high: 1.3, eaves: 0.3, door: 1.05, canvas: 0xd8d2c0 }); // low and pale, for one
```

## The fragments of a broken giant, moon, crystal or berg that float in the air

`splinteredMass` of `geometry/props/splintered-mass.js` ([Parts](part.md)). A great splinter of stone, crystal or ice with what has broken from it about it: one of the pieces of a thing that burst. It is built about its middle, so that it can hang in the air or the dark and be turned any way.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { splinteredMass } from 'roamwright/geometry/props/splintered-mass.js';

const into = new GeometryBuilder();
for (let i = 0; i < 8; i++) splinteredMass(into, { at: standing(9 * Math.sin(i), i, 9 * Math.cos(i), i, 0.4), broad: 3, stone: 0x9fc4cf, seed: i + 1 });
```

## The list of all swords, axes, spears, bows and other things a hand can hold

`TOOLS` of `geometry/props/tool-kinds.js` ([Wholes](whole.md)). The engine's tools and weapons and whatever else a hand holds, each a recipe of parts (tool-parts.js, held-parts.js) and how it is carried. `buildTool` (build-tool.js) builds one of these, or a world's own (`defineKind('tool', name, row)`, runtime/kinds/kinds.js).

```js
import { buildTool } from 'roamwright/geometry/props/build-tool.js';
import { TOOLS } from 'roamwright/geometry/props/tool-kinds.js';

buildTool(into, { ...TOOLS.spear, title: 'A long spear' }); // or by its name: buildTool(into, 'spear')
```

**Shown by:** [scenes.js](../../examples/scenes.js).

**Made of:**

- `geometry/props/work-tools.js`: The tools of a trade, a smith's, a carpenter's, a digger's and a reaper's, as rows of `TOOLS` (tool-kinds.js): each a recipe of parts and how it is held.

## The nest of a large bird, a dragon or a swamp beast, on the ground, a tower or a crag

`stickNest` of `geometry/props/stick-nest.js` ([Parts](part.md)). A nest of sticks on the ground or a height, of any size: a mound, stems woven round it from its foot to its rim, and a hollow of trodden earth within the rim. What lies in it, eggs, bones, a hoard, is set at its joint `hollow`.

```js
import { GeometryBuilder } from 'roamwright';
import { stickNest } from 'roamwright/geometry/props/stick-nest.js';

const { hollow } = stickNest(new GeometryBuilder(), { wide: 2.8, high: 0.8 }); // a stork's; hollow.at, and how wide it is
```

## The shape of a tin, a jar, a bottle, a bag or a fruit as goods on a shelf have it, or one of my own

`formShape` of `geometry/props/stock-forms.js` ([Matter and motion](matter.md)). The shapes goods come in, each told once as an outline from foot to lid. From one outline are made the goods one could take in the hand, and the painted front that stands for a whole row of them farther off (`rendering/props/goods-stock.js`), so that nothing changes its shape as one comes near.

```js
import { formShape, STOCK_FORMS } from 'roamwright/geometry/props/stock-forms.js';

const { position, normal, paint, index } = formShape(STOCK_FORMS.bottle); // one metre wide, high and deep, its foot at the origin
```

**Gives back:** `paint` is, for each corner, where on the label it lies (across, up) and what covers it.

**In `STOCK_FORMS`:** `carton`, `brick`, `tin`, `jar`, `bottle`, `jug`, `tub`, `mug`, `tumbler`, `tray`, `bag`, `pack`, `book`, `file`, `garment`, `shoe`, `ball`, `loaf`, `fish`, `head`.

## The skeleton of a great beast or a dragon, standing

`standingBones` of `geometry/props/standing-bones.js` ([Parts](part.md)). The bones of a great beast that went on two legs like a bird, stood up again as it walked: thigh, shin and long foot, toes with their talons, the hips, a spine with its ribs and a tail that goes where there is room for it. For a hall of learning, a hunter's gate, a dragon's grave.

```js
import { GeometryBuilder } from 'roamwright';
import { standingBones } from 'roamwright/geometry/props/standing-bones.js';

const into = new GeometryBuilder();
// 5 m to its hips; `holds` are places a frame or a rope can hold it by
const { holds, neck } = standingBones(into, { hip: 5, high: 9, tail: [[0, 5.4, -3], [1, 7, -3.4], [-1, 9, -3.2]] });
```

## The tide line of a beach, its dry weed and broken shell; the dead crown of a fallen palm

`wrackLine` of `geometry/props/shore-parts.js` ([Parts](part.md)). What the sea and the wind leave on a shore: the strand of weed and shell along the line a tide reached, and the dead crown of a palm that fell.

```js
import { wrackLine } from 'roamwright/geometry/props/shore-parts.js';

wrackLine(into, { lines: [[[-30, 2], [0, 0], [30, 3]]], groundAt }); // dark weed at the line itself
wrackLine(into, { lines: [[[-30, 1], [0, -1], [30, 2]]], wide: 0.12, gone: 0.4, weed: 0x928468, shells: 1.2, groundAt }); // and shell a stride below
```

## Umbrellas in a stand by a door on a day of rain

`rolledUmbrella` of `geometry/props/umbrella-parts.js` ([Parts](part.md)). Umbrellas rolled up, and what they stand in by a door.

```js
import { GeometryBuilder } from 'roamwright';
import { rolledUmbrella, umbrellaTub } from 'roamwright/geometry/props/umbrella-parts.js';

const into = new GeometryBuilder();
const { places } = umbrellaTub(into, { wide: 0.3 });
rolledUmbrella(into, { at: places[0].at, lean: 0.12, cloth: 0x7a2430 });
rolledUmbrella(into, { long: 0.62, handle: 'knob' }); // a lady's
```

## What lies on the stalls of an old market: fruit, bread, fish, cloth, copper, pots

`MARKET_GOODS` of `geometry/props/stall-kinds.js` ([Wholes](whole.md)). The recipes of what is sold on a market place of old, and what it is weighed and counted at: heaps in round baskets, bread, bolts of cloth, copper, goods laid out on a cloth on the ground, and the table of whoever takes the toll. `MARKET_GOODS` says by trade what lies on a stall's counter and what stands before it (`planMarket`, geometry/towns/market-rows.js).

```js
import { MARKET_GOODS } from 'roamwright/geometry/props/stall-kinds.js';

const goods = Object.keys(MARKET_GOODS);
```

**In `MARKET_GOODS`:** `fruit`, `greens`, `bread`, `fish`, `spices`, `cloth`, `pots`, `copper`, `corn`.

## Wooden slats on a wall, a screen or a fence of slats, a lining of battens

`slatPanel` of `geometry/props/slat-parts.js` ([Parts](part.md)). Slats of wood or metal on a wall, before a window or by themselves to part a room: narrow or broad, upright or lying, whole or broken into bars of staggered lengths, as the metal strips across a shop front's cladding.

```js
import { GeometryBuilder } from 'roamwright';
import { slatPanel } from 'roamwright/geometry/props/slat-parts.js';

slatPanel(new GeometryBuilder(), { wide: 4, high: 2.6, wood: 0xb07a45 }); // before a dark board, on the wall behind it
slatPanel(new GeometryBuilder(), { wide: 2, high: 1, lying: true, metal: 0x8e9293 }); // ventilation louvres
slatPanel(new GeometryBuilder(), { wide: 20, high: 2, lying: true, broad: 0.2, gap: 0.12, run: 4, pause: 1.5, metal: 0x585d65, board: 0xbcbdc1 }); // bars on cladding
```

## Inner parts that several share

- `geometry/props/sacking.js`: The cloth of a market: lengths folded one on another, and a sack with something in it.
- `geometry/props/small-kinds.js`: The recipes of the small things that lie about: books, food, cloth, sacks, a box of fruit, a game, each a row of parts.
- `geometry/props/small-parts.js`: The small things that lie on tables and by the hearth: bread, cheese and fruit, a candle, firewood.
- `geometry/props/stall-parts.js`: What a market stall is put together from: its frame of posts with a counter and a shelf between them, and the awning over it.
- `geometry/props/stand-from.js`: Stands a thing out of doors from a list of recipes: what `standOnGround` (on-ground.js) does with all the `THINGS`, and the builders of towns with the short list of a street (street-kinds.js), so that a page's first load has no more than that.
- `geometry/props/vessel-kinds.js`: The recipes of the engine's vessels: what holds food, drink and goods, from a jar to a cauldron, each a row of parts.
