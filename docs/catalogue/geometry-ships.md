---
title: geometry/ships
---

# geometry/ships

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/ships/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A boat with a lateen sail

`lateenMast` of `geometry/ships/ship-lateen.js` ([Parts](part.md)). A lateen rig as parts: a short mast raked forward, and the long yard slung from its head with the sail under it, hoisted as she sails, lowered along her as she lies at rest, or built apart from her for a boat that does both. Its shrouds are the `shrouds` of ship-rig.js.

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

## A cabin, a hold or an oar deck that one can go down into, under the decks of a ship

`roomBelow` of `geometry/ships/ship-rooms.js` ([Parts](part.md)). What lies under a ship's decks: a room between two bulkheads, floored, lined and beamed out to her own sides, with the masts' heels coming down through it; and the bench a rower sits on. A room is told where it begins and ends and how high its floor lies; its breadth, its sides and what is over it come of her hull, so that it fits any ship.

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

## A cog, a rowing boat, a longboat, a galley or a three-master to begin from

`SHIP_PRESETS` of `geometry/ships/ship-presets.js` ([Wholes](whole.md)). Vessels any world on water might have, as specs for the ship kit (createShipKit): a one-masted cargo boat, an open rowing and sailing boat, a shallow-draught clinker longboat under oars and a single square sail, a three-masted ship, a galley under oars, a war galley of a warm sea, a narrow skiff that carries passengers over a harbour, and a coaster with two lateen sails. A world tells its own kinds with `defineKind('ship', name, spec)`; these are starting points, in metres in the ship's frame (middle on the waterline, bow to -z, starboard +x), colours as sRGB hex.

```js
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';

const blackCog = { ...SHIP_PRESETS.cog, hull: 0x1c1a18 };
```

**Shown by:** [from-map-town.js](../../examples/from-map-town.js), [small-world-life.js](../../examples/small-world-life.js).

## A deck that sailors can work: pin rails, ladders, pumps, bitts

`ladder` of `geometry/ships/ship-deck-gear.js` ([Parts](part.md)). The working gear of a decked ship, each a part: pin rails inside her bulwarks where her ropes come down, their spare line hung in coils; a ladder up to a raised deck; the pumps by her mainmast and the bitts at her bow. All of it stands at her sides and about her masts: the middle of her deck is left clear to walk and work on.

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

`deck` of `geometry/ships/ship-decks.js` ([Parts](part.md)). What stands on a hull inside her rail: her decks of planks, the boarded fronts of her castles, her bulwarks with their timberheads and cap rail; or, in an open boat, her ribs, bottom boards and thwarts. Each is a part and stands on a joint of `hull` (ship-hull.js).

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

## A galley's oars that pull together, trail or lie shipped

`oarMatrix` of `geometry/ships/ship-oars.js` ([Parts](part.md)). A galley's sweeps or a boat's oars (a spec's `oars`): every oar run out through its port in her side, lying with its blade on the water at rest, trailed aft when shipped, or pulled/backed through a real five-phase stroke (catch, drive, finish, feather and recovery). Blades enter the water square, lift clear and feather flat on recovery, adapt to hull roll and heave so they never fan air or strike the hull, and carry slight deterministic per-oar timing and height differences across a bank.

```js
import { shipLines } from 'roamwright/geometry/ships/ship-lines.js';
import { oarMatrix, oarPorts, oarPose } from 'roamwright/geometry/ships/ship-oars.js';
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';

const spec = SHIP_PRESETS.galley,
  [port] = oarPorts(spec, shipLines(spec));
const place = oarMatrix(port, oarPose(port, 1.2)); // of that oar, at a moment of the stroke
```

**Gives back:** m.

## A hole stove in a ship's or a boat's side, by a ram, a rock or a shot

`stoveHole` of `geometry/ships/stove-hull.js` ([Parts](part.md)). The hole in a ship's side where she was rammed or struck a rock: the dark of her hold in it, and round it the broken ends of her strakes, each snapped off where it gave way and sprung out of the line of the hull. It lies on her side, which looks to +z: turned to it, on a whole hull.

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

## A hull of planks, large or small, that decks, masts and oars can stand on

`hull` of `geometry/ships/ship-hull.js` ([Parts](part.md)). A vessel's hull and her rudder. The hull is her planking (ship-planking.js), her transom (ship-stern.js), keel, stem and sternpost, the posts she carries over her rail (ship-head.js), her wales and skids. Her joints carry her lines (ship-lines.js) to all that stands on her: deck, castles, masts, oars and gear ask her how high and how broad she is where they stand.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';

const yard = new GeometryBuilder();
hull(yard, { long: 9, wide: 2.8, planks: 'clinker', prow: { rise: 1 } }); // floats round the origin, her bow to +z
```

**Shown by:** [small-world-kinds.js](../../examples/small-world-kinds.js).

**Made of:**

- `geometry/ships/ship-outrigger.js`: A galley's outrigger: the long timber that runs outboard of her side over her oar ports, carried on brackets between the oars and planked over, which her fighting men walk and which keeps another hull off her oars.

## A mast, a sail or a ship's rigging, aboard or ashore

`mast` of `geometry/ships/ship-rig.js` ([Parts](part.md)). A square rig as parts: a mast with its top and topmast, its yards with their sails and running rigging (braces, lifts, sheets) brought down to the rail, its shrouds set up with deadeyes, the fife rail at its foot, its stays, and a bowsprit. A lateen's are in ship-lateen.js. A mast may stand on a hull or by itself ashore, as a flagstaff or a crane's: its ropes then come down to the ground about it.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { mast, shrouds, yard } from 'roamwright/geometry/ships/ship-rig.js';

const pole = new GeometryBuilder();
const flagstaff = mast(pole, { high: 10, yards: [[0.86, 7, 6]] }); // ashore; aboard it stands on the `deck` of a hull
yard(pole, { at: flagstaff.yards[0].at, fits: flagstaff.yards[0], sail: 0x9c3b2a });
shrouds(pole, { at: flagstaff.head.at, fits: flagstaff.head });
```

**Shown by:** [small-world-kinds.js](../../examples/small-world-kinds.js).

## A part of a ship that the engine has not, written by myself

`aboard` of `geometry/ships/ship-vessel.js` ([Parts](part.md)). What the parts of a ship share: the numbers of her hull, which her joints carry to all that stands on her; the builders she is written into; and the frame she is built in. A part of a ship goes ahead along +z, as every part does. The shipwright's own arithmetic behind it has her middle at the origin on the waterline, her bow to -z and starboard to +x: a half turn lies between the two. Worker-safe.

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

## A rope that hangs between two places, or lies coiled down

`hangRope` of `geometry/ships/ship-ropes.js` ([Parts](part.md)). Round things swept along a line, for the ship kit: masts and yards that taper, ropes that hang by their own weight between the two places they are made fast, line coiled down on a deck or hung in a coil on a pin, a sail bundled along its yard, casks. Plain arrays, for workers and the page alike.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { coilDown, hangRope } from 'roamwright/geometry/ships/ship-ropes.js';

const line = new GeometryBuilder();
hangRope(line, [0, 3, 0], [6, 2, 0], { radius: 0.02, colour: [0.25, 0.19, 0.1], slack: 0.05 });
coilDown(line, [6.4, 0, 0], { radius: 0.3, rope: 0.02, turns: 4, colour: [0.25, 0.19, 0.1] });
```

## A ship or a boat of my own, built from parts

`buildShip` of `geometry/ships/ship-kinds.js` ([Wholes](whole.md)). The kinds of ship and boat, and how one is built. A kind is a recipe of parts (`{ recipe }`: ship-hull.js, ship-decks.js, ship-rig.js, ship-fittings.js and the rest of this folder), or a row of numbers like those of `SHIP_PRESETS`, which are put to the same parts. A world tells its own with `defineKind('ship', ...)`; from then on the kit, the meshes, the moorings and the fleet know it by its name as they know the engine's. How she floats, heels, rolls and is rowed follows from her parts.

```js
import { GeometryBuilder } from 'roamwright';
import { boatInside } from 'roamwright/geometry/ships/ship-decks.js';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { buildShip } from 'roamwright/geometry/ships/ship-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const boat = new GeometryBuilder();
defineKind('ship', 'ferry', {
  recipe: { hull: { part: hull, long: 9, wide: 3, open: true }, inside: { part: boatInside, on: 'hull.deck', thwarts: [2, 0, -2] } },
});
buildShip(boat, 'ferry');
```

**Gives back:** The joints of each part.

## A ship or a boat, plank by plank from near and light from afar

`createShipKit` of `geometry/ships/ship-kit.js` ([Wholes](whole.md)). The ship kit: every vessel of a world built from a spec by the same hull, rig and fittings, near plank by plank or far as a light hull of the same lines and colours. Plain geometry builders, so Web Workers and the page build the same arrays.

```js
import { createShipKit, oneOf } from 'roamwright/geometry/ships/ship-kit.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { shipParts } = createShipKit(),
  cog = oneOf('cog', mulberry32(4)); // her hull, deck and sail each a shade of their own
const near = shipParts(cog), // each stuff she is made of, as plain arrays
  far = shipParts(cog, { far: true });
```

**Gives back:** The kit's builders (each documented below), each of which takes a ship by her name or her row (`Ship`, ship-kinds.js). `kinds` is the list it was given. **Shown by:** [from-map-town.js](../../examples/from-map-town.js), [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js).

## A ship's lanterns, flag, fenders, nets and stores

`sternLantern` of `geometry/ships/ship-stores.js` ([Parts](part.md)). What a ship carries that hangs over her side, flies from her masts or is stowed on her deck, each a part: fenders, a flag, her stern lantern and the riding light of one that lies moored, a fishing boat's nets, casks, and coils of line.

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

## How high a ship's deck stands and how broad she is, anywhere along her

`shipLines` of `geometry/ships/ship-lines.js` ([Parts](part.md)). A vessel's lines from her spec, as a shipwright draws them: how high her deck and rail stand, how broad she is, how deep her keel lies, the frames her planks are bent round (a floor, a turn of the bilge, sides that lean in over it, hollow ends), and the run of each strake from stem to stern. Her frame: middle at the origin on the waterline, bow to -z, starboard +x, in metres. Plain arithmetic, for workers and the page alike.

```js
import { shipLines } from 'roamwright/geometry/ships/ship-lines.js';
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';

const lines = shipLines(SHIP_PRESETS.cog);
const [deck, half] = [lines.deck(2), lines.half(2)]; // two metres aft of her middle
```

**Gives back:** deck(z) the deck's height, top(z) the rail's, sheer(z) the height of the fair line her planks run up to (the rail where no castle stands on it; under a castle it sweeps up higher than the castle's own rail does), half(z) half her breadth, keel(z) the keel's depth, frame(z, u) a point [x, y, z] of her starboard side from the keel (u 0) to the rail (u 1), uAt(z, y) the u of a height, inner(z, y) half her breadth inside her planking at a height, strakes(z) the heights at which her strakes lie on the frame at z: a function of a strake's share of the way round her side from keel (0) to sheer (1), so that every strake narrows toward her ends as her side does.

## Planks, beams and a keel whose grain runs along the wood

`TimberBuilder` of `geometry/ships/ship-timber.js` ([Matter and motion](matter.md)). Timber as a shipwright works it, for the ship kit: a builder that notes which way the grain of every piece runs, boards between four corners, and timbers swept along a curve (keel, stem, wales, rails) in one piece rather than in straight lengths. What the builder notes is read by the timber surface (rendering/materials/timber-surface.js), which draws grain, seams and fastenings by it; any other material leaves it unread. Plain arrays, for workers and the page alike.

```js
import { TimberBuilder, sweepTimber } from 'roamwright/geometry/ships/ship-timber.js';

const timbers = new TimberBuilder();
sweepTimber(timbers, [[0, 0, -6], [0, -0.4, 0], [0, 0.6, 6]], { breadth: 0.24, depth: 0.3, colour: [0.3, 0.2, 0.12] });
```

## Shields along a ship's side, or a beast's head carved on her stem

`hungShields` of `geometry/ships/ship-war-gear.js` ([Parts](part.md)). What a ship of war shows on her outside, each a part: the shields of her crew hung along her sides, and the carved head of a beast on her stem.

```js
import { GeometryBuilder } from 'roamwright';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { beastHead, hungShields } from 'roamwright/geometry/ships/ship-war-gear.js';

const warship = new GeometryBuilder();
const { rail, stem } = hull(warship, { long: 24, wide: 5, stern: 'pointed' });
hungShields(warship, { at: rail.at, fits: rail, count: 14, round: true });
beastHead(warship, { at: stem.at, fits: stem, size: 1.4, ears: 0.3 });
```

## Timbers of a wreck on a shore

`brokenTimber` of `geometry/ships/ship-wreckage.js` ([Parts](part.md)). What a broken ship leaves on a shore: beams, planks and ribs, each worn, a little sprung and splintered where it gave way. Plain arrays, for workers and the page alike.

```js
import { brokenTimber } from 'roamwright/geometry/ships/ship-wreckage.js';

brokenTimber(into, [0, 0.1, 0], [3.2, 0.3, 0.8], { breadth: 0.22, depth: 0.14, colour: [0.1, 0.08, 0.06], seed: 4 });
```

## To change one part of a ship there is, or to know a ship of parts by her measures

`shipRecipe` of `geometry/ships/ship-recipe.js` ([Wholes](whole.md)). The recipe of parts behind a row of a ship's numbers, and the numbers behind a recipe. A ship is built from parts, as a cart is; but most ships are the same parts in other measures, and a row of numbers (`SHIP_PRESETS`) can be sent to a worker, which a recipe cannot. What floats, moors, rows and mans a ship asks for her numbers: they are read from a recipe here, so that it need tell nothing twice. Worker-safe.

```js
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { numbersOf, shipRecipe } from 'roamwright/geometry/ships/ship-recipe.js';

const cog = shipRecipe(SHIP_PRESETS.cog);
numbersOf({ recipe: { ...cog, hull: { ...cog.hull, wide: 5 } } }).beam; // 2.5, half her breadth
```

**Gives back:** The recipe, as `assemble` (geometry/builder/assemble.js) takes it.

## To fit out a ship of my own: a hatch, a deckhouse, a capstan, a tiller, anchors, oars

`capstan` of `geometry/ships/ship-fittings.js` ([Parts](part.md)). What a hull carries fixed to her decks and sides, each a part: the coaming over a hatch, a deckhouse, a capstan or a windlass, the tiller and its binnacle, a galley's steering oars, anchors catted at the bow, and her oars. What hangs, floats or is stowed is in ship-stores.js.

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

## Yards braced round to the wind, as a crew would trim them

`braceFor` of `geometry/ships/ship-trim.js` ([Parts](part.md)). How a square rig is trimmed: how far her yards are braced round for the wind she has, where a point of a yard or of the sail under it lies then, and which way that sail bellies. Used by the rig (ship-rig.js) and by whoever stands on a yard. Bow to -z, metres.

```js
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { braceFor } from 'roamwright/geometry/ships/ship-trim.js';

const spec = { ...SHIP_PRESETS.cog, brace: braceFor(0, { x: 1, z: -1 }) }; // the wind over her port quarter
```

**Gives back:** A spec's `brace`, radians: above 0 with the starboard yardarms hauled aft, for a wind over her port side.

## Inner parts that several share

- `geometry/ships/ship-furled.js`: A vessel's canvas when it is not set: gathered in folds along its yard and tied there with gaskets, or what is left of a sail that has been torn and has rotted where it hung.
- `geometry/ships/ship-head.js`: What a vessel carries before her stem and at the ends of her keel: the head of a deep-sea ship (the knee that reaches out from her stem, the grating over it, the rails that sweep down to its tip from her bows, the scroll they end in), a galley's beak, and the posts of a longboat or a galley, carried up over her rail and bent inboard.
- `geometry/ships/ship-planking.js`: A hull's planking: strakes that run fair from stem to sternpost and narrow toward her ends as her side does, laid flush (carvel) or lapped (clinker); the straight-planked sides of her castles standing on that (her transom is ship-stern.js's); and the heavy timbers bent round her, her wales, the moulding her castles stand on, her cap rail and the brackets where a castle's rail comes down to her waist.
- `geometry/ships/ship-sails.js`: A vessel's canvas set to the wind: cloths sewn side by side, reefed and patched, roped round its edges, bellied to leeward and creased where it is hauled out, every point of it tagged with how it moves as the wind fills or fails it (motion/weather/cloth-wind.js).
- `geometry/ships/ship-spars.js`: A vessel's round timbers aloft: her masts, bound with rope where they are built of several trees, and her yards.
- `geometry/ships/ship-standing.js`: A vessel's standing rigging: the shrouds that hold her masts, set up with deadeyes on a channel at the rail, with ratlines where sailors climb, the topmast's own over the top, and the fife rail at a mast's foot with what is made fast there.
- `geometry/ships/ship-stern.js`: A decked or square-sterned vessel's stern: her transom, bowed out between the fashion pieces her planks end on and closed over the deck by an arched taffrail; and, where her spec asks for them, the windows of the cabin aft, and a gallery under them that turns the corner into a badge on each quarter, with carved panels over them.
