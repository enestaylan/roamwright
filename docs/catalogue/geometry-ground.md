---
title: geometry/ground
---

# geometry/ground

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/ground/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bench at the edge of a terrace, with its feet and yours on the ground

`offBrink` of `geometry/ground/off-brink.js` ([Parts](part.md)). A bench, a stall or a pair of binoculars at the edge of a terrace, moved back until it stands on it whole, with room for the feet of whoever uses it.

```js
import { offBrink } from 'roamwright/geometry/ground/off-brink.js';

const terrace = [[0, 0], [10, 0], [10, 6], [0, 6]];
console.log(offBrink(terrace, { x: 5, z: 5.5, yaw: 0 }, { before: 1.1, half: 0.9 })); // { x: 5, z: 4.7 }: it looks out over the edge at z 6
```

**Gives back:** `x`, `z`. **Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

## A car park: bays painted in rows, and where the cars stand in them

`carPark` of `geometry/ground/car-park.js` ([Parts](part.md)). A car park as its outline has it: rows of straight or slanted bays beside the aisles one drives in by, painted as lines on the ground, and where in them a car stands. The aisles are the map's where it has them; a lot without any gets its own, along its longer side, as many as it holds. Where that leaves a lot all but empty, a bent strip beside a road or one its lane runs askew through, its bays are tried from the other side and then along its border, and it keeps what holds the most. Worker-safe.

```js
import { carPark, parkingStrip } from 'roamwright/geometry/ground/car-park.js';
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';

const lot = [[0, 0], [40, 0], [40, 17], [0, 17]],
  { bays, marks } = carPark({ points: lot, slant: Math.PI / 8 });
console.log(bays.length); // a car may stand at the `x`, `z` of each, turned by its `yaw`
const beside = carPark({ points: [[0, 0], [24, 0], [24, 3], [0, 3]], kerb: [[0, 0], [24, 0]], paint: 0 }); // four cars facing east without painted dividers
const ground = layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 48, z1: 32 }, areas: [{ points: lot, surface: 'asphalt', colour: 0x55565a }, ...marks] });
const strip = parkingStrip([0,0],[40,0]); // bays to the left, looking down the aisle
```

**Gives back:** `bays`: the middle of each, `way` how one drives into it and `yaw` the turn of a car that did, its nose along +z at 0; `deep` how long it is, metres, as the car stands; a directed bay fixes which end is the front; `marks`: the lines between them, areas for `layGround` that come after the lot's own; `fits`: which way of laying it out was kept, and whether there is room for each bay that was tried, a 0 or a 1. **Shown by:** [bilkent/ankuva/park.js](../../examples/bilkent/ankuva/park.js), [bilkent/center/grounds.js](../../examples/bilkent/center/grounds.js).

## A drain across a square, a gully by a kerb, a gully's cover or a manhole in paving or a road

`slotDrain` of `geometry/ground/drains.js` ([Parts](part.md)). What lies flush in paving: a drain with its slot along pale slabs, a round or a square cover of iron. Areas for `layGround`, laid over what is there.

```js
import { ironCover, kerbIron, slotDrain } from 'roamwright/geometry/ground/drains.js';
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';

const paving = { points: [[-20, 0], [-20, 12], [20, 12], [20, 0]], y: 0, surface: 'flags', colour: 0x9a948b };
const road = { line: [[-24, -2], [24, -2]], width: 6, surface: 'asphalt', colour: 0x55565a };
layGround({ areas: [paving, road, ...kerbIron(road), ...slotDrain([[-20, 4], [20, 4]], { y: 0 }), ...ironCover(3, 8, { y: 0 })], rect: { x0: -24, z0: -8, x1: 24, z1: 16 } });
```

**Gives back:** Areas, the slot after its slabs or one strip of slotted covers. **Shown by:** [bilkent/center/avenue.js](../../examples/bilkent/center/avenue.js), [bilkent/ee-forecourt.js](../../examples/bilkent/ee-forecourt.js).

## A kerb, a bed's edge or a path's border that runs round its corners as stones are laid

`easedKerb` of `geometry/ground/eased-kerb.js` ([Matter and motion](matter.md)). A closed edge as a mason lays a kerb along it: every corner eased, a tip too sharp for a stone drawn back until it is round, a narrow island left its nose, and then in pieces long on a straight and short in a bend. Worker-safe.

```js
import { easedKerb } from 'roamwright/geometry/ground/eased-kerb.js';

const corner = [[0, 0], [30, 0], [30, 20], [0, 20]];
const kerb = easedKerb(corner); // `[x, z]` points, its four corners round
```

**Gives back:** The kerb's own points, or null where too little of an island is left to stand.

## A laid-out land with country round it, its tiles built in any order or by several workers

`layCountry` of `geometry/ground/laid-country.js` ([Groups and places](place.md)). A land laid out in areas with coarser country round it and pools in it: what `createLaidLand` draws, before anything is drawn. A page and its workers each lay the same one from the same options, and share out its tiles. Worker-safe.

```js
import { layCountry } from 'roamwright/geometry/ground/laid-country.js';

const country = layCountry({ size: 192, heightAt: (x, z) => z * 0.02, round: { size: 768, cell: 16 } });
country.heightAt(300, 0);
country.tiles.forEach((tile, i) => country.buildTile(i)); // `CityFaces`, each when it is wanted
```

**Gives back:** `growsAt(x, z, spread)` checks grass clearance as in `layGround`; `bareAt` omits raised rims, `worked` has only grades, `half` and `whole` how far the land and the country go from the origin at most; `tiles` the squares they are built in, the land's own first and the nearest to the origin first of each; the `first` of them are all but those `round.later` puts off, in whose place `buildPlain` lays the same roads in broad squares, without kerbs, stones and steps, from a ground of its own that `letGoPlain` lets go of. **Shown by:** [bilkent/worked.js](../../examples/bilkent/worked.js), [bilkent/worker.js](../../examples/bilkent/worker.js).

## A path from every door to the next way, and steps as broad as the place between two lawns

`leadToWays` of `geometry/ground/fitted-ways.js` ([Parts](part.md)). Ways fitted to what stands round them: from the foot of a door's steps to the next way there is, past the houses between; and steps, a gate or a bridge as broad as the gap they stand in. A map draws the lines of paths and knows neither. Worker-safe.

```js
import { fillGap, leadToWays, splitAtSteps, stairAprons } from 'roamwright/geometry/ground/fitted-ways.js';

const { paths, ways } = leadToWays({
  doors: [{ x: 6, z: 8, nx: 0, nz: 1, width: 2 }], // where, and the way out of it
  ways: [{ line: [[-20, 20], [40, 20]], width: 3 }],
  houses: [[[0, 0], [0, 8], [12, 8], [12, 0]]],
});
paths[0].line; // [[6, 8], [6, 11], [6, 20]]; `ways[0].line` has that last point too, so that `gradeWays` joins the two

const walk = splitAtSteps([{ line: [[0, 0, 0], [0, 0, 3], [4, 0, 3], [4, 1, 5]], width: 2 }]);
walk.paths[0].line; // the whole bend, up to the stairs at [4, 0, 3]

const stairs = [{ from: [0, 1], to: [0, 4], width: 4, y0: 0, y1: 1 }];
stairAprons(stairs, { feet: [{ x: 1, z: 1 }] }); // all four metres across the foot, even beside an offset door

const beds = [[[-9, 0], [-9, 9], [-4, 9], [-4, 0]], [[5, 0], [5, 9], [9, 9], [9, 0]]];
fillGap({ line: [[0, 3], [0, 5]], width: 2 }, { outlines: beds }); // { line: [[0.5, 3], [0.5, 5]], width: 9 }
```

**Gives back:** The new paths, each with the numbers of its door and of the way it comes to; and the ways as they were, with a point where a path meets them. A door that stands on a way already, or finds none, has no path. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/levels.js](../../examples/bilkent/levels.js).

## A paved ring round a monument, a fountain or a round lawn, with bands across it

`ringWalk` of `geometry/ground/ring-walk.js` ([Parts](part.md)). The walk that runs round a monument's island, a fountain or a bed: a ring of slabs crossed by darker bands at equal steps, with a lawn or anything else within. It gives areas for `layGround`; the later lie over the earlier, so what stands on the island comes after them. Worker-safe.

```js
import { ringWalk } from 'roamwright/geometry/ground/ring-walk.js';

const areas = ringWalk({ x: 0, z: 0, outer: 12, inner: 10, bands: 14 });
```

**Gives back:** Rows of `areas`: the slabs, the bands, the lawn. **Shown by:** [bilkent/gate-circle-ground.js](../../examples/bilkent/gate-circle-ground.js).

## A pool or a fountain's basin of any outline in a square, a park or a garden, sunk or raised

`roundOutline` of `geometry/ground/basin.js` ([Parts](part.md)). A basin of water in a ground: of any outline, sunk under the paving or standing over it, with a rim of stone and a floor. It is given as an area for `layGround` and the sheet of water that lies in it, which `createBasinWater` draws. Worker-safe. (`kerbedPool` is a square one of a house's own stones.)

```js
import { COPING } from 'roamwright/geometry/builder/city-surface.js';
import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';

const round = basinArea({ points: roundOutline(0, 0, 4), y: 0, rise: 0.45, rim: { width: 0.25, seed: COPING, nose: 0.009 }, jets: [{ x: 0, z: 0, high: 2.5 }] }), // a fountain one may sit on
  long = basinArea({ points: [[-9, 8], [9, 8], [9, 11], [-9, 11]], y: 0, rise: 0, depth: 0.25, rim: { width: 0.3 } }), // a still sheet, level with the paving
  deep = basinArea({ points: [[-6, 20], [6, 20], [6, 33], [-6, 33]], y: 0, rise: 0.05, depth: 1.8, full: 0.9, floor: { surface: 'tile', colour: 0x7fc4cf } }); // to swim in
// layGround({ areas: [round.area, long.area, deep.area], ... }), createBasinWater({ basins: [round, long, deep] })
```

**Shown by:** [bilkent/ankuva/park.js](../../examples/bilkent/ankuva/park.js), [bilkent/center/avenue.js](../../examples/bilkent/center/avenue.js).

## A ramp beside the steps to a door

`layRamp` of `geometry/ground/outdoor-ramp.js` ([Parts](part.md)). A ramp in the open: up to a door for a wheelchair or a cart, with low walls or a rail at its sides. It answers as a flight of steps does (`outdoor-flight.js`), so `layGround` takes it among its `flights`, where it says `isRamp`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layRamp } from 'roamwright/geometry/ground/outdoor-ramp.js';

const faces = new CityFaces();
layRamp({ from: [5, 1.3], to: [1.2, 1.3], y0: -0.22, y1: 0, width: 1.5, rail: { at: [1] } }).build(faces);
```

**Shown by:** [bilkent/dorms/clear.js](../../examples/bilkent/dorms/clear.js), [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## A ramp or a gangway that can be walked up

`addRampDeck` of `geometry/ground/ramp-deck.js` ([Parts](part.md)). A sloping way that is walked on, as the deck a space keeps of it: a ramp to a wall's walk, a gangway, a bridge's rise. Worker-safe.

```js
import { addRampDeck } from 'roamwright/geometry/ground/ramp-deck.js';

const decks = []; // the floors of the space, which its walkers stand on
addRampDeck(decks, (u, v) => [u, v], { u0: 0, v0: 0, u1: 8, v1: 0, y0: 0, y1: 2.4, width: 2 });
```

## A square or a court paved in fields with bands between them

`bandedPaving` of `geometry/ground/banded-paving.js` ([Parts](part.md)). A court laid in squares of slabs between bands of another stone, as the `aprons` of a plan's `around` or of a laid ground, and where its squares and the crossings of its bands have their middles, for the columns, trees or lamps that stand in them. Worker-safe.

```js
import { bandedPaving } from 'roamwright/geometry/ground/banded-paving.js';

const court = bandedPaving({ at: [2, -10], bays: [4, 2], bay: [6, 5], band: 0.5, y: -0.5, slab: { surface: 'flags', colour: 0xdad7ce }, strip: { surface: 'setts', colour: 0x6f5644 } });
export const around = { aprons: court.aprons, things: [{ thing: 'column', y: -0.5, places: court.middles }] };
```

**Gives back:** `middles` of the squares and `crossings` of the bands as `[x, z, 0]`, row by row; `size` is the whole's. **Shown by:** [bilkent/ankuva/park.js](../../examples/bilkent/ankuva/park.js), [bilkent/buildings/fa.js](../../examples/bilkent/buildings/fa.js).

## A square with rings or arcs in its paving, an oval place, bands that run round a middle

`eyeOutline` of `geometry/ground/ringed-paving.js` ([Parts](part.md)). A place laid out from one point, as the squares of new campuses are: in its middle an eye between two arcs, with thin courses that run from corner to corner of it, and round that bands of a paler stone, ring after ring, over whatever ways and lawns lie there. All of it as rows of `areas` (`layGround`). Worker-safe.

```js
import { eyeOutline, eyeCourses, ringBands } from 'roamwright/geometry/ground/ringed-paving.js';

const hull = [[-42, -36], [42, -36], [42, 36], [-42, 36]];
const eye = { from: [-18, 0], to: [18, 0], left: 8, right: 9 };
const areas = [
  { points: hull, surface: 'flags', colour: 0xaaa8a2 }, // the paving all round
  ...ringBands({ round: eye, every: 3.6, count: 8, width: 0.45, within: hull, colour: 0xdedad0 }),
  { points: eyeOutline(eye), surface: 'flags', colour: 0xd8c9b2 },
  ...eyeCourses(eye, { shares: [0.5], width: 0.12, colour: 0x9a8f80 }),
];
```

**Gives back:** `[x, z]` points, the last joined to the first. **Shown by:** [bilkent/green/ground.js](../../examples/bilkent/green/ground.js).

## A square, a court or a walk on a slope, paved from steps to steps in level terraces

`steppedPaving` of `geometry/ground/stepped-paving.js` ([Parts](part.md)). The height of a broad paving with steps in it: it meets what lies round it, both ends of every flight and the sill of every door, and runs smoothly from one to the other, without the bumps of the land under it. Worker-safe.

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

## A square, a park or a campus: paving, lawns, roads, terraces, walls and steps cut exactly along their edges

`layGround` of `geometry/ground/laid-ground.js` ([Groups and places](place.md)). Ground laid out in areas, as in a park, a square or a campus: paving, lawns, roads and beds, each cut exactly along its edge, some lower or higher than what is beside them, with kerbs and walls where two meet, flights of steps between two levels, and holes where houses stand. One call tells how high it is anywhere, what it is made of, and gives it square by square as faces of the town's material. Worker-safe.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const ground = layGround({
  heightAt: (x, z) => x * 0.03,
  rect: { x0: -60, z0: -60, x1: 60, z1: 60 },
  areas: [
    { points: [[-20, -20], [20, -20], [20, 20], [-20, 20]], surface: 'setts', colour: 0x9a948a, edge: { width: 0.3, rise: 0.02 } },
    { line: [[20, 0], [60, 4]], width: 6, surface: 'asphalt', colour: 0x55555a, rise: -0.12, group: 'road', edge: { width: 0.15 } },
    { line: [[20, 4], [60, 8]], width: 2, surface: 'flags', colour: 0xaba79d, edge: { side: 'right', width: 0.12, rise: 0.09 } },
  ],
  flights: [{ from: [-20, 0], to: [-23, 0], width: 5, steps: 6, y0: 0, y1: -0.9 }],
});
ground.heightAt(0, 0);
for (const tile of ground.tiles()) scene.add(cityMesh(tile.faces, material));
```

**Gives back:** `heightAt(x, z)` is where one stands, on a step and a rim too. `growsAt(x, z, spread = 0)` asks whether a tuft centred on grass clears paving and raised and flush edging by its spread in metres. `edgesAhead(x, z)` lays one stretch of the edges near a place, which else are laid all together when a height there is first asked for, and says whether there was one left. `bareAt` skips the rim; `surfaceAt(x, z)` the name of what one stands on; `areaAt(x, z)` its row, or null; `laidAt` includes the base and omits the stones of an edge; `tiles()` goes through `{ x, z, faces }`, and `boxes()` with `buildBox(box)` builds them one by one in any order; `solids` are the flights' rails, as `createSpaces().addSolids` takes them; `edgesOf(area)` the stones along the edge of one of `areas`, or of one of `kerbs`, as `Beam`s (area-edges.js).

**Made of:**

- `geometry/ground/ground-pieces.js`: The visible surface of one cell of laid ground, after cutting it into areas.

## A wall or a fence that steps with the ground, or how uneven the ground is under something

`steppedLengths` of `geometry/ground/stepped-lengths.js` ([Parts](part.md)). What stands over uneven ground in pieces: a straight run cut into lengths that each step with the ground under it, a wall, a fence, a row of palings; and how far the ground rises and falls under something with a level foot, to bed it by or to leave it out.

```js
import { groundSpan, steppedLengths } from 'roamwright/geometry/ground/stepped-lengths.js';

const groundAt = (x, z) => 0.1 * x + 0.02 * z;
const rows = steppedLengths([0, 0], [30, 8], 4).map(({ x, z, turn, long }) => ({ kind: 'fieldWall', x, z, turn, parts: { wall: { long } } }));
const [low, high] = groundSpan(groundAt, { x: 12, z: 3, wide: 2, deep: 1.2, turn: 0.4 });
const isLevel = high - low < 0.3;
```

**Gives back:** The middle of each, and its turn: its own x runs along the way.

## A wall, a road or a row of boats that follows a shore

`shoreLine` of `geometry/ground/shore-line.js` ([Matter and motion](matter.md)). The line that runs beside a shore, so many metres in from the water's edge or out on it: a harbour's wall, the outline of the quarter behind it, boats beside one another with their bows to the land. It asks only how far a point is from the water, so the shore may come from a map, an outline (`outlineDistance`) or a rule. Worker-safe.

```js
import { shoreLine } from 'roamwright/geometry/ground/shore-line.js';

const shoreAt = (x, z) => z - 40 * Math.sin(x / 200); // land to the south
const wall = shoreLine({ shoreAt, span: [-300, 300], away: 20, out: () => -200 });
```

**Gives back:** `[x, z]`, from the west to the east. **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js).

## An arrow on a road, a speed hump's paint, a disabled parking bay, bays for charging electric cars, yellow hatching

`roadArrow` of `geometry/ground/road-symbols.js` ([Parts](part.md)). What is painted on a road besides lines: arrows, humps in two colours, a bay for the disabled with its wheelchair, green bays for electric cars, a hatched corner where nobody may stop. Each is told where it lies and which way it is read, and is given as areas for a laid ground. Worker-safe.

```js
import { roadArrow, roadHump, disabledBay, chargingBays, hatchedCorner, wheelchairStrokes } from 'roamwright/geometry/ground/road-symbols.js';

const symbol = wheelchairStrokes(); // wheel, seat, arm and head
const areas = [
  ...roadArrow({ at: [0, 20], way: [0, -1] }), // straight on
  ...roadArrow({ at: [3, 20], way: [0, -1], turn: 1 }), // to the right
  ...roadHump({ from: [-3.5, 0], to: [3.5, 0] }), // rows of dashes from kerb to kerb
  ...roadHump({ from: [-3.5, -30], to: [3.5, -30], form: 'stripes', deep: 4 }), // a table with stripes along the way one drives
  ...disabledBay({ x: 10, z: 0, way: [0, 1] }),
  ...chargingBays({ from: [20, 0], to: [20, 10], count: 4 }), // side by side, each with a plug
  ...hatchedCorner({ points: [[12.5, -2.5], [12.5, 2.5], [14, 2.5], [14, -2.5]] }),
];
```

**Gives back:** Areas for `layGround`. **Shown by:** [bilkent/ee-forecourt.js](../../examples/bilkent/ee-forecourt.js), [bilkent/estates/streets.js](../../examples/bilkent/estates/streets.js).

## An old street whose asphalt was dug up and patched

`roadMends` of `geometry/ground/road-mends.js` ([Parts](part.md)). Where a road was dug up and mended, as areas for a laid ground: squares and short lengths of newer or older asphalt, and now and then a narrow trench from kerb to kerb where a pipe was laid. They lie on the road's own area and under its marks. Worker-safe.

```js
import { roadMends } from 'roamwright/geometry/ground/road-mends.js';

const mends = roadMends({ line: [[0, 0], [80, 0]], width: 7 }, { seed: 4 }); // after the road's own area in `layGround`, before `roadMarks`
console.log(mends.length > 3, mends[0].surface); // true 'asphalt'
```

**Gives back:** Areas for `layGround`. **Shown by:** [bilkent/roads.js](../../examples/bilkent/roads.js).

## Bare earth where something was torn down or a bank was cut, with a ragged edge, patches, wheel marks, washed fans, scree and weeds

`bareLot` of `geometry/ground/bare-lot.js` ([Parts](part.md)). Ground laid bare: the lot where a house was torn down, a yard that lorries turn in, a field kept for parking. Nothing about it is drawn with a ruler: the earth ends in tongues over each other, each a shade darker and farther out, it is lighter here and darker there, rain has washed it down a slope in fans and stones have rolled to the foot of it, wheels have left their marks, grass has come back in places, and weeds stand along the rim. It gives the rows for what lays the ground, for its cover and for its plants. Worker-safe.

```js
import { bareLot, brokenRelief } from 'roamwright/geometry/ground/bare-lot.js';

const lot = bareLot({
  outline: [[0, 0], [2, 24], [31, 26], [34, 3]],
  patches: [[12, 10, 6, 0.86]],
  grown: [[27, 20, 3]],
  wheels: [[[4, 3], [14, 9], [18, 22]]],
});
console.log(lot.areas.length, lot.cover.length, lot.rows.length); // for createLaidLand, createNaturalCover and plantWays

// the broken face of a cut bank: no turf round it, two fans of fine earth, and stones that rolled down to its foot
const face = bareLot({
  ...{ outline: [[0, 0], [2, 24], [31, 26], [34, 3]], turf: null, weeds: [] },
  runs: [{ line: [[8, 4], [10, 20]], width: 5 }, { line: [[22, 6], [21, 23]], width: 3, light: 0.9 }],
  scree: { foot: [[2, 23], [31, 25]] },
});
console.log(face.seams.length); // for buildRockOutcrop
const worn = bareLot({ at: [40, 12, 4], turf: null }); // a small worn place on a dry hill
const lift = brokenRelief({ outline: face.cover[0].points, humps: [[9, 12, 7, 1.4]], gullies: [{ line: [[16, 2], [15, 24]], width: 4, deep: 0.8 }] });
console.log(worn.areas.length, lift(9, 12)); // what to add to the height of the slope there
```

**Gives back:** `areas` of the laid ground, `cover` for `areas` of `createNaturalCover`, `rows` for `ways` of `plantWays`, `seams` for `buildRockOutcrop`, and `within`, the outline of the part where nothing stands. **Shown by:** [bilkent/around/east-hill.js](../../examples/bilkent/around/east-hill.js), [bilkent/around/west-bank.js](../../examples/bilkent/around/west-bank.js).

## Car parks laid nearly level on a slope, at one height with their lanes and with the road beside them

`levelLots` of `geometry/ground/level-lots.js` ([Matter and motion](matter.md)). The heights of car parks on a slope: each an even ground that falls no more than a car park may, meets the roads that run through it and past it, and leaves the rest of the slope to a bank outside its kerb. Worker-safe.

```js
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { levelLots } from 'roamwright/geometry/ground/level-lots.js';

const lot = [[0, 4], [40, 4], [40, 24], [0, 24]],
  hill = (x, z) => z * 0.2,
  road = { line: [[-20, 0, 0], [60, 0, 0]], width: 8 },
  [grade] = levelLots({ lots: [lot], heightAt: hill, roads: [road] });
grade.y(20, 22); // about 0.8, where the hill has 4.4
workedHeights({ heightAt: hill, grades: [{ ...road, first: true }, grade] });
```

**Gives back:** A grade for each lot, in their order, for `workedHeights` and `layGround`. Beside the lot its `y` is that of the nearest place on its rim. **Shown by:** [bilkent/levels.js](../../examples/bilkent/levels.js).

## Fallen leaves, weeds in the joints of a kerb, chewing gum, cigarette ends, scraps and stains on a square, a pavement or a platform

`strewPaving` of `geometry/ground/strewn-paving.js` ([Parts](part.md)). What lies on paving that people use: leaves under the trees and blown together along kerbs and steps, weeds that came up in the joints there, chewing gum trodden flat, cigarette ends, a ticket or a cup, and the stains of years, darker where things drip and stand. Numbers for two meshes; `createStrewnPaving` (rendering/land/strewn-paving.js) draws them.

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

**Gives back:** `things` lie on the paving, their colours linear; `films` are in it, their colours with a fourth number, how much they cover. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Grass on the lawns and in the woods of a square, a campus, a park or streets

`createLaidCover` of `geometry/ground/laid-cover.js` ([Groups and places](place.md)). What grows on a land laid out in areas (`layGround`): the turf of its lawns, beds and woods, told as `createNaturalCover` tells an open country's, so that the same grass stands on both (`growGrass`). An area of `grass` is mown turf of its own colour, thicker or thinner by its `wear`; it is never even, but has dry places, trodden ones and bald ones; and it keeps off the stones of its edge.

```js
import { createLaidCover } from 'roamwright/geometry/ground/laid-cover.js';

const lawn = { surface: 'grass', colour: 0x7f8649, wear: 0.4 },
  cover = createLaidCover({ laidAt: x => (x > 0 ? lawn : { surface: 'asphalt', colour: 0x515255 }) });
cover.at(5, 0, [])[3] < 0.3; // grass stands there
cover.at(-5, 0, [])[3]; // 1: none
```

**Gives back:** `at` writes `[dry, damp, stony, worn]`, `worn` 1 where nothing grows; `colorAt` the turf's tone there, sRGB, 0 to 255; `grass`, the sward that grows there.

## Ground made level under a square and graded under paths, running out into the land

`gradeBeside` of `geometry/ground/ground-heights.js` ([Matter and motion](matter.md)). The height of a land that people have worked: the bare land, and over it level places and graded paths, each running out into the land beside it. Worker-safe.

```js
import { gradeBeside, workedHeights } from 'roamwright/geometry/ground/ground-heights.js';

const bank = gradeBeside({ wall: [[0, 0], [1, 8]], foot: [[0, 1], [8, 2]], climb: 0.05 });
const heightAt = workedHeights({
  heightAt: (x, z) => x * 0.04,
  grades: [
    { points: [[-2, 0], [0, 0], [1, 8], [-2, 8]], y: bank },
    { points: [[-20, -10], [20, -10], [20, 10], [-20, 10]], y: 0, blend: 8 }, // a square, level
    { line: [[20, 0, 0], [60, 2, 5]], width: 4, blend: 5 }, // a path that climbs from it
  ],
});
```

**Gives back:** A grade's `y` for `workedHeights`. **Shown by:** [bilkent/green/ground.js](../../examples/bilkent/green/ground.js), [bilkent/ground.js](../../examples/bilkent/ground.js).

## How deep a foundation goes and how high a floor lies for a building on a slope

`rectFooting` of `geometry/ground/footing.js` ([Matter and motion](matter.md)). Ground-footing samplers for structures placed on sloping terrain: samples the four corners of an axis-aligned or rotated rectangular footprint without allocating intermediate arrays, returning the lowest and highest ground elevations plus sunken foundation (`foot`) and raised platform (`top`) elevations so no slope shows daylight under a plinth or buries a floor. Worker-safe.

```js
import { rectFooting } from 'roamwright/geometry/ground/footing.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const { foot, top } = rectFooting(groundAt, 20, -8, { width: 9, depth: 6, sink: 0.5, lift: 0.3 });
into.box(20, (foot + top) / 2, -8, 9, top - foot, 6, [0.45, 0.42, 0.37]); // no daylight under any corner
```

**Gives back:** `min`, `max`, `foot`, `top`.

## How far a place lies from a road, or a road laid into a grid of the ground

`nearestPathPoint` of `geometry/ground/path-field.js` ([Matter and motion](matter.md)). Measure the distance to a path or bake a sampled route into row-major terrain grids.

```js
import { nearestPathPoint, pathBox } from 'roamwright/geometry/ground/path-field.js';

const line = [
    [0, 0],
    [200, 30],
    [420, 10],
  ],
  road = { line, box: pathBox(line) },
  near = {};
if (nearestPathPoint(road, 100, 60, 80, near)) near.d; // metres from the road
```

**Gives back:** True on a hit. A miss leaves the result intact. **Shown by:** [bilkent/center/avenue.js](../../examples/bilkent/center/avenue.js), [bilkent/data/since-the-map.js](../../examples/bilkent/data/since-the-map.js).

## How far any place lies from a town's wall or a lake's shore

`polyField` of `geometry/ground/outline-grid.js` ([Groups and places](place.md)). How far any place is from a closed outline on the ground (a city's wall, a lake's shore), worked out once on a grid and then read.

```js
import { polyField } from 'roamwright/geometry/ground/outline-grid.js';

const wall = [
    [-200, -150],
    [220, -160],
    [240, 170],
    [-190, 180],
  ],
  fromWall = polyField(wall, 10, 60); // read sixty metres round it and more
fromWall(0, 0); // metres, less than nought inside
```

## How far any point lies from the shore

`createShoreGrid` of `geometry/ground/shore-grid.js` ([Matter and motion](matter.md)). Measure signed distance to a land outline directly or bake distances for repeated shoreline queries.

```js
import { createShoreGrid } from 'roamwright/geometry/ground/shore-grid.js';

const shore = createShoreGrid();
shore.layOutShore(-8, -8, 1, 17);
shore.bakeShore([[[-4, -4], [4, -4], [4, 4], [-4, 4]]]);
const inland = shore.shoreDistance(0, 0); // 4 metres
const offshore = shore.shoreDistance(6, 0); // -2 metres
```

## Lanes that wind between huts or tents, and which way each door faces

`bentLanes` of `geometry/ground/bent-lanes.js` ([Groups and places](place.md)). Lanes that wind through a quarter nobody planned: families of them, each on its own bearing, as far apart as told and bent by slow waves. Asked at a place it says how far the nearest lane is and which way a door there looks out onto it.

```js
import { bentLanes } from 'roamwright/geometry/ground/bent-lanes.js';

const lanes = bentLanes([{ every: 23, half: 1.5, turn: 0.3, seed: 1.3 }, { every: 37, half: 1.4, turn: 1.87, seed: 4.1 }]);
lanes(12, -40); // null in a lane; else the bearing a house there faces, to the first family's nearest
```

**Gives back:** The turn of a door there, onto the first family's nearest; null in any of the lanes.

## Lines along the edge of a road, a yellow kerb line, a pavement beside a road, a paved median or traffic island

`dressKerbs` of `geometry/ground/kerb-side.js` ([Parts](part.md)). What follows a kerb: the lines painted along it, the pavement behind it, the paving of the islands it goes round. A kerb is one closed line round all roads and yards (`roadSurface`); here each stretch of it is told by the road it borders and the side it is on, so that a line and a pavement go round every corner and island as the kerb does. Worker-safe.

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

**Gives back:** Areas for `layGround`: `walks` and `islands` before those of the roads, `marks` after them; `sides` are the stretches themselves, what lies behind the kerb to their right. **Shown by:** [bilkent/around/eastern-verge.js](../../examples/bilkent/around/eastern-verge.js), [bilkent/around/side-drives.js](../../examples/bilkent/around/side-drives.js).

## Lowered kerbs where walks cross a street or end at a car park

`pathAprons` of `geometry/ground/path-aprons.js` ([Parts](part.md)). Where footpaths meet roads, drop the kerb across the walk. This gives the paving alone, leaving the markings to the road. Lay after the paths and before the road, so the same curved kerb cuts the paving and holds the asphalt.

```js
import { pathAprons } from 'roamwright/geometry/ground/path-aprons.js';

const walk = { line: [[-8, 1], [8, 3]], width: 2.4 };
const areas = pathAprons(walk, (x, z) => Math.abs(x) < 3);
```

**Gives back:** Areas for `layGround`. A narrow island needs its own through apron with zero run. **Shown by:** [bilkent/dorms/crossings.js](../../examples/bilkent/dorms/crossings.js), [bilkent/ground.js](../../examples/bilkent/ground.js).

## Marks on a road: crossings, lines between lanes, a strip for bicycles

`roadMarks` of `geometry/ground/road-marks.js` ([Parts](part.md)). What lies on a road, as areas for a laid ground: broad bars where people cross, with flared ramps or studded plates at the kerbs, lines whole or dashed between the lanes, a strip of colour for bicycles, a line to stop at, a speed hump. A hump is straight, other marks can bend. Worker-safe.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { roadMarks, crossingApron } from 'roamwright/geometry/ground/road-marks.js';

const marks = roadMarks([
  { line: [[0, 0], [14, 0]], bars: { long: 3.4, wide: 0.6, gap: 0.6 }, plates: { colour: 0xd8a51f, rise: 0.15, group: 'pavement' } }, // a crossing
  { line: [[0, 12], [6, 12]], hump: { high: 0.06, deep: 0.5, panel: 0.45, alternate: 0xb59a4e }, colour: 0x38393b }, // over the lane
  { line: [[7, 4], [7, 90]], at: [-3.3, 0, 3.3], width: 0.12, dash: [3, 9] }, // four lanes
  { line: [[7, 4], [9, 50], [7, 90]], at: [6.2], width: 1.8, colour: 0x3f7f58 }, // a green strip for bicycles
]);
// Follow a finished island kerb round its tips. The road lies to the left, so its edge line takes a negative offset.
const island = [[8, 21], [18, 21], [18, 25], [8, 25]];
marks.push(...roadMarks([{ line: [...island, island[0]], at: [-0.25] }]));
const ground = layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 24, z1: 96 }, areas: marks, base: { surface: 'asphalt', colour: 0x4a4a4c } });
const ramp = crossingApron({ from: [13.5, 0], to: [15.7, 0], run: 1.5 }); // before a road ending at x = 14
const exposed = crossingApron({ from: [0, 0], to: [0, 3], paving: { edge: null } }); // no kerb across its foot
```

**Gives back:** Areas for `layGround`; they come after the road's and the pavement's own, which they lie on. **Shown by:** [bilkent/center/avenue.js](../../examples/bilkent/center/avenue.js), [bilkent/center/grounds.js](../../examples/bilkent/center/grounds.js).

## On which of a campus's kerbstones one stands

`createFiledStones` of `geometry/ground/filed-stones.js` ([Matter and motion](matter.md)). The stones along the edges of laid ground, found by place, all of them in a few arrays of numbers: a campus has hundreds of thousands, and whoever walks through it asks on which one stands.

```js
import { createFiledStones } from 'roamwright/geometry/ground/filed-stones.js';

const stones = createFiledStones();
stones.file({ corners: [[0, 0], [0, 3], [-0.2, 3], [-0.2, 0]], along: [0, 1], length: 3, top: [0.1, 0.4] });
stones.topAt(-0.1, 1.5); // 0.25
stones.topAt(5, 5); // NaN: none lies there
```

**Gives back:** `file` takes a stone: its four corners in the turn in which `convexParts` gives them, from the end it begins at, the way it runs as a direction, and how high its top is at both ends; `topAt` is the height of the uppermost at a place, NaN where there is none, and `orderAt` its number, -1 where there is none; `over` and `some` as `createFiledParts` has them.

## People and a visitor who walk out on a jetty or a deck

`floorsOver` of `geometry/ground/floors-over.js` ([Matter and motion](matter.md)). Level floors over a ground: a landing stage, a deck on posts, the planks of a bridge. Whoever asks how high the ground is gets the floor where there is one, so that people, beasts and the visitor walk out on it. `createWorldLand` takes them as its `floors`.

```js
import { floorsOver } from 'roamwright/geometry/ground/floors-over.js';

const groundAt = floorsOver((x, z) => -0.1 * z, [{ x: 0, z: 4, y: 1.2, turn: 0, wide: 3, long: 16 }]);
groundAt(1, 12); // 1.2, on the planks
```

**Gives back:** The higher of the ground and what floor lies there. **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js).

## Positions beside a curved kerb, or parallel parking clear of junctions

`kerbPlaces` of `geometry/ground/kerb-rows.js` ([Parts](part.md)). Places in rows offset from a road or path. Spacing carries round bends, with gaps where another road comes in.

```js
import { kerbPlaces, kerbBays } from 'roamwright/geometry/ground/kerb-rows.js';
const road={line:[[0,0],[30,0],[30,90]],width:7,park:'lr',taken:0.4};
const posts=[...kerbPlaces(road,{every:3,sides:'r'})];
const parking=kerbBays([road],{every:6});
```

**Gives back:** Sites with x,z, unit direction ux,uz, yaw, side (+1 right) and at, a key for grouping nearby points on one segment. **Shown by:** [bilkent/estates/streets.js](../../examples/bilkent/estates/streets.js).

## Rails round the exposed sides of a stair landing

`layLandingRails` of `geometry/ground/landing-rails.js` ([Parts](part.md)). Level rails between the side posts of adjoining flights at a turn or junction. The middle stays open, even when both flights have middle rails. The same runs stop a walker at the edge. Worker-safe.

```js
import { flightsAlong, layFlight } from 'roamwright/geometry/ground/outdoor-flight.js';
import { layLandingRails } from 'roamwright/geometry/ground/landing-rails.js';

const steps = [[0, 0, 0], [0, 1, 6], [6, 2, 6]];
for (const rail of [{}, { bars: 2, colour: 0x424745 }, { high: 0.7, every: 1, thick: 0.035 }]) {
  const stair = flightsAlong(steps, { width: 2, landing: 2.5, rail });
  layLandingRails(stair.map(row => layFlight(row)));
}
```

**Gives back:** Guards as `layGround` takes them, one for each side with posts at both ends.

## Roads of a map laid evenly over a slope, with both carriageways at one height

`gradeRoads` of `geometry/ground/graded-roads.js` ([Matter and motion](matter.md)). The heights of a net of roads: even along their length, smooth over what the land does in short waves, and the two carriageways of one road side by side at one height. A road goes before all that joins it: the paths that come up to it are graded after it, with its heights as their pins (`gradeWays`).

```js
import { gradeRoads, roadHeights } from 'roamwright/geometry/ground/graded-roads.js';

const roads = gradeRoads({
  heightAt: (x, z) => x * 0.05 + Math.sin(z * 0.2),
  roads: [{ line: [[0, 0], [0, 90]], isOneWay: true }, { line: [[10, 90], [10, 0]], isOneWay: true }],
});
roads[0].line; // [[0, y, 0], [0, y, 6], ...]
roadHeights(roads)(1, 30); // the first one's there
```

**Gives back:** For each road its points as `[x, y, z]`, more of them than were given. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/levels.js](../../examples/bilkent/levels.js).

## Roads that bend in curves, though the map tells them by a few points

`smoothRoads` of `geometry/ground/smooth-roads.js` ([Matter and motion](matter.md)). Roads as they are built, from lines as a map has them: a line's corners become arcs, wide ones on a wide road and tight ones in a yard, and go on so from one row to the next where a road is told in several. Worker-safe.

```js
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';

const [road] = smoothRoads([{ line: [[0, 0], [40, 0], [70, 25]], width: 7 }]);
console.log(road.line.length); // the corner is an arc now
```

**Gives back:** The same rows, each line with more points; two that go on in one another meet on one curve. **Shown by:** [bilkent/estates/paths.js](../../examples/bilkent/estates/paths.js), [bilkent/estates/pond.js](../../examples/bilkent/estates/pond.js).

## Roads that meet with round corners, and one unbroken kerb along them all

`roadSurface` of `geometry/ground/road-surface.js` ([Matter and motion](matter.md)). What a net of roads covers, as it is built: strips along their lines, and wherever two of them, or a road and a yard, come together the corner between them rounded as a car turns, the nose of an island round, a strip too narrow to stand between two roads gone. Its edge comes as closed lines for one kerb that runs on without a gap. Worker-safe.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { roadSurface } from 'roamwright/geometry/ground/road-surface.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';

const roads = smoothRoads([
    { line: [[-60, 0], [60, 0]], width: 7 },
    { line: [[0, 0], [0, 50]], width: 6 },
  ]),
  { areas, kerbs } = roadSurface({ roads });
layGround({
  heightAt: () => 0,
  rect: { x0: -40, z0: -20, x1: 40, z1: 40 },
  areas: areas.map(({ road, ...area }) => ({ ...area, surface: 'asphalt', colour: 0x515255, rise: -0.13, group: 'road', edge: false })),
  kerbs: kerbs.map(line => ({ line, group: 'road', width: 0.18 })),
});
```

**Gives back:** `areas`: `{ points, lot }` of a yard and `{ line, width, road }` of a road, the number of its row; they reach out under the kerb, to be held within `kerbs` (`layGround` does so), which are closed lines with what is covered to their left, and give what fills the corners. **Shown by:** [bilkent/center/avenue.js](../../examples/bilkent/center/avenue.js), [bilkent/outskirts.js](../../examples/bilkent/outskirts.js).

## Side roads and drives that come out on a road with kerbs, by round corners or over a lowered kerb

`roadsEndingOn` of `geometry/ground/road-mouths.js` ([Parts](part.md)). Where the lesser roads of a map come out on a greater one. A road that is laid with kerbs leaves every other that ends on it either to be laid with it, so that `roadSurface` rounds the corners of the mouth, or to stay a strip on the land behind a kerb that is lowered for it. Worker-safe.

```js
import { mouthKerbs, roadsEndingOn } from 'roamwright/geometry/ground/road-mouths.js';

const avenue = { line: [[-60, 0], [60, 0]], width: 7 },
  drives = [{ line: [[0, 0], [0, 40]], width: 5 }, { line: [[30, 20], [30, 40]], width: 5 }];
roadsEndingOn(drives, [avenue]); // the first alone: lay it in one sheet with the avenue
const areas = mouthKerbs(drives, (x, z) => Math.abs(z) < 3.5, { paving: { surface: 'asphalt', colour: 0xb0ada6 } }); // or lower the kerb before it
```

**Gives back:** The roads of which either end lies on a trunk, in their own order. **Shown by:** [bilkent/around/side-drives.js](../../examples/bilkent/around/side-drives.js), [bilkent/mosque/way.js](../../examples/bilkent/mosque/way.js).

## Steps in the open: before a door, up a park or a lane, with landings, side walls and rails

`layFlight` of `geometry/ground/outdoor-flight.js` ([Parts](part.md)). Flights of steps in the open, of today's stone or concrete: any width, landings between, walls at their sides, rails. A flight knows how high one stands on it at every point, so whoever climbs it stands on its steps, and it is laid into a ground (`layGround`) or built by itself. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { flightsAlong, layFlight, stairJunctions } from 'roamwright/geometry/ground/outdoor-flight.js';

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
// a stair from the side meets the straight flight at a common landing
const stairs = [{ line: [[0, 0, 0], [0, 1, 8], [0, 2, 16]] }, { line: [[8, 0, 8], [0, 1, 8]] }];
const junctions = stairJunctions(stairs);
stairs.flatMap(({ line }) => flightsAlong(line, { width: 2.2, landing: 2.5, junctions, rail: {} }));
```

**Gives back:** `begins` is where each step begins, metres from the foot, and the end of the last; `stepAt` is how high one stands on it; `walls` are its cheeks; `solids` its rails as `createSpaces().addSolids` takes them. `turns` holds side posts for `layLandingRails`. `build` adds its faces, down into `land` where given. `land.crossings(a, b)` gives distances along an edge at which the ground changes slope. `treads()` gives the plan and height of each step including any landing. **Shown by:** [bilkent/approach.js](../../examples/bilkent/approach.js), [bilkent/dorms/clear.js](../../examples/bilkent/dorms/clear.js).

## Steps, paths and trees' beds that end at the kerb of a road and never lie on it

`stopsAtKerbs` of `geometry/ground/beside-roads.js` ([Parts](part.md)). What keeps off the roads: a path stops at a kerb and goes on from the other, a flight of steps drawn over a road is cut there or moved off it whole, and a tree's bed lies wholly in a yard or not in it at all. Whether a place is on a road is asked of a function, as `coveredBy` (road-surface.js) makes one.

```js
import { coveredBy, roadSurface } from 'roamwright/geometry/ground/road-surface.js';
import { kerbOpenings, besideRoads, movedOffRoads, stopsAtKerbs, wholeBeside } from 'roamwright/geometry/ground/beside-roads.js';

const isOnRoad = coveredBy(roadSurface({ roads: [{ line: [[-30, 0], [30, 0]], width: 6 }] }).kerbs);
stopsAtKerbs([[0, -10], [0, 10]], isOnRoad).map(({ at }) => at); // [[0, -10], [0, -3.5], [0, 3.5], [0, 10]]
besideRoads([[0, -10], [0, 0], [0, 10]], isOnRoad).length; // 2: steps down to the road, and steps on from it
movedOffRoads([[0, 0, 0], [0, 1, 6]], isOnRoad); // the same steps, begun behind the kerb
wholeBeside([12, 2.8], [0, 1], { isOn: isOnRoad, half: 0.6 }); // a tree's bed, moved on until it clears the kerb
kerbOpenings({ line:[[0,0],[0,28]], width:4 }, isOnRoad); // pavement cut where a side street meets the road
```

**Gives back:** `isLast` where a road begins or ends right beside it. **Shown by:** [bilkent/estates/streets.js](../../examples/bilkent/estates/streets.js), [bilkent/levels.js](../../examples/bilkent/levels.js).

## Streets with kerbs, gutters and pavements, sett lanes, stepped lanes and a banded square laid along their lines

`pavedWays` of `geometry/ground/paved-ways.js` ([Groups and places](place.md)). Streets, lanes and squares as they are paved: a carriageway laid along every bend, gutters at its sides or down its middle, kerbs and pavements beside it, stairs where a street climbs in steps, and bands of another stone that ring a square's middle and run out from it. Rows for `layGround`. Worker-safe.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { pavedSquare, pavedWays } from 'roamwright/geometry/ground/paved-ways.js';

const heightAt = (x, z) => z * 0.06,
  { areas, flights } = pavedWays({
    heightAt,
    ways: [
      { line: [[0, -60], [0, -14]], width: 7, make: 'street' },
      { line: [[14, 4], [40, 12], [46, 40]], width: 3, make: 'lane' }, // setts in arcs, a gutter down its middle
      { line: [[-14, 4], [-40, 9]], width: 2.4, make: 'steps' },
    ],
  }),
  square = pavedSquare({ points: [[-14, -14], [-14, 14], [14, 14], [14, -14]], middle: [0, 0], rings: [5, 10], rays: 8 });
layGround({ heightAt, rect: { x0: -64, z0: -64, x1: 64, z1: 64 }, areas: [...square, ...areas], flights });
```

**Gives back:** As `layGround` takes them. **Shown by:** [istanbul-today/streets.js](../../examples/istanbul-today/streets.js).

## The heights of paths between counted flights of steps

`gradeWays` of `geometry/ground/graded-ways.js` ([Matter and motion](matter.md)). The heights of a net of paths whose stairs are counted. A map of heights is smooth and knows no step; the steps on the ground do. So every flight takes exactly its steps, what is known to be level stays level, and the slopes between share out what is left of the fall.

```js
import { gradeWays } from 'roamwright/geometry/ground/graded-ways.js';

const graded = gradeWays({
  heightAt: (x, z) => -z * 0.05,
  ways: [{ line: [[0, 0], [0, 40]] }, { line: [[0, 40], [0, 44]], rise: -1.5 }, { line: [[0, 44], [0, 90]] }],
  pins: [{ x: 0, z: 0, y: 0 }],
});
graded[1].line; // [[0, y, 40], [0, y - 1.5, 44]]
```

**Gives back:** For each way its points as `[x, y, z]`. Points of one way so close that they are the same place are given once. **Shown by:** [bilkent/levels.js](../../examples/bilkent/levels.js).

## The rounded kerbs of a road junction, its slip lanes and traffic islands

`junctionKerbs` of `geometry/ground/junction-kerbs.js` ([Parts](part.md)). What rounds a junction: roads laid across one another meet in sharp corners, and here each corner gets the sweep a kerb has. Where the land between two roads runs out in a point, its nose is cut back to a round one. The islands that the lanes leave between them are found too, to be paved. Worker-safe.

```js
import { junctionKerbs, trafficIslands } from 'roamwright/geometry/ground/junction-kerbs.js';

const roads = [{ width: 7, line: [[-60, 0], [60, 0]] }, { width: 6, line: [[0, 60], [0, 0]] }, { width: 4.8, line: [[0, 40], [2, 22], [14, 7], [34, 0]] }];
const box = { x0: -70, z0: -70, size: 140 },
  asphalt = { surface: 'asphalt', rise: -0.13, group: 'road', edge: { width: 0.18, surface: 'granite' } };
const areas = [
  ...trafficIslands(roads, box).map(({ points }) => ({ points, surface: 'flags' })), // first the paving: the roads cut it off at their kerbs
  ...junctionKerbs(roads, box).map(({ points }) => ({ ...asphalt, points })),
  ...roads.map(road => ({ ...asphalt, ...road })),
];
```

**Shown by:** [bilkent/center/junctions.js](../../examples/bilkent/center/junctions.js).

## The walls of a pit dug in the ground, or a hem round the border of a piece of land

`groundSides` of `geometry/ground/ground-sides.js` ([Parts](part.md)). The upright sides of laid ground, where it ends or is dug: the walls of pits and of flights cut into a slope, up to whatever lies beside them, and the hem that hangs down from its border, so that nobody sees under the land. `layGround` builds them for each of its tiles. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { groundSides } from 'roamwright/geometry/ground/ground-sides.js';

const { digSides, hang } = groundSides({
  ...{ rect: { x0: 0, z0: 0, x1: 48, z1: 48 }, cell: 2, base: { surface: 'grass', colour: 0x7a8052 }, skirt: 1 },
  heightAt: () => 0,
  pits: [{ points: [[10, 10], [14, 10], [14, 14], [10, 14]], floorAt: () => -2 }],
});
const faces = new CityFaces();
digSides(faces, { x0: 0, z0: 0, x1: 48, z1: 48 });
hang(faces, { x0: 0, z0: 0, x1: 48, z1: 48 });
```

**Gives back:** Each adds to `faces` what lies in a box `{ x0, z0, x1, z1 }`.

## To find where a coast or a field's edge runs dead straight and looks drawn by hand

`traceZero` of `geometry/ground/outline-measure.js` ([Matter and motion](matter.md)). Trace the lines a field crosses zero along, and measure how natural they are: the longest straight run, the sharpest corner, and whether a line crosses itself. Checks of coasts, lakes and field edges use it; nothing drawn does.

```js
import { measureOutline, traceZero } from 'roamwright/geometry/ground/outline-measure.js';

const [line] = traceZero((x, z) => Math.hypot(x, z) - 60, { x0: -100, z0: -100, size: 200 }, 4);
const { run, corner } = measureOutline(line.points, line); // its longest straight run, metres, and its sharpest turn, degrees
```

**Gives back:** A line that leaves the square is not closed.

## To know where a walker bumps into a shape

`footOutlines` of `geometry/ground/foot-outlines.js` ([Parts](part.md)). What of a shape stands in a walker's way: the outlines on the ground of all that is between their knees and the top of their head, each piece that stands apart from the others by itself. So one goes through between the posts of a gate and under a crane's jib, and round its feet. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { footOutlines } from 'roamwright/geometry/ground/foot-outlines.js';

const posts = new GeometryBuilder();
for (const x of [-2, 2]) posts.box(x, 0, 0, 0.4, 3, 0.4, [1, 1, 1]);
footOutlines(posts.p); // two, each round a post
```

**Gives back:** Each piece's outline as `[x, z]` points and its foot and top, as `addHouses` takes them (motion/solids/house-solids.js).

## To mark the squares of a grid, one bit for each, as where grass may grow

`packCellMask` of `geometry/ground/cell-mask.js` ([Matter and motion](matter.md)). A yes or no for every cell of a grid, one bit to each.

```js
import { cellIsSet, packCellMask } from 'roamwright/geometry/ground/cell-mask.js';

const mask = packCellMask(64, 64, index => index % 64 < 20); // yes for the first twenty columns
if (cellIsSet(mask, 12, 40)) into.box(12, 0.1, 40, 1, 0.2, 1, [0.2, 0.3, 0.1]);
```

**Gives back:** The mask.

## To stop a visitor at the walls and pillars of a building and let them up its steps

`standingGround` of `geometry/ground/standing-ground.js` ([Wholes](whole.md)). What a visitor bumps into and what they stand on, gathered from the joints of a whole: a part of a building gives back a joint for each block that stops a walker (`solids`) and for each level that carries one (`treads`), and a world hands them to its own colliders. A part touches no collider itself.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standingGround } from 'roamwright/geometry/ground/standing-ground.js';
import { doorSteps } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const steps = doorSteps(houses.site(houses.kitNew()), { count: 5 });
for (const { x, y, z, halfWide, halfDeep } of standingGround(steps).treads) console.log(x, y, z, halfWide, halfDeep); // to the world's floors
```

**Gives back:** In the order they were built.

## Vegetable beds or allotments with uneven edges and rows of plants

`gardenPlots` of `geometry/ground/garden-plots.js` ([Parts](part.md)). Small gardens side by side, as gardeners dig them on spare ground: beds of a few metres that lie along one direction, none quite square, some green and some turned over not long ago, each with its plants in lines. It gives the rows for what lays the ground, for its cover and for its plants. Worker-safe.

```js
import { gardenPlots } from 'roamwright/geometry/ground/garden-plots.js';

const plots = gardenPlots({ beds: [[0, 0, 9, 6, 0], [11, 1, 8, 6, 1]], turn: 0.13 });
console.log(plots.areas.length, plots.rows.length); // for createLaidLand and plantWays
```

**Gives back:** As `bareLot` gives them. **Shown by:** [bilkent/data/since-the-map.js](../../examples/bilkent/data/since-the-map.js).

## What stands near a place, among thousands of things

`PointBuckets` of `geometry/ground/point-buckets.js` ([Matter and motion](matter.md)). Finds what stands near a place among thousands of things, without looking at them all.

```js
import { PointBuckets, insideFootprints, onWays } from 'roamwright/geometry/ground/point-buckets.js';

const trees = [{ x: 3, z: 1, r: 0.4 }, { x: 40, z: 9, r: 0.6 }],
  near = new PointBuckets(trees, 4, tree => tree.r); // cells of four metres
near.some(2, 1, 1, () => true); // whether one stands within a metre
const packed = PointBuckets.fromPositions([1, 0, 3, 8, 0, 9], 4);
packed.find(1, 3, 1, offset => offset === 0); // first triple, offset 0
const built = insideFootprints([[[0, 0], [3, 0], [1, 3]]]);
built(1, 1); // inside a house
const driven = onWays([{ line: [[0, 9], [80, 9]], width: 6 }], 2);
driven(40, 13.5); // on the road or less than two metres past its edge
```

**Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js), [bilkent/center/avenue.js](../../examples/bilkent/center/avenue.js).

## Where to stand many things by chance, or in rows, with the way between them kept free

`scatteredPlaces` of `geometry/ground/scattered-places.js` ([Parts](part.md)). Where many things stand on open ground: strewn over it by chance, round a middle or beside a way and thicker near it, or in the ragged rows of a town's plots. Each place has what chance gave it, so that the thing that stands there can be turned, sized or left out by it.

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

## Which of thousands of convex parts, small and wide, lies uppermost at a place

`createFiledParts` of `geometry/ground/filed-parts.js` ([Matter and motion](matter.md)). Convex parts laid one over another, found by place: which lies on top here, and which reach into a square. A small part is filed in small squares and a wide one in wide ones: a wood of a square kilometre, filed as finely as a bed of roses, would lie in sixteen thousand lists of its own, in every worker that lays the ground.

```js
import { createFiledParts } from 'roamwright/geometry/ground/filed-parts.js';

const laid = createFiledParts();
laid.file([[0, 0], [0, 90], [90, 90], [90, 0]], { name: 'lawn' });
laid.file([[4, 4], [4, 8], [8, 8], [8, 4]], { name: 'bed' });
laid.at(6, 6).name; // 'bed': the last one filed lies on top
laid.over(0, 0, 16).length; // 2
```

**Gives back:** `file` takes a convex part, `[x, z]` corners in the turn in which `convexParts` gives them (x, then z), and what is to be known of it; `at` gives the uppermost at a place, of those that are meant; `some` whether any whose box reaches into a rectangle is meant; `over` all whose boxes reach into the square that begins there, in their order.

## Inner parts that several share

- `geometry/ground/area-edges.js`: The stones along the edges of a ground's areas: a kerb, the rim of a bed or a pool, the wall that holds a terrace, or the bare step where two levels meet.
