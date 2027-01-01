---
title: geometry/props, m-r
---

# geometry/props, m-r

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/props/` whose name begins with m to r, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A blade pieced together from shards, mottled, frosted or spotted with blood

`piecedBlade` of `geometry/props/pieced-blade.js` ([Parts](part.md)). A blade that was never forged whole: shards of unlike stuffs set edge to edge and run together, so that it looks mottled and uneven, and its two edges are pieced each after its own fashion. For a cursed sword, a blade of flint and iron, or one mended too often.

```js
import { GeometryBuilder } from 'roamwright';
import { piecedBlade } from 'roamwright/geometry/props/pieced-blade.js';

const into = new GeometryBuilder();
const { tip } = piecedBlade(into, { long: 1.2, wide: 0.07, pieces: 26, tones: [0x7d8188, 0x5d6067, 0x141318], flecks: 40, seed: 9 });
```

## A boulder, a slab, a rock with a level top to sit or to lie on, a standing stone, a rock carved by the wind, or loose stones strewn, heaped or in a ring

`stone` of `geometry/props/rock-parts.js` ([Parts](part.md)). Loose rock to be had by the piece: one stone as large and as worn as it is told, and stones strewn, heaped or laid in a ring. What made a stone (`made`) gives it its shape: `broken`, `block`, `slab`, `field`, `boulder`, `river` or `wind`.

```js
import { ledgedStone, stone, stones } from 'roamwright/geometry/props/rock-parts.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const { top } = stone(into, { wide: 1.6, high: 0.9, made: 'boulder', stone: 0x7c776d });
stone(into, { wide: 2.4, high: 6, deep: 2.2, made: 'block', wear: 0.5, relief: 0.08 }); // a standing stone, eaten by the weather
stone(into, { wide: 6, high: 2.2, deep: 4, level: 0.4, falls: 0.5 }); // sheared off: level to its middle, then a slope to the right
ledgedStone(into, { wide: 2.6, high: 2.3 }); // carved by the wind in a desert
stones(into, { wide: 12, deep: 5, count: 80, groundAt });
```

## A broken wall, a house without its roof

`brokenWall` of `geometry/props/ruin-parts.js` ([Parts](part.md)). What is left of a building: a wall laid in courses and broken down as far as it is told, and the four walls of a house round its floor (what is left of a column is in column-ruins.js). The wall is dressed stone, brick or mud by its `course`, `block` and colours.

```js
import { brokenWall } from 'roamwright/geometry/props/ruin-parts.js';

brokenWall(into, { long: 8, high: 3.2, fallen: 0.5, openings: [[3, 4.4, 0, 2.2]] }); // a doorway 1.4 m wide, 3 m from its left end
```

## A card of a fortune teller's or a gambler's pack, with a sign of my own on it

`paintedCard` of `geometry/props/painted-card.js` ([Parts](part.md)). Painted cards as things: one with its sign on it, lying or standing, and a pack with its backs up. The painting itself is `buildCardEmblem` of `geometry/props/card-emblem.js`; here it is told in the words and the 0xrrggbb colours of a row of data.

```js
import { GeometryBuilder } from 'roamwright';
import { cardDeck, paintedCard } from 'roamwright/geometry/props/painted-card.js';

const table = new GeometryBuilder();
paintedCard(table, { sign: 'crescent', field: [0x2a2144, 0x0e0b1a], mark: 0xa99bd6 });
cardDeck(table, { count: 30, back: 0x4a1c18 });
```

## A chair of wire net or pierced steel, hundreds of light seats in the rows of a stand, a garden chair

`netChair` of `geometry/props/net-chair.js` ([Parts](part.md)). The light chair of an open-air stand: a shell of pierced sheet or wire net, bent in one piece from the lip of the seat to the top of its back, on a frame of thin tube. Side by side they make the scalloped rows of a theatre. Worker-safe.

```js
import { netChair } from 'roamwright/geometry/props/net-chair.js';

const { shell, frame } = netChair({ wide: 0.5 }); // arrays for a geometry each: `position`, `normal`, `uv` in metres, `index`
const far = netChair({ detail: 0 }); // a few faces, for the rows across the round
```

**Gives back:** `shell` one sheet to be drawn from both sides; `frame` its tubes as faces of four corners, none far off. **Shown by:** [bilkent/odeon/body.js](../../examples/bilkent/odeon/body.js).

## A coffee to carry away: a cup, its sleeve and its lid, and how a hand holds them

`cupHeld` of `geometry/props/paper-cup.js` ([Parts](part.md)). A paper cup for a hot drink as a counter hands it out: the cup, a sleeve of card about it, and a lid with a raised rim and a hole to drink through. Each is a part of its own and takes its own words; `cupHeld` says where and how thick a hand finds it, for any figure that is to carry one (rendering/people/held-in-hand.js).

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

## A cross or a rack that a giant or a dragon hangs on, with its spikes and chains

`nailingTimber` of `geometry/props/nailed-cross.js` ([Parts](part.md)). Whole timbers that something great is nailed to, and what holds it there: a timber run through the points it has to pass, spikes driven into it, chains wound round a neck and drawn to a beam. A cross in the shape of an X, a wrack for a whale, a gibbet for a giant.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { chainRound, chainTo, nailingTimber } from 'roamwright/geometry/props/nailed-cross.js';

const into = new GeometryBuilder();
nailingTimber(into, [[0, 0, 0], [2, 9, 0.4]], { spikes: [[[1.2, 5, 1.4], [1.2, 5, -0.6]]] });
chainRound(into, [0, 6, 1], 0.6);
chainTo(into, [0.6, 6, 1], [2, 9, 0], { slack: 0.25 });
```

## A curved bench, seats round a council's floor

`ringSeat` of `geometry/props/ring-seat.js` ([Parts](part.md)). A bench that follows a ring, as they stand round a council's floor or along a round hall's wall: its board bent to the ring, on supports that look to the middle, with a back if it is told one.

```js
import { ringSeat } from 'roamwright/geometry/props/ring-seat.js';

ringSeat(into, { radius: 6, arc: 2.4, high: 0.45, back: 0.5 }); // the middle of the ring is at the joint
```

## A curved or spiral stair with solid sides and stone treads, and how high its steps are for whoever climbs it

`stepOfRoundStair` of `geometry/props/round-stair.js` ([Parts](part.md)). A stair built of masonry that winds round an open well, between two solid strings: treads with a nosing on a smooth soffit, a parapet on both its sides and a handrail over it. With a narrow well it is a stairwell's, with a broad one the grand curve of an entrance hall. (An open one of metal is `windingStair` of winding-stair.js.)

```js
import { GeometryBuilder } from 'roamwright';
import { roundStair, stepOfRoundStair } from 'roamwright/geometry/props/round-stair.js';

const told = { high: 3.6, well: 0.5, wide: 1.2, turn: 5 };
roundStair(new GeometryBuilder(), told);
stepOfRoundStair(told, 0.2, 1.1); // the height of the tread there, or null beside the stair
```

**Gives back:** Metres over its foot; null where the stair does not go.

## A dais of steps for a throne, an altar or a statue; a throne of stone, whole or smashed; an armillary or a clockwork of nested rings; the marks of claws

`steppedDais` of `geometry/props/ruined-seats.js` ([Parts](part.md)). What stood at the heart of a dead city: a dais of stepped courses with its paving heaved, a throne of stone smashed as far as it is told, and an instrument of nested rings that still counts, on its spindle; and the scores a beast's claws left on a stone's foot.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { ringInstrument, smashedThrone, steppedDais } from 'roamwright/geometry/props/ruined-seats.js';

const { top } = steppedDais(into, { half: 6 });
smashedThrone(into, { at: top.at.clone().multiply(standing(0, 0, -4)), wreck: 0.7 }); // its front to +z
ringInstrument(into, { at: top.at });
```

## A dome of copper or bronze plates, whole or half buried; a crown worked in metal on a wall, a door or a shield

`metalDome` of `geometry/props/metal-dome.js` ([Parts](part.md)). A dome of metal plates laid between ribs, whole over a hall or sunk to its shoulder in ash or sand; and a crown of a band and tall points worked into such a curve, for the arms of who built it.

```js
import { metalDome, wroughtCrown } from 'roamwright/geometry/props/metal-dome.js';

const { side } = metalDome(into, { radius: 8, down: 1.3 }); // its middle on the ground, so that much of it stands out
wroughtCrown(into, { at: side.at, wide: 4 });
```

## A door that revolves, its drum and its wings, or a turnstile of bars

`drumWalls` of `geometry/props/revolving-parts.js` ([Parts](part.md)). What a door that revolves is made from: the drum it stands in, with its two mouths, and the wings that turn in it about their shaft. Both stand upright on the floor at the shaft, one mouth to +z. The drum never moves; the wings are built into a builder of their own where they are to turn, as `createDoorRevolving` (`motion/rooms/door-revolving.js`) says. The same two make a hotel's door, a wide one with a motor, and a turnstile of bars as high as a man.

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

## A field after a battle, with the fallen, javelins in the ground and shields

`createBattlefieldProps` of `geometry/props/prop-battlefield.js` ([Groups and places](place.md)). The dead of a battlefield: a soldier on the ground, a lofted body rather than blocks (its dead horses are rendering/animals/animal-horse-still.js's); and the arms strewn over the field, javelins stuck where they fell and shields lying flat. Worker-safe.

```js
import { createFigureUnitShapes, createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createBattlefieldProps, strewArms } from 'roamwright/geometry/props/prop-battlefield.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const shapes = createUnitShapes(),
  { propFallen } = createBattlefieldProps({ shapes });
propFallen(into, 2, 0, 1, 0.6, [0.25, 0.08, 0.06], mulberry32(4)); // who fell, where, and in what colour
strewArms(into, { ...shapes, ...createFigureUnitShapes() }, mulberry32(3), groundAt, { x: 0, z: 0, rx: 9, rz: 5, javelins: 12, shields: 6, thrown: [0, 1] });
```

**Gives back:** `propFallen(builder, x, y, z, yaw, colour, R)`, a fallen soldier, face up or down.

## A figure, a mark or a stain painted on a tree, a post or a column

`roundPaint` of `geometry/props/round-paint.js` ([Parts](part.md)). What is painted on something round and upright: a trunk, a post, a column. Strokes and dabs follow its girth, their edges as uneven as a brush or a finger leaves them, and what is stuck in it (a nail, a peg) finds its places there.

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

## A fish, a roast bird, a joint of meat or slices of it for a table, a fist or a market's board; a drumstick or a strip of dried meat in a hand

`fish` of `geometry/props/meal-parts.js` ([Parts](part.md)). What is cooked and served: a fish, a roast fowl or its leg, cut or dried meat, a joint on its bone, and the fork it is taken with. Each lies on whatever it is put on, a dish, a grill or a board.

```js
import { GeometryBuilder } from 'roamwright';
import { drumstick, fish, roastFowl } from 'roamwright/geometry/props/meal-parts.js';

const into = new GeometryBuilder();
fish(into, { long: 0.3, skin: 0x8a9298 });
roastFowl(into, {});
drumstick(into, { long: 0.18 }); // for a hand, its middle at the bone
```

## A floor that rises in rows, for a lecture hall, a cinema or a stand, with steps up its aisles

`rowsPlan` of `geometry/props/raised-rows.js` ([Parts](part.md)). A floor that rises in rows, straight or bent round its front, with ways up through it: under the seats of a lecture hall, a cinema, a chapel or a stand by a playing field. The first row lies at the joint, its front edge to +z; each further one lies behind it and higher.

```js
import { raisedRows, rowsPlan } from 'roamwright/geometry/props/raised-rows.js';

const told = { wide: 12, rows: 11, rise: 0.3, aisles: [[-0.96, 1.1], [0.96, 1.1]] };
const { rows } = raisedRows(into, told); // a joint for each stretch of seats
const { heightAt } = rowsPlan(told); // how high the floor is, for whoever walks there
raisedRows(into, { wide: 14, rows: 9, rise: 0.25, radius: 11, aisles: [[0, 1.2]], stepLight: 0xffaa56 }); // a theatre with a lit aisle
raisedRows(into, { wide: 24, rows: 5, deep: 0.7, rise: 0.42, base: 0.42, open: true, thick: 0.05, floor: 0x7a6248 }); // boards by a tilting yard
```

**Gives back:** The stretches between the aisles and the ways themselves, `from` and `to` as shares of half the breadth; `place` the point at a depth and a share.

## A folding rest for a book, or strings of beads on pegs

`bookRest` of `geometry/props/reading-rest.js` ([Parts](part.md)). Two small things by a place where people sit down and read or are quiet: a low rest of two crossed boards that holds an open book, and a row of pegs with strings of beads.

```js
import { GeometryBuilder } from 'roamwright';
import { beadRow, bookRest } from 'roamwright/geometry/props/reading-rest.js';

const into = new GeometryBuilder();
const { book } = bookRest(into, { high: 0.3 }); // an open book lies at `book`
bookRest(into, { wide: 0.6, deep: 0.4, high: 1.05 }); // for one who stands and sings
beadRow(into, { strings: 9 }); // its back at the wall
```

## A fruit, an onion, an egg or a roll of my own, or a ball of clay

`roundFood` of `geometry/props/round-food.js` ([Parts](part.md)). What is round and eaten: a fruit, an onion, an egg, a roll of bread. A market's stalls are heaped with it.

```js
import { GeometryBuilder } from 'roamwright';
import { roundFood } from 'roamwright/geometry/props/round-food.js';

roundFood(new GeometryBuilder(), { wide: 0.09, high: 0.08, color: 0xc77f2a });
```

## A graveyard: a tomb with a dome, a skeleton in an open grave

`createTombProps` of `geometry/props/prop-tombs.js` ([Groups and places](place.md)). The dead and what holds them, for any graveyard: a house tomb under its dome, and a skeleton lying in its grave, whole or pulled apart. Built into a builder's `stone` (tomb) or any builder (bones), at a point and a bearing of the builder's own. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createTombProps } from 'roamwright/geometry/props/prop-tombs.js';

const tombs = createTombProps({ shapes: createUnitShapes() });
```

**Gives back:** `houseTomb(builders, random, x, y, z, side, yaw, hue)`, a tomb `side` metres a side (its stone sRGB `hue`, a pale limestone if not given), and `skeleton(builder, random, x, y, z, yaw, scatter)`, `scatter` (0..1) how far it is pulled apart.

## A great old furrowed trunk, of wood or of stone; a face carved in a tree or in a standing stone

`furrowedTrunk` of `geometry/props/old-trunk-parts.js` ([Parts](part.md)). Trunks as old as a wood: thick, furrowed from foot to crown and turned on themselves, living or long since stone; and a face cut into one, or into a standing stone, brows and eyes, a nose and the folds of its cheeks. Each is as round as what it is cut into.

```js
import { GeometryBuilder } from 'roamwright';
import { cutFace, furrowedTrunk } from 'roamwright/geometry/props/old-trunk-parts.js';

const into = new GeometryBuilder();
const { face } = furrowedTrunk(into, { high: 7, thick: 2.6, furrows: 9, looks: 2.6 });
cutFace(into, { at: face.at, fits: face, wide: 1.6, high: 2.2 });
```

## A green wall of living plants, in a hall or on a house

`plantWall` of `geometry/props/plant-wall.js` ([Parts](part.md)). A wall grown over with plants in pockets: broad leaves, ferns, grasses and what trails down, each kind in drifts that run into the next, dark in its depth and light at its tips. It stands with its back at the joint, its front to +z, and goes up from there.

```js
import { GeometryBuilder } from 'roamwright';
import { plantWall } from 'roamwright/geometry/props/plant-wall.js';

plantWall(new GeometryBuilder(), { wide: 6, high: 3, kinds: ['fern', 'broad'], full: 0.8 });
```

## A heavy plank door with iron bands

`createDoorProps` of `geometry/props/prop-door.js` ([Parts](part.md)). A door's leaf of planks bound with black iron, hung in a doorway a world builds. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createDoorProps } from 'roamwright/geometry/props/prop-door.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const { strappedDoor } = createDoorProps({ shapes: createUnitShapes(), hash: createHash(3) });
```

**Gives back:** `strappedDoor(builder, R, x, z, width, height, colour)`: the leaf into one builder, its hinge at (x, z) of the builder's frame (the west jamb), metres; `colour` of its planks, sRGB hex, dark oak unless told.

## A jeweller's window, a necklace stand or a counter of jewellery under glass

`necklaceDisplay` of `geometry/props/necklace-display.js` ([Parts](part.md)). Necklaces laid on velvet forms, sized to a shelf or a glass case. The chains follow the changing curve of the shoulders down to the front of the display.

```js
import { GeometryBuilder } from 'roamwright';
import { necklaceDisplay } from 'roamwright/geometry/props/necklace-display.js';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';

const into = new GeometryBuilder();
necklaceDisplay(into, { wide: 0.6, every: 0.28, velvet: 0x242325 });
buildThing(into, 'jewelCounter', { wide: 2.3, chains: [0xd3aa54, 0xc4c7cf] });
```

## A large chandelier: rings of globes or candles, or hoops of light, under a high ceiling

`ringChandelier` of `geometry/props/ring-lights.js` ([Parts](part.md)). A chandelier of rings, one over another, hung on rods that gather under the ceiling: with small globes, with candles, or with one line of light round each ring.

```js
import { GeometryBuilder } from 'roamwright';
import { ringChandelier } from 'roamwright/geometry/props/ring-lights.js';

const into = new GeometryBuilder(); // its joint is where it hangs
ringChandelier(into, { wide: 9, rings: 3, apart: 0.7, drop: 8 }); // under the dome of a great hall
ringChandelier(into, { wide: 5, rings: 3, narrows: -0.2, lights: 32 }); // the top ring is 5 m across and carries 32 lights
ringChandelier(into, { wide: 1.4, rings: 2, apart: 0.35, drop: 2.2, of: 'candles' }); // in a manor
ringChandelier(into, { wide: 1.8, rings: 1, drop: 1.6, of: 'strip', color: 0x2b2d2f }); // over a table of today
```

## A lathe, a milling machine or a grinder for a machine shop

`turningLathe` of `geometry/props/machine-tool-parts.js` ([Parts](part.md)). What metal is cut on: a lathe that turns it, a mill that cuts it flat, a grinder on its post. For a machine shop of a school, a garage, a ship's own workshop, a works of a hundred years ago. Each stands on its joint, whoever works at it before it at +z.

```js
import { GeometryBuilder } from 'roamwright';
import { postGrinder, turningLathe, uprightMill } from 'roamwright/geometry/props/machine-tool-parts.js';

const into = new GeometryBuilder();
turningLathe(into, { wide: 2.4, metal: 0x4f6b5a }); // a long one, green
uprightMill(into, { high: 1.9, table: 1.1 });
postGrinder(into);
```

## A lid, a shelf, a board or a table's top of planks

`plankTop` of `geometry/props/plank-top.js` ([Parts](part.md)). Boards laid side by side: a table's top, a seat, a counter, a shelf, and the words every wooden part takes. A street's stalls are made with it, and a page's first load has it; legs, backs and arms are in `furniture-parts.js`.

```js
import { GeometryBuilder } from 'roamwright';
import { plankTop } from 'roamwright/geometry/props/plank-top.js';

plankTop(new GeometryBuilder(), { wide: 1.2, deep: 0.8, thick: 0.03, planks: 5, ends: true }); // the lid of a crate
```

## A low wall or a screen between two parts of one room, a balustrade of masonry, a bed of plants that parts a hall

`lowWall` of `geometry/props/room-divider-parts.js` ([Parts](part.md)). What parts a large room without shutting it: a low wall with a coping, which may hold earth for plants along its top, or a screen of glass. It stands upright at its joint, x along it, alike from both sides.

```js
import { GeometryBuilder } from 'roamwright';
import { lowWall } from 'roamwright/geometry/props/room-divider-parts.js';

lowWall(new GeometryBuilder(), { wide: 2.4, high: 0.45, stations: 3, wing: 0.46, power: true }); // study carrels
lowWall(new GeometryBuilder(), { wide: 4, high: 1.05, screen: 0.5 });
lowWall(new GeometryBuilder(), { wide: 3, deep: 0.55, trough: 0.3 }); // a planted divider
lowWall(new GeometryBuilder(), { wide: 8, high: 0.6, of: 'stone', kick: 0, coping: 0, ease: 0.025 }); // cast in one piece
```

## A mace, a flail, or a ball on a chain

`flangedHead` of `geometry/props/mace-parts.js` ([Parts](part.md)). The heavy heads of weapons: a mace's flanges, a ball with its spikes, and the slack chain a flail's ball hangs on. Each stands on a haft's top (tool-parts.js).

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { flangedHead } from 'roamwright/geometry/props/mace-parts.js';
import { haft } from 'roamwright/geometry/props/tool-parts.js';

const into = new GeometryBuilder();
flangedHead(into, { at: haft(into, { ahead: 0.5 }).top.at }); // on the top of a haft half a metre ahead
```

## A map on a table, spread out and weighted at its corners

`spreadMap` of `geometry/props/map-parts.js` ([Parts](part.md)). A map drawn on a hide or a sheet, spread over a table with its rivers, its roads and its towns in faded ink, or one town's walls in rings and a wash of colour over its quarters, and what holds its corners down.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { standing } from 'roamwright/geometry/props/craft.js';
import { spreadMap } from 'roamwright/geometry/props/map-parts.js';

const sheet = new GeometryBuilder();
spreadMap(sheet, { at: standing(0, 0.8, 0), wide: 1.5, deep: 0.86 });
```

## A mine's mouth with its timbers, its track and tub, and a watch-tower

`createMineProps` of `geometry/props/prop-mine.js` ([Groups and places](place.md)). The works of a mine (`createMineProps`), bound to a world's unit shapes: the frame its works stand in (`frame`: a drift's mouth, `u` metres out of it toward the tip, `v` over its floor, `w` across it); the timbering down a drift (`propTimbering`: sets of two legs and a cap, each a little out of true, with lagging boards overhead); the rail track out to the tip (`propTrack`: sleepers and two iron straps, laid on the ground as it lies); and a timber watch-tower (`propWatchTower`). Every dimension is in metres in `MINE_PROPS_DEFAULTS`, so a world reads and changes them by name. An ore tub on those rails and the head-frame over a shaft are machines (geometry/machines/mine-kinds.js, lifting-kinds.js). Worker-safe.

```js
import { createMineProps } from 'roamwright/geometry/props/prop-mine.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const mine = createMineProps(),
  drift = mine.frame({ x: 0, y: 0, z: 0, ahead: [0, 1] }); // its mouth, looking along +z
mine.propTimbering(into, drift, mulberry32(4), { half: 1.4 });
```

**Gives back:** The mine's prop builders, each documented at its definition.

## A notice board with its papers, in a corridor, at a gate, a harbour or a village green

`noticeBoard` of `geometry/props/notice-parts.js` ([Parts](part.md)). A board with what people have pinned to it: sheets of many sizes, a little askew, over each other's edges where it is full. In a frame on a wall, behind glass, or out of doors on two posts under a little roof.

```js
import { noticeBoard } from 'roamwright/geometry/props/notice-parts.js';

noticeBoard(into, { wide: 2.4, high: 1.56, full: 1, sizes: [[0.594, 0.841], [0.42, 0.594]] }); // fill down to the smaller format
noticeBoard(into, { wide: 2.4, full: 0.9 }); // a corridor's, in term time
noticeBoard(into, { wide: 1.9, stands: true, both: true }); // in the middle of a hall, read from both its sides
noticeBoard(into, { wide: 1.2, stands: true, roofed: true, surface: 0x4a3626, shows: ['words'] }); // a village's
```

## A pack on someone's back or on the ground by a fire

`marchPack` of `geometry/props/pack-parts.js` ([Parts](part.md)). A soldier's or a traveller's pack: a soft sack that sags to its foot, drawn in under a flap that is buckled down before it, with straps to go over the shoulders behind and a pouch at each side it is told. A bedroll, a pan or a spade goes on its `top`, or at its `sides`.

```js
import { GeometryBuilder } from 'roamwright';
import { marchPack } from 'roamwright/geometry/props/pack-parts.js';

const leather = new GeometryBuilder();
const { top } = marchPack(leather, { wide: 0.4, high: 0.42, pouches: 'right' });
```

## A padded wall, an acoustic panel, an upholstered headboard or door

`paddedPanel` of `geometry/props/padded-panel.js` ([Parts](part.md)). A panel stuffed and covered with cloth, its edges and corners round: on the walls of a hall so that no word echoes, at the head of a bed, on a door.

```js
import { GeometryBuilder } from 'roamwright';
import { paddedPanel } from 'roamwright/geometry/props/padded-panel.js';

paddedPanel(new GeometryBuilder(), { wide: 1.2, high: 0.6, thick: 0.05, cloth: 0x6b4238 }); // the wall behind it
```

## A parcel locker, a wall of lockers with a screen, for a pavement or a hall

`parcelLockers` of `geometry/props/parcel-lockers.js` ([Parts](part.md)). A wall of lockers that parcels are left in, as stands before a dormitory or a shop: rows of doors of a few heights, a post with a screen among them, and a thin roof over whoever opens one.

```js
import { GeometryBuilder } from 'roamwright';
import { parcelLockers } from 'roamwright/geometry/props/parcel-lockers.js';

parcelLockers(new GeometryBuilder(), { wide: 5, color: 0xf0c020, band: 0x24336b });
parcelLockers(new GeometryBuilder(), { wide: 2.6, roof: 0, screen: 0.2 }); // indoors
```

## A petrified forest, its trees whole, broken off or lying

`createStoneTreeProps` of `geometry/props/prop-stone-trees.js` ([Groups and places](place.md)). A petrified forest's trees: trees turned to stone where they grew, bone-pale and whole down to their twigs; trunks broken off at a few metres with stubs of their limbs; and trunks fallen and cracked across into rounds, as stone logs break. Built like any prop into a kit's builders (`stone`, `rubble`) about its own origin, from a stream (`R`) in a fixed order, and drawn as natural rock is, not as a wall's cut blocks. Worker-safe.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createStoneTreeProps } from 'roamwright/geometry/props/prop-stone-trees.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const trees = createStoneTreeProps({ shapes: createUnitShapes() }),
  parts = { stone: new GB(), rubble: new GB() };
trees.stoneTree(parts, mulberry32(4), 7); // seven metres tall
```

**Gives back:** `stoneTree(B, R, tall = 7, forks = 3)`, a whole tree about `tall` metres, its bare crown forking `forks` times (fewer for a wood seen whole, at a quarter of the faces at two); `stoneStump(B, R, tall = 4)`, a trunk broken off `tall` metres up; `stoneLog(B, R, length = 8)`, a trunk lying along z from the origin, cracked into rounds. Each stands at the origin. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js).

## A piano, a grand piano, an organ's or a synthesiser's keyboard, a music stand, a case for a violin, a guitar or a cello

`keyboardPlaces` of `geometry/props/music-parts.js` ([Parts](part.md)). What music is made at and kept in: an instrument with keys, whether it stands on three legs under its open lid, upright along a wall or on crossed bars; the stand its notes lie on; and the case, of any outline, an instrument is carried in. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { deskStand, keyed, keyboardPlaces, shapedCase } from 'roamwright/geometry/props/music-parts.js';

const into = new GeometryBuilder();
keyed(into, { long: 2.7, lid: 0.7 }); // for a concert
const { stool, player, high } = keyboardPlaces({ long: 2.7 }); // the stool and player face -z
keyed(into, { form: 'upright', wide: 1.45, high: 1.2, color: 0x5a3320 }); // against the wall of a practice room
keyed(into, { form: 'crossed', keys: 61, wide: 1 }); // on crossed bars, for a band
deskStand(into, { high: 1.2, sheet: true });
shapedCase(into, { long: 1.35, wide: 0.48, waist: 0.72, neck: 0.36, leans: 0.12 }); // a violoncello's
```

**Gives back:** The front edge and height of the white keys, middle of the stool and origin for the seated pose. **Shown by:** [bilkent/odeon/rehearsal.js](../../examples/bilkent/odeon/rehearsal.js).

## A plait, a garland or a braided chain, and a band wound round a post or a tree

`plait` of `geometry/props/plait-parts.js` ([Parts](part.md)). Plaits: three strands of cloth, straw or hair laid over one another, hung from one place to another or laid along a line, and what is wound round a post, a trunk or a column, plaited or plain. The wind takes what is slack of a plait, as it does rope.

```js
import { bole } from 'roamwright/geometry/props/growth-parts.js';
import { plait, wrap } from 'roamwright/geometry/props/plait-parts.js';

const { foot } = bole(into, { high: 1.4, thick: 0.4, flare: 0, narrows: 1 });
const { round } = wrap(into, { at: foot.at, up: 0.9, wide: 0.42, turns: 3 });
plait(into, { at: round.at, to: [3, 0.2, 0], sag: 0.4, cloth: 0x3f5a6a });
```

## A plank door in its frame with hinges, a lock and a handle; a porthole or a round window with a brass rim

`plankDoor` of `geometry/props/plank-door.js` ([Parts](part.md)). A door of planks shut in its frame, for a cabin, a cellar, a hut or a gate's wicket: strap hinges with their studs, a lock and a handle; and a round light with a metal rim for the wall beside it. For a door that swings on a cue there is `createCalledDoor`.

```js
import { GeometryBuilder } from 'roamwright';
import { standing } from 'roamwright/geometry/props/craft.js';
import { plankDoor, roundLight } from 'roamwright/geometry/props/plank-door.js';

const into = new GeometryBuilder();
plankDoor(into, { at: standing(0, 0, 0), wide: 0.9, high: 2, hinged: 'left' });
roundLight(into, { at: standing(1.4, 1.4, 0), wide: 0.5 });
```

## A planter, a flower tub, a stone trough of plants, topiary, a clipped bush in a pot

`planter` of `geometry/props/planter-parts.js` ([Parts](part.md)). What stands planted before a door: a box or a bowl of earth, and a plant clipped to a shape.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { clippedPlant, planter } from 'roamwright/geometry/props/planter-parts.js';

const into = new GeometryBuilder(),
  { soil } = planter(into, { wide: 2.4, deep: 0.9, high: 0.7, of: 'stone' });
clippedPlant(into, { at: soil.at, shape: 'spiral', high: 1.4, wide: 0.7 });
```

## A plaster bust, a cast hand or drawing solids for a studio, a museum or a study

`plasterCast` of `geometry/props/plaster-parts.js` ([Parts](part.md)). What is drawn after in a school of art, cast in plaster: a head on its neck and block as an old sculptor cuts one, a hand that stands up from its wrist, and the plain solids every beginner draws first, a cube, a ball, a cone, a cylinder and a prism. Cast from a living head and hand they are in `geometry/people/life-casts.js`.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { plasterCast } from 'roamwright/geometry/props/plaster-parts.js';

const into = new GeometryBuilder();
plasterCast(into, { shows: 'head' });
plasterCast(into, { shows: 'solids', seed: 3 }); // set out for a class
```

## A plough to stand in a field, with or without its yoke

`buildPlough` of `geometry/props/prop-plough.js` ([Parts](part.md)). A beam plough with a forged share and optional draft yoke.

```js
import { buildPlough } from 'roamwright/geometry/props/prop-plough.js';

buildPlough(into, { yoke: { ahead: 3.2, height: 1.25, halfWidth: 1.3 } });
```

## A pressure regulator, a round inspection window or a chamber with supply lines

`regulator` of `geometry/props/process-parts.js` ([Parts](part.md)). Fittings for a laboratory or workshop. A regulator stands on the neck of a bottle. A vacuum chamber stands on a cabinet and carries a controller on its top. Its sight glass, with a bolted flange, can be fitted to a tank or door on its own.

```js
import { GeometryBuilder } from 'roamwright';
import { regulator, sightGlass, vacuumChamber } from 'roamwright/geometry/props/process-parts.js';

regulator(new GeometryBuilder(), { reading: 0.8 });
sightGlass(new GeometryBuilder(), { wide: 0.32, bolts: 12 });
vacuumChamber(new GeometryBuilder(), { wide: 1, lines: 4 });
```

## A print shop's machines: etching press, screen printing table, drying rack, plotter, laser cutter

`etchingPress` of `geometry/props/print-parts.js` ([Parts](part.md)). What prints are pulled with: a press with its great wheel, bed and felts, a table with a screen on hinges, a rack of wire shelves where wet sheets dry, a printer as wide as a drawing, a cutter that works by light under its lid, and the enlarger of a dark room.

```js
import { dryingRack, etchingPress, laserCutter, screenTable, widePrinter } from 'roamwright/geometry/props/print-parts.js';

etchingPress(into, { wide: 0.7, bed: 1.4 });
screenTable(into, { open: 0.7, ink: 0xb3352a }); // its frame up, a sheet under it
dryingRack(into, { shelves: 24, full: 0.6 });
```

## A puddle, or something spilt on the ground

`puddle` of `geometry/props/puddle-parts.js` ([Parts](part.md)). Something wet that lies on the ground: rain in a hollow, spilt oil, blood, what thaws out of a carcass. Its edge is ragged and it stands no higher than a finger.

```js
import { GeometryBuilder } from 'roamwright';
import { puddle } from 'roamwright/geometry/props/puddle-parts.js';

const into = { cloth: new GeometryBuilder() };
puddle(into, { wide: 2.4, deep: 1.5, wet: 0x1f1714, rim: 0x3a2a20 });
```

## A quiver with arrows in it, leaning on a rock, on a peg or on a back

`quiver` of `geometry/props/quiver-part.js` ([Parts](part.md)). A quiver: a case of leather bound at its mouth and its foot, its strap down one side, and the arrows in it with their feathers out.

```js
import { GeometryBuilder } from 'roamwright';
import { quiver } from 'roamwright/geometry/props/quiver-part.js';

quiver(new GeometryBuilder(), { arrows: 12, feather: 0x8f3a2a });
```

## A ring to chain somebody to, to moor a boat or tie a horse

`ringBolt` of `geometry/props/ring-bolt.js` ([Parts](part.md)). An iron ring on an eye that is let into stone or wood: what a prisoner, a boat, a bull or a hawser is made fast to, on a wall's top, on a quay, in a stable's floor. Its eye stands at the joint, and the ring has fallen over to one side; hung from a wall it is turned to look out of it.

```js
import { GeometryBuilder } from 'roamwright';
import { ringBolt } from 'roamwright/geometry/props/ring-bolt.js';

ringBolt(new GeometryBuilder(), { wide: 0.45, thick: 0.08, plate: 0.3 });
```

## A rope, a line for washing or pennants, a coil, a net

`rope` of `geometry/props/rope-parts.js` ([Parts](part.md)). Rope: a line from one place to another that sags by its own weight, one that hangs with its end tied, a coil of it, guy ropes let go, and netting, hung or heaped. Hemp by default, in any colour and thickness: a thread, a cable, a creeper. The wind takes what is slack of it, as it does cloth.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { hanging, pole } from 'roamwright/geometry/props/hanging-parts.js';
import { rope } from 'roamwright/geometry/props/rope-parts.js';

const left = pole(into, { at: standing(-3, 0, 0), high: 2.4 }), right = pole(into, { at: standing(3, 0, 0), high: 2.4 });
const { hangs } = rope(into, { at: left.top.at, joins: right.top, sag: 0.3, hangs: 6 });
for (const fits of hangs) hanging(into, { at: fits.at, fits, wide: 0.5, long: 0.8 });
```

## A scarecrow or an effigy on its stake, or a field of bound figures seen from far off

`raggedFigure` of `geometry/props/ragged-figure.js` ([Parts](part.md)). A small figure in rags with its arms up and out and its legs apart, looking to +z: a scarecrow on its stake, an effigy, somebody bound, for a field of them seen from far off. It has no face and little shape; near ones are rounded.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { raggedFigure } from 'roamwright/geometry/props/ragged-figure.js';

raggedFigure(into, { at: standing(4, 1.3, 0), size: 0.9 });
```

## A street barricaded with carts and barrels, or ladders against a wall

`siegeLadder` of `geometry/props/prop-siege.js` ([Groups and places](place.md)). The works at a wall under siege, each where it stands on the ground: ladders, and barricades across a street's mouth. The engines that throw, roll and ram are machines (geometry/machines/siege-kinds.js). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { barricade, siegeLadder } from 'roamwright/geometry/props/prop-siege.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const shapes = createUnitShapes();
barricade(into, shapes, mulberry32(4), groundAt, { ax: -5, az: 0, bx: 5, bz: 0 }); // from one house to the other
siegeLadder(into, shapes, { x: 0, y: 0, z: 3.6, topY: 8, top: 0, tone: [0.4, 0.3, 0.2] });
```

## A strip of pebbles, a bed of gravel or a heap of small stones

`pebbleBed` of `geometry/props/pebble-bed.js` ([Parts](part.md)). A bed of loose stones on the ground, in a kerb or without: white pebbles along a wall, gravel round a post, a heap of coal.

```js
import { GeometryBuilder } from 'roamwright';
import { pebbleBed } from 'roamwright/geometry/props/pebble-bed.js';

pebbleBed(new GeometryBuilder(), { wide: 6, deep: 0.8 });
```

## A table for a meeting, a padded bench along a wall, a desk where guests are received, or a till

`shapedTable` of `geometry/props/meeting-parts.js` ([Parts](part.md)). What people sit down to together, or stand before to ask: a long table with ends of any roundness, a padded bench along a wall, the raised front of a desk where one is received, and a till. Each stands upright at its joint, x across and its front to +z.

```js
import { GeometryBuilder } from 'roamwright';
import { longBench, shapedTable } from 'roamwright/geometry/props/meeting-parts.js';

const into = new GeometryBuilder(),
  { places } = shapedTable(into, { wide: 4.2, deep: 1.4, belly: 0.3, ends: 0.2 }); // a chair to each of its places
longBench(into, { wide: 5, cloth: 0x2a2422 });
```

## A thing stood on open ground, its shade under it

`standOnGround` of `geometry/props/on-ground.js` ([Groups and places](place.md)). Stands a thing out of doors: one of the engine's kinds, or a world's own, in the builders of a house kit, with the soft shade on the ground under it that a room's own light gives it indoors. `furnish` is the same for a room.

```js
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';

standOnGround(kit, 'barrel', { x: 2, z: -1 });
standOnGround(kit, 'crate', { x: 2.8, z: -1, yaw: 0.3, wood: 0x6d583f });
```

**Gives back:** The joints of its parts. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A water channel in a mall or a garden, modern leaning lamps, a cast-iron lamp post, a lit sign with a brand

`waterRun` of `geometry/props/mall-street-parts.js` ([Parts](part.md)). What stands along the street of a shopping centre, under glass or in its court: a pair of leaning lamps with lit tips, the cast post of an old street lamp, a winding channel of water with green islands between raised kerbs, a lit box with a maker's name.

```js
import { waterRun } from 'roamwright/geometry/props/mall-street-parts.js';

const { islands } = waterRun(into, { line: [[-12, 0], [-4, 1], [4, -1], [12, 0]], wide: 2.6, islands: 3 });
// on each island a plant of one's own
```

## A yurt of hides, a clan's standard and a hearth on the steppe

`createSteppeCampProps` of `geometry/props/prop-steppe-camp.js` ([Groups and places](place.md)). A steppe people's camp: a yurt of lashed hides under a cone of hide, a skull on its pole with a mane of burnt grass, a clan's standard hung with skulls and hides, and a ring of hearth stones round a fire's charred sticks. Built like any prop into a kit's builders (`wood`, `cloth`, `trim`, `stone`) about its own origin, from a stream (`R`) in a fixed order. Worker-safe.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { createFigureUnitShapes, createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createSteppeCampProps } from 'roamwright/geometry/props/prop-steppe-camp.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const camp = createSteppeCampProps({ shapes: { ...createUnitShapes(), ...createFigureUnitShapes() } }),
  parts = { wood: new GB(), stone: new GB(), cloth: new GB(), trim: new GB() };
camp.yurt(parts, mulberry32(4), 3, 0x7a634a); // three metres from its middle to its wall
```

**Gives back:** `yurt(B, R, radius, tone, far = false)` (its hide `tone` sRGB hex, `far` a plainer one for the distance, its door toward +z), `skullPole(B, R)`, `clanStandard(B, R, tone)` (its hides `tone`) and `hearthRing(B, R)`.

## A yurt or a ger: the tent of a people of the plains

`feltTent` of `geometry/props/plains-tents.js` ([Parts](part.md)). The tent of people who live by herds on open grass: felt lashed over a round wall of lattice, with a low cone of a roof and a painted door. For hides over poles, a cone or a dome, see `hideTent` of geometry/props/tent-parts.js.

```js
import { GeometryBuilder } from 'roamwright';
import { feltTent } from 'roamwright/geometry/props/plains-tents.js';

const into = new GeometryBuilder();
feltTent(into, { wide: 6.2, wall: 1.6, rise: 1.3, door: 0x8a3a24 });
```

## An arrow, a crossbow bolt or a throwing knife

`buildArrowGeometry` of `geometry/props/projectile-shapes.js` ([Wholes](whole.md)). Procedural ballistic projectile meshes: broadhead arrows, steel-bodied crossbow quarrels, and double-edged throwing knives. Local origin sits right behind the striking point with `+z` pointing forward into the target and `-z` extending back along the shaft or grip.

```js
import { buildArrowGeometry, buildKnifeGeometry } from 'roamwright/geometry/props/projectile-shapes.js';

const arrow = buildArrowGeometry();
const knife = buildKnifeGeometry();
```

**Gives back:** Built arrow geometry.

## An escalator or a sloped moving walk from one floor to the next in a shopping centre, a station or an airport

`stepsOfMovingStair` of `geometry/props/moving-stair.js` ([Parts](part.md)). Moving stairs: lanes of grooved steps side by side that rise out of a comb plate and flatten again before the next, each between two balustrades of glass or of sheet metal with a black handrail that goes round their ends, on a clad girder; with `belt`, the moving walk on which trolleys go up. They stand still as they are built.

```js
import { GeometryBuilder } from 'roamwright';
import { movingStair, stepsOfMovingStair } from 'roamwright/geometry/props/moving-stair.js';

const told = { high: 4.5, long: 7.8, lanes: 2 };
movingStair(new GeometryBuilder(), told);
movingStair(new GeometryBuilder(), { high: 3.4, long: 13, belt: 1, wide: 1 }); // a sloped moving walk
stepsOfMovingStair(told); // how many steps lie between the two floors
```

## An optical table with lenses, mirrors and a beam on it, a microscope of today or of brass

`holedSlab` of `geometry/props/optics-parts.js` ([Parts](part.md)). What one looks and measures with: a slab full of threaded holes on heavy legs, what is screwed down on it to hold a lens, a mirror or a lamp, and a microscope.

```js
import { GeometryBuilder } from 'roamwright';
import { holedSlab, microscopeBody, rodMount } from 'roamwright/geometry/props/optics-parts.js';

const into = new GeometryBuilder(),
  { top } = holedSlab(into, { wide: 1.2, deep: 0.6 });
rodMount(into, { at: top.at, holds: 'mirror' });
microscopeBody(new GeometryBuilder(), { eyes: 1, color: 0x8a6a2c }); // of brass, with one eyepiece
```

## An ornament to crown a back, a gate or a chest with, or bands of metal round its posts; a badge, a token or a brooch like a wheel; a great round relief on a wall; wings on a helm or a standard

`sunburst` of `geometry/props/ornament-parts.js` ([Parts](part.md)). What only pleases the eye: a sunburst, rays round a disc over a rail, to crown a chair's back, a gate or a chest; metal bands round its posts; a small wheel of metal, a token, a badge or a brooch; a round relief for the wall of a hall; and a pair of spread wings for a helm, a staff's head or a skull.

```js
import { roundRelief, sunburst, wheelToken } from 'roamwright/geometry/props/ornament-parts.js';

sunburst(into, { wide: 1.4, reach: 0.5, heart: 0x4f8a79 }); // or a row of a recipe: { part: sunburst, on: 'back.crest' }
wheelToken(into, { wide: 0.11, spokes: 6 }); // it lies flat
roundRelief(into, { wide: 2.5, blocks: 44 }); // against a wall, and looks to +z
```

## Broken pottery lying about, on a rubbish heap, a ruin or the floor of a kitchen

`potsherd` of `geometry/props/potsherd.js` ([Parts](part.md)). A broken piece of a pot's wall, as a shape to strew by the hundred: curved as the pot was, its edges snapped, a thicker lip on one from its rim. It is as wide as one metre and lies on its back, its lowest point at the origin.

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

`carvedPawn` of `geometry/props/map-pawns.js` ([Parts](part.md)). The carved pieces that stand for armies on a commander's map table: a foot regiment, a body of horse with a horse's head and neck, and a commander, each turned and carved on a moulded plinth.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { carvedPawn } from 'roamwright/geometry/props/map-pawns.js';

const pieces = new GeometryBuilder();
carvedPawn(pieces, { origin: [0, 0.8, 0], kind: 'cavalry', height: 0.165, color: [0.24, 0.07, 0.05], yaw: 0.2 });
```

## Cushions of moss round a pool, a spring or a flagstone

`mossCushions` of `geometry/props/moss-part.js` ([Parts](part.md)). Moss where it is wet: low soft cushions of it, over a piece of ground or round the rim of a pool.

```js
import { mossCushions } from 'roamwright/geometry/props/moss-part.js';

mossCushions(into, { wide: 3, ring: true, count: 9, moss: [0x55603a, 0x4a5a33] }); // round a pool three metres wide
```

## Everything that stands about a camp, a market, a quay, a farm or a road, from one call

`createProps` of `geometry/props/props.js` ([Groups and places](place.md)). A world's props in one call: the furniture of camps, markets, streets, quays, farms, roads, graveyards and battlefields, bound to the world's unit shapes, noise, hash, sculptor and horse, and to the frame and palette of its house kit, so that every prop is built into the kit's builders like a house. Worker-safe: a worker's builders reach the same props. What turns, lifts or throws is a machine (geometry/machines/).

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const shapes = createUnitShapes(),
  { vnoise } = createNoise(5),
  houseKit = createHouseKit({ shapes }),
  props = createProps({ houseKit, shapes, vnoise, hash: createHash(5) });
props.haycock; // each builds into a house kit's builders: its own comment says what it takes
```

**Gives back:** The builders of `createTradeProps`, `createTentProps`, `createCampProps`, `createVehicleProps`, `createStreetProps`, `createHarbourProps`, `createDoorProps`, `createTombProps` and `createBattlefieldProps`, with `sheaf`, `haycock`, `sackLying` and `sackStanding`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [small-world-town.js](../../examples/small-world-town.js).

**Made of:**

- `geometry/props/prop-camp.js`: The furniture of an army's camp or a siege line besides its tents: fodder stacks, a weapon rack, a cookfire, a well and a trough, a woodpile, a watch brazier and a raven.
- `geometry/props/prop-harbour.js`: The furniture of a quay: nets hung to dry on a rack, built into a house kit's builders round the kit frame's origin, the water to +z.
- `geometry/props/prop-haycock.js`: A raked heap of hay.
- `geometry/props/prop-loads.js`: What carts and wagons carry, laid on their beds: sacks, crates and barrels, a harvest's sheaves, a traveller's chests.
- `geometry/props/prop-sheaf.js`: A gathered sheaf of cut grain, lofted from its cut ends to its seed heads and pinched under its binding, its straws drawn one by one near the viewer.
- `geometry/props/prop-street.js`: Street furniture a city's builders set out: gas valves where the mains rise, benches and wells.
- `geometry/props/prop-tents.js`: The canvas of a camp: a wall tent, a soldier's ridge tent, a standard on its pole, a square pavilion, stores under a fly, and a lean-to shelter.
- `geometry/props/prop-trade.js`: What stands about where people trade: barrels, crates and sacks by a wall, a market stall (its night cover: stall-cover.js), a goldsmith's stall, a toll booth and a trough.
- `geometry/props/prop-vehicles.js`: Carts and wagons as things that stand about, loaded with what their world carries: the kinds of geometry/vehicles/cart-kinds.js built into a house kit's builders round the kit frame's origin, their shafts or pole to +z.

## Lines painted on a floor, a board or a page: a court's, a car park's, a drawing's

`arcOf` of `geometry/props/painted-line.js` ([Parts](part.md)). Flat lines of an even breadth written into a builder: the lines of a playing court, a marker's words on a board, the plan on a drawing table, a border on a carpet. Corners are mitred, so a rectangle has whole ones.

```js
import { arcOf, paintedLine } from 'roamwright/geometry/props/painted-line.js';

paintedLine(into, [[-7, 4], [7, 4], [7, -4], [-7, -4]], { wide: 0.05, closed: true, lies: true }, [1, 1, 1]);
paintedLine(into, arcOf(1.8), { wide: 0.05, closed: true, lies: true }, [1, 1, 1]);
```

**Gives back:** The points.

## Sacks of grain or flour, standing or lying in a heap

`sackLying` of `geometry/props/prop-sacks.js` ([Parts](part.md)). A sack of grain: the one shape every sack and bale is drawn from. Standing, it is a metre tall (its tuft included) on a flat bottom, a metre across and 0.72 deep (sized where it is put): a boxy body that bellies out low where the grain settles, shoulders drawn in by the folds of the cloth to a neck tied off with a cord, and the gathered mouth flaring above the tie. Open, it ends in a rolled rim with the grain standing in it. Lying, it is the same turned on its side and pressed flatter by what lies on it. Worker-safe.

```js
import { sackLying, sackStanding } from 'roamwright/geometry/props/prop-sacks.js';

const cloth = [0.45, 0.36, 0.22];
sackStanding(into, cloth, { x: 0, y: 0, z: 0, ry: 0.3, tall: 0.9, wide: 0.5 });
sackLying(into, cloth, { x: 0.8, y: 0, z: 0, ry: 1.2, long: 0.9, wide: 0.5, high: 0.3 });
```

## Sand or gravel raked in rings round a pool or a stone, a garden of dry stones

`rakedSand` of `geometry/props/raked-sand.js` ([Parts](part.md)). Fine sand on a floor of stone, raked or blown into low ripples that run in rings round a pool, a stone or a tree, here and there swept away.

```js
import { rakedSand } from 'roamwright/geometry/props/raked-sand.js';

rakedSand(into, { from: 5.2, rings: 14, within: 8.7 }); // round a pool, on a square of flagstones 17.4 m wide
rakedSand(into, { from: 0.8, rings: 9, gone: 0, sand: 0xd8d0c0 }); // round a stone in a garden of gravel
```

## Scaffolding round a building that is being built

`buildPoleScaffold` of `geometry/props/prop-scaffold.js` ([Parts](part.md)). Scaffolds of timber and poles, to stand on or to build at.

```js
import { buildPoleScaffold } from 'roamwright/geometry/props/prop-scaffold.js';

buildPoleScaffold(into);
```

## Sheaves stood together to dry in a cut cornfield

`createStook` of `geometry/props/prop-stook.js` ([Wholes](whole.md)). Sheaves set up to dry in a cornfield.

```js
import { createSheaf } from 'roamwright/geometry/props/prop-sheaf.js';
import { createStook } from 'roamwright/geometry/props/prop-stook.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const stook = createStook(createSheaf({ vnoise: createNoise(3).vnoise }));
const near = stook(mulberry32(4), false); // a geometry
```

**Gives back:** `stook(random, far)`: eight sheaves stood in two rows leaning on each other, their ears up to dry, the ridge along z; `far` the coarse form.

## The blade of a scythe or a sickle; the pegs on a scythe's shaft

`sweptBlade` of `geometry/props/reaping-parts.js` ([Parts](part.md)). What a scythe or a sickle has that no other tool has: its long swept blade, and the pegs its shaft is held by. The rest of it is a haft and a collar (tool-parts.js).

```js
import { GeometryBuilder } from 'roamwright';
import { shaftPegs, sweptBlade } from 'roamwright/geometry/props/reaping-parts.js';

const into = new GeometryBuilder();
shaftPegs(into, { apart: 0.45 });
const { tip } = sweptBlade(into, { reach: 0.6, bows: 0.4 });
```

## The floor beside and behind raised rows, up to the walls of any room, with a rail where a way stays open below

`rowsToWalls` of `geometry/props/rows-to-walls.js` ([Parts](part.md)). The floor of rising rows carried on to the walls of the room they stand in: beside their ends level by level, straight or bent as they are, and level behind the last. Without it the rows are a block that stands free, and whoever steps off its aisle falls into the slot beside it. Where a door lies beside them the way from it to the front stays down, and a rail runs along what looks down on it.

```js
import { rowsToWalls, wallFloor } from 'roamwright/geometry/props/rows-to-walls.js';

const rows = { wide: 10, rows: 8, deep: 0.95, rise: 0.3, aisles: [[-1, 2.2], [1, 2.2]] },
  walls = [[[-6.2, 2], [6.2, 2], [6.2, -9], [-6.2, -9]]]; // the room, in the frame of the rows
const { terraces, edges, heightAt } = rowsToWalls(rows, { walls }); // as numbers alone
wallFloor(into, { ...rows, walls, open: [2.4, 0] }); // on the left a door lies 2 m behind the first row's front
```

**Gives back:** Its convex pieces with their height, that of what lies before them and the line their front stands on; the lines `[x, y, z]` along each drop, on the floor above it; the floor's height over the rows and beside them.

## Thousands of bones and skulls on the ground, drawn cheaply

`createRemains` of `geometry/props/remains.js` ([Parts](part.md)). Remains: the bones, skulls and dead a battle, a siege, a famine or a burned town leaves on the ground. A heap of bones is thousands of copies of a few small shapes, so they are gathered as instances (`createRemains`, drawn by `remainsMeshes` in `rendering/props/remains.js`) rather than merged into a set's geometry; the shapes themselves (`longBone`, `beastSkull`, `ribRack`, `skull`, `femur`) write into any sink with a geometry builder's `add`, so a town's few charred bones can stay in its merged kit while a trench of thousands is instanced. `strewFallen` lays a field's dead, thickest at its middle. Worker-safe (no DOM or WebGL).

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createRemains, skull } from 'roamwright/geometry/props/remains.js';

const bones = createRemains();
skull(bones, createUnitShapes(), { x: 0, y: 0.1, z: 0, scale: 0.22, yaw: 0.4, tone: [0.7, 0.66, 0.56], dark: [0.03, 0.02, 0.02] });
```

**Gives back:** `M`, `add`, `box`, `count`, `shapes`, `forEachPiece`, `release`.

## Washbasins under a mirror, a toilet, cubicles with doors, a soap or towel box, a hand dryer

`basinRow` of `geometry/props/restroom-parts.js` ([Parts](part.md)). What a washroom has: basins in a row under a mirror, on a counter, on columns or on the wall; a closet to sit on or to squat over; cubicles with doors; and the box on the wall that gives soap, towels or warm air. Each has the wall at its back and its front to +z, its middle over its joint, x across.

```js
import { GeometryBuilder } from 'roamwright';
import { basinRow, closet, cubicles } from 'roamwright/geometry/props/restroom-parts.js';

const into = new GeometryBuilder(),
  { places } = cubicles(into, { across: 4, ajar: 0.5 });
for (const place of places) closet(into, { at: place.at });
basinRow(into, { basins: 1, stand: 'column', mirror: 0 }); // one alone, on its foot
```

## What a statue, a column, a cross or a trophy stands on: steps, a spreading foot, a shaft

`spreadFoot` of `geometry/props/monument-parts.js` ([Parts](part.md)). What a monument stands on, block by block: steps all round, a foot that spreads in a hollow curve, a shaft with its edges taken off, square, of many sides or round, and the words cut into it (`letterRow`). Each has the joint `top`, where the next one stands.

```js
import { GeometryBuilder } from 'roamwright';
import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
import { spreadFoot } from 'roamwright/geometry/props/monument-parts.js';

spreadFoot(new GeometryBuilder(), { wide: 3, top: 2.2, high: 0.8, sides: 8 }); // under a column with eight sides
buildThing(new GeometryBuilder(), 'monumentBase', { steps: { count: 3 }, name: { text: 'LIBERTY' }, words: null });
```

## What is left beside a wine press, or thrown out of a kitchen

`pressedFruit` of `geometry/props/pressed-fruit.js` ([Parts](part.md)). A low heap of fruit pressed for its juice: torn halves lying any way up in their pulp, thick in the middle and thin at the edges.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { pressedFruit } from 'roamwright/geometry/props/pressed-fruit.js';

pressedFruit(into, { random: mulberry32(41), shapes: createUnitShapes() });
```
