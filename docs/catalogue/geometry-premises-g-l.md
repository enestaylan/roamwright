---
title: geometry/premises, g-l
---

# geometry/premises, g-l

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/premises/` whose name begins with g to l, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## A floor, a flat roof or a balcony of any outline, with a railing along its edge

`joinRails` of `geometry/premises/level-faces.js` ([Parts](part.md)). Level things of any outline: a piece of floor or roof seen from above or below, a block with its sides, and the rail along an edge. Worker-safe.

```js
import { joinRails } from 'roamwright/geometry/premises/level-faces.js';

const rails = joinRails([{ from: [0, 0], to: [4, 0], y: 3 }, { from: [4, 0], to: [4, 3], y: 3 }]);
```

**Gives back:** `line`, `y`. **Shown by:** [bilkent/odeon/mason.js](../../examples/bilkent/odeon/mason.js).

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

## Raised rows set into a room, with floor up to its walls and a free way from each door

`placeHall` of `geometry/premises/hall-in-room.js` ([Parts](part.md)). Where a hall of rising rows stands in a room of a plan: how many rows, how its floor goes on to the room's walls and round its doors, and what of it one stands on. Worker-safe.

```js
import { placeHall, wordsOfHall } from 'roamwright/geometry/premises/hall-in-room.js';

const frame = { x: 6, y: 0, z: 8, yaw: 0, wide: 12, deep: 16 },
  within = [[[0, 0], [0, 16], [12, 16], [12, 0]]],
  { at, begins, box } = placeHall({ rows: 9 }, frame, within),
  words = wordsOfHall({ rows: 9 }, box, begins);
```

**Gives back:** Its place, the first row's front in its own frame, and `[x0, x1, z0, z1]` of the room there.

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

- `geometry/premises/inner-walls.js`: The walls of a room as one within sees them: where the face of each begins and ends, by its thickness and by those it meets.
- `geometry/premises/inner-windows.js`: Where the windows of a wall between two rooms stand.
