---
title: motion/towns
---

# motion/towns

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/towns/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bus that comes to its stop, and people who get on and off

`createBusLine` of `motion/towns/bus-line.js` ([Groups and places](place.md)). Buses on a line of their own round a place: each goes the round at its pace, slower through the bends, waits for whoever is before it, stands at the stops with its doors open while people get off and on, and goes on. Two on one line keep apart. The doors it opens are doors of the place's people (`createPlacePeople`): whoever waits at a stop gets in there, and gets off at another.

```js
import { createBusLine } from 'roamwright/motion/towns/bus-line.js';

const line = [[0, 0], [80, 0], [80, 60], [0, 60]], // the middle of the road, the way they go
  shuttle = createBusLine({ line, stops: [{ x: 40, z: 4 }], count: 1, heightAt: () => 0 });
shuttle.update(1 / 60);
const [{ x, z, yaw, open }] = shuttle.buses; // for `createLineBuses` (rendering/vehicles/line-buses.js)
```

**Gives back:** `doors` for the `doors` of `createPlacePeople`, for each stop the front one, by which people get on, and the one they get off by; `doorAt` is which of these a stay at a stop is for (`door`); `floorAt` is the height of the floor of a bus that stands there, for `heightAt`; null beside it.

## A crowd that stands before a sight in small parties, not in rows that all face it

`standingParty` of `motion/towns/standing-parties.js` ([Groups and places](place.md)). Who stands about before something to see, as they came: one alone, friends side by side of whom one takes a picture, a few in a ring who talk and have their backs to it, two heads together before a raised telephone, somebody lost in theirs. No row of people who all look one way. Each keeps looking about: at the sight, at whoever they are with, down the street.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { lookAbout, standingParty } from 'roamwright/motion/towns/standing-parties.js';

const random = mulberry32(3),
  party = standingParty({ x: 0, z: 0, sight: { x: 0, z: 60, up: 40 } }, { random }), // places and roles, for `createOpenWalkers`' figures
  onlyTalk = standingParty({ x: 8, z: 0, sight: { x: 0, z: 60, up: 40 } }, { random, parties: [{ share: 1, many: [2, 4], stand: 'ring', roles: { talk: 1 } }] });
lookAbout(party[0], 12.5, 0.016); // once a frame for each
```

**Gives back:** Each one's place, the way they face and what they do; `looks` is what they look at by turns, `[yaw, pitch]` from where they face, for `lookAbout`; `home` is one for them all, so that they go home together.

## A game of basketball, a training or a match, that goes on while one looks on

`createCourtGame` of `motion/towns/court-game.js` ([Groups and places](place.md)). A game with a ball between two teams on a court: they run to either end, one bounces the ball, throws it on or at the hoop, the others stand free of it or before whoever has it. Figures for a crowd as `createPlacePeople` gives them, and where the ball is.

```js
import { Object3D } from 'three';
import { createCourtGame } from 'roamwright/motion/towns/court-game.js';

const ball = new Object3D(); // a mesh of 0.24 m
const game = createCourtGame({ court: { x: 0, z: 0, yaw: 0, long: 28, wide: 15 }, many: 5 });
game.update(1 / 60, 18); // each frame, at six in the evening
ball.position.copy(game.ball); // where its middle is; `createGameBall` draws one
```

**Gives back:** `figures` for a crowd, the first team's first; `ball` where its middle is, `on` while they play, `bounces` counts the strikes on the floor; `score` how many balls went in, by team.

## A guard, a gardener, a cleaner, cooks and whoever serves, at their work

`createPosts` of `motion/towns/at-posts.js` ([Groups and places](place.md)). Those who keep to a post: a guard before a door, cooks behind a counter, a gardener on their lawn, a sweeper on their stretch of a walk. Each is at something with their hands for a while, goes a few steps to the next of their own places and is at it there; and goes home when their hours are over. Beside the people who come and go (place-people.js), who walk round them.

```js
import { createPosts } from 'roamwright/motion/towns/at-posts.js';

const staff = createPosts({
  posts: [
    { look: 'guard', spots: [[0, 0, 0], [1.2, 0.3, 0.4]], at: { '': 5, phone: 1 } }, // x, z and the way they look, radians, 0 to +z
    { look: 'gardener', spots: [[8, 4, 1], [10, 6, 2], [7, 8, 5]], at: { rake: 1 }, minutes: [0.5, 1.5], hours: [[8, 0], [8.1, 1], [16.9, 1], [17, 0]] },
  ],
  heightAt: () => 0,
});
staff.update(1 / 60, 12); // each frame, at noon
```

**Gives back:** One of the `movers` of `standWorldPeople`, as `createPlacePeople` is.

## A guide with a group of visitors who go from sight to sight

`createGuidedGroup` of `motion/towns/guided-group.js` ([Groups and places](place.md)). A guide who shows a place to a small group: they stand in a bow before the guide and listen, look up at what is shown, take a picture of it, and go on behind the guide, in ones and twos, to the next stop. Each has a pace and a place of their own; whoever goes first goes through to the far side of the bow. One of the movers of a world's people, as `createPlacePeople` is. Check the whole group at each stop with `beforeGuide({ ...stop, count })` from place-spots.js. The `blocks` keep the route clear on foot. For a place nobody may stand in, use `isFree` too, or move the stop so all the listeners have room.

```js
import { createGuidedGroup } from 'roamwright/motion/towns/guided-group.js';

const tour = createGuidedGroup({
  ways: [{ line: [[0, 0], [30, 0], [30, 24]], width: 4 }],
  stops: [{ x: 0, z: 4, yaw: Math.PI }, { x: 34, z: 24, yaw: -Math.PI / 2 }], // where the guide stands, and the way the guide looks
  guide: 'steward',
  count: 7,
  heightAt: () => 0,
  hours: [[9.9, 0], [10, 1], [16, 1], [16.1, 0]],
});
tour.update(1 / 60, 11); // each frame, at eleven
```

**Gives back:** `figures`, the guide's first; `told` the number of the stop they are at or going to. **Shown by:** [bilkent/life/tour.js](../../examples/bilkent/life/tour.js).

## A passenger who walks to a lift, rides it, then steps out and continues walking

`createLiftPassenger` of `motion/towns/lift-passengers.js` ([Groups and places](place.md)). One passenger walking between two places on different floors by the same lift a visitor uses.

```js
import { createLiftPassenger } from 'roamwright/motion/towns/lift-passengers.js';

const plan = { name: 'Library', at: [0, 0], y: 0, storeys: [{ height: 3.6 }, { height: 3.6 }],
  lifts: [{ area: [0, 0, 2, 2], door: '+x' }] };
const mover = createLiftPassenger(plan, { lift: 'lift1', from: [0, 5, 1], to: [1, 5, 2] });
```

**Gives back:** A mover. Give its bodies to the house's update. Only the actual car advances the journey.

## A place that is busy at the change of a lesson, at noon and when offices close

`shareAt` of `motion/towns/place-hours.js` ([Parts](part.md)). The hours a place keeps: how much of something there is by the clock, as a table of hours and shares; such a table for a place that is run by a timetable of lessons or shifts, whose ways fill when one ends and the next begins; and one for a hall where people gather at set hours, a prayer, a service or a concert, and that is quiet between.

```js
import { gatheringHours, lessonHours, shareAt } from 'roamwright/motion/towns/place-hours.js';

const out = lessonHours({ first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9, during: 0.4, between: 1 });
const bell = { first: 9, long: 0.75, gap: 0.25, count: 7 };
lessonHours({ ...bell, periods: [0, 2, 5] }); // one classroom
lessonHours({ ...bell, periods: [1, 3], during: 0.6 }); // a smaller class
lessonHours({ first: 6, long: 3, gap: 0.5, count: 4, periods: [0, 3] }); // split shift
shareAt(out, 9.4); // 1: a lesson has just ended
const sung = gatheringHours([{ at: 9, long: 0.5, share: 0.3 }, 11], { long: 1.2 }); // two services on a Sunday
shareAt(sung, 10.8); // a third of them are there already
```

**Shown by:** [bilkent/coffee-house/sounds.js](../../examples/bilkent/coffee-house/sounds.js), [bilkent/life/indoors-south.js](../../examples/bilkent/life/indoors-south.js).

## A player taking a ball from a return, bowling and knocking down pins

`createBowlingGame` of `motion/towns/bowling-game.js` ([Groups and places](place.md)). A bowler on a raised approach. Put the empty side of a bowlingPair under the live rack, and leave the third ball on that side of the return to the player.

```js
import { createBowlingGame } from 'roamwright/motion/towns/bowling-game.js';

const game = createBowlingGame({ lane: { x: 0, z: 0 }, speed: 7.4 });
game.update(1 / 60, 12); // one of the movers followed by createGameBall
```

**Gives back:** A crowd mover with one figure, a ball and ten pins in the frame of the head pin.

## A plough or a line of reapers that work a field row by row

`fieldTeamAt` of `motion/towns/field-teams.js` ([Groups and places](place.md)). Teams that work a field row by row: a plough, a harrow, a line of reapers.

```js
import { fieldTeamAt } from 'roamwright/motion/towns/field-teams.js';

const team = fieldTeamAt({ xW: 0, xE: 60, zA: 2, spacing: 2, pace: 1, ease: 2, turn: 4 }, seconds, {});
```

## A teacher before a class

`beforeClass` of `motion/towns/before-class.js` ([Parts](part.md)). Where one stands who teaches: before the first row of a room's seats with the face to them, and up at the board on the wall they look at. Found from the seats themselves, whatever the room.

```js
import { beforeClass } from 'roamwright/motion/towns/before-class.js';

const seats = [-1, 0, 1].flatMap(x => [3, 4, 5].map(z => ({ x, z, yaw: Math.PI }))), // three rows that look to -z
  floor = [[[-3, 0], [3, 0], [3, 6], [-3, 6]]];
beforeClass({ seats, solids: [], floor }); // [[0, 1.4, 0], [-0.4, 0.55, Math.PI, 'board'], ...]: `spots` for `createPosts`
```

**Gives back:** `[x, z, yaw]` where one speaks to the class, and where one writes, `[x, z, yaw, 'board']`; none where the seats look every way or there is no room before them.

## Cars and buses that drive about a real place among its people

`createRoadLife` of `motion/towns/road-life.js` ([Groups and places](place.md)). All that drives on the roads of a place, minding each other and whoever is on foot: cars at will on its planned roads and the buses of a line on their round. A car stops behind a bus at its stop or goes by in the other lane, both stop for whoever is on the road, and people wait at the kerb while something comes.

```js
import { planRoads } from 'roamwright/geometry/maps/road-plan.js';
import { createRoadLife } from 'roamwright/motion/towns/road-life.js';

const roads = planRoads({ roads: [{ line: [[-200, 0], [200, 0]], width: 7 }], leadsOn: () => true }), // geometry/maps/road-plan.js
  people = [],
  life = createRoadLife({ roads, count: 6, heightAt: () => 0, onFoot: () => people, seed: 3 });
life.update(1 / 60, 12.5); // each frame, the seconds that have passed
life.traffic; // for `createLineRoad({ traffic, ... })`, which draws it
life.isDriven(4, 1.7); // for `waitsFor` of `createPlacePeople`
```

**Gives back:** With `line` also all that `createBusLine` gives: its `buses`, `doors`, `doorAt` and `floorAt`; with `homes` the `drivers` of those cars, a mover for `standWorldPeople`. `update` drives all of them on; `seconds` is the time the lights go by, also to be read, for the lamps that show them (`createSignalLamps`). **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js).

## Cars and buses that stop for whoever is on the road, and people who wait until a car has gone

`createRoadWatch` of `motion/towns/road-watch.js` ([Parts](part.md)). What is on the road before whoever drives there: people on foot, wherever they go over it, and vehicles that something else drives, a bus on its own round among cars. And for people on foot, whether a vehicle is where they are about to step.

```js
import { createRoadWatch } from 'roamwright/motion/towns/road-watch.js';

const people = [{ ax: 9.4, ground: 0, az: 0.3, out: 1 }], // as `figures` of `createPlacePeople`
  watch = createRoadWatch({ onFoot: () => people, vehicles: () => [{ x: 30, y: 0, z: 0, yaw: Math.PI / 2, length: 12, width: 2.5 }] });
watch.look(); // once a frame
const ahead = (metres, out) => Object.assign(out, { x: metres, z: 0 }); // the way it takes
watch.room(ahead, { y: 0, half: 0.9, sight: 25 }); // 9 metres, to the one on foot
watch.isDriven(29, 0.5); // true: nobody steps there now
```

**Gives back:** `look`, once a frame, sees where those on foot are. `room`: metres along a way, `placeAhead` telling where one is so far on, to the first person or vehicle on it, Infinity where it is free; `half` is half the breadth of what goes there and `rise` the height difference between its middle and either bumper on a slope. `self` itself among the vehicles; who `isSqueezed` has stood beside another long enough and goes past it. `isDriven`: whether a vehicle is at a place or will be within a second or so.

## Cars that drive about a town, keep their distance and stop at the lights

`createStreetTraffic` of `motion/towns/street-traffic.js` ([Groups and places](place.md)). Drives vehicles on the lanes of a town (`street-lanes.js`): each keeps its distance from the one ahead, slows for bends, stops for lights, for people on a crossing and where another street goes first, and enters a junction only when it can leave it again. Trams and buses go their rounds and wait at stops. The same seed and the same steps give the same traffic.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { createStreetTraffic } from 'roamwright/motion/towns/street-traffic.js';

const { plan } = planQuarter({ seed: 7 });
const traffic = createStreetTraffic({ net: streetLanes(plan), signals: createSignals(plan), count: 40, seed: 7 });
traffic.update(1 / 60, seconds); // each frame
```

**Gives back:** `update` drives everything on; `bodies` is where each stands with its length and breadth, for the `watch` of whatever else is on the roads; `onCrossing` tells how many vehicles are on a crossing or let through to it; `behind` gives the place `{ x, z, dx, dz }` on its way so many metres behind a vehicle's front; `near` the seconds until the next vehicle that has not been stopped can reach a crossing.

## Cars, buses or trams that drive along a road, a bridge or a quay of a map, without a street plan

`createLineTraffic` of `motion/towns/line-traffic.js` ([Groups and places](place.md)). Vehicles that go along lines of a map, one way each, and come again from its beginning: over a bridge, along a quay or a road seen from afar, a tram with its stops. No plan of streets, lanes or lights is asked for; `createStreetTrafficView` draws them as it does a town's traffic. Whoever goes along one line goes as the one ahead of him does, so none runs into another, and where all are is worked out from the time alone.

```js
import { createLineTraffic } from 'roamwright/motion/towns/line-traffic.js';

const over = [[0, 0], [400, 30]],
  traffic = createLineTraffic({
    lines: [
      { line: over, out: 2, kinds: ['tram'], every: 90, stops: [60, 340] },
      { line: over, out: 6, kinds: ['saloon', 'taxi', 'van'], every: 5, pace: 9 }, // the lane beside it
      { line: [...over].reverse(), out: 6, kinds: ['saloon', 'taxi'], every: 6, pace: 9 }, // and the one that comes back
    ],
    seed: 4,
  });
traffic.update(1 / 60, 12.5); // each frame, the seconds that have passed
traffic.vehicles.length; // for `createStreetTrafficView({ fleet, traffic, heightAt })`
```

**Gives back:** What `createStreetTrafficView` asks of a traffic: `vehicles` as `createStreetTraffic` has them, `behind` a place on the way of one, so many metres behind its front; and `names`, the kinds a fleet needs for them (`orderVehicles`).

## Children who run about and play in a yard, a park or a street

`createTagGame` of `motion/towns/tag-game.js` ([Groups and places](place.md)). Children at tag: one is after the others, who run from them, stand and get their breath when nobody is near, and are after the rest themselves once they are caught. Figures for a crowd as `createPlacePeople` gives them.

```js
import { createTagGame } from 'roamwright/motion/towns/tag-game.js';

const game = createTagGame({ area: [[0, 0], [14, 0], [14, 9], [0, 9]], count: 5, looks: ['boy', 'girl'], heightAt: () => 0 });
game.update(1 / 60, 17); // each frame, at five in the afternoon
```

**Gives back:** One of the `movers` of `standWorldPeople`; `after` says which of them is after the others. **Shown by:** [bilkent/lojmans/people.js](../../examples/bilkent/lojmans/people.js).

## Convoys and travellers on a road as if they had been on their way all day

`createRoadTraffic` of `motion/towns/road-traffic.js` ([Groups and places](place.md)). People, carts and riders on a road, met and passed as if they had been on their way all day.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createRoadTraffic } from 'roamwright/motion/towns/road-traffic.js';

const traffic = createRoadTraffic();
const road = traffic.road([[0, 0], [0, 300]], groundAt);
const convoy = traffic.setOut(road, 1.2, { order: 0, count: 2, random: mulberry32(5) });
```

**Gives back:** `road`, `setOut`, `traveller`, `placeOn`, `keepingBack`, `goOn`.

## Indoor walking lines for a corridor, a furnished room or a hall with its own aisles

`createRoomWays` of `motion/towns/room-ways.js` ([Parts](part.md)). Paths from door to door through rooms. Adjacent rooms use the same clear gap in a shared open wall. A room can give its own aisles.

```js
import { createRoomWays } from 'roamwright/motion/towns/room-ways.js';

const { linesFor, finish } = createRoomWays({ building: { walls: [], doors: [] } });
const box = { x: 4, z: 3, yaw: 0, wide: 8, deep: 6, doors: [[0, 3]] };
const [path] = linesFor({ room: { id: 0 }, boxes: [box] });
path.into(2, 2); // from the path to a seat
const ways = finish();
```

**Gives back:** Call `linesFor` once per room, with its `boxesOfRoom`. It returns lines and approaches in plan metres. A passage uses the middle, a hall with `praying` the back of the rows (yaw in radians). `along` gives the lines outright, wider for a shop. `heads`, `[[x, z], [nx, nz]]` in plan metres, are where one comes on to the rows of a room with brinks from elsewhere, a gate in a gallery's rail, and the way in, into the room: a short way leads on from each, and whoever sits higher up than the floor's own way reaches comes from there. Call `finish` once to connect the aisles and return the ways in world metres, joined (`joinWays`).

## Nobody who walks or stands before the eye as a world opens

`keptBefore` of `motion/towns/kept-free.js` ([Parts](part.md)). A place kept free of people for a while: before the eyes of whoever opens a world, and between them and what they look at. Ways on foot are bent round it (`createFootLayer`), nobody stays, comes out or keeps a post in it, and after its time it is ground like any other. A whole world makes one of its opening view and gives it to its people as `free`.

```js
import { keptBefore } from 'roamwright/motion/towns/kept-free.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';

const free = keptBefore({ eye: [0, 1.7, 0], look: [0, 2, 9] }, { wide: 5 }), // about the eye, and to 5 m broad where it looks
  people = createPlacePeople({ ways: [{ line: [[-20, 4], [20, 4]] }], doors: [{ x: -20, z: 4 }, { x: 20, z: 4 }], heightAt: () => 0, count: 12, free });
free.begin(); // the visitor sees it: its time runs
free.pass(1 / 60); // each frame
people.update(1 / 60);
console.log(free.isKept(), free.holds(0, 5)); // true true
```

**Gives back:** Null for an eye that looks over people's heads. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## One person as you want them, among many

`planPeople` of `motion/towns/people-rows.js` ([Groups and places](place.md)). People told one by one: a row of data says where somebody stands, where they walk and how they look, and becomes what a crowd system takes. Each is a crowd of one, in a uniform of their own, so that their colors are theirs and nobody else's, and a lower quality leaves them out last.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { planPeople } from 'roamwright/motion/towns/people-rows.js';
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';

const rows = [{ name: 'The smith', x: 4, z: -7, hair: 0x2a5fd0, build: 1.2 }, { x: -20, z: 1, walk: [[30, 1]], look: 'basket' }];
const { people, kinds } = planPeople({ rows, random: mulberry32(7) });
const crowds = createCrowdSystem({ scene, camera, renderer, kinds });
for (const { list, clothes, x, z, reach, kind, uniform } of people)
  crowds.addCrowd(list, { tones: clothes, x, z, range: reach + 300, kind, uniform });
```

**Gives back:** `people`: a crowd for each, `reach` how far from (x, z) they go; `kinds`: the list for the crowd system, the one given with these people's own words over it. **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js).

## People in a building's rooms, and a match in its hall

`houseMovers` of `motion/towns/house-movers.js` ([Groups and places](place.md)). Everybody in one house, as movers: those its rows tell of, at its own seats and stations (`peopleIndoors`), and the games played in its halls (`createCourtGame`).

```js
import { houseMovers } from 'roamwright/motion/towns/house-movers.js';

const plan = {
  ...{ name: 'Gym', at: [0, 0], outline: [[0, 0], [0, 20], [40, 20], [40, 0]] },
  storeys: [{ height: 7, rooms: { name: 'hall', use: 'gym', doors: [{ at: [0, 6], wide: 1.8 }] } }],
};
const rows = [
  { room: 'hall', does: 'run', many: 4 },
  { game: { court: { x: 20, z: 10 }, many: 5, hours: [[18, 0], [18.1, 1], [21, 1], [21.1, 0]] } }, // the court in the plan's metres
];
const people = { movers: () => houseMovers({ plan, rows, hour: 18.5 }) }; // `people` of createWorld
```

**Gives back:** Movers, including staff at fitted counters and tills, each with `seen`, how far off it is drawn, and `inRooms`, that its rooms' lamps light them. **Shown by:** [bilkent/life/one-house.js](../../examples/bilkent/life/one-house.js).

## People in every room of a house without a row for each

`restOfHouse` of `motion/towns/rest-of-house.js` ([Groups and places](place.md)). Who is in the rooms of a house that no row of `peopleIndoors` tells of: by what each room is for, some in one and nobody in the next, the same each time. What rooms of one use may hold is dealt out among them: of a lesson, two who read, a lesson and nobody, half of the classrooms have a lesson.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { peopleIndoors } from 'roamwright/motion/towns/people-indoors.js';
import { restOfHouse } from 'roamwright/motion/towns/rest-of-house.js';

const plan = { name: 'School', outline: [[0, 0], [0, 12], [18, 12], [18, 0]], storeys: [{ height: 3.4, rooms: { cut: 'z', at: [9], parts: [
    { name: 'one', use: 'classroom', doors: ['way'] },
    { name: 'way', use: 'studyCorridor', doors: [{ at: [0, 10.5] }] },
  ] } }] },
  building = readBuilding(plan),
  told = [{ does: 'pass', many: 6 }],
  usual = { classroom: [{ does: 'lecture', share: 0.6 }, { does: 'study', share: 0.2 }, null] }; // a lecture, a few who read, or nobody
const storeys = peopleIndoors(building, [...told, ...restOfHouse(building, told, usual)]);
```

**Gives back:** More rows.

## People indoors who come through no wall, over no rail and into no stair well

`createStoreySolids` of `motion/towns/storey-solids.js` ([Parts](part.md)). What holds whoever is on one storey of a house: its walls, columns and rails, the holes its stairs climb through, the shafts and high halls it has no floor over, and where one steps onto a stair and off it.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';
import { createStoreySolids } from 'roamwright/motion/towns/storey-solids.js';

const rooms = { name: 'hall', doors: [{ at: [6, 8] }] },
  storeys = [
    { height: 3, rooms, stairs: [{ area: [1, 1, 3, 6], up: '+z' }] },
    { height: 3, rooms: { name: 'attic' } },
  ],
  building = readBuilding({ name: 'House', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys }); // prettier-ignore
const { solidsOf, comesBy } = createStoreySolids(building, { put: (x, z) => [x, z] });
createPrismField(solidsOf(1)); // upstairs: the walls of the attic, the rails round the stair and its hole
comesBy(building.stairs[0], 0); // the place before its lowest step
```

**Gives back:** `solidsOf` gives the prisms of a storey in the world, for `createPrismField`; `comesBy` where one stands who comes by a stair of the building, `[x, z]` in plan metres: before its first step on the storey it begins on, past its last on the one it leads to. `gatesTo` finds the gates that open onto the top of a stand within one step of the gallery. Give it the solids of each room and the distance in metres to probe into the aisle.

## People meeting outside the doors of a school, theatre or office

`doorGroups` of `motion/towns/door-groups.js` ([Groups and places](place.md)). Small groups beside entrances. They come through their own door, leave the approach clear while they wait, talk or sit and go back in. Each door has its own hours and its own crowd, so distant ones need no steps. Give the doors of neighbouring houses together to keep groups clear of one another.

```js
import { doorGroups } from 'roamwright/motion/towns/door-groups.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';

const groups = doorGroups({
  doors: [{ x: 0, z: 0, nx: 0, nz: 1, groups: 4 }],
  heightAt: () => 0,
  hours: [[7, 0], [9, 1], [17, 1], [20, 0]],
});
const visitors = groups.map(group => createPlacePeople({ ...group, hour: 10 }));
```

**Gives back:** Options for `createPlacePeople`, one per door with room for a group. Doors with no ground at the sill are left out. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## People of a campus, a station or a market who come, stay a while and go, by the hour

`createPlacePeople` of `motion/towns/place-people.js` ([Groups and places](place.md)). The people of a place that has a day of its own: a campus, a station, a hospital, a market. They come out of one door and go in at another, by the shortest way; they sit down where there is a seat, a step or a lawn, read, write, eat and talk there, get up and go on; they stand in a line where something is given out; and how many of them there are, and how many of those stay, goes by the hour: as it empties the place, some get up and all go in at the door nearest to them. Friends walk abreast where there is room and start a step apart along a narrow path. The same figures as `createOpenWalkers` moves, for the same crowds.

```js
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { ringOf } from 'roamwright/motion/towns/place-spots.js';

const people = createPlacePeople({
  ways: [{ line: [[-40, 0], [0, 0], [40, 0]], width: 5 }],
  doors: [{ x: -40, z: -6, yaw: 0 }, { x: 40, z: 6, yaw: Math.PI }], // each looks out the way its `yaw` says
  stays: [ringOf({ x: 4, z: 9, count: 4, rest: 'cross', at: { chat: 3, eat: 1 } })],
  queues: [{ line: [[-3, -4], [-9, -4]], serves: 12 }], // from the counter back
  heightAt: () => 0,
  day: { out: [[7, 0], [8.4, 1], [18, 0.6], [23, 0]], stay: 0.6 },
  count: 80,
});
people.update(1 / 60, 12.5); // each frame, at half past twelve
```

**Gives back:** `figures` for a crowd, `owners` the numbers of those with a dog; `bodies` those before a door, for whatever opens it (`standWorldPremises`); `middle` and `reach` the ground they are on. Told where the `eye` is, `update` moves those far from it in every other frame, two frames' way at once. While a figure runs on a treadmill, `onBelt` is true and its `travel` records belt distance. **Shown by:** [bilkent/center/people.js](../../examples/bilkent/center/people.js), [bilkent/coffee-house/people.js](../../examples/bilkent/coffee-house/people.js).

**Made of:**

- `motion/towns/at-doors.js`: Where people come and go: the floor behind a door, whoever comes before its leaves, and the open end of a way, where one stands in full view with no door to be gone behind.

## People of a town who keep to the pavement and wait at the kerb

`createStreetWalkers` of `motion/towns/street-walkers.js` ([Groups and places](place.md)). The people of a town of today on foot: they go along the pavements and round the corners, wait at the kerb for their light or for a gap, cross, stop before a shop or over a telephone, sit on the benches and stand and talk. It moves the figures of an ordinary crowd (`rendering/people/crowd-system.js`) as their keeper; the crowd draws them, and lets them step round one another.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { createStreetWalkers } from 'roamwright/motion/towns/street-walkers.js';

const plan = planStreets({ lines: [{ kind: 'avenue', points: [[-80, 0], [80, 0]] }, { kind: 'street', points: [[0, -60], [0, 60]] }] });
const walkers = createStreetWalkers({ plan, heightAt: groundAt, signals: createSignals(plan), count: 20 });
```

**Gives back:** `figures`: the list for the crowd's `addCrowd`, which puts its own records in their places. `on`: how many are on a crossing or about to step onto it, by its number (`street-lanes.js`). `update` moves them, once a frame before the crowd's own.

## People of a village who go along its roads, some with a load, and stop to talk

`planRoadWalkers` of `motion/towns/road-walkers.js` ([Parts](part.md)). People about a small place, planned from its roads alone: most go along a road, some with a load, stop on their way or go in at a door, and come back; some stand and talk at the roadside. For a town with squares, wells and stalls there is `planTownsfolk`.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { planRoadWalkers } from 'roamwright/motion/towns/road-walkers.js';

const people = planRoadWalkers({ count: 12, roads, random: mulberry32(4) });
```

**Gives back:** People for `addCrowd` of a crowd system.

## People on foot in lanes without cars, over a square, before a sight, over the crossings of a real map

`createOpenWalkers` of `motion/towns/open-walkers.js` ([Groups and places](place.md)). People on foot by the lines of a map, where no cars drive and where some do: in lanes from house to house, up stairs, over squares. They go along the lines of a map from one meeting of ways to the next, each on a line of their own, alone or with a friend; they stop before shops, sit on benches and at tables, stand in knots and talk, and where there is something to see they come to a stand, look up at it and take a picture. Where a way crosses a road they wait at the kerb for their light and for who drives, as `streets` tells (`footWays`, geometry/towns/foot-ways.js, gives such ways). The same figures as `createStreetWalkers` moves, for the same crowd (`createStreetLife`'s `walkers`).

```js
import { createOpenWalkers } from 'roamwright/motion/towns/open-walkers.js';

const walkers = createOpenWalkers({
  ways: [{ line: [[-40, 0], [0, 0]], width: 5 }, { line: [[0, 0], [30, 20]], width: 3 }],
  sights: [{ x: 0, z: 0, up: 30, from: [12, 26] }], // a tower: seen from this ring round it
  blocks: [{ x: 0, z: 0, r: 9 }],
  heightAt: () => 0,
  count: 60,
  seed: 7,
});
walkers.update(0.1, 0); // once a frame
```

**Gives back:** As `createStreetWalkers` gives them; `middle` is that of all ways; `on` tells how many are on a crossing or about to step onto it. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js).

## People on the bicycles of a street

`createStreetRiders` of `motion/towns/street-riders.js` ([Groups and places](place.md)). Who rides the bicycles of a street's traffic: a figure of the crowd on each, moved with it. The crowd's poser gives them the `cycle` pose (`crowd-today-poses.js`).

```js
import { createStreetRiders } from 'roamwright/motion/towns/street-riders.js';

const vehicles = [{ id: 0, kind: { name: 'bicycle' }, speed: 4 }]; // of a street's traffic
const riders = createStreetRiders({ vehicles, poseOf: id => ({ x: 0, y: 0, z: 4, yaw: 0 }) }); // `riders.figures` go into the crowd
```

**Gives back:** `figures`: the list for the crowd's `addCrowd`, which puts its own records in their places; `update` moves them, once a frame after the vehicles were placed.

## People on the pavements of a real map's roads, and over them where they are crossed

`roadsideWays` of `motion/towns/roadside-ways.js` ([Parts](part.md)). The pavements of a real map's roads as ways one walks: along every kerb that has a pavement behind it, over the mouths of side roads and car parks, over the road where it is crossed, and on to the paths that end close by. So a place has people everywhere its roads go, not only where its map draws a path. Worker-safe.

```js
import { roadsideWays } from 'roamwright/motion/towns/roadside-ways.js';

const walk = { width: 2 },
  ways = roadsideWays({
    sides: [{ line: [[0, 0], [80, 0]], kind: { walk } }, { line: [[80, 6], [0, 6]], kind: { walk } }], // as `dressKerbs` gives them, the pavement to the right
    crossings: [{ x: 40, z: 3, over: [0, 1], half: 3 }],
    paths: [{ line: [[20, 30], [20, 10]] }],
  }); // for `createPlacePeople`
```

**Gives back:** The ways, those that meet joined. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## People sitting together at tables or standing in groups by a display

`atChairs` of `motion/towns/chair-parties.js` ([Groups and places](place.md)). Seat people on furniture in a room or on a terrace. Use `placesOf` for the same turn and translation on nearby obstacles. For fitted rooms, `seatParties` groups neighbours and `seatedAt` places each group in the world.

```js
import { atChairs } from 'roamwright/motion/towns/chair-parties.js';

const stays = atChairs([{ places: [[0, 0, 0], [0, 1.5, Math.PI]] }], { table: 0.75 });
```

**Gives back:** The outdoor crowd's `stays`, in the world. **Shown by:** [bilkent/library.js](../../examples/bilkent/library.js), [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## People who come to their seats in a raked hall by its aisles, not over a rail or a brink

`createBrinkWays` of `motion/towns/round-brinks.js` ([Parts](part.md)). Ways through a room whose floor has brinks, raised rows, a stage, a sunken court, or whose walls stand between two places of it. A straight way that would go over a brink or through a wall goes round it instead, by the steps, aisles and doors there are.

```js
import { createBrinkWays } from 'roamwright/motion/towns/round-brinks.js';

const heightAt = (x, z) => (x > 2 && z > 1 ? 1 : x > 2 ? Math.max(0, z + 1) / 2 : 0); // a platform with a ramp up to it
const floor = createBrinkWays({ within: [[[0, -4], [0, 4], [6, 4], [6, -4]]], heightAt });
floor.isOpen([[1, 3], [5, 3]]); // false: there is a brink between
floor.between([1, 3], [5, 3]); // by the ramp
```

**Gives back:** `isOpen` says whether a line goes over no brink and through no wall, `isWalled` whether it goes through one; `standAt` gives a place back, or where a wall or a well is there the nearest one can come to it; `between` gives the points of the way from one place to another; `upTo` the points of the way from the nearest place of any of the lines to where the row of a seat begins, from where one goes along that row. Null where there is no way.

## People who go round posts, walls, rails and benches

`blocksOf` of `motion/towns/foot-blocks.js` ([Parts](part.md)). What bars people's way, as the round `blocks` that ways on foot are laid round (foot-net.js): posts, walls and rails told as the prisms of a house or of what stands round it, and as the boxes of a flight's rails.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { blocksOf, heightOnFloors } from 'roamwright/motion/towns/foot-blocks.js';

const blocks = blocksOf(
  [
    { points: [[0, 0], [0, 0.2], [6, 0.2], [6, 0]], y0: 0, y1: 1.1 }, // a wall of 6 m
    ...layGround({ heightAt: () => 0, rect: { x0: -8, z0: -8, x1: 8, z1: 8 }, areas: [], flights: [{ from: [2, 5], to: [2, 2], y0: 0, y1: 0.9, width: 5, steps: 6, rail: { at: [0.5] } }] }).solids,
  ],
  { heightAt: () => 0 },
); // `blocks` of `createPlacePeople`
const heightAt = heightOnFloors(() => 0, [{ points: [[0, 5], [0, 8], [4, 8], [4, 5]], y0: -0.2, y1: 0.8, floor: true }]); // over a landing before a door: 0.8 at 2, 6
```

**Gives back:** One for a post, a row of them along what is longer, and along each side of what is broad. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js), [bilkent/odeon/life.js](../../examples/bilkent/odeon/life.js).

## People who keep to the footway when carts go down the street

`cartway` of `motion/towns/crowd-cartway.js` ([Groups and places](place.md)). People and carts on one street: the carriageway a road's convoys follow through a town is kept free of the town's walkers and standers, and people of the town walk along its two footways, out through a gate and back. Plain data in metres, worked out once when a crowd is planned: nobody is watched for on the way.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { cartway, keepOffCartway } from 'roamwright/motion/towns/crowd-cartway.js';

const street = cartway([[-200, 0], [0, 0], [200, 0]]);
const folk = [stander(50, -0.4, 0, mulberry32(2))];
const gone = keepOffCartway(folk, street, (x, z) => Math.abs(z) < 5.7); // set aside; who found no room is given back
```

**Gives back:** The way (`ways.js`), and what `nearest` tells of a place: its distance `d` from the road's middle, that distance signed (`side`, positive to the right of someone going along the points) and the unit vector (nx, nz) to that right; null beyond `reach`. The answer is a shared scratch, to be read before the next call.

## People who sit at a terrace's tables and on its benches, and walk round them

`terraceGuests` of `motion/towns/terrace-guests.js` ([Wholes](whole.md)). Seats and approaches for `createPlacePeople` from the very furniture that stands on a terrace. Each party approaches by the nearest corner of a footway.

```js
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import { terraceGuests } from 'roamwright/motion/towns/terrace-guests.js';

const tables = [tableWithChairs([1, 3], { chairs: 2 })];
const court = terraceGuests({
  tables, benches: [[6, 2, Math.PI]], table: { stay: { at: { eat: 2, chat: 3 } } },
  ways: [{ line: [[0, 0], [6, 0]] }], doors: [{ at: [0, 0] }, { at: [6, 0] }],
});
```

**Gives back:** Options for `createPlacePeople`. **Shown by:** [bilkent/center/people.js](../../examples/bilkent/center/people.js), [bilkent/green/life.js](../../examples/bilkent/green/life.js).

## People who sit on uneven ground, on steps and at edges, and never on air

`spotsOnGround` of `motion/towns/spots-on-ground.js` ([Parts](part.md)). Fits the places where people come to rest to the ground as it lies there: whoever sits on a lawn leans with its slope, whoever sits on a step, a wall or a bench has their feet on what is before it, and a place that would hold somebody up in the air, half over an edge or inside a wall is left out.

```js
import { rowAlong } from 'roamwright/motion/towns/place-spots.js';
import { spotsOnGround } from 'roamwright/motion/towns/spots-on-ground.js';

const heightAt = (x, z) => (z > 0 ? 0 : 0.45); // a wall to sit on, whose edge runs along x
const stays = rowAlong({ line: [[0, 0], [9, 0]], y: 0.45, back: 0.3, rest: 'ground' });
const [{ spots }] = spotsOnGround(stays, { heightAt }); // `perch` 0.45: their feet are on the ground before it
```

**Gives back:** Without the places that nothing holds, and without the groups that have none left, or nobody to talk to.

## People who stand and walk beside hedges and beds, and never in them

`blocksOfPlants` of `motion/towns/plant-blocks.js` ([Parts](part.md)). What the shrubs of a place bar, as the round `blocks` that ways on foot are laid round and that nobody stops in (foot-net.js): each as broad as its kind grows it, a clipped piece of a hedge along its whole length, so that whoever waits beside a bed has it beside them and not about their knees.

```js
import { SHRUBS } from 'roamwright/geometry/plants/shrub-kinds.js';
import { blocksOfPlants } from 'roamwright/motion/towns/plant-blocks.js';

blocksOfPlants([{ name: 'clipped', x: 4, z: 2, size: 1.1, turn: 0.4 }, { name: 'thicket', x: 9, z: 3 }], { kinds: SHRUBS }); // `blocks` of `createPlacePeople` and `doorGroups`
```

**Gives back:** One round for a shrub, a row of them along a piece of hedge. What one steps over bars nobody. **Shown by:** [bilkent/standing.js](../../examples/bilkent/standing.js).

## People who stop in a corridor to talk or to look at a telephone, away from its stair

`corridorStops` of `motion/towns/corridor-stops.js` ([Groups and places](place.md)). Where those stop for a moment who only go along a corridor: by the wall, one alone with a telephone or two who talk, spread over its ways and away from the door. On a storey with one stair they give whoever comes up it somewhere to go. In a hall whose doors share one short frontage, passers can stop beyond the entrance, clear of the queues.

```js
import { corridorStops } from 'roamwright/motion/towns/corridor-stops.js';

const ways = [{ line: [[0, 0], [24, 0]], width: 2.4 }];
const stays = corridorStops({ ways, from: { x: 0, z: 0 }, many: 6 }); // `stays` of `createPlacePeople`
```

**Gives back:** `stays` for `createPlacePeople`, no more than there is room for: `spots`, how they `rest`, what they are `at` and for how many `minutes`.

## People who walk their dogs

`createDogsOnLeads` of `motion/towns/dogs-on-leads.js` ([Groups and places](place.md)). Dogs that go out on a lead: each keeps a little ahead of its owner on the side of the hand that holds it, runs on and hangs back within the length of the lead, and noses about or sits when they stop. It moves records of the crowd's herds (`rendering/animals/crowd-herd.js`), and tells each owner where the far end of the lead is (`motion/crowds/held-things.js`).

```js
import { CrowdFigure } from 'roamwright/motion/crowds/crowd-figure.js';
import { createDogsOnLeads } from 'roamwright/motion/towns/dogs-on-leads.js';

const people = [new CrowdFigure({ ax: 0, az: 0, yaw: 0.4, speed: 1.3 })];
const dogs = createDogsOnLeads({ people, owners: [0] }); // `dogs.figures` go into a crowd of dogs
dogs.update(dt, seconds);
```

**Gives back:** `figures`: the list for the crowd's `addCrowd` with the look of a herd of dogs, which puts its own records in their places. `update` moves them, once a frame after their owners.

## Places for people to sit in a ring, on a step, on a wall, about a lawn

`ringOf` of `motion/towns/place-spots.js` ([Parts](part.md)). Where people come to rest about a place, as groups of spots for `createPlacePeople`: a ring on a lawn or on a square, a row along a step, a wall or a kerb, the places round a bench that is told, people strewn over a lawn, rows that face one way on the floor of a hall.

```js
import { beforeGuide, inRows, onFlight, ringOf, rowAlong, seatsOf, strewn } from 'roamwright/motion/towns/place-spots.js';

const stays = [
  ringOf({ x: 4, z: 8, count: 4, wide: 0.9, rest: 'cross' }), // four on the grass
  ringOf({ x: -6, z: 2, count: 3, wide: 0.6, rest: 'talk', seed: 7 }), // three friends in a loose triangle
  ...rowAlong({ line: [[0, 0], [9, 0]], y: 0.48, perch: 0.48, rest: 'ground' }), // on a low wall, their feet on the ground
  ...onFlight({ from: [0, -4], to: [0, -7], y0: 0, y1: 1.5, steps: 10, width: 9, count: 5 }), // at the sides of a stair, where nobody walks
  beforeGuide({ x: 0, z: 20, yaw: 0, count: 7 }), // who listens to a guide
  ...strewn({ area: [[10, 10], [30, 10], [30, 30], [10, 30]], count: 8, seed: 3 }),
  ...inRows({ x: 0, z: 40, yaw: 0, wide: 12, rows: 4, rest: 'heels' }), // side by side on a carpet, the front row the first to fill
  ...inRows({ x: 3, z: 12, wide: [4, 5, 7] }), // a widening hall, one breadth per row
];
const seats = seatsOf(stays, { taken: 0.6, seed: 5 }); // or, of the same places, who is there all day, for `createOpenWalkers`
```

**Shown by:** [bilkent/dorms/life.js](../../examples/bilkent/dorms/life.js), [bilkent/dorms/sports-ground.js](../../examples/bilkent/dorms/sports-ground.js).

## Somebody walks round a thing that stands across their way

`wayRound` of `motion/towns/go-round.js` ([Groups and places](place.md)). The way round what stands across somebody's line: a counter, a table, a flower box. They leave their line before it, keep to its side with their shoulder, and take the line up again behind it.

```js
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';
import { wayRound } from 'roamwright/motion/towns/go-round.js';

const counter = createPrismField([{ points: [[2, -1], [2, 1], [3, 1], [3, -1]], y0: 0, y1: 1.1 }]),
  isClear = (x, z) => counter.clear(x, z, 0, 0.16),
  way = { x: [0, 6], y: [0, 0], z: [0, 0], at: [0, 6] };
const round = wayRound({ way, gone: 1.7, x: 1.7, z: 0, isClear });
round.gone > 3; // true: where their line is free again, metres along it
round.points.length > 1; // true: the corners they walk by
```

**Gives back:** The places `[x, z]` to walk by, the last one on their line again, `gone` metres along it; null where there is no way round nearby, or where nothing stands between them and a line that is free.

## Somebody who comes home by car, parks and goes in at their door

`createCarsHome` of `motion/towns/cars-home.js` ([Groups and places](place.md)). Cars that belong to somebody: one stands in its bay, its driver comes out of the house, gets in, backs out and drives off to another bay of theirs, stands there a while and comes home again. Beside the cars that drive about at will (`createRoadLife`, whose `homes` they are): both mind each other and whoever is on foot.

```js
import { createCarsHome } from 'roamwright/motion/towns/cars-home.js';

const home = createCarsHome({
  cars: [{
    ...{ kind: { name: 'hatch', length: 4.1, width: 1.75 }, look: 'uncle' },
    way: [[-14, 0], [90, 0]], // the middle of the street, ten metres past both bays
    bays: [{ x: 0, z: -8, yaw: 0, walk: [[1, -12], [4, -16]] }, { x: 75, z: 8, yaw: 0, walk: [[78, 14]] }], // each with the way to a door
  }],
  heightAt: () => 0,
});
home.update(1 / 60); // each frame
const [{ x, z, yaw }] = home.bodies;
```

**Gives back:** `vehicles`, `bodies` and `behind` as those of `createStreetTraffic`; `drivers` one of the `movers` of `standWorldPeople`. A vehicle is `isLeft` while nobody is in it.

## Somebody who is moved or steps aside and must not come out behind a thin wall

`isOpenBetween` of `motion/towns/open-between.js` ([Parts](part.md)). Whether one can step from one place to another straight on, looked at all the way and not only where one comes to stand: a net, a rail or a pane between the two bars it, however thin.

```js
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';
import { isOpenBetween } from 'roamwright/motion/towns/open-between.js';

const net = createPrismField([{ points: [[2, -3], [2, 3], [2.02, 3], [2.02, -3]], y0: 0, y1: 2 }]),
  isFree = (x, z) => net.clear(x, z, 0, 0.1);
isOpenBetween({ x: 1, z: 0 }, { x: 3, z: 0 }, isFree); // false, though there is room at both
```

## Spread the people of a wide place over all its paths instead of crowding one of them

`placesApart` of `motion/towns/places-apart.js` ([Groups and places](place.md)). A place whose ways do not all hang together, as so many places: a wall, a brink or a gap in the map leaves parts nobody gets to from the others. `createPlacePeople` has all its people where most of the doors are; the whole crowd of a wide campus then walks one lane of it. Here each part gets its share of them, by how much of the ways it has.

```js
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { placesApart } from 'roamwright/motion/towns/places-apart.js';

const groups = placesApart({
  ways: [{ line: [[-90, 0], [-5, 0]], width: 4 }, { line: [[5, 0], [90, 0]], width: 4 }], // a wall stands between the two
  doors: [[-88, 4], [-12, 4], [12, 4], [88, 4]].map(([x, z]) => ({ x, z, yaw: Math.PI })),
  heightAt: () => 0,
  count: 160,
}).map(createPlacePeople);
for (const people of groups) people.update(1 / 60, 12.5); // each frame, at half past twelve
```

**Gives back:** The place as it is where it has one part people can cross; else one for each such part, the longest first and as many people in all as before. Each has the doors, the stays and the lines of its own ways. Whoever has a look or a dog told by name is in the first, and so is a part's `figures`. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js).

## Standing groups clear of other parties and passing walkers

`spaceStays` of `motion/towns/standing-room.js` ([Parts](part.md)). Room for standing groups beside a through walk. Keep seats and posts fixed, move friends together and keep the way open between districts.

```js
import { ringOf } from 'roamwright/motion/towns/place-spots.js';
import { counterBlocks, spaceStays } from 'roamwright/motion/towns/standing-room.js';
const ways = [{ line: [[0, 0], [10, 0]], width: 3 }];
const stays = [ringOf({ x: 4, z: 0, rest: 'talk', count: 2, wide: 0.55, informal: 'after' })];
const posts = [{ spots: [[4, 0.4, 0]] }];
const [court] = spaceStays([{ ways, stays, blocks: counterBlocks(posts), heightAt: () => 0 }], { reserved: [{ x: 4, z: 1 }] });
```

**Gives back:** Districts in the same order. No input is changed. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js), [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## Students in the rooms of a building, people in an office, a waiting room, a canteen

`peopleIndoors` of `motion/towns/people-indoors.js` ([Groups and places](place.md)). The people of a house told by a plan (geometry/premises/building-plan.js): who sits in which room, at what, and at which hours, and who goes along its corridors. From rows of data it finds the seats in the rooms' own furniture, the ways from door to door and the doors and stairs people come by, one storey after another, for `createPlacePeople`. Where nobody sits on a chair, a hall with a carpet, a studio with mats, a row tells the places on its floor itself (`stays`, as place-spots.js lays them).

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { peopleIndoors } from 'roamwright/motion/towns/people-indoors.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';

const rooms = { cut: 'z', at: [9], parts: [
    { name: 'class', use: 'classroom', doors: ['corridor'] },
    { name: 'corridor', doors: [{ at: [0, 10.5] }, { at: [18, 10.5] }] },
  ] },
  building = readBuilding({ name: 'School', outline: [[0, 0], [0, 12], [18, 12], [18, 0]], storeys: [{ height: 3.4, rooms }] });
const rows = [
  { room: 'class', does: 'lecture', share: 0.7, hours: [[8.4, 0], [8.5, 1], [12.3, 1], [12.4, 0]] },
  { does: 'pass', many: 12 }, // along the corridor
  // a yoga lesson would be: { room: 'studio', stays: inRows({ x: 4, z: 7, yaw: Math.PI, wide: 6, rows: 3, deep: 2, rest: 'heels' }), hours: [[18, 0], [18.2, 1], [19, 1], [19.1, 0]] }
  // { room: 'cafe', does: 'wait', line: [[2, 4], [6, 4]], serves: 25 }, a queue from its counter back
];
const storeys = peopleIndoors(building, rows, { seed: 3 }).map(options => createPlacePeople(options));
```

**Gives back:** One for each storey with people.

## The doors, seats and queues reachable on a network of footpaths

`layPlaces` of `motion/towns/place-layout.js` ([Groups and places](place.md)). Where the people of a place can go on foot. Fits doors, seats and queues to the longest connected set of ways linking two permanent entrances, or reaching the one door for round trips. A guided group without doors uses the longest stretch.

```js
import { layPlaces } from 'roamwright/motion/towns/place-layout.js';

const layout = layPlaces({
  ways: [{ line: [[0, 0], [10, 0]] }],
  doors: [{ x: 0, z: 0 }, { x: 10, z: 0 }],
  heightAt: () => 0,
});
```

**Gives back:** The routes and their destinations, the middle of the place and how far it reaches.

## The lanes of a town's streets, and which leads into which

`streetLanes` of `motion/towns/street-lanes.js` ([Groups and places](place.md)). The lanes of a street plan as ways to drive along: one for each lane of each street, and at every junction the links from each lane to those it may be left for, with what each link crosses. Pure arithmetic on `planStreets`' plan; nothing drives here (`street-traffic.js`).

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';
import { placeOn, streetLanes } from 'roamwright/motion/towns/street-lanes.js';

const { plan } = planQuarter({ seed: 7 }),
  net = streetLanes(plan, { drive: 'left' });
placeOn(net.lanes[0], 12, {}); // twelve metres along the first lane: `{ x, z, dx, dz }`

// one-way streets of a real town: what drives out at an end of the map comes in again at another
const avenue = { kind: 'avenue', oneWay: true, lanes: 4, parking: 0, aside: 1.2, points: [[0, -90], [0, 90]] };
streetLanes(planStreets({ lines: [avenue, { kind: 'lane', points: [[-60, 0], [60, 0]] }] }), { through: true });
```

**Gives back:** `crossings`: where people cross, by the numbers the lanes give; twice the street's number, one more at its far end.

## The people in the houses of a place, by the plans of those houses

`houseJobs` of `motion/towns/house-people.js` ([Groups and places](place.md)). Who is in the houses of a place, told house by house: the plan, how many there are at most, and the rows of `peopleIndoors` that say who does what in which room. A worker reads the rooms while the page is open, once somebody comes near the house; without one the page does.

```js
import { createHousePeople, houseJobs } from 'roamwright/motion/towns/house-people.js';

const plan = { name: 'Refectory', at: [40, 12], turn: 0.4, outline: [[0, 0], [0, 12], [18, 12], [18, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', use: 'refectory', doors: [{ at: [0, 6], wide: 1.4 }] } }] };
const houses = [{ name: 'refectory', plan, most: 60, middle: [9, 6], reach: 12, rows: [{ room: 'hall', does: 'eat', share: 0.8 }] }];
const jobs = houseJobs(houses); // of the world's worker, beside `worldJobs()`
const movers = createHousePeople(houses, { hour: 12 }); // among the `movers` of a world's people; with `workers`, the pool, they are read there
```

**Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js).

## The people of a house made by a worker while the page is open

`createLatePeople` of `motion/towns/late-people.js` ([Groups and places](place.md)). People of a place that is told of later than its crowd is made: what a worker reads out of a building's rooms comes when the page is open already. Their figures are there from the first, and nobody sees them until their places have come.

```js
import { createLatePeople } from 'roamwright/motion/towns/late-people.js';

const people = createLatePeople({
  most: 12, middle: { x: 40, z: 12 }, reach: 12, seen: 50,
  told: async () => [{ // a passage, read on approach
    ways: [{ line: [[30, 12], [50, 12]] }],
    doors: [{ x: 30, z: 12, yaw: Math.PI / 2 }, { x: 50, z: 12, yaw: -Math.PI / 2 }],
    heightAt: () => 0, count: 12,
  }],
});
await people.ready; // ask for the passage now
```

**Gives back:** `ready` once they are there; whoever asks for it has them told.

## The round of a tram or a bus through a town, and its stops

`junctionsAlong` of `motion/towns/street-rounds.js` ([Groups and places](place.md)). The rounds of a town's trams and buses: which lanes one goes by, where it stops, and what goes there. Pure arithmetic on a plan and its lanes; `street-traffic.js` drives them.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { ROUND_KINDS, junctionsAlong, stopsOn, wideRound } from 'roamwright/motion/towns/street-rounds.js';

const { plan } = planQuarter({ seed: 7 }),
  net = streetLanes(plan),
  round = wideRound(net, junctionsAlong(plan, plan.legs[0].line));
const stops = stopsOn(net, round, ROUND_KINDS.bus.length);
// `createStreetTraffic({ rounds: [{ kind: ROUND_KINDS.bus, count: 3, round, stops }] })` sends three of them round
```

**Gives back:** The junctions' numbers. **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js), [modern-town/world.js](../../examples/modern-town/world.js).

**In `ROUND_KINDS`:** `tram`, `bus`.

## The shortest way on foot through the lanes of a map, a line of their own for each who walks

`footNet` of `motion/towns/foot-net.js` ([Parts](part.md)). The ways on foot of a map as a net: where they meet, the shortest way from one place on them to another, and a line of one's own laid along them, round what stands there and in from the walls. For whoever moves people on foot without pavements (open-walkers.js, place-people.js).

```js
import { createFootLayer, createFootRoutes, footNet } from 'roamwright/motion/towns/foot-net.js';
import { footWay } from 'roamwright/motion/towns/pavement-ways.js';

const net = footNet([{ line: [[0, 0], [40, 0]], width: 4 }, { line: [[40, 0], [40, 30]] }]),
  { nearest, route } = createFootRoutes(net),
  { lay } = createFootLayer({ heightAt: () => 0 }),
  way = footWay(); // pavement-ways.js
for (const { link, from, to } of route(nearest(2, 1), nearest(40, 28))) lay(way, net.links[link], from, to, 0.4);
```

**Gives back:** `nodes`, `links`. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js), [bilkent/odeon/life.js](../../examples/bilkent/odeon/life.js).

## Townspeople about their day, planned

`planTownsfolk` of `motion/towns/crowd-town.js` ([Groups and places](place.md)). Town pedestrian and twilight utility-crew planners: generates stallholders, well-goers, porters, terraced-avenue errand walkers, and twilight valve/station crews from town street-life records and layout predicates.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { planTownsfolk } from 'roamwright/motion/towns/crowd-town.js';

const people = planTownsfolk({
  rng: mulberry32(7),
  life: { routes: [{ sp: 1.2, pts: [{ x: -20, z: 0, w: 3 }, { x: 20, z: 0, w: 5 }] }] },
  bounds: { x0: -20, spanX: 40, z0: -4, spanZ: 8 },
  avenues: [0],
  crossLane: (lane, along, offset) => ({ x: offset, z: along }),
  walkers: 12,
});
people.length; // for `addCrowd` of a crowd system
```

**Gives back:** Plain crowd member descriptors ready for `addCrowd`. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## Townspeople who live in their houses and go about by the hour, a market, a fountain, a call to prayer

`quarterDay` of `motion/towns/quarter-day.js` ([Groups and places](place.md)). The people of a quarter of a town by the day's hours, from what its map and its houses already say: they come out of their own front doors, go along the lanes and over the squares, stop where people meet, at the stalls or before a temple when it calls, stand in line at a fountain, and are home when the gates shut. For `movers` of a world's people; whoever has other needs calls `createPlacePeople` itself.

```js
import { quarterDay } from 'roamwright/motion/towns/quarter-day.js';

const lanes = [{ line: [[-40, 0], [40, 0]], width: 4 }];
const plots = [{ x: -20, z: -7, deep: 8, turn: 0 }, { x: 20, z: 7, deep: 8, turn: Math.PI }];
const [people] = quarterDay({
  lanes, plots, count: 30, groundAt: () => 0,
  meetings: [{ x: 3, z: 5, count: 3, hours: [[7, 0], [8, 1], [18, 0]] }],
  queues: [{ line: [[0, -3], [6, -3]], serves: 20 }],
});
people.update(1 / 60, 9); // each frame, at nine in the morning
```

**Gives back:** One `createPlacePeople`, as `movers` gives them. **Shown by:** [istanbul-1580/day.js](../../examples/istanbul-1580/day.js).

## Traffic lights that change in turn, and when people may cross

`createSignals` of `motion/towns/signal-phases.js` ([Groups and places](place.md)). Traffic lights by the clock: at each junction that has them the streets that face each other go together, one pair after another, and people cross a street while its own traffic waits. What they show is read off the time, so nothing has to be kept.

```js
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';

const signals = createSignals(planStreets({ lines: [
  { kind: 'avenue', points: [[-80, 0], [80, 0]] },
  { kind: 'street', points: [[0, -60], [0, 60]] },
] }));
```

**Gives back:** `has`: whether a junction has lights, `holds` whether a street has at that end. `at`: what those before a junction show to who comes along a street, `end` 0 at the street's first junction and 1 at its last (`SIGNAL`; always `go` where there are none). `walk`: whether people may begin to cross that street there; `left`: seconds until its own traffic goes. **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js).

## Two people playing catch on a lawn or in a yard

`createCatchGame` of `motion/towns/catch-game.js` ([Groups and places](place.md)). A pair throwing a ball to one another, from the hands of one to the hands of the other across uneven ground.

```js
import { createCatchGame } from 'roamwright/motion/towns/catch-game.js';

const game = createCatchGame({ places: [[1, 2], [6, 2]], heightAt: () => 0 });
game.update(1 / 60, 14); // each frame
game.ball; // the moving centre, for createGameBall
```

**Gives back:** A mover for `standWorldPeople` with a ball for `createGameBall`. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## Where whoever gets up goes next: another seat, a line or a door, as the hour, the rain and their company have it

`createPlaceChoice` of `motion/towns/place-choice.js` ([Parts](part.md)). Where the people of a place go next: by what the hour has in use and how much, by what stands free, by who they are and how many go together. `createPlacePeople` asks it for each party that gets up, comes out or has been served; it moves nobody itself.

```js
import { createPlaceChoice } from 'roamwright/motion/towns/place-choice.js';

const doors = [{ busy: 1, told: { x: 0, z: 0, yaw: 0 } }, { busy: 1, told: { x: 30, z: 0, yaw: 0 } }],
  party = { at: doors[0], size: 1, members: [{ n: 0 }] };
const { nextFor } = createPlaceChoice({
  places: { doorways: doors, stayPlaces: [], queuePlaces: [], houses: doors },
  parties: [party],
  figures: [{ ax: 0, az: 0 }],
  about: { hour: 12, isWet: false, out: 1, isPlacing: false },
  day: { stay: 0 },
  manners: { minutes: [2, 9] },
  random: Math.random,
});
nextFor(party); // the other door
```

**Gives back:** `allowed`, how many parties the hour has out; `doorFor`, `nearDoorOf` and `nextFor` the place a party goes to: any door, the nearest one, or whatever comes next; `isDry` and `isInKept` whether a place may be used in this weather, and whether it lies in what is kept free.

## Inner parts that several share

- `motion/towns/foot-steps.js`: The steps of people who go along a line of their own (foot-net.js): each frame a figure is brought on towards a point a little ahead of it, slower uphill, and round whoever is in its way.
- `motion/towns/pavement-ways.js`: Where people go on foot in a street plan: along the pavements clear of what stands at the kerb, round the corners, and over the streets where these are crossed.
- `motion/towns/place-parties.js`: Who the people of a place are, before they set out (place-people.js): who goes with whom, how fast, who ever sits down and who only passes, what each has in the hand on the way.
- `motion/towns/place-settling.js`: How somebody of a place (place-people.js) comes to rest on a spot, passes the time there and gets up: the last steps, the turn, down; one thing at a time in their hands, put away before the next is taken out.
- `motion/towns/seat-measures.js`: What seats people sit on measure, for whoever puts people on them.
- `motion/towns/street-gaze.js`: Where people of a street turn their heads for a reason of their own: up and down the road before they step onto it, over the goods in a window, to whoever walks beside them.
