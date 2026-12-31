---
title: geometry/premises
---

# geometry/premises

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/premises/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## A ceiling of wooden boards, a slatted ceiling, white beams under a sloping ceiling, a ring beam over columns

`layBoards` of `geometry/premises/hung-ceiling.js` ([Parts](part.md)). What hangs under a floor or a roof: boards with open joints, their grain along the eaves of the slope over them or along a line, and beams, straight, bent or closed to a ring, that rise with it. A room tells them in its `ceiling`, a sloped roof under its eaves in `under`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layBeams, layBoards } from 'roamwright/geometry/premises/hung-ceiling.js';

const faces = new CityFaces(),
  at = () => 3.2, // how high the ceiling is over a place
  room = [[-4, -3], [-4, 3], [4, 3], [4, -3]];
layBoards(faces, [{ piece: room, at }], { wide: 0.28, colour: 0x8a4a2c });
layBeams(faces, [{ line: [[-4, 0], [4, 0]], wide: 0.4, deep: 0.3 }], at);
```

## A closed house of today on its true outline, told in one row

`houseBody` of `geometry/premises/house-body.js` ([Parts](part.md)). The plan of a house nobody walks into, from what a map knows of it: its outline, its storeys and the kind of its fronts. It stands with its feet deep in a slope, may have cellars the slope leaves open, stretches of wall with a front of their own, and shut doors.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { houseBody } from 'roamwright/geometry/premises/house-body.js';

const looks = { flats: { windows: { every: 3.6, width: 1.5, sill: 0.9, head: 2.3 }, crown: { kind: 'parapet', high: 0.4 } } },
  plan = houseBody({ points: [[0, 0], [0, 12], [30, 12], [30, 0]], storeys: [3, 3, 3], colour: 0xd8cfba, look: 'flats' }, { looks, groundAt: (x, z) => z * 0.05 });
readBuilding(plan); // as `standClosedHouses` builds it
```

**Gives back:** A plan for `readBuilding`. **Shown by:** [bilkent/bodies.js](../../examples/bilkent/bodies.js), [bilkent/lojmans/blocks.js](../../examples/bilkent/lojmans/blocks.js).

## A closed house with recessed bays, glazed doors and signs, on sloping ground

`baysOf` of `geometry/premises/shell-plan.js` ([Wholes](whole.md)). A closed house with recessed bays, glazed doors and signs, on sloping ground.

```js
import { shellPlan, baysOf } from 'roamwright/geometry/premises/shell-plan.js';
const plan = shellPlan({ name: 'Inn', at: [0,0], outline: [[0,0],[0,8],[12,8],[12,0]], bays: baysOf(1,[['entry',4,8,1]]), looks: {entry: {windows:null}}, doors: [[6,7]], storeys:[{height:3.5}] });
```

**Gives back:** As `shellPlan` takes them. **Shown by:** [bilkent/dorms/large.js](../../examples/bilkent/dorms/large.js), [bilkent/dorms/new.js](../../examples/bilkent/dorms/new.js).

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

## A domed hall, a chapel, a mosque or a reading room with light from above, walked into

`buildHallLanternOutside` of `geometry/premises/hall-lantern.js` ([Parts](part.md)). A lantern over a hall: its ceiling rises in rows of three-cornered facets from many sides to a ring, and on the ring stands a dome of glass within a lattice of ribs; from outside, a roof that falls to every side of the hall with the same dome on it. One word of a room, `lantern`, tells both. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { buildHallLanternOutside } from 'roamwright/geometry/premises/hall-lantern.js';

const lantern = { foot: 7, eye: 3.4, rise: 4, dome: { high: 3.4 } }, // a hall of prayer, a reading room
  chapel = { sides: 4, foot: 5, eye: 1.8, rise: 5, tiers: 1, dome: { high: 4.5, point: 0.6, ribs: 8 } },
  market = { sides: 12, foot: 9, eye: 5, rise: 3, tiers: 3, dome: null }; // a round light of glass in the roof
lantern.lining = { surface: 'veneer', course: 0.8, border: 0x825739, rosette: 0x674127 };
const building = readBuilding({
  name: 'Reading room',
  outline: [[0, 0], [0, 18], [18, 18], [18, 0]],
  storeys: [{ height: 6, rooms: { name: 'room', lantern, doors: [{ at: [9, 18] }] } }],
});
const [room] = building.rooms, // room.lantern.top: metres its dome rises to
  faces = new CityFaces();
buildHallLanternOutside(faces, room.lantern); // as `buildOutside` does for the whole house
```

## A dormitory, a hostel or a barracks with all its floors, told as a table and not as code

`residenceHouse` of `geometry/premises/residence-plan.js` ([Groups and places](place.md)). A whole residence told as data: the cuts of each floor, with rows of bedrooms that find their own walls between the windows, rooms whose use changes from floor to floor, passages open to one another, and the finish of a room by what it is for. Worker-safe.

```js
import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
import { shellPlan } from 'roamwright/geometry/premises/shell-plan.js';

const windows = { at: [1.5, 4.5, 7.5, 10.5].map(at => ({ at })), width: 1, sill: 0.9, head: 2.1 };
const shell = shellPlan({
  name: 'Hostel', at: [0, 0], outline: [[0, 0], [0, 7], [12, 7], [12, 0]], doors: [[0, 1]], storeys: [{ height: 3 }],
  front: { wall: { surface: 'render' }, windows: null }, fronts: [{ near: [6, 7], windows }],
});
const ground = {
  cut: 'z', at: [2.4],
  parts: [{ name: 'way', doors: [{ at: [0, 1] }] }, { row: 'x', lines: { wall: [6, 7], from: 0, to: 12 }, window: 7, walk: 2.4, to: 'way', first: 1 }],
};
export const hostel = residenceHouse(shell, { floors: [ground] }); // rooms 101 to 104
```

**Gives back:** A plan for `readBuilding`. **Shown by:** [bilkent/dorms/inside/yurt-76.js](../../examples/bilkent/dorms/inside/yurt-76.js), [bilkent/dorms/inside/yurt-78.js](../../examples/bilkent/dorms/inside/yurt-78.js).

## A flight at a doorway with floors to walk on and solid rails

`stepPrisms` of `geometry/premises/entrance-steps.js` ([Parts](part.md)). Steps at a raised doorway. The floor of the lower room stays level except immediately before the sill. Worker-safe.

```js
import { stepPrisms } from 'roamwright/geometry/premises/entrance-steps.js';

const flight = { from: [0, 3], to: [0, 0], y0: 0, y1: 0.36, width: 5, steps: 3, returns: true, rail: {} };
const { floors, rails } = stepPrisms(flight);
```

**Gives back:** Prisms for createPrismField in the flight's frame. Where steps overlap the highest stands first.

## A floor a few steps up within a room, with a low wall along its edge

`readRaised` of `geometry/premises/raised-floor.js` ([Parts](part.md)). A part of a room that lies a few steps higher than the rest: a café behind a low wall, a dais, the front of a shop. Its top is of boards, its steps go up before its edge, and where the edge stands free a low wall or none runs along it, open at the steps. Worker-safe.

```js
import { raisedFloor, readRaised } from 'roamwright/geometry/premises/raised-floor.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('cafe', { x: 0, z: 0 }, { surfaces: ['wood', 'polished'] }),
  told = readRaised({ area: [1.2, 0, 8, 6], steps: [{ at: [1.2, 3], wide: 1.8 }] }),
  { floors, walls } = raisedFloor(room, told, [[[0, 0], [0, 6], [8, 6], [8, 0]]]);
```

**Gives back:** The same with each step's `from`, `out` and `many` worked out.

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

## A floor, a flat roof or a balcony of any outline, with a railing along its edge

`joinRails` of `geometry/premises/level-faces.js` ([Parts](part.md)). Level things of any outline: a piece of floor or roof seen from above or below, a block with its sides, and the rail along an edge. Worker-safe.

```js
import { joinRails } from 'roamwright/geometry/premises/level-faces.js';

const rails = joinRails([{ from: [0, 0], to: [4, 0], y: 3 }, { from: [4, 0], to: [4, 3], y: 3 }]);
```

**Gives back:** `line`, `y`. **Shown by:** [bilkent/odeon/mason.js](../../examples/bilkent/odeon/mason.js).

## A front of a house of today in a frame of bays, with narrow windows between fins on its top floor

`framedBays` of `geometry/premises/framed-bays.js` ([Parts](part.md)). A front in a frame: piers from bay to bay, in each bay a window of several panes over a panel, and on top a floor of narrow windows between fins. It is told in rows for the `fronts` of a building's plan, so all else a plan says of its walls still holds. Worker-safe.

```js
import { framedBays } from 'roamwright/geometry/premises/framed-bays.js';

const rows = framedBays([6, 8], { long: 12, bays: 4, top: 2 });
rows[0].piers.every; // 3
rows[1].storeys; // [2]
```

**Gives back:** Two rows: the whole wall with its bays, then its top storey. **Shown by:** [bilkent/court-front.js](../../examples/bilkent/court-front.js).

## A gabled porch before a shop, a station or a village hall

`layGablePorch` of `geometry/premises/gable-porch.js` ([Parts](part.md)). A porch under a gable: two slopes of sheet or tiles on a frame of square box beams, its front open but for the two sloping beams, the one across under them, and upright bars or slats parallel to the roof. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layGablePorch } from 'roamwright/geometry/premises/gable-porch.js';

const faces = new CityFaces(),
  porch = layGablePorch({ from: [4, 11], to: [4, 0], deep: 4, under: 3, rise: 1.8, colour: 0xe0a91f });
porch.build(faces);
porch.name; // the middle of the beam across, where letters stand
```

**Gives back:** `name` is `[x, y, z]`.

## A garden wall with a gate, a screen of stone with square openings, a loggia's back wall

`thickWall` of `geometry/premises/thick-wall.js` ([Parts](part.md)). A wall that stands free with holes one sees through and doors one goes through: both its faces, its top, its ends and the sides of its holes, and what of it bars the way. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { thickWall } from 'roamwright/geometry/premises/thick-wall.js';

const faces = new CityFaces().use(SURFACE.stone, [0.6, 0.55, 0.45], 0.4),
  solids = thickWall(faces, { from: [0, 0], to: [12, 0], up: [0, 6], thick: 0.6, through: 1.2, holes: [{ u0: 2, u1: 4, v0: 0, v1: 2.4 }, { u0: 6, u1: 7.5, v0: 3, v1: 4.2 }] });
```

**Gives back:** For `createPrismField`. **Shown by:** [bilkent/odeon/mason.js](../../examples/bilkent/odeon/mason.js).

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

## A hand rail on brackets along a wall, a rail on posts up a flight of steps, beside a ramp or along a landing

`layHandRail` of `geometry/premises/hand-rail.js` ([Parts](part.md)). A round hand rail with what bears it, along any line: on brackets let into the wall or the cheek beside it, or on posts that stand on the steps. Its ends are bent home, to the wall or down to the ground, so that no sleeve is caught. What stops a walker at one on posts is told with it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layHandRail } from 'roamwright/geometry/premises/hand-rail.js';

const faces = new CityFaces();
layHandRail(faces, { line: [[0, 0.9, 0], [4, 2.9, 0]], wall: [0, 0, 1] }); // up a wall that stands behind it, towards +z
layHandRail(faces, { line: [[0, 0.9, 3], [4, 2.9, 3], [5, 2.9, 3]], high: 0.9, colour: 0x50565a }); // on posts in the open
```

**Gives back:** The hand's line with its bent ends, where it is borne, and what of it bars the way, for `createPrismField`: nothing where a wall bears it. **Shown by:** [bilkent/odeon/mason.js](../../examples/bilkent/odeon/mason.js).

## A hipped roof of tiles over any convex outline, or one with gables where they are told, with caps on its hips and chimneys

`pitchRoof` of `geometry/premises/pitched-roof.js` ([Parts](part.md)). The roof of a building that slopes in from every side of its outline, with its edge, what is seen from under it, the capping tiles along its hips and its ridge, and its chimneys. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildChimneys, pitchRoof } from 'roamwright/geometry/premises/pitched-roof.js';

const faces = new CityFaces(),
  roof = { kind: 'pitched', slope: 0.5, eave: 0.6, surface: 'pantiles', colour: 0xa9573c, chimneys: 2 },
  outline = [[0, 0], [0, 9], [16, 9], [16, 0]];
pitchRoof(faces, outline, { top: 6, roof, within: outline });
buildChimneys(faces, { top: 6, roof, pieces: [outline] });
```

**Shown by:** [bilkent/lojmans/stone-houses.js](../../examples/bilkent/lojmans/stone-houses.js).

## A house among others of which only the entrance hall is worth walking into

`hallOnlyPlan` of `geometry/premises/hall-only-plan.js` ([Parts](part.md)). The plan of a house whose entrance hall is all one may walk into: its other rooms are there behind their windows, and the doors to them are shut. Worker-safe.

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

**Gives back:** A plan, as `readBuilding` takes it.

## A house on uneven ground whose door is neither buried nor in the air

`outerWalls` of `geometry/premises/house-ground.js` ([Parts](part.md)). How a closed house stands on ground that is laid later: its walls as one sees them from outside, a handful of places before them and before its door at which the finished ground is worked out once, and from those heights the ground anywhere beside it and how far its steps go down. A world keeps the heights in a table, so that its workers build the house without laying the land. Worker-safe.

```js
import { groundBySpots, groundSpots, onWall, outerWalls, stepsDrop } from 'roamwright/geometry/premises/house-ground.js';

const heightAt = (x, z) => -0.12 * z, // the finished ground, as `layCountry(...).heightAt` gives it
  walls = outerWalls([[0, 0], [12, 0], [12, 8], [0, 8]]), // prettier-ignore
  door = { wall: walls.find(({ az, ax }) => ax > 0.9 && az === 0), u: 6 },
  heights = groundSpots(walls, door).map(([x, z]) => heightAt(x, z)), // kept in a table
  { groundAt, before } = groundBySpots(heights, walls),
  floor = groundAt(...onWall(door.wall, door.u, 0.6)) + 0.6;
console.log(stepsDrop(before, floor, 1.5)); // metres from the door down to where its steps end
```

**Gives back:** The walls as one sees them from outside: each `from` its left end `to` its right one, `ax` and `az` the way along it, `far` its length. **Shown by:** [bilkent/lojmans/houses.js](../../examples/bilkent/lojmans/houses.js), [bilkent/lojmans/stone-houses.js](../../examples/bilkent/lojmans/stone-houses.js).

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

## A house's round end in bays, or a front stepped by its piers, as corners for its plan and its rooms

`roundEnd` of `geometry/premises/plan-lines.js` ([Parts](part.md)). Lines of a plan that are no plain rectangle: the corners of a round end that is an arc of bays, and a front that steps out at its piers. The rooms behind take their share of the same line, so walls and rooms meet. Worker-safe.

```js
import { roundEnd, steppedLine } from 'roamwright/geometry/premises/plan-lines.js';

const end = roundEnd({ x: 0, z: 0, radius: 10, first: 0, bay: 30, bays: 6 });
end.corner(3); // [10, 0]: the fourth of its seven corners
steppedLine({ face: 0, out: 1, piers: [[4, 2]], from: 6, to: 0 }).length; // 6: its two ends and the four corners of the pier
```

**Gives back:** `corner` by its number from 0 to `bays`; `corners` those of `list` from one number to another; `middle` halfway between two of them, the next if none is told; `all` their numbers, `every` the first and each `step`th that ends with the last. **Shown by:** [bilkent/buildings/b.js](../../examples/bilkent/buildings/b.js).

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

## A lettered board over a door, round lamps in the underside of a porch or the ceiling of a hall

`layFascia` of `geometry/premises/porch-fittings.js` ([Parts](part.md)). What a porch over a door carries: a board along one of its brims with raised letters, and round lamps flush under it. `layPorch` fits both where it is told a `fascia` or `lamps`; each serves alone on any wall or under any ceiling. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layFascia, layFlushLamps } from 'roamwright/geometry/premises/porch-fittings.js';

const faces = new CityFaces();
layFascia(faces, { from: [0, 4], to: [6, 4], low: 2.6, high: 3.4, surface: 'slabPanels', slab: [0.6, 0.9], lines: ['CONCERT HALL'], letter: 0.22 });
layFlushLamps(faces, { places: [[1.5, 3], [4.5, 3]], y: 2.6 });
```

**Gives back:** The height its letters have. **Shown by:** [bilkent/lojmans/school.js](../../examples/bilkent/lojmans/school.js).

## A long front with recesses and projections, told by its rhythm

`bayedOutline` of `geometry/premises/wall-bays.js` ([Parts](part.md)). Bays in the walls of a house: stretches that stand back or stand out, cut into an outline by where they are along each wall, so that a long front is told by its rhythm and not corner by corner. What each bay's wall is like is told by its middle, as every row of a plan's `fronts`. Worker-safe.

```js
import { bayedOutline } from 'roamwright/geometry/premises/wall-bays.js';
import { LOOKS } from 'roamwright/rendering/materials/bright-materials.js';

const { outline, bays } = bayedOutline([[0, 0], [0, 9], [40, 9], [40, 0]], [
  { side: 1, from: 8, to: 11.4, deep: 0.6, look: 'boarded' }, // the wall from the second corner to the third, 8 to 11.4 m along it, 60 cm back
  { side: 1, from: 20, to: 24, deep: -0.8, look: 'porch' }, // and one that stands out
]);
const fronts = bays.map(({ near, look }) => ({ near, ...LOOKS[look] }));
```

**Gives back:** The outline with their corners in it, and the rows with `near`, the middle of each one's wall.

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

## A moulding and framed lights along the face of a gallery or the edge of a ceiling

`trimFascia` of `geometry/premises/gallery-trim.js` ([Parts](part.md)). The face of a gallery floor or of a dropped ceiling, with a moulding, blind lights in metal frames and slots for return air. The wall behind them is solid. Worker-safe.

```js
import { CityFaces, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { trimFascia } from 'roamwright/geometry/premises/gallery-trim.js';

const faces = new CityFaces();
faces.place(wallFrame([0, 0], [18, 0], 0).frame);
trimFascia(faces, [0, 6], [3, 4]);
trimFascia(faces, [6, 12], [3, 4], { every: 2, square: 0.4, vents: true });
trimFascia(faces, [12, 18], [3, 4], { square: 0, vents: true, trim: 0x827665 });
```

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

## A panel house with grouped windows, stair lights, grilles and service towers

`panelHouse` of `geometry/premises/panel-house.js` ([Wholes](whole.md)). A panel house with grouped windows, stair lights, grilles and service towers.

```js
import { panelHouse } from 'roamwright/geometry/premises/panel-house.js';
const outline = [[0,0],[0,10],[25,10],[25,0]];
const flats = panelHouse({name:'Flats',at:[0,0],outline,parts:[outline],doors:[[12,10]],wall:{surface:'render'},levels:[3,3],cellar:2.5,window:{width:1,gap:0.1},stair:{width:1,room:'stair'}});
```

**Gives back:** Closed plan. **Shown by:** [bilkent/dorms/large.js](../../examples/bilkent/dorms/large.js).

## A picture, a board or an extinguisher on the wall of a room with slanting walls or a corner in it, and not in the air before it

`wallsBehind` of `geometry/premises/walls-behind.js` ([Parts](part.md)). The true wall behind what hangs in a room that is no plain box: a room is furnished in the largest box within it (`boxesOfRoom`), and where a wall runs askew or has a corner, the side of that box is not the wall. This lays a place on the wall behind it, turned as the wall is, or tells that there is none. Worker-safe.

```js
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { boxesOfRoom } from 'roamwright/geometry/premises/room-boxes.js';
import { wallsBehind } from 'roamwright/geometry/premises/walls-behind.js';

const building = readBuilding({ name: 'Askew', outline: [[0, 0], [0, 8], [12, 8], [10, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] }),
  [room] = building.rooms,
  [box] = boxesOfRoom(building, room, buildCell(building, building.cells[0]).floors.get(room.id));
const onWall = wallsBehind(building, room, { ...box, y: room.y });
onWall({ x: 0, z: -box.deep / 2, yaw: 0 }, { gap: 0, wide: 1 }); // `{ x, z, yaw }` on the wall in the frame of the box, or null
```

**Gives back:** The place with its back `gap` metres before the wall behind it; null where no wall, whole over its breadth, stands within two metres behind. `orGlass` takes a glazed wall too, as for the whiteboard of a room that has nothing else.

## A pitched glass roof over a mall's street, an arcade or a market hall

`readRidge` of `geometry/premises/glass-ridge.js` ([Parts](part.md)). A glass roof of two slopes over an opening in a flat one, as over the street of a shopping centre or a market hall: rafters and bars with panes between them, glazed ends, and trusses that one sees from below. A roof light of a plan has it by its word `pitched`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { readRidge, layRidgeSteel } from 'roamwright/geometry/premises/glass-ridge.js';

const hole = [[2, 2], [2, 10], [38, 10], [38, 2]];
const ridge = readRidge({ rise: 2.6, truss: 6 }, hole, 'street');
const steel = new CityFaces();
layRidgeSteel(steel, ridge, 8.5, true);
```

**Gives back:** The words with their defaults, `isX`, the way the ridge runs, and the four sides `x0`, `x1`, `z0`, `z1`.

## A porch on piers over a door, or a terrace that stands free of the ground

`layPorch` of `geometry/premises/level-decks.js` ([Parts](part.md)). Level slabs in the open beside a house: a porch, which is a roof on piers one walks under, and a deck, which is a way one walks over with a rail or a parapet round it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layDeck, layPorch } from 'roamwright/geometry/premises/level-decks.js';

const faces = new CityFaces();
const porch = layPorch({ outline: [[0, 0], [0, 4], [8, 4], [8, 0]], under: 3.2, piers: { places: [[0.5, 3.5], [7.5, 3.5]] } }),
  deck = layDeck({ outline: [[0, 4], [0, 9], [8, 9], [8, 4]], y: 1.2, rail: {}, open: [[4, 9]] });
for (const made of [porch, deck]) made.build(faces);
```

**Gives back:** `solids`, `build`. **Shown by:** [bilkent/lojmans/school.js](../../examples/bilkent/lojmans/school.js).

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

## A roof whose slopes fall inward to a court, a roof of sheet with standing seams, a roof of unequal slopes round one point, a tent-shaped roof, a roof that ends in a step

`roundSlopes` of `geometry/premises/sloped-roof.js` ([Parts](part.md)). A roof told slope by slope: each a level-edged or tilted piece of a plane, told by its corners with their heights. For what no rule of hips gives: a roof of unequal slopes round one point, one that ends in a step, two sheds back to back, slopes that fall inward to a court. The house's walls go up to its underside, also past the ceilings of the last storey, a room may let its ceiling follow it (`ceiling: { follows: 'roof' }`), its slopes stop whoever flies and bear whoever lands. Worker-safe.

```js
import { buildOutside } from 'roamwright/geometry/premises/building-outside.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { roundSlopes } from 'roamwright/geometry/premises/sloped-roof.js';

const eaves = [[-5, -5], [-5, 5], [5, 5], [5, -5]], // counter-clockwise from above, as every outline
  plan = {
    name: 'Pavilion',
    outline: [[-4, -4], [-4, 4], [4, 4], [4, -4]],
    storeys: [{ height: 5, rooms: { name: 'hall', doors: [{ at: [0, 4] }], ceiling: { follows: 'roof' } } }],
    roof: { kind: 'sloped', slopes: roundSlopes({ top: 5, low: 3, eaves }), surface: 'pantiles', colour: 0xb4694a },
  };
const { faces } = buildOutside(readBuilding(plan));
```

**Gives back:** Convex, each `[[x, y, z], ...]`. **Shown by:** [bilkent/coffee-house/shape.js](../../examples/bilkent/coffee-house/shape.js).

## A roof with a gable at both ends over a school, a hall or a shed, of tiles or of sheet with seams

`gabledRoof` of `geometry/premises/gabled-roof.js` ([Parts](part.md)). A roof with two slopes and a gable at each end, over a long plain part of a building: a school, a hall, a barn, a shed. Its ridge runs the longer way unless told otherwise; it may be of sheet with raised seams, each of its slopes in a colour of its own. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { gabledRoof } from 'roamwright/geometry/premises/gabled-roof.js';

const faces = new CityFaces(),
  roof = { slope: 0.3, eave: 0.6, surface: 'metal', colour: [0xc3bcb2, 0xe7d9c9], seams: 0.5, gable: { surface: 'render', colour: 0xe4ddcf } };
gabledRoof(faces, [[0, 0], [34, 0], [34, -13], [0, -13]], { top: 6, roof }); // its corners counter-clockwise from above
```

**Gives back:** The height of its ridge.

## A room furnished without holding a frame

`furnishedRoom` of `geometry/premises/room-furniture.js` ([Groups and places](place.md)). What stands in a room, as arrays ready to be drawn: furnishing a hall is tenths of a second in one piece, which no frame can spare and a worker can.

```js
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { furnishedRoom } from 'roamwright/geometry/premises/room-furniture.js';

const plan = {
    name: 'Study',
    outline: [[0, 0], [0, 6], [8, 6], [8, 0]],
    storeys: [{ height: 3.2, rooms: { name: 'study', doors: [{ at: [4, 6], wide: 1 }], things: [{ thing: 'desk', places: [[4, 2, 0]] }] } }],
  },
  building = readBuilding(plan),
  { floors } = buildCell(building, building.cells[0]),
  { meshes, solids, lamps } = atOnce(furnishedRoom({ building, id: 0, within: floors.get(0) }));
```

**Gives back:** `parts` as `geometryOf` takes them.

## A round porch, a rotunda before a door, a bandstand, or steps that bend round a corner

`roundPieces` of `geometry/premises/round-loggia.js` ([Groups and places](place.md)). What stands round a corner of a house, or round a point in the open: rings of level ground one lower than the other, flights of steps bent along them, a balcony that rings over them, and a roof on thin columns. A quarter of a round in the corner of two wings, half a round before a door, a whole one as a bandstand. It gives words for the `around` of a plan (docs/walk-in-buildings.md), and each of its parts can be had alone. Worker-safe.

```js
import { bentSteps, roundLoggia, roundPieces } from 'roamwright/geometry/premises/round-loggia.js';

const middle = { at: [0, 0], from: Math.PI, sweep: Math.PI }; // half a round on the side of -z
export const around = roundLoggia(middle, {
  rings: [{ inner: 0, outer: 3, y: 0 }, { inner: 4, outer: 7, y: -0.6 }],
  steps: [{ outer: 4, inner: 3, y0: -0.6, y1: 0, steps: 4 }],
  roof: { outer: 6.5, under: 4 },
  columns: [{ radius: 6, many: 8, foot: -0.6 }],
});
export const only = { aprons: roundPieces(middle, { inner: 4, outer: 7 }), flights: [bentSteps(middle, { outer: 4, inner: 3, y0: -0.6, y1: 0 })] };
```

**Shown by:** [bilkent/around/ff-terrace.js](../../examples/bilkent/around/ff-terrace.js), [bilkent/buildings/ff.js](../../examples/bilkent/buildings/ff.js).

## A row of houses with staggered windows and stepped approaches

`steppedHouses` of `geometry/premises/stepped-houses.js` ([Groups and places](place.md)). A row of houses with staggered windows and stepped approaches.

```js
import { steppedHouses } from 'roamwright/geometry/premises/stepped-houses.js';
const row = steppedHouses({outline:[[0,0],[0,6],[10,6],[10,0]],levels:[3,3],window:{width:0.8},piers:{out:0.1},doors:[[5,6]],sign:{place:[5,6,0],y:2.6,high:0.25},way:{from:[5,6],width:2,surface:'flags'},around:{things:[{thing:'doormat',places:[[5,6.5,0]]}]}},[{name:'House',number:1,at:[0,0],turn:0,y:2,out:12}]);
```

**Gives back:** Closed houses in row order. **Shown by:** [bilkent/dorms/row.js](../../examples/bilkent/dorms/row.js).

## A shopping mall, an arcade, a station with a row of shops, out of a list of names

`shopArcade` of `geometry/premises/shop-arcade.js` ([Groups and places](place.md)). A hall of shops by rule: a walk with a row of shops to one side or to both, as the rooms of a plan. Each shop is told by a short row, its name, what it sells and how broad it is; the walk's own dressing, the fronts of the shops, the light, the benches, follows from its length. Worker-safe.

```js
import { shopArcade } from 'roamwright/geometry/premises/shop-arcade.js';

const { rooms } = shopArcade({
  area: [0, 0, 48, 24], // x and z of two corners
  walk: { wide: 8, name: 'walk' },
  back: { deep: 8, shops: [{ sign: 'PAPATYA', use: 'clothesShop', wide: 12 }, { sign: 'NAR', use: 'bookshop' }, { sign: 'ADA', use: 'cafe', wide: 9 }] },
  front: { deep: 8, shops: [{ sign: 'KOZA', use: 'shoeShop' }, { sign: 'LODOS', use: 'chemistShop' }] },
});
const plan = { name: 'Arcade', outline: [[0, 0], [0, 24], [48, 24], [48, 0]], storeys: [{ height: 6, rooms }] };
```

**Gives back:** `rooms` for a storey, or for a part of one; `rows`, the same three by themselves, where the lines they are cut by run on past the walk; of each shop the `middle` of its front, the way it looks and its size. **Shown by:** [bilkent/ankuva/shops.js](../../examples/bilkent/ankuva/shops.js), [bilkent/buildings/center.js](../../examples/bilkent/buildings/center.js).

## A skirting, a line along a painted wall, battens or grooves along the walls of a hall, a frame round a doorway

`trimWall` of `geometry/premises/wall-trim.js` ([Parts](part.md)). What is fixed along the walls of a room: the skirting at their foot, the line that ends a painted band, the battens that run along it one over another, and the casings round their doorways. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { trimWall } from 'roamwright/geometry/premises/wall-trim.js';

const faces = new CityFaces(),
  door = { u0: 2, u1: 3, v0: 0, v1: 2.1, kind: 'door' };
faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
trimWall(faces, { across: [0, 6], foot: 0, holes: [door], skirting: { high: 0.1, colour: 0x5d5a55 }, casing: { wide: 0.09, colour: 0x6b4a30 } });
```

## A skylight on a tent roof, a glass lantern over a hall

`readLantern` of `geometry/premises/roof-lantern.js` ([Parts](part.md)). A lantern: a glazed tent over an opening in a sloped roof, on a curb. From below a lined shaft with the sky in it, from above a frame of bars with its panes. A sloped roof tells it as `lantern`; its opening is what its slopes leave free. Worker-safe.

```js
import { readLantern } from 'roamwright/geometry/premises/roof-lantern.js';
import { roundOpening, roundSlopes } from 'roamwright/geometry/premises/sloped-roof.js';

const opening = roundOpening({ far: 1.5 });
export const roof = {
  kind: 'sloped',
  slopes: roundSlopes({ top: 5, low: 3, eaves: [[-5, -5], [-5, 5], [5, 5], [5, -5]], opening }),
  lantern: { outline: opening, foot: 4.4, curb: 0.5, rise: 0.6 },
};
// as the plan of a building reads it
const { edge, tip } = readLantern(roof.lantern, 'The hall');
```

**Gives back:** With its `edge`, the height of its curb, its `tip` and `[x, z]` `middle`.

## A slab house with offset windows, slit panels and glass stair towers

`slabHouse` of `geometry/premises/slab-house.js` ([Wholes](whole.md)). A slab house with offset windows, slit panels and glass stair towers.

```js
import { slabHouse } from 'roamwright/geometry/premises/slab-house.js';
const tower = slabHouse({name:'Tower',at:[0,0],outline:[[0,0],[0,15],[20,15],[20,0]],doors:[[8,15]],storeys:8,first:4,each:3,cellar:3,wall:{surface:'render'},window:{head:2.5},stair:{windows:{band:true}}});
```

**Gives back:** Closed plan. **Shown by:** [bilkent/dorms/new.js](../../examples/bilkent/dorms/new.js).

## A sloping eave on ribs along a wall, a cloister or a platform

`layRibbedEave` of `geometry/premises/ribbed-eave.js` ([Parts](part.md)). A long eave that slopes, on ribs: along the wall of a court, over a platform, before a row of shops, round a cloister. It follows any line, mitred where that bends; light may be hidden where it meets the wall. A level roof on piers is a `porch`, one on columns a `colonnade`. Told in `around` as `eaves`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layRibbedEave } from 'roamwright/geometry/premises/ribbed-eave.js';

const faces = new CityFaces();
layRibbedEave({ line: [[0, 0], [16, 0], [16, 12]], y: 7, out: 2.6, fall: 0.25, seams: 0.6, glow: {} }).build(faces); // a court
layRibbedEave({ line: [[0, 20], [60, 20]], y: 4.4, out: 4, fall: -0.08, ribs: { every: 3, broad: 0.16 } }).build(faces); // a platform, its roof rising outward
layRibbedEave({ line: [[0, 40], [20, 40]], y: 3, out: 2, surface: 'pantiles', colour: 0xa85a3c, ribs: { every: 0.8 } }).build(faces); // a veranda
```

**Gives back:** `lights`, `solids`, `build`.

## A storey parted into rooms by a few lines

`cutRooms` of `geometry/premises/plan-rooms.js` ([Parts](part.md)). The rooms of a storey out of the cuts a plan tells: an outline cut by lines or smaller outlines into parts, and those again. Worker-safe.

```js
import { cutRooms } from 'roamwright/geometry/premises/plan-rooms.js';

const rooms = cutRooms({ cut: 'z', at: [5], parts: [{ name: 'hall' }, { cut: 'x', into: 3, part: { name: 'class' } }] }, [[0, 0], [0, 12], [18, 12], [18, 0]]);
// hall, class1, class2, class3, each with the convex `parts` of its floor and the lines `round` it
const landing = cutRooms({ inset: [[2, 0], [2, 4], [5, 4], [6, 3], [6, 0]], parts: [{ name: 'well', over: 'hall' }, { name: 'gallery', sides: { well: 'open' } }] }, [[0, 0], [0, 7], [9, 7], [9, 0]]);
```

**Gives back:** `parts` are convex pieces of its floor, `round` the lines round it, to the middle of the walls between two rooms. **Shown by:** [bilkent/data/sports-rooms.js](../../examples/bilkent/data/sports-rooms.js).

## A very large hall in a building one walks into: a supermarket, a factory floor, an exhibition hall

`openHall` of `geometry/premises/open-hall.js` ([Groups and places](place.md)). One large hall as several rooms of a plan with nothing between them: a supermarket, a works, a hall of a fair. A room is built and drawn as a whole, so a hall of eighty metres told as one room is all there whenever a corner of it is seen; cut into open parts, only those are that are near and in sight. One tells the hall once, and what stands in it by its place in the plan. Worker-safe.

```js
import { hallBays, openHall } from 'roamwright/geometry/premises/open-hall.js';

const { bays, cuts } = hallBays({ x: [0, 20, 40, 60], z: [0, 18, 36] });
const { rooms, names } = openHall({
  name: 'market',
  ...cuts, // x: [20, 40], z: [18]
  columns: bays.map(({ x, z }) => [x, z]),
  floor: { surface: 'tile', colour: 0xd9d8d2 }, // any word of a room, for all of it
  things: [{ thing: 'longShelves', wide: 8, places: [[8, 6, 0], [28, 6, 0], [48, 6, 0]] }],
  own: { market5: { lamps: null } }, // and of one part alone
});
names; // market1 ... market6
const plan = { name: 'Market', outline: [[0, 0], [0, 36], [60, 36], [60, 0]], storeys: [{ height: 5, rooms }] };
```

**Gives back:** `rooms` for a storey, or for one part of a larger cut. **Shown by:** [bilkent/ankuva/hall.js](../../examples/bilkent/ankuva/hall.js), [bilkent/center/market.js](../../examples/bilkent/center/market.js).

## A wall corner without a sharp edge, a worn edge of plaster

`layBead` of `geometry/premises/soft-corners.js` ([Parts](part.md)). Where two walls meet and stand out into a room their edge is rounded, as plaster is by hand and by the years: a narrow bead shaded as one curve, and the same round the edge of a window's opening. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { layBead } from 'roamwright/geometry/premises/soft-corners.js';

const faces = new CityFaces();
faces.use(SURFACE.paint, [0.8, 0.8, 0.76], 0.2, 0);
layBead(faces, { at: [4, 2], looks: [[0, 1], [1, 0]], up: [0, 3] }); // of two walls that look along z and along x
```

## A wall that leans outward, a battered wall, an outside wider at its top than at its foot

`leansOf` of `geometry/premises/leaning-fronts.js` ([Parts](part.md)). Fronts that lean: a front that says `lean` (radians, outward; less than 0 is a batter, inward) keeps its foot where the plan has it and goes out as it rises, and its neighbours go with it at the corner. What fills its holes stays upright, so its windows and doors lie the deeper in it the higher they are. Worker-safe.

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

## A window with a casement, a transom or a glass door beside a fixed pane, and a glazed strip over many storeys with panels between

`lightsOf` of `geometry/premises/front-lights.js` ([Parts](part.md)). The panes of a window that are not all alike, told column by column: a broad fixed light beside a narrow one that opens, a door beside its window, a transom over a sash. And what makes one glazing of several windows: the panels between a window and the one under it, the posts before the inner walls that part one, as deep in the wall as the glass. Worker-safe.

```js
import { lightsOf } from 'roamwright/geometry/premises/front-lights.js';

// a fixed light two thirds of the breadth, and beside it three panes over one another, the middle one in a sash of its own
const lights = [{ wide: 2 }, { wide: 1, rows: [1, 1, 1], sash: 1 }];
lightsOf(lights, { u0: 0, u1: 3, v0: 1, v1: 2.5 }).length; // 4 panes
```

**Gives back:** By columns, from the lowest up, from the middle of one bar to the next.

## An amphitheatre, an odeon, a Greek or Roman theatre, a stand of rows in the round before a stage

`roundTheatre` of `geometry/premises/round-theatre.js` ([Groups and places](place.md)). An open-air theatre in the round: banks of stone rows that rise from a floor about half a circle or more, cut by stairs, with walks between the banks, a parapet along them and a roofed gallery round the top. It gives the faces, what bears and bars a walker, and where each seat stands. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { roundTheatre } from 'roamwright/geometry/premises/round-theatre.js';

const theatre = roundTheatre({ radius: 6, banks: [{ rows: 8, deep: 0.8, high: 0.4 }], stairs: [-0.6, 0.6] }), // a small Greek one
  faces = new CityFaces();
theatre.build(faces);
theatre.seats[0]; // { x, y, z, yaw }: where one sits, looking at the middle
```

**Gives back:** `rows` from the lowest up, `y` what one stands on; `top` where the highest thing ends outward and the level there; `solids` for `createPrismField`. **Shown by:** [bilkent/odeon/figures.js](../../examples/bilkent/odeon/figures.js).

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

## Daylight from above in a room under a flat roof

`roofLightsOver` of `geometry/premises/roof-lights.js` ([Parts](part.md)). Glass let into the flat roof over a room: the hole through ceiling and roof with its lined shaft, the frame that stands out of the roof round it, and its pane. A plan says `rooflights` in a room; `readBuilding` reads them, the room's own faces and the outside's build each their side. Worker-safe.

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

## Gabled wings with spiral fire stairs and a lower entrance wing

`gabledWing` of `geometry/premises/gabled-wings.js` ([Wholes](whole.md)). Gabled wings with spiral fire stairs and a lower entrance wing.

```js
import { gabledWing } from 'roamwright/geometry/premises/gabled-wings.js';
const style={first:3.4,each:3,floors:2,slot:{from:2,to:4,deep:1},stair:{wide:1.8},looks:{slot:{windows:null}},front:{windows:{width:1}},tiles:{kind:'gabled'},rise:1.4};
const wing=gabledWing({name:'Wing',number:2,at:[0,0],turn:0,y:1,x:[0,15],z:[0,9],side:'east',style});
```

**Gives back:** Closed plan. **Shown by:** [bilkent/dorms/single.js](../../examples/bilkent/dorms/single.js).

## Houses one can walk into that cost a page nothing until somebody comes near

`houseShell` of `geometry/premises/house-shell.js` ([Groups and places](place.md)). What of a house is there while nobody is near it: its outside with a painted room behind every window, what bars the way, what is built round it, and what is asked of it from afar: its doors out of doors, its storeys and its courts. A worker makes it, so that a page may open with a hundred houses; the plan of the rooms is read on the page for whoever comes near (`createWalkInBuilding`).

```js
import { houseShell } from 'roamwright/geometry/premises/house-shell.js';

const { told, walls, solids } = houseShell({
  plan: { name: 'Hut', outline: [[0, 0], [0, 4], [5, 4], [5, 0]], storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [2.5, 4] }] } }] },
});
told.doors.length; // 1
```

**Gives back:** Plain data, as a worker sends it. `told` is of the building what is asked of it from outside: like it, but `doors` only those out of doors, `rooms` only its courts (null for the others, by their numbers), and `fronts` only with their windows. `walls`, `painted` and those of the `lids` are for `cityMesh`, `panes` as `buildOutside` has them, `solids` for `createPrismField`, all in the world.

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

## Only the rooms drawn that can be seen, through doors and windows

`createRoomSight` of `geometry/premises/room-sight.js` ([Parts](part.md)). Which rooms of a building can be seen: from the room the eye is in through every doorway, window and open side, and on from there, each time only by what is left of the picture; from out of doors through the windows and doors near enough. Pure arithmetic.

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

## Pictures that climb with a stair, something on the wall of a landing

`climbsAlong` of `geometry/premises/stair-walls.js` ([Parts](part.md)). The walls beside a building's stairs, and how high its treads and landings are along them: for what hangs there, which climbs with them. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { stretchesOf } from 'roamwright/geometry/premises/inner-walls.js';
import { climbsAlong } from 'roamwright/geometry/premises/stair-walls.js';

const storey = { height: 3.2, rooms: { name: 'hall', doors: [{ at: [1.6, 0] }] } },
  outline = [[0, 0], [0, 7], [3.2, 7], [3.2, 0]],
  house = readBuilding({ name: 'House', outline, storeys: [{ ...storey, stairs: [{ area: [0.4, 1, 1.4, 6], up: '+z' }] }, storey] }),
  [hall] = house.rooms,
  climbs = stretchesOf(house, hall).flatMap(stretch => climbsAlong(house, hall, stretch));
console.log(climbs[0].part, climbs[0].footAt(climbs[0].u0)); // flight, and how high one stands at that end
```

**Gives back:** Round stairs have none.

## Raised bands of stone, clay or metal over a door or along a wall

`buildRelief` of `geometry/premises/front-relief.js` ([Parts](part.md)). A shallow relief cast in bands on a wall. Give the centre lines in the wall's own metres, from the bottom left of the ornament. A band follows its bends in one piece. Give crossing bands different depths so that the one in front casts a shadow over the other.

```js
import { CityFaces, OPEN_SKY, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { buildRelief } from 'roamwright/geometry/premises/front-relief.js';

const faces = new CityFaces();
faces.place(wallFrame([0, 0], [8, 0], 0).frame, OPEN_SKY);
buildRelief(faces, { left: 2, bottom: 4, runs: [{ line: [[0, 0], [2, 1], [4, 0]], width: 0.25 }] });
```

## Security cameras, bulkhead lamps, wifi boxes, alarm boxes and meter boxes on the walls of a house

`layWallService` of `geometry/premises/wall-services.js` ([Parts](part.md)). The small things on the outer walls of a house of today: a camera under its dark dome, the lamp over a side door, the box of a wireless network, the alarm's, the meters' beside a door. They go into the faces of the wall, so that they cost no draw of their own, and the lamp and the alarm's light burn by night. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layWallService } from 'roamwright/geometry/premises/wall-services.js';

const faces = new CityFaces(); // its frame stands at the foot of the wall and looks out of it
layWallService(faces, 'doorLamp', [0, 2.6]);
layWallService(faces, 'camera', [0.9, 2.9]);
```

## Several storeys with the same walls and other rooms in them, their doors numbered

`roomsTold` of `geometry/premises/rooms-told.js` ([Parts](part.md)). One plan of walls for many storeys: the cuts of a storey told once, and for each storey what its rooms are, by their names. Worker-safe.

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

## Stepped paving in an open court with level walks beside it

`sunkenCourt` of `geometry/premises/sunken-court.js` ([Parts](part.md)). A court with a lower square and steps returning round its corners. The walks round it stay at the sills of the doors. The flights are those of the open ground, but here they stand over a hole in the land, so their treads are floors too.

```js
import { sunkenCourt } from 'roamwright/geometry/premises/sunken-court.js';

const yard = sunkenCourt({ area: [1, 1, 11, 9], depth: 0.36, steps: 3 });
yard.flights.length; // 4
```

**Gives back:** Data in the plan's frame, fit for a worker.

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

## The bedrooms of a dormitory, a hostel or a barracks along their corridor; a closed house opened with rooms

`linesBetween` of `geometry/premises/residence-floor.js` ([Groups and places](place.md)). The floors of a house where many live: bedrooms in a row along a corridor, each with its own window, its bed on the other side than the next one's, and a closed shell opened to them without a change to its fronts. All of it is data for `readBuilding`. Worker-safe.

```js
import { bedroomsAlong, linesBetween, openShell } from 'roamwright/geometry/premises/residence-floor.js';
import { shellPlan } from 'roamwright/geometry/premises/shell-plan.js';

const shell = shellPlan({ name: 'Hostel', at: [0, 0], outline: [[0, 0], [0, 7], [12, 7], [12, 0]], doors: [[0, 1]], storeys: [{ height: 3 }] });
const lines = linesBetween([1.5, 4.5, 7.5, 10.5], 0, 12); // the middles of its windows
const rooms = {
  cut: 'z', at: [2],
  parts: [{ name: 'way', doors: [{ at: [0, 1] }] }, { cut: 'x', at: lines.slice(1, -1), parts: bedroomsAlong({ along: 'x', lines, window: 7, walk: 2, to: 'way', first: 101 }) }],
};
export const hostel = openShell(shell, { 0: { rooms } });
```

**Gives back:** From the smaller to the larger, both ends among them. **Shown by:** [bilkent/data/yurt-76.js](../../examples/bilkent/data/yurt-76.js).

## The corridors, halls and stairs of a school of art hung with work, with no long bare wall in the house

`artSchoolDressing` of `geometry/premises/art-school-dressing.js` ([Groups and places](place.md)). The rules by which a school of art, design or architecture is dressed (`dressRoom`): what every house of today has, and along its corridors, in its halls and on its stairs the work of its students, pinned up, framed, on plinths; lockers and benches between; and no long wall left bare in any room.

```js
import { artSchoolDressing, underStairs } from 'roamwright/geometry/premises/art-school-dressing.js';

const style = { dressing: artSchoolDressing({ texts: ['Life drawing\nTuesday 18.00\nstudio 214'] }) }; // of a building's plan
const passage = { dressing: artSchoolDressing({ waiting: { wide: 1.8 } }) }; // short benches before the display stands
const stairs = { things: underStairs([4.2, 6.5]) }; // of the ground floor's words for the room of its stairs
```

**Shown by:** [bilkent/buildings/fa.js](../../examples/bilkent/buildings/fa.js), [bilkent/buildings/fd.js](../../examples/bilkent/buildings/fd.js).

## The corridors, stair houses and lecture halls of a school or a university, hung and furnished as those of a house in use

`schoolDressing` of `geometry/premises/school-dressing.js` ([Groups and places](place.md)). The small things of a house where people learn: what `DRESSINGS.today` gives every room, and with it what a school or a university has in its corridors, its stair houses and its lecture halls: notice boards, benches of three seats, pictures, timetables beside the doors, posters, plants, showcases with what is taught there, padded walls round a hall's rows, and here and there a bag, a cup or a coat that somebody has left. A house tells its own words and things; how thickly all this hangs is the same everywhere.

```js
import { SCHOOL_DOORS, schoolDressing } from 'roamwright/geometry/premises/school-dressing.js';

const dressing = schoolDressing({
    notices: ['Choir\nnew voices\nTuesday 18.00', 'Lost\none grey glove'],
    posters: ['Spring concert\nFriday 20.00'],
    shows: ['globe', 'microscope', 'wonCup'],
  }),
  style = { dressing, doors: SCHOOL_DOORS }; // for a plan of `readBuilding`
console.log(style.dressing.length);
```

**Gives back:** For a house's `style.dressing`. **Shown by:** [bilkent/dress.js](../../examples/bilkent/dress.js), [bilkent/library.js](../../examples/bilkent/library.js).

## The doors of a building with rooms, hung in its walls and ready to move

`hangDoor` of `geometry/premises/hung-ways.js` ([Parts](part.md)). The doors of a building hung in its walls: for each its case (or its drum, or the glazed front it stands in), its leaves as parts of their own that are to move, and how each moves, as `motion/rooms/` takes it.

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

## The floor, walls, ceiling and stairs of a room told in a plan

`buildCell` of `geometry/premises/room-faces.js` ([Parts](part.md)). The inside of a building's rooms as faces: floors, ceilings, walls with their doorways and window reveals, columns, stairs, rails and lamps, in fields small enough to carry the light that is worked out for each corner. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const building = readBuilding({
    name: 'Reading room',
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.4, rooms: { name: 'hall', lamps: { size: [1.5, 0.18] }, floor: { surface: 'tile', turn: Math.PI / 4 }, doors: [{ at: [6, 8], wide: 1.8 }] } }],
  }),
  { faces, windows, lamps } = buildCell(building, building.cells[0]);
scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
```

**Gives back:** In the plan's frame: the faces of all that does not move, those of glass between rooms, and what its light is worked out from (`bakeInteriorLight`). `floors` has the floor of each of its rooms within the walls, by the room's number.

**Made of:**

- `geometry/premises/partition-faces.js`: What parts two rooms and is looked through: a wall of glass between posts, with solid panels at its foot if it is told some, and a row of framed windows in a plain wall.
- `geometry/premises/stair-rail-faces.js`: A rail of a stair as faces: its round hand, the bars that run under it round every bend, and its posts; a closed sheet or panes in their place; or the hand alone, on brackets along a wall.

## The floors of a house that are all but alike, each told in a row

`storeyRooms` of `geometry/premises/storey-pattern.js` ([Parts](part.md)). A storey told once and said again with what differs: a pattern of cuts, corridors and stairs that stays, and the rooms that change from floor to floor. All of it is data, so a house of ten floors is one pattern and ten short rows. Worker-safe.

```js
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { SEATS } from 'roamwright/motion/crowds/crowd-gather.js';

const FLOOR = { cut: 'z', at: [6, 8.4], parts: [{ cut: 'x', into: 3, parts: [{ slot: 'north', to: 'corridor' }] }, { name: 'corridor' }, { name: 'hall' }] },
  USES = { classroom: { along: 0.88, sign: '{name}' }, office: { along: 0.3 } };
storeyRooms(FLOOR, { north: ['101', '102', ['deans', 'office']], hall: { things: SEATS } }, { uses: USES, use: 'classroom' });
// the `rooms` of a storey: three rooms with their doors to the corridor, the corridor, and the hall with its seats
```

**Gives back:** The `rooms` of a storey, as `readBuilding` takes them. **Shown by:** [bilkent/buildings/a-h-ma.js](../../examples/bilkent/buildings/a-h-ma.js), [bilkent/buildings/ab.js](../../examples/bilkent/buildings/ab.js).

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

## The furniture of a room told in a plan

`fitRoom` of `geometry/premises/room-fittings.js` ([Groups and places](place.md)). What stands in a room of a plan: its use (`furnishRoom`), things of its own, a hall's rising rows (`tieredHall`), built in the building's frame, with what of it stops a walker and what is walked on. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { fitRoom } from 'roamwright/geometry/premises/room-fittings.js';

const building = readBuilding({
    name: 'Reading room',
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
  }),
  [room] = building.rooms,
  { floors } = buildCell(building, building.cells[0]),
  fitted = fitRoom(building, room, floors.get(room.id));
```

**Gives back:** Each of `fits` built in a frame of its own, which `matrix` lays in the building's; the prisms, boxes and lamps are in the building's frame already, as are its `seats`: `{ thing, x, y, z, yaw, desk, tipped, support? }`, `support` the drop and reach to the middle of the shoes on a stool rail or a tier (`{ drop, ahead }` in metres from the seat), `tipped` for a folding seat that is up, `y` the height one sits at and `desk` how high over the floor the board or the table before it is, 0 where there is none; `isStation` where one is not seated: on a running belt, on a mat. Where one stands at a counter or shelf is in `stands` (`standsOf`, geometry/rooms/stands.js). `missing` names what its use needs and this room has no place for.

**Made of:**

- `geometry/premises/off-walls.js`: What a plan sets down with its back to a wall stands before it and not in it: a plan tells the middle of a bench, and how far the bench reaches behind that middle is the bench's own.

## The head of a stair or a lift, a tank room or a shaft on a roof

`layRoofHouses` of `geometry/premises/roof-houses.js` ([Parts](part.md)). What stands up through the roof of a large house: the heads of its stairs and lifts, tank rooms, vents built of the wall's own stuff, with a few small panes. Told in a plan as `roof: { houses: [{ at: [12, 4], wide: 4, deep: 3, high: 3.2, panes: [2, 2] }] }` (docs/walk-in-buildings.md). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layRoofHouses } from 'roamwright/geometry/premises/roof-houses.js';

const faces = new CityFaces();
layRoofHouses(faces, [{ at: [12, 4], wide: 4, deep: 3, high: 3.2, panes: [2, 2], colour: 0xf0eee8 }], { top: 18, wall: { surface: 'render', colour: 0xd8d0c0 } });
```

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

## The largest box in a room of any outline, and its bays

`boxesOfRoom` of `geometry/premises/room-boxes.js` ([Parts](part.md)). The boxes a room is furnished in: the largest that lies within its walls, turned to its door, and then what a bay or a cut corner leaves beside it. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { boxesOfRoom, wallLessOf } from 'roamwright/geometry/premises/room-boxes.js';
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';

const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
  building = readBuilding(plan),
  [room] = building.rooms,
  { floors } = buildCell(building, building.cells[0]);
const [main, ...bays] = boxesOfRoom(building, room, floors.get(room.id));
wallLessOf(main, floors.get(room.id)); // [] here: each of its sides stands before a wall
```

**Gives back:** The largest first; the others are at least two metres each way. `yaw` turns a box's +z to the wall of the room's first door; the `doors` in its own frame.

## The light of a house's door lamps and glazed entrance on the ground by night

`glowsOutside` of `geometry/premises/glows-outside.js` ([Groups and places](place.md)). What of a house lights the ground before it by night: the lamps that stand and hang around it and in its courts, its lit eaves and the glazed fronts its doors stand in, with the lit hall behind. Read from the same data the house is built from, for the map of light on a town's ground. Worker-safe.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';

const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
  around = { things: [{ thing: 'wallGlobe', y: 2.2, places: [[4.6, 8, 0], [7.4, 8, 0]] }] };
lightStreets(cityUniforms(), { items: [], more: glowsOutside({ ...plan, around }) }); // two pools of light before the door
```

**Gives back:** In the world, `more` for `lightStreets`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## The long street of a large shopping centre, an airport's pier, a station's hall, with shops along it

`longArcade` of `geometry/premises/long-arcade.js` ([Groups and places](place.md)). A walk between shops that is too long for one room: told once, cut into stretches with nothing between them, so that only those near and in sight are drawn. Each stretch is a `shopArcade` with rows of its own, and any of its three parts may stand in a cut of the storey's own where other rooms meet the walk. Worker-safe.

```js
import { longArcade } from 'roamwright/geometry/premises/long-arcade.js';

const { walk, stretches } = longArcade({
  name: 'street', // its stretches: street1, street2
  area: [0, 8, 80, 16], // of the walk alone
  at: [40],
  walk: { floor: { surface: 'granite', colour: 0xd8cfc0 } },
  back: { deep: 8, shops: [[{ sign: 'NAR', use: 'bookshop' }], [{ sign: 'ADA', use: 'cafe' }, { sign: 'KOZA', use: 'shoeShop' }]] },
  own: { street1: { doors: [{ at: [0, 12], wide: 2.4, leaves: 2 }] } },
});
const shops = { cut: 'x', at: [40], parts: stretches.map(({ back }) => back) };
const plan = { name: 'Street', outline: [[0, 0], [0, 16], [80, 16], [80, 0]], storeys: [{ height: 6, rooms: { cut: 'z', at: [8], parts: [shops, walk] } }] };
```

**Gives back:** `walk`, all stretches as one part of a cut; of each its three parts; and where each shop is. **Shown by:** [bilkent/buildings/center.js](../../examples/bilkent/buildings/center.js).

## The main door of the house that a place is, known before the house is built

`createHouseFronts` of `geometry/premises/house-fronts.js` ([Parts](part.md)). The houses of a world one walks into, known by their plans before any of them stands: which of them a place is, and its main door. So whoever comes to a house by its address is given their spot before its door, and that spot is kept free, while the walls are still to be built. Worker-safe.

```js
import { createHouseFronts } from 'roamwright/geometry/premises/house-fronts.js';

const fronts = createHouseFronts([
  {
    ...{ name: 'store', at: [40, 10], outline: [[0, 0], [0, 8], [12, 8], [12, 0]] },
    storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8 }] } }],
  },
]);
fronts.doorOf({ x: 46, z: 14 }).z; // 18: the middle of its sill
```

**Gives back:** `houseOf`: the plan of the house a place is, by where its name stands, null for one that is none of them; `doorsOf`: the doors from the street and open courts, excluding adjoining houses. `doorOf` gives the main street entrance.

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
const { areas, flights, grades } = groundAround(plan, around); // for `layGround` and `workedHeights`
const { solids, build, things } = layAround(readBuilding(plan), around);
build(faces, panes);
```

**Gives back:** All in the plan's frame; `things` are rows as `furnishRows` takes them; the glass goes into `panes`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/ground.js](../../examples/bilkent/ground.js).

## The rails of a stair and of the floor's edge over it, in one piece round its turns

`stairRails` of `geometry/premises/stair-rails.js` ([Parts](part.md)). The rails of a building's stairs: in one piece up the flights, round each turn and on to the next storey, round the edge of the floor over them, and a hand along the wall where a wall is beside them. On a stair with `rail: { parapet: { colour: 0xb7ac93, gap: 0.25 } }` only the floor opening gets a low wall, capped in the wood of the hand. The gap in metres is measured down from the hand to the cap. No side over a drop is left without one. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { stairRails } from 'roamwright/geometry/premises/stair-rails.js';

const building = readBuilding({
  name: 'Two storeys',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [
    { height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] }, stairs: [{ area: [2, 2, 7, 4.8], up: '+x', turns: 1, rail: { parapet: { colour: 0xb7ac93 } } }] },
    { height: 3.4, rooms: { name: 'gallery' } },
  ],
});
stairRails(building).map(({ byWall, line }) => [byWall, line.length]); // each a line of its hand, for `buildStairRail` to give it bars and posts
```

**Gives back:** In the plan's frame; none of a round stair, whose strings are its rail (that of the hole over it is among `railsOf`), nor of one told without a rail.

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

## The shelves and tills of a supermarket, a hardware store, a library's stacks with boards over the aisles

`marketAisles` of `geometry/premises/market-aisles.js` ([Groups and places](place.md)). The two rules a market is laid out by: rows of long shelves with a board over each aisle, and a line of tills before them; each gives what stands there and the ways people take between. Worker-safe.

```js
import { marketAisles, tillLine } from 'roamwright/geometry/premises/market-aisles.js';

const GOODS = [
  { board: 'ÇAY  KAHVE', goods: [{ form: 'carton', wide: 0.1, high: 0.2, deep: 0.07, color: 0x9c2414 }] },
  { board: 'MAKARNA', goods: [{ form: 'bag', wide: 0.18, high: 0.26, deep: 0.08, color: 0xe0a83a }] },
];
const aisles = marketAisles({ first: 8, every: 3.1, count: 5, blocks: [8, 21], long: 10, stock: GOODS });
const tills = tillLine({ first: 8, every: 2.6, count: 5, at: 30, shut: [1, 3] });
const room = { name: 'market', things: [...aisles.things, ...tills.things], doors: [{ at: [12, 36], wide: 2.4, leaves: 2 }] };
const plan = { name: 'Market', outline: [[0, 0], [0, 36], [26, 36], [26, 0]], storeys: [{ height: 5, rooms: room }] };
const rows = [{ room: 'market', does: 'shop', share: 0.2, along: [...aisles.ways, ...tills.ways] }]; // for `peopleIndoors`
```

**Gives back:** The `things` of a room; the way down each aisle and across at the ends of the pieces; the middle of each aisle. **Shown by:** [bilkent/center/market.js](../../examples/bilkent/center/market.js).

## The shut glass door of a house nobody goes into, with its frame and its leaves

`buildShutDoor` of `geometry/premises/shut-doors.js` ([Parts](part.md)). A door that stays shut, as it is seen from outside: the sides of its hole as deep as the glass lies, a case, and leaves of glass in stiles and rails with a pull on each. `closedSquares` gives one to every shut door of its houses. Worker-safe.

```js
import { CityFaces, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { buildShutDoor } from 'roamwright/geometry/premises/shut-doors.js';

const faces = new CityFaces();
faces.place(wallFrame([0, 0], [12, 0], 0).frame);
buildShutDoor(faces, { u0: 5, u1: 6.8, v0: 0, v1: 2.2 }, { thick: 0.35, leaves: 2, look: { frame: 0xe9e7e0 } });
```

## The small things of a student residence, a hostel or a boarding house

`residenceDressing` of `geometry/premises/residence-dressing.js` ([Groups and places](place.md)). What hangs on the walls of a house where many live: curtains and radiators at every window, a plate beside each door, notices and extinguishers along the corridors.

```js
import { residenceDressing } from 'roamwright/geometry/premises/residence-dressing.js';

const style = { dressing: residenceDressing({ curtain: 0x9c2f2a, notices: ['Quiet hours\n23.00 - 07.00'] }) };
```

**Gives back:** For `style.dressing`. **Shown by:** [bilkent/dorms/inside/finishes.js](../../examples/bilkent/dorms/inside/finishes.js).

## The span across a vault or a ridge, even one turned across the shorter side

`roofSpan` of `geometry/premises/roof-span.js` ([Parts](part.md)). Which way a roof runs over four corners. Both its slopes and the ground a visitor finds on them start at the same wall.

```js
import { roofSpan } from 'roamwright/geometry/premises/roof-span.js';

const { wide } = roofSpan([[0, 0], [0, 6], [14, 6], [14, 0]], [0, 1]); // 14 metres across the ridge
```

**Gives back:** The same corners beginning with an eave, its length and the distance to the other eave.

## The switches, sockets, blinds, radiators, signs and detectors of every room of a house, without naming their places

`dressRoom` of `geometry/premises/room-dressing.js` ([Groups and places](place.md)). The small things every room of a house has and no plan tells one by one: a switch and a sign beside each door, blinds in the windows, radiators under them, sockets along the walls, what hangs under the ceiling. A house names a list of rules, `style: { dressing: 'today' }`, and each room gets them where its own doors, windows, walls and lamps are, and where nothing stands yet. A list is data: a castle has torches along its walls and curtains by its windows by the same rules. Worker-safe.

```js
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { DRESSINGS, dressRoom } from 'roamwright/geometry/premises/room-dressing.js';

const building = readBuilding({
    name: 'Reading room',
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.4, rooms: { name: 'hall', use: 'office', doors: [{ at: [6, 8], wide: 1.8 }] } }],
  }),
  [room] = building.rooms,
  within = buildCell(building, building.cells[0]).floors.get(room.id);
dressRoom(building, room, within, { rules: DRESSINGS.today }); // [{ thing: 'lightSwitch', x, y, z, yaw }, ...]
dressRoom(building, room, within, { rules: [{ thing: 'wallTorch', at: 'wall', every: 4, up: 1.6 }] });
```

**Gives back:** In the plan's frame, `y` over the room's floor, as `furnish` takes them. **Shown by:** [bilkent/library.js](../../examples/bilkent/library.js).

**In `DRESSINGS`:** `today`, `old`.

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

## The worn paths on a floor from its doors to its stairs

`walkedLines` of `geometry/premises/walked-lines.js` ([Parts](part.md)). Where most feet go on a floor: from door to door, to the foot of the stairs, down the middle of a corridor and up to what stands or hangs along its walls. For what is worn there (`wornWays`), a carpet, or a crowd's own ways. Worker-safe.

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

## To know that no roof, tree or creeper of one house comes into a room of the next

`roomsOfHouses` of `geometry/premises/houses-apart.js` ([Parts](part.md)). Which room of which house a place of the world lies in, and what of one house stands in a room of another: the roof of a wing that was told too long, a porch, a wall. Houses that lean on one another are told apart from it, for what only touches a wall is no fault. A world asks it of all its houses in its tests, and of whatever it plants or sets up. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { roomsOfHouses, strangersInRooms } from 'roamwright/geometry/premises/houses-apart.js';

const hut = (name, x, roof) => readBuilding({ name, at: [x, 0], outline: [[0, 0], [0, 8], [8, 8], [8, 0]], roof, storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [2, 0] }] } }] }),
  rooms = roomsOfHouses([hut('west', 0), hut('east', 8)]);
console.log(rooms.at(4, 4, 1).house, rooms.at(12, 4, 1).house, rooms.at(4, 20, 1)); // west east null
console.log(strangersInRooms([hut('west', 0), hut('east', 8)]).length); // 0
```

**Gives back:** `at`: the room which a place `[x, z]` of the world lies in with any height from `low` to `high`, by default that one height, at least `spare` metres (0) within its walls, over its floor and under its ceiling.

## Two houses wall to wall, with no eave of the one in the rooms of the other

`withNeighbours` of `geometry/premises/houses-beside.js` ([Parts](part.md)). Houses that stand wall to wall, each told of the others: where a neighbour goes up higher, a roof, its eaves, its gutter and the crown of a wall end at the neighbour's wall and do not come out in its rooms. A world hands all its plans over once; whoever reads one of them then knows what stands beside it. A gabled roof stands free: it is not cut. Worker-safe.

```js
import { withNeighbours } from 'roamwright/geometry/premises/houses-beside.js';

const low = { name: 'low', at: [0, 0], outline: [[0, 0], [0, 8], [8, 8], [8, 0]], roof: { kind: 'pitched' }, storeys: [{ height: 3, rooms: { name: 'room' } }] },
  high = { ...low, name: 'high', at: [8, 0], storeys: [{ height: 6, rooms: { name: 'hall' } }] };
const [first, second] = withNeighbours([low, high]);
console.log(first.beside[0].top, second.beside[0].top); // 6 3: metres over the ground floor of each
```

**Gives back:** The same, each that has others by it with `beside`, a list of `Neighbour`. **Shown by:** [bilkent/creepers.js](../../examples/bilkent/creepers.js).

## Where the lamps of a room hang, or where its ceiling is free for a thing of my own

`ceilingParts` of `geometry/premises/room-ceiling.js` ([Parts](part.md)). The ceiling of a building's room before it is built: how much of the room lies within its walls, which of its ceiling is solid, and where its lamps hang. Whoever hangs a thing of their own there (a projector, a fan, a banner) asks the same. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { ceilingParts, lampPlaces } from 'roamwright/geometry/premises/room-ceiling.js';

const building = readBuilding({
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', lamps: { every: 2, size: [1.5, 0.18] }, doors: [{ at: [6, 8], wide: 1.8 }] } }],
});
const [hall] = building.rooms,
  panels = ceilingParts(building, hall); // solid ceiling, clear of the stair and roof lights
lampPlaces(hall, panels);
// A square panel, a row of battens, or a little recessed light.
for (const size of [[0.6, 0.6], [0.16, 1.8], 0.15]) lampPlaces({ lamps: { size, every: 2 } }, panels);
```

**Gives back:** Convex pieces in the plan's frame.

## Workers that do many jobs for one large house

`askOfHouse` of `geometry/premises/held-plans.js` ([Parts](part.md)). The plans of the houses whose rooms a worker furnishes, sent to it once: a great house is read in a tenth of a second and has hundreds of rooms, and each of them is a job of its own.

```js
import { askOfHouse } from 'roamwright/geometry/premises/held-plans.js';
import { createPool } from 'roamwright/runtime/workers/pool.js';

const pool = createPool(), // whose workers do `worldJobs`
  plan = { name: 'Hut', outline: [[0, 0], [0, 4], [5, 4], [5, 0]], storeys: [{ height: 3, rooms: { name: 'room', doors: [{ at: [2.5, 0] }] } }] };
askOfHouse(pool, 'room furniture', plan, { id: 0, within: [[[0, 0], [0, 4], [5, 4], [5, 0]]] }).catch(() => null); // refused where there are no workers
```

**Gives back:** Refused where there are no workers, or the plan holds functions of its own.

## Inner parts that several share

- `geometry/premises/door-place.js`: Where along a wall a door has floor before it on both sides.
- `geometry/premises/inner-walls.js`: The walls of a room as one within sees them: where the face of each begins and ends, by its thickness and by those it meets.
- `geometry/premises/inner-windows.js`: Where the windows of a wall between two rooms stand.
- `geometry/premises/plan-walls.js`: The walls of a plan: which rooms each one parts, where its doors stand, and the fronts, the walls seen from out of doors with their windows.
- `geometry/premises/roof-seams.js`: The lines along which the slopes of a roof meet: the edges with what lies beside them, the steps between a slope and a lower one, and what is built up to such a roof, cut where it bends or steps so that a wall reaches it all along.
- `geometry/premises/set-down.js`: Sets faces that were built in a house's own frame where the house stands, in place: arrays that a worker sends need no matrix of the page's then.
- `geometry/premises/stair-well.js`: How far a stair reaches in its room: where a wall stands a little beside it, its flights and its landing go on to the wall, and so does the hole over it.
- `geometry/premises/wall-round.js`: A stretch of wall round holes that may stand anywhere in it, whole or in small fields for a light that is told by the corner.
