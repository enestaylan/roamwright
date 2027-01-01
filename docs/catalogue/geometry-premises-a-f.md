---
title: geometry/premises, a-f
---

# geometry/premises, a-f

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/premises/` whose name begins with a to f, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A balcony with a rounded corner, or a half-round one, on thin columns

`buildBowedBalcony` of `geometry/premises/bowed-balcony.js` ([Parts](part.md)). A balcony whose corners go round in one bend: its slab, a solid parapet along its edge with a thin rail on it, and slender columns that carry one over another down to the ground. Built in the frame of its wall; a front has such by `round` of its `balconies` (`FrontBalconies`). Worker-safe.

```js
import { CityFaces, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { buildBowedBalcony } from 'roamwright/geometry/premises/bowed-balcony.js';

const faces = new CityFaces();
faces.place(wallFrame([0, 0], [12, 0], 0).frame);
buildBowedBalcony(faces, [2, 7], 3, { depth: 1.8, round: [0, 1.4], trim: { surface: SURFACE.render, colour: [0.8, 0.79, 0.75], wear: 0.3 } });
```

## A basement's front court, a light well or the way down to a door under the street

`layAreaway` of `geometry/premises/areaway.js` ([Parts](part.md)). A narrow court dug down along a house, before the doors or the windows of a storey that lies under the street: walls that hold the land back, with a rail on them, open where steps lead down. Its floor is laid with the ground (`groundAround`). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layAreaway } from 'roamwright/geometry/premises/areaway.js';

const house = [[0, 0], [0, 8], [12, 8], [12, 0]],
  dug = layAreaway({ house, outline: [[2, 8], [2, 9.6], [10, 9.6], [10, 8]], y: -2.4, top: 0, open: [[2, 8.8]], rail: { colour: 0x222222 } });
dug.build(new CityFaces());
dug.solids.length; // the walls and the rails on them
```

## A building of several storeys whose rooms one walks into, out of a plan as data

`readBuilding` of `geometry/premises/building-plan.js` ([Parts](part.md)). A building told as data (its outline, storeys, rooms, doors, stairs and front) read into what is built, walked through and seen: each room with its walls, each wall with its openings, and which rooms see one another by them. The whole form is in docs/walk-in-buildings.md. Worker-safe.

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

**Gives back:** All in the plan's own frame, metres, heights counted from its ground floor. A `room` has its `parts`, its `round`, `y` and `height`, its stuffs and the `cell` it belongs to: rooms with no floor between them are one cell. A `wall` has its two rooms `a` and `b` (null: out of doors), the line `from` `to` with b to its right, its `kind` ('wall', 'open', 'glass' or 'outer'), and its `holes`. A `lift` has its shaft and its `stops` (`stopsOf`). **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/creepers.js](../../examples/bilkent/creepers.js).

**Made of:**

- `geometry/premises/plan-lifts.js`: The lifts of a plan: a shaft cut out of the rooms of every storey it goes through, one over another without a floor between them, with a sliding door to each.
- `geometry/premises/plan-stairs.js`: The stairs of a plan: a straight one, one that turns on a landing, a round one and a moving one, each with its flights or its steps, the hole it needs in the floor above and the ground nothing else may stand on.

## A carpet or a field of boards in a floor of tiles

`patchedFloor` of `geometry/premises/floor-patches.js` ([Parts](part.md)). What is let into a floor flush with it: a carpet under the tables by the window, boards before a hearth, tiles inside a door. Worker-safe.

```js
import { patchedFloor } from 'roamwright/geometry/premises/floor-patches.js';

const room = [[[0, 0], [0, 6], [8, 6], [8, 0]]],
  { own, laid } = patchedFloor(room, [{ outline: [[1, 1], [1, 3], [4, 3], [4, 1]], surface: 'cloth', colour: 0x4e4e4d }]);
laid[0].parts; // where the carpet lies; `own` is the floor round it
```

**Gives back:** Convex parts again.

## A coffered ceiling over a loggia, a porch or a hall, beams both ways seen from below

`cofferedCeiling` of `geometry/premises/coffered-ceiling.js` ([Parts](part.md)). A ceiling of coffers: beams both ways whose undersides lie in one plane, and square hollows between them, as over a loggia, a porch or a great hall. Each hollow is a little darker than the beams, for it sees less light. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { cofferedCeiling } from 'roamwright/geometry/premises/coffered-ceiling.js';

const faces = new CityFaces().use(SURFACE.render, [0.85, 0.85, 0.82], 0.2);
cofferedCeiling(faces, { from: [0, 0], to: [7, 28], y: 9, across: 3 });
```

**Gives back:** How many hollows there are each way, and the size of one. **Shown by:** [bilkent/odeon/wings.js](../../examples/bilkent/odeon/wings.js).

## A covered bridge between two houses, storey to storey

`layBridge` of `geometry/premises/covered-bridge.js` ([Parts](part.md)). A way from one building to another over what lies between them: glazed, walled with windows, or open with rails. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layBridge } from 'roamwright/geometry/premises/covered-bridge.js';

const [faces, panes] = [new CityFaces(), new CityFaces({ panes: true })];
layBridge({ from: [0, 0], to: [0, 14], y: 4.2, wide: 2.4, high: 2.8, glazed: true }).build(faces, panes);
```

**Gives back:** `things`, `solids`, `build`.

## A flight at a doorway with floors to walk on and solid rails

`stepPrisms` of `geometry/premises/entrance-steps.js` ([Parts](part.md)). Steps at a raised doorway. The floor of the lower room stays level except immediately before the sill. Worker-safe.

```js
import { stepPrisms } from 'roamwright/geometry/premises/entrance-steps.js';

const flight = { from: [0, 3], to: [0, 0], y0: 0, y1: 0.36, width: 5, steps: 3, returns: true, rail: {} };
const { floors, rails } = stepPrisms(flight);
```

**Gives back:** Prisms for createPrismField in the flight's frame. Where steps overlap the highest stands first.

## A floor in stripes of two colours, a band of black stone or pebbles let into a floor

`stripedFloor` of `geometry/premises/floor-stripes.js` ([Parts](part.md)). A floor laid in more stuffs than one: in bands of two by turns, stone or boards, counted from the plan's own middle, so that they run on from room to room; and with strips and shapes of others let into it at any slant: black granite across a court, pebbles along a wall, brass in a hall. Worker-safe.

```js
import { laidFloor, stripedFloor } from 'roamwright/geometry/premises/floor-stripes.js';

const { own, other } = stripedFloor([[[0, 0], [0, 3], [4, 3], [4, 0]]], { wide: [0.9, 0.3], along: 'x' });
other.length; // 2: bands 0.3 m broad that run along x, each after 0.9 m of the floor's own
const court = laidFloor([[[0, 0], [0, 9], [9, 9], [9, 0]]], { surface: 'flags', inlays: [{ line: [[0, 0], [9, 9]], wide: 0.5, surface: 'granite', colour: 0x2b2d2f }] });
court.map(({ stuff }) => stuff.surface); // ['flags', 'granite']
```

**Gives back:** Convex parts again.

## A front of a house of today in a frame of bays, with narrow windows between fins on its top floor

`framedBays` of `geometry/premises/framed-bays.js` ([Parts](part.md)). A front in a frame: piers from bay to bay, in each bay a window of several panes over a panel, and on top a floor of narrow windows between fins. It is told in rows for the `fronts` of a building's plan, so all else a plan says of its walls still holds. Worker-safe.

```js
import { framedBays } from 'roamwright/geometry/premises/framed-bays.js';

const rows = framedBays([6, 8], { long: 12, bays: 4, top: 2 });
rows[0].piers.every; // 3
rows[1].storeys; // [2]
```

**Gives back:** Two rows: the whole wall with its bays, then its top storey. **Shown by:** [bilkent/court-front.js](../../examples/bilkent/court-front.js).

## A garden wall, a screen wall before a front or a gate in a wall beside a house of today

`layFreeWall` of `geometry/premises/free-wall.js` ([Parts](part.md)). A wall of today that stands free beside a house: the screen before a front, the wall round a garden, a yard or a school, with its openings, a deep frame round a gate and a coping. Told in `around` as `walls`. The old lime-rendered one is `gardenBoundary`, a city's is `geometry/towns/town-wall.js`. Worker-safe.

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

## A house whose walls lie under creeper, up to the eaves and round its windows

`coverFronts` of `geometry/premises/covered-fronts.js` ([Parts](part.md)). Where ivy and creeper cover the walls of a house: along the walls it is told of it climbs from the ground in tongues that broaden as they rise and run together, up to the eaves or over them, round the corners but into no room of a wing or a house that stands against it, thick in its middle and thin at its rim, with bare stems where it has died back, and leaves its windows and doors free. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { coverFronts } from 'roamwright/geometry/premises/covered-fronts.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';

const plan = { name: 'hall', outline: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [9, 0] }] } }, { height: 3.4, rooms: { name: 'loft' } }] };
const beds = coverFronts(readBuilding(plan), [{ along: [[0, 0], [0, 12]], full: 1 }], { groundAt: () => 0 });
createPlantBeds({ material: createSmallPlants().shrubBatchMaterial }).standRows(scene, beds);
```

**Gives back:** Beds for `createPlantBeds`: patches of `WALL_COVERS` (geometry/plants/wall-cover-kinds.js) by kind, each row `[x, y, z, size, turn, red, green, blue]`. **Shown by:** [bilkent/creepers.js](../../examples/bilkent/creepers.js).

## A house with twin ends, mirrored bays and a set-back top floor

`bayHouse` of `geometry/premises/bay-house.js` ([Wholes](whole.md)). A house with twin ends, mirrored bays and a set-back top floor.

```js
import { bayHouse } from 'roamwright/geometry/premises/bay-house.js';
const house = bayHouse({name:'Court',at:[0,0],length:28,frontLine:2,rearLine:-12,ends:{out:2,front:0,back:-10},setback:1,facade:[],rear:[],recess:{look:'stair',from:3,to:6,deep:1},looks:{stair:{windows:null}},main:{},upper:{},levels:[3,3],topHeight:3,roof:{kind:'flat'}});
```

**Gives back:** Closed plan. **Shown by:** [bilkent/dorms/superior.js](../../examples/bilkent/dorms/superior.js).

## A ledge, an eave or a base that goes round a corner

`neighbourOf` of `geometry/premises/front-corners.js` ([Parts](part.md)). What runs along the walls of a house and stands out of them (a base, a band, an eave, a parapet's cap) goes round its corners in one: each wall's piece is cut off on the line where the two meet. Else their ends lie over each other in one plane at every corner, and flicker. Worker-safe.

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

## A low curved roof over a hall, a school, a dormitory or a station

`layBarrelRoof` of `geometry/premises/barrel-roof.js` ([Parts](part.md)). A roof that goes over a house from one long side to the other, its ends closed over the walls: a low vault of sheets. Told in a plan as `roof: { kind: 'barrel', rise: 1.6, eave: 0.8 }` (docs/walk-in-buildings.md); over each four-sided piece of the top storey it runs along the longer side, or the way it is told. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { layBarrelRoof } from 'roamwright/geometry/premises/barrel-roof.js';

const faces = new CityFaces();
faces.use(SURFACE.metal, [0.05, 0.05, 0.05], 0.3);
layBarrelRoof(faces, [[0, 0], [0, 9], [30, 9], [30, 0]], { top: 12, rise: 1.4, eave: 0.7, ends: { surface: SURFACE.render, colour: [0.7, 0.7, 0.68] } });
```

## A minaret, a bell tower or a clock tower of today beside a house

`layCladTower` of `geometry/premises/clad-tower.js` ([Parts](part.md)). A slim tower of today beside a house, clad in slabs: square with its corners cut, narrowing in stages, with narrow slots that are lit at night, small box balconies on its four sides and a tall pointed cap. A minaret, the bell tower of a church, the clock or stair tower of a school. An old one of many sides, in a builder's stone, is `slenderTower` (geometry/towns/slender-tower.js). Told in `around` as `towers`. Worker-safe.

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

## A narrow stair between two walls, steps up to a stage, a flight of stone steps with a hand rail

`blockFlight` of `geometry/premises/block-flight.js` ([Parts](part.md)). A straight flight of steps as solid blocks, and the line of a rail beside it: a narrow stair between two walls, steps up to a stage, a way up beside a tower. Any way it runs; what it stands on, what it is of and who may walk on it are the caller's. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layTube } from 'roamwright/geometry/builder/city-tube.js';
import { blockFlight } from 'roamwright/geometry/premises/block-flight.js';
import { buildBlock } from 'roamwright/geometry/premises/level-faces.js';

const faces = new CityFaces(),
  stair = blockFlight({ foot: [0, 0], way: [1, 0], steps: 12, tread: 0.3, wide: 1.4, from: 0, to: 2 });
for (const { points, up } of stair.blocks) buildBlock(faces, points, up);
layTube(faces, stair.rail({ across: 0.6 }), 0.022);
```

**Gives back:** Its steps from the lowest, each an outline counter-clockwise from above with its foot and top; `head`, where the last riser stands; `at`, a place `[x, z]` so far on from the foot and across; `heightAt`, the line through the edges of its steps; `rail`, the points of a hand rail that runs on level `before` and `after` it. **Shown by:** [bilkent/odeon/mason.js](../../examples/bilkent/odeon/mason.js).

## A portico, a colonnade or a curved screen of columns

`layColonnade` of `geometry/premises/colonnade.js` ([Parts](part.md)). A row of columns under a beam along any line, bent as it likes: before the front of a house with a roof back to its wall, or free in a square as a screen. Columns stand one by one or in pairs, on plinths and under broader heads if told, and others, slender, may stand at a gap before a door; the roof may lie on joists behind a deep eave. The beam may project beyond the end columns. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layColonnade } from 'roamwright/geometry/premises/colonnade.js';

const faces = new CityFaces();
const made = layColonnade({ line: [[0, 0], [8, 1], [14, 5]], high: 4.6, every: 4, overhang: 1, pair: 0.85, column: { kind: 'square', broad: 0.55 } });
made.build(faces);
layColonnade({ line: [[0, 0], [1, 0]], column: { kind: 'fluted', broad: 1, engaged: true, flutes: 28 }, beam: null }).build(faces);
```

**Gives back:** `columns` with their `x`, `z`, `kind` and `broad`.

## A ribbed barrel vault with a strip of glass and half domes at the ends

`buildBarrel` of `geometry/premises/barrel-lantern.js` ([Parts](part.md)). A long hall lantern with round ends. The ellipse across the hall turns through half a circle at each end. The lining, outer sheets, ribs and the solid roof all follow that section. The straight part alone has glass at its crown.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildBarrel } from 'roamwright/geometry/premises/barrel-lantern.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';

const lantern = { foot: 4, eye: 1, rise: 2, barrel: { long: 16, every: 4 } };
const hall = readBuilding({
  name: 'Arcade', outline: [[0, 0], [0, 12], [28, 12], [28, 0]],
  storeys: [{ height: 5, rooms: { name: 'hall', lantern, doors: [{ at: [14, 12] }] } }],
});
buildBarrel(new CityFaces(), hall.rooms[0].lantern, true);
```

**Gives back:** The light the glazing casts.

## A window with a casement, a transom or a glass door beside a fixed pane, and a glazed strip over many storeys with panels between

`lightsOf` of `geometry/premises/front-lights.js` ([Parts](part.md)). The panes of a window that are not all alike, told column by column: a broad fixed light beside a narrow one that opens, a door beside its window, a transom over a sash. And what makes one glazing of several windows: the panels between a window and the one under it, the posts before the inner walls that part one, as deep in the wall as the glass. Worker-safe.

```js
import { lightsOf } from 'roamwright/geometry/premises/front-lights.js';

// a fixed light two thirds of the breadth, and beside it three panes over one another, the middle one in a sash of its own
const lights = [{ wide: 2 }, { wide: 1, rows: [1, 1, 1], sash: 1 }];
lightsOf(lights, { u0: 0, u1: 3, v0: 1, v1: 2.5 }).length; // 4 panes
```

**Gives back:** By columns, from the lowest up, from the middle of one bar to the next.

## Balconies and loggias on the front of a house of flats told as data, some glazed in, lived in

`balconyPlaces` of `geometry/premises/front-balconies.js` ([Parts](part.md)). The balconies of a building told by its plan: where they are along a front, the glass doors that lead onto them, and what stands out of the wall there: the slab, its parapet or rail, cheeks to both sides that make a shaded loggia of it, and what those who live there keep on it. The make of a rail and the things on it are the town's (`buildBalcony`). Worker-safe.

```js
import { balconyPlaces } from 'roamwright/geometry/premises/front-balconies.js';

// one storey over another from the first floor up, as `balconies` of a front (`planFront`, `buildFront`) has them
const balconies = { every: 8, wide: 5, kinds: 'solid', things: { washing: 0.4, plants: 0.5 } };
const row = { at: [3, 6, 9], wide: 3, kinds: 'tubes', dividers: { every: 0.18 }, surround: {} };
balconyPlaces(row, { length: 12, levels: [0, 3, 6] }).length; // 3
balconyPlaces(balconies, { length: 24, levels: [0, 3, 6, 9] }).length; // 6
```

**Gives back:** `storey` is counted from the lowest cellar, as in a hole.

## Lamps mirrored in a floor of polished marble or terrazzo

`sheenOf` of `geometry/premises/floor-gleams.js` ([Parts](part.md)). Where a polished floor mirrors the lamps of its ceiling: for each lamp its place, its size and how high it hangs over which floor, and how smooth that is, as `gleamMaterial` (rendering/premises/gleam-material.js) draws them. Worker-safe.

```js
import { floorGleams, sheenOf } from 'roamwright/geometry/premises/floor-gleams.js';

const sheen = sheenOf({ surface: 'marble', wear: 0.1 }); // 0.011: how far the light spreads, radians
floorGleams([{ x: 2, z: 3, up: 3.2, long: 0.2, wide: 0.2, isRound: true, y: 0, sheen, room: [0, 0, 6, 8] }]);
```

**Gives back:** Radians, or null for a dull one.

## Light out of doors and windows on the ground before a house by night

`frontGlows` of `geometry/premises/front-glows.js` ([Parts](part.md)). What light falls out of a house's doors and low windows by night onto the ground before them, as `lightStreets` (rendering/towns/street-light-map.js) takes it as `more`.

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

## Loggias cut into the wall of a house of flats, or its open staircase, one over another

`loggiaHoles` of `geometry/premises/front-loggias.js` ([Parts](part.md)). The loggias of a building told by its plan: rooms without a front wall, cut into the house, each with a parapet at its edge, a door and a window in the wall behind it, a post where it is broad and what those who live there keep on it. An open stair of a house of flats is one too, over another on every storey. A front has them as `loggias` (`planFront`, `buildFront`). Worker-safe.

```js
import { loggiaHoles } from 'roamwright/geometry/premises/front-loggias.js';

// two side by side on each of three floors; the stair in the middle has a post and no window
const loggias = { at: [3, 9], wide: 4, deep: 1.6, from: 0, window: { wide: 1.2, sill: 0.9, head: 2.2, off: 1.1 } };
loggiaHoles(loggias, { length: 12, levels: [0, 3, 6, 9] }).length; // 6
```

**Gives back:** Each `{ kind: 'loggia', u0, u1, v0, v1, storey, deep, told, inner }`; `inner`, the holes in the wall behind it, as windows.

## Many houses that stay shut, built away from the page

`closedSquares` of `geometry/premises/closed-squares.js` ([A world](world.md)). The outsides of houses nobody goes into, as arrays: all that lie in one square of the land joined to one body of walls and one of panes. A page makes them itself, or has its workers do it while it lays its land. Worker-safe.

```js
import { closedSquares } from 'roamwright/geometry/premises/closed-squares.js';

const shed = {
  name: 'Shed',
  at: [30, -12],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8, barred: true }] } }],
};
const [{ walls, panes, houses }] = closedSquares([shed]);
console.log(walls.faces, panes.faces, houses[0].y1);
```

**Gives back:** For each square its two bodies, as `cityMesh` takes them, `fine` more of them for the bars of its windows and railings, which nobody sees from afar, each `of` some of the houses by their numbers in the list, its houses as `addHouses` does, and the steps before their doors as `createPrismField` does, all in the world. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [bilkent/world.js](../../examples/bilkent/world.js).

## One wall of a large building, its windows with their bars, its piers and its crown

`buildFront` of `geometry/premises/front-faces.js` ([Parts](part.md)). The faces of a large building's wall as it is seen from outside: the wall round its holes, the bars of its windows, panels, ledges, piers, fins, its foot and its crown (`planFront` plans the holes). Behind the holes is nothing: a room's own walls (`buildCell`) meet them from within, and the panes are told by where they stand, for whoever draws them painted or clear. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFront } from 'roamwright/geometry/premises/front-faces.js';
import { planFront } from 'roamwright/geometry/premises/front-plan.js';

const front = { from: [0, 0], to: [24, 0], levels: [0, 3.6, 7.2], words: { windows: { every: 3 } } },
  faces = new CityFaces();
front.holes = planFront(front.words, { length: 24, levels: front.levels });
buildFront(faces, front, { foot: -1 });
```

## Raised bands of stone, clay or metal over a door or along a wall

`buildRelief` of `geometry/premises/front-relief.js` ([Parts](part.md)). A shallow relief cast in bands on a wall. Give the centre lines in the wall's own metres, from the bottom left of the ornament. A band follows its bends in one piece. Give crossing bands different depths so that the one in front casts a shadow over the other.

```js
import { CityFaces, OPEN_SKY, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { buildRelief } from 'roamwright/geometry/premises/front-relief.js';

const faces = new CityFaces();
faces.place(wallFrame([0, 0], [8, 0], 0).frame, OPEN_SKY);
buildRelief(faces, { left: 2, bottom: 4, runs: [{ line: [[0, 0], [2, 1], [4, 0]], width: 0.25 }] });
```

## The back and the roof of a large house that do not look new from the box

`houseServices` of `geometry/premises/front-services.js` ([Parts](part.md)). What a house of today carries outside because it is in use, set where its windows and doors leave room: drainpipes down the walls, boxes of air conditioners under some windows, a lamp and a camera at a door, the boxes of the network, the alarm and the meters; on a flat roof the house of a lift over its shaft, the head of the stairs, ventilation units and hoods, roof lights, aerials, panels to the sun. A house has it by the word `services` of what stands `around` it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { houseServices } from 'roamwright/geometry/premises/front-services.js';

const plan = { name: 'house', outline: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [9, 0] }] } }] };
const { things, build } = houseServices(readBuilding(plan), { pipes: 12, boxes: 0.2, units: 2, hoods: 3 }); // `things` as a room's
build(new CityFaces(), new CityFaces()); // the small ones and the roof's, into the faces of the house
```

**Gives back:** `things`: rows as a room's, heights over the ground floor; `build` adds what is of faces.

## The corridors, halls and stairs of a school of art hung with work, with no long bare wall in the house

`artSchoolDressing` of `geometry/premises/art-school-dressing.js` ([Groups and places](place.md)). The rules by which a school of art, design or architecture is dressed (`dressRoom`): what every house of today has, and along its corridors, in its halls and on its stairs the work of its students, pinned up, framed, on plinths; lockers and benches between; and no long wall left bare in any room.

```js
import { artSchoolDressing, underStairs } from 'roamwright/geometry/premises/art-school-dressing.js';

const style = { dressing: artSchoolDressing({ texts: ['Life drawing\nTuesday 18.00\nstudio 214'] }) }; // of a building's plan
const passage = { dressing: artSchoolDressing({ waiting: { wide: 1.8 } }) }; // short benches before the display stands
const stairs = { things: underStairs([4.2, 6.5]) }; // of the ground floor's words for the room of its stairs
```

**Shown by:** [bilkent/buildings/fa.js](../../examples/bilkent/buildings/fa.js), [bilkent/buildings/fd.js](../../examples/bilkent/buildings/fd.js).

## The floor plan of the storey one stands on, for a map

`sketchFloor` of `geometry/premises/floor-sketch.js` ([Parts](part.md)). The floor of a building as a map draws it: its rooms, its walls with the doors left open, its stairs, in the world. Worker-safe.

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

## The floors, walls and stairs of a building with rooms, to walk on and be stopped by

`buildingSolids` of `geometry/premises/building-solids.js` ([Parts](part.md)). What of a building stands in the way of whoever walks or flies, and what bears them: its floors, walls, stairs, rails and roof as upright prisms (`createPrismField`, motion/solids/prism-field.js), with nothing in its doorways. Worker-safe.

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

## The land made to come up to every door of a house, and paths that begin at its steps

`doorsOut` of `geometry/premises/doors-out.js` ([Parts](part.md)). The doors of a building that lead out onto the land, where they stand in the world, and the ground before them. Worker-safe.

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

## The outside of a building whose rooms are walked into

`buildOutside` of `geometry/premises/building-outside.js` ([Parts](part.md)). All of a building that is seen from out of doors, as one batch of faces: its fronts, its roof, the undersides of what stands out over the street; and where its panes are, with the rooms that lie behind each. Worker-safe.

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

**Gives back:** In the plan's frame. `painted` has one face for each of `panes`, in their order, with a painted room behind it (`createCityGlass`); `cells` are the rooms that are really there, `isDoor` marks one that stands behind a door or in the open side of a gallery and is not of glass. `lids` are the roof lights as they look from above while the room under them, `cell`, is not there.

## The porch, the steps, the colonnade and the canopy of a house told beside its plan

`layAround` of `geometry/premises/around-house.js` ([Groups and places](place.md)). What stands outside a house and belongs to it, told as data in the frame of its plan: porches, decks, colonnades, bridges and things, which the house brings with it, and steps, ramps and paving before its doors, which are laid with the ground. The words are in docs/walk-in-buildings.md, "Around a house". Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { groundAround, layAround } from 'roamwright/geometry/premises/around-house.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';

const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
  around = { flights: [{ from: [6, 11], to: [6, 9.8], y0: -0.6, y1: 0, width: 3, steps: 4 }], things: [{ thing: 'doorCanopy', wide: 3, places: [[6, 8, 0]] }] },
  [faces, panes] = [new CityFaces(), new CityFaces({ panes: true })];
const { areas, flights, grades, holes } = groundAround(plan, around); // for `layGround` and `workedHeights`
const { solids, build, things } = layAround(readBuilding(plan), around);
build(faces, panes);
```

**Gives back:** All in the plan's frame; `things` are rows as `furnishRows` takes them; the glass goes into `panes`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/dorms/clear.js](../../examples/bilkent/dorms/clear.js).

## The roof of a canteen, a hall or a terminal: sheet metal in one low fold with deep eaves

`buildFoldedRoof` of `geometry/premises/folded-roof.js` ([Parts](part.md)). A broad roof of sheet metal over a large house of today, folded once along a ridge: standing seams that run down from it, an eave far out over the walls with boards under it, the walls drawn up to it at its ends, holes where the rooms below have their roof lights, dormers of dark glass that lean out of it and boxes for the air. A plan has it by `roof: { kind: 'folded', ... }`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFoldedRoof } from 'roamwright/geometry/premises/folded-roof.js';

const faces = new CityFaces();
buildFoldedRoof(faces, {
  outline: [[0, 0], [0, 30], [18, 30], [18, 0]],
  y: 7,
  ridge: [[9, 0], [9, 30]],
  eave: [1.5, 0.8, 1.2, 0.8], // one for each side of the outline
  dormers: [{ at: [4, 8], wide: 3.4, deep: 1.8, high: 1.1 }],
  boxes: [{ at: [13, 24], wide: 2.4, deep: 1.4, high: 1.9 }],
});
```

**Gives back:** How high the sheet lies at a place, for whatever else stands on it.

## The windows, bands and piers of a school, an office, a hospital or a hall as data

`planFront` of `geometry/premises/front-plan.js` ([Parts](part.md)). The front of a large building told as data: which windows it has in which storey, singly, in groups or as one long band, over one floor or two, sunk or flush; its piers, fins and bays; its foot and its crown. From that the holes in each of its walls are planned, the same for whoever draws the wall from the street, whoever draws the room behind it, and what stops a walker. Worker-safe.

```js
import { planFront } from 'roamwright/geometry/premises/front-plan.js';

const holes = planFront({ windows: { every: 3.3, width: 0.9, group: 2, gap: 0.3, sill: 0.9, head: 2.4 } }, {
  length: 24,
  levels: [0, 3.6, 7.2, 10.8], // the floors, and the top of the wall
});
```

**Gives back:** From left to right by storeys: `{ u0, u1, v0, v1, storey, kind: 'window' | 'door' | 'loggia', ... }` with what the window or the door says of itself.

## To find the table or notice board that stands in the way of whoever comes in at a door

`thingsInDoorways` of `geometry/premises/doorway-room.js` ([Parts](part.md)). Whether whoever comes in at a house's door comes against a table or a board: what stands on the floor right behind the doors that lead out. For the checks of a world. Worker-safe.

```js
import { thingsInDoorways } from 'roamwright/geometry/premises/doorway-room.js';

const hall = { name: 'hall', doors: [{ at: [4, 0], wide: 1.8 }], things: [{ thing: 'highTable', places: [[4.2, 1.1, 0]] }] },
  plan = { name: 'House', at: [0, 0], outline: [[0, 0], [8, 0], [8, 6], [0, 6]], storeys: [{ height: 3.4, rooms: hall }] };
const found = thingsInDoorways(plan); // [{ thing: 'highTable', place: [4.2, 1.1, 0], ahead: 0.925, aside: 0.2 }]
```

**Gives back:** Its place in the plan's frame, how far it stands behind the door's outer face, and how far beside its middle, metres.

## Inner parts that several share

- `geometry/premises/door-place.js`: Where along a wall a door has floor before it on both sides.
