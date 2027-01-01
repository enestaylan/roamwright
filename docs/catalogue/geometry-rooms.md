---
title: geometry/rooms
---

# geometry/rooms

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/rooms/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bedroom that somebody lives in, each its own: a residence, a hotel for long stays, a flat, a barracks

`belongings` of `geometry/rooms/belongings.js` ([Groups and places](place.md)). What one who lives in a bedroom has there, by a seed: how full the shelf is, a lamp and a laptop on the desk, prints or small lights over the bed, shoes before it, a soft toy on it, a box on the wardrobe, a rack of clothes to dry. Nobody has all of it, and no two have the same.

```js
import { belongings } from 'roamwright/geometry/rooms/belongings.js';

const hers = belongings({ seed: 7, left: 2, over: () => ({ against: 'left', along: 0.8 }) });
const room = [{ thing: 'bed', against: 'left', along: 0.8, ...hers.bed }, ...hers.walls];
```

**Gives back:** How `full` a `boxShelf` is; words for the row of the bed (`bears`, `down`); what the desk and the wardrobe bear; rows for the wall over the bed; and what stands on the floor, `along` a wall from the window (1) to the door (0), for the caller to say by which wall; the rack `isByWindow`; and what a `rug` is told, for the middle of the room.

## A board game on a table, with its pieces, or spilled on the floor

`buildGameBoard` of `geometry/rooms/board-game.js` ([Wholes](whole.md)). A game played on the ground or a table top: a long wooden board with two rows of hollows, the small pieces lying in them, and the same pieces spilled. Metres, the foot of the board and the ground under the pieces at the origin. Worker-safe.

```js
import { buildGameBoard, buildSpilledPieces } from 'roamwright/geometry/rooms/board-game.js';

buildGameBoard(into, { hollows: 6 });
buildSpilledPieces(into, { pieces: 12 });
```

## A cabin or a hold inside a ship, with ribs, a ladder, cargo and stern windows

`createRoomShipboard` of `geometry/rooms/room-shipboard.js` ([Groups and places](place.md)). What makes a room the inside of a ship: the ribs of the hull and the knees that carry the deck over them, the ladder up to a hatch, cargo stowed in the hold, windows across the stern and round portlights in the side. Each is laid in a room's frame (`startRoom` of `room-frame.js`), the hull running along z with its stern at the greater z. They stand apart from the room kit, so that only a room aboard loads them.

```js
import { createRoomShipboard } from 'roamwright/geometry/rooms/room-shipboard.js';

const { hullRibs } = createRoomShipboard();
hullRibs(room, { half: 2.6, from: -5, to: 5, ceiling: 2.1 });
```

**Gives back:** `hullRibs(room, { half, from, to, ceiling, step, tone })`: the ribs of both sides with their deck beams. `hatchLadder(room, x, z, ceiling, { tone, coaming, grating })`: a steep ladder and the hatch over it. `cargoStack(room, x, z, { crates, barrels, bales, yaw, tone, cloth, cord })`: stowed goods. `sternWindows(room, z, xs, { y, width, height, frame, glass, weight })`: a row of windows that let the day in. `portlight(room, x, y, z, { side, rim, glass, weight })`: one round window in the side.

## A cafe's terrace, a canteen or a garden with tables and chairs that somebody has sat at

`cafeTables` of `geometry/rooms/cafe-tables.js` ([Parts](part.md)). The tables of a coffee house set out: chairs round each, not one as straight as the next and here and there one short, and on some of them what people left. As rows of things, for a room's `things`, for what stands `around` a house, or for `furnishRows`.

```js
import { cafeTables, tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';

const things = cafeTables({ places: [[2, 1], [4.4, 1.3]], paints: [0xc8452f, 0x3f7f8c], bears: [['teaGlass', 2], ['laptop', 0.5]], seed: 3 });
const oneByOne = tableWithChairs([2, 1], { wide: 1.2, deep: 0.7, turn: 0.3, table: { thing: 'slatTable' }, chair: { thing: 'wovenChair' } }); // where the plan has each
```

**Gives back:** Rows of things. **Shown by:** [bilkent/ankuva/dining.js](../../examples/bilkent/ankuva/dining.js), [bilkent/ankuva/outside.js](../../examples/bilkent/ankuva/outside.js).

## A cave one walks into through a split in the rock, standing out of a hillside

`cleftCavern` of `geometry/rooms/cleft-cavern.js` ([Parts](part.md)). A cave that stands out of the foot of a hill or a cliff and is walked into through a split in its rock, taller than it is wide. It is one closed body: an outer skin, broken and stepped in ledges, whose back runs on into the hill; an inner skin, a rounded vault; and the ragged sides of the split that join the two. Both skins share one grid, so the split is the same cells left out of each and its sides meet them exactly. The split looks to +z. Plain arrays, the same on a page and in a worker.

```js
import { GeometryBuilder } from 'roamwright';
import { cleftCavern, layCavernSkin } from 'roamwright/geometry/rooms/cleft-cavern.js';

const rock = new GeometryBuilder(),
  cave = cleftCavern({ x: -3, z: -20, wide: 8, deep: 9, high: 4, floorAt: () => 0 });
for (const skin of [cave.outside, cave.sides, cave.inside, cave.floor]) layCavernSkin(rock, skin, () => [0.09, 0.06, 0.04]);
console.log(cave.solids.length, cave.roofAt(-3, -20)); // circles that bar the way, open at the split; metres of room over its middle
```

**Gives back:** Its skins; `base`, the ground's height at its middle; the circles that bar the way round it, open at the split; and how high its vault is over the floor at a place, or null where there is none.

## A cellar, a tomb or a cell of rough-hewn stone with an arch

`createRoomStonework` of `geometry/rooms/room-stonework.js` ([Parts](part.md)). Heavy stone cut by hand inside a room: rough-hewn sheets for its walls, floors and roofs, walls of great blocks with a round-headed arch through them, plates with worn signs etched in them, and heaps of dust and rubble. Each builds into a room started with `startRoom`, in its frame. It stands apart from the room kit, so that only a room that wants it loads it.

```js
import { createRoomStonework } from 'roamwright/geometry/rooms/room-stonework.js';

const { archedWall, dustHeap } = createRoomStonework({ stone: 0xc8b090 });
archedWall(room, { x: 0, z: 0, yaw: 0, width: 2, height: 3, past: 3, top: 4.5, thick: 0.6 });
dustHeap(room, { x: 1, z: 1, r: 0.8, high: 0.3, seed: 4 });
```

**Gives back:** `stoneTone(x, y, z, dust, gain)`: the stone's linear colour at a point. `stoneSheet(room, across, up, at, options)`: a rough sheet through the points `at` gives. `archedWall(room, wall)`: a wall of blocks with an arch. `etchedPlate(room, plate)`: a smoothed plate with signs in it. `dustHeap(room, heap)`: a low mound.

## A clean room with a gowning room, a wet laboratory, a physics laboratory for a class or an office kitchenette

`researchFittings` of `geometry/rooms/research-uses.js` ([Groups and places](place.md)). Rooms in a research building, as lists for `furnishRoom`. A gowning room has a change of clothes and a place for shoes. In the clean room, inspection takes the middle and the cabinets stand along the walls. The wet laboratory keeps the gas cylinders at a wall too. In the physics laboratory a class sits at benches in rows, facing the board, with the instruments in glazed cupboards along the walls. The kitchenette is for the break between shifts.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
import { RESEARCH, researchFittings } from 'roamwright/geometry/rooms/research-uses.js';

const room = startRoom('inspection', { x: 0, z: 0 });
furnishRoom(room, 'cleanRoom', { wide: 8, deep: 6, doors: [[0, 3]] });
const benches = RESEARCH.wetLab.filter(row => row.thing !== 'gasBottle');
const style = { dressing: researchFittings({ every: 2 }) };
console.log(benches.length, style.dressing.length);
```

**Gives back:** Rules for the room dressing. **Shown by:** [bilkent/buildings/sn-sl.js](../../examples/bilkent/buildings/sn-sl.js).

## A hall or a cave hewn out of columns of rock

`hewnHall` of `geometry/rooms/hewn-hall.js` ([Parts](part.md)). A hall hewn out of rock that stands in columns: wherever `openAt` says there is room over the floor the columns are cut away, their ends broken overhead and worn level underfoot. `createRoomHewn` cuts a passage out of plain rock instead.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { hewnHall } from 'roamwright/geometry/rooms/hewn-hall.js';

const room = startRoom('vault', { x: 0, z: 0 });
// a vault 12 m across and 8 m high, 30 m long
const openAt = (x, z) => (Math.abs(x) < 6 && Math.abs(z) < 15 ? 8 * (1 - 0.5 * (x / 6) ** 2) : 0);
hewnHall(room, { openAt, area: { x0: -9, x1: 9, z0: -18, z1: 18 }, roof: 11, rock: 0x4a4c52 });
```

**Gives back:** How many triangles of it are seen, and so kept.

## A lecture hall, a cinema or a theatre: rising rows of seats, a stage and what stands on it

`tieredHall` of `geometry/rooms/tiered-hall.js` ([Groups and places](place.md)). A hall whose seats rise in rows before a stage: a lecture hall with desks and sliding boards, a cinema or a theatre with stuffed seats round its front, a council's or a court's. Whoever speaks stands at +z of the first row; the rows climb away to -z.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { tieredHall } from 'roamwright/geometry/rooms/tiered-hall.js';

const room = startRoom('hall', { x: 0, z: 0 });
const { heightAt, seats } = tieredHall(room, { wide: 12, rows: 11, rise: 0.3 }); // 11 rows with desks, and two pairs of boards
tieredHall(room, { kind: 'auditorium', wide: 14, rows: 12, radius: 14, stage: { high: 0.9, deep: 6 }, boards: null }); // a theatre
```

**Gives back:** In the room's own metres: the floor's height, that of the rows alone, the pieces of floor from there to the walls, how high over the ground it is open underneath (0 where it is solid), the seats, where whoever speaks stands, the foot of the wall behind them, where `hangBoards` hangs what is written on, the stage with its front edge at `z` and centre across at `x`, and `back`, how far behind the first row's front the last one ends.

## A palace's or a fort's gate barred from inside, whole or battered

`barredGate` of `geometry/rooms/barred-gate.js` ([Parts](part.md)). A gateway under a round arch, shut from inside: its two leaves of heavy planks, one leaning in on a broken hinge, a bar across them in iron brackets, boards nailed over the worst of the splits, planks closing the arch over them and the arch's stones round it. It is the fill of a wall's opening as high as the arch's crown.

```js
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { barredGate } from 'roamwright/geometry/rooms/barred-gate.js';

const { startRoom, shell } = createRoomKit(),
  wide = 3.2,
  spring = 3.4;
shell(startRoom('gatehouse', { x: 0, z: 0 }), {
  high: 8,
  look: { of: 'stone' },
  walls: [{ from: [-4, -4], to: [4, -4], gaps: [{ at: 4, wide, high: spring + wide / 2, fill: barredGate({ spring, battered: 0.3 }) }] }],
});
```

**Gives back:** The fill, for `wallRun` or a row of `shell`.

## A poor room that has been searched, its chest thrown open and its door kicked in

`createRoomRansacked` of `geometry/rooms/room-ransacked.js` ([Groups and places](place.md)). What is left of a poor household's room once it has been searched: a pallet slit and its straw spilled, the blanket dragged off, the chest thrown open and its clothes pulled out, the table or its stool knocked over, a jug broken, a cloak still on its peg; and a door kicked from its hinges that lies on the boards. For a sacked town, a raid, a flight. It stands apart from the room kit, so that only a room that was searched loads it.

```js
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { createRoomRansacked } from 'roamwright/geometry/rooms/room-ransacked.js';

const { fallenDoor } = createRoomRansacked({ kit: createRoomKit() });
fallenDoor(room, 0, 1);
```

**Gives back:** `fallenDoor`, `searchedHousehold`.

## A restaurant or a bar laid out as I remember it, not in even rows

`fromFront` of `geometry/rooms/dining-sets.js` ([Parts](part.md)). The sets of a dining room, told as one sees them on the way in: a bar with its stools, a bench along a wall with tables before it, tables with their chairs, a row of lamps. Each gives rows of things in the room's own measure, metres from the left and metres in from the open front; `fromFront` lays them all in the plan, whichever way the room looks.

```js
import { barLine, fromFront, lampRow, tables, wallBench } from 'roamwright/geometry/rooms/dining-sets.js';

const things = fromFront({ area: [0, 0, 12, 14], towards: '-z' }, [
  ...barLine({ at: [6, 12], long: 6, stools: { thing: 'highStool', high: 0.76 }, rack: { y: 4, drop: 1.9 } }),
  ...wallBench({ at: [0.4, 6], turn: Math.PI / 2, long: 6, bench: { cloth: 0x6b4426 } }),
  ...tables({ places: [[6, 4], [8.5, 4.2]], wide: 1.2, deep: 0.8, chairs: 4, chair: { thing: 'paddedChair', cloth: 0x5a6a4a } }),
  ...lampRow({ from: [3.5, 12], to: [8.5, 12], y: 4, lamp: { thing: 'shadeLamp', wide: 0.3, drop: 1.6 } }),
]);
const room = { name: 'dining', things, towards: '-z' }; // a room of a plan, x from 0 to 12 and z from 0 to 14, open at z = 14
```

**Gives back:** The same rows with their places in the plan, `[x, z, yaw]`. **Shown by:** [bilkent/center/dining-station.js](../../examples/bilkent/center/dining-station.js), [bilkent/center/dining.js](../../examples/bilkent/center/dining.js).

## A restaurant that is its own, with its cooks in sight, and not one more room of even tables

`buttonedChair` of `geometry/rooms/dining-rooms.js` ([Groups and places](place.md)). A whole restaurant told as itself: its rows laid in from its front with whoever serves there, the kitchen one sees the cooks by behind a hatch, seats about a round counter, and tiles let into its floor.

```js
import { buttonedChair, diningRoom, kitchenBehind, seatsRound } from 'roamwright/geometry/rooms/dining-rooms.js';
import { tables } from 'roamwright/geometry/rooms/dining-sets.js';

const grill = { at: [4, 6], turn: 0.9 };
const { room, staff } = diningRoom({ area: [0, 0, 12, 20], towards: '-z', staff: [4, 6] }, [
  { thing: 'canopyKitchen', radius: 2.2, arc: 4, places: [[...grill.at, grill.turn]] },
  ...seatsRound({ ...grill, radius: 2.2, arc: 2.3, many: 8, seat: { thing: 'highStool' } }),
  ...tables({ places: [[9, 3], [9, 7]], chairs: 4, chair: buttonedChair(0x66672c) }),
  ...kitchenBehind({ at: 15, wide: 11.8, high: 4 }),
]);
const plan = { name: 'grill', towards: '-z', ...room }; // a room of a plan; `staff` is `[x, z, yaw]` in it
```

**Gives back:** A thing without its places. **Shown by:** [bilkent/center/dining-kit.js](../../examples/bilkent/center/dining-kit.js), [bilkent/center/dining-station.js](../../examples/bilkent/center/dining-station.js).

## A room furnished by its use, in a style of my own: a study, a tavern, an office, a class, a waiting room, a canteen, a large kitchen, a laboratory, a shop of a mall

`furnishRoom` of `geometry/rooms/room-uses.js` ([Groups and places](place.md)). A room furnished by its use: a study, a bedchamber, a hall to eat in. A use is a list of what stands in such a room and where, and a style is told to all of it at once. A world gives a use of its own as a list like these, with its own kinds in it.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';

const room = startRoom('hall', { x: 0, z: 0 });
furnishRoom(room, 'diningHall', { wide: 6, deep: 5, style: { wood: 0x5a4030 } });
```

**Gives back:** What stands where, where in the world a flame burns, `[x, y, z]`, for the page's lamps; and `beyond`, what a bay is to leave free (its `taken`): the places before what hangs on the wall behind it; and `missing`, what the use needs (`needed`) and found no place here. **Shown by:** [bilkent/buildings/sn-sl.js](../../examples/bilkent/buildings/sn-sl.js), [bilkent/data/engineering-rooms.js](../../examples/bilkent/data/engineering-rooms.js).

**Made of:**

- `geometry/rooms/atelier-uses.js`: Rooms where things are drawn, painted, built, thrown, printed, woven, sewn and photographed: the studios and workshops of a school of art, design and architecture.
- `geometry/rooms/gathering-uses.js`: Rooms where people wait, train, change, look at pictures, meet, buy, eat in passing and pray: a corridor of a school, a gallery, a gym, a changing room, a shop, a bookshop, a café, a porch for shoes.
- `geometry/rooms/premises-uses.js`: Rooms where many are fed, meet, measure and speak to those far away: a dining hall, the room its food is given out in, a large kitchen with its scullery, a room to meet in, a laboratory of electronics, a shop of machines, a studio, a washroom.

## A room indoors with walls, a floor, a ceiling, lamps and furniture

`createRoomKit` of `geometry/rooms/room-kit.js` ([Groups and places](place.md)). The room kit: interiors built as spaces of their own from a description in code (a room's size, its walls and their openings, its floors and ceilings, beams, hearths, lamps, stairs and arcades, placed by name) and a seed. A room is started with `startRoom`, laid out with the kit's builders in its own frame, and finished with `finishRoom` (rendering/rooms/room-space.js), which meshes it with its light baked in. The kit holds no world: a world makes one with its unit shapes, its seeded hash and a hook for the light sites its flames and hearths make.

```js
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';

const { startRoom, shell } = createRoomKit(),
  cellar = startRoom('cellar', { x: 0, z: 0 });
shell(cellar, {
  high: 2.4,
  walls: [
    { from: [-3, -2], to: [3, -2] },
    { from: [3, -2], to: [3, 2] },
    { from: [3, 2], to: [-3, 2], gaps: [{ at: 1.5, wide: 1, high: 2, door: { open: 0.4 } }] },
    { from: [-3, 2], to: [-3, -2] },
  ],
  floors: [{ x: [-3, 3], z: [-2, 2] }],
  ceilings: [{ x: [-3, 3], z: [-2, 2] }],
});
```

**Gives back:** Every builder of a room, flat: the frame (`startRoom`, `put`, `shape`, `panel`, `bar`, `barRound`, `occludeRoom`, `topRoom`, `wallFrame`, `onWall`, `wallBox`, `turn`), its surfaces (`boards`, `tiles`, `wallRun`, `wainscot`, `posts`, `beamedCeiling`, `plainCeiling`, `cofferedCeiling`, `slabFacing`, `slabWall`, `wallLedge`, `wallTiles`), its openings' fills (`glazed`, `doorLeaf`), all of these at once from rows of data (`shell`), its lights (`lamp`, `flame`, `candleLedge`, `hearth`, `plainHearth`), its dome (`dome`, `ceilingRound`), stairs (`stairFlight`, `stairBalustrade`, `stairSkirt`, `levelRail`, `flightHeight`, `spiralStair`), passages cut through rock (`hewnPassage`, `passageAt`), an arcade (`arcade`, `pointedArch`, `lattice`), and what people leave about them (`coverlet`, `cards`, `laidCrossbow`). Its furniture is the engine's things by name: `furnish` of `furnish.js`.

**Made of:**

- `geometry/rooms/room-arcade.js`: An arcade down a hall: columns of stone (a base, a polished shaft, a carved capital) carrying pointed arches of voussoirs, piers over the capitals up to the floor of a gallery behind, and over each arch the gallery's wall with an opening screened by a lattice of turned wood.
- `geometry/rooms/room-belongings.js`: What people leave about them in a room: the cover drawn up over one who lies in bed, the cards of a game and a crossbow laid on a table.
- `geometry/rooms/room-dome.js`: A dome seen from under it, and the flat ceiling round its drum: coffered panels between ribs that stand proud of them, round- headed windows of glass in the drum, and an open eye at the crown under a glazed lantern.
- `geometry/rooms/room-hearth.js`: A hearth against a room's wall: a chimney breast of stone up to the ceiling, its firebox with a sooted back and cheeks, a lintel and a mantel shelf, a hearthstone, and a fire of logs on iron dogs that lights the room (an emitter of its baked light and a fire site), with the box under the mantel its smoke is held in.
- `geometry/rooms/room-openings.js`: What fills an opening in a room's wall (`wallRun`'s holes): a window of leaded panes in a timber frame, and a door of oak planks, one leaf or a pair, shut in its frame or standing open into the room.
- `geometry/rooms/room-stairs.js`: Stairs inside a room: a straight flight of treads and risers with the balustrade of its open side (stringer, balusters, handrail and newel posts) and the boards that shut in what is under it, and a stair that winds round a newel up a shaft, its steps wedges of stone from the newel to the walls.
- `geometry/rooms/room-surfaces.js`: The shell of a room: floors of boards or tiles, walls with their openings cut in them, wainscots and posts against them, and ceilings of beams or plaster.

## A room or a hallway that was fought over: a barricaded door, splinters, blood soaked into the boards

`barricade` of `geometry/rooms/room-wreck.js` ([Groups and places](place.md)). What a fight leaves in a house: a door barred with whatever came to hand, splintered boards over the floor, and blood soaked into it.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { barricade, soakedStains, splinters } from 'roamwright/geometry/rooms/room-wreck.js';

const room = startRoom('hallway', { x: 0, z: 0 });
barricade(room, { x: -4, yaw: Math.PI / 2, wide: 2.6 });
splinters(room, { x: [-3, 3], z: [-1, 1], count: 14 });
soakedStains(room, { x: [-2, 2], z: [-1, 1], count: 5 });
```

## A room's walls, windows, doors, panelling, floor, ceiling and hearth, told as rows of data

`createRoomShell` of `geometry/rooms/room-shell.js` ([Groups and places](place.md)). The shell of a room from rows of data: its floors, its walls with their windows and doors, panelling and posts, its ceilings, and its hearth with what is on the mantel. A room of any plan is told once, as values, and the kit's builders lay it.

```js
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { createRoomShell } from 'roamwright/geometry/rooms/room-shell.js';

const kit = createRoomKit(),
  { shell } = createRoomShell(kit), // the kit has it too, as kit.shell
  room = kit.startRoom('study', { x: 0, z: 0 });
shell(room, {
  high: 3,
  look: { tone: 0xb9aa8c },
  walls: [
    { from: [-3, -2], to: [3, -2], panels: { high: 1 } },
    { from: [3, -2], to: [3, 2], gaps: [{ at: 2, wide: 1.2, high: 1.4, sill: 0.9, window: { panes: [3, 4] } }] },
    { from: [3, 2], to: [-3, 2], gaps: [{ at: 1.5, wide: 1, high: 2.1, door: { open: 0.4 } }] },
    { from: [-3, 2], to: [-3, -2] },
  ],
  floors: [{ x: [-3, 3], z: [-2, 2] }],
  ceilings: [{ x: [-3, 3], z: [-2, 2], beams: { every: 1.1 } }],
  hearth: { wall: 0, at: 3, wide: 2, mantel: [{ thing: 'candlestick', x: -0.7, burns: true }, { thing: 'jug', x: 0.6 }] },
});
```

**Gives back:** `shell`.

## A round room: a tower's chamber, a cave, a well house

`roundWalls` of `geometry/rooms/room-round.js` ([Groups and places](place.md)). Round rooms made of straight walls: a tower's chamber, a cave, a well house. The ring is planned here and each wall is run by the room kit (`wallRun` of geometry/rooms/room-surfaces.js) or by whatever else builds a wall between two corners. Worker-safe.

```js
import { roundWalls } from 'roamwright/geometry/rooms/room-round.js';

const walls = roundWalls({ x: 0, z: 0, radius: 4 }, [{ i: 3, w: 1.1, h: 2.1, sill: 0 }]); // a door in the fourth wall
walls[3]; // `from`, `to` and `holes`, for whatever builds a wall between two corners
```

**Gives back:** Its walls in order.

## A row of shops of which each is itself, told by what it sells and its colours

`clothesHouse` of `geometry/rooms/shop-fitouts.js` ([Groups and places](place.md)). Whole shops told by a few words each: one that sells clothes, one of shelves to walk between (a chemist's, toys, things for the house), one of counters and tables (telephones, watches, spectacles, chocolate) and one that shows rooms as at home. A shop's own colours, goods, names and furniture make it itself; the sets are those of `shop-sets.js`. Rows come in the room's own measure and `fromFront` lays them in the plan.

```js
import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';
import { clothesHouse, shelfHouse } from 'roamwright/geometry/rooms/shop-fitouts.js';

const NAVY = [0x31405a, 0x5f7ea6, 0xe2dfd6];
const jeans = clothesHouse({ wide: 12, deep: 11, colors: NAVY, wears: [{ coat: NAVY[1], legs: NAVY[0] }], desk: { name: 'INDIGO' } });
const chemist = shelfHouse({ wide: 8, deep: 11, stock: ['boxes', 'bottles'], head: { names: ['SKIN', 'HAIR'], lit: 0xe0405a } });
const rooms = [
  { name: 'jeans', towards: '-z', things: fromFront({ area: [0, 0, 12, 11], towards: '-z' }, jeans) }, // open at z = 11
  { name: 'chemist', towards: '-z', things: fromFront({ area: [12, 0, 20, 11], towards: '-z' }, chemist) },
];
```

**Gives back:** Rows for `fromFront`. **Shown by:** [bilkent/center/fashion-house.js](../../examples/bilkent/center/fashion-house.js), [bilkent/center/shop-rooms-north.js](../../examples/bilkent/center/shop-rooms-north.js).

## A shimmering veil in an arch, to step through

`portalVeilArrays` of `geometry/rooms/portal-veil.js` ([Parts](part.md)). Pure typed-array geometry of a gateway's veil (`portalVeilArrays`): a flat round-headed arch, the shape of the opening between two jambs under a semicircular head, laid out as rows of quads from its foot to its crown with uvs across it. Worker-safe and free of Three.js.

```js
import { portalVeilArrays } from 'roamwright/geometry/rooms/portal-veil.js';

const veil = portalVeilArrays({ width: 2.2, height: 3.4 });
```

**Gives back:** uv: u 0 to 1 across the opening, v 0 at the threshold to 1 at the crown.

## A shop fitted out as I remember it: its shelves, tables, window and desk, not in even rows

`wallBays` of `geometry/rooms/shop-sets.js` ([Parts](part.md)). The sets of a shop, told as one sees them on the way in: shelves in bays along a wall with a lit band over them, clothes hung and folded along another, shelves to walk between, tables with goods on them, figures on a low block in the window, a desk to pay at before its own wall, places to try things on. Each gives rows of things in the room's own measure, as `dining-sets.js` does for a restaurant, and `fromFront` lays them in the plan.

```js
import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';
import { clothesWall, figures, goodsTables, payDesk, wallBays } from 'roamwright/geometry/rooms/shop-sets.js';

const RIGHT = Math.PI / 2; // from the left wall to the right
const things = fromFront({ area: [0, 0, 10, 12], towards: '-z' }, [
  ...clothesWall({ at: [0.1, 6.5], turn: RIGHT, long: 9, colors: [0x2f3f55, 0xd9d4c8] }),
  ...wallBays({ at: [9.9, 6.5], turn: -RIGHT, long: 9, stock: ['shoes', 'boxes'], head: { names: ['SHOES', 'BAGS'] } }),
  ...goodsTables({ places: [[5, 4], [5, 6.6]], goods: 'folded' }),
  ...figures({ at: [2.4, 1], wears: [{ coat: 0x7a2a3a }, { coat: 0x2f3f55, legs: 0x26282a }] }),
  ...payDesk({ at: [5, 11.9], wide: 3.2, name: 'NORTH' }),
]);
const room = { name: 'shop', things, towards: '-z' }; // a room of a plan, x from 0 to 10 and z from 0 to 12, open at z = 12
```

**Gives back:** Rows for `fromFront`. **Shown by:** [bilkent/center/fashion-house.js](../../examples/bilkent/center/fashion-house.js), [bilkent/center/shop-rooms-north.js](../../examples/bilkent/center/shop-rooms-north.js).

## A shop of a mall with the goods and labels of my own world on its shelves

`stockedWith` of `geometry/rooms/mall-uses.js` ([Groups and places](place.md)). How the shops of a mall are fitted out, each a list as `ROOM_USES` has them: clothes, shoes, a chemist's, jewels, spectacles, telephones, toys, things for the home, a hairdresser, a department store, a furniture shop, a counter that sells food and the tables before it, an eating place. They look to their open front: a room of a plan says `towards` the way in: into the shop, away from that side.

```js
import { MALL_USES, stockedWith, splitTableRows } from 'roamwright/geometry/rooms/mall-uses.js';

const MY_COATS = { form: 'garment', wide: 0.06, high: 1.1, deep: 0.46, color: 0x7a2a3a, hangs: true },
  MY_PILLS = { form: 'carton', wide: 0.09, high: 0.06, deep: 0.05, labels: ['pills', 'plasters'] };
const dining = splitTableRows(MALL_USES.eatingPlace, { count: 3, first: 0.7, second: 0.3 });
const chemist = [...stockedWith(MALL_USES.chemistShop, { boxes: MY_PILLS }, { tickets: ['price'] }), { thing: 'pottedPlant', against: 'front', along: 0.95 }];
const room = { name: 'corner', use: 'clothesShop', towards: '-z', sides: { walk: 'open' }, style: { clothesRail: { goods: { goods: MY_COATS } } } };
```

**Gives back:** A new list; the one given is as it was. **Shown by:** [bilkent/ankuva/shops.js](../../examples/bilkent/ankuva/shops.js), [bilkent/buildings/center.js](../../examples/bilkent/buildings/center.js).

## A sports hall, a playing field or a ring to fight in, with its lines, hoops, net and a stand

`playingHall` of `geometry/rooms/playing-hall.js` ([Groups and places](place.md)). A hall or a yard to play in: a court's floor with the lines of one game or of several over each other, the hoops or the net it is played at, bars up a wall and a stand for those who look on.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { playingHall } from 'roamwright/geometry/rooms/playing-hall.js';

const room = startRoom('sports', { x: 0, z: 0 });
const { rings, seats } = playingHall(room, { games: ['basketball', 'volleyball', 'badminton'], stand: { rows: 5 }, bars: 8 }); // a school's
playingHall(room, { games: ['tennis'], net: { thing: 'tennisNet' }, hoops: null, floor: 0x9a5a3c, around: 5 }); // a clay court out of doors
playingHall(room, { games: [{ long: 14, wide: 14, lines: [{ ring: [0, 0], radius: 5 }] }], hoops: null, stand: { rows: 3 }, floor: 0xb49a6c }); // a ring to wrestle in
```

**Gives back:** The rings' middles in the world, the seats and the floor's height as `tieredHall` gives them, and how far the floor goes along x and along z, metres.

## A stair, a tunnel or a niche cut through rock

`createRoomHewn` of `geometry/rooms/room-hewn.js` ([Parts](part.md)). Passages cut through living rock inside a room: a stair hewn down into the dark, the low tunnel it ends in, the niches cut in its walls for whatever is kept there. A passage follows a line of stations through the room's frame; between two stations its floor slopes, lies level or is cut in rough steps, and its walls and low arched roof are one sheet of chisel-scarred rock that narrows, widens, lowers or rises from station to station. Each builds into a room started with `startRoom`, in its frame, and notes the rock round it as light-blocking boxes and its walls as what bars a walker's way.

```js
import { createRoomHewn } from 'roamwright/geometry/rooms/room-hewn.js';

const { hewnPassage } = createRoomHewn(),
  stations = [{ x: 0, z: 0, floor: 0, half: 1, height: 2.4 }, { x: 0, z: 9, floor: -3, half: 1, height: 2.4, steps: 14 }];
hewnPassage(room, { stations }); // a stair of fourteen steps, three metres down
```

**Gives back:** `hewnPassage`, `passageAt`.

## A tent of canvas to go into, a soldier's or an officer's

`pitchRidgeTent` of `geometry/rooms/room-ridge-tent.js` ([Groups and places](place.md)). The inside of a ridge tent as a room: two slopes of canvas over a ridge pole, walls to stand up beside, and a doorway off its middle in the wall toward +z, both its flaps tied back. The cloth is darker inside and takes the baked light of the room's lamps, its seams show, and it stops that light, which a tent built to be seen from outside (`ridgeCanvas`, `geometry/props/tent-parts.js`) does not. A square marquee to go into is `room-tent.js`'s.

```js
import { pitchRidgeTent } from 'roamwright/geometry/rooms/room-ridge-tent.js';
import { furnish } from 'roamwright/geometry/rooms/furnish.js';

const shell = pitchRidgeTent(room, { wide: 7.2, long: 6, eaves: 1.9, peak: 3.1, door: { at: 2, wide: 1.2, high: 1.8 } }); // `room`, just started
furnish(room, 'cot', { x: -2.4, z: -1 });
// then the page finishes it as any room: `finishRoom(room, { ...shell, name: 'A tent' }, world)`
```

**Gives back:** `half` its width and length, `doorway` the middle of its door, and what `finishRoom` takes of a shell: `ceiling` is the canvas overhead, in the room's frame.

## A thing of my own set in a room, against its wall or in its way

`startRoom` of `geometry/rooms/room-frame.js` ([Parts](part.md)). A room in the making, and the placing helpers every room builder shares: a room is laid out in its own frame (metres east along x and south along z of its origin, y up from its floor) into one geometry builder per surface, and gathers as it is laid out what bars a walker's way and what its baked light is worked out from (windows, lamps and the boxes that block light). The surfaces, the openings, the lights and the furniture of `createRoomKit` all build into such a room.

```js
import { bar, put, startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('cell', { x: 20, z: 5 });
put(room.B.wood, room, 1.2, 0, 0.4, 0.5, 0.45, 0.5, [0.14, 0.07, 0.03]); // a stool half a metre wide, by the room's own metres
bar(room, 1.2, 0.4, 0.25, 0.25); // which nobody walks through
```

**Gives back:** The room: `{ id, O, g, detail, solid, fireboxes, windows, lamps, occluders, doors, wallSpans, tops, seats, stands, maxTopY, B }`, `seats` where one can sit and `stands` where one stands before a thing (`furnish`), `B` its builders by surface. **Shown by:** [scenes-room.js](../../examples/scenes-room.js).

## A thing set down in a room, barring the way and holding what stands on it

`furnish` of `geometry/rooms/furnish.js` ([Groups and places](place.md)). Sets a thing down in a room (`startRoom`): one of the engine's kinds, or a world's own. What it does to the room it stands in is worked out from its shape, so a new kind has it too: it bars a walker's way, keeps the light from what is behind it, and has its tops told, for people to keep out of and lay their arms on.

```js
import { furnish } from 'roamwright/geometry/rooms/furnish.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('study', { x: 0, z: 0 });
const { board } = furnish(room, 'table', { x: 1, z: 0.5, yaw: 0.2, wide: 1.6 });
furnish(room, 'jug', { on: board.top, x: 0.3 });
furnish(room, 'spotRail', { y: 3, bakedLight: { power: 1.5 } });
furnish(room, 'spotRail', { y: 6, wide: 8, every: 2, bakedLight: { power: 5, range: 14 } });
furnish(room, 'softLight', { x: -2, bakedLight: { joint: 'light', colour: 0xddeaff, down: 0 } });
```

**Gives back:** The joints of its parts, for `on`. Where one can sit on it is noted in the room's `seats`: `{ thing, x, y, z, yaw, board, tipped, rail? }` (`isStation` where one stands, runs or lies: a running belt, a mat), `rail` the drop from a stool seat to its footrest and the distance ahead of its centre (metres), `tipped` where it is folded up, `y` the height of the seat and `board` that of its writing arm or desk, or 0. Where one stands before it, or behind it to serve, is noted in its `stands` (`standsOf`, stands.js), if its kind tells of that.

## A wall of dust or mist that stands round a place

`dustCurtainArrays` of `geometry/rooms/curtain-sheets.js` ([Parts](part.md)). Pure geometry array builders for concentric cylindrical dust curtains and atmospheric veil sheets. Worker-safe (no Three.js or DOM imports).

```js
import { dustCurtainArrays } from 'roamwright/geometry/rooms/curtain-sheets.js';

const { position, index } = dustCurtainArrays();
```

**Gives back:** `position`, `uv`, `index`.

## An altar with candles, a painting on a wall or a bar with its shelves

`createRoomChamber` of `geometry/rooms/room-chamber.js` ([Groups and places](place.md)). What stands in a hall, a temple or a tavern beside its tables and beds: an altar with its candles, a painted panel on a wall and a bar with the shelves behind it. Each is laid in a room's frame (`startRoom` of `room-frame.js`) and, but for the painting, bars the way as far as it reaches. They stand apart from the room kit, so that only a room that wants one loads it.

```js
import { createRoomChamber } from 'roamwright/geometry/rooms/room-chamber.js';
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';

const kit = createRoomKit(),
  { altar } = createRoomChamber({ kit });
altar(room, 0, -2, { width: 1.8, depth: 0.8, height: 1 });
```

**Gives back:** `altar(room, x, z, { y, width, depth, height, stone, cloth, candles })`: a block between a wider foot and a wider slab. `wallPainting(room, x, z, { y, width, height, yaw, ground, palette })`: bands of colour and a ring of short strokes. `barCounter(room, x, z, width, options)`: a counter along x, its customers at the greater z, and full shelves behind it.

## An entrance hall, a foyer or a coffee house furnished with groups of things and not with single ones

`facingSeats` of `geometry/rooms/furniture-groups.js` ([Parts](part.md)). Things that belong together, set down as one: chairs round a table, tables to study at, a corner to wait in, a porter's desk with all that is on it, what is before an outer door, a coffee house. Each gives rows of data, as a room's `things` or as a use. Worker-safe.

```js
import { facingSeats, lounge, porterDesk, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';

const things = [...porterDesk([2, 1.4, 0], { color: 0x8a5c38 }), ...lounge(0xd8702a, [6, 3]), ...studyTables(0x3b5a78, [6, 8], [9, 8])];
const desks = [[4, 12], [7, 12]];
things.push({ thing: 'tubeTable', wide: 1.6, deep: 1, places: desks }, { thing: 'chair', places: facingSeats(desks, [-0.4, 0.4], 0.75) });
const plan = { name: 'house', storeys: [{ height: 3.4, rooms: { name: 'hall', things, doors: [{ at: [4, 0], wide: 1.8 }] } }] };
```

**Gives back:** Places for a chair row, facing inwards. **Shown by:** [bilkent/buildings/a-h-ma.js](../../examples/bilkent/buildings/a-h-ma.js), [bilkent/buildings/ab.js](../../examples/bilkent/buildings/ab.js).

## An underground hall of stone with a vault, flagstones and doorways

`createStoneHalls` of `geometry/rooms/room-halls.js` ([Groups and places](place.md)). Underground and vaulted stone-hall masonry builders: coursed stone walls with lintelled doorways and walk colliders, flagstone floors with optional cutouts, beam-and-slab flat ceilings, ribbed barrel vaults, eight-sided chambers, and corbelled stone roofs. Worker-safe.

```js
import { createStoneHalls } from 'roamwright/geometry/rooms/room-halls.js';

const { wall } = createStoneHalls();
wall(room, [-4, 0], [4, 0], 0, 3.4, [{ at: 4, w: 1.4, h: 2.2 }]); // with a doorway in its middle
```

**Gives back:** `wall`, `flags`, `slabCeiling`, `barrelVault`, `octagonWalls`, `corbelRoof`.

## Candles, lamps and torches in a room, and light from nowhere to be seen

`lightReaching` of `geometry/rooms/room-flames.js` ([Groups and places](place.md)). What gives a room its light: a lamp of any kind that burns (a candle, a hanging lamp, a torch on the wall, a brazier: `LIGHTS` in geometry/props/light-kinds.js), a bare flame, and light with nothing to see. Each flame is drawn as a small glow in the room's `flame` builder, is an emitter of the room's baked light (`R.lamps`), and is handed to the world as a light site (`addSite`, in the shape `createFlameSources` reads), so the world can give the nearest of them a real light.

```js
import { lightReaching } from 'roamwright/geometry/rooms/room-flames.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('vault', { x: 0, z: 0 });
lightReaching(room, [0, 3.2, 0], { far: 4, light: 0.5 }); // as through a rift: half a lit room's light four metres off
```

## Layouts for classrooms, laboratories and offices that I can change before furnishing a room

`WORKPLACES` of `geometry/rooms/workplace-uses.js` ([Groups and places](place.md)). Rooms people work, learn and wait in today: an office, a room of computers, a class, a table for a seminar, a laboratory, a waiting room and a doctor's. Each a list as `ROOM_USES` has it, for `furnishRoom`; its front wall, +z, has the door and its back wall the board. Office desks bring their own swivel chair within reach of the keyboard. Told less room they hold less.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';

import { WORKPLACES } from 'roamwright/geometry/rooms/workplace-uses.js';

const room = { wide: 9, deep: 7, doors: [[3.6, 3.5]] };
furnishRoom(startRoom('lab', { x: 0, z: 0 }), 'computerRoom', room);
const withoutScreen = WORKPLACES.classroom.filter(({ thing }) => thing !== 'rollScreen'); // or one of them changed
furnishRoom(startRoom('class', { x: 20, z: 0 }), withoutScreen, room);
```

**Shown by:** [bilkent/data/ff-teaching.js](../../examples/bilkent/data/ff-teaching.js).

## People who keep out of the tables and counters of a room without being told of each

`readTops` of `geometry/rooms/board-tops.js` ([Parts](part.md)). Finds the boards in what was built: the flat faces that look up at the height of a table, a bench, a counter or a crate, so that people keep out of every piece of furniture and no builder has to say where it set one (geometry/props/furniture-tops.js).

```js
import { readTops } from 'roamwright/geometry/rooms/board-tops.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const tops = [];
readTops(tops, worldGroup, { groundAt }); // each flat face at a table's height
```

**Gives back:** How many were found.

## Rooms, corridors and stairs one can walk through, told as boxes

`createCellPlan` of `geometry/rooms/room-cells.js` ([Groups and places](place.md)). A building's walkable plan laid out as boxes: rooms and corridors with flat floors, and ramps where a stair climbs from one floor to the next. Each box knows its floor under a point and the ceiling over it, so a space's `ground` and `ceiling` can be read from the plan. Boxes on different storeys must not overlap in plan: a space's colliders stand on the plan alone. Worker-safe.

```js
import { createCellPlan } from 'roamwright/geometry/rooms/room-cells.js';

const plan = createCellPlan([
  { x0: 0, x1: 6, z0: 0, z1: 5, y: 0, top: 3 },
  { x0: 6, x1: 9, z0: 1, z1: 3, y: 0, head: 2.4, ramp: { along: 'x', from: 6, to: 9, rise: 1.5 } },
]);
const height = plan.ground(7, 2); // on the ramp
```

**Gives back:** `at`, `ground`, `ceiling`, `headroom`.

## Several rooms in one building, laid out as a plan with doors between them

`cellShell` of `geometry/rooms/room-cell-walls.js` ([Groups and places](place.md)). The walls of a building laid out as a cell plan (room-cells.js): each cell walled round from its lowest floor to its highest ceiling, open wherever another cell touches it, holed by the doors set between cells that stand a partition apart, and with a lintel over every open joint where one cell's ceiling stands higher than its neighbour's.

```js
import { cellShell } from 'roamwright/geometry/rooms/room-cell-walls.js';
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';

const kit = createRoomKit(),
  house = kit.startRoom('house', { x: 0, z: 0 });
const cells = [
  { id: 'hall', x0: -4, x1: 0, z0: -2, z1: 2, y: 0, top: 2.8 },
  { id: 'store', x0: 0.4, x1: 3, z0: -2, z1: 2, y: 0, top: 2.4 },
];
cellShell(house, kit, cells, [{ x: 0.2, z: 0, w: 1, h: 2 }]);
```

## Someone who walks up a winding stair and does not hit the turn above

`createSpiralWalk` of `geometry/rooms/room-spiral-walk.js` ([Parts](part.md)). Walking a stair that winds round a newel (the room kit's `spiralStair`): the height of the tread under a point and the headroom over it, on the turn nearest the walker's feet, since every turn stands over the same ground in plan. The stair rises clockwise seen from above (bearings growing from +x towards +z), as `spiralStair` lays it. Worker-safe.

```js
import { createSpiralWalk } from 'roamwright/geometry/rooms/room-spiral-walk.js';

const stair = createSpiralWalk({ start: 0, rise: 4, turns: 3 });
const tread = stair.floor(1.4, 0.6, 4.2), // under feet that are 4.2 m up
  above = stair.overhead(1.4, 0.6, 4.2);
```

**Gives back:** `head`, `along`, `floor`, `overhead`.

## The inside of a tent, to walk into

`createRoomTent` of `geometry/rooms/room-tent.js` ([Groups and places](place.md)). The inside of a tent as a room: a square marquee of canvas (the pavilion of `prop-tents.js`) with its door open to +z, poles at its corners and in the middle, ropes from them up to the peak, trodden earth that runs on outside the door, a rug and two hanging lamps. It is pitched in a room just started (`startRoom` of `room-frame.js`) and hands back what the room's finish asks of a shell, so that a world only lays the furniture. It stands apart from the room kit, so that only a room that is a tent loads it.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { createRoomTent } from 'roamwright/geometry/rooms/room-tent.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const shapes = createUnitShapes(),
  houses = createHouseKit({ shapes }),
  kit = createRoomKit(),
  { propPavilion: pavilion } = createProps({ houseKit: houses, shapes, vnoise: createNoise(1).vnoise, hash: createHash(1) });
const { pitchTent } = createRoomTent({ kit, houses, pavilion });
const inside = pitchTent(kit.startRoom('tent', { x: 0, z: 0 }), mulberry32(3), { side: 9, depth: 8 });
```

**Gives back:** `pitchTent`.

## The page to use less memory once a shape is on the graphics card

`cardOnly` of `geometry/rooms/card-only.js` ([Matter and motion](matter.md)). Lets the page forget a shape once the graphics card has it.

```js
import { cardOnly } from 'roamwright/geometry/rooms/card-only.js';

cardOnly(geometry); // for a shape that nobody reads or changes again
```

**Gives back:** the same geometry.

## The rooms of a student residence, a hostel, a barracks of today or a boarding school: bedrooms, a shared kitchen, a laundry, showers

`bedroom` of `geometry/rooms/dwelling-uses.js` ([Groups and places](place.md)). The rooms of a house where many live: a bedroom for one, two or three with a desk for each, the kitchen of a floor, where one eats what was cooked there, the laundry, the showers, a hall to study in and a corner with a television.

```js
import { bedroom } from 'roamwright/geometry/rooms/dwelling-uses.js';

const room = { name: '214', use: bedroom({ sleepers: 2, isMirrored: true, covers: [0x7b8ea3, 0xb5655a] }), serves: 'bedroomForTwo' };
```

**Gives back:** A use, as `ROOM_USES` has them.

## The small rooms down both sides of a hallway, one behind each door

`hallwayRooms` of `geometry/rooms/hallway-rooms.js` ([Groups and places](place.md)). The rooms down both sides of a hallway, as in an inn's upper floor, a tenement, a barracks or a prison: from where the doors are, how far each room runs, and the shell of each with its window in the outer wall. The hallway's own walls close them on the near side.

```js
import { createRoomKit } from 'roamwright/geometry/rooms/room-kit.js';
import { hallwayRooms, sideRoomShell } from 'roamwright/geometry/rooms/hallway-rooms.js';

const { startRoom, shell } = createRoomKit(),
  room = startRoom('inn', { x: 0, z: 0 });
for (const each of hallwayRooms({ doors: [{ x: -3, side: -1 }, { x: 0, side: -1 }], half: [5, 1], high: 2.8 })) {
  shell(room, sideRoomShell(each, { window: { wide: 0.6, high: 0.8, sill: 1.1, window: { panes: [2, 2] } } }));
}
```

**Gives back:** Each `{ lo, hi, side, near, deep, h, seed, west, east, wall, door }`: from where to where it runs along x, how far off the hallway's middle it begins, its height, a seed of its own, whether the building ends to its west or east, and the door it was told by.

## The walls of a cleft, a cliff with deep cracks

`splitCrag` of `geometry/rooms/split-crag-part.js` ([Parts](part.md)). A cliff split from top to bottom by long fissures, one side of a cleft or a gully: two of them, face to face, make its walls. A crag that lies in beds is `crag` (geometry/props/crag-part.js).

```js
import { GeometryBuilder } from 'roamwright';
import { splitCrag } from 'roamwright/geometry/rooms/split-crag-part.js';

splitCrag(new GeometryBuilder(), { wide: 18, high: 8, cracks: 10, cut: 1.2 });
```

## Tiers of benches round a floor, for a council, a lecture or a play

`ringTiers` of `geometry/rooms/ring-tiers.js` ([Groups and places](place.md)). Tiers of benches round an open floor, as in a council's chamber, a lecture hall or a small theatre: broad steps that rise away from the middle, a bench on each from aisle to aisle, and a panelled back behind the highest.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { ringTiers } from 'roamwright/geometry/rooms/ring-tiers.js';

const room = startRoom('chamber', { x: 0, z: 0 }),
  heightAt = ringTiers(room, { radius: 3, open: 0.7, aisles: [Math.PI] }); // open to the east, its aisle from the west
heightAt(-4, 1); // how high the floor is there, for whoever walks on it
```

**Gives back:** How high the tiers stand over a point of the room, 0 beside them.

## To stand or sit on a boulder, a trunk or a heap of rubble in a room

`solidsInTriangles` of `geometry/rooms/solid-tops.js` ([Parts](part.md)). Finds where the things that are no boards have their tops: a fallen trunk, a boulder, a sack, a heap of rubble. Each piece that hangs together is told of as rectangles that follow it, one for each stretch of its length, so that people lean on it, crouch behind it and lay a hand on it without going into it (geometry/props/furniture-tops.js). What is flat is geometry/rooms/board-tops.js's.

```js
import * as THREE from 'three';
import { solidsInTriangles } from 'roamwright/geometry/rooms/solid-tops.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed().translate(0, 0.5, 0);
const tops = atOnce(solidsInTriangles(box.attributes.position.array, () => 0));
```

## Where shoppers stand before shelves, where a seller stands behind a counter, where a line forms at a till

`standsOf` of `geometry/rooms/stands.js` ([Wholes](whole.md)). Where people stand before a thing and what they do there: before a shelf to choose, before a counter to be served and behind it to serve, in a line along a till's belt. A kind of thing says it by its sides (`stands`, beside its `recipe`), and it is worked out for each thing from how large that one is.

```js
import { Matrix4 } from 'three';
import { standsOf } from 'roamwright/geometry/rooms/stands.js';

const bulk = { low: { x: -3, z: -0.45 }, high: { x: 3, z: 0.45 } }; // of shelves of six metres
const spots = standsOf([{ side: 'front', does: { choose: 1 } }], { thing: 'longShelves', bulk, at: new Matrix4() });
spots.length; // 7, each `{ thing, x, y, z, yaw, does, side }`, looking at the shelves
```

**Gives back:** `{ thing, x, y, z, yaw, side, reach, does, staff, line, through }`: `yaw` the way they look, `reach` how many metres the thing goes on to their right and to their left, `line` and `through` as `[x, z]` points, the first of a line where one is served.
