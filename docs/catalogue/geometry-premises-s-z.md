---
title: geometry/premises, s-z
---

# geometry/premises, s-z

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/premises/` whose name begins with s to z, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A closed house with recessed bays, glazed doors and signs, on sloping ground

`baysOf` of `geometry/premises/shell-plan.js` ([Wholes](whole.md)). A closed house with recessed bays, glazed doors and signs, on sloping ground.

```js
import { shellPlan, baysOf } from 'roamwright/geometry/premises/shell-plan.js';
const plan = shellPlan({ name: 'Inn', at: [0,0], outline: [[0,0],[0,8],[12,8],[12,0]], bays: baysOf(1,[['entry',4,8,1]]), looks: {entry: {windows:null}}, doors: [[6,7]], storeys:[{height:3.5}] });
```

**Gives back:** As `shellPlan` takes them. **Shown by:** [bilkent/dorms/large.js](../../examples/bilkent/dorms/large.js), [bilkent/dorms/new.js](../../examples/bilkent/dorms/new.js).

## A garden wall with a gate, a screen of stone with square openings, a loggia's back wall

`thickWall` of `geometry/premises/thick-wall.js` ([Parts](part.md)). A wall that stands free with holes one sees through and doors one goes through: both its faces, its top, its ends and the sides of its holes, and what of it bars the way. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { thickWall } from 'roamwright/geometry/premises/thick-wall.js';

const faces = new CityFaces().use(SURFACE.stone, [0.6, 0.55, 0.45], 0.4),
  solids = thickWall(faces, { from: [0, 0], to: [12, 0], up: [0, 6], thick: 0.6, through: 1.2, holes: [{ u0: 2, u1: 4, v0: 0, v1: 2.4 }, { u0: 6, u1: 7.5, v0: 3, v1: 4.2 }] });
```

**Gives back:** For `createPrismField`. **Shown by:** [bilkent/odeon/mason.js](../../examples/bilkent/odeon/mason.js).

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

## A row of houses with staggered windows and stepped approaches

`steppedHouses` of `geometry/premises/stepped-houses.js` ([Groups and places](place.md)). A row of houses with staggered windows and stepped approaches.

```js
import { steppedHouses } from 'roamwright/geometry/premises/stepped-houses.js';
const row = steppedHouses({
  outline: [[0,0],[0,6],[10,6],[10,0]], levels: [3,3], window: {width:0.8}, piers: {out:0.1},
  doors: [[5,0]], sign: {place:[5,-0.15,Math.PI], y:2.6, high:0.25}, way: {from:[5,0], width:3, surface:'flags'},
}, [
  {name:'Low', number:1, at:[0,0], y:2, out:-7},
  {name:'High', number:2, at:[10,0], y:2.45, out:-7, way:{from:[5,-3]},
    around:{flights:[{from:[5,-3], to:[5,-2], y0:-0.45, y1:0, width:3, steps:3}]}},
]);
```

**Gives back:** Closed houses in row order. **Shown by:** [bilkent/dorms/pairs.js](../../examples/bilkent/dorms/pairs.js), [bilkent/dorms/row.js](../../examples/bilkent/dorms/row.js).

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

## A slab house with offset windows, slit panels and glass stair towers

`slabHouse` of `geometry/premises/slab-house.js` ([Wholes](whole.md)). A slab house with offset windows, slit panels and glass stair towers.

```js
import { slabHouse } from 'roamwright/geometry/premises/slab-house.js';
const tower = slabHouse({name:'Tower',at:[0,0],outline:[[0,0],[0,15],[20,15],[20,0]],doors:[[8,15]],storeys:8,first:4,each:3,cellar:3,wall:{surface:'render'},window:{head:2.5},stair:{windows:{band:true}}});
```

**Gives back:** Closed plan. **Shown by:** [bilkent/dorms/new.js](../../examples/bilkent/dorms/new.js).

## A wall corner without a sharp edge, a worn edge of plaster

`layBead` of `geometry/premises/soft-corners.js` ([Parts](part.md)). Where two walls meet and stand out into a room their edge is rounded, as plaster is by hand and by the years: a narrow bead shaded as one curve, and the same round the edge of a window's opening. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { layBead } from 'roamwright/geometry/premises/soft-corners.js';

const faces = new CityFaces();
faces.use(SURFACE.paint, [0.8, 0.8, 0.76], 0.2, 0);
layBead(faces, { at: [4, 2], looks: [[0, 1], [1, 0]], up: [0, 3] }); // of two walls that look along z and along x
```

## Houses in two halves half a storey apart, as a slope takes them

`splitHouses` of `geometry/premises/split-houses.js` ([Groups and places](place.md)). Houses on a slope whose two halves stand half a storey apart, a stair between them: each half has its own windows, all at one height over its floors, and the lower half bears the number.

```js
import { splitHouses } from 'roamwright/geometry/premises/split-houses.js';
const halves = [
  { outline: [[0, 0], [0, 6], [8, 6], [8, 0]], door: [6.5, 6], windows: [{ near: [3, 6], at: [3], width: 2, panes: [2, 1] }] },
  { outline: [[7.9, 0], [7.9, 5.9], [16, 5.9], [16, 0]], door: [9, 5.9], windows: [{ near: [16, 3], at: [3] }] },
]; // prettier-ignore
const row = splitHouses(
  { halves, up: 1.4, levels: [2.9, 2.8, 2.8], window: { sill: 0.95, head: 2.1, width: 1.6 }, entry: { wide: 1.5, high: 2.2 } },
  [{ name: 'House 4', number: 4, at: [0, 0], turn: 0, y: 2 }],
);
```

**Gives back:** Closed houses, two for each row, the lower half first. **Shown by:** [bilkent/dorms/pairs.js](../../examples/bilkent/dorms/pairs.js).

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

## Security cameras, bulkhead lamps, wifi boxes, alarm boxes and meter boxes on the walls of a house

`layWallService` of `geometry/premises/wall-services.js` ([Parts](part.md)). The small things on the outer walls of a house of today: a camera under its dark dome, the lamp over a side door, the box of a wireless network, the alarm's, the meters' beside a door. They go into the faces of the wall, so that they cost no draw of their own, and the lamp and the alarm's light burn by night. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layWallService } from 'roamwright/geometry/premises/wall-services.js';

const faces = new CityFaces(); // its frame stands at the foot of the wall and looks out of it
layWallService(faces, 'doorLamp', [0, 2.6]);
layWallService(faces, 'camera', [0.9, 2.9]);
```

## Stepped paving in an open court with level walks beside it

`sunkenCourt` of `geometry/premises/sunken-court.js` ([Parts](part.md)). A court with a lower square and steps returning round its corners. The walks round it stay at the sills of the doors. The flights are those of the open ground, but here they stand over a hole in the land, so their treads are floors too.

```js
import { sunkenCourt } from 'roamwright/geometry/premises/sunken-court.js';

const yard = sunkenCourt({ area: [1, 1, 11, 9], depth: 0.36, steps: 3 });
yard.flights.length; // 4
```

**Gives back:** Data in the plan's frame, fit for a worker.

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

## The rails of a stair and of the floor's edge over it, in one piece round its turns

`stairRails` of `geometry/premises/stair-rails.js` ([Parts](part.md)). The rails of a building's stairs: in one piece up the flights, round each turn and on to the next storey, round the edge of the floor over them, and a hand along the wall where a wall is beside them. Only the hand turns round the landing. Each row of straight bars ends at its last post. On a stair with `rail: { parapet: { colour: 0xb7ac93, gap: 0.25 } }` only the floor opening gets a low wall, capped in the wood of the hand. The gap in metres is measured down from the hand to the cap. No side over a drop is left without one. Worker-safe.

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

## The shut glass door of a house nobody goes into, with its frame and its leaves

`buildShutDoor` of `geometry/premises/shut-doors.js` ([Parts](part.md)). A door that stays shut, as it is seen from outside: the sides of its hole as deep as the glass lies, a case, and leaves of glass in stiles and rails with a pull on each. `closedSquares` gives one to every shut door of its houses. Worker-safe.

```js
import { CityFaces, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { buildShutDoor } from 'roamwright/geometry/premises/shut-doors.js';

const faces = new CityFaces();
faces.place(wallFrame([0, 0], [12, 0], 0).frame);
buildShutDoor(faces, { u0: 5, u1: 6.8, v0: 0, v1: 2.2 }, { thick: 0.35, leaves: 2, look: { frame: 0xe9e7e0 } });
```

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

## Inner parts that several share

- `geometry/premises/set-down.js`: Sets faces that were built in a house's own frame where the house stands, in place: arrays that a worker sends need no matrix of the page's then.
- `geometry/premises/stair-well.js`: How far a stair reaches in its room: where a wall stands a little beside it, its flights and its landing go on to the wall, and so does the hole over it.
- `geometry/premises/wall-round.js`: A stretch of wall round holes that may stand anywhere in it, whole or in small fields for a light that is told by the corner.
