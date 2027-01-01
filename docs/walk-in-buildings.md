---
title: A building one walks into
---

# A building one walks into

Tell a building as data, its outline, its storeys, its rooms, doors and stairs, and people walk into it from the street: through its own door, which swings, slides or turns before them, up its stairs and down to its cellar. There is no loading and no other scene. From outside one sees its rooms through its windows, and from inside the street. Walls, floors, rails and furniture hold a walker and a flyer alike.

```js
import { createWalkInBuilding } from 'roamwright/rendering/premises/walk-in-building.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const plan = {
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
};
const kit = createWalkInKit({ mirrored: skyTexture }), // once for a page: all its buildings share it
  building = createWalkInBuilding({ plan, kit, parent: scene, spaces });

// each frame, `daylight` the sky's light now as `updateRoomLight` takes it, `bodies` whoever may come to a door
kit.update(dt, daylight);
building.update(dt, { camera, bodies: [visitor, ...walkers], visitor });
```

The land has a hole where the building stands: `layGround({ holes: [groundUnder(plan)], ... })`. `test/walk-in-building.html` is a page with four of them: a house with a hall through two storeys, a gallery and a cellar; a lecture hall under a pitched roof; two storeys round a court; a hall open to a skylight with arches, a round stair and all that can stand round a house.

## In a world of `createWorld`

`standWorldPremises` does all of the above for the buildings of a world: their panes and rooms follow the world's sky and hour, their doors its visitor. The land is one that is laid out (`createLaidLand`), with a hole for each. Its `kit` takes what `createWalkInKit` does: `through` is how much of the sun's own light the panes let in, `dayWindow` how much of the sky's. On the world's map, one who is in a house has the rooms of the storey they stand on round them, given `map: { sheet: { floor: () => premises?.floor() } }`.

Nothing need be done for a page with many or great houses to open soon. At the opening a worker makes the outside of each, and the plan of its rooms is read when somebody comes near, before they can be at the door. Until then `building` tells its outline, its height and its outer doors; ask `whole()` for the rooms before that. Whoever is set down before a house finds the rooms behind its glass, and whoever walks up sees its painted panes give way softly.

```js
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { createWorld } from 'roamwright/rendering/world/world.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';

const readingRoom = {
  name: 'Reading room',
  at: [-6, -4],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8, leaves: 2 }] } }],
};
const plans = [readingRoom];
let premises;
await createWorld({
  name: 'The square',
  land: given => createLaidLand({ ...given, size: 192, holes: plans.map(groundUnder) }),
  build: world => (premises = standWorldPremises(world, { plans })),
  onFrame: seconds => premises?.update(seconds),
});
```

Give a world with rooms `context: { near: 0.18 }`. A visitor's eye comes to 0.35 m of a wall, and in the corner of a wide picture that wall is only 0.2 m deep: a plane at the usual 0.25 m would cut a hole there, and one would see out of the house.

`examples/bilkent/building.html?name=sa` is such a world with one large building in it: a house of a university with four storeys round a hall, 89 rooms.

### Whoever is in it

`peopleIndoors` (`motion/towns/people-indoors.js`) puts people into its rooms from rows of data. It finds the chairs, benches and stools the rooms are furnished with by themselves, and the ways from door to door, up to the stairs; `createPlacePeople` sends people along them, who sit down to write, read, type, eat or talk, by the hours each row is told, and leave again. One storey after another: ask only for those that are seen.

Not every room needs its row: `restOfHouse(building, rows, usual)` (`motion/towns/rest-of-house.js`, and `usual` of `houseMovers`) gives the rooms without one people by their use, a class here, two who work on there, nobody in the next. A list of rows is dealt out among the rooms of that use, so a lesson, two who read, a lesson and nobody make a lesson in half of them.

When groups take turns on the same seats, put `inShifts: true` on each of their rows. Each connected part of a floor reserves enough people for the peak of their combined schedules. The groups keep their own hours and activities. For example, these rows reserve twelve people. If the second group arrives before the first leaves, the overlap counts too.

```js
const groups = [
  { room: 'class', does: 'lecture', inShifts: true, many: 12, hours: [[8, 0], [9, 1], [11, 1], [12, 0]] },
  { room: 'class', does: { listen: 1 }, inShifts: true, many: 8, hours: [[18, 0], [19, 1], [21, 1], [22, 0]] },
];
```

A row with a `teacher`, the name of a look, has somebody before those who sit: `{ room: 'one', does: 'lecture', share: 0.4, teacher: 'teacher in a shirt' }`. They talk to the class with their hands, go a step, and write on the board the seats look at (`beforeClass`, `motion/towns/before-class.js`, finds both places from the seats, in a hall as in a small room). In a hall with a raised stage, for example `hall: { rows: 5, wide: 8, stage: { deep: 2.4, high: 0.15 } }`, the teacher stays on the stage to speak and write. `fitRoom` gives its outline and top as `stage.points` and `stage.y` in the building’s frame. `TEACHERS` (`geometry/people/looks-staff.js`) are four of them; in a house of `createHousePeople` say how many by its `teachers`: `{ 'teacher in a shirt': 6 }`.

```js
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { peopleIndoors } from 'roamwright/motion/towns/people-indoors.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';

const plan = {
  name: 'School',
  outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
  storeys: [{ height: 3.4, rooms: { cut: 'z', at: [9], parts: [
    { name: 'class', use: 'classroom', doors: [{ to: 'corridor', along: 0.2 }] },
    { name: 'corridor', doors: [{ at: [0, 10.5], wide: 1.4 }, { at: [18, 10.5], wide: 1.4 }] },
  ] } }], // prettier-ignore
};
const rows = [
  { room: 'class', does: 'lecture', share: 0.7, hours: [[8.4, 0], [8.5, 1], [10.3, 1], [10.4, 0]] }, // prettier-ignore
  { does: 'pass', many: 12 }, // along the corridor; with `hours`, more of them when a lesson ends
];
const people = {
  createCrowds: dressedPeople({ looks: wardrobeOf({ season: 'cool', looks: STUDENT_LOOKS }) }),
  movers: () => peopleIndoors(readBuilding(plan), rows).map(options => createPlacePeople(options)),
};
```

| Word      | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | If left out                              |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `storey`  | the storey, 0 the ground floor                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 0                                        |
| `room`    | the room's name in the plan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | needed but for `pass`                    |
| `does`    | a word of `INDOORS`, weights of your own (`{ read: 3, phone: 1 }`), or `pass`. Seated: `lecture`, `exam`, `study`, `draw`, `work`, `meet`, `eat`, `wait`, and `doze`, the head on the arms, apart from the others. On their feet: `shop` at the shelves and tills, `look` before what is shown (`hungScreen`, `plinth`, `glassCase`), `paint` at an easel, `make` at a workbench, `run` on a `runningBelt`, `browse` along shelves a hand's reach away, `leaf` over what lies open on a table, `show`, of two, at one page; and `stretch` on a mat | needed                                   |
| `share`   | the share of the seats that is taken; or `many`, how many people                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 0.5                                      |
| `minutes` | how long one stays, `[from, to]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | that of `does`                           |
| `hours`   | how full it is by the hour, `[[hour, share], ...]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | always                                   |
| `seats`   | only on, or at, these things, by their names (`['swivelChair']`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | on any                                   |
| `spots`   | places of your own in the stead of the furniture's: `[[x, z, yaw, height], ...]`, metres in the plan, the height over the storey's floor; for whoever stands behind a counter or before a shelf                                                                                                                                                                                                                                                                                                                                                    | the furniture's                          |
| `rest`    | how they are there: `wait` (at `spots`, unless told), `phone`, `look`, `bend` over a table, `paint`, `make`, `talk`, `sit`, `ground`, `cross`, `stretch`                                                                                                                                                                                                                                                                                                                                                                                           | that of `does`                           |
| `line`    | they queue: `[[x, z], ...]` from the counter back, `serves` seconds for each, `many` as long as the line has room                                                                                                                                                                                                                                                                                                                                                                                                                                  | nobody queues                            |
| `works`   | what the hands of those who sit are at in place of `does`: `make` at a potter's wheel                                                                                                                                                                                                                                                                                                                                                                                                                                                              | nothing                                  |
| `busy`    | how much sooner than the others a place is taken: 20 for whoever serves, so that no counter stands without                                                                                                                                                                                                                                                                                                                                                                                                                                         | 1                                        |
| `along`   | the lines one walks along in the room, `[[[x, z], ...], ...]`: for a room of a shape, or with a stove or a counter in it, that the plain ones would go through; the aisles of a market; `[]` where another room’s lines lead through it                                                                                                                                                                                                                                                                                                            | down its middle, or before its furniture |
| `stays`   | places on the floor itself instead of its seats, in the building's frame: `inRows({ ... })`                                                                                                                                                                                                                                                                                                                                                                                                                                                        | its seats                                |
| `looks`   | what they wear, by the names of the looks of the world's people: one of these each                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | as the crowd is                          |
| `rite`    | what they do there together and when, `{ name, hours }`: on the floor, or `congregation` on their seats                                                                                                                                                                                                                                                                                                                                                                                                                                            | each as they like                        |
| `isAlone` | each by themself, never two or three who belong together                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | that of `does`                           |

When a small stairwell serves separate wings, people enter each wing by its own door to the stairs.

A hall whose people rest on its floor tells its places by `inRows` (`motion/towns/place-spots.js`): so many rows, one behind the other, all facing one way, the front ones filled first. What they do there together, at one time, is a `rite` (`motion/people/rites.js`: `prostrations`, `congregation`, `bows`, or your own steps in `RITES`), and when they gather is `gatheringHours` (`motion/towns/place-hours.js`). The same three words make a mosque at its prayers, a church on a Sunday, a temple or a class of yoga:

```js
import { gatheringHours } from 'roamwright/motion/towns/place-hours.js';
import { inRows } from 'roamwright/motion/towns/place-spots.js';

const hours = gatheringHours([4.5, 12, 15.4, 18.1, 19.5], { long: 0.35, quiet: 0.04 }),
  rite = { name: 'prostrations', hours };
const rows = [{ room: 'hall', stays: inRows({ x: 0, z: 9, yaw: 0, wide: 16, rows: 5, deep: 1.2, rest: 'heels', rite }), hours }]; // prettier-ignore
```

The hours of the five prayers, for any place and day, are `prayerHours` (`math/light/sun-hours.js`). Nobody comes, joins or leaves in the midst of a rite: they wait until all are at rest. Nor do they set a bag down beside them in such a row. The rows of a storey that name the same `looks` are one crowd: `looks: ['imam']` (`STAFF_LOOKS`) for the one before the rows, other names for a gallery above.

People go only where a way leads them, along the corridors and through the rooms that have a row. A room whose ways hang together with no other stays empty: give a stair hall or a gallery before it a row too, and to a café with nothing but a door of its own a line `along` that goes out by one door and in by the other.

A game goes on beside them: `createCourtGame({ court: { x, z, yaw, y, long, wide }, many: 5, hours })` (`motion/towns/court-game.js`) is one more mover of `people`, two teams who run, bounce a ball, throw it on and at the hoops; `createGameBall(group, material)` (`rendering/people/game-ball.js`) draws its `ball`. `houseMovers({ plan, rows, hour })` (`motion/towns/house-movers.js`) makes all the movers of a house at once: a row `{ game: { court, many, hours } }` among the others is a game, its court in the plan's metres. All of them are `inRooms`: `standWorldPremises` hands the light of the rooms' lamps on to them (`rendering/people/crowd-room-light.js`), so that they are not dark in a lit room by night.

For tenpin bowling put the foul line at the centre of the pair's near edge. The pins are toward −z. Reserve one side of the pair for the moving pins and the third place on that side of the return for the player's ball. For example, with the floor at zero and a 5.4 m approach, the room and its people use the same origin.

```js
import { bowlingSize } from 'roamwright/geometry/props/bowling-lanes.js';
import { houseGames } from 'roamwright/motion/towns/house-movers.js';

const { deck, deep } = bowlingSize();
const things = [
  { thing: 'bowlingPair', right: [], places: [[0, -deep / 2]] },
  { thing: 'ballReturn', y: deck, count: 4, places: [[0, 4.15]] },
];
const rows = [{ game: { lane: { x: 0, z: 0 }, speed: 7.2, offset: 1.4, seed: 2 } }];
const games = houseGames({ at: [0, 0] }, rows.map(row => row.game), 12);
```

Use `left: []` with `lane.side: -1` on the other side. The lane's `y` is the floor before the rise of the deck. Its `yaw`, `run` to the pins and `approach` from foul line to step must match the room. Place the return 1.25 m from that step. Stagger players with `offset` in seconds after release. The `hours` table starts play at half attendance. One `createGameBall` follows all the games after each crowd update, with a shared pin shape and the same doorway visibility as the players. To use a lane alone see `createBowlingGame` in `motion/towns/bowling-game.js`.

`premises.update(seconds, people.movers.flatMap(({ bodies }) => bodies))` lets the doors open before them.

Those who come together sit together, across a table or side by side, and as many come alone, in twos and in threes as the room has places for. At a table one sits as near as the table needs: on a deep armchair one comes forward to eat, for each seat says how far off the edge of its table is (`edge`, `geometry/premises/room-fittings.js`).

In a hall, `lectureRows` pairs each stretch of seats with its own desk, including the ends of a curve. A `deskRow` does the same on a level floor. The desk feet stand between places. The seats at desks and in an `auditorium` start down. Set `seats: { tipped: 0.4 }` to fold some away. On a folding seat, `back` places the hinge relative to the row centre and `sit` places the seat joint in metres forward of that hinge. For instance, `seats: { back: -0.25, sit: 0.08 }` leaves room for the knees at a writing desk.

In a shop one stands before what it holds: `{ room: 'market', does: 'shop', share: 0.1, along: [...] }`. Each thing with `stands` (shelves, counters, chests, tills) has places before it, wherever nothing is in the way. A party takes a trolley or a basket, or neither, goes from shelf to shelf, waits its turn at a till, pays and leaves with a bag; where a room has no till it only looks round. Somebody of its trade is behind each counter and at each till of the rooms the rows name: `posts` of each storey, for `createPosts` (`motion/towns/at-posts.js`; `houseMovers` stands them too). A thing told `unmanned: true` has nobody, and a row told `staff: false` a room that keeps itself. A row with `staff: 1` staffs the first ordinary counter and all checkouts with lines. Use `isApart: true, many: 1` for a single browsing spot among the shelves. Count each fitted worker in the house’s `teachers` by look.

A pass row can keep a family together. Give its crowd `{ does: 'pass', many: 2, looks: ['parent', 'girl'], together: [0, 1, 0] }`. The three weights are for singles, pairs and threes. Give a house read later the same `looks` and `most: 2` so the pair are dressed together before the worker finds their route.

A fitted front can leave the way in to one side. Both rooms meet at the same clear opening. Friends browse side by side and the queue ends before the next display. `indoorsOf` gives `createPlacePeople` a prism field of the large fittings as `obstacles`. It keeps a step aside clear of them too. For a walk of your own, pass the field to `createFootSteps({ heightAt, figures, obstacles })` and ask `steps.canStand(x, z)` before placing a line of people.

Separate groups can take different routes on one floor. `createHousePeople` shares walkers' positions automatically for entries with the same plan and floor. For a single building, pass the same fresh map to each call. Create it inside `movers` so a second visit starts empty.

```js
import { houseMovers } from 'roamwright/motion/towns/house-movers.js';

const plan = {
  name: 'Arcade', at: [0, 0], y: 0, outline: [[0, 0], [0, 12], [18, 12], [18, 0]],
  storeys: [{ height: 4, rooms: { name: 'hall', doors: [{ at: [0, 6], wide: 2 }, { at: [18, 6], wide: 2 }] } }],
};
const customers = [{ room: 'hall', does: 'pass', many: 3 }];
const families = [{ room: 'hall', does: 'pass', many: 2, together: [0, 1, 0] }];
function movers() {
  const floors = new Map();
  return [customers, families].flatMap((rows, i) => houseMovers({ plan, rows, hour: 12, floors, seed: 1 + i }));
}
const visitors = movers();
```

For a crowded house on a page, use `houseMoversInSteps` at the place level. The world can draw the loading bar while it fits rooms and finds initial routes. It receives the whole crowd in the same order, including games and staff. With the plan and customers above, pass this as the world’s `people` option.

```js
import { houseMoversInSteps } from 'roamwright/motion/towns/house-movers.js';

const people = { moversInSteps: () => houseMoversInSteps({ plan, rows: customers, hour: 12 }) };
```

For a walk outside, pass one empty array as `traffic` to each `createPlacePeople` or `createFootSteps` on that walk. Each group indexes its own figures when it steps. Walkers check nearby cells in all the groups, keeping room even for members of their own party. A queue's `serves` time starts at the counter, including for the customer who starts there.

A large house takes some tenths of a second to read. Let a worker do it: `houseJobs` of the houses is a job among those of your worker, and `createHousePeople` (`motion/towns/house-people.js`) holds the figures until it comes. A house is read once somebody comes near it, so that the page opens no later however many there are; `usual` of a house is that of `houseMovers`. `housePosts` of the same houses has those behind their counters. The lamps of the rooms light them (`inRooms`), and a look that says `onlyOutside` is on none of them. Who runs, stretches or plays ball there is `dressedFor` sport and wears one of the looks that name `sport` in their `does`. People whose places come later from anywhere else are `createLatePeople` (`motion/towns/late-people.js`).

```js
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { createHousePeople, houseJobs, housePosts } from 'roamwright/motion/towns/house-people.js';

const plan = {
  ...{ name: 'Canteen', at: [40, 12], turn: 0.4 },
  outline: [[0, 0], [0, 12], [18, 12], [18, 0]], // prettier-ignore
  storeys: [{ height: 3.4, rooms: { name: 'hall', use: 'refectory', doors: [{ at: [0, 6], wide: 1.4 }] } }],
};
const houses = [
  {
    ...{ name: 'canteen', plan, most: 60, middle: [9, 6], reach: 12 },
    rows: [{ room: 'hall', does: 'eat', share: 0.8 }],
    staff: [{ look: 'cook', yaw: 1.6, spots: [[1, 3], [1, 4.5]] }], // prettier-ignore
  },
];
const jobs = houseJobs(houses); // in the worker, beside `worldJobs()`
const movers = [...createHousePeople(houses, { hour: 12 }), createPosts({ posts: housePosts(houses), heightAt: () => 0 })]; // of the world's people; with `workers`, the pool, they are read there
```

### Sitting outside

Give `atChairs` the chair rows of the furniture you put outside. It returns `stays` for `createPlacePeople`, with each party at one table or in one row. The plan turns the seats with the building and adds its elevation to each row's floor. Omit the plan for chairs already in world coordinates.

```js
import { seatedRound, terrace } from 'roamwright/geometry/rooms/furniture-groups.js';
import { atChairs, placesOf } from 'roamwright/motion/towns/chair-parties.js';

const plan = { at: [40, 5], y: 3, turn: Math.PI / 2 };
const patio = terrace([[0, 0], [4, 0]], { y: -2, chairs: [2, 3] });
const put = placesOf(plan); // the same frame for the obstacles the crowd walks round
const blocks = patio.parasols.places.map(([u, v]) => {
  const [x, z] = put(u, v);
  return { x, z, r: 0.5 };
});
const chairs = patio.things.filter(row => row.thing === 'shellChair');
const stools = [{ places: [[1, 6], [1.8, 6]] }];
const bar = seatedRound('stool', [5, 6], 5, 1);
const stays = [
  ...atChairs(chairs, { plan, table: 0.74, stay: { busy: 4 } }),
  ...atChairs(stools, { plan, height: 0.35 }),
  ...atChairs([bar], { plan, height: 0.7, table: 1.05 }),
];
```

`terrace` takes one count in `chairs` per table, in the order of the centres. Zero leaves the table clear. Omitted counts give four seats, three at every third table.

Measure both the seat (`height`, normally 0.45 m) and the tabletop (`table`) from the floor. Leave out `table` for a seat without one.

For fitted rooms, `seatParties(seats, random, seated, isAlone)` groups neighbouring seats or standing stations. Set `seated` for diners who can face each other across a table. Shoppers facing opposite sides of a shelf stay separate. Pass each group to `seatedAt(group, placesOf(plan), plan, floor)` for its world positions.

## A hall of shops

`shopArcade` (`geometry/premises/shop-arcade.js`) lays a walk with a row of shops to one side or to both out of a list of names. Each shop stands open to the walk behind its own front; the fronts, the panels over them, the open ceiling, its boxes of light and the benches follow from the length.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { shopArcade } from 'roamwright/geometry/premises/shop-arcade.js';

const { rooms, shops } = shopArcade({
  area: [0, 0, 48, 24],
  walk: {
    doors: [{
      at: [48, 12], kind: 'sliding', leaves: 2, wide: 2,
      glazed: { wide: 7, high: 5, across: 6, up: [2.6, 1.2, 1.2], tints: { colours: [0xcb4828, 0xd7a437, 0x29628a], from: 1 } },
    }],
    floor: { surface: 'granite', colour: 0xd8cfc0 },
    rooflights: { at: [[24, 12, 42, 5]], pitched: { rise: 2, truss: 6 } },
    dress: { grid: 0, lights: 0, panels: { thing: 'slatPanel', lying: true } },
  },
  back: { deep: 8, shops: [{ sign: 'PAPATYA', use: 'clothesShop', wide: 14 }, { sign: 'NAR', use: 'bookshop' }, { sign: 'ADA', use: 'cafe', wide: 10 }] },
  front: { deep: 8, shops: [{ sign: 'KOZA', use: 'shoeShop' }, { sign: 'LODOS', use: 'chemistShop', shut: 1 }] },
});
const plan = { name: 'Arcade', outline: [[0, 0], [0, 24], [48, 24], [48, 0]], storeys: [{ height: 6, rooms }] };
const arcade = readBuilding(plan);
```

A shop that says no `wide` shares what the others leave. `walk.dress` changes the rule (`ARCADE`), or leaves it out with `null`; `shops` tells where each front is, for people and for signs. `rooms` may be one part of a larger cut, or `rows` has the walk and each row by itself, for a storey cut otherwise.

Use `walk.dress.panels` for the wall above each shop. Give a thing and its options, or `null` for a bare wall. The arcade fits its width and height. Under a solid roof, try `dress: { grid: 0.6, tiles: { colours: [0xf2678a, 0xff9e42], share: 0.12, size: 0.6, power: 0.5 } }`. The colours light a fraction (`share`) of the squares. Match the tile size in metres to the grid.

The entrance and the street use the same [things](make-a-thing.md) as any room or court. Place a `gableCanopy` over the doors and a `meshScreen` along the wall. Set a `roofSign` above it with `first: { text: 'NORTH' }, second: { text: 'GATE' }` and a `petalBadge` beside it. Use a `litBox` with `name: { text: 'CAFE' }` over a shop. A `forkedLamp` gives a court two lights on leaning poles. Choose the tip colour with `diffuser`, its brightness with `power` and switch both off with `lit: false`. A `castLamp` holds a lantern on a cast post. A `waterRun` follows a line such as `[[-12, 0], [-4, 1], [4, -1], [12, 0]]` in its own frame. Its banks stop walkers and `islands` sets the number of planted beds. See these together in the shopping centre at `examples/bilkent/building.html?name=center#view=station`.

A walk that is long is cut into stretches with nothing between them: `longArcade({ name, area, at, walk, back, front, own })` (`geometry/premises/long-arcade.js`) tells it once, with a list of shops for each stretch, and gives the `walk` and the `stretches` with their rows. A shop told `passage: ['yard']` is a way through to that room.

A hall that is very large is cut into open parts, so that only what is near and in sight is drawn: `openHall({ name: 'market', x: [48, 80], z: [30], things, columns, ...words })` (`geometry/premises/open-hall.js`) tells it once, with everything by its place in the plan, and gives `rooms` for the storey and the `names` of its parts. Into a market go `marketAisles` and `tillLine` (`geometry/premises/market-aisles.js`): rows of long shelves with a board over each aisle and a line of tills, each with its `things` and the `ways` people take.

Give `marketAisles` a `firstNumber: 14` and `numberStep: -1` to count down from 14 along the row. Two blocks with the same words share one sign over the crossing. Different words get separate signs with the same aisle number. Choose the panel colour with `boards: { board: { band: 0x681932 } }`. A single `aisleBoard` takes `board: { end: 0.25 }` to reserve a quarter of its width, `number: { text: '10', fit: 0.34 }` on the two `ends` of its `hungBoard`, and `words: { text: 'OIL', fit: 1 }` beside them. See the aisle and the beams in `examples/bilkent/building.html?name=center#view=aisle` and `#view=travelators`.

## Closed houses

What nobody goes into can be told as the same kind of plan and stood as its outside alone: `standClosedHouses({ plans, kit, parent, spaces })`, with the same `kit` as the buildings one enters. Houses near one another are one mesh, so a whole district is a few draws, and their walls bar the way. The bars of its windows and railings are meshes apart, which are not drawn from afar. Its door is `barred`; steps that lead to it (`doorSteps` among its `fittings`) bear whoever goes up them, and `stepFloors` (`geometry/towns/house-fittings.js`) gives them to `heightOnFloors` for people. To frame a closed lobby, give a look in `houseBody` an `entrance: { wide: 3, high: 2.5, panes: [4, 1], bar: 0.1, frame: 0x513932 }`. It uses the same glazing bars as a window and stays shut. A house gets its rooms later by moving its plan from one list to the other.

A hundred of them take a page a second or more to build. Workers can do it while the page lays its land: give `closedJobs(() => plans)` (`geometry/premises/closed-squares.js`) to the worker's `attachWorker`, call `beginClosedHouses(pool)` first of all in the page, and hand what it gives to `standClosedHouses` as `begun`. A share that no worker built is built by the page.

For a shell alone use `buildOutside(readBuilding(plan), { closed: true })`. Its painted panes stay in place, so the backs of the frames and edges against the recess need no faces. `buildFront` takes the same `closed` option for a single wall. Leave it off where anyone will see the window from indoors.

A closed house may say more of its outside. `houseBody` with `isInSlope: true` leaves out the windows before which the land stands, and gives a cellar those the slope leaves open (a plan of your own says `landAt: (x, z) => height`, in its own metres). `fittings` on its plan are rows as `buildFitting` takes them, in the world's metres: a number, steps before a door, rain pipes, struts, a dish. They are joined to the walls and cost no draw.

Houses that stand wall to wall know of each other: `standWorldPremises` gives each plan its neighbours (`withNeighbours`, `geometry/premises/houses-beside.js`), and a roof, its gutter and the crown of a wall end where a taller one stands. A creeper (`coverFronts`) keeps out of them too. In a test of your world, `strangersInRooms` (`geometry/premises/houses-apart.js`) names whatever still comes into a room of another house, and `roomsOfHouses` says in which room a tree would stand.

```js
import { houseBody } from 'roamwright/geometry/premises/house-body.js';
import { closedSquares } from 'roamwright/geometry/premises/closed-squares.js';

const looks = {
    street: { windows: { every: 3, width: 1.2, sill: 0.9, head: 2.3 }, balconies: { every: 9, wide: 3.4, round: [0, 1.2], things: { plants: 0.6 } } },
    garden: { windows: { every: 3, width: 1.2 }, loggias: { every: 7, wide: 4, deep: 1.6, post: 0.2, things: { washing: 0.5 } } },
  },
  points = [[0, 0], [0, 12], [30, 12], [30, 0]], // prettier-ignore
  house = houseBody(
    { points, storeys: [3, 3, 3], colour: 0xe2e1dc, look: 'street', fronts: [{ near: [15, 0], look: 'garden' }], y: 1, isInSlope: true },
    { looks, groundAt: (x, z) => z * 0.05 },
  );
export const [{ walls }] = closedSquares([{ ...house, fittings: [{ kind: 'houseNumber', text: '22', x: 4, y: 3.4, z: 12, ax: 1, az: 0, pick: 0 }] }]);
```

Use a storey’s own `outline` for a setback or overhang. The inner lining follows it and `houses` gives a separate collision solid for each change of outline, so a flyer can land on the terrace.

Give a closed plan the same `around` as a house one enters, and call `closed.update(camera, level.reach)` each frame on the result of `standClosedHouses`. Door leaves stay in the wall batch. Lettering, canopy and roof equipment are built on approach, sharing the kit’s frame budget. They leave with their collisions a quarter beyond `reach` (160 m by default) scaled by the level’s reach for houses. On Ultra this is `Infinity`, keeping every fitting. The walls and painted windows stay in the batch. Lay the steps and paving with `groundAround` as usual. Before a still, `await closed.settled()` waits for those details too.

`examples/bilkent/index.html` is a campus made so: some buildings have rooms, the rest stand closed on their true outlines.

Between the two lies a house of which only the entrance hall is walked into: `hallOnlyPlan({ outline, storeys, hall, door })` (`geometry/premises/hall-only-plan.js`) makes its plan, the rooms round the hall shut and there behind their windows.

**A closed house is opened** by `openShell(plan, floors, { style, lifts })` (`geometry/premises/residence-floor.js`): `floors` has the `rooms` and `stairs` of each floor by its number, 0 the ground floor, -1 the cellar. Its fronts stay as they were; painted leaves go where a door of its own stands now. A floor that is not told keeps its one empty room.

For a tower with staggered windows, `slabHouse` in `geometry/premises/slab-house.js` varies their widths and panes with the seed. Give it
`window: { width: 1.75, panes: [1, 3], head: 2.6, blade: { upright: true, at: 0.36 } }` for one size and pattern with a vertical shade.
The centres still vary and leave at least 15 cm of stone to either side in each bay.

### Stepped houses

At the place level, `steppedHouses` repeats a shell with staggered windows and a number over each door. Give each house the local `out` coordinate of its street edge. The path runs from `way.from` to that z on either side of the house. A house can change individual fields of `sign`, `way` and `around`. Each list in `around` replaces the shared list, so `flights: []` leaves a level approach. Heights in `around` are relative to the house floor. Use `ramps` for a continuous slope.

[Run the two-house example](catalogue/geometry-premises-s-z.md#a-row-of-houses-with-staggered-windows-and-stepped-approaches) with one level entrance and one raised three steps.

## A house where many live

A student residence, a hostel or a boarding school is long corridors with alike rooms, each behind a window that the front already has. `linesBetween(middles, from, to)` sets the walls midway between the windows, and `bedroomsAlong` makes the rooms between them, each for as many as it has room for (`sleepersIn`), no two neighbours alike:

```js
import { bedroomsAlong, linesBetween } from 'roamwright/geometry/premises/residence-floor.js';

const lines = linesBetween([1.5, 4.5, 7.5, 10.5], 0, 12); // the middles of the windows along x
export const floor = {
  cut: 'z',
  at: [2, 6],
  parts: [
    { name: 'kitchen', use: 'sharedKitchen', doors: ['way'] },
    { name: 'way' },
    { cut: 'x', at: lines.slice(1, -1), parts: bedroomsAlong({ along: 'x', lines, window: 10, walk: 6, to: 'way', first: 101 }) },
  ],
};
```

- One needs 2.7 x 3.2 m, two 2.7 x 4.85 m or 3.3 x 4.3 m, three 4.25 x 4.6 m, between the walls. `most` lets fewer live there.
- A whole house is a table: `residenceHouse(shell, { floors, stairs, bedrooms, looks, seed: 4 })` (`geometry/premises/residence-plan.js`). In its cuts `{ row: 'x', lines: { wall, from, to }, … }` is a row of bedrooms that finds its walls between the shell's own windows, `uses: ['studyHall', 'sharedKitchen']` changes from floor to floor, `opens` names the rooms a passage has no wall to, `ground` and `above` tell the two apart, and `looks` is the finish of a room by its use. `examples/bilkent/data/yurt-78.js` is such a table of 439 rooms.
- In a recessed entrance made with `entranceWing`, put the landing first in `more().aprons`. Its surface, colour and wear continue under the porch to the threshold.
- Give houses with the same plan different seeds. A residence passes its `seed` on as `style.furnishingSeed` for every floor. In any building this varies table settings, chairs and wall dressings. Zero keeps the arrangement by room number.
- To mix finishes on furniture of one size use `style: { things: { paddedChair: [{ cloth: 0x633528 }, { cloth: 0x314565 }] } }`. A room furnished by its use chooses for each chair, keeping the seat and back alike. Repeat a finish in the list to make it more common.
- `sharedKitchen`, `eatingRoom`, `laundry`, `showerRoom`, `studyHall` and `televisionRoom` are what a floor shares (`geometry/rooms/dwelling-uses.js`). `bedroom({ sleepers, isMirrored, covers, left })` is one room by itself; `left: 0` is a room nobody has moved into.
- `residenceDressing({ curtain, notices })` (`geometry/premises/residence-dressing.js`) hangs curtains and radiators at the windows, for `style.dressing`.
  Windows that stand close together share one pair of curtains (`joins: 0.7` in a dressing's row): each half is pushed to its end of the rod and falls in close folds to the sill. The thing `curtain` takes `drawn` (how far) and `tied: 0.6` for one caught in with a band.
- Every bedroom is somebody's: `bedroom({ seed, left })` asks `belongings` (`geometry/rooms/belongings.js`) what this one has: how full the shelf is, a lamp, a laptop, prints or small lights over the bed, shoes before it, a soft toy, a box on the wardrobe, now and then a rack of clothes to dry (`dries`, in what share of the rooms; `bedrooms: { dries: 0 }` of a `residenceHouse` for none). `left: 0` is a room nobody has moved into. For a room of your own, spread its answer into your rows (`...hers.bed` on the bed, `...hers.walls` beside it). A thing without seats takes `down: { many, of, before: true }`: what lies on the floor before its front.

## Whole buildings to read

`examples/bilkent/buildings/` has buildings of a university of today as such plans, one a file, each with what stands `around` it: an office tower of eight storeys, lecture rooms, laboratories round a court, a refectory over its kitchen, a café. `test/bilkent-doors-and-walls.test.js` tries every file laid there: a visitor goes in and out by each door, walking and flying, the revolving ones too, past the furniture, and is held by every outer wall on every storey. Write such a test for a place of your own, and let it count its tries.

## Reading a plan by itself

| You have                           | You call                                                                                                                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a plan                             | `readBuilding(plan)` (`geometry/premises/building-plan.js`): its rooms, walls, doors, stairs and fronts, and an error that names the room where something cannot stand |
| a walker and no picture            | `createPrismField(buildingSolids(readBuilding(plan)))` (`building-solids.js`, `motion/solids/prism-field.js`)                                                          |
| a building seen from afar only     | `buildOutside(readBuilding(plan))` (`building-outside.js`)                                                                                                             |
| the ground before its doors        | `groundAround(plan, around)` (`around-house.js`): areas and flights for `layGround`, levels for `workedHeights`                                                        |
| its light on the ground by night   | `frontGlows(building)` (`front-glows.js`): what falls out of its doors and low windows, for `more` of `lightStreets`                                                   |
| its light on the ground by night   | `glowsOutside(plan)` (`geometry/premises/glows-outside.js`): its door lamps, the lamps of its courts, lit eaves and glazed fronts, `more` for `lightStreets`           |
| a question what is seen from where | `createRoomSight(readBuilding(plan))` (`room-sight.js`)                                                                                                                |

All of it but the pictures runs in a worker and in Node. A plan is plain data, with no functions in it. Metres everywhere, heights upwards; a plan has its own frame, `[x, z]`, x to the right (east when it is not turned), z towards the reader (south). Colours are `0xrrggbb`.

## The smallest one

```js
const plan = {
  name: 'Reading room',
  at: [0, 0], // where [0, 0] of the plan stands in the world
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]], // the outer face of its walls, either way round
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8, leaves: 2 }] } }],
};
```

## The whole

| Word              | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | If not said                      |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `name`            | on the map and when it is looked at                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | needed                           |
| `at`, `y`, `turn` | where the plan's `[0, 0]` stands in the world, the height of its ground floor there, how far it is turned (radians about the upright, as every `yaw`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `[0, 0]`, 0, 0                   |
| `outline`         | the outer face of its walls, `[[x, z], ...]`; a round end is a row of points                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | needed                           |
| `cellars`         | how many of its storeys lie under the ground floor                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 0                                |
| `grounded`        | whether the land comes up to the storeys that reach out past the lowest one, as on a slope: their walls go down into it, and do not hang over it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | false                            |
| `storeys`         | from the lowest up, below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | needed                           |
| `front`           | its outside: wall, windows, piers, crown, below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | rendered wall, windows every 3 m |
| `fronts`          | where one wall is otherwise: `[{ near: [x, z], ...words of front }]`, the outer wall nearest to that point                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `[]`                             |
| `roof`            | `{ kind: 'flat' \| 'pitched' \| 'sloped' \| 'barrel' \| 'gabled' \| 'folded', slope: 0.5, eave: 0.5, surface, colour, gutter: true, parts: [outline, ...] }`; `gables`, places `[x, z]` on the edges of its parts where a pitched roof does not slope in but ends with a wall that goes up to it (`gable: { surface, colour, wear }`, the wall under it unless told); `flat: { surface, colour }`, what lies over the rest of the house beside such parts, felt unless told; `gutter` hangs a channel of zinc under the eaves of a pitched roof (`{ surface, colour, wear }` for another), and `services: { pipes }` of `around` brings the pipes down from it; `parts` cuts a pitched roof over an outline that is not convex into convex ones; `surface: 'pantiles'` lays tiles along the slopes with caps on ridges and hips, `chimneys` (a count, or `[[x, z], ...]`) stands chimneys on it, each as `stack` says; `soffit: { surface, colour, wear }` finishes its edge and underside; `parts: 'wings'` (`wingsOf`) finds the wings, none narrower than `least: 2` metres. A `'sloped'` roof is [told slope by slope](#a-roof-told-slope-by-slope). `'barrel'` is one low curve from eave to eave over four corners: `{ rise: 1.5, eave: 0.6, over: 0.4, ends: { surface, colour } }`, `over` past its ends and `ends` what closes them. `'gabled'` has two slopes. Give `slope` or a fixed `rise`, `verge` past its ends, `gable` and `soffit` materials, one `colour` or a pair, and optionally `seams` in metres. Both kinds take four corners per part and run along the longer side unless given `along: [x, z]`. For example, `roof: { kind: 'gabled', along: [1, 0], rise: 2, verge: 0.3 }` runs east to west. `parapet: true` leaves the front's crown standing round a roof that slopes, as where tiles lie low behind a wall (give it an `eave` of about -0.3). `houses: [{ at: [x, z], wide, deep, high, turn, surface, colour, panes: [2, 2] }]` stand out of a roof of any kind: the heads of stairs and lifts, chimneys. `kind: 'folded'` lays sheet metal in one low fold with deep eaves over a flat roof (`ridge` and the other words of `buildFoldedRoof` in `geometry/premises/folded-roof.js`). Set the front’s `crown` to `{ kind: 'none' }` | flat, behind the front's parapet |
| `style`           | what every room has that does not say: `floor`, `wall`, `ceiling`, `door`, `lamps`, `rail`; `rail: { high, colour, hand, filled: true }` is a closed balcony with both faces visible over an open court, `glass: true` in place of `filled` puts panes between its posts; `doors` tells doors by what is behind them; `dressing`, `called` and `things`: see [the small things](#the-small-things-of-every-room)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | below                            |

## A roof told slope by slope

A tent of unequal slopes, one that ends in a step, a hall whose ceiling is the underside of its roof:

```js
import { roundOpening, roundSlopes } from 'roamwright/geometry/premises/sloped-roof.js';

const eaves = [[-5, -5], [-5, 5], [5, 5], [5, -5]], // prettier-ignore
  opening = roundOpening({ far: 1.4 });
export const plan = {
  name: 'Pavilion',
  outline: [[-4, -4], [-4, 4], [4, 4], [4, -4]], // prettier-ignore
  storeys: [
    {
      height: 5.2,
      rooms: {
        name: 'hall',
        lamps: null,
        doors: [{ at: [0, 4] }],
        ceiling: {
          ...{ follows: 'roof', high: 4.4, colour: 0xf2efe6 },
          boards: { wide: 0.28, gap: 0.022, colour: 0x8a4e30, level: false },
          beams: [
            { line: [[-2, -2], [-2, 2], [2, 2], [2, -2]], closed: true, wide: 0.45, deep: 0.35 }, // prettier-ignore
            { line: [[2, 2], [4, 4]], wide: 0.45, deep: 0.3 }, // prettier-ignore
          ],
        },
      },
    },
  ],
  roof: {
    ...{ kind: 'sloped', surface: 'pantiles', colour: 0xb4694a, thick: 0.3 },
    slopes: roundSlopes({ top: 5.5, low: 3, eaves, opening }),
    lantern: { outline: opening, foot: 4.8, curb: 0.4 },
  },
};
```

- **`slopes`** are flat, convex pieces `[[x, y, z], ...]`, counter-clockwise from above, metres over the ground floor. `roundSlopes` makes them from the eaves round one point, but for an `opening` round it: a corner farther out has the flatter slopes, two corners in one direction from the middle are a step, whose wall is built (of the `step`'s stuff, `{ surface, colour, wear }`). `overSlopes(slopes, laid)` lays others over them, as a strip of tiles along a step or the roof of a dormer, and cuts away what lies beneath. The storey is told as high as the walls would go without a roof: walls, piers, panes and columns end at its underside.
- A slope of other stuff than the roof is `{ points: [[x, y, z], ...], surface, colour, wear }`: tiles over a loft, felt over the level part beside it. **`seams: 0.5`** lays raised seams up the fall every so many metres, for a roof of sheet. An outer wall under the roof goes on up to it, but for one whose front says `crown: { kind: 'none' }`, for the whole wall or for its last storeys: say it over a porch cut into the house.
- **`thick`**, **`edge`** `{ high, surface, colour }` (the board along every free edge), **`gutter`** `{ wide, deep, colour }` along level ones, **`caps`** `{ wide, high, colour }` over hips; `null` leaves the last two out. **`under`** `{ surface, colour }` is what one sees under the eaves, or `under: { boards }`: eaves that reach far out are a veranda, and its piers are things or `colonnades` of `around`.
- **`lantern`** `{ outline, foot, curb, rise, colour, glass }` glazes the opening its slopes leave: the day falls through it, one sees in from above.
- **`ceiling.follows: 'roof'`** makes the underside of the roof the room's ceiling, level at `high` where the roof is higher.
- **`ceiling.boards`** `{ wide, gap, drop, surface, colour, behind, leave: [outline, ...], along, level }`: boards with open joints along the eaves, under any ceiling; `leave` keeps panels free for what is let into them, `level: false` all of its level part.
- **`ceiling.beams`** `[{ line, closed, wide, deep, colour }]`: their undersides rise with the ceiling, their corners are mitred. For an open steel beam use `{ line: [[0, 3], [12, 3]], deep: 0.7, lift: 0, lattice: { chords: 2, bay: 0.9, chord: 0.04, lace: 0.02 } }`. The upper chord follows the ceiling at `lift` metres above it. The lattice takes the tube sizes and spacing of `layTruss`.

## A storey

`{ height, rooms, outline?, stairs?, name?, roomPrefix?, front? }`: `height` from its floor to the next one's. `outline` only where it is smaller than the building's (a terrace lies on what is left free). `front` is what its windows and wall say otherwise; `front: null` has no windows.

A storey's `name` appears in lifts and on the stairs. Its `roomPrefix` changes the numbers generated on room plates alone. For example, `{ height: 3.4, name: '2', roomPrefix: 'W-2', rooms: { name: 'study', use: 'office' } }` gives the first office number W-201 on floor 2.

**`rooms`** is a room, or a cut into parts, each a room or cut again:

```js
const rooms = { cut: 'z', at: [6, 8.4], parts: [ // cut by lines z = 6 and z = 8.4, from the smaller number to the larger
  { cut: 'x', into: 5, part: { name: 'class', use: 'classroom', doors: ['corridor'] } }, // five equal ones: class1 ... class5
  { name: 'corridor' },
  { cut: 'x', at: [10], parts: [{ name: 'hall' }, { name: 'office', doors: ['corridor'] }] },
] };
```

- `cut: 'x'` cuts by lines of equal x, `cut: 'z'` of equal z. `at` holds the lines in the plan's own metres, so one line may be checked against the map. A slanting one: `{ line: [[x, z], [x, z]], parts: [left, right] }`, as one looks from the first point to the second.
- For a bent partition, use `{ inset: [[2, 0], [2, 4], [5, 4], [6, 3], [6, 0]], parts: [inside, outside] }`. The first part takes the floor inside that outline, clipped to the current partition. The second takes what remains. Each must have some floor and can be cut again. For an upper gallery use `{ name: 'well', over: 'hall' }` inside and `{ name: 'gallery', sides: { well: 'open' } }` outside. A corner shop and a winding passage can share a floor this way too.
- Cuts run to the outline, whatever its shape, and lie in the **middle** of the inner walls. An outer wall lies wholly within the outline.
  So what hangs on a wall stands that far from its line: half of 0.15 m on an inner wall, the **whole** of `front.thick` (0.35 m) on an outer one. What is told nearer, with its back inside the wall and `y` over 0.3, is set on the wall's face.
- Rooms that no cut gives: `rooms: [{ name, outline: [[x, z], ...] }, ...]`, which together fill the storey.

**Floors that are alike** are told once. `storeyRooms(pattern, told, { uses, use, words })` (`geometry/premises/storey-pattern.js`) takes one floor with places left open, `{ slot: 'north', to: 'corridor' }`, and a row of rooms for each, by name or as `[name, use, door]`; whatever else a floor has of its own is told by the room's name, and `{floor}` and `{name}` stand for words in every text:

```js
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';

const FLOOR = { cut: 'z', at: [6, 8.4], parts: [{ cut: 'x', into: 3, parts: [{ slot: 'north', to: 'way' }] }, { name: 'way' }, { slot: 'south' }] };
const floor = (sign, told) => storeyRooms(FLOOR, told, { uses: { office: { use: 'office', sign: '{name}' } }, use: 'office', words: { sign } });
const storeys = [
  { height: 3.6, rooms: floor('1', { north: ['{sign}01', '{sign}02', ['wc', 'washroom']], south: 'hall' }) },
  { height: 3.6, rooms: floor('2', { north: ['{sign}01', '{sign}02', '{sign}03'], south: { name: 'hall', over: 'hall' } }) },
];
```

**Corners may be sharp**: where two walls meet in a narrow angle the floor stays within the room; a stretch of wall shorter than the walls are thick is swallowed by those beside it.

## A room

| Word         | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| `name`       | its name within the storey, by which others speak of it; the same name may stand in another storey                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `doors`      | its ways out, below. Each door is told once, by one of its two rooms                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `sides`      | how it is parted from a neighbour where that is no wall: `{ hall: 'open', lab: 'glass' }`. `'open'` leaves the wall out (and puts a rail where one would fall), `'glass'` is a glazed wall, `{ arches: { across: 3, tiers: [{ foot: 0, high: 2.9, wide: 2.6 }] } }` a wall one goes and sees through between its piers, with the words of `piercedWall`, `{ glass: { ... } }` and `{ windows: { ... } }`: [below](#a-room-seen-from-the-next). `{ open: { gates: [[[x, z], [x, z]], ...] } }` is open and its rail leaves those ways free, where the steps of a stand or a stage come up to it; where the top of the rows below lies level with the gallery, people of the house come and go through it, down the aisles to their seats (`peopleIndoors`). Told once, by either                                                                                                                                                                                                                         |
| `over`       | `'hall'`: it is the upper part of the room of that name in the storey below, and has no floor. A gallery round it says `sides: { hall: 'open' }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `openFront`  | `{ name: 'arcade', openFront: true }` opens each side facing the street. Above ground the floor keeps a metre of parapet. Set `sides` separately for the side towards a court. Doors keep their jambs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `sky: true`  | a court or a roof terrace: open above, its walls are outer walls with the front's windows; a neighbour's `sides` towards it may say `'glass'` or `'open'`. **A court through several storeys** is told in each: `{ name: 'court', sky: true, floor, things }` in the lowest, `{ name: 'court', sky: true, over: 'court' }` in every one above; there an `'open'` side has a parapet of one metre. On the front set `parapet: false` to show the rail alone, as in `fronts: [{ near: [10, 16], parapet: false }]`. Where a court touches the building's outline it is a yard, open to the land. By night it has the light of its own lamps (`things` as `bulbString` and `wallGlobe`): they light the furniture in it, and its floor and walls by `glowsOutside`                                                                                                                                                                                                                                         |
| `floor`      | `{ surface, colour, wear, stripes: { colour, wide: [0.9, 0.45], along: 'x' } }`: `stripes` lays every other band of another stuff, `wide` of the floor's own and of that; `patches: [{ outline, surface, colour, wear }]` lets fields of another into it, a carpet or boards. `tile` is the side of one tile, or the breadth of one board of `parquet`, in metres. Set `turn` on the floor or the stripes to rotate the pattern in radians, for instance `Math.PI / 4` for diagonal tiles. `inlays:[{ line: [[x, z], ...], wide: 0.3, surface, colour }]` lets strips of others into it at any slant (or `outline` in place of `line` and `wide`), a later one over an earlier. Out of doors too                                                                                                                                                                                                                                                                                                        |
| `wall`       | `{ surface, colour, wear, dado: { high, surface, colour, wear, line: { colour, high } }, skirting: { high, out, surface, colour }, casing: { wide, out, colour }, lines: { from, every, many, high, out } }`: `dado` a band of other paint, of boards (`wood`) or of varnished sheets (`veneer`) up to `high` with a `line` along its top, `skirting` the board along its foot (`true` for one of the wall's own stuff), `casing` the frame round each doorway, `lines` so many battens along it one over another; told in `style` every room has them, `dado: null` leaves one out. What is `over` another room has a band only by its own words, a hall painted up to its windows for instance. `walls: [{ near: [x, z], ... }]` for one that is otherwise                                                                                                                                                                                                                                            |
| `ceiling`    | `{ surface, colour, high }`: `high` where it hangs lower than the storey: the walls of a hall through two storeys go on past it, and a window that reaches over it gets a board behind its top; `null` for the bare slab; `'open'` for none at all and no roof over it either: a skylight stands there, as a thing of `around`. `follows: 'roof'`, `boards` and `beams`: [below](#a-roof-told-slope-by-slope)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `blind`      | `true`: no window, whatever its front has in a row there                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `rooflights` | `[[x, z, wide, deep], ...]`, glass let into the flat roof over a room of any storey that has none above it there: ceiling and roof are cut, the shaft is lined and the day falls in. Or `{ at: [...], high: 0.25, frame: 0.1, round: false, colour, lining, glass, pitched }`: how far it stands out of the roof, its frame, whether it is round, and the colours of the frame, the shaft and the glass as it looks from afar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `lantern`    | a dome or barrel vault over a hall: under a dome the ceiling rises in facets to a ring that carries a dome of glass, and the roof outside falls to every side of the room: see [A lantern](#a-lantern)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `lamps`      | `{ every: 3, colour, power, size }`, a grid of ceiling lamps; `every: [1.6, 3.2]` has them otherwise along x than along z, over each aisle between shelves for instance. Optional `size: [1.5, 0.18]` sets the casing along x and z in metres, a single number gives the diameter of a round downlight. A metal `rim: { out: 0.035, deep: 0.03, colour: 0x4a4642 }` sits inside that diameter, with `out` its width and `deep` its depth in metres. A strip clears the columns, other lights and edges of its ceiling. Under a sloped ceiling a level lamp hangs at the lowest corner of its casing. Use `null` for none. They shine down, and together they make the tables of any room equally bright, however many there are and however high they hang (some 400 lux); `power: 0.5` is half of that. `bounce: 1` lets the floor throw their light back up as much as its colour does: a room with a pale floor gets a pale ceiling; 1.7 counts white walls in too, and by itself nothing is counted |
| `columns`    | `{ every: [6, 6], at?: [[x, z], ...], wide: 0.45, round: false, surface, colour }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `use`        | one of the engine's `ROOM_USES` by name (`'classroom'`, `'office'`, `'refectory'`, ...), or a list of the same form. Its front wall is the one with the room's first door; `towards: '-x'` says which way those in it look instead, so that a board does not hang in the windows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `things`     | rows as `furnishRows` takes them, `{ thing, places: [[x, z, yaw], ...] }`, **in the plan's own metres**, `y` over the floor; what is told into the wall behind it is set before that wall                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `style`      | what its things are told, those of its `use` and its own, if a row does not say otherwise: to all (`wood: 0x5a4030`) and to one kind by its name (`table: { wide: 2.6 }`), in that thing's own words. Nothing of a `use` is set on a stair, before it, on a column or in a doorway                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `serves`     | what a room is for in one word, where its `use` is a list of its own: `serves: 'classroom'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |                      |
| `sign`       | what is on the plate beside its doors, if its name is not a number already; `null` for no plate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | the next free number |
| `dressing`   | another list of small things than its house's, or `null` for none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | the house's          |
| `hall`       | the words of `tieredHall`, for a room that rises in rows, with `foot: [x, z]` the middle of its stage and `yaw` the way its seats look. The room rises over its own floor: give it a high storey, or an `over` above. `seats: 300` asks for as many rows as so many people fill, as far as there is room; without `foot` its stage is at the wall across from the door. `floor: { stepLight: 0xffb45f }` lights the nosing of each raised step in the aisles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `raised`     | a part of the room some steps higher, which its `use` then furnishes in place of the rest: `{ area: [x0, z0, x1, z1], high: 0.5, steps: [{ at: [x, z], wide, many }], wall: { high, thick, color, top }, wood, side }`. `at` is a place on its edge, `wall` what runs along the free edges (`null` for nothing). Things told with their own `y` stand on it as on any floor (`geometry/premises/raised-floor.js`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | the floor is level   |

A court open to the sky on the lowest storey may have a lower centre. Give the room
`sunken: { area: [1, 1, 11, 9], depth: 0.36, steps: 3, tread: 0.4 }` to step down 36 cm from the walks on all four sides.
The rectangle reaches the outside edges of the top treads. Leave room beyond it at the doors.
The floor's paving continues below. Set things there at `y: -0.36` and leave the steps clear.
`surface`, `colour`, `wear` and `rail` in `sunken` are those of `layFlight`.
Use `sunkenCourt` in `geometry/premises/sunken-court.js` for the flights, rails and floors by themselves.

Give `floorRise` in metres above the storey to lift a whole room. A `raised` platform within it starts at that floor. The next floor stays where it was.
Keep stairwells between storeys at their normal levels. Keep open sides level too.
A door to a lower room or level sky court gets a flight there, centred on the actual opening.
Its sill and the floor under the visitor and the crowd all rise together.

```js
const lobby = {
  name: 'lobby', floorRise: 0.36,
  doors: [{ to: 'yard', wide: 2, steps: { count: 3, width: 6, tread: 0.32, landing: 1.6, returns: true } }],
};
```

The `landing` includes the last tread. The `width` is at the foot.
With `returns`, the treads wrap round both ends and the landing narrows by a tread on each side per rise.
Give `steps` the `surface`, `colour`, `wear` and `rail` of `layFlight`.
For a flight by itself, `stepPrisms` in `geometry/premises/entrance-steps.js` gives its floors and rails.

Set `rooflights.pitched: true` for a glass ridge over the opening. Its default `rise` is 2.4 m above the frame. The ridge runs the longer way unless `along` is `'x'` or `'z'`. Set `every` for the maximum spacing of rafters, `panes` for the number up each slope, `rafter` and `bar` for their half thicknesses and `colour` for the steel. With `pitched: { truss: 6, tie: 0.12 }` the trusses stand about 6 m apart and their ties hang 12 cm below the frame.

`surface` is one of the town's (`SURFACE` of `city-surface.js`): `paint`, `render`, `concrete`, `brick`, `stone`, `granite`, `flags`, `tile`, `wood`, `veneer` (sheets of thin wood, varnished), `panel`, `metal`, `cloth` (a carpet), `felt`. A floor of `flags` with a `seed` of 10 or more is laid in squares of stoneware that many centimetres a side. **`cladding`** is smooth sheets hung on a wall in line, with dark open joints: `front.wall: { surface: 'cladding', colour, wear, seed: 105 }`, the `seed` their module in centimetres; bands, piers and a crown of `cladding` on that wall go on in the same joints, whatever their colour. **`slabPanels`** lays slabs in courses or hangs them upright. Set `slab: [wide, high]` in metres (default 1.2 by 0.6). Matching trim uses the wall’s sizes.

**A polished floor** is of `marble` (clouds and thin veins) or `honedTravertine` (level beds), both laid in slabs: `floor: { surface: 'marble', slab: [0.9, 0.6], colour, wear: 0.05 }`. It mirrors the lamps of its ceiling as far as it is smooth: `wear` dulls it, `sheen` says it by itself, radians that the light spreads (`sheen: 0.2` on waxed vinyl, `null` for none). The lamps in the floor cost one draw to a room, whoever looks (`floorGleams`, `geometry/premises/floor-gleams.js`).

`slab` and `tile` are refused with a `RangeError` on a stuff that cannot show them, and the message says which can (`SIZED`, `geometry/builder/stuff-seeds.js`). Where one stuff goes over another, a dado over its wall for instance, `stuffOver` takes over everything but the size of the slabs.

### A room seen from the next

A study room, an office or a ward often shows itself to the hall before it. Two words of `sides` do that, and both are looked through and not walked through; the doors stand where the rooms tell them.

```js
const rooms = { cut: 'x', at: [4], parts: [
  // a plain wall with framed windows on either side of the door
  { name: 'study', doors: ['hall'], sides: { hall: { windows: { sill: 0.95, head: 2.1, wide: 1.2, frame: { colour: 0x7a3d22 } } } } },
  // or timber posts with boards to the elbow and glass over them
  { name: 'hall', sides: { archive: { glass: { of: 'wood', colour: 0x8f4a24, every: 0.8, rails: [2.1], panel: { high: 0.95 } } } } },
] };
```

- `windows` takes the words of `INNER_WINDOWS` (`geometry/premises/inner-windows.js`): `sill` and `head` in metres over the floor, `wide`, `apart` the least wall between two, `panes: [columns, rows]`, `frame: { of, colour, wear, wide, bar }`, `over` so many metres of glass over each door (with `wide: 0` nothing but that). They are set evenly in what the doors leave; a short wall gets one narrower window or none.
- `glass` takes those of `GLASS_WALL` (`geometry/premises/partition-faces.js`): `of`, `colour` and `wear` of the posts, `every` metres one of them, `post` its thickness, `rails` across at so many metres, `panel: { high, of, colour }` boards at the foot.
- A bent side works like a straight one: each chord is parted by itself.

A column in such halls is often painted darker to the elbow: `columns: { at, wide, colour, dado: { high: 1.25, colour: 0xaaa88f } }`, with the words of a wall's `dado`.

## The green about a house

Plant hedges, thujas and bushes in rows. A hedge has leaves up close and a simpler crown in the distance. Add its footprint to the same `spaces` registry the player uses so walkers go round it.

```js
import { Matrix4 } from 'three';
import { plantOut } from 'roamwright/geometry/plants/house-green.js';
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';

const garden = createWorldGarden({ parent: world.worldGroup, frame: new Matrix4() });
const rows = [
  { hedge: [[0, 0], [8, 0], [9, 5]], wide: 0.85, tall: 1.75, leaf: 0x3a4a2b },
  { shrub: 'thuja', leaf: 0x66753c, places: [[-2, 1, 1.4, 2.7]] },
];
addHouses(spaces, plantOut(garden.plant, rows, { ground: world.land.groundAt }), { room: 0.2 });
garden.stand(); // and `garden.update(seconds)` each frame, for the wind
```

What is clipped to a shape no plant grows in, a ball on its stem or a cone in a tub, is a thing: `clippedBush` ([make a thing](make-a-thing.md)).

## The small things of every room

For fittings that face each other across an aisle, `mirrorPlaces` gives each position followed by its reflection, including the turn. Use `paired: false` for the opposite side alone.

```js
import { mirrorPlaces } from 'roamwright/math/plane/turned.js';

const benches = { thing: 'bench', places: mirrorPlaces([[2, 3, Math.PI / 2]], { axis: 4 }) };
```

For a rack of playback equipment, put this in `things`. The weights in `bays` divide its height from the bottom up. Each entry of `units` selects the face of the corresponding `rackUnit` on the `equipmentFrame`. An omitted entry gets a random instrument.

```js
const rack = {
  thing: 'equipmentRack',
  places: [[1, 2, 0]],
  wide: 0.6,
  high: 1.1,
  bays: [2, 1, 4],
  units: [{ kind: 'deck' }, { kind: 'patch', cords: [[2, 12, 0.18]] }, { kind: 'monitor', glass: 0x313735 }],
};
```

Each unit takes its own `color`. A patch cord joins two numbered sockets and hangs by a given drop in metres. A fourth value gives its colour. Count from zero along the top row then the lower one. Each row holds one socket per 23 mm of clear width, with a minimum of four. Leave space below and in front for the loops.

A gallery can have a metal hand and twin posts. Use `style: { rail: { glass: true, paired: true, tube: true } }` on the building. Omit `glass` for horizontal bars. Omit `tube` for a wood hand. To paint rails over an open court separately, use `style: { rail: { filled: true, colour: 0xb99c79, courtColour: 0xbacbd6 } }`. Both sides of the court parapet take that colour. Indoor rails keep `colour`.

On the room facing a drop, `wall: { fascia: { every: 3, square: 0.46, vents: true } }` trims the exposed edge of the floor below the rail. It trims the face of a lower ceiling across an open side too. Use `ceiling: { high: 3.5 }` in the room behind it. The solid part of a lowered flat ceiling stops flight at that height. `ceilingOver(building, room)` in `geometry/premises/building-solids.js` gives its pieces before the walls take their thickness. Wells and lights remain open. For the edging alone see `trimFascia` in `geometry/premises/gallery-trim.js`.

Columns take the same joints as walls. For sheet metal use `columns: { round: true, surface: 'steel', joints: { every: 2, high: 0.018, colour: 0x474747 } }`. One course runs to the next, with no raised band.

For level seams in a wall of boards, use `wall: { surface: 'wood', colour: 0xd3a16e, joints: { every: 0.6, high: 0.012, colour: 0x745132 } }`. Each joint takes the last `high` metres of a course. The courses begin at the floor and start again above a dado. Set `joints: null` on a plain dado. The narrow strips follow corners and stop at openings.

A room that has only its tables and chairs looks like a model of itself. `style: { dressing: 'today' }` gives every room of a house what nobody tells of each: a switch beside its door, a plate with its number on the corridor's side, blinds of different lengths in its windows, radiators under them, sockets along its walls, a bin, a projector over the desks of a classroom, detectors, grilles and cameras under the ceilings, exit signs over the ways out, extinguishers and alarm boxes along the corridors. They go where the room's own doors, windows, walls, lamps and furniture leave room, the same each time.

`'today'` is a list of rules (`DRESSINGS` in `geometry/premises/room-dressing.js`), and `'old'` another, with torches and curtains. A world gives its own list, or adds to one:

```js
import { DRESSINGS } from 'roamwright/geometry/premises/room-dressing.js';

const style = {
  dressing: [
    ...DRESSINGS.today,
    { thing: 'pegRail', at: 'corner', in: ['office'], up: 1.6, beside: 0.3 }, // from the corner of each wall
    { thing: 'wallTorch', at: 'wall', in: 'ways', every: 5, up: 1.7 }, // one every five metres of free wall
    { thing: 'shelf', at: 'window', under: true, fits: 0.9, each: 2 }, // under each window, as wide as nine tenths of it
    { thing: 'mapSheet', at: 'wall', bare: 5, up: 1 }, // wherever a wall has nothing for five metres; last in the list
  ],
  called: { classroom: 'Lecture room', office: 'Teacher' }, // the small line on the plates, by use
  things: { wood: 0x6b4a30 }, // what the things of all its rooms are told, as a room's own `style`
};
```

A projector aimed at a wall, `{ thing: 'hungProjector', at: 'ceiling', before: 'back', beside: 2.8 }`, hangs from the ceiling over that spot. Under a gallery it hangs low. Beyond the gallery it reaches the upper storey. A lamp, roof light or open sky leaves no fixing there. To find the solid pieces of one ceiling, use `ceilingParts(building, room)` from `geometry/premises/room-faces.js`.

What people leave behind is told the same way: `{ thing: 'coatOver', at: 'seat', of: ['shellChair'], over: true, chance: 0.12 }` hangs a jacket over one chair in eight, `oneOf: { text: [...] }` gives each notice or poster one of a list of texts, and `joint: 'top'` hangs a thing by its top instead of standing it on its foot. In a hall that rises in rows (`hall`) what hangs `at: 'wall'` climbs with them; where the hall goes up through the storey above (a room `over` it), it climbs on past its own storey, on the wall of the room above and never over a window there.

A department shows what it does: `{ thing: 'showcase', at: 'wall', in: 'ways', every: 14, most: 2, lies: true, told: { wide: 1.3, deep: 0.42, holds: ['globe', 'microscope', 'wonCup'] } }` fills the shelves of a case (or of a rack) with things by chance, none higher than its shelf.

A school or a university has all this ready: `schoolDressing` (`geometry/premises/school-dressing.js`) is `today` with notice boards, benches, timetables, posters, plants, showcases, a lecture hall's padded walls and what somebody has left behind, and takes the house's own words and things; `SCHOOL_DOORS` are its doors by what is behind them:

```js
import { SCHOOL_DOORS, schoolDressing } from 'roamwright/geometry/premises/school-dressing.js';

const style = { dressing: schoolDressing({ notices: ['Choir\nnew voices\nTuesday 18.00'], shows: ['globe', 'microscope'] }), doors: SCHOOL_DOORS };
```

What hangs in a stair house is told `at: 'stair'`, with `up` over the treads, so that a row of pictures climbs with the flights; `part: 'landing'` hangs it only where one turns. `storey: 'letters'` tells that part of a thing the storey's name:

```js
const stairs = [
  { thing: 'wallName', at: 'wall', in: 'stairs', up: 1.75, most: 1, storey: 'letters', told: { letters: { high: 0.55 } } },
  { thing: 'framedPicture', at: 'stair', part: 'flight', every: 1.4, up: 1.7, joint: 'middle' },
];
```

`at` is `'door'`, `'window'`, `'wall'`, `'corner'`, `'ceiling'`, `'stair'` or `'seat'`, and `in` says which rooms: `'rooms'` (that have a `use`), `'ways'` (that have none, and corridors furnished as a `studyCorridor`), `'stairs'` (from which one goes up or down) or a list of uses. The rest of the words are told beside `Dressing` in the module.

A school of art has a list of its own: `dressing: artSchoolDressing({ texts })` (`geometry/premises/art-school-dressing.js`) adds the students' work to the corridors, halls and stairs, pinned up, framed and on plinths, lockers and benches between, shelves and pictures in the offices, and leaves no wall bare for more than two or three metres. In a hall whose rows rise only what hangs over three metres is set: its `roundSpeaker`s.

For a passage with many doors, use a single list of rules. Give `artSchoolDressing` a `waiting` object with the options for a `paddedBench`. It finds room for up to two benches and a fire point before placing display stands. This room needs no separate `use`.

```js
import { artSchoolDressing } from 'roamwright/geometry/premises/art-school-dressing.js';

const passage = {
  name: 'passage',
  dressing: artSchoolDressing({ waiting: { wide: 1.86, cloth: 0x473b36 } }),
  style: { extinguisher: { cabinet: true } },
};
```

The walls themselves are used too: `wear` in a room's `wall` says how much chairs have rubbed them at the height of their backs and shoes have kicked their foot (0.12 is a school in term, 0.4 one
that waits for its painter). A floor's `wear` shows where most feet go: from door to door, to the stairs, along the middle of a corridor (`walkedLines`). No rain runs down them and no street splashes them, as outside. They are darker where two meet.

How chairs were left and what lies on the tables is told in a `use`, by `askew`, `left` and `down` (`Placed` in `geometry/rooms/room-uses.js`). What a use says is `needed` and finds no place in a room, `fitRoom` names in `missing`: ask it of all your rooms in a test.

`style.doors` says how doors look by the use of the room behind them, in the words of a door's `look`; `rooms` is for uses it does not name, `ways` for a door between two corridors:

```js
const style = {
  door: { color: 0x8d6a45 }, // all of them
  doors: {
    classroom: { peep: [0.14, 0.95, 1.4], kick: 0.26, closer: true }, // a strip of glass, a plate at its foot
    ways: { panes: [1, 2], handle: 'pull' },
  },
};
```

Through a closed door with a `peep` one sees only what the strip shows, so a corridor with forty of them costs little more than one with none.

Give two buildings with the same plan different collections with `style.things: { artSeed: 7 }`. This varies the work in
a `framedPicture`, on an `easelWithCanvas`, a `draftingTable` or a `drawingPlace`, and on a `noticeBoard` or `pinUpWall`.
The stands, pins and seats stay put. Give `shows` a subject such as `'figure'` or `'stillLife'`, or a list to choose from
such as `['plan', 'elevation', 'axonometric']`. For a loose sheet, pass the same options to `drawnSheet`.

A level `drawingPlace` (`tilt: 0`) has a file under its board. For a model workshop set
`style: { drawingPlace: { tilt: 0, rule: false, sideSpace: 0.52, inUse: 0.7, lamp: null } }`.
Seven tables in ten leave half a metre beside the drawing for a model, rolled plan, satchel or folded coat.
The `work` row takes the options of `spread`, including your own `things`. Set `file: null` to leave the space under the board open.
A drafting rule or tilted board keeps loose objects off. A `planChest` with `suspended: true` fits under a shelf by its top.
A `hungCoat` with `folded: true` rests on a surface.

For a row of prints read from both sides use a ceiling rule. The top of the rail touches the ceiling.
`pictureSpace` includes the wires and rail in the space kept clear. Set the largest dimensions in `told` if they vary.

```js
const prints = {
  thing: 'framedPicture', at: 'ceiling', every: 2.5,
  told: { ceiling: true, wireDrop: 0.18, high: 0.85, wide: 0.5, broad: 0, mount: 0, shows: 'poster' },
};
```

For a room lit by its fittings, set `lamps: null` and give the fitting its own light. A row in `things` such as
`{ thing: 'spotRail', places: [[2, 3, Math.PI / 2]], y: 3, wide: 4, bakedLight: { power: 1.6, range: 7 } }`
lights the room from each lamp on the track. `bakedLight` takes a joint name (`joint: 'lamps'` by default), a
`colour`, `power` per bulb, `range` in metres and the fraction shining `down` from 0 to 1. A joint can be a single
place or a list. The lights go into the room bake when its fittings are built.

A `studioCamera` points along +z. Its `splayedLegs` take the tripod height (`high`) and spread (`wide`).
The `cameraBody` on their `top` takes `bodyWidth`, lens `length`, a `grip`, a `finder` and a `live` tally light.
Use its `lens` to line up a shot or attach a microphone to its `shoe`. A `softLight` can hang from above
(`hung: true`, `high` metres down from the fixing) or carry a luminous `tube` of a given diameter in place
of the box. Give it `tall` for the length and `aim: 0` for an upright tube.

```js
const shoot = [
  { thing: 'studioCamera', high: 1.4, length: 0.23, live: true, places: [[3, 2, 0]] },
  { thing: 'softLight', y: 4, high: 0.6, hung: true, bars: false, bakedLight: { joint: 'light' }, places: [[2, 2, 0.4]] },
  { thing: 'softLight', tube: 0.05, high: 1.5, tall: 1.1, aim: 0, light: 0x99ccee, places: [[3, 6, Math.PI]] },
];
```

**Things that belong together** are set down as one by `geometry/rooms/furniture-groups.js`. `placesOnArc({ at, radius, from, to, many }, turn)` gives even places round a middle: desks along a curved wall, or with `turn` `Math.PI / 2` bookcases that radiate. `facingSeats` sets chairs to such tables, for it follows their yaw. The groups: `lounge`, `studyTables`, `seatedRound`, `porterDesk`, and `coffeeHouse` as a use; `terrace` gives tables under parasols before a house, as rows for its `things` and its `parasols`. For a straight table at `[5, 6]`, `facingSeats([[5, 6]], [-0.4, 0.4], 0.75)` gives four chair places in facing pairs. The offsets run along x and the last distance includes the space from the table edge to the chair. Benches along a wall leave a passage to the wall opposite; a potted plant bars the way only by its pot.

**A lamp's `light` is a strength** (a small flame's is 0.3), its colour is `tint`: a strength over 200 is refused as a colour set in the wrong place, for it would burn the whole hall white. By day the lamps of a room where no window's light reaches burn on, the others are out.

## A door

`'corridor'` alone is a usual door in the middle of the wall shared with that room. Else:

```js
const doors = [
  { to: 'corridor', along: 0.2, wide: 0.9, high: 2.1, leaves: 1, kind: 'hinged' },
  { at: [6, 8], wide: 1.8, high: 2.4, leaves: 2, name: 'main' }, // no `to`: it leads out of doors
  { at: [6, 8], kind: 'revolving', radius: 1.2 },
  { at: [6, 8], glazed: { wide: 6, high: 3.4, across: 6, up: [0.8, 1.5, 1.1], blind: [0], board: 0x875934 }, wide: 2, leaves: 2 }, // within a glazed front
];
```

| Word           | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | If not said                  |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `to`           | the room behind it, in the same storey                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | out of doors                 |
| `along`        | how far along the shared wall, 0 to 1; or `at: [x, z]`, the place in the plan nearest to which it stands                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | the middle                   |
| `wide`, `high` | the opening                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 0.9 x 2.1; outer 1.8 x 2.3   |
| `leaves`       | 1 or 2, `hand: -1` hangs a single one at its other side                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 1; outer 2                   |
| `kind`         | `'hinged'`, `'sliding'`, `'revolving'` (with `radius`, `wings`, `driven`), `'open'` (a way without a leaf)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `'hinged'`                   |
| `swings`       | `'in'` (into the room that tells it), `'out'`, `'both'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | inner `'in'`, outer `'both'` |
| `look`         | the words of `hungLeaf` (`panes`, `fill`, `fret`, `straps`, `peep`, `grille`, `handle`, `color`, `of`). Use `handle: 'bow'` for a short arched pull on a plate, `'pull'` for a straight bar. Both centre on `grip` metres above the foot. Set `look.coat` for solar control glass on the moving leaf, separately from `glazed.coat` on the fixed panes. For a revolving door use the words of `doorDrum`                                                                                                                                                                                                                                     | the style's                  |
| `glazed`       | `{ wide, high, across, up, frame, bar, doors }`: the glass front the door stands in. `high` may go up through several storeys; `across` is how many columns (or how broad each is beside the others), `up` the rows from the foot, as shares; `frame` the colour of its bars, `coat` the colour of glass coated against the sun (clear if not said): it hides the hall by day and shows it by night. **Several doors in one front:** `doors: [0.1, 0.35, 0.65, 0.9]`, where along it each stands, 0 to 1 from its left end as seen from outside; `wide`, `high` and `leaves` are then each one's. Without `doors` there is one in the middle | none                         |
| `barred: true` | it is there and shut: nobody goes in                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |                              |

For a shopfront with a low solid panel, give its door `glazed: { wide: 5, across: 5, up: [0.8, 1.5, 0.7], blind: [0], board: 0x875934, of: 'wood' }`.
As on `glazedFront`, `blind` counts rows from zero at the foot, `board` colours their panels and `of` sets the material of the surround. The moving leaves keep their own `look` and the panels stop at the jambs.

For coloured panes, give the door's `glazed` a `tints` object. Give at least three distinct `colours` to keep adjacent panes different. Rows count from zero at the foot. `from` and `to` include both end rows and default to the whole front. `shine` sets the light on the room side from 0 to 1 (default 0.5). Set `outward` to let light from the room show through the coloured panes toward the street, for example `tints: { colours: [0xcb4828, 0xd7a437, 0x29628a], from: 1, outward: 0.2 }`. It defaults to zero. List rows in `unbacked` to see through the coloured glass on both sides. For example, `from: 1, unbacked: [1]` leaves the lowest coloured row transparent and lights the rows above it.

**An outer door is the only way in.** Its sill is the floor of its storey: the ground, steps or ramp before it are the land's (`layGround`, `layFlight`). A door in an upper storey leads onto a terrace or a bridge.

## Stairs

`stairs: [{ area: [x0, z0, x1, z1], up: '-z', turns: 1, wide: 1.4 }]` in the storey they start from; they reach the next one's floor.

- `area` is all the ground they take, and the hole in the floor above. `up` is the way one goes on the first step: `'+x'`, `'-x'`, `'+z'`, `'-z'`.
- `turns: 0` is one straight flight through the length of the area; one arrives at its far end. `turns: 1` goes up to a landing at the far end and comes back beside itself (`hand: 1` turns to the left, `-1` to the right), arriving where one began.
- It reaches its walls by itself: where one stands less than a metre beside it, or less than 1.7 m behind its landing, its flights, its landing and the hole over it go on to the wall. A side with a door in its wall stays as told.
- Its rails (`stairRails`, `geometry/premises/stair-rails.js`) are laid by themselves too, in one piece up a flight, round the turn and on into the storey above: a balustrade on every side over a drop, that of the floor round the hole as well, and a hand on brackets where a wall is. `rail: { high, colour, hand, bars: 5 }`, `high` between 0.9 and 1.1 m; `filled: true` is a closed parapet, `glass: true` panes. `test/falls-in.js` finds every place where one could fall.
- Also `rise: 0.165` (about how high a step is), `surface`, `colour`.
- A stair stands within one room; the room above it says nothing of it.

A round one: `{ round: [x, z], well: 0.6, wide: 1.2, turn: 4.7, from: 0, steps }`, and the words of `roundStair`: `well` is the radius left free in its middle, `turn` the radians it goes round (more than 5.8 would come up under itself), `from` where it begins, 0 to the south and on towards the east. The floor above has a round hole for it but for the slice the stair leaves out, on which one arrives.

A moving one: `{ area: [x0, z0, x1, z1], up: '+x', moving: {} }`. It climbs in its `area` (7.8 m of length for 4.5 m of height) and lays its plates before and behind that, so keep 2.8 m free at both ends. It gets as many lanes as its breadth has room for, 1.34 m each; `moving` takes the words of `movingStair`: `lanes`, `filled: 1` for sides of metal in place of glass, `lit: 1` for a line of light along them, `color` of its cladding. Use `moving: { belt: 1 }` for a sloping ribbed walk without steps. Both forms stand still. A visitor walks up them as on other stairs.

Where a stair arrives at the open edge of a gallery, the rail leaves its breadth free by itself.

## Lifts

`lifts: [{ area: [x0, z0, x1, z1], door: '+x' }]` on the plan itself. A shaft is cut out of whatever rooms stand there, through all storeys or `from: 'Z', to: '3'` by their names, and each room keeps what is left of it; `door` is the side one goes in by. Several side by side share their walls where their areas meet; a storey that is told `lifts` of its own is refused.

- **It works by itself.** Whoever comes up to its doors calls it, or waits before them; the doors draw apart where the cabin stands and nowhere else. Within, one looks at a button and is taken there, or looks at none and rides on to the next storey. Its place shows over the buttons, inside and beside each landing's doors.
- `area` counts the walls to their middle; one of the house's own outer walls lies whole within it. Two metres and a fifth each way hold a cabin for six; 1.2 is the least. `wide` and `high` are its doors'.
- `look: { case: { of: 'wood', color: 0xa9753f } }` gives its landings another surround than their steel leaves (`case` does so for any door).
- `cabin` takes the words of `liftCabin`: `walls: 'wood'` or `'glass'`, `mirror`, `rail`, `plated: true` for goods, `glow`, `lamps`.

A `ride` row in `createHousePeople` or `houseMovers` sends one person from a point on one floor to another by lift. The person walks from the first point to the door, boards when it opens, asks for the other floor, then walks on to the second point. After `pause` seconds there they make the return trip. Use one person per car. Each point gives the storey index from the lowest, x and z. Leave a straight, clear walk between each point and the place 1.1 metres in front of the door. Pass the movers' bodies to the building as for any door.

```js
const rows = [{ ride: { lift: 'lift1', from: [0, 5, 1], to: [1, 5, 2], pause: 20 } }];
```

For a custom crowd, pass the same list to `createLiftPassenger(plan, row, figures)` and `createLatePeople({ figures, ...rooms })`. Register it once. The room people follow the passengers so even a small visible share includes the person using the moving car.

A shaft normally closes the windows of its front. Set `blind: false` on a lift to keep them. For example, `lifts: [{ area: [2, 0, 4, 2.2], blind: false, cabin: { walls: 'glass' } }]` lets a rider look out through the windows of a front along z = 0. A display lift can keep its metal cabin behind the same glass. Use `windows: null` on a front that should stay shut. The shaft can project into an open court. Its cabin and doors fit the thickest wall on each side across all the floors it serves.

For the parts in `geometry/premises/plan-lifts.js`, read each shaft with `readLift`, cut each storey with `withShafts` and find the fronts with `atOnce(frontSteps({ storeys, front, fronts, cellars }))`. Then `fitLift(shaft, { storeys, fronts, thick: 0.15 })` places the landing doors and gives the cabin measurements before `wallsOf` hangs the doors.

The parts are to be had by themselves: `liftCabin` and `buttonPlate` (`geometry/props/lift-cabin.js`), how one runs (`createLiftRun`), who calls it (`createLiftCallers`), a floor that rises with whoever stands on it (`liftedField`).

## The front

On a front, porch, deck or floor, `{ surface: 'tile', tile: 0.15 }` lays 15 cm squares. The default is 10 cm. The side is rounded to centimetres between 2 and 255 (`tileSeed` in `geometry/builder/stuff-seeds.js`).

The level 2 part `framedBays` gives a level 3 building two rows for the same wall. Its `frame` colours the piers. Its `panel` colours the infill below the windows and the fins on the top storey. The narrow windows there inherit `front.windows.frame` just as the wider ones below do.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { framedBays } from 'roamwright/geometry/premises/framed-bays.js';

const building = readBuilding({
  name: 'Gallery',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  front: { windows: { frame: 0x343539 } },
  fronts: framedBays([6, 8], { long: 12, bays: 4, top: 1, frame: 0x81634b, panel: 0xdedcd2 }),
  storeys: [
    { height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 0], wide: 1, glazed: { wide: 3, frame: 0x244035 }, look: { color: 0x81462d } }] } },
    { height: 3.4, rooms: { name: 'loft' } },
  ],
});
const court = building.fronts.find(front => front.words.piers);
court.own[0].windows.under.colour; // 0xdedcd2
court.own[1].windows.frame; // 0x343539
```

The entrance on the opposite wall has a green fixed frame and brown leaves. For one colour throughout a glazed entrance, give only `look.color` on the door. Set `glazed.frame` when the fixed bars differ.

To clad one pier differently, use `piers: { every: 6, finishes: { 0: { surface: 'panel', colour: 0xa9abaa } } }`. Count from zero at the left as seen from outside, including omitted ends and piers skipped at doors. The same applies to fins.

`{ wall: { surface, colour, wear }, thick: 0.35, margin: 1.1, windows, piers, bands, base, crown, storeys }`

| Word            | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `windows`       | `{ every: 3, width: 1.2, group: 1, gap: 0.3, sill: 0.9, head: 2.4, span: 1, band: false, panes: [2, 1], bar, frame, sunk, hood, surround, under, over }`: single ones or groups of them, or `band: true`, one long window; `span: 2` goes over two storeys (only before a hall that does), its `head` counted from the upper one's floor. `bar` is how broad the bars are, metres, `frame` their colour. `surround: { wide: 0.16, out: 0.1, colour }` sets a raised frame round the hole. `null` for a blind wall. `slits: { at: [-1.2], width: 0.18, sill, head, colour }` sets dark strips beside each window                                                                                                                                                                                                      |
| `windows.at`    | their middles along the wall, metres from its left end seen from outside, in place of `every`; one that differs is `{ at: 11.5, width: 3.8, panes: [3, 2] }`, with any of the words above. `balconies.at` takes `{ at, wide }` likewise                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `windows.of`    | what windows stand in one bay, in place of `at`: `{ every: 5.1, of: [{ at: 1, width: 0.85 }, { at: 3.2, width: 2.6 }], mirror: true }`, `at` from the bay's left end. The wall has as many bays as piers of the same `every`; `mirror` turns every other bay round                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `piers`, `fins` | `{ every, width, out, surface, colour, from, to, finishes }`; `at: [metres, ...]` in place of `every`; `past`: metres they rise over their end. Set `over: true` to start a pier above a door                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `bands`         | `{ low, high, out, surface, colour, storeys, tip }` along each floor. A shade with `out: 0.8, tip: 0.3` extends its outer edge 30 cm past free ends. It stops square at openings and meets the next shade at a mitre. `back` lets one stand off the wall, a parapet before a deck: its near side is that far out, its far side `out`. `pieces: { slant, gap }` parts it at every pier, the ends cut back by `slant` metres; `past: true` lets the one along the wall's top rise over it                                                                                                                                                                                                                                                                                                                              |
| `balconies`     | `{ every, wide, depth, from, to, least, kinds: [['solid', 0.8], ['closed', 0.2]], things: { plants, washing, cooler, dish }, door, window, cheeks, surface, colour, frame }`: a slab with its parapet before a door and a window, storey over storey from `from` on, on walls of `least` metres or more; `things` are how often each stands there, and `closed` ones are glazed in; the kinds are those of `BALCONY_KINDS`, among them `tubes`, level rails between uprights; `cheeks: { thick, surface, colour, wear }` are screens of their own stuff between one and the next, and `surround: { thick, out, surface, colour, wear }` sets one frame round all that stand side by side and over one another; `round: [0, 1.4]` bends its parapet round a corner, with a thin `rail` over it and `columns` under it |
| `loggias`       | the same cut into the house: `{ every, wide, deep: 1.5, parapet: 1, post, door, window, things }` (`FrontLoggias` in `front-loggias.js`); an open stair is one with a post                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `louvres`       | `{ every: 0.6, low: 0.4, high, deep: 0.22, thick: 0.05, out: 0.1, surface, colour }`: level blades across the whole front, before its windows too                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `lean`          | radians a front leans outward as it rises, `0.05`; less than 0 inward. Its foot stays where the plan has it, its neighbours go with it at the corner, and its windows and doors stay upright, the deeper in the wall the higher they are                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `base`, `crown` | `{ high, out, surface, colour }`; `crown.kind`: `'parapet'`, `'eave'`, `'none'`. Under a `'sloped'` roof that lies higher than its walls each wall goes on up to it, but one whose crown is of the kind `'none'` ends where it does A parapet with `overRoof: true` goes up before a pitched roof and hides its eave                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `glazed`        | in `fronts` only: `{ across, up, frame, bar }`: that whole wall is glass from floor to ceiling in every storey the row speaks of                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `storeys`       | in a row of `fronts`: `[0, 1]`, the only storeys it speaks of, counted from the lowest, cellars too. A row without it speaks of the whole wall                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

For a row of tube rails, give the front `balconies: { at: [3, 6, 9], wide: 3, kinds: 'tubes', dividers: { every: 0.18 }, surround: {}, downlight: { colour: 0xdad8cd } }`.
Each shared side gets one metal screen with horizontal blades 18 cm apart. The frame closes the outside ends. At a missing balcony the rail turns back to the wall. Each covered balcony gets a square fitting under the slab or frame above it.
`back: { surface: 'paint', colour: 0xe9eae5 }` faces the wall behind them. A balcony may be `{ at, wide, door }`, with a door of its own.
`{ from: 0.5, wides: [3.2, 4.1, 3.2], doors: [...] }` in `at` is a whole bay, side by side from there on.

A window whose panes are not alike has `lights` in place of `panes`, its columns from left to right: `lights: [{ wide: 2 }, { wide: 1, rows: [1, 1, 1], sash: 1 }]` is a broad fixed pane beside
three over one another, the middle one in a sash. The same words put a leaf and a fixed pane in one frame as a balcony's `door`.

For a shade across a recessed window, give it `windows: { sunk: 0.42, blade: { at: 0.75 } }`. A metal blade starts at the pane three quarters of the way up from the sill.
Use `blade: { upright: true, at: 0.3 }` for a fin 30 percent of the way across from the left. Set its thickness and projection past the wall in metres with `thick` and `out`
(0.05 and 0.15 by default). Its `colour` defaults to the frame's. Set `lining: { surface: 'metal', colour: 0x333638 }` on the window to face the recess in metal.

Windows one over another become a single strip of glazing with `under: { surface: 'paint', colour: 0xb6c8ce, sunk: true }`: the panel lies in the plane of the glass and goes down to the window
below. With `span: 2` such a window stands across a floor, as at the landings of a stair. `post: true` keeps a window whole where an inner wall meets it, with a post before the wall's end.
The same window in several places is told once, with a list for its place: `at: [{ at: [2.1, 6.5, 10.9], width: 0.95 }, 14]`.

Use `windows: { every: 3, backed: true }` for a glazed front over a solid lining. The outer pane stays visible when the room opens. Inside, the wall continues behind the glass and admits no light there.

**Bays.** `bayedOutline(outline, [{ side, from, to, deep, ...yours }])` (`geometry/premises/wall-bays.js`) cuts stretches back into a wall, or out of it with `deep` under 0, and gives the new outline and every row again with `near`, the middle of its wall: a row of `fronts` for boards between blocks of stone, a loggia, a porch.

What a wall is goes by this order, the later over the earlier: `front`, the storey's own `front`, the rows of `fronts`. **A cellar has no windows** unless its storey's `front` or a row that names the storey gives it some: `front: { windows: {} }` in the storey gives them all round, and `fronts: [{ near, storeys: [0], windows: null }]` takes them from the one wall that is under the ground.

From afar, before its rooms are drawn, a door and the open side of a gallery show a painted room behind them. The painted face meets the gallery sill halfway into the wall. In a passage open right through, it meets the outside face.

For a shop window with bars and a smaller window above, set `windows: { width: 3, sill: 0.4, head: 2.5, guard: { bars: 8 }, rows: [{ width: 0.7, sill: 3, head: 3.7, guard: null }] }`. Each extra row inherits the first row's settings, leaving out holes taken by earlier rows and doors. Set `guard.upright` for vertical bars. `thick` and `out` set their thickness and distance from the glass in metres. The finish defaults to the frame's `colour`.

The holes are true ones: whoever stands outside sees the room behind, whoever stands within sees the land.

## Around a house

Give a solid terrace `foundation: true` on its deck. Include the holes returned by `groundAround` with the house in `layGround`. This cuts the earth under the paving and retains the bank at its edge. Leave a balcony or a bridge free where the ground continues beneath it.

For exposed steps use `guardFlight(flight, { wide: 5, width: 0.2, rise: 0.12 })` from `geometry/ground/outdoor-flight.js`. The cheeks are 20 cm thick and stand 12 cm above the steps. Both edges get a handrail. With `returns: true` the rails follow the sides of the top landing and the wrapped treads stay open without cheeks. Over 5 m a middle rail joins them. Call it once on a round stair before dividing it with `flightsRound`. The arc of its outer edge determines the width. A photograph or a survey may show fewer: a flight with `asBuilt`, which names it, keeps the rails and cheeks it tells and gets no others.

To lead a path from a door, use `footOfDoor(door, laidBefore(round, door))` with the result of `groundAround`. This finds the exact outer edge of the paving or steps along the door normal, including narrow and angled edges. For a further flight beside the door, pass that result and `round.flights` to `pastSteps`. Use the returned position, height and width in `leadToWays` so the new path begins flush with the last tread. These three path functions are in `geometry/ground/fitted-ways.js` and `laidBefore` is in `geometry/premises/doors-out.js`.

After grading, `splitAtSteps(ways, 0.13)` from the same path module keeps bends in `paths` and gives each stretch steeper than 13% in `steps`. Use a smaller limit for a garden path, or a larger one on a hillside. For a stair up to a deck, use `landingsOf(flights, { feet, cell: 2 })` with the starts of the paths as `feet`. A start within a centimetre of the end edge anywhere across its width levels that landing, leaving the ground under the deck alone. Lay `stairAprons(flights, { feet, long: 1 })` beneath the paths to pave a metre out from those edges, including the corners where a path turns or narrows. Use `landingSlabs(flights, { feet, heightAt, off: 0.015 })` to bridge a dip where the far edge of the slab meets the path within 15 mm. On a cross slope, add `blend: 0.6` to grade the next 60 cm of paving from the slab to the path. Keep each strip’s `meet` when choosing its surface.

For flights of different widths meeting on one side, put both in the house’s `around.flights`. Set the lower run’s `y1`, the upper run’s `y0` and the shared apron’s `y` to the same height. For example, a 6 m run ending at `[0, 4]` and a 3 m run starting at `[-1.5, 7]` share the edge at x = −3. Use `{ outline: [[-3, 4], [3, 4], [3, 7], [-3, 7]], y: 0.9 }` in `around.aprons`. The spare width can take a bench. On the road side of the lower flight use another apron at its `y0`, with `meet: [0, 0, 0, -6]` for a flight starting at the origin. This grades the approach to the road over six metres. End any mapped path at the paving and leave the levels under the flights to `groundAround`.

For a path with turns, `flightsAlong(line, { width: 2.6, landing: 3 })` leaves room for a three metre landing. Lay the polygons from `landingSlabs` between the runs. With `rail: {}`, `layGround` also joins the two side rails at every shared turn. The level bars meet the uprights below the bent ends. A centre rail stops at the landing so a walker can turn. For a stair built separately, pass the results of `layFlight` to `layLandingRails` from `geometry/ground/landing-rails.js`. Each guard gives its `solids` and `build(faces)`. Beside a road `flightsBeside(flights, isOnRoad, { most: 2, trim: true })` can shorten an end by up to two metres if moving the whole run fails. It keeps all the steps. Use `stairAprons(flights, { isOnRoad, reach: 3 })` from `geometry/ground/fitted-ways.js` to meet kerbs within three metres. Lay these areas before the other paths and roads so they follow the verge and end at the kerb. `layGround` passes `{ heightAt, crossings }` to the flight’s `build` so the footing reaches below the slope along every edge.

An open court or roof terrace counts as outdoors, even on its steps. `doorsOut(plan, { courts: true })` includes doors onto it. Each gives the room number in `court`, or `null` for the street. Both kinds glow, with the pillar at a street entrance. Esc from inside returns to the entrance, following the paving down if it lands on a court stair.

The land comes level to each open door by `doorsOut(plan, { houses, onDecks: false })` and `placeBefore(door)` (`geometry/premises/doors-out.js`), rows for the `grades` of the ground; a door that leads on to a bridge, a deck or into the house beside gets none. `thingsInDoorways(plan, { houses })` (`geometry/premises/doorway-room.js`) names what stands on the floor right behind such a door, for a test of your houses, and `lowDecks(plan, heightAt)` (`geometry/premises/around-house.js`) gives the decks under which nothing may be planted.

What stands outside a house and belongs to it is `around`, told to `createWalkInBuilding({ plan, around, ... })`, or a word of the plan itself. It is in the plan's own frame, `[x, z]` as in the plan, and **every height is told over the plan's ground floor**, as `y` in a room is told over the room's floor.

| Word         | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `things`     | rows as in a room: `{ thing, places: [[x, z, turn], ...], y, ...the words of that thing }`. Canopies (`doorCanopy`, `glassCanopy`, `domeAwning`), letters (`wallName`), lamps, flagpoles, planters, a skylight on a roof                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `services`   | what a house in use carries outside, set where windows and doors leave room: `{ pipes: 16, boxes: 0.1, units: 2, hoods: 4, colour, bare: [[x, z], ...], seed }`: metres from drainpipe to drainpipe, the share of the windows with an air conditioner's box under them, ventilation units and hoods on a flat roof; the wall nearest to each point of `bare` keeps nothing, as one another house stands against. It also hangs a lamp and a camera at each outer door, the alarm's box and the meters (`atDoors: false` for none) and boxes of the network along the walls (`networks: false`); on a flat roof stand the house of each lift that comes to the top, over its shaft, and `stairs: 1`, `lights: 2`, `panels: 0`, `aerials: 1`; `wall` is the colour of those houses                                                                                                                                                                                                                                                                                                                                                           |
| `flights`    | steps, as `layFlight` takes them: `{ from, to, y0, y1, width, steps, landings, cheeks, rail, surface, colour }`. `y0` is the level the land gets at `from`; the land is level from its top to the door. `widthTo` lets one spread; `round: [x, z], from, to, spread` (metres from the middle at its head and its foot, radians to each side) bends the steps round a middle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `parasols`   | `{ places: [[x, z, yaw], ...], y, reach, sides, height, rise, hem, sag, translucent, colours, hemColour, pole, poleColour, ballast, ballastColour, vented, says, open, words }`: large ones over the tables before a café, as `buildParasol` makes them; `says` is a name on every side of the hem (`{ text, high, color }` for another size or colour), `open: 0.2` one that hangs folded; `colours` go round by panels; one walks against the pole. For thin canvas use `translucent: true`. An unlettered hem can hang lower between ribs by `sag` metres. The pole and ribs share one finish in sRGB. Pass `vented: true` for a second roof over an air gap. Stand the pole beside a table with `ballast: 0.84` for four stones on a tray that wide in metres and `ballastColour` for the stone in sRGB. The tray turns with the pole and blocks feet up to `BALLAST_HEIGHT`. For the stand alone call `buildParasolFoot(faces, { ballast: 0.84 })` from `geometry/towns/parasol.js` in a placed frame                                                                                                                                 |
| `ramps`      | `{ from, to, y0, y1, width, rail, wall: { high, surface, colour }, surface, colour }`: as a flight without steps. `width`, as in a flight, not `wide`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `aprons`     | level paving before a door: `{ outline, y, surface, colour, wear, edge: { width, surface, colour } }`; the ground lies at `y` there. Add `covers: [{ at: [2, 3], round: 0.32 }]` for iron covers in the same frame as the paving. Each takes the options of `ironCover` in `geometry/ground/drains.js` and follows the apron’s height. The land beside it comes to that height over `blend: 4` metres. With `follows: true` instead of `y` the paving lies on the land as it is: level a strip at the foot of the steps, and let the rest follow the land up to the pavement. Match adjoining paving with its pattern `seed`, its `turn` in world radians and its `group`. Use a separate group for a raised bed with a kerb                                                                                                                                                                                                                                                                                                                                                                                                               |
| `ways`       | paving from a door to the street, on the land as it lies: `{ line: [[x, z], ...], width: 2, surface, colour, wear, edge }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `porches`    | a roof on piers, level unless told to climb: `{ outline, under, thick, surface, colour, piers: { places: [[x, z], ...], size: [wide, deep], round, surface, colour }, y, climb: { from: [x, z], to: [x, z], high } }`; `under` is how high its underside is over `y`, the level its piers stand on (0); with `climb` its top rises `high` metres from the one place to the other, its underside stays level; `ceiling: { surface, colour }` lines that underside, as with boards under tiles                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `decks`      | a level way one walks over, free of the ground: `{ outline, y, thick, surface, colour, rail: { colour, hand, upright: true }, parapet: { high, surface, colour }, open: [[x, z], ...] }`; `upright` stands the rail's bars on end. `glass: true` puts panes between its posts. The edge nearest to each point of `open` has no rail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `gables`     | a porch under a gable, on a frame of box beams: `{ from, to, deep, under, rise, heel, beam, eave, bars, slats, frames, posts: [0, 1], postColour, colour, roof: { surface, colour } }`; `from` and `to` are the ends of its open front, `[x, z]`, left to right as seen from outside, `under` how high the beam across is, on whose middle letters may stand. Raise the slopes with `heel` and set `bars: 0` for a clear span or `slats: 3` for three strips under each slope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `areaways`   | a narrow court dug down along the house, before a door or windows that lie under the street: `{ outline, y, top, open: [[x, z], ...], thick: 0.24, rise: 0.12, surface, colour, wear, rail: { colour }, floor: { surface, colour } }`. `y` is its floor, `top` the land's height at its walls; the side nearest to each point of `open` has no wall, for steps to lead down there; the land beside it stays as high as it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `colonnades` | `{ line: [[x, z], ...], foot, high, every, pair, overhang, column: { kind: 'square' or 'round' or 'fluted' or 'slant', broad }, beam: { high, deep }, dado: { high, surface, colour }, roof: 'wall' or metres, gap: { near, wide, columns: { kind, broad, many } }, surface, colour }`. A `slant` pier is `broad` along the line, `deep` across, skewed by `slant` radians. `high` counts to the beam's underside, `dado` is their lower part, painted otherwise. `overhang` sets both ends' supports back in metres. `roof: 'wall'` reaches the nearest wall More parts, each only if told: `plinth: { high, out }` a block under each column or pair, `head: { high, out }` a broader block at each shaft's top, `between: { kind, broad, out }` a third shaft in each pair, `out` before the line, `post: { high, broad }` a short pier on the heads that carries the beam, `eave: { out, clear }` a broad edge before the beam, open `clear` metres beside the gap, `joists: { every, wide, high }` under the roof. `post` and `beam` may have `surface`, `colour`, `wear` of their own; eave, joists and roof are of the beam's stuff |
| `bridges`    | a covered way from house to house: `{ from, to, y, wide, high, glazed or (wall and windows) or open, name }`. The house it is written at says `y`; each of the two houses has a door of its own there, `kind: 'open'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `eaves`      | a long sloping eave on ribs: `{ line: [[x, z], ...], closed, y, out, back, fall, thick, surface, colour, seams, ribs: { every, broad, deep, surface, colour }, under: { surface, colour }, glow: { colour, bright, wide, offset } }`. It stands out to the right of `line`: round a court, over a platform, before a veranda. `fall` is metres down for each metre outward. `seams: 0.6` raises a fold every 60 cm. Set the light strip out by `offset` metres to clear the wall. It lights the ground on the projecting side                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `towers`     | a slim tower of today: `{ at: [x, z], turn, wide, cut, stages: [{ to, wide, step, slots: [{ from, to, wide }] }], balconies: [{ up, wide, out, high }], cap: { high, tip, surface, colour, ends: 'crescent', 'cross', 'ball' or 'none' }, wall }`. `cap: null` for a flat top. A cap with `tip: 0.45` ends in a flat of radius 45 cm. A minaret, a bell tower, a stair tower. The old ones of many sides are `slenderTower`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `walls`      | a wall that stands free: the screen before a front, round a garden or a yard: `{ line: [[x, z], ...], closed, y, sunk, high, thick, openings: [{ at or every, wide, from, to, splay, frame: { broad, deep, high, surface, colour } }], cap: { high, out, surface, colour } or null, surface, colour, wear }`. An opening stands at the place nearest to `at`, or in a row, one `every` so many metres; `frame` is a gate's, as `deep` as a porch if told so. The stones of its `cap` run with the wall                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Wall fittings sit on the exposed face of a pier, fin or floor band. A door interrupts the band even above its lintel. At a step in the wall, `houseServices` moves the fitting onto a flat face nearby and checks the clearance again. For a fitting of your own, use `frontBounds` and `frontTrim` to find the same cut lengths as the wall builder. `wallServiceRoom('camera', [2, 3])` includes space around the camera. Pass `true` as its third argument for the dimensions of the camera alone.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { frontBounds } from 'roamwright/geometry/premises/building-outside.js';
import { frontTrim } from 'roamwright/geometry/premises/front-faces.js';
import { houseServices } from 'roamwright/geometry/premises/front-services.js';
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';

const house = readBuilding({
  name: 'Workshop',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  front: { bands: { low: -0.5, high: 0.12, out: 0.2 } },
  storeys: [{ height: 3.05, rooms: { name: 'hall', doors: [{ at: [6, 8], high: 2.6 }] } }],
});
const wall = house.fronts.find(front => front.holes.some(hole => hole.kind === 'door'));
const { bands } = frontTrim(wall, { ...frontBounds(house, wall), fronts: house.fronts });
houseServices(house).build(new CityFaces(), new CityFaces());
```

For a flared gate, try `walls: [{ line: [[-6, 0], [6, 0]], high: 5, thick: 0.9, openings: [{ at: [0, 0], wide: 3, to: 3, splay: 0.7 }] }]`. On the right of the line (+z here), each jamb opens out 0.7 m and the head rises by as much. Leave room on that face and omit the frame. Flight clearance uses the lower head.

- One word for one thing: what is walked on or passed under is `surface`, `colour`, `wear`, as everywhere in a plan. Things have the words of their kind (`color`).
  For a glazed bridge, `dado` gives the height of solid panels. To put a barrel skylight over it, give `high` up to the foot of the arch and `vault: { rise: 1.2, every: 1.5, bars: 6, rib: 0.08 }`. Its uprights and ribs line up. The arch rises half the width by default. A flyer meets the curved roof from above and below. With `layBridge` alone, furnish the returned `things` as well as building the walls. `layAround` includes them automatically.

`leadsOn(plan, before, houses, over)` takes the sill height over the ground floor as `over` (default zero). A door below the span still gets a path from `doorsOut`.

- A part that belongs to two houses stands in the `around` of one of them.
- Creepers and plants are not in it.

Porches, decks, colonnades, bridges and things come with the house. Steps, ramps, aprons and ways are laid with the ground, so that no grass grows through them:

```js
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { guardFlight } from 'roamwright/geometry/ground/outdoor-flight.js';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';

const plan = {
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
};
const around = {
  flights: [guardFlight({ from: [6, 11], to: [6, 9.8], y0: -0.6, y1: 0, width: 3, steps: 4 })],
  things: [{ thing: 'doorCanopy', wide: 3, places: [[6, 8, 0]] }],
};
const { areas, flights, grades, holes } = groundAround(plan, around),
  ground = layGround({
    ...{ rect: { x0: -40, z0: -40, x1: 40, z1: 40 }, areas, flights, holes: [...holes, groundUnder(plan)] },
    heightAt: workedHeights({ heightAt: (x, z) => -0.6 - z * 0.01, grades }), // the land comes to the foot of the steps and to the paving
  });
```

## What it is not

- Lifts that ride, signs beside doors and roof lights in a pitched roof are not there yet.
- A `use` or a `thing` the engine does not have by that name is refused by name when its room is built; so is a word that a thing does not know.
- Two buildings wall to wall, or joined by a bridge, are two plans, each with a door in the same place; one of the two says `kind: 'open'`.
- Wings that stand at different angles are one outline with slanting cuts, or two plans side by side.

## Many storeys with the same walls

`roomsTold` (`geometry/premises/rooms-told.js`) takes one plan of walls and says for each storey what its rooms are, by their names; a numeric door sign gets the storey's letters before it. With a directory instead, `{ signs: { south: 'B-107', west: 'B-109A' } }`, the room plates and the internal doors carry exactly those numbers. Other rooms have no plate.

```js
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';

const walls = { cut: 'z', at: [3], parts: [{ name: 'corridor', use: 'studyCorridor' }, { name: 'south', doors: [{ to: 'corridor', sign: 7 }] }] };
export const storeys = ['office', 'classroom', 'drawingStudio'].map((use, i) => ({
  height: 3.6,
  rooms: roomsTold(walls, { south: { use } }, { signs: `B-${i + 1}` }), // B-107, B-207, B-307
}));
```

## A lantern

`lantern` (`geometry/premises/hall-lantern.js`) is a word of the room on top, told once for its inside and its outside. In a hall through two storeys it is the upper part that says it.

```js
const outline = [[0, 0], [0, 20], [20, 20], [20, 0]];
const lantern = { sides: 8, foot: 8, eye: 4, rise: 4.5, tiers: 2, star: 3, dome: { high: 4, ribs: 24, rings: 7, glass: 0x5b8fc4 } };
export const plan = {
  name: 'Hall',
  outline,
  storeys: [
    { height: 4, rooms: { name: 'hall', ceiling: 'open', doors: [{ at: [10, 20] }] } },
    { height: 3.6, rooms: { name: 'high hall', over: 'hall', lantern } },
  ],
};
```

- `foot` and `eye` are metres from its middle (`at`, the room's if not said) to where the lining begins and to the ring it rises to, `rise` how far that is above the ceiling, `sides` and `tiers` how the lining is folded. The lining bows up a little on its way; where the roof over it is too flat for that, it comes down under it by itself.
- `drum` is how high the ring stands under the dome, `star` lays beams across it. `dome: null` is a flat round of glass; `dome.point`, 0 to 1, draws it up into a point. For stained glass inside, `dome.panes: [[0x244e94, 0x5e97cb, 0x244e94], [0x344987, 0x244e94, 0x344987]]` repeats each equal-length row between ribs, cycling through the rows from the spring to the top, one per course. `dome.glass` still colours the outside. The drum and inner ribs use `steel`. The outer ribs, hoops, braces and cap use `dome.colour`. With `dome.braced: true`, diagonal bars brace the panels between the outer hoops. `dome.glow` is how bright its glass is by night from outside. From within, the glass of a lantern and of a `barrel` is as bright as the sky over it: it darkens at dusk with the world's `day` (`SKY_GLASS`, `geometry/builder/city-surface.js`).
- `lining`, `beams`, `steel`, `roof` are stuffs, `{ surface, colour, wear }`; the roof also has a `gutter` and lapped `bands`.
- A hall of prayer: eight sides under a round dome. A chapel: `sides: 4, tiers: 1` and a pointed one. A market or a reading room: `sides: 12, dome: null`.
- For a panelled ceiling use `lining: { surface: 'veneer', course: 0.8, border: 0x825739, rosette: 0x674127 }`. Courses run parallel to each triangle’s level edge, at most about the height given in metres (0 for a continuous finish, otherwise at least 0.15). The optional border colours the first course of upright panels. The optional rosette colours a raised flower on each panel. Neither changes the outside.
- The roof of the building is flat, and nothing stands over the lantern.

### A barrel vault

For a long room use the same lantern with a `barrel` in place of the dome. A strip of glass runs along the crown. The vault ends in two half domes. Its ceiling, roof and the solid surface a visitor meets in flight follow the same curve.

```js
const arcade = { foot: 4, eye: 1, rise: 2.6, barrel: { long: 10, every: 3, bars: 2 } };
const station = { foot: 5, eye: 2, rise: 4, turn: Math.PI / 2, barrel: { long: 8, every: 4 } };
const passage = { foot: 2, eye: 0.6, rise: 1, barrel: { long: 12, glass: 0xc1dcf0 } };
```

`foot` and `eye` are half the widths of the vault and the glass in metres. The full length is `long` plus twice `foot`. Its centre is `at` and it runs along x, turned towards −z by `turn` radians. `every` is the greatest distance between ribs, `bars` the number of panes between them. `beams.broad` sets rib thickness. Give `lining`, `beams`, `steel` for the glazing bars and `roof` as above. `barrel.glass` and `barrel.glow` set the colour and night brightness of the strip.

## A round loggia

`roundLoggia` (`geometry/premises/round-loggia.js`) gives the `aprons`, `flights`, `porches` and `decks` of an `around` that goes round a point: a quarter in the corner of two wings, a half before a door, a whole one as a bandstand. `house`, the plan's own outline, cuts off what would lie in the building.

```js
import { roundLoggia } from 'roamwright/geometry/premises/round-loggia.js';

const outline = [[0, 0], [0, 12], [-14, 12], [-14, 20], [20, 20], [20, 0]];
const loggia = roundLoggia(
  { at: [0, 12], from: Math.PI, sweep: Math.PI / 2, house: outline }, // radians: 0 is +x, a quarter of a turn on is +z
  {
    rings: [{ outer: 5, y: 0, surface: 'flags' }, { inner: 6.4, outer: 9, y: -0.75, surface: 'setts' }],
    steps: [{ outer: 6.4, inner: 5, y0: -0.75, y1: 0, steps: 5, rail: { at: [0, 1] } }],
    balcony: { inner: 4, outer: 6.5, y: 4, rail: {} },
    roof: { inner: 4, outer: 9.4, under: 8 },
    columns: [{ radius: 8.6, many: 6, foot: -0.75, broad: 0.4 }],
  },
);
export const around = { ...loggia, flights: [...loggia.flights, { from: [24, 6], to: [20, 6], width: 2, steps: 5, y0: -0.75, y1: 0 }] };
```

`cafeTables({ places, y, paints, bears })` (`geometry/rooms/cafe-tables.js`) gives the rows of a cafe's terrace: tables with chairs that somebody has sat at, and what they left on them.

A `slope` in `roof` (metres up to a metre) lets its top climb from the brims to a ridge between them, for tiles; `round: false` in `columns` makes them square.

Its parts serve alone: `roundPieces` for a ring as aprons, porches or decks, `bentSteps` for one flight, `roundPoint` for what stands along it.

## Light and shade

By day a room is lit by what comes in at its windows: bright beside them, dimmer into the room, and darkest in a corner none looks into. The words for it are the kit's, one for all buildings of a world:

| Word        | What                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dayWindow` | how much light of the sky a window lets in                                                                                                        |
| `sunBounce` | how much of the sun's                                                                                                                             |
| `dayLamp`   | how bright the lamps are by day beside a window, where they are lost in the day; where no daylight comes, as in a corridor, they burn as at night |
| `outdoors`  | how much of the open sky's even light is left indoors; more by a window than in a corner                                                          |

```js
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';

export const lightedFor = (world, plans) => standWorldPremises(world, { plans, kit: { dayWindow: 2.2, dayLamp: 0.2 } }); // a brighter day, and fainter lamps in it
```

Lamps of a room are its own: `lamps: { every: 5, power: 0.7 }` leaves shade between them.

## What is drawn, and when

- The outside is one mesh of walls and roof, and one of panes. Far off each pane shows a painted room. Within 38 metres (`reach.seesIn`) the pane is clear wherever the room behind it is built and in sight.
- Rooms are built one at a time as somebody comes within 55 metres (`reach.builds`): first those that are seen, then those beside them. The walls stand in one frame, the furniture comes a thing at a time in the next ones, and then the light of windows and lamps, which the world's workers work out (`'room light'` of `worldJobs`). However many rooms are being built, together they take 6 milliseconds of a frame (`createSharedTurns`), and the first one begun is done first. Beyond 95 metres (`reach.forgets`) they are let go.
- What stands round a building is drawn from the first; its canopies, letters and lamps are built within 160 metres (`reach.around`) and stay.
- Each frame draws only the rooms that can be seen: from the room the eye is in, on through every doorway, window, stairwell and open or glazed side, each time by what is left of the picture. A shut door of wood hides what is behind it.
- Of a room's things only the pieces that the sun or the moon reaches through a window, an open side, a door or a roof light are drawn into its shadow (`rendering/premises/sunlit-things.js`): tell `update` where it stands (`lightDir`; a world does). Of the 500,000 triangles of a refectory at noon that is 17,000.
- `building.told` says how many rooms are drawn (`seen`), how many are kept (`built`), and how many had to be built in the very frame that showed them (`shells`), which happens only to one who is set down indoors.

What it costs, measured on the three buildings of the page on a Mac:

|                                                 |                                                                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Reading a plan and drawing its outside          | 5 to 15 ms for a house of 11 rooms; 60 ms for one of 263 rooms, in one go: read large plans in a worker or while the page loads |
| The walls of a room                             | 0.4 to 2 ms                                                                                                                     |
| Its furniture                                   | 10 to 70 ms in slices of 3 ms, a thing at a time. A hall of rising rows is one slice of 20 to 30 ms                             |
| Draws, from the street with nine rooms in sight | 133 draws, 207,000 triangles, a classroom's chairs the most of them                                                             |
| Draws, from within the hall                     | 83 draws, 41,000 triangles                                                                                                      |

Rooms are drawn separately. For many windows side by side, shorten `reach.seesIn`. A wall of plants keeps all its leaves within 6 metres and about a third from 30 metres away. On Ultra, `standWorldPremises` takes the level’s unlimited `reach` and sets `whole: true` on `createWalkInKit`. The leaves and their shadows then keep full detail at every distance. A room drawn alone takes the same option on `drawCell` or `thinWithDistance`.
