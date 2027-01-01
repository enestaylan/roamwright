---
title: geometry/premises, m-r
---

# geometry/premises, m-r

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/premises/` whose name begins with m to r, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A curved outside stair along a round wall, the way up behind the rows of an open-air theatre or a stand

`roundFlights` of `geometry/premises/round-flights.js` ([Parts](part.md)). A long stair that climbs round something round: behind the rows of a theatre, about a tower or a tank, along a curved quay. Straight flights of `blockFlight` follow one another on a circle with a landing at each bend. It tells the steps, the landings, the wall along its outer side and the lines of its rails; what all that is of is the caller's. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildBlock } from 'roamwright/geometry/premises/level-faces.js';
import { roundFlights } from 'roamwright/geometry/premises/round-flights.js';

const faces = new CityFaces(),
  stair = roundFlights({ radius: 12, wide: 1.6, start: 0, to: 6, flights: 2 });
for (const { points, up, cuts } of [...stair.steps, ...stair.landings, ...stair.wall({ high: 1 })]) buildBlock(faces, points, up, { cuts });
```

**Gives back:** `steps` and `landings` as blocks: `points` counter-clockwise from above, `up` their foot and top, `cuts` the sides at which the next goes on. `ends`, where each landing ends and how high it lies; `rises`, how many steps. `wall`, the blocks of a wall along the outer side, `high` over the edges of the steps, a number or by how far up one is, 0 to 1; `line`, `[x, y, z]` along the edges of all steps and over the landings, `across` metres from the middle, outward over 0. **Shown by:** [bilkent/odeon/behind.js](../../examples/bilkent/odeon/behind.js).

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

**Gives back:** A plan for `readBuilding`. **Shown by:** [bilkent/dorms/inside/singles.js](../../examples/bilkent/dorms/inside/singles.js), [bilkent/dorms/inside/sofa.js](../../examples/bilkent/dorms/inside/sofa.js).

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

## A house's round end in bays, or a front stepped by its piers, as corners for its plan and its rooms

`roundEnd` of `geometry/premises/plan-lines.js` ([Parts](part.md)). Lines of a plan that are no plain rectangle: the corners of a round end that is an arc of bays, and a front that steps out at its piers. The rooms behind take their share of the same line, so walls and rooms meet. Worker-safe.

```js
import { roundEnd, steppedLine } from 'roamwright/geometry/premises/plan-lines.js';

const end = roundEnd({ x: 0, z: 0, radius: 10, first: 0, bay: 30, bays: 6 });
end.corner(3); // [10, 0]: the fourth of its seven corners
steppedLine({ face: 0, out: 1, piers: [[4, 2]], from: 6, to: 0 }).length; // 6: its two ends and the four corners of the pier
```

**Gives back:** `corner` by its number from 0 to `bays`; `corners` those of `list` from one number to another; `middle` halfway between two of them, the next if none is told; `all` their numbers, `every` the first and each `step`th that ends with the last. **Shown by:** [bilkent/buildings/b.js](../../examples/bilkent/buildings/b.js).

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

## A panel house with grouped windows, stair lights, grilles and service towers

`panelHouse` of `geometry/premises/panel-house.js` ([Wholes](whole.md)). A panel house with grouped windows, stair lights, grilles and service towers.

```js
import { panelHouse } from 'roamwright/geometry/premises/panel-house.js';
const outline = [[0,0],[0,10],[25,10],[25,0]];
const flats = panelHouse({name:'Flats',at:[0,0],outline,parts:[outline],doors:[[12,10]],wall:{surface:'render'},levels:[3,3],cellar:2.5,window:{width:1,gap:0.1},stair:{width:1,room:'stair'}});
```

**Gives back:** Closed plan. **Shown by:** [bilkent/dorms/large.js](../../examples/bilkent/dorms/large.js).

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

**Gives back:** `rows` from the lowest up, `y` what one stands on; `entries`, the gallery's doors clear of their piers; `top` where the highest thing ends outward and the level there; `solids` for `createPrismField`. **Shown by:** [bilkent/odeon/figures.js](../../examples/bilkent/odeon/figures.js).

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

**Gives back:** From the smaller to the larger, both ends among them. **Shown by:** [bilkent/data/single-rooms.js](../../examples/bilkent/data/single-rooms.js), [bilkent/data/yurt-75.js](../../examples/bilkent/data/yurt-75.js).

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

**Gives back:** In the plan's frame: the faces of all that does not move, those of glass between rooms, and what its light is worked out from (`bakeInteriorLight`). `floors` has the floor of each of its rooms within the walls, by the room's number; `gleams`, the lamps its polished floors mirror (`floorGleams`).

**Made of:**

- `geometry/premises/partition-faces.js`: What parts two rooms and is looked through: a wall of glass between posts, with solid panels at its foot if it is told some, and a row of framed windows in a plain wall.
- `geometry/premises/stair-rail-faces.js`: A rail of a stair as faces: its round hand, the straight bars between posts under it, and its posts; a closed sheet or panes in their place; or the hand alone, on brackets along a wall.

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

**Gives back:** Each of `fits` built in a frame of its own, which `matrix` lays in the building's; the prisms, boxes and lamps are in the building's frame already, as are its `seats`: `{ thing, x, y, z, yaw, desk, tipped, support? }`, `support` the drop and reach to the middle of the shoes on a stool rail or a tier (`{ drop, ahead }` in metres from the seat), `tipped` for a folding seat that is up, `y` the height one sits at and `desk` how high over the floor the board or the table before it is, 0 where there is none; `isStation` where one is not seated: on a running belt, on a mat. Where one stands at a counter or shelf is in `stands` (`standsOf`, geometry/rooms/stands.js). A raised `stage` gives its outline and top in the building's frame. `missing` names what its use needs and this room has no place for.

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

## Where the lamps of a room hang, or where its ceiling is free for a thing of my own

`ceilingParts` of `geometry/premises/room-ceiling.js` ([Parts](part.md)). The ceiling of a building's room before it is built: how much of the room lies within its walls, which of its ceiling is solid, and where its lamps hang. Whoever hangs a thing of their own there (a projector, a fan, a banner) asks the same. Worker-safe.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { ceilingParts, lampPlaces, lampsOverRows, lightAtTables } from 'roamwright/geometry/premises/room-ceiling.js';
import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
import { fitRoom } from 'roamwright/geometry/premises/room-fittings.js';

const building = readBuilding({
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', lamps: { every: 2, size: [1.5, 0.18] }, doors: [{ at: [6, 8], wide: 1.8 }] } }],
});
const [hall] = building.rooms,
  panels = ceilingParts(building, hall); // solid ceiling, clear of the stair and roof lights
lampPlaces(hall, panels);
const { lamps, floors } = buildCell(building, building.cells[0]);
lightAtTables(lamps, panels, hall.y);
lampsOverRows(lamps, hall.y, fitRoom(building, hall, floors.get(hall.id)).solids);
// A square panel, a row of battens, or a little recessed light.
for (const size of [[0.6, 0.6], [0.16, 1.8], 0.15]) lampPlaces({ lamps: { size, every: 2 } }, panels);
```

**Gives back:** Convex pieces in the plan's frame.

## Inner parts that several share

- `geometry/premises/plan-walls.js`: The walls of a plan: which rooms each one parts, where its doors stand, and the fronts, the walls seen from out of doors with their windows.
- `geometry/premises/roof-seams.js`: The lines along which the slopes of a roof meet: the edges with what lies beside them, the steps between a slope and a lower one, and what is built up to such a roof, cut where it bends or steps so that a wall reaches it all along.
