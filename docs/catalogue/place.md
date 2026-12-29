---
title: Groups and places
---

# Groups and places

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Many together, and where they are: a crowd, a herd, a street, a quarter, a harbour, a stretch of land.

Level 4 of 6; made of: [Wholes](whole.md); goes into: [A world](world.md). [All needs](README.md).

## A boatman who rows his boat himself

`createRower` of `rendering/people/rower.js`. A man at the oars of a small boat: one posed figure that holds the grips of both looms and goes with them, stroke by stroke, with no bones to move.

```js
import { createRower } from 'roamwright/rendering/people/rower.js';

// `boat.ports` are her two oars' (geometry/ships/ship-oars.js), `body` a figure posed as FIGURE_ATTITUDES.rowing
const row = createRower({ parent: boat.group, geometry: body, material, ports: boat.ports });
row(3.2 * seconds); // each frame: how far on the stroke is, radians
```

**Gives back:** Moves him to where the stroke has come to, by the same phase and orders as the oars. It allocates three short lists a call.

## A building one walks into through its own door, with rooms, stairs and furniture

`createWalkInBuilding` of `rendering/premises/walk-in-building.js`. A building one walks into, out of a plan as data: its outside stands at once; its rooms are built as somebody comes near, behind the very doors and windows one sees them by, and only those that can be seen are drawn. There is no loading and no other scene: a walker goes in at the door.

```js
import { createWalkInBuilding } from 'roamwright/rendering/premises/walk-in-building.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const plan = {
  name: 'Reading room',
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8], wide: 1.8 }] } }],
};
const kit = createWalkInKit({ mirrored: skyTexture }),
  building = createWalkInBuilding({ plan, kit, parent: scene, spaces });
// each frame:
kit.update(dt, daylight); // the sky's light now, as `updateRoomLight` takes it
building.update(dt, { camera, bodies: [visitor] });
```

**Gives back:** `update` takes who is near its doors as `bodies` (`{ x, y, z, vx, vz, radius }`, y their feet), and as `visitor` the one of them whose `vx` and `vz` a revolving door may turn, whose `y` a lift raises, as it does that of all who stand in it, and whose look the camera's is; `settle` waits for the rooms begun; `told` counts the rooms drawn now, those built, those whose walls had to be built in the frame that showed them, and whether the eye is in one of them. **Ends:** `dispose()`.

## A bus that comes to its stop, and people who get on and off

`createBusLine` of `motion/towns/bus-line.js`. Buses on a line of their own round a place: each goes the round at its pace, slower through the bends, waits for whoever is before it, stands at the stops with its doors open while people get off and on, and goes on. Two on one line keep apart. The doors it opens are doors of the place's people (`createPlacePeople`): whoever waits at a stop gets in there, and gets off at another.

```js
import { createBusLine } from 'roamwright/motion/towns/bus-line.js';

const line = [[0, 0], [80, 0], [80, 60], [0, 60]], // the middle of the road, the way they go
  shuttle = createBusLine({ line, stops: [{ x: 40, z: 4 }], count: 1, heightAt: () => 0 });
shuttle.update(1 / 60);
const [{ x, z, yaw, open }] = shuttle.buses; // for `createLineBuses` (rendering/vehicles/line-buses.js)
```

**Gives back:** `doors` for the `doors` of `createPlacePeople`, for each stop the front one, by which people get on, and the one they get off by; `doorAt` is which of these a stay at a stop is for (`door`); `floorAt` is the height of the floor of a bus that stands there, for `heightAt`; null beside it.

## A bus that opens its doors at a stop, in the colours of its line

`createLineBuses` of `rendering/vehicles/line-buses.js`. Draws the buses of a line (`createBusLine`, motion/towns/bus-line.js): the town's own bus in the line's paint, people in its seats, its wheels turning, and at a stop its doors open, their leaves swung in, so that whoever gets on goes in at them. Their forms are made by the workers.

```js
import { createBusLine } from 'roamwright/motion/towns/bus-line.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createLineBuses } from 'roamwright/rendering/vehicles/line-buses.js';

const shuttle = createBusLine({ line: [[0, 0], [80, 0], [80, 60], [0, 60]], stops: [{ x: 40, z: 4 }], count: 1, heightAt: () => 0 }),
  buses = createLineBuses({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null), buses: shuttle.buses, paint: 0xe6e6e0 });
await buses.ready;
shuttle.update(1 / 60);
buses.update(camera, 1 / 60, { night: false }); // each frame, after the line's own `update`
```

**Gives back:** `ready`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [bilkent/life/shuttle.js](../../examples/bilkent/life/shuttle.js).

## A camp of huts in rows with lanes between, for slaves, miners or soldiers

`hutRanks` of `geometry/towns/hut-ranks.js`. Huts in ranks with lanes between them, as a camp of slaves, miners or soldiers is laid out by whoever orders it and built by whoever must live there: none quite in line, none quite the size of the next, and here and there one missing. Worker-safe: it needs no Three.js.

```js
import { hutRanks } from 'roamwright/geometry/towns/hut-ranks.js';

const huts = hutRanks({ x: -40, z: -30, ranks: 6, columns: 9, apart: [9, 13] }, { clear: (x, z) => Math.hypot(x, z) > 12 });
// each { x, z, wide, deep, high, turn, rank, column, roll }
```

**Gives back:** Metres and radians; `roll`, 0 to 1, is each one's own number, for what it is built of.

## A camp, whole: tents, a fire, seats and goods, on any ground

`pitchCamp` of `geometry/props/camp.js`. Pitches a camp: tents round a fire with their doors to it, and about the fire what its people have set down: seats, a woodpile, barrels, crates, sacks, bedrolls. It takes the lie of the land from you, and tells where everything stands.

```js
import { pitchCamp } from 'roamwright/geometry/props/camp.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const { flames, solid } = pitchCamp(kit, { x: 40, z: -12, tents: 5, groundAt });
```

**Gives back:** How far it goes from its fire, where everything stands, where its fires burn, where people can sit and which way they look, and what bars the way. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## A campus, a quarter or a harbour full of life: people out of doors and in the houses, those who work there, beasts and a bus

`createPlaceLife` of `rendering/world/place-life.js`. All the life of a place in one: who comes, stays and goes out of doors, who is in its houses, who works there, its cats and dogs, and the buses of a line that people get on and off. Each part is told by itself and may be left out.

```js
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createPlaceLife } from 'roamwright/rendering/world/place-life.js';

const life = createPlaceLife({
  ...{ hour: 10, crowds: { looks: STUDENT_LOOKS } },
  outdoors: groundAt => [{ // options of `createPlacePeople`, a part of the place each
    ...{ count: 30, ways: [{ line: [[-20, 0], [20, 0]] }], heightAt: groundAt },
    doors: [{ x: -20, z: 0, yaw: 1.6 }, { x: 20, z: 0, yaw: -1.6 }],
  }],
  posts: [{ posts: [{ look: 'gardener', spots: [[3, 4, 0], [5, 6, 1]], at: { rake: 1 } }] }],
});
const { people } = life; // of `createWorld`; its `build` calls `life.show(world, glass)`, its `onFrame` `life.update(world.camera, seconds)`
```

**Gives back:** `people` for that of `createWorld`; `show` once its world is there, with what its windows share: `line` is what `startLine` gave, whose `traffic` `createLineRoad` draws; `update` once a frame, with whether lamps are lit. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## A car for an advertisement on a screen

`screenVehicle` of `rendering/vehicles/screen-vehicle.js`. A vehicle that turns on its stand before a camera, to be filmed for screens (`rendering/light/screen-cast.js`).

```js
import { vehicleForms } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
import { screenVehicle } from 'roamwright/rendering/vehicles/screen-vehicle.js';

// here on the page; a town that has made its vehicles on workers (`orderVehicles`) gives the same `forms`
const forms = { saloon: vehicleForms('saloon'), van: vehicleForms('van') };
const cast = createScreenCast({
  things: [screenVehicle('saloon', { uniforms, forms }), screenVehicle('van', { uniforms, forms, paint: 0x2060a0, turns: -0.2 })],
});
onFrame(seconds => cast.update(renderer, seconds));
```

**Shown by:** [times-square/actors.js](../../examples/times-square/actors.js).

## A caravans' camp with its herd, and a caravan that goes out along the road and comes back

`caravanCamp` of `motion/herds/caravan-camp.js`. The beasts of a caravans' camp by a road: the camp's herd at graze on the open ground to the road's side, a file of pack beasts that walks out along the road, halts a while and comes back, and the places the camp's dogs keep to. Every beast is a crowd member on a timed round (motion/crowds/crowd-routine.js), for a crowd registry to draw. Arithmetic only, worker-safe.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { caravanCamp } from 'roamwright/motion/herds/caravan-camp.js';

const at = (along, across) => [across, along], // the camp's road runs south from the origin
  { herd, file } = caravanCamp(mulberry32(7), { at, roads: [[[0, 100], [0, 600]]] });
herd.list.length + file.list.length; // the members of two crowds
```

**Gives back:** The two crowds' members and where each is told to be, and the dogs' spots, `[x, z, count, reach]` (`beastsAbout`, motion/herds/crowd-beasts.js).

## A city to the horizon, seen from the air: streets, cars, rivers, a park and thousands of houses

`createCityHorizon` of `rendering/towns/city-horizon.js`. A city that goes on to the horizon round the quarter one walks in: its streets on their grid, with cars, crossings and trees that read from the air, its rivers and its park where they lie, and its houses in their thousands. All of it is one ground and a few meshes, for whoever looks from a roof or flies.

```js
import { createCityHorizon } from 'roamwright/rendering/towns/city-horizon.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { planSkyline } from 'roamwright/geometry/towns/skyline.js';

const grid = { x: 0, z: 0, turn: 0.5, block: [240, 60], streets: [28, 20] },
  river = [[-1500, -6000], [-1500, 6000], [-2800, 6000], [-2800, -6000]],
  horizon = createCityHorizon({
    parent: worldGroup, glassUniforms: cityGlassUniforms(cityUniforms(), null), grid, own: [-268, 268, -300, 320], water: [river],
    houses: planSkyline({ ...grid, seed: 3, inner: 900, reach: 3600, isFree: (x, z) => x > -1450 }),
  });
horizon.update(seconds, camera.position.y); // once a frame
```

**Gives back:** `ready` once all its houses stand; `update` moves its cars, and told the height of the eye, metres, leaves out by the street what is seen from the roofs alone. **Ends:** `dispose()`.

## A copse in a meadow, or the palms and scrub that ring a desert's water

`plantCopse` of `geometry/plants/plant-clumps.js`. Knots of plants set out together, as they grow: a copse of trees in open grass with scrub round its eaves, and the groves about a lake or a spring in a dry land. They say only what stands where; what draws it is the caller's (`rendering/plants/plant-cover.js`).

```js
import { plantCopse, waterGroves } from 'roamwright/geometry/plants/plant-clumps.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const random = mulberry32(5),
  plants = waterGroves({ x: 0, z: 0, rx: 60, rz: 40 }, { random });
plantCopse((kind, x, z, size) => plants.push([kind, x, z, size]), { x: 300, z: 0, random });
```

## A crowd of today's people, in the clothes of their city

`paintStreetPeople` of `rendering/towns/street-people.js`. The people of a town of today as one crowd: their looks (geometry/people/crowd-today.js), made on workers, the materials they are drawn with under the town's lamps, and for the few nearest the eye a head of their own (crowd-heads.js).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetPeople, paintStreetPeople } from 'roamwright/rendering/towns/street-people.js';

// `pool` are workers that do `todayJobs()`; `paintStreetPeople(pool)` had them paint skin and cloth
const { addCrowd, build } = createStreetPeople({
  ...{ uniforms: cityUniforms(), pool, city: 'american', scene, camera, renderer, groundAt, spaceKit: spaces },
  ...{ getTime: () => seconds, getFrame: () => frame, getLightDir: () => direction },
});
// `addCrowd(people, { x, z, range })` for each crowd, then `build()`
```

**Gives back:** Kept when their clothes may be drawn; their skins are waited for with their heads. What no worker could paint the page does.

## A crowd that stands before a sight in small parties, not in rows that all face it

`standingParty` of `motion/towns/standing-parties.js`. Who stands about before something to see, as they came: one alone, friends side by side of whom one takes a picture, a few in a ring who talk and have their backs to it, two heads together before a raised telephone, somebody lost in theirs. No row of people who all look one way. Each keeps looking about: at the sight, at whoever they are with, down the street.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { lookAbout, standingParty } from 'roamwright/motion/towns/standing-parties.js';

const random = mulberry32(3),
  party = standingParty({ x: 0, z: 0, sight: { x: 0, z: 60, up: 40 } }, { random }), // places and roles, for `createOpenWalkers`' figures
  onlyTalk = standingParty({ x: 8, z: 0, sight: { x: 0, z: 60, up: 40 } }, { random, parties: [{ share: 1, many: [2, 4], stand: 'ring', roles: { talk: 1 } }] });
lookAbout(party[0], 12.5, 0.016); // once a frame for each
```

**Gives back:** Each one's place, the way they face and what they do; `looks` is what they look at by turns, `[yaw, pitch]` from where they face, for `lookAbout`; `home` is one for them all, so that they go home together.

## A crowd: many people, drawn for what a few would cost

`createCrowdSystem` of `rendering/people/crowd-system.js`. High-level crowd system facade wiring figure assembly, instanced crowd batches, pose texture, herd skins and rendering, street beasts, frustum visibility, alarms, and per-frame updating from one call.

```js
import * as THREE from 'three';
import { walkRound } from 'roamwright/motion/crowds/crowd-routine.js';
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';

const crowds = createCrowdSystem({ scene, camera, renderer, getTime: () => seconds, getLightDir: () => new THREE.Vector3(0, 1, 0) });
const porter = { ...walkRound([{ x: 0, z: 0, w: 2 }, { x: 30, z: 0 }], 1.2), role: 'carry' };
crowds.addCrowd([porter], { tones: [0x8c4b3a], x: 0, z: 0, range: 200, kind: 'city' });
crowds.build();
crowds.updateCrowds(); // once a frame
```

**Gives back:** Crowd system handle with `crowds`, `near` (who walks near the lens, `createNearWalkers`), `addCrowd`, `batches`, `poseTexture`, `herdSkins`, `herdRenderer`, `streetBeasts`, `beastsAbout`, `beastsLed`, `beastsAtRest`, `alarms`, `visibility`, `crowdPose`, `build`, `heads`, `createUpdater`, `updater`, `updateCrowds`, `inSight` (the share of those near before the camera in the last frame who stood there as themselves, 0 to 1), `orderLooksAround`, and `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [small-world-life.js](../../examples/small-world-life.js).

## A far shore or skyline of roofs, domes and towers

`buildFarShore` of `geometry/towns/far-shore.js`. What stands far off round a town of today or of old: a shore or a ridge of roofs over each other, domed halls with half domes and slender towers, round or square towers that end as they like, long rows of arches, and a wall with its towers along a line. A great hall that the eye rests on is `greatDomedHall` (great-domed-hall.js). Each thing is one plain row that says where it is, by a place on the map or by a bearing and a distance, and how large; what it needs of faces is what is seen of it from half a kilometre and more. Its windows are alight by night. For `createCityMaterial`. Worker-safe.

```js
import { buildFarShore } from 'roamwright/geometry/towns/far-shore.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';

const things = [
  // a hall with a dome, two half domes, a court before it and four slender towers
  { kind: 'domes', x: -870, z: 1040, size: 60, height: 53, halves: 2, court: true, spires: [76, 76, 56, 56] },
  // a small one with a single tower beside it, by its bearing (0 north, 90 east) and how far off it is
  { kind: 'domes', bearing: 190, distance: 940, size: 18, height: 15, spires: [31] },
  { kind: 'tower', bearing: 215, distance: 1600, width: 11, height: 85, cap: 'dome', tiers: 3 }, // an old one of stone
  { kind: 'tower', bearing: 350, distance: 6000, width: 42, height: 230, isGlass: true, tiers: 2, cap: 'mast' }, // a high one of glass
  { kind: 'arches', x: -1596, z: 1052, length: 900, height: 27, turn: 0.6 },
  { kind: 'roofs', outline: [[-600, 860], [100, 960], [400, 1900], [-1400, 1900]], heights: [9, 17], every: 15 },
  { kind: 'roofs', outline: [[-600, 200], [0, 260], [0, 700]], heights: [5, 9], every: 13, tiled: 1, walls: [0x6f5d4b, 0x84493a], tiles: [0x9a5f48] }, // of timber
  { kind: 'wall', line: [[-600, 850], [100, 950], [400, 1200]], height: 10, every: 50 }, // along the water
  { kind: 'cells', x: -930, z: 990, width: 40, deep: 34 }, // a school round its court, a small dome over each room
];
const mesh = cityMesh(buildFarShore({ things, seed: 7 }), createCityMaterial(cityUniforms()));
```

**Gives back:** Its faces, for `cityMesh` with `createCityMaterial`. **Shown by:** [istanbul-today/far.js](../../examples/istanbul-today/far.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A ferry that crosses the river of a town of today

`createCityFerry` of `rendering/towns/city-ferry.js`. The ferries of a town of today, which cross its water and back, and the landings they lie at: over a straight river from bank to bank, or between any two places of a harbour, in any of the forms of `ferry.js`.

```js
import { FERRY_FORMS } from 'roamwright/geometry/vehicles/ferry.js';
import { createCityFerry } from 'roamwright/rendering/towns/city-ferry.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const ferry = createCityFerry({ group: scene, uniforms: cityUniforms(), x: 20, river }); // `river` as `createCityRiver` gives it
ferry.update(1 / 60, seconds); // each frame
// a harbour's steamer from one quay to another, already under way
createCityFerry({
  group: scene, uniforms, form: FERRY_FORMS.harbour, late: 90,
  route: { from: { x: -60, z: 440 }, to: { x: 900, z: 1100 }, stream: [0.8, 0.6], level: 0 },
});
```

**Gives back:** `at`: where she is now and how fast, metres and radians. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [modern-town/world.js](../../examples/modern-town/world.js).

## A few houses of a town set down one by one from a list, to be seen from near and from afar

`standHouses` of `geometry/towns/single-houses.js`. Ordinary houses that stand by themselves, each where its row says: an inn on its square, a manor within its walls, the towers of a hall. Each is told to the town twice, as the spec of the house kit that is built in detail near by, and as the few blocks it is from afar.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standHouses } from 'roamwright/geometry/towns/single-houses.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const town = { add: (shape, x, y, z) => `${shape} at ${x}, ${y}, ${z}` }; // createSettlementTown gives one
const quarter = { add: (spec, blocks) => console.log(spec.form, blocks) }; // createQuarterStream gives one
standHouses({ houses, quarter, town }, { x: 120, y: 4, z: -30 }, [
  { form: 'gable', wide: 12, deep: 9, high: 7, rise: 4, across: true, wall: 0xc79f66, roof: 0x7c3d2b, seed: 1 },
  { form: 'round', x: 10, z: 4, wide: 9, deep: 9, high: 12, rise: 6, wall: 0xa79b86, roof: 0x3f6e68, seed: 2 },
]);
```

**Gives back:** Their specs.

## A fire under a pot by a shore or a camp, a brazier at a gate, with its flames, smoke and light

`planOpenFires` of `geometry/towns/open-fires.js`. Fires in the open: a pot of pitch or of soup over burning logs, a brazier that a watch warms its hands at. Each is stood as one of the engine's things, and gives the sites of its flames and its smoke for `createSiteEffects`; by night its light lies about it as a lamp's does. Worker-safe.

```js
import { planOpenFires, standOpenFires } from 'roamwright/geometry/towns/open-fires.js';

const fires = [{ thing: 'cookfire', x: 4, z: 9, smoke: 1.4 }, { thing: 'brazier', x: -6, z: 2 }];
const lamps = planOpenFires(fires); // rows for `createWorld({ lamps: { list } })`
// in the world's `build`: effects.sites.push(...standOpenFires(fires, siteAt, { groundAt }));
```

**Gives back:** `x`, `z`, `up`, `reach`. **Costs:** some six flames and a wisp of smoke at a time for each that is near **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A game of basketball, a training or a match, that goes on while one looks on

`createCourtGame` of `motion/towns/court-game.js`. A game with a ball between two teams on a court: they run to either end, one bounces the ball, throws it on or at the hoop, the others stand free of it or before whoever has it. Figures for a crowd as `createPlacePeople` gives them, and where the ball is.

```js
import { Object3D } from 'three';
import { createCourtGame } from 'roamwright/motion/towns/court-game.js';

const ball = new Object3D(); // a mesh of 0.24 m
const game = createCourtGame({ court: { x: 0, z: 0, yaw: 0, long: 28, wide: 15 }, many: 5 });
game.update(1 / 60, 18); // each frame, at six in the evening
ball.position.copy(game.ball); // where its middle is; `createGameBall` draws one
```

**Gives back:** `figures` for a crowd, the first team's first; `ball` where its middle is, `on` while they play; `score` how many balls went in, by team.

## A gate, a row of columns or another piece of building inside a room

`raiseInRoom` of `geometry/towns/room-houses.js`. Raises a kind of house, or any piece of building told as one, in a room: a gate over a throne, a row of columns with gilt feet, a shaft with its ladder. The parts are those of houses, temples and palaces (docs/make-a-house.md); what is written into the room is what `furnish` writes for a thing: its shapes, and what stops whoever walks there. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { raiseInRoom } from 'roamwright/geometry/towns/room-houses.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { archStones } from 'roamwright/geometry/towns/front-parts.js';
import { pillar } from 'roamwright/geometry/towns/stonework-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'throneGate', {
  title: 'Gate over a throne',
  usual: { stuff: 'polished', stone: 0xc99c50 },
  recipe: {
    posts: { part: pillar, aside: 2.5, pair: true, high: 4, color: 0x4f8a79 },
    arch: { part: archStones, up: 4, wide: 4.6, count: 21 },
  },
});
const houses = createHouseKit({ shapes: createUnitShapes() });
const room = startRoom('hall', { x: 0, z: 0 });
raiseInRoom(room, [{ kind: 'throneGate', z: -10, y: 0.5 }], houses);
console.log(room.solid.length); // its two pillars
```

**Gives back:** The joints of each one's parts, by their names, in the world's metres.

## A guard, a gardener, a cleaner, cooks and whoever serves, at their work

`createPosts` of `motion/towns/at-posts.js`. Those who keep to a post: a guard before a door, cooks behind a counter, a gardener on their lawn, a sweeper on their stretch of a walk. Each is at something with their hands for a while, goes a few steps to the next of their own places and is at it there; and goes home when their hours are over. Beside the people who come and go (place-people.js), who walk round them.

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

## A harbour full of ships, boats along a shore, ferries that cross and coasters that pass

`raiseShips` of `rendering/world/world-harbour.js`. The ships of a world's harbour from rows of data: those at anchor, those that lie beside one another with their bows to a shore, and those under way on courses of their own, with people aboard where they are told. It moors them, raises them on the world's workers and moves them.

```js
import { raiseShips } from 'roamwright/rendering/world/world-harbour.js';

const sail = await raiseShips({
  world, // what `createWorld` gives `build`
  shoreAt: (x, z) => 100 - z, // metres from the water's edge, less than 0 out on it
  out: () => 400,
  moored: [['threeMaster', 20, 180, 1.2]],
  rows: [{ ship: 'waterSkiff', span: [-80, 80], every: 9, off: 4, isNorth: true }],
  courses: [{ ship: 'lateenCoaster', speed: 1.6, line: [[-300, 260], [300, 260], [0, 340]], count: 2 }],
});
sail(seconds); // each frame
```

**Gives back:** What moves them, once a frame, told how long the world has stood. **Shown by:** [istanbul-1580/harbour.js](../../examples/istanbul-1580/harbour.js).

## A herd at graze

`grazeHerd` of `motion/herds/herd-graze.js`. A herd at graze, at any number (`layHerd`): it moves on over its pasture together, a step or two at a time with the head down, all facing much the same way, yet no two at one moment; now and then one lifts its head, and those about it one after another; for a while it stands and some lie down; the young keep to their mothers' sides. Each beast is a crowd member on a timed round (motion/crowds/crowd-routine.js), drawn by the crowd's herds (rendering/animals/crowd-herd.js). Arithmetic only, worker-safe.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { grazeHerd } from 'roamwright/motion/herds/herd-graze.js';

const cattle = grazeHerd(mulberry32(7), { count: 12, x: 0, z: 0, radius: 20 });
cattle.length; // the grown and their young, for `addCrowd` with the kind 'herd'
```

**Gives back:** Crowd members, the grown first, then the young; each young one's `mother` is her place in the list. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## A herd killed at a cliff's foot, or beasts dead on a field

`onItsSide` of `rendering/animals/fallen-herd.js`. A herd that lies dead where it fell: many of one beast over on their sides at the foot of a cliff or over a field, each in its own shade of the coat, its full skin near the lens and plainer ones farther off.

```js
import { createFallenHerd, onItsSide } from 'roamwright/rendering/animals/fallen-herd.js';

const herd = createFallenHerd({
  skins: { mid: onItsSide(geometry) }, // a standing beast's; `far` and `near` tell a plainer and a fuller one
  lying: { count: 84, x: [-12, -5], z: [-24, 25], groundAt }, // as `fallenDrift` takes it
  color: 0x674e3b,
  coat: 'bison',
  material,
  camera,
  parent: scene,
});
herd.update(); // each frame it is shown
```

**Gives back:** The same.

## A herd of a creature of my own kind

`creatureHerd` of `rendering/animals/creature-herd-cast.js`. A creature of any kind (geometry/animals/creature-kinds.js) cast for a herd (rendering/animals/animal-herd-cast.js): its skins posed as it stands, as it bends to graze, as it lies down, and through one stride of its walk, whatever its count of legs. Worker-safe.

```js
import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';

const { herdLook } = createHerdSkins({ creatures: creatureHerd }), // whose herds are cast on the page
  { input } = herdLook('grazer');
const cast = creatureHerd(input, {}); // the work itself, in steps, as a worker does it
```

**Gives back:** Its value at the end: `skins`, `skin`, and the rests and the walk. **Shown by:** [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js), [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## A herd or a pack of any creature that has a name

`createHerdSkins` of `rendering/animals/crowd-herd.js`. Herds of livestock, camels, dogs, cats and poultry, and of any other creature by its name: their skins are cast once in a few poses, on a worker or a little in each frame, and drawn as instances, lighter ones farther off.

```js
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';
import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';

const herdSkins = createHerdSkins({ creatures: creatureHerd });
const look = herdSkins.herdLook('grazer'); // any kind of creature, by its name: `addCrowd(members, { tones, x, z, range, kind: 'herd', beasts: look })`
```

**Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js), [small-world-life.js](../../examples/small-world-life.js).

## A herd that goes down to the water and back, by the hour

`driveToWater` of `motion/herds/crowd-water.js`. Daily watering treks for grazing herds and their herders: assigns a shore offset and departure lead time per member, advances each member toward water and back smoothly on the daily clock, and locates the nearest river or lake edge within walking reach.

```js
import { driveToWater, waterNear } from 'roamwright/motion/herds/crowd-water.js';

const river = { fine: [[40, -30], [40, 0], [40, 30]] },
  shore = waterNear(0, 0, 90, { rivers: [river] }), // the nearest water within 90 metres of the pasture
  herd = [{ ax: 2, az: 1 }, { ax: -3, az: 4 }];
if (shore) driveToWater(herd, { cx: 0, cz: 0, wx: shore.x, wz: shore.z, seed: 7 });
console.log(herd[0].lead, herd[0].trips); // when it sets out, and how often in a day
```

## A key that takes the visitor out of a building

`createWayOut` of `rendering/world/way-out.js`. The way out of the buildings of a world one walks into: which of them the visitor is in, by which door they came, and where they stand once they have left it at a key, before that door with the house behind them.

```js
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { createWayOut } from 'roamwright/rendering/world/way-out.js';

const school = {
  name: 'School',
  at: [0, 0],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
};
const out = createWayOut([{ plan: school, building: readBuilding(school) }]);
out.follow([6, 0, 7]); // each frame: where the visitor's feet are
out.isIn(); // true
out.spot().z > 8; // true: out of doors, before the door
```

**Gives back:** `spot` is the place to stand at, `y` at its sill, and the way one looks there, away from the house; null for a visitor who is in none.

## A laid-out land with country round it, its tiles built in any order or by several workers

`layCountry` of `geometry/ground/laid-country.js`. A land laid out in areas with coarser country round it and pools in it: what `createLaidLand` draws, before anything is drawn. A page and its workers each lay the same one from the same options, and share out its tiles. Worker-safe.

```js
import { layCountry } from 'roamwright/geometry/ground/laid-country.js';

const country = layCountry({ size: 192, heightAt: (x, z) => z * 0.02, round: { size: 768, cell: 16 } });
country.heightAt(300, 0);
country.tiles.forEach((tile, i) => country.buildTile(i)); // `CityFaces`, each when it is wanted
```

**Gives back:** `bareAt` omits raised rims, `worked` has only grades, `half` and `whole` how far the land and the country go from the origin at most; `tiles` the squares they are built in, the land's own first and the nearest to the origin first of each; the `first` of them are all but those `round.later` puts off. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-today/worker.js](../../examples/istanbul-today/worker.js).

## A land of a million points baked in seconds, with its wear, its horizon and its woods each on a core of its own

`bakeLandInOrder` of `runtime/workers/land-shaping.js`. The order a land's ground is baked in, so that every core has work from the first row to the last: its rows and those of its further sheet on all workers, then the wear of its hills on one while the others let their rows go, then the horizon's angles on one and its open country on another while the page works out the normals. Each stage is a job of a pool's worker, or done here where there is no pool or the job is refused (`land-bake.js`); the land says what each of them is.

```js
import { bakeLandInOrder } from 'roamwright/runtime/workers/land-shaping.js';

const heights = new Float32Array(64 * 64),
  onPage = { rowsOnPool: async () => false, rowsOnPage: async (rows, bake) => bake(0, rows), stage: async (job, input, here) => here() };
await bakeLandInOrder(onPage, {
  rows: [{ job: 'rows', input: {}, rows: 64, grids: [heights], bake: (from, to) => heights.fill(12, from * 64, to * 64) }],
  wear: { job: 'wear', input: { heights }, here: () => heights, into: heights },
});
```

**Gives back:** Once every grid is whole and the workers have let go.

## A land's ground from two or three functions of your own

`createLand` of `geometry/land/land.js`. A land's baked ground from a world's shape functions: one main sheet that every builder, walker and map of the land reads (`land-sheet.js`), and any coarser sheets that carry the ground on past its edge, which are only drawn. The world says what a point of ground is (`point`: its height and whatever channels it names, a colour, a cover, a water depth), what must be worked out once before the first row (`prepare`), what a slope does to a point's channels once the heights are finished (`slope`), and how its horizon angles are traced (`horizon`); this module owns everything else of the sheets' life: laying them out, baking their rows (on a pool's workers, `runtime/workers/land-bake.js`, or on the page: the same arithmetic), finishing their normals and horizon angles, the fixed order their arrays are kept and handed over in, and letting go.

```js
import { createLand } from 'roamwright/geometry/land/land.js';

const land = createLand({ point: (sheet, k, x, z) => (sheet.heights[k] = 10 + 6 * Math.sin(x / 120) * Math.cos(z / 90)) });
```

## A leaking dam, a failing dyke or spouts, moving and with their spray

`createWaterJets` of `rendering/water/water-jets.js`. Jets of water out of a wall (`geometry/land/water-jet.js` says how each is thrown), with the mist where they strike, drawn in the materials of falling water, all of them in two draws.

```js
import * as THREE from 'three';
import { createWaterJets } from 'roamwright/rendering/water/water-jets.js';

const time = { value: 0 },
  { strikes } = createWaterJets({ parent: new THREE.Group(), jets: [{ x: 0, y: 7, z: 2, speed: 3, thick: 0.5, foot: 0 }], time });
time.value += 1 / 60; // each frame
```

**Gives back:** `strikes`: where each lands, how broad and with what speed. **Ends:** `dispose()`.

## A lecture hall, a cinema or a theatre: rising rows of seats, a stage and what stands on it

`tieredHall` of `geometry/rooms/tiered-hall.js`. A hall whose seats rise in rows before a stage: a lecture hall with desks and sliding boards, a cinema or a theatre with stuffed seats round its front, a council's or a court's. Whoever speaks stands at +z of the first row; the rows climb away to -z.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { tieredHall } from 'roamwright/geometry/rooms/tiered-hall.js';

const room = startRoom('hall', { x: 0, z: 0 });
const { heightAt, seats } = tieredHall(room, { wide: 12, rows: 11, rise: 0.3 }); // 11 rows with desks, and two pairs of boards
tieredHall(room, { kind: 'auditorium', wide: 14, rows: 12, radius: 14, stage: { high: 0.9, deep: 6 }, boards: null }); // a theatre
```

**Gives back:** In the room's own metres: the floor's height, the seats, where whoever speaks stands, the foot of the wall behind them, where `hangBoards` hangs what is written on, the stage's and `back`, how far behind the first row's front the last one ends.

## A market place with stalls, sellers and buyers, or goods laid out on the ground

`planMarket` of `geometry/towns/market-rows.js`. A market place of old as rows of data: stalls under awnings of undyed and faded cloth, a few who have nothing but a cloth on the ground, what each sells, who sells and who looks at it. Give the lines they stand along; the rest comes of a seed. Worker-safe.

```js
import { planMarket } from 'roamwright/geometry/towns/market-rows.js';

const { things, sellers, buyers } = planMarket({
  lines: [{ line: [[0, 0], [30, 0]], every: 4 }, { line: [[30, 9], [0, 9]], every: 4 }],
  goods: ['fruit', 'fish', 'cloth'],
  sellers: ['greek', 'armenian'], // looks of the world's people
});
// `things` for `standOnGround`, `sellers` and `buyers` for `createWorld({ people: { list } })`
```

**Gives back:** `things`, `sellers`, `buyers`. **Costs:** some 3,000 triangles a stall with its goods **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js).

## A net of streets, with its crossings and building plots

`planStreets` of `geometry/towns/street-plan.js`. Works out a street plan from its lines: where they meet, how far each street's own strip reaches before the junction begins, the rounded corners between two streets, and the blocks of building ground the streets enclose. Lines may cross at any angle, meet end to side, bend and end. Nothing is drawn here: `street-build.js` lays the streets and `city-lots.js` divides the blocks. Worker-safe.

```js
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';

const plan = planStreets({
  lines: [
    { kind: 'avenue', points: [[-80, 0], [80, 0]] },
    { kind: 'street', points: [[0, -60], [0, 60]] },
  ],
});
plan.nodes.length; // 5: one crossing and four ends
```

**Gives back:** `nodes`: `{ x, z, legs, corners }`, each corner with the points of its `kerb`, those of the house fronts behind it (`front`) and the ways from the kerb to the land at its two ends (`land`). `legs`: the streets between two junctions, each the line's numbers with its `way`, `from` and `to` (numbers of nodes), `cut` (metres each junction takes of it), `crossings` (`[from, to]` in metres along it where people cross near each end, or null) and `sections`. `blocks`: `{ outline, legs, outer }`, counter-clockwise seen from above, `legs` the street along each side; `outer` is the ground outside all of them. Throws where two junctions lie too near each other for the street between them. **Shown by:** [times-square/streets.js](../../examples/times-square/streets.js).

## A park, a wood or an orchard inside an outline, or trees among a far town's houses

`standGroves` of `rendering/world/world-groves.js`. Woods, parks and orchards by their outlines, each of its own kinds and as thick as asked: a palace's garden, the cypresses among a city's roofs, an orchard behind a village. Each is a stand of trees of its own (`standWorldTrees`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { standGroves } from 'roamwright/rendering/world/world-groves.js';

const groves = standGroves({
  parent: worldGroup, camera, groundAt,
  groves: [
    { points: [[100, 100], [400, 120], [300, 380]], count: 300, kinds: ['cypress', 'broadleaf'], clear: [[250, 200, 30]] },
    { points: [[-400, 0], [-200, 0], [-200, 200], [-400, 200]], count: 120, kinds: ['fruitTree'] },
  ],
});
groves.update(seconds); // each frame
```

**Gives back:** `update`, once a frame; `follow`, for `world.followLevel`, takes a level of quality; `ready`, with how many stand; `places`, where. **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## A picket line before a camp

`buildPicketLine` of `geometry/towns/wagon-camp.js`. Where the beasts and the wagons of a camp stand: horses along a picket line, and wagons drawn up as a fort or a park.

```js
import { buildPicketLine } from 'roamwright/geometry/towns/wagon-camp.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const shelters = [],
  sentries = await buildPicketLine({
    zone: { x: 0, z: 0, width: 200, depth: 40 }, // metres
    random: mulberry32(6),
    onShelter: (x, z, yaw, look) => shelters.push({ x, z, yaw, look }),
  });
```

**Gives back:** Sentries and walkers along the picket line. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js).

## A planted bed: a garden's shrubs and flowers, a border behind a hedge, growth round the rim of anything

`plantBed` of `geometry/plants/planted-bed.js`. What grows in a planted bed of any outline: which plant stands where, in as many layers as its gardener set. A layer fills the bed or a belt of it by its distance from the edge, closed or in clumps, or follows the edge as a row; nothing is planted where something stands. It says only what stands where, as `createPlantBeds` takes it (its `standRows`, `rendering/plants/plant-beds.js`). Worker-safe.

```js
import { PLANTINGS, plantBed } from 'roamwright/geometry/plants/planted-bed.js';

const outline = [[0, 0], [8, 0], [8, 5], [0, 5]],
  beds = plantBed(outline, { layers: PLANTINGS.garden, heightAt: () => 0, keepOff: [{ x: 4, z: 2, radius: 0.6 }] });
plantBed(outline, { layers: PLANTINGS.border }); // flowers behind a clipped edge
plantBed(outline, { layers: [{ names: ['reed', 'rush'], every: 0.4, to: 1.2 }] }); // reeds round a pond's rim
```

**Gives back:** One for each layer: its plants, `[x, y, z, size, turn, shade]`, `shade` a linear colour where the layer has a `leaf`. **Shown by:** [istanbul-today/garden.js](../../examples/istanbul-today/garden.js).

## A port in a cleft of a cliff, or the sea cliff a whole town stands on

`raiseCleftHarbour` of `geometry/towns/town-cliffs.js`. The rock a port stands in, built into the town's kit: the harbour that is a cleft cut through its cliff in place of a quay (geometry/towns/cleft-harbour.js), with the net slung over it, and the sea cliff along its front. The faces go into builders of their own (`kit.strata`, `kit.cliff`), to be drawn as the land's rock and not the town's stone; the hawsers and what hangs on them into `kit.rig`, drawn near and far alike.

```js
import { raiseCleftHarbour, raiseTownCliff } from 'roamwright/geometry/towns/town-cliffs.js';

raiseCleftHarbour(city, groundAt); // `city`, the town's kit; the ground's height there before the cleft was cut
raiseTownCliff(city);
```

## A quarter of a town of today drawn, near and far

`createCityQuarterView` of `rendering/towns/city-quarter-view.js`. Shows a quarter of a town of today: the houses near the eye in full, those farther off with less and less of what cannot be seen, the streets under them, all in a handful of draws. Houses are made as they are wanted, one at a time. One form passes into the next pixel by pixel over a stretch of distance, so nobody who moves sees a house change.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';

const uniforms = cityUniforms(),
  view = createCityQuarterView({
    Batch: createPieceBatch({ renderer, camera }),
    group: scene,
    quarter: planQuarter({ seed: 7 }),
    uniforms,
    glassUniforms: cityGlassUniforms(uniforms, null),
  });
view.update(camera.position); // each frame
```

**Gives back:** `update`, once a frame: shows the level each house is due and makes what is missing for up to `share` seconds, the nearest first; true once nothing is missing and no house is changing. `setReach`: all distances times this, for a slower device. `faces`: how many faces the levels now shown have. `raised()`: how much of it `all` stands, from 0 to 1, and how much of what is `inSight`, for `world.tellRaised`. **Ends:** `dispose()`. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A quarter of a town of today on its real map, on a slope

`planMappedQuarter` of `geometry/towns/mapped-quarter.js`. A quarter of a town of today on its real map: every house on its own outline and its own piece of falling street. What each side of a house looks at, how the ground lies along it, what stands opposite and what its shops sell is worked out from the outlines, the streets and the ground; whatever the map tells of a house (its height, storeys, age, use, way of building) holds, the rest is drawn from a seed. The sister of `planQuarter` for a place that exists; the same view draws both. Worker-safe.

```js
import { planMappedQuarter } from 'roamwright/geometry/towns/mapped-quarter.js';

const quarter = planMappedQuarter({
  houses: [
    { outline: [[0, 0], [12, 0], [12, -14], [0, -14]], storeys: 5, style: 'apartment' },
    { outline: [[12, 0], [20, 0], [20, -14], [12, -14]] },
  ],
  streets: [{ line: [[-20, 5], [40, 5]], width: 8 }],
  heightAt: (x, z) => -0.06 * x,
});
quarter.houses[0].falls[0]; // how the street falls along its front, metres over its foot

// streets are known, houses are not: rows round a yard, and one hall that fills its block
planMappedQuarter({
  blocks: [
    { outline: [[0, 0], [60, 0], [60, 44], [0, 44]] },
    { outline: [[70, 0], [100, 0], [100, 44], [70, 44]], whole: true, kinds: [{ use: 'office', style: 'bank', storeys: [4, 4] }] },
  ],
  streets: [{ line: [[-10, -5], [110, -5]], width: 10 }, { line: [[65, -10], [65, 50]], width: 9 }],
});
```

**Gives back:** As `planQuarter` gives it, without streets of its own: the ground is the world's. `houses`: descriptions for `buildHouse` with their middle `x`, `z`, in the order given; `houseAt` is the number of the one that stands at a place, -1 for none. **Shown by:** [istanbul-today/town.js](../../examples/istanbul-today/town.js).

## A quarter of a town on fire, seen from above it

`burnRows` of `geometry/towns/burning-rows.js`. A fire gone through a town that is laid out in rows (street-rows.js): which of its houses are gutted, which of those still burn, and the soot on what stands near them; each gutted one as four broken walls with fallen rafters; the bed of embers where its floors were; and the fire and the smoke over it, as rows for the world's fires.

```js
import { GeometryBuilder, mulberry32 } from 'roamwright';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { burnRows, fireOver, guttedHouse } from 'roamwright/geometry/towns/burning-rows.js';
import { planStreetRows, raiseStreetRows } from 'roamwright/geometry/towns/street-rows.js';
import { createTowns } from 'roamwright/rendering/towns/settlement-town.js';

const { Town } = createTowns({ shapes: createUnitShapes(), farMaterial: () => material, gableMaterial: () => material }),
  quarter = { wide: [5, 4], high: [5, 4], walls: [0x8a7a66, 0x9a8f7c], roofs: [0x5a3a30, 0x454a50], roof: { high: [2, 2], along: 0.7 }, chimney: 0.6, burns: true },
  houses = planStreetRows({ across: [-200, 200], down: [0, 180], quarterAt: () => quarter, random: mulberry32(5) }), // as street-rows.js lays them
  random = mulberry32(9);
burnRows(houses, { blazes: [[-58, 104], [18, 118]], random }); // then raiseStreetRows raises the others, and each learns its height
raiseStreetRows(new Town(material, material), houses, { groundAt: () => 0, random: mulberry32(6) });
const burnt = houses.filter(house => house.burnt),
  stone = new GeometryBuilder(), // the town's builder of stone
  beds = burnt.map(house => guttedHouse(stone, house, { random })), // for `emberBeds`
  fires = fireOver(burnt, { random }); // rows: { type, x, y, z, rate, size, ... }
```

## A quay with bollards and tyres, a ferry's landing before it and the walls behind it

`createQuayside` of `rendering/towns/quayside.js`. A town's edge on the water, drawn: the quay's wall with what boats lie at, walls of ramps and terraces behind it, and a landing hall with its floats before it. What it is built of are `buildQuay` and `buildFerryHall`; this puts them in the world and says where one can walk.

```js
import { FERRY_HALLS } from 'roamwright/geometry/towns/ferry-hall.js';
import { cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createQuayside } from 'roamwright/rendering/towns/quayside.js';

const uniforms = cityUniforms(),
  drawn = { group: scene, material: createCityMaterial(uniforms), glass: createCityGlass(cityGlassUniforms(uniforms, null)) },
  line = [[-60, 0], [60, 0]], // the land to the left of who walks along it
  at = { x: 0, y: 0, z: 2.4, up: 1.1, ax: 1, az: 0, nx: 0, nz: 1 };
const { decks } = createQuayside({ ...drawn, quay: { line, y: 1.1 } }); // a bare quay
createQuayside({ ...drawn, quay: { line, y: 1.1, tyres: 4.5 }, landing: { at, form: FERRY_HALLS.hall, gap: 2.4 } }); // boats and a hall
createQuayside({ ...drawn, walls: [{ line: [[60, 0], [60, -40]], y: 6, foot: 1.1, open: [[4, 9]] }] }); // the wall of a ramp
```

**Gives back:** `decks`: floors one can stand on, for a space's `decks`. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A range of mountains

`createMountainRanges` of `math/land/mountain-ranges.js`. Add seeded hills, ridges and escarpments to a terrain height function. `createMountainRanges` samples relief and loose rock for the same location.

```js
import { createMountainRanges } from 'roamwright/math/land/mountain-ranges.js';

const mountains = createMountainRanges(42);
mountains.layout([{ crest: [[0, 0, 0.6], [120, 40, 1]], wide: 50, h: 90, rough: 0.8 }]);
const elevation = 12 + mountains.heightAt(80, 25);
const looseRock = mountains.surface.scree;
```

## A real country round a place out to the horizon, built beside the page

`farCountryJobs` of `geometry/towns/far-country.js`. All that is built of a real country round a place, in parts that several workers make at once: its relief, the picture of its ground, its quarters, its woods, the lamps along its roads and the hills on its horizon. The page only ever asks for a part by its name (`createFarCountry`, rendering/towns/far-country.js), so what is told of the country stays with the workers. Worker-safe.

```js
import { farCountryJobs } from 'roamwright/geometry/towns/far-country.js';

const jobs = farCountryJobs(() => ({
  hole: { x0: -600, z0: -600, x1: 600, z1: 600 },
  reach: 12000,
  heightAt: (x, z) => Math.sin(x / 900) * 40,
  covers: { wood: [[[900, 0], [2500, 200], [900, 2400]]] },
  houses: { boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }] },
}));
// in the worker's script they stand among its jobs: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
jobs['far country']({ part: 'houses' }).copies; // one file with one house
```

**Gives back:** The job `far country` for `attachWorker`. Its parts: `land`, the rows `from` to `to` of its `picture` of `size` dots, `houses`, `woods`, `lamps`, `traffic` and `crests`. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js), [bilkent/worker.js](../../examples/bilkent/worker.js).

## A real face on whoever of a crowd stands near

`createCrowdHeads` of `rendering/people/crowd-heads.js`. The near heads and hands of a crowd: the few people nearest the eye are drawn with the head and the hands a known person has (geometry/people/figure-person.js: skin, eyes, the strands of the hair, fingers that bend: crowd-hands.js), and everybody else with their body's plain ones. Each head stands on its body's own row of the poses, so that it goes with every step; it blinks, looks and speaks (motion/crowds/crowd-face.js). Heads are made elsewhere when somebody comes near (`order`) and sent to the card one a frame. One takes the plain head's place at once, the plain one drawn in under it (crowd-heads-shader.js), and does so behind a blink of its wearer's: two faces that are not quite alike are never seen through one another. Heads are let go when others need the room.

```js
import { createCrowdHeads } from 'roamwright/rendering/people/crowd-heads.js';

const heads = createCrowdHeads({
  scene,
  createMaterials: () => ({ flesh: material, hair: material }), // those of a person
  order: async () => null, // has a head made of a look: a worker's `crowdJobs` do it
});
```

## A real place from its map: heights, shores, streets, house plans

`openMapPlace` of `geometry/maps/map-place.js`. A place made from map data, on the page: its ground, the country past it, and what stands in it, a tile at a time. Workers lay the place out and work the ground, the houses and the woods out of it (`mapPlaceJobs`), so that a district of several kilometres a side comes to stand while the page goes on drawing; the page keeps the ground's sheet and asks for the rest as it is wanted.

```js
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';

// a slope down to the sea, a height every 40 m, and one street
const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
const streets = [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }];
const place = await openMapPlace({ data: { heights, streets }, seed: 7 }); // with `pool`, the work is done by workers
place.faults; // what in the map cannot be so, each in words
```

**Gives back:** The place, its ground baked. **Shown by:** [from-map.js](../../examples/from-map.js).

## A river's gorge with walls of rock, drifting ice and a bridge from rim to rim

`raiseGorge` of `rendering/land/gorge-works.js`. What a land's cells are too broad to draw of a river's gorge: a rock face on each of its walls from under the water to the rim, ice floes that ride its water, and one great stone arch for each road that crosses it.

```js
import { Group, MeshStandardMaterial } from 'three';
import { raiseGorge } from 'roamwright/rendering/land/gorge-works.js';

const river = { line: [[0, -200], [0, -100], [0, 0], [0, 100]], width: 14, mouthT: 1, level: () => 2, gorge: { walls: 9 }, bridges: ['ford'] },
  { walls, arches, decks } = raiseGorge(river, {
    group: new Group(),
    ground: (x, z) => (Math.abs(x) < 8 ? 0 : 24 + 0.01 * z),
    riverLevel: () => 2,
    seaLevel: 0,
    places: { ford: { x: 60, z: -50 } },
    roads: [{ pts: [[-60, -50], [0, -50], [60, -50]] }],
    materials: { rock: new MeshStandardMaterial(), ice: new MeshStandardMaterial(), stone: new MeshStandardMaterial() },
  });
```

**Gives back:** Each arch as `{ x, z, dx, dz, len, hw }`, and the floors one walks on.

## A room furnished by its use, in a style of my own: a study, a tavern, an office, a class, a waiting room, a canteen, a large kitchen, a laboratory, a shop of a mall

`furnishRoom` of `geometry/rooms/room-uses.js`. A room furnished by its use: a study, a bedchamber, a hall to eat in. A use is a list of what stands in such a room and where, and a style is told to all of it at once. A world gives a use of its own as a list like these, with its own kinds in it.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';

const room = startRoom('hall', { x: 0, z: 0 });
furnishRoom(room, 'diningHall', { wide: 6, deep: 5, style: { wood: 0x5a4030 } });
```

**Gives back:** What stands where, and where in the world a flame burns, `[x, y, z]`, for the page's lamps. **Shown by:** [scenes-room.js](../../examples/scenes-room.js).

## A room or a hallway that was fought over: a barricaded door, splinters, blood soaked into the boards

`barricade` of `geometry/rooms/room-wreck.js`. What a fight leaves in a house: a door barred with whatever came to hand, splintered boards over the floor, and blood soaked into it.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { barricade, soakedStains, splinters } from 'roamwright/geometry/rooms/room-wreck.js';

const room = startRoom('hallway', { x: 0, z: 0 });
barricade(room, { x: -4, yaw: Math.PI / 2, wide: 2.6 });
splinters(room, { x: [-3, 3], z: [-1, 1], count: 14 });
soakedStains(room, { x: [-2, 2], z: [-1, 1], count: 5 });
```

## A room whose lamps go out, and are lit again

`lampsCanGoOut` of `rendering/rooms/lamps-out.js`. A room whose lamps can be put out, for a story that finds it dark or a visitor who blows them out: its flames are hidden, their lights taken from the world, and the glow baked into its walls falls to almost nothing, so that the windows' light is left.

```js
import * as THREE from 'three';
import { createRoomMaterials } from 'roamwright/rendering/rooms/room-materials.js';
import { lampsCanGoOut } from 'roamwright/rendering/rooms/lamps-out.js';

const group = new THREE.Group(),
  space = { id: 'cellar', group, tick() {} }, // as `finishRoom` gives it
  sites = []; // the world's lights
lampsCanGoOut(space, { materials: createRoomMaterials(), sites }).setState('dark');
```

**Gives back:** The room.

## A room's walls, windows, doors, panelling, floor, ceiling and hearth, told as rows of data

`createRoomShell` of `geometry/rooms/room-shell.js`. The shell of a room from rows of data: its floors, its walls with their windows and doors, panelling and posts, its ceilings, and its hearth with what is on the mantel. A room of any plan is told once, as values, and the kit's builders lay it.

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

## A round porch, a rotunda before a door, a bandstand, or steps that bend round a corner

`roundPieces` of `geometry/premises/round-loggia.js`. What stands round a corner of a house, or round a point in the open: rings of level ground one lower than the other, flights of steps bent along them, a balcony that rings over them, and a roof on thin columns. A quarter of a round in the corner of two wings, half a round before a door, a whole one as a bandstand. It gives words for the `around` of a plan (docs/walk-in-buildings.md), and each of its parts can be had alone. Worker-safe.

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

## A round room: a tower's chamber, a cave, a well house

`roundWalls` of `geometry/rooms/room-round.js`. Round rooms made of straight walls: a tower's chamber, a cave, a well house. The ring is planned here and each wall is run by the room kit (`wallRun` of geometry/rooms/room-surfaces.js) or by whatever else builds a wall between two corners. Worker-safe.

```js
import { roundWalls } from 'roamwright/geometry/rooms/room-round.js';

const walls = roundWalls({ x: 0, z: 0, radius: 4 }, [{ i: 3, w: 1.1, h: 2.1, sill: 0 }]); // a door in the fourth wall
walls[3]; // `from`, `to` and `holes`, for whatever builds a wall between two corners
```

**Gives back:** Its walls in order.

## A running herd's look, shared by several herds

`bindRunLook` of `rendering/animals/herd-run-poses.js`. What a running herd's look is drawn from: its cast poses put on the card, a table a level (rendering/bodies/pose-table.js).

```js
import { bindRunLook } from 'roamwright/rendering/animals/herd-run-poses.js';

const lookOf = arrays => bindRunLook(arrays); // `arrays` from a worker's `runArrays`: bound once, however many herds draw from it
```

**Gives back:** Each level's standing geometry (`stand`, and in `stands` how many ways it stands: the first poses of its table), the table itself and its rows of poses for the paces and the cues.

## A shelter of rags, an awning over a street, a crumbled wall or a stone fence

`createCampShelters` of `geometry/towns/camp-shelters.js`. What people without a house live under, or put up for a season: a shelter of rags against a stump of wall, a screened dwelling on an old footing, a bay of a market's street-long awning, an awning of reeds before a door, and the runs a ruin's wall and a kraal's fence are made of. Each is built into a house kit's builders round the kit frame's origin, its front to +z, and takes its measures and its colours from its own random stream, so copies of a look are alike and looks differ. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createCampShelters } from 'roamwright/geometry/towns/camp-shelters.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  kit = houses.kitNew(),
  { stoneFence } = createCampShelters();
houses.kitAt(kit, 4, 0, 2, 0.3, false, stoneFence, mulberry32(3)); // at x 4, z 2, turned by 0.3
```

**Gives back:** Builders, each (kit, random, ...) into a kit's builders. `reedAwning(kit, random, wide, deep)` stands before the front of a hut `wide` by `deep` metres; `crumbledWall(kit, random, height, thick)` takes metres. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## A shipwright's or a timber yard, a corral or boats on a beach, placed in a town's plan

`raiseTownYards` of `geometry/towns/town-yards.js`. The craft yards of a town, from rows: slipways, seasoning timber, log piles, saw trestles, log rafts and drying racks (geometry/towns/craft-yards.js), corrals of post and rail with their trough and fodder, and boats drawn up on a beach. Each is built into the town's own timber and stone, so a yard is seen as far as the town's quay and piers are, and keeps the visitor off its ground.

```js
import { Matrix4 } from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { raiseTownYards } from 'roamwright/geometry/towns/town-yards.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const M = new Matrix4(), // the town's frame, shared by its builders
  town = {
    wood: Object.assign(new GeometryBuilder(), { M }),
    grey: Object.assign(new GeometryBuilder(), { M }),
    f: { world: (u, v) => [u, -v], water: 0 },
    Y: () => 2,
    solid: () => {}, // told the ground a yard keeps the visitor off
    herds: [],
  };
raiseTownYards(
  town,
  [
    { kind: 'slipway', u: 40, v: 6, rise: 0.4, hull: { length: 20 } },
    { kind: 'corral', u: -30, v: 50, r: 9, horses: 4 },
  ],
  mulberry32(3),
);
```

## A shopping mall, an arcade, a station with a row of shops, out of a list of names

`shopArcade` of `geometry/premises/shop-arcade.js`. A hall of shops by rule: a walk with a row of shops to one side or to both, as the rooms of a plan. Each shop is told by a short row, its name, what it sells and how broad it is; the walk's own dressing, the fronts of the shops, the light, the benches, follows from its length. Worker-safe.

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

**Gives back:** `rooms` for a storey, or for a part of one; of each shop the `middle` of its front, the way it looks and its size.

## A sky, a storm on the horizon, a bank of cloud or a gateway of a realm unlike the land

`createRealmAir` of `rendering/world/realm-air.js`. What stands in the air of a place that is not of this world: a sky of strange stars, a ring of storm or fire on every horizon, a heavy bank of cloud, the veil of mist in a gateway. Each is the engine's own (`star-sphere`, `storm-wall`, `cloud-bank`, `portal-veil`), bound once to a world's camera, clock and light, so that a place says only what is its own.

```js
import { PerspectiveCamera } from 'three';
import { createRealmAir } from 'roamwright/rendering/world/realm-air.js';

const air = createRealmAir({ camera: new PerspectiveCamera(), clock: () => seconds, day: () => 1, light: () => 1 }),
  stars = air.strangeSky(worldGroup, { stars: 400 }),
  veil = air.gatewayVeil(worldGroup, { x: 0, y: 0, z: -8, yaw: 0 });
stars();
veil();
```

## A small world of its own: a square of ground, the land that runs on round it to the horizon, and its waters

`createCountryside` of `rendering/world/countryside.js`. The open country of a place that is a small world of its own, far from any other: its square of ground, the land that runs on round it into the haze, finer ground where a small thing needs it, and its waters.

```js
import { Group, MeshStandardMaterial } from 'three';
import { createCountryside } from 'roamwright/rendering/world/countryside.js';

const island = new Group(),
  sand = new MeshStandardMaterial({ vertexColors: true }),
  country = createCountryside({ ground: sand, water: () => material });
country.ground(island, { x: 0, z: 0, size: 160, cells: 32, heightAt: groundAt, tint: () => [170, 150, 110], reach: 2000 });
country.sea(island, { x: 0, z: -900, width: 1800, depth: 900, y: 0.4 });
```

## A sports hall, a playing field or a ring to fight in, with its lines, hoops, net and a stand

`playingHall` of `geometry/rooms/playing-hall.js`. A hall or a yard to play in: a court's floor with the lines of one game or of several over each other, the hoops or the net it is played at, bars up a wall and a stand for those who look on.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { playingHall } from 'roamwright/geometry/rooms/playing-hall.js';

const room = startRoom('sports', { x: 0, z: 0 });
const { rings, seats } = playingHall(room, { games: ['basketball', 'volleyball', 'badminton'], stand: { rows: 5 }, bars: 8 }); // a school's
playingHall(room, { games: ['tennis'], net: { thing: 'tennisNet' }, hoops: null, floor: 0x9a5a3c, around: 5 }); // a clay court out of doors
playingHall(room, { games: [{ long: 14, wide: 14, lines: [{ ring: [0, 0], radius: 5 }] }], hoops: null, stand: { rows: 3 }, floor: 0xb49a6c }); // a ring to wrestle in
```

**Gives back:** The rings' middles in the world, the seats and the floor's height as `tieredHall` gives them, and how far the floor goes along x and along z, metres.

## A square, a park or a campus: paving, lawns, roads, terraces, walls and steps cut exactly along their edges

`layGround` of `geometry/ground/laid-ground.js`. Ground laid out in areas, as in a park, a square or a campus: paving, lawns, roads and beds, each cut exactly along its edge, some lower or higher than what is beside them, with kerbs and walls where two meet, flights of steps between two levels, and holes where houses stand. One call tells how high it is anywhere, what it is made of, and gives it square by square as faces of the town's material. Worker-safe.

```js
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const ground = layGround({
  heightAt: (x, z) => x * 0.03,
  rect: { x0: -60, z0: -60, x1: 60, z1: 60 },
  areas: [
    { points: [[-20, -20], [20, -20], [20, 20], [-20, 20]], surface: 'setts', colour: 0x9a948a, edge: { width: 0.3, rise: 0.02 } },
    { line: [[20, 0], [60, 4]], width: 6, surface: 'asphalt', colour: 0x55555a, rise: -0.12, group: 'road', edge: { width: 0.15 } },
  ],
  flights: [{ from: [-20, 0], to: [-23, 0], width: 5, steps: 6, y0: 0, y1: -0.9 }],
});
ground.heightAt(0, 0);
for (const tile of ground.tiles()) scene.add(cityMesh(tile.faces, material));
```

**Gives back:** `heightAt(x, z)` is where one stands, on a step and a rim too; `bareAt` skips the rim; `surfaceAt(x, z)` the name of what one stands on; `areaAt(x, z)` its row, or null; `laidAt` includes the base and omits the stones of an edge; `tiles()` goes through `{ x, z, faces }`, and `boxes()` with `buildBox(box)` builds them one by one in any order; `solids` are the flights' rails, as `createSpaces().addSolids` takes them; `edgesOf(area)` the stones along the edge of one of `areas`, or of one of `kerbs`, as `Beam`s (area-edges.js).

## A stream of things that fall, drift or are drawn through the air from one place to another, for ever

`createTumblingStream` of `rendering/effects/tumbling-stream.js`. Things that tumble along a way without end: out of one far point, past the watcher, and into whatever stands at the other end, where the first of them comes out again. A river of statues through a void, wreckage drawn to a whirlpool, leaves down a flue. Each sort is one draw.

```js
import { BoxGeometry, DodecahedronGeometry, MeshStandardMaterial, Scene } from 'three';
import { createTumblingStream } from 'roamwright/rendering/effects/tumbling-stream.js';

const scene = new Scene(), stone = new MeshStandardMaterial();
const river = createTumblingStream({
  from: [-200, 10, -900],
  to: [100, 0, 600],
  speed: 14,
  sorts: [
    { shape: new BoxGeometry(1, 3, 1), material: stone, count: 20, size: [40, 60] },
    { shape: new DodecahedronGeometry(), material: stone, count: 60, size: [2, 9], spin: 0.15 },
  ],
  aside: [-60, 60],
  parent: scene,
});
river.update(3); // each frame, the seconds
```

**Gives back:** `dispose` leaves shapes and materials to their owner. **Ends:** `dispose()`.

## A street dug up for repair

`createPropDig` of `rendering/props/prop-dig.js`. A street dug up for repair: a dark hollow ringed by a lip of thrown earth, spoil heaps, the lifted cobbles stacked by the hole, crates, a plank, a shovel, a pick and a barrow. Its centre is the hole; it is built round the origin, as meshes.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createPropDig } from 'roamwright/rendering/props/prop-dig.js';
import { createHouseKitMaterials, createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';

const shapes = createUnitShapes(),
  { vnoise } = createNoise(5),
  houses = createHouseKit({ shapes }),
  meshes = createHouseKitMeshes({ materials: createHouseKitMaterials() }),
  { propCrates } = createProps({ houseKit: houses, shapes, vnoise, hash: createHash(5) });
const { propDig } = createPropDig({
  shapes,
  vnoise,
  materials: { rock: material, stone: material, wood: material },
  kitNew: houses.kitNew,
  kitAt: houses.kitAt,
  kitStatic: meshes.kitStatic,
  propCrates,
});
scene.add(propDig(mulberry32(5)));
```

**Gives back:** `propDig(R)`: the dig as a THREE.Group of its earth, stone and woodwork.

## A street lamp, a globe lamp, a road sign, a direction board, a bench, a bin, a bollard, a hydrant, a floodlight at a monument, a flagpole, a pillar of posters or a glazed notice board, for a street, a square, a park or a campus

`buildFitting` of `geometry/towns/street-fittings.js`. What stands on the pavements of a town of today: lamps, traffic lights, trees in their pits, signs, bins, benches, bollards, hydrants, letter boxes, cabinets, stands for bicycles, and the stops of trams and buses. `says what stands where, {@link buildFitting` makes it of faces. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces();
buildFitting(faces, { kind: 'globe', globes: 2, up: 4, x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3 });
buildFitting(faces, { kind: 'pillar', posters: 12, colour: 0x8e3b2e, x: 4, y: 0, z: 0, ax: 1, az: 0, pick: 0.7 });
```

**Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

## A swarm of lights that gathers from many places and goes out in one

`createDrawnLights` of `rendering/light/drawn-lights.js`. Lights drawn from many places into one: sparks, wisps or souls that hang in threads between where they came from and a middle, then twist together, shrink into it and go out. Several swarms, each a little later than the last, come as waves.

```js
import { createDrawnLights } from 'roamwright/rendering/light/drawn-lights.js';

const pointScale = { value: 800 }; // pixels to a metre, one metre from the eye
const wisps = createDrawnLights({ sites: [[20, 3, 0], [-14, -2, 9]], count: 900, color: 0xc0d892, pointScale, random: Math.random, parent: scene });
wisps.step(7); // in every frame, the seconds since they first showed
```

**Gives back:** The swarm, and what sets it for a second.

## A tent of canvas to go into, a soldier's or an officer's

`pitchRidgeTent` of `geometry/rooms/room-ridge-tent.js`. The inside of a ridge tent as a room: two slopes of canvas over a ridge pole, walls to stand up beside, and a doorway off its middle in the wall toward +z, both its flaps tied back. The cloth is darker inside and takes the baked light of the room's lamps, its seams show, and it stops that light, which a tent built to be seen from outside (`ridgeCanvas`, `geometry/props/tent-parts.js`) does not. A square marquee to go into is `room-tent.js`'s.

```js
import { pitchRidgeTent } from 'roamwright/geometry/rooms/room-ridge-tent.js';
import { furnish } from 'roamwright/geometry/rooms/furnish.js';

const shell = pitchRidgeTent(room, { wide: 7.2, long: 6, eaves: 1.9, peak: 3.1, door: { at: 2, wide: 1.2, high: 1.8 } }); // `room`, just started
furnish(room, 'cot', { x: -2.4, z: -1 });
// then the page finishes it as any room: `finishRoom(room, { ...shell, name: 'A tent' }, world)`
```

**Gives back:** `half` its width and length, `doorway` the middle of its door, and what `finishRoom` takes of a shell: `ceiling` is the canvas overhead, in the room's frame.

## A thing set down in a room, barring the way and holding what stands on it

`furnish` of `geometry/rooms/furnish.js`. Sets a thing down in a room (`startRoom`): one of the engine's kinds, or a world's own. What it does to the room it stands in is worked out from its shape, so a new kind has it too: it bars a walker's way, keeps the light from what is behind it, and has its tops told, for people to keep out of and lay their arms on.

```js
import { furnish } from 'roamwright/geometry/rooms/furnish.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('study', { x: 0, z: 0 });
const { board } = furnish(room, 'table', { x: 1, z: 0.5, yaw: 0.2, wide: 1.6 });
furnish(room, 'jug', { on: board.top, x: 0.3 });
```

**Gives back:** The joints of its parts, for `on`. Where one can sit on it is noted in the room's `seats`: `{ thing, x, y, z, yaw, board, tipped, rail? }` (`isStation` where one stands, runs or lies: a running belt, a mat), `rail` the drop from a stool seat to its footrest and the distance ahead of its centre (metres), `tipped` where it is folded up, `y` the height of the seat and `board` that of the arm to write on it has, or 0.

## A thing stood on open ground, its shade under it

`standOnGround` of `geometry/props/on-ground.js`. Stands a thing out of doors: one of the engine's kinds, or a world's own, in the builders of a house kit, with the soft shade on the ground under it that a room's own light gives it indoors. `furnish` is the same for a room.

```js
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';

standOnGround(kit, 'barrel', { x: 2, z: -1 });
standOnGround(kit, 'crate', { x: 2.8, z: -1, yaw: 0.3, wood: 0x6d583f });
```

**Gives back:** The joints of its parts. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A town seen across a strait or a plain, by day and by night

`createFarTown` of `rendering/towns/far-town.js`. A town on a far shore, in two draws: blocks of a coarse grid for its roofs and walls, and a point of light to each lamp, a pixel or two wide however far off it is, lit as the night comes. The rows are those `outlineTown` (geometry/towns/roof-cells.js) makes of a built town.

```js
import * as THREE from 'three';
import { createFarTown } from 'roamwright/rendering/towns/far-town.js';

const night = { value: 1 },
  town = createFarTown({
    roofs: [[0, 0, 12, 0], [1, 0, 7, 1]],
    lamps: [[3, 14.5, 6]],
    colours: [[0.6, 0.5, 0.36], [0.4, 0.3, 0.2]],
    origin: { x: 900, z: -400 },
    ground: () => 4,
    material: new THREE.MeshLambertMaterial({ vertexColors: true }),
    night,
  });
new THREE.Scene().add(town.blocks, town.lights);
town.tick(); // once a frame
```

**Gives back:** To be added where the world is drawn; `tick` lights the lamps with the night, once a frame.

## A town that keeps room for the films played in it

`sceneClearing` of `runtime/films/scene-clearings.js`. What a film needs kept clear where it plays: the spots its people stand on, walk to and are struck at, and its camera's ways. A town that is planned round its story asks for these before it sets a house or a tree down.

```js
import { sceneClearing } from 'roamwright/runtime/films/scene-clearings.js';

const { spots } = sceneClearing({ cast: { smith: { p: [2, 1] } }, steps: [[3, 'move', 'smith', 5, 1, 2]], cam: [] });
spots; // [[2, 1, 0], [5, 1, 0]]
```

**Gives back:** `spots` as `[east, south, up]` from the film's place, metres.

## A town's traffic and its parked cars, drawn

`standingCars` of `rendering/vehicles/street-traffic-view.js`. Shows a town's traffic (`motion/towns/street-traffic.js`) and the cars that stand in its bays with a fleet of vehicles: each on its axles along its way, in its own paint, its lamps by day and night, a tram as cars one behind another.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { createStreetTraffic } from 'roamwright/motion/towns/street-traffic.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetTrafficView, standingCars } from 'roamwright/rendering/vehicles/street-traffic-view.js';
import { createVehicleFleet } from 'roamwright/rendering/vehicles/vehicle-fleet.js';

const { plan, heightAt } = planQuarter({ seed: 7 }),
  traffic = createStreetTraffic({ net: streetLanes(plan), signals: createSignals(plan), count: 4, seed: 7 }),
  fleet = createVehicleFleet({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null) }),
  view = createStreetTrafficView({ fleet, traffic, standing: standingCars(plan, { heightAt, seed: 7 }), heightAt });
view.update(camera, seconds, false); // each frame, after the traffic's own
```

**Gives back:** The cars: of the kinds that park. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## A tram's rails in the road and its wire over them

`layTramLine` of `geometry/towns/tram-line.js`. The line of a tram: grooved rails let into the road along the ways it takes, and the wire it draws its current from, hung from cross-wires between posts on the pavements. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { layTramLine, layTramTrack } from 'roamwright/geometry/towns/tram-line.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { junctionsAlong, wideRound } from 'roamwright/motion/towns/street-rounds.js';

const { plan, heightAt } = planQuarter({ seed: 7 }),
  net = streetLanes(plan),
  round = wideRound(net, junctionsAlong(plan, plan.legs[0].line)),
  [rails, wires] = [new CityFaces(), new CityFaces()];
layTramLine(rails, wires, { plan, net, round, heightAt });
// along any line of a map, two tracks side by side, the wires over both held by posts out at the kerbs
layTramTrack(rails, wires, { line: [[0, 0], [60, 10], [90, 60]], heightAt, tracks: [-1.7, 1.7], posts: 7 });
// a single track whose wire hangs from what is there
layTramTrack(rails, wires, { line: [[0, 80], [120, 80]], heightAt });
```

**Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A valley, an island or a land of your own height function, with its roads

`createWorldLand` of `rendering/world/world-land.js`. The land of a small world in one call: its ground, the roads that lie on it, and a sea if it has one. Without a word about it, a green valley: hills round a level middle as wide as what stands there. Its ground is natural (`createNaturalGround`): a `country`, `areas` that are wet, dry, stony or worn, and `ways` that feet have trodden; it lies bare round what is built and along the roads, and `growGrass` plants it.

```js
import { createWorldLand } from 'roamwright/rendering/world/world-land.js';

const land = createWorldLand({ parent: worldGroup, roads: [{ line: [[-50, 0], [50, 0]], width: 6 }], seed: 7 });
const y = land.groundAt(12, -4); // the height people, houses and the visitor stand at
```

**Gives back:** `groundAt` reads the ground as it is drawn; `cover()` is what lies on it (`createNaturalCover`), null where it is painted by hand; `settle`, once what is built there is known, lays that ground bare and paints it all; `update`, once a frame, moves the sea.

## A walled town's or a castle's wall with towers and gates, over a hill

`townWall` of `geometry/towns/town-wall.js`. The wall of an old town along a line of your own, over falling ground: stretches of rampart between towers that stand out from it, square, half round or round, open or under a pointed roof, each a little unlike the next, and gates with their arch, their leaves and a chamber over them. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { townWall } from 'roamwright/geometry/towns/town-wall.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site({ ...houses.kitNew(), groundAt: (x, z) => 0.05 * x }, { seed: 2 });
const { gates } = townWall(into, {
  line: [[-70, 10], [0, 0], [60, 24]], // its outside to the right of its way
  courses: {},
  towers: [{ at: 12 }, { at: 45, form: 'half', roof: 'cone' }, { at: 104, form: 'round', high: 14 }],
  gates: [{ at: 78, wide: 3.4 }],
});
// gates[0].front is the foot of its arch on the outside: a bridge goes there
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A waterfall

`createRiverFalls` of `rendering/water/river-falls.js`. The falls of a world's rivers, from their lines: the falling water, its wet rock and mist (`rendering/water/falling-water`), and the boulders beside it, all the falls that run by one clock in one set of materials.

```js
import * as THREE from 'three';

const ground = (x, z) => 30 - Math.min(30, Math.max(0, x) * 2);
const points = Array.from({ length: 40 }, (_, i) => [-60 + i * 4, 0]);
const levels = points.map(([x, z]) => ground(x, z) + 0.3);
const addFalls = createRiverFalls({
  stone: { geometry: new THREE.DodecahedronGeometry(), material: () => new THREE.MeshStandardMaterial() },
  colours: { wet: [0.2, 0.18, 0.15], dry: [0.4, 0.36, 0.3], driftwood: [0.4, 0.4, 0.36] },
});
const [falls] = addFalls(new THREE.Group(), { rivers: [{ points, levels, width: 8 }], ground, clock: { value: 0 } });
console.log(falls.length); // 1
```

**Gives back:** Puts the falls of rivers that are seen together into `parent`, one mesh of each kind for them all, and returns the reaches where each river falls, for its ribbon to give way there: `rivers` as `createWaterfalls` takes them (a river may give its water's `surface` at a share of its line, 0 to 1, in place of `levels`, and need give no `seed`), `ground` the rock's height at a place, `clock` the uniform with the water's time, and `shape` changes to the shape of the falls.

## A whole city below a wall or a hill, looked down on and never walked in

`planStreetRows` of `geometry/towns/street-rows.js`. A town seen from over its roofs, laid out in rows: blocks of houses back to back between streets that all run one way, bent by a formula so that none is straight, each house after the quarter it falls in (its breadth, its height, its walls and its roof). It is the plainest way to a whole city that is looked down on from a wall or a hill and not walked in; one that is walked in is a settlement (`createTownPlan`). What a fire does to it is burning-rows.js.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { mulberry32 } from 'roamwright';
import { createTowns } from 'roamwright/rendering/towns/settlement-town.js';
import { planStreetRows, raiseStreetRows } from 'roamwright/geometry/towns/street-rows.js';

const { Town } = createTowns({ shapes: createUnitShapes(), farMaterial: () => material, gableMaterial: () => material }),
  quarter = { wide: [5, 4], high: [5, 4], walls: [0x8a7a66, 0x9a8f7c], roofs: [0x5a3a30, 0x454a50], roof: { high: [2, 2], along: 0.7 }, chimney: 0.6 };
const houses = planStreetRows({ across: [-200, 200], down: [0, 180], quarterAt: () => quarter, random: mulberry32(5) });
raiseStreetRows(new Town(material, material), houses, { groundAt: () => 0, random: mulberry32(6) }); // then `town.build(group)`
```

**Gives back:** The houses: `{ x, z, yaw, wide, deep, quarter }`, metres and radians.

## A whole quarter of a town of today

`planQuarter` of `geometry/towns/city-quarter.js`. A whole quarter of a town of today from a seed: its streets with a quay along a river, which houses stand on which plots, and what stands on the pavements. A world may give its own street lines instead. This module decides and lists; the faces are made one piece at a time by `buildQuarterPiece` and `buildHouse`, on a worker or over frames. Worker-safe.

```js
import { planQuarter, buildQuarterPiece } from 'roamwright/geometry/towns/city-quarter.js';

const quarter = planQuarter({ seed: 7 });
quarter.houses.length; // each a description for `buildHouse`
buildQuarterPiece(quarter, quarter.pieces[0]); // the faces of one street, crossroads, yard or row of lamps
```

**Gives back:** `houses`: descriptions for `buildHouse`, each with its middle `x` and `z`; `landmarks`: each in its place; `fittings`: `{ items, trees }` (`planFittings`); `pieces`: everything else to be built. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## A wood

`scatterTrees` of `rendering/batches/scatter-instances.js`. Instanced foliage and scenery scattering: binds worker-safe placements from `planScatterInstances` into `THREE.InstancedMesh` pools for arbitrary geometries, plant-kit trees, and grass tussocks.

```js
import { scatterTrees } from 'roamwright/rendering/batches/scatter-instances.js';

const wood = scatterTrees({ parent: scene, seed: 7, attempts: 200, groundAt: () => 0, sample: () => [Math.random() * 80, Math.random() * 80] });
wood.total; // how many found a place
```

**Gives back:** `meshes`, `material`, `total`, `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [scenes.js](../../examples/scenes.js).

## A wood of many trees, in few draws, each tree lighter as it is farther

`createPackedWood` of `rendering/plants/packed-wood.js`. Packed instanced wood for stands without a land-wide cell LOD (`standTreeCells` in `plant-cells.js`): the trees are parted into light cells, no mesh to a cell, and the trees in view are packed into one dynamic instanced mesh to a form for the eye, the cells whose shade falls into view into meshes of shade alone, and those a planar mirror's water shows into a mesh of the mirror's own. For the eye each tree changes its form by its own distance, over a moment (`packed-forms.js`).

```js
import * as THREE from 'three';
import { createPackedWood, updatePackedWoods } from 'roamwright/rendering/plants/packed-wood.js';

const matrices = new Float32Array(3 * 16),
  colours = new Float32Array(3 * 3).fill(1),
  at = new THREE.Matrix4();
for (let i = 0; i < 3; i++) at.makeTranslation(i * 9, 0, -20).toArray(matrices, i * 16);
const grove = new THREE.Group();
createPackedWood({ matrices, colours }, [geometry, geometry.clone()], { material, group: grove, cell: 60, reach: [40] });
updatePackedWoods(grove, camera); // each frame, before it is drawn
```

**Gives back:** `eyeMeshes`, `lightMesh`, `shadeMeshes`, `mirrorMeshes`, `update`.

## A world whose ground is a square, a campus, a park or streets, with levels, steps and pools

`createLaidLand` of `rendering/world/laid-land.js`. The land of a world laid out in areas (`layGround`): a square, a campus, a park or a town's streets, with its levels, its steps and its basins, in place of the green valley a world has of itself.

```js
import { createWorld } from 'roamwright/rendering/world/world.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';

await createWorld({
  name: 'The square',
  land: given =>
    createLaidLand({
      ...given,
      size: 192,
      heightAt: (x, z) => z * 0.02,
      areas: [{ points: [[-20, -20], [-20, 20], [20, 20], [20, -20]], y: 0, surface: 'setts', colour: 0x9a948a, edge: { width: 0.3 } }],
    }),
});
```

**Gives back:** What `createWorldLand` gives, and `solids`, the steps' rails for `spaces.addSolids`; `strikes`, where the fountains fall, for their sound; `pools`, its basins as `basinArea` gives them, for `createBasinMirror`; `bareAt` and `map.ground` sample the surface without raised rims for the relief and plants; `farther` when what `round.later` puts off lies too. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## An army or a herd of great beasts, hundreds of them

`createStrideHerd` of `rendering/animals/stride-herd.js`. Hundreds of one beast in a few draws, each as fine as its distance asks: a figure is baked standing and at the moments of its stride in every one of its skins, and each of the herd is an instance of one of them (rendering/animals/frame-beasts.js).

```js
import * as THREE from 'three';
import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { saurianMoment } from 'roamwright/motion/animals/saurian-pose.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
import { createStrideHerd } from 'roamwright/rendering/animals/stride-herd.js';

const herd = createStrideHerd({
  skins: async () => [2, 1].map(level => saurianAtOnce(THEROPOD, { level })), // from the finest to the lightest
  figureOf: (far, near) =>
    createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, prepared: [far, near], material: creatureMaterial(true) }),
  momentOf: ({ rig }, phase, moving) => saurianMoment(rig, phase, moving),
  stride: 3.1,
  from: [0, 12],
  camera,
  warmShaders: () => Promise.resolve(),
  material: () => creatureMaterial(true),
});
await herd.ready();
const herdOf800 = herd.make(new THREE.Group(), 800); // rendering/animals/frame-beasts.js says how each is put in its place
```

**Gives back:** `ready` bakes it, once, a step at a time, with `breathe` between them; `make` then puts `count` of them into a group and gives what moves each.

## An army's camp with its lines of tents, its cookfires and its rampart, in props of my own

`createCampLines` of `rendering/props/camp-lines.js`. An army's camp in a world's own props: its tents in a few looks, its cookfires, some of them brighter and seen from farther off, its woodpiles and gate fires, and the bank with its posts and stakes round a fortified one. Laid out by `buildArmyCamp` and put into the parts of a camp (`createCampPart`).

```js
import { createCampLines } from 'roamwright/rendering/props/camp-lines.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

// the props are a world's own: `cookfire` and `woodpile` build into the camp's part, `earth` and `timber` draw its bank and posts, `stakes` its stakes
const lines = createCampLines({ cookfire, woodpile, earth: material, timber: material, stakes: drawStakes }),
  works = lines.worksOf(part), // the camp's part, with its `bank`, `posts` and `stakes`
  at = { x0: 0, z0: 0, Y: groundAt, ry: 0, world: (x, z) => [x, z] }; // the camp's place in the world
lines.rampart(works, { at, camp: { width: 60, depth: 40 }, gates: ['front'], random: mulberry32(7) }); // the bank round a fortified camp
await lines.raiseWorks(works, part.group, async () => {});
```

## An old city over the water, with its great domes and thousands of roofs

`buildFarCity` of `geometry/towns/far-city.js`. A whole city seen over water or across a valley: its great halls in full (`greatDomedHall`), each with the courts and tombs that belong to it, and round them everything a far shore has (`buildFarShore`): dense quarters that keep off the halls, a wall, towers, smaller domes. Quarters and walls may follow a shore instead of an outline of their own. Worker-safe: it gives arrays, for `kitMeshes` and `cityMesh`.

```js
import { buildFarCity } from 'roamwright/geometry/towns/far-city.js';

const { halls, shore } = buildFarCity({
  halls: [{ x: 0, z: 1200, turn: Math.PI, dome: 24, high: 46, towers: [{ at: 'door', high: 40, wide: 3 }], around: [[70, 0, 40, 34]] }],
  things: [
    { kind: 'roofs', shore: [-600, 600], away: 28, outline: [[600, 1900], [-600, 1900]], heights: [5, 9], every: 12 },
    { kind: 'wall', shore: [-600, 600], away: 18, height: 9 },
  ],
  shoreAt: (x, z) => z - 800,
  out: () => 500,
  heightAt: (x, z) => Math.max(0, (z - 800) / 12),
});
```

**Gives back:** The halls' arrays by what they are made of, for `kitMeshes`; the rest, for `cityMesh`. **Shown by:** [istanbul-1580/far-city.js](../../examples/istanbul-1580/far-city.js).

## Beasts grazing in pens and about a village

`pastureHerds` of `motion/herds/pasture-herds.js`. The herds of the pastures about a place, gathered into one crowd for each kind of beast: a herd inside a round pen's rails, one spread in a wide ring about something, or beasts loose each at a spot of its own. Every beast is a crowd member at graze (motion/herds/herd-graze.js, motion/herds/pen-flocks.js), for a crowd registry to draw. Arithmetic only, worker-safe.

```js
import { pastureHerds } from 'roamwright/motion/herds/pasture-herds.js';

const [sheep] = pastureHerds([{ kind: 'sheep', x: 40, z: -10, radius: 12, count: 8 }]);
sheep.list; // the members of a crowd
```

**Gives back:** Each crowd's members and their middle.

## Benches, jars and barrels before the houses of an old street, the doors left free

`planBeforeDoors` of `geometry/towns/before-doors.js`. What the people of a street keep before their houses, as places alone: a bench, jars, a barrel, a stack of baskets, in a row along the foot of the front, the door left free and no two fronts alike. `standOnGround` stands each. Worker-safe.

```js
import { planBeforeDoors } from 'roamwright/geometry/towns/before-doors.js';

const plots = [{ x: 0, z: -7, wide: 8, deep: 8, turn: 0 }, { x: 9, z: -7, wide: 7, deep: 8, turn: 0 }]; // as `planCloseRows` gives them
const rows = planBeforeDoors({ plots, things: ['bench', 'jars', { thing: 'barrel', words: { wide: 0.5 } }], share: 0.8, seed: 3 });
rows[0]; // { thing, x, z, yaw, words, wide, deep }: its back to the wall
```

**Gives back:** `thing`, `x`, `z`, `yaw`, `words`, `wide`, `deep`. **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Birds over a harbour or a field

`createBirdFlock` of `rendering/animals/bird-flock.js`. Flocks of birds of a kind (geometry/animals/bird-kinds.js): feathered and near, or a speck in the sky, each instance by how far off it is. Every bird is skinned on the graphics card from two rows of its kind's poses (motion/animals/bird-rows.js) and flown by motion/animals/bird-flight.js.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';

const gulls = createBirdFlock({ count: 9, kind: 'gull', lens: camera, random: mulberry32(7) });
scene.add(gulls.mesh);
gulls.update(0, 26, 0, 40, 8, seconds, 9); // round (0, 26, 0), 40 m wide and 8 m deep, at 9 m a second
```

**Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js), [istanbul-today/birds.js](../../examples/istanbul-today/birds.js).

## Boats that put out from their berths, sail a lake or a bay, and come home

`openWaterCourse` of `motion/ships/boat-sailing.js`. Boats that sail a lake or a bay through the day: each puts out from her berth when her hour comes, sails a course of her own through open water round and round, easing in and out of her way, and comes home to lie at her berth again. A fishing skiff lies to her nets a while; a rowed boat surges at each stroke. She rides the waves the water draws under her (water-ride.js), and under way heels to the wind; near she is shown in full, far as a light hull, and beyond that not at all.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBoatSailing, openWaterCourse } from 'roamwright/motion/ships/boat-sailing.js';

const random = mulberry32(5),
  course = openWaterCourse(random, { cx: 0, cz: 80, rx: 60, rz: 30, afloat: (x, z) => z > 20, middle: [0, 80] });
const sailing = createBoatSailing({
  isOut: () => true, // the hours each is out
  wayOut: () => null, // her passage from her berth, and home again
  wayHome: () => null,
  wind: { x: 0.75, z: -0.65, speed: 6 },
  waterLevel: () => 0,
  hoursPerSecond: 0,
});
sailing.keeping(null, course, 2.5, random); // what a boat keeps beside her own, for `add`
sailing.update(1 / 60, seconds, camera.position.x, camera.position.z, 1); // each frame
```

**Gives back:** The closed course (`course` of math/plane/ways.js). **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## Boulders, dead trees, driftwood or scrub scattered over open country, each on the ground and off the road

`strewThings` of `geometry/props/strewn-things.js`. Things strewn over open country, many of one kind and no two of a size: boulders the ice left, broken trees behind a shore, scrub on a pass. Each stands on the ground where it is, off the roads and out of what must stay clear. For thousands of small stones there is the `scree` of `rock-kinds.js`, which shares its shapes; for a set's own rows, in a ring, of several kinds by turns or each looking a way, `strewnRows` of `strewn-rows.js`. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { strewThings } from 'roamwright/geometry/props/strewn-things.js';

const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
strewThings(kit, [{ kind: 'boulder', x: 0, z: 0, wide: 60, deep: 40, count: 12, least: 0.6, most: 4, told: { moss: 0x69704a }, bars: 1.4 }], {
  groundAt: (x, z) => 0.1 * x,
  keeps: (x, z) => Math.abs(z) > 3, // the track
  block: ({ x, z, r }) => {}, // for the world's colliders
});
```

**Gives back:** Where each of them stands.

## Bring a settlement's detail in and out as one on approach

`settlementDetail` of `rendering/towns/settlement-detail.js`. A settlement's near groups, cells and moving parts, put into the land together when ready and withdrawn together on departure. The notes are the result of a builder passed to `buildOnApproach` (settlement-approach.js). Only the finished entries stay alive with them, never a worker's plan.

```js
import { Group } from 'three';
import { settlementDetail } from 'roamwright/rendering/towns/settlement-detail.js';

const land = { nearGroups: [], ticks: [] }, gate = new Group();
const notes = settlementDetail(land, { seen: [{ group: gate, x: 0, z: 0, range: 300 }], late: true });
notes.add(); // hidden until updateNearGroups runs
notes.remove();
```

**Gives back:** A builder's notes for buildOnApproach.

## Buildings of a world that one walks into

`standWorldPremises` of `rendering/world/world-premises.js`. The buildings of a world that are walked into, in that world's own light: its sky by the hour in their panes and their rooms, its visitor at their doors.

```js
import { createWorld } from 'roamwright/rendering/world/world.js';
import { standWorldPremises } from 'roamwright/rendering/world/world-premises.js';

const school = {
  name: 'School',
  at: [0, 0],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
};
let premises;
await createWorld({
  name: 'The square',
  build: world => (premises = standWorldPremises(world, { plans: [school] })),
  onFrame: seconds => premises?.update(seconds),
});
```

**Gives back:** `update` once a frame, with whoever else may come to a door (`{ x, y, z, vx, vz, radius }`, `y` at their feet); `floor` is the floor the visitor stands on, null out of doors, for the world's map: `map: { sheet: { floor: () => premises?.floor() } }`; `isIn` says whether the visitor is in one of them, and `leave` sets them before the door they came in by, and says whether there was any to leave: Esc and the button of the world's page ask for it, for the world keeps this as `world.premises`. Whoever comes out, by a door or by `leave`, goes on in flight close over the ground, in a world whose visitor can fly. **Ends:** `dispose()`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Buildings of my own kinds on a stage, from a list, with what stops a visitor

`raiseHouses` of `geometry/towns/raised-houses.js`. Houses stood on a set from rows of data: each a kind told with `defineKind('house', ...)`, on the ground where its row says, with what stops a visitor, and the steps and floors that carry one, handed to the set. A set is any stage that knows its ground and holds a kit (`createSetFrame`, runtime/loading/lazy-sets.js).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { raiseHouses } from 'roamwright/geometry/towns/raised-houses.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'tollHouse', { title: 'Toll house', recipe: { walls: { part: wallMass, wide: 6, deep: 5, high: 7 } } });
const houses = createHouseKit({ shapes: createUnitShapes() });
const space = { ground: () => 0, group: null };
const set = createSetFrame({ space, origin: { x: 100, z: 40 }, createKit: houses.kitNew });
raiseHouses(set, [{ kind: 'tollHouse', x: 8, turn: Math.PI / 2 }], houses);
console.log(set.solid); // for the colliders
```

**Gives back:** The joints of each one's parts, by their names.

## Buildings one can enter, told by a soft light on their edges

`createDoorwayLights` of `rendering/towns/doorway-lights.js`. The ways into buildings whose insides are spaces of their own, shown by the buildings themselves: a building's outline is drawn as a soft line of light, which from the air marks it out among the roofs and dims as the visitor comes close, and a faint glow hangs down its walls from it, so the building shines a little, brighter at its edges; both breathe slowly, as a lamp's flame does. A pillar of light can stand beside the doorway, rising over the building. The doorway takes a visitor inside, on foot or flying in to it, and so does the building itself, wherever they walk into its walls or fly through them or its roof (`runtime/towns/building-bodies.js`).

```js
import { createDoorwayLights } from 'roamwright/rendering/towns/doorway-lights.js';

const doors = createDoorwayLights({
  places: [{ id: 'mill', enter: 'cellar', x: 40, z: -20, door: [0, 4] }],
  spaces: { world: spaces.space },
  isBuilt: id => id === 'world',
  getSpace: () => spaces.space,
  root: scene,
});
console.log(typeof doors);
```

**Gives back:** `build()` raises the lights of what stands now; `update()` runs each frame; `disarm()` as the visitor arrives anywhere, so that nobody is taken straight back through a door; `release(id)` when a space is let go, its lights with it; `buildingWithin(distance)` is the nearest place whose door is open and whose walls can be gone into, that many metres about the visitor or nearer.

## Candles, lamps and torches in a room, and light from nowhere to be seen

`lightReaching` of `geometry/rooms/room-flames.js`. What gives a room its light: a lamp of any kind that burns (a candle, a hanging lamp, a torch on the wall, a brazier: `LIGHTS` in geometry/props/light-kinds.js), a bare flame, and light with nothing to see. Each flame is drawn as a small glow in the room's `flame` builder, is an emitter of the room's baked light (`R.lamps`), and is handed to the world as a light site (`addSite`, in the shape `createFlameSources` reads), so the world can give the nearest of them a real light.

```js
import { lightReaching } from 'roamwright/geometry/rooms/room-flames.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('vault', { x: 0, z: 0 });
lightReaching(room, [0, 3.2, 0], { far: 4, light: 0.5 }); // as through a rift: half a lit room's light four metres off
```

## Cars and buses that drive about a real place among its people

`createRoadLife` of `motion/towns/road-life.js`. All that drives on the roads of a place, minding each other and whoever is on foot: cars at will on its planned roads and the buses of a line on their round. A car stops behind a bus at its stop or goes by in the other lane, both stop for whoever is on the road, and people wait at the kerb while something comes.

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

**Gives back:** With `line` also all that `createBusLine` gives: its `buses`, `doors`, `doorAt` and `floorAt`. `update` drives all of them on; `seconds` is the time the lights go by. **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js).

## Cars on the roads of a real map, one-way carriageways and scraps of road among them

`planRoads` of `geometry/maps/road-plan.js`. The roads of a real map as a plan that is driven on: where they meet, which carriageway goes which way, how many lanes each has, and the places at which one slows: bends, humps and crossings. `streetLanes` (motion/towns/street-lanes.js) makes the lanes of it, as of the plan of an invented town. A map breaks a road wherever anything changes and joins two carriageways by scraps of a few metres: here the pieces of a road are one again, and what lies within a few metres is one junction. Worker-safe.

```js
import { planRoads } from 'roamwright/geometry/maps/road-plan.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';

const roads = [
  { line: [[0, -200], [0, 0]], width: 7, isOneWay: true, pace: 11, rank: 3 }, // the carriageway south,
  { line: [[0, 0], [0, 200]], width: 7, isOneWay: true, pace: 11, rank: 3 }, // which the map has in two
  { line: [[-150, 0], [0, 0]], width: 6 }, // a side road, both ways
];
const plan = planRoads({ roads, slows: [{ x: 0, z: 90, pace: 5 }], leadsOn: ([x, z]) => Math.abs(z) > 190 || x < -140 }),
  net = streetLanes(plan, { through: true }); // for `createStreetTraffic`
plan.nodes.length; // 4: one junction and three ends
```

**Gives back:** For `streetLanes`; each of `legs` with its `slows`, `{ from, to, pace }` in metres along it. **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js).

## Cars that drive about a town, keep their distance and stop at the lights

`createStreetTraffic` of `motion/towns/street-traffic.js`. Drives vehicles on the lanes of a town (`street-lanes.js`): each keeps its distance from the one ahead, slows for bends, stops for lights, for people on a crossing and where another street goes first, and enters a junction only when it can leave it again. Trams and buses go their rounds and wait at stops. The same seed and the same steps give the same traffic.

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

## Cars, buses and a tram on a road or a bridge of a map, without a street plan

`createLineRoad` of `rendering/vehicles/line-road.js`. Vehicles that drive along lines of a map, and all that is drawn of them: cars and buses over a bridge, a tram on its rails with the wire over it, their lamps on the road by night. For a road without a plan of streets; `createCityTraffic` is for a planned quarter.

```js
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createLineRoad } from 'roamwright/rendering/vehicles/line-road.js';

const uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  over = [[0, 0], [400, 30]],
  back = [...over].reverse(),
  road = createLineRoad({
    group: scene, uniforms, glassUniforms, pool, renderer, scene, camera, heightAt,
    lines: [
      { line: over, out: 6, kinds: ['saloon', 'taxi', 'van'], every: 6, pace: 9 },
      { line: back, out: 6, kinds: ['saloon', 'hatch', 'bus'], every: 7, pace: 9 },
      ...[over, back].map(line => ({ line, out: 1.7, kinds: ['tram'], every: 80, stops: [120] })),
    ],
    rails: [{ line: over, tracks: [-1.7, 1.7], posts: 9 }],
  });
road.update(1 / 60, seconds, false); // each frame; `true` once it is dark
```

**Gives back:** `ready` once they are drawn; `update`, once a frame, moves and draws them. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-today/life.js](../../examples/istanbul-today/life.js).

## Cars, buses or trams that drive along a road, a bridge or a quay of a map, without a street plan

`createLineTraffic` of `motion/towns/line-traffic.js`. Vehicles that go along lines of a map, one way each, and come again from its beginning: over a bridge, along a quay or a road seen from afar, a tram with its stops. No plan of streets, lanes or lights is asked for; `createStreetTrafficView` draws them as it does a town's traffic. Whoever goes along one line goes as the one ahead of him does, so none runs into another, and where all are is worked out from the time alone.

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

## Carts and wagons that roll along a road

`createVehicleTrains` of `rendering/vehicles/vehicle-train.js`. Vehicles that move: up to n of one kind, each drawn again from one set of instanced meshes, its wheels turning on their axles by the ground it has covered and its foremost axle turned to where it is drawn (a road's traffic, an army's train).

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createHouseKitMaterials, createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { createVehicleTrains } from 'roamwright/rendering/vehicles/vehicle-train.js';

const shapes = createUnitShapes(),
  houseKit = createHouseKit({ shapes }),
  { movingVehicle } = createProps({ houseKit, shapes, vnoise: createNoise(5).vnoise, hash: createHash(5) }),
  { kitInstanced } = createHouseKitMeshes({ materials: createHouseKitMaterials() });
const { makeVehicles } = createVehicleTrains({ kitNew: houseKit.kitNew, kitInstanced, movingVehicle }),
  train = makeVehicles(scene, 4, 'oxWagon', mulberry32(7)); // up to four of them
train.begin(); // each frame
train.vehicle(0, 0, 0, 0, 1.5 * seconds); // where one is, its turn, and the metres it has rolled
train.end();
```

**Gives back:** `makeVehicles(group, n, kind, R, options)`: up to n vehicles of a kind of `CARTS` or of the world's own into the group, `options` as `propVehicle` takes them. It gives `beasts`, where those that draw it stand, each `{ x, z }` in metres from its middle, `joint('pole', 'tip')`, where a joint of a part is, for `pointOnVehicle`, and what draws the vehicles in a frame: `begin()`, then for each `follow(placeAt, travel, casts)`, which lays it on its way (`layOnWay`) and returns how it lies, the same object each time, or `vehicle(x, y, z, yaw, travel, casts)` where it stands level, and `end()`. `travel` is the metres it has rolled, `casts: false` one outside the shadow's reach.

## Cliffs of layered rock cut into tiles, near and far

`createStrataTiles` of `geometry/land/strata-tiles.js`. Cuts cliffs of layered rock into square tiles at three levels of detail that pass into each other.

```js
import { createStrataField } from 'roamwright/geometry/land/strata-field.js';
import { createStrataTiles } from 'roamwright/geometry/land/strata-tiles.js';

const field = createStrataField({ seed: 7, cells: 8, spacing: 4 }), // its cliffs are planned from the land's heights
  tiles = createStrataTiles({ size: 32, ...field });
tiles.planRegion(); // on a worker, whose `regionPlan()` a page takes
tiles.tilesIn(0, 0); // those of a box, for `createStrataCliffs`
```

**Gives back:** `boxNow` and `boxArrays` build a box; `planRegion` and `takeRegion` a whole region on a worker; `tilesIn` lists what is there.

## Cliffs that are rock and not a stretched slope

`createCliffFaces` of `geometry/land/cliff-faces.js`. The cliffs of a tableland (`geometry/land/mountain-climate.js` `createTableland`) as rock. A land's mesh has a point every few metres, so a wall of a hundred metres stands on two or three of them: its rim is cut into teeth by the grid and its face is as smooth as a drum. Each cliff is given a mesh of its own here, laid along its rim: rows of points at the partings of its beds, a column every few metres. Hard beds stand out and soft ones step back under them, joints open into clefts that notch the rim, stretches have fallen out and lie as scree at the foot (`geometry/land/cliff-rock.js`), and the rim is worn round, each stretch by its own amount.

```js
import { createCliffFaces } from 'roamwright/geometry/land/cliff-faces.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

// a round mesa 120 m high and 400 m wide on a plain
const cliffs = createCliffFaces({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
const outline = Array.from({ length: 48 }, (_, i) => [200 * Math.cos((i * Math.PI) / 24), 200 * Math.sin((i * Math.PI) / 24)]);
const distance = (x, z) => 200 - Math.hypot(x, z);
const heights = Float32Array.from({ length: 101 * 101 }, (_, k) =>
  120 * Math.min(1, Math.max(0, 0.5 + distance((k % 101) * 6 - 300, Math.floor(k / 101) * 6 - 300) / 16)),
);
const sheet = { x0: -300, z0: -300, spacing: 6, stride: 101, heights };
const faces = cliffs.layFaces([{ outline, distance }], sheet);
cliffs.adopt(faces, sheet); // from now on cliffs.heightAt(x, z) is the rock's height
```

## Close-set houses along crooked lanes, without a gap and without two in one place

`planCloseRows` of `geometry/towns/close-rows.js`. Houses wall to wall along lanes that bend and climb, as an old town grew: each of its own breadth and depth, its front on the lane and square to it, none standing in another, on another lane or outside the town, with plots left empty where you say. What stands on each plot is the caller's: rows of `HOME_FIELDS`, `oldTownHouse`, a stall or a shed. Houses with gardens round them, in a village, are `standHousesAlong`.

```js
import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';

const lanes = [{ line: [[-60, 0], [-10, 8], [40, -4]], width: 3 }, { line: [[-10, 8], [-16, 60]], width: 2.5, stepped: true }];
const plots = planCloseRows({ lanes, empty: (x, z) => (z > 40 ? 0.5 : 0.1), seed: 7 });
const house = plots[0]; // { x, z, wide, deep, turn, lane, along, side }: the middle of its ground, its front towards its lane
```

**Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js).

## Country that runs on past my land, to the horizon

`createWildCountry` of `geometry/land/wild-country.js`. Country that goes on for ever: where woods stand and how lush the ground lies at any place, worked out from the place alone, with no grid laid out first. For the ground past a land's edge, which is seen for kilometres and never baked, and for a land whose every thread asks after its woods. The ground's shader draws the same country pixel by pixel from the same numbers (`rendering/land/wild-country-surface.js`), so the trees planted by this stand in the woods it paints. Woods gather in the hollows of the land's own swells and leave the crowns bare; a land with finished heights to read has `open-country.js`, which knows its slopes and streams too.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wild = createWildCountry({ noise: createNoise(7), look: { woods: 0.2 } }); // a fifth of it wooded
const { wood, lush } = wild.at(5200, -8100, {}); // anywhere, however far, with nothing laid out first
```

**Gives back:** `at` fills `out`: `wood`, 0 to 1, thinning at its ragged edge, and `lush`, -1 (parched) to 1; `bare` makes a place that much less a wood's (a steppe's edge). `least` and `look` are what the shader is made with.

## Cranes, gates, bridges or engines that work by themselves in a place of my own

`createMachines` of `rendering/machines/machines.js`. Machines that work by themselves where they stand: cranes, gates, bridges, lifts, engines of war, each by the hour, the wind or its own round (motion/machines/machine-work.js). All of one make are drawn together, each part of them once, so ten cranes cost the draws of one.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createMachines } from 'roamwright/rendering/machines/machines.js';

const works = createMachines({
  parent: scene,
  groundAt,
  machines: [
    { kind: 'jibCrane', x: 6, z: -4, options: { burden: { of: 'crate' } } },
    { kind: 'gate', x: 0, z: 12, works: state => void (state.open = state.hour > 7 ? 1 : 0) },
  ],
});
works.update(seconds, { hour: 9 }); // each frame
```

**Costs:** a draw for each part that moves and one for what stands still, however many machines of one make; more where a kit has several materials **Shown by:** [small-world-town.js](../../examples/small-world-town.js).

## Dragons or winged lizards far off in the sky

`createFlock` of `rendering/animals/flocks.js`. Flocks of winged things that are no birds, on wings of skin and seen from afar (dragons, winged lizards; birds are rendering/animals/bird-flock.js's): one instanced mesh a flock, the wings beaten in the vertex shader. Each beats while it climbs or holds its height and glides on held wings as it comes down, and banks into its turn as far as its speed round it asks.

```js
import { DRAKE, DRAKE_MANNER } from 'roamwright/geometry/animals/drake-build.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createFlock } from 'roamwright/rendering/animals/flocks.js';
import { limbedFlier } from 'roamwright/rendering/animals/limbed-flier.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const shape = atOnce(limbedFlier(DRAKE, { manner: DRAKE_MANNER, level: 3 })), // the engine's drake, seen from afar
  flock = createFlock({ count: 6, size: 2, look: { shape, beat: 0.8, soar: true }, time: { value: 0 }, lens: camera, random: mulberry32(3) });
scene.add(flock.mesh);
flock.update(0, 50, 0, 20, 4, seconds); // each frame: round what they fly, how wide, and how much they climb
```

**Gives back:** `mesh` to add to the scene, and what sends the flock on its way (`flockFlight`).

## Draw what a town's builders order from a worker: trees, pools, lamplight on walls, plants, masonry

`createSettlementOrders` of `rendering/towns/settlement-orders.js`. What the builders of a town order of the page. They may run in a worker, which has no materials and no meshes, so they hand back plain rows and arrays, and here each order is drawn: its trees in cells, its pools and lit panes, the lamplight on its walls, its plants, its carved pillars, its water, and whatever else is a mesh of the builders' own arrays.

```js
import { BoxGeometry, Group, Matrix4, MeshStandardMaterial, SphereGeometry } from 'three';
import { createSettlementOrders } from 'roamwright/rendering/towns/settlement-orders.js';

const leaf = new MeshStandardMaterial(),
  stand = createSettlementOrders({
    trees: { palms: { kind: 'palm', models: () => [{ near: new SphereGeometry(2), far: new BoxGeometry(3, 3, 3) }] } },
    treeMaterial: () => leaf,
  }),
  seen = []; // for updateNearGroups, once a frame
stand({ palms: new Float32Array(new Matrix4().makeTranslation(4, 0, 9).elements) }, { parent: new Group(), seen });
```

**Gives back:** Draws one order.

## Drystone walls laid over the fields, near and far

`createWallCells` of `geometry/towns/wall-cells.js`. Puts field walls into the world square by square, their stones near the eye and a plain ridge far off.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createWallCells } from 'roamwright/geometry/towns/wall-cells.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { cells, wall } = createWallCells({ ground: groundAt, random: mulberry32(5) });
wall([10, 10], [40, 10], 1.1); // from one place to another, a metre and a bit high
```

**Gives back:** `cells` by key; `batch(x, z)` the cell a place lies in, made on first use; `wall(a, b, height)` lays a wall from `a` to `b` (`[x, z]`) into the cell its middle lies in and returns its foot.

## Everything that stands about a camp, a market, a quay, a farm or a road, from one call

`createProps` of `geometry/props/props.js`. A world's props in one call: the furniture of camps, markets, streets, quays, farms, roads, graveyards and battlefields, bound to the world's unit shapes, noise, hash, sculptor and horse, and to the frame and palette of its house kit, so that every prop is built into the kit's builders like a house. Worker-safe: a worker's builders reach the same props. What turns, lifts or throws is a machine (geometry/machines/).

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const shapes = createUnitShapes(),
  { vnoise } = createNoise(5),
  houseKit = createHouseKit({ shapes }),
  props = createProps({ houseKit, shapes, vnoise, hash: createHash(5) });
props.haycock; // each builds into a house kit's builders: its own comment says what it takes
```

**Gives back:** The builders of `createTradeProps`, `createTentProps`, `createCampProps`, `createVehicleProps`, `createStreetProps`, `createHarbourProps`, `createDoorProps`, `createTombProps` and `createBattlefieldProps`, with `sheaf`, `haycock`, `sackLying` and `sackStanding`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [small-world-town.js](../../examples/small-world-town.js).

## Farms scattered over a country, each at the end of a track of its own

`planFarmsteads` of `geometry/towns/farmstead-plan.js`. Where the farmsteads of an open country stand, as plain numbers: of the sites its data gives, those that are dry, level and out of others' way, each turned to the nearest road with a grassy track from its gate down to it. A world lays the tracks with its roads, keeps its meadow off the yards and raises each yard (`planFarmyard`, farmyard-plan.js). Worker-safe.

```js
import { planFarmsteads } from 'roamwright/geometry/towns/farmstead-plan.js';

const roads = [{ w: 5, pts: [[-300, 0], [300, 0]] }];
const { farms, tracks } = planFarmsteads([{ x: 40, z: 90 }], { roads, ground: () => 4, wet: () => false });
console.log(farms[0].angle, tracks[0].pts); // it looks down to the road
```

**Gives back:** The yards, their fronts turned `angle` radians; the tracks to them, as roads; and the ground a meadow keeps off, as roads of no length.

## Find what holds a frame as it is built in a drawn world

`createWatchedRaise` of `runtime/loading/watched-raise.js`. Raises things in a world that is being drawn and tells of each that held a frame: it begins on a frame of its own, the frames drawn while it rises are watched, and the longest is told with its name when anyone would have seen it.

```js
import { createWatchedRaise } from 'roamwright/runtime/loading/watched-raise.js';

const raise = createWatchedRaise({ isDrawn: () => true, onHeld: (id, ms) => console.log(`${id} held a frame for ${ms} ms`) });
await raise('the mill', async () => {});
```

**Gives back:** Raises one.

## Furniture and small things on a stage, from a list, with what stops a visitor

`standThings` of `geometry/props/things-on-set.js`. Things stood on a set from rows of data, each on the ground under it, with what stops a visitor handed to the set: the furniture of a hawker's place, what lies about a yard. A set is any stage that knows its ground and holds a kit (`createSetFrame`, runtime/loading/lazy-sets.js); `raiseHouses` does the same for houses.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standThings } from 'roamwright/geometry/props/things-on-set.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const space = { ground: () => 0, group: null };
const set = createSetFrame({ space, origin: { x: 100, z: 40 }, createKit: houses.kitNew });
standThings(set, [
  { kind: 'marketShade' },
  { kind: 'table', x: 1.6, z: -0.5, stops: [0.8, 0.45], told: { wide: 1.5, wood: 0x614436 } },
  { kind: 'jug', x: 1.4, up: 0.76, z: -0.5 },
]);
console.log(set.solid); // for the colliders
```

**Gives back:** The joints of each one's parts, by their names.

## Geese or cranes flying over in a V

`createBirdSkeins` of `rendering/animals/bird-skeins.js`. Long-necked birds that pass over in arrowheads, high and far off: cranes, geese, swans on their way. Each is a handful of triangles, seen from below as from above, and all the skeins of a sky are one draw. (Birds that wheel or perch: `createBirdFlock`, `bird-flock.js`.)

```js
import * as THREE from 'three';
import { createBirdSkeins } from 'roamwright/rendering/animals/bird-skeins.js';

const { update } = createBirdSkeins({ parent: new THREE.Group(), skeins: [{ x: 0, y: 60, z: -200, count: 11 }] });
update(12.5); // each frame, the seconds that have passed
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## Grass and flowers about the walker, on ground told as data

`growGrass` of `rendering/plants/grass-about.js`. The grass of a world's natural ground, about whoever walks there: thick and green where it is damp, thin and strawy where it is dry, none where feet have worn it away, with flowers, stones and dead leaves among it. It bows in the wind, lies down where somebody treads and rises again. From the air the ground's own colour stands for it.

```js
import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';
import { growGrass } from 'roamwright/rendering/plants/grass-about.js';

const meadow = createNaturalCover({ country: 'meadow' });
const { update, tread } = growGrass({ parent: worldGroup, camera, cover: () => meadow, groundAt: land.groundAt });
update(seconds); // each frame
tread(2, -5, 0.3); // where somebody sets a foot
```

**Gives back:** `batch` tells what stands (`plant-batch.js`); `refresh`, once the cover or `clearAt` has changed; `follow` takes a level of `createWorldQuality`. **Ends:** `dispose()`. **Costs:** One draw; about a third of a millisecond where it stands thickest.

## Grass and small plants, or a crop, thick about the walker

`createTuftPatch` of `rendering/plants/plant-tuft-patch.js`. Small plants standing about the walker: grass and what grows in it, or a field's crop. The ground is a grid of cells, ring within ring (`SWARD_RINGS`), in each of which the caller's `place` stands a plant or none. The cells are filled and culled a tile at a time, so that what is behind the eye costs nothing, and all the tiles of a patch are one draw (`plant-batch.js`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createTuftPatch } from 'roamwright/rendering/plants/plant-tuft-patch.js';

const { tuftPatch } = createTuftPatch({
  camera,
  scene,
  currentSpace: () => 'land',
  density: () => 42,
  plants: ['grass'],
  plantGeometry: () => geometry,
  batchMaterial: () => material,
  hash: createHash(3),
});
const meadow = tuftPatch(() => 'land', groundAt, () => true); // a plant in every cell; the third says what stands where
meadow.update(); // each frame
```

**Gives back:** `tuftPatch(home, ground, place, rings)`, which returns a patch. **Shown by:** [from-map-meadow.js](../../examples/from-map-meadow.js).

## Grass on the lawns and in the woods of a square, a campus, a park or streets

`createLaidCover` of `geometry/ground/laid-cover.js`. What grows on a land laid out in areas (`layGround`): the turf of its lawns, beds and woods, told as `createNaturalCover` tells an open country's, so that the same grass stands on both (`growGrass`). An area of `grass` is mown turf of its own colour, thicker or thinner by its `wear`; it is never even, but has dry places, trodden ones and bald ones; and it keeps off the stones of its edge.

```js
import { createLaidCover } from 'roamwright/geometry/ground/laid-cover.js';

const lawn = { surface: 'grass', colour: 0x7f8649, wear: 0.4 },
  cover = createLaidCover({ laidAt: x => (x > 0 ? lawn : { surface: 'asphalt', colour: 0x515255 }) });
cover.at(5, 0, [])[3] < 0.3; // grass stands there
cover.at(-5, 0, [])[3]; // 1: none
```

**Gives back:** `at` writes `[dry, damp, stony, worn]`, `worn` 1 where nothing grows; `colorAt` the turf's tone there, sRGB, 0 to 255; `grass`, the sward that grows there.

## Grass over the open country of a world that has no fields there

`createOpenGrass` of `geometry/plants/open-grass.js`. The grass of an open country, cell by cell round the eye: from what its ground is like at a place it says which tuft stands there, how high, how dry and in what colour, and what else has its place among them: tide wrack on a shore, a wood's ferns, flowers, dead leaves where nothing grows. What a tuft patch asks (`rendering/plants/plant-tuft-patch.js`). Four to begin from: `OPEN_GRASS.meadow`; `OPEN_GRASS.steppe`, whose grass stands in thin bunches, cured to straw, and `OPEN_GRASS.bunches`, the same on ground as `createNaturalCover` tells it, green where it is damp; and `OPEN_GRASS.lawn`, mown short. Worker-safe, and nothing is allocated for a tuft.

```js
import { createOpenGrass } from 'roamwright/geometry/plants/open-grass.js';

const noise = (x, z, seed) => 0.5 + 0.5 * Math.sin(x * 12.9 + z * 78.2 + seed);
const tuftAt = createOpenGrass({
  noise,
  ground: () => 2,
  depth: () => -5, // metres of water: dry land
  coverAt: (x, z, out) => Object.assign(out, [0.1, 0.4, 0, 0]),
  colorAt: (x, z, out) => Object.assign(out, [90, 110, 60]),
});
const tuft = {};
if (tuftAt(3, 4, 0.7, 0.6, 8, 11, tuft, 0.36)) console.log(tuft.plant, tuft.tall);
```

**Gives back:** Writes the tuft of a cell at (x, z) into `tuft`, or gives back false where there is none: `chance` and `mix` its two draws in 0 to 1, (ix, iz) the cell, `cell` its size.

## Ground from a function that gives its height

`createHeightfieldMesh` of `geometry/land/heightfield.js`. Build, sample and refine regular terrain grids in local X/Z coordinates. Heights follow the triangles used to render the surface.

```js
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';

const land = createHeightfieldMesh({
  size: 400,
  heightAt: (x, z) => 6 * Math.sin(x / 40) * Math.cos(z / 50),
  colorAt: (x, y, z, up, out) => out.set(up > 0.9 ? 0x6b7f4b : 0x7c7970), // grass where it is level, rock where it is steep
});
scene.add(land);
```

**Gives back:** The ground, with vertex colours and `receiveShadow` set; sample it with `heightfieldSampler`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [scenes.js](../../examples/scenes.js).

## Ground many kilometres wide, fine underfoot and coarse far off

`terrainChunks` of `geometry/land/terrain-chunks.js`. Render a heightfield in chunks and change each chunk’s mesh resolution as the camera moves.

```js
import * as THREE from 'three';
import { LAND_CHANNELS, createLandSheet } from 'roamwright/geometry/land/land-sheet.js';
import { terrainChunks } from 'roamwright/geometry/land/terrain-chunks.js';

const land = createLandSheet({ x0: -640, z0: -640, spacing: 10, stride: 129, cells: 32, channels: LAND_CHANNELS }); // baked before
const update = terrainChunks(scene, land, material, { camera, createBatch: with_ => new THREE.BatchedMesh(64, 1e6, 2e6, with_) });
// each frame
update();
```

## How far any place lies from a town's wall or a lake's shore

`polyField` of `geometry/ground/outline-grid.js`. How far any place is from a closed outline on the ground (a city's wall, a lake's shore), worked out once on a grid and then read.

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

## Lamps, signs, bins and benches along a road, a path, an avenue or a campus

`furnishWays` of `geometry/towns/furnished-ways.js`. What stands along roads and paths, set out by rule: lamps every so many metres, bins, benches, signs that whoever drives by can read, twin lamps on the island between two carriageways. Each road names what it has; every thing stands behind the kerb, off crossings, junctions and whatever else a world keeps clear. The rows are told to `buildFitting` (street-fittings.js) or built by squares with `buildInSquares`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildInSquares, furnishWays } from 'roamwright/geometry/towns/furnished-ways.js';

const rows = furnishWays({
  ways: [{ line: [[0, 0], [200, 0]], width: 7, things: [
    { kind: 'roadLamp', every: 30, side: 1, back: 0.5 },
    { kind: 'roadSign', face: 'noParking', every: 70, side: 1, back: 0.5, looks: 'traffic' },
    { kind: 'bench', every: 45, side: -1, back: 2.4 },
  ] }],
  seed: 4,
});
const squares = buildInSquares(rows, { heightAt: () => 0 }); // each a `CityFaces`, for `cityMesh`
```

**Gives back:** Rows for `buildFitting`, without `y`. **Shown by:** [bilkent/furnished.js](../../examples/bilkent/furnished.js), [bilkent/standing.js](../../examples/bilkent/standing.js).

## Lanes that wind between huts or tents, and which way each door faces

`bentLanes` of `geometry/ground/bent-lanes.js`. Lanes that wind through a quarter nobody planned: families of them, each on its own bearing, as far apart as told and bent by slow waves. Asked at a place it says how far the nearest lane is and which way a door there looks out onto it.

```js
import { bentLanes } from 'roamwright/geometry/ground/bent-lanes.js';

const lanes = bentLanes([{ every: 23, half: 1.5, turn: 0.3, seed: 1.3 }, { every: 37, half: 1.4, turn: 1.87, seed: 4.1 }]);
lanes(12, -40); // null in a lane; else the bearing a house there faces, to the first family's nearest
```

**Gives back:** The turn of a door there, onto the first family's nearest; null in any of the lanes.

## Lanterns on poles along a quay, on a landing stage or round a market place

`planPoleLanterns` of `geometry/towns/pole-lanterns.js`. Lanterns on poles, where no wall is near to hang one on: along a quay, at the end of a landing stage, round a market. They are planned as the rows that `createWorld`'s `lamps` take, and stood as the engine's `poleLantern` under each light. Worker-safe.

```js
import { planPoleLanterns, standPoleLanterns } from 'roamwright/geometry/towns/pole-lanterns.js';

const lanterns = planPoleLanterns({ line: [[0, 0], [80, 0]], every: 20, back: 2, points: [[40, 12, Math.PI]] });
// the light: createWorld({ lamps: { list: lanterns, posts: false } }); and what it hangs on, in the world's `build`:
// standPoleLanterns(lanterns, siteAt, { groundAt });
```

**Gives back:** Where each flame is, `up` over the ground, and the way its arm reaches. **Costs:** some 200 triangles a lantern **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js).

## Long shadows of towers over a city seen from the air

`createCitySunShade` of `rendering/towns/city-sun-shade.js`. The shadows of a whole town of houses, for whoever looks at it from a roof or from the air: every house as a bare body in one picture from the sun, drawn anew only when the sun has moved on. The world's own shadow stays as it is and is the sharper one near the visitor.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createCitySunShade } from 'roamwright/rendering/towns/city-sun-shade.js';

const uniforms = cityUniforms(), // what the materials of that town share
  houses = [{ footprint: [[0, 0], [20, 0], [20, -20], [0, -20]], x: 10, z: -10, height: 90, use: 'office', age: 90, seed: 4 }],
  shade = createCitySunShade({ renderer, uniforms, houses });
shade.update(sky.env.lightDir); // once a frame, before the picture
```

**Gives back:** `update` tells whether it drew. **Ends:** `dispose()`.

## Loose stones and bushes on a slope, a pasture or waste ground

`strewGround` of `geometry/towns/strewn-ground.js`. What lies and grows wild on open ground about a town, a farm or a ruin: loose stones, many small and few large, brush by the patch, and what people have let fall there: straw, a sherd, a chip of wood. The ways across it and whatever else is told stay free. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { strewGround } from 'roamwright/geometry/towns/strewn-ground.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const kit = houses.kitNew();
strewGround(() => houses.site(kit, { seed: 2 }), {
  groundAt: (x, z) => x / 20,
  stones: { count: 40, size: [0.2, 1.4], area: [-40, -40, 40, 40] },
  litter: [{ thing: 'straw', count: 12, area: [-6, -6, 6, 6], words: { wide: 1.4 } }],
  brush: [{ at: [10, 5], wide: 20, deep: 12, grows: ['bramble', 'thistle'], count: 30, size: 0.8 }], // on a site that has `plant`
  but: (x, z) => Math.abs(z) < 3, // the road
});
```

**Costs:** some 350 triangles a stone **Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Many bodies that writhe, struggle or turn in their sleep, each in its own time

`stirringFigures` of `rendering/people/stirring-figures.js`. Many figures that stir where they are bound: the dead writhing in a gate, sleepers who turn, a host in chains. One body in two attitudes (posed-figure.js), and each of its copies goes from the one to the other and back in its own time. The graphics card mixes the two, so a hundred of them cost the script nothing in a frame.

```js
import { geometryOf, mulberry32, posedFigureGeometry } from 'roamwright';
import { stirringFigures } from 'roamwright/rendering/people/stirring-figures.js';

// a body of the page's `buildBody`, on bones by its `assembleFigure`, fixed in each of two attitudes
const look = { garb: 'skin', h: 1, w: 1, skin: 0x8a6a50, hair: 0x2a2018, hairStyle: 'short' },
  posed = attitude => {
    const built = buildBody(look, 7, 1);
    return posedFigureGeometry(assembleFigure(look, 'human', { ...built, geo: geometryOf(built.parts) }), attitude);
  };
const clock = { value: 0 }; // seconds; the world winds it on each frame
stirringFigures(scene, [posed({ arms: [-2.4, -2.2], legs: [-0.3, 0.1] }), posed({ arms: [-2.8, -1.7], legs: [-0.7, 0.2], shins: [0.8, 0.2], nod: -0.4 })], material, [{ at: matrix, tone: 0x3a2c20 }], { clock, random: mulberry32(5) });
```

## Many of one thing strewn about, in a ring or along a line, from one row of data

`strewnRows` of `geometry/props/strewn-rows.js`. Rows for `standThings` out of one line of data: so many of a thing strewn round a place, set in a ring or laid along a line, each turned and sized by its own chance. The same seed lays the same rows. What country grows and sheds by itself, built straight into a kit: `strewThings` of `strewn-things.js`. Worker-safe.

```js
import { strewnRows } from 'roamwright/geometry/props/strewn-rows.js';

// twenty skulls in a ring that look out, and graves over the slope beyond them
const rows = [
  ...strewnRows({ kind: 'skull', count: 20, from: 8, to: 10, even: true, faces: 'out', seed: 3 }),
  ...strewnRows({ kind: 'grassyGrave', count: 46, from: 11, to: 50, seed: 4, between: { long: [1.9, 2.5] }, among: { earth: [0x7c7a4a, 0x6e7046] } }),
];
```

**Gives back:** The rows, in the order of its kinds.

## Many riders on their mounts in one draw, seated, rising and getting down

`createMountedCompany` of `rendering/people/mounted-stances.js`. A company in the saddle, drawn as one: every rider of the same look, seated astride with his soles where the stirrups are, rising as the mount comes down, standing on a slope with one knee more bent than the other, and tucked for the leap off. Each stance is a figure fixed in it (posed-figure.js), and the draw goes from one to the next by how much of each it is told. The one rider the lens is close to may be a mesh of his own, finely made.

```js
import { createMountedCompany, SADDLE } from 'roamwright/rendering/people/mounted-stances.js';

export function ridersOf(buildBody, look) {
  const { mesh } = createMountedCompany({
    ...{ count: 12, look, seed: 3, buildBody, saddle: { ...SADDLE, hip: 1.1 } },
    seated: { bow: 0.3, arms: -0.6, fore: -0.5 },
    stances: [{ reach: [0.3, 0.3], bow: 0.1, arms: 0.1, fore: -0.7 }], // up in the stirrups
  });
  mesh.setMorphAt(0, { morphTargetInfluences: [0.5] }); // the first half risen
  return mesh; // its instances are set as any other's
}
```

**Gives back:** Neither is culled by its bounds; `close` is set by its own matrix.

## Many vehicles drawn at once, plainer the farther they are

`createVehicleFleet` of `rendering/vehicles/vehicle-fleet.js`. Draws a town's vehicles: every kind in five levels of detail, all of one material, each level of a kind in one draw; near by with panes one sees through and people in their seats. What stands and what drives is handed in each frame; nothing is made while it runs but those people, one a frame at the start.

```js
import { VEHICLE_KINDS } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createVehicleFleet } from 'roamwright/rendering/vehicles/vehicle-fleet.js';

const { saloon } = VEHICLE_KINDS,
  fleet = createVehicleFleet({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null), kinds: { saloon } });
fleet.begin(camera); // each frame
fleet.put('saloon', 4, 0, -10, 0, 0, { r: 0.5, g: 0.1, b: 0.1, metal: 0.4, roll: 0, steer: 0, lights: 0, signals: 0 });
fleet.end();
```

**Gives back:** `shapeOf` tells where a kind's axles and seats are. Each frame `begin`, then `put(name, x, y, z, yaw, pitch, look)` for each, then `end`. `look`: `{ r, g, b, metal, roll, steer, lights, signals, seed, crew, dive, lean }` as `createVehicleMaterial` reads them, the last four 0 if not said; `led: false` leaves the driver's seat empty. **Ends:** `dispose()`.

## Monkeys on a roof, a cliff or a ship

`createPrimateTroop` of `rendering/animals/primate-troop.js`. A troop of small apes that live where a place puts them, on a ledge, a roof or a ship's rail: each sits, scratches and looks about by itself, in a coat as fine as its distance asks.

```js
import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createPrimateTroop } from 'roamwright/rendering/animals/primate-troop.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const look = { breed: 'ape', h: 0.4 },
  [far, near] = atOnce(canineWork(look, 1)).map(geometryOf);
const troop = createPrimateTroop([[0, 2, 0, 0], [1.5, 2, 0.3, 1]], { look, skins: Promise.resolve([near, near, far]), material: creatureMaterial(), random: mulberry32(3) });
scene.add(troop.mesh);
troop.shift({ x: 0, z: 0 }, 0, camera.position); // each frame
```

**Gives back:** What is drawn of them, and what sets each in its place and lets it live. On a moving deck the eye and the spots share the hull's frame.

## Mountains and hills worn by rain and weather, with the roads and places on them left as built

`weatherLand` of `geometry/land/weathered-land.js`. What weather makes of a land's finished heights, all of it in one call: its mountains' flanks cut by their own water (`carved-flanks.js`), the rain's gullies and what it lays down at their feet (`erosion.js`), and the tops rounded (`worn-tops.js`). What people built is left: no mountain is cut near a kept place or a road, and the rain's wear is taken off the roads again.

```js
import { weatherLand } from 'roamwright/geometry/land/weathered-land.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const width = 65,
  heights = Float32Array.from({ length: width * width }, (_, k) => 120 * Math.sin((Math.PI * (k % width)) / 64)),
  wild = new Float32Array(width * width).fill(1); // how far each point may be worn, 0 to 1
weatherLand(heights, width, wild, { spacing: 8, noise: createNoise(7).vnoise, hash: createHash(7), random: mulberry32(7) });
```

**Gives back:** The same heights.

## Mountains with gullies, broken crests and scree at their foot

`carveFlanks` of `geometry/land/carved-flanks.js`. Cuts a range's smooth flanks as water and frost do, once its heights lie in a grid: gullies that gather downhill, ridges between them under a broken crest, strong beds left as ledges, broken rock heaped against the faces and washed out in fans at the foot. A wall that stood sheer is first laid back to what its rock bears. The weather rounds the crests and tops, weak rock more than strong, and no hollow is left without a way out for its water. `mask` keeps what must not move, a road or a town: nothing is changed where it is 0. Every figure stands in `CARVED_FLANKS`, in metres for mountains some hundreds of metres high, and `shape` replaces any: `weathers` says how sharp a crest may be, `springs` how far the gullies lie apart, `scree` what lies at the foot. Lower mountains want them smaller by as much. Worker-safe. It asks for a grid of a few metres between points.

```js
import { carveFlanks } from 'roamwright/geometry/land/carved-flanks.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const width = 129; // points a side, 8 m apart: here a bare cone 400 m high, cut in place
const heights = Float32Array.from({ length: width * width }, (_, k) => {
  return Math.max(0, 400 - 0.9 * 8 * Math.hypot((k % width) - 64, Math.floor(k / width) - 64));
});
const mask = new Float32Array(width * width).fill(1); // 0 where a road or a house stands
const { vnoise } = createNoise(42);
carveFlanks(heights, width, mask, { spacing: 8, noise: vnoise, hash: createHash(42) });
```

**Gives back:** How far each vertex is a flank that was cut, 0 to 1. **Costs:** A sheet of 1025 by 1025 points takes a second or two: make it in a worker.

## Old graves in the open: leaning headstones, sunken mounds, cairns

`openGraves` of `geometry/towns/open-graves.js`. A burial ground without a wall: graves scattered over a field or a slope as they were dug, near one another and none in another, all lying the same way, the old ones sunk and leaning, some without a stone any more. Its stones are told by weight, so that it is a churchyard, a field of the dead before a town of long ago, or a few cairns on a hill. `onGround` as all parts: each grave stands on the ground under it. A walled one, in rows, is `createTownCemetery`.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { openGraves } from 'roamwright/geometry/towns/open-graves.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 3 });
openGraves(into, { points: [[-20, -12], [18, -16], [24, 14], [-14, 10]], count: 60, turn: 0.6 }); // slabs at head and foot
openGraves(into, { aside: 60, count: 24, stones: { cross: 2, round: 3 }, foot: 0, mound: 0.3 }); // a churchyard
openGraves(into, { aside: -60, count: 9, stones: { none: 1 }, cairn: 1, apart: 3 }); // heaps of stones over the dead
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## One person as you want them, among many

`planPeople` of `motion/towns/people-rows.js`. People told one by one: a row of data says where somebody stands, where they walk and how they look, and becomes what a crowd system takes. Each is a crowd of one, in a uniform of their own, so that their colors are theirs and nobody else's, and a lower quality leaves them out last.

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

## People about a place in clothes of another time, told piece by piece

`dressedPeople` of `rendering/world/dressed-people.js`. The people of a small world in clothes a world tells itself, piece by piece: rows of looks (`TodayLook`, geometry/people/looks-today.js) with what they wear, what is on their heads and in their hands, of any time and any people. Their clothes are drawn by how they are sewn, and the few nearest the eye get a face of their own. It is given to a world as the maker of its crowds; the worker of that world does `todayJobs()` beside `worldJobs()`.

```js
import { CROWD_DYE } from 'roamwright/geometry/people/crowd-weld.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';

const looks = [
  { name: 'porter', does: ['walk', 'wait'], wears: [{ cut: 'hose', colour: 0x5a5148 }, { cut: 'tunic', colour: CROWD_DYE }], has: [['skullcap', 0x7d1f1b]] },
  { name: 'merchant', does: ['walk', 'talk'], wears: [{ cut: 'robe', colour: CROWD_DYE }], has: [['turban', 0xe4ddcc]] },
];
const people = { list: [{ x: 4, z: 7, look: 'merchant' }], createCrowds: dressedPeople({ looks }) }; // `people` of createWorld
```

**Gives back:** What `standWorldPeople` takes as `createCrowds`; its `looks` are those its rows may name, and `sendAhead(workers, kinds)` sends for the first of their bodies before there is a crowd. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js), [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## People about a place, without planning each

`standWorldPeople` of `rendering/world/world-people.js`. The people of a small world in one call: who is about, some told one by one (`planPeople`) and as many more as are asked for (`planRoadWalkers`), drawn and moved by the engine's crowds, their bodies made by workers so that the page goes on meanwhile.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { standWorldPeople } from 'roamwright/rendering/world/world-people.js';

const people = standWorldPeople({ parent: worldGroup, camera, renderer, spaces, groundAt, roads, homes, count: 20, workers });
await people.ready; // their bodies have come from the workers
people.update(1 / 60, sky.env.lightDir); // each frame
```

**Gives back:** `raised`, how much of them stands, for the title of the world; `ready` is kept once they stand, those near only as their own bodies come from the workers, the nearest first, and `whole` once all have: until `ready` `update` does nothing; by its hour of the day most of those along the roads go in at night, and those of the list stay. `follow` takes a level of `createWorldQuality`: the share of the people shown, and how far out they keep their detail.

## People in a building's rooms, and a match in its hall

`houseMovers` of `motion/towns/house-movers.js`. Everybody in one house, as movers: those its rows tell of, at its own seats and stations (`peopleIndoors`), and the games played in its halls (`createCourtGame`).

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

**Gives back:** Movers, each with `seen`, how far off it is drawn, and `inRooms`, that its rooms' lamps light them. **Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js).

## People in a room at night who are as well lit as the room

`crowdRoomLight` of `rendering/people/crowd-room-light.js`. The light of lit rooms on those of a crowd who are in them: a room's lamps are baked into its walls and furniture, and light nobody by themselves. Whoever is `inRoom` gets what they give in the middle of a room of today, much from above, a third of it from the side, little from below.

```js
import { crowdRoomLight } from 'roamwright/rendering/people/crowd-room-light.js';

const roomLight = crowdRoomLight(); // for `createCrowdSystem({ roomLight })`
roomLight.value.setRGB(1, 0.9, 0.76).multiplyScalar(0.96); // as bright as the lamps burn: `lightRooms` of a world's people, `lampLight` of a walk-in kit
```

**Gives back:** The uniform they share: the lamps' colour, as bright as they burn now; black, none.

## People in every room of a house without a row for each

`restOfHouse` of `motion/towns/rest-of-house.js`. Who is in the rooms of a house that no row of `peopleIndoors` tells of: by what each room is for, some in one and nobody in the next, the same each time. What rooms of one use may hold is dealt out among them: of a lesson, two who read, a lesson and nobody, half of the classrooms have a lesson.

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

## People meeting outside the doors of a school, theatre or office

`doorGroups` of `motion/towns/door-groups.js`. Small groups beside entrances. They come through their own door, leave the approach clear while they wait, talk or sit and go back in. Each door has its own hours and its own crowd, so distant ones need no steps. Give the doors of neighbouring houses together to keep groups clear of one another.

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

`createPlacePeople` of `motion/towns/place-people.js`. The people of a place that has a day of its own: a campus, a station, a hospital, a market. They come out of one door and go in at another, by the shortest way; they sit down where there is a seat, a step or a lawn, read, write, eat and talk there, get up and go on; they stand in a line where something is given out; and how many of them there are, and how many of those stay, goes by the hour: as it empties the place, some get up and all go in at the door nearest to them. Who goes together stays together. The same figures as `createOpenWalkers` moves, for the same crowds.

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

**Gives back:** `figures` for a crowd; `bodies` those before a door, for whatever opens it (`standWorldPremises`); `middle` and `reach` the ground they are on.

## People of a crowd who make way for one another and look up as one passes

`peopleNear` of `rendering/people/crowd-minding.js`. What the crowd updater keeps for people who mind one another: the record of the member at hand, with where they look, and the step that lays their sidestep and glance over their routine (motion/crowds/crowd-company.js); how they turn, and the ground they stand on.

```js
import { peopleNear } from 'roamwright/rendering/people/crowd-minding.js';

const near = peopleNear({
  eye: { x: 0, z: 0 },
  space: { id: 'world', ground: () => 0 },
  crowds: [{ list: [{ x: 3, z: 4, height: 1.7 }] }],
});
console.log(near.length); // who stands within 40 metres of a point
```

**Gives back:** Where their feet are, metres.

## People on foot in lanes without cars, over a square, before a sight, over the crossings of a real map

`createOpenWalkers` of `motion/towns/open-walkers.js`. People on foot by the lines of a map, where no cars drive and where some do: in lanes from house to house, up stairs, over squares. They go along the lines of a map from one meeting of ways to the next, each on a line of their own, alone or with a friend; they stop before shops, sit on benches and at tables, stand in knots and talk, and where there is something to see they come to a stand, look up at it and take a picture. Where a way crosses a road they wait at the kerb for their light and for who drives, as `streets` tells (`footWays`, geometry/towns/foot-ways.js, gives such ways). The same figures as `createStreetWalkers` moves, for the same crowd (`createStreetLife`'s `walkers`).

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

## People to walk along the pavements of a real map and to cross where it says so

`footWays` of `geometry/towns/foot-ways.js`. Where one goes on foot in a real town, worked out from the kerbs on its map: a way round every block, along its pavement, and the crossings that join them over the roadways. `createOpenWalkers` (motion/towns/open-walkers.js) sets people on them; a world adds lines of its own over its squares. Worker-safe.

```js
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';
import { footWays, mapCrossings } from 'roamwright/geometry/towns/foot-ways.js';

const crossings = [[[6, -4], [6, 4]]]; // from kerb to kerb
const plan = planStreets({ lines: [{ kind: 'street', points: [[-60, 0], [60, 0]] }, { kind: 'street', points: [[0, -60], [0, 60]] }] });
const ids = mapCrossings(plan, crossings); // the traffic stops where the map says that people cross
const ways = footWays({ blocks: [[[5, 5], [5, 40], [40, 40], [40, 5]], [[5, -40], [5, -5], [40, -5], [40, -40]]], crossings, ids });
ways.filter(({ crosses }) => crosses !== undefined).length; // 1
```

**Gives back:** For `createOpenWalkers`. **Shown by:** [times-square/streets.js](../../examples/times-square/streets.js).

## People walking up and down a street, thick along its market, and buyers standing at the stalls

`streetCrowd` of `motion/crowds/street-crowd.js`. Who is in a street: people going both ways along it, thicker over some stretches than over others, and those who stand at the stalls on either side.

```js
import { mulberry32 } from 'roamwright';
import { campWalker } from 'roamwright/geometry/towns/camp-primitives.js';
import { streetCrowd } from 'roamwright/motion/crowds/street-crowd.js';

const folk = streetCrowd({
  ...{ from: [0, 0], to: [120, 0], wide: 9, walker: campWalker, random: mulberry32(3) },
  spans: [[0, 40, 6], [40, 90, 2], [90, 120, 6]], // a walker for every 6 m, and one for every 2 along the market
  stands: [{ from: 40, to: 90, every: 3, out: [2.4, 3.6] }],
});
```

**Gives back:** What `walker` made, the walkers of all the spans first.

## People, souls or spirits shut up in a jewel, a sphere, a bubble or a phial

`crowdedOrb` of `rendering/people/crowded-orb.js`. A hollow ball of clear stone packed with figures who writhe in it, so close that none can get away: prisoners in a jewel, souls in a phial, a drowned host in a drop of water. From outside one looks through its skin at those who press against it; from inside its wall shuts out all else. The figures are one draw, and the skin two.

```js
import * as THREE from 'three';
import { crowdedOrb } from 'roamwright/rendering/people/crowded-orb.js';
import { createLitRimStone } from 'roamwright/rendering/materials/lit-rim-stone.js';

const atRest = new THREE.CapsuleGeometry(0.25, 1.3, 4, 8), // one body in two attitudes, as for the stirring figures
  strained = atRest.clone().rotateX(0.6);
const orb = crowdedOrb(scene, {
  at: [0, 30, 0],
  radius: 18,
  attitudes: [atRest, strained],
  material: createLitRimStone(),
  skin: createLitRimStone({ opacity: 0.4 }),
  wall: 0x184830,
  clock: { value: 0 }, // seconds, wound on by the world
});
```

**Gives back:** `dispose` leaves the materials given to their owner. **Ends:** `dispose()`.

## Piers along a city's river

`fingerPiers` of `geometry/towns/finger-piers.js`. The piers of a port that has grown into a city: one beside another out from a shore, some with a long shed, some bare, some laid out as gardens. Descriptions of houses for `buildPlainHouse` and `createCityHorizon`. Worker-safe.

```js
import { fingerPiers } from 'roamwright/geometry/towns/finger-piers.js';

const piers = fingerPiers({ shore: [[-1560, 0], [-1350, -390], [-760, -1500]], seed: 3, long: [150, 280] });
piers[0].footprint; // four corners, the first side along the shore
```

**Gives back:** The decks, and the sheds on them. **Shown by:** [times-square/horizon.js](../../examples/times-square/horizon.js).

## Pigeons in a square that fly up when somebody walks through them

`createStandingFlocks` of `rendering/animals/standing-flocks.js`. Birds that stand about where people leave crumbs, pigeons in a square or sparrows by the tables: each flock pecks round its place until someone comes too near, goes up all together, turns once or twice over the roofs' foot and comes down again. By night most of them are at roost.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createStandingFlocks } from 'roamwright/rendering/animals/standing-flocks.js';

const flocks = createStandingFlocks([{ x: 4, z: 12, count: 24, reach: 5 }], { heightAt: () => 0, lens: camera, random: mulberry32(7) });
scene.add(flocks.group);
flocks.update(1 / 60, 1); // each frame: its seconds, and how much of a day it is
```

**Gives back:** `update` once a frame: its seconds, and `day`, 0 by night to 1.

## Roads far off with traffic on them, by day and at night

`planFarTraffic` of `geometry/towns/far-traffic.js`. The traffic on the roads of a far country: roads joined end to end into long ways, and vehicles spread over them, each with its way, its place and its pace. Where each is at a moment the shader works out (`createFarTraffic`, rendering/towns/far-traffic.js), so that thousands drive without a line of script a frame. Worker-safe.

```js
import { planFarTraffic } from 'roamwright/geometry/towns/far-traffic.js';

const { ways, cars } = planFarTraffic({ roads: [{ width: 11, cars: 20, lines: [[[700, 0], [3000, 200]]] }], heightAt: () => 0 });
cars.length / 4; // 46 vehicles
```

**Gives back:** `ways`: `count` rows of `WAY_POINTS` points evenly along each, `x, y, z` and the way's length, metres. For each vehicle its row, its place on it (0 to 1), its speed in metres a second, under 0 against the way, and how far right of the middle it keeps; and its colour, with 255 for a large one.

## Rock faces on the steep walls of a land's mesas, with its roads and rivers left as they run

`createLandCliffs` of `geometry/land/land-cliffs.js`. The cliffs of a land's benches, and of the mesas in its dry basin, as rock: which walls are too steep for the points of its sheet, and where each of them is given a face (`cliff-faces.js`). What people cut or built keeps its ground: no rim is worked where a road climbs the wall or a river falls over it, a wall's foot is left where a road runs along it, and so is every wall the land names.

```js
import { createLandCliffs } from 'roamwright/geometry/land/land-cliffs.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const cliffs = createLandCliffs({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
cliffs.has({ benches: [{ lip: 4 }] }); // true: a wall 8 m through is steeper than a sheet can show
```

**Gives back:** `has` says whether a land (its `benches`, and a `desert`) has cliffs that are given faces. `layFaces` lays them over its baked sheet: `land` its data (`benches`, `roads`, `rivers`, and `keptWalls`, the places whose walls keep the land's own ground, each [x, z, metres round it, metres over the wall's foot, or none for the whole of it]), `worn` the metres weather has worn the rims (`land-benches.js`); the faces survive structured cloning. `laying` notes that a land's faces are being laid, `adopted` settling once they are, and `standOn` then stands copies of models (`matrices`, sixteen numbers each) on them.

## Rocks and buildings that nobody flies into, for as long as their space stands

`markSolid` of `rendering/towns/standing-solids.js`. What nobody flies into in the spaces of a world: its great rocks and its buildings, each kept in the registry of solids (`motion/solids/keep-out.js`) for as long as its space stands. A rock is taken as filled, by distances baked from its mesh (`motion/solids/solid-field.js`); a building stops a flyer with its own drawn faces (`motion/solids/solid-shell.js`), so its doors, gates and courts are open. Walkers have their own walls and floors on all of them.

```js
import * as THREE from 'three';
import { createKeepOut } from 'roamwright/motion/solids/keep-out.js';
import { createStandingSolids, markSolid } from 'roamwright/rendering/towns/standing-solids.js';

const wall = markSolid(new THREE.Mesh(geometry, material));
scene.add(wall);
const { keepOutOfMarked, release } = createStandingSolids({ solids: createKeepOut(), isIn: space => space === 'vale' });
keepOutOfMarked('vale', scene);
release('vale'); // when its space goes
```

**Gives back:** The same.

## Rowers and passengers in the small boats of a harbour

`boatCrew` of `rendering/people/boat-crew.js`. Those who sit in a small boat, as one set of arrays in her own frame, worker-safe: men at her oars, passengers on her thwarts. A moored fleet carries them on every boat of a kind with no more work a frame (`createMooredFleet`, `aboard`). A man whose stroke is to be seen from beside him is `createRower`.

```js
import { boatCrew } from 'roamwright/rendering/people/boat-crew.js';
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';

const crew = boatCrew({
  ship: SHIP_PRESETS.waterSkiff,
  people: [
    { thwart: 1, does: 'rowing', look: { h: 1, w: 1, skin: 0xc99a7b, hair: 0x211914, wears: [{ cut: 'tunic', colour: 0x9c8f78 }] } },
    { thwart: 3, does: 'seated', looksAft: false, look: { h: 1, w: 1, skin: 0xd6a784, hair: 0x2d2420, garb: 'robe', c1: 0x69352c, c2: 0x2b2520 } },
  ],
});
crew.near; // some 3,000 triangles each; crew.far, forty
```

**Gives back:** Arrays for `geometryOf`, in the boat's frame, her bow to -z, with the colours at their corners. **Shown by:** [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js).

## Rows of trees, a belt of wood, a hedge or a rough verge along a road, a drive or a path

`plantWays` of `geometry/plants/planted-ways.js`. What a road or a walk is planted with, set out by rule: rows of trees at a gardener's distance, deep belts of many kinds behind them, hedges, shrubs and unmown grass along the kerb. A row keeps to one kind for as long as it was planted at one time (`run`), a gap stands where a tree died, and no two trunks come nearer than either needs. It says only what stands where: `standPlaceTrees` (`rendering/plants/place-trees.js`) stands the trees, `createPlantBeds` (`rendering/plants/plant-beds.js`) the rest. Worker-safe.

```js
import { plantWays } from 'roamwright/geometry/plants/planted-ways.js';

const plants = plantWays({
  ways: [{ line: [[0, 0], [160, 0]], width: 7, plants: [
    { kinds: ['lime', 'ash'], every: 6, run: 60, back: 3.4 }, // a row on either side
    { kinds: ['blackPine', 'cedar', 'poplar'], every: 5, back: 9, deep: 14, side: 1, loose: 0.8 }, // a belt behind it
    { kinds: ['clipped'], every: 1, back: 2.2, side: -1, isHedge: true, needs: 0.4 },
  ] }],
  seed: 5,
});
plants[0]; // { x, z, kind: 'lime', size, turn }
```

**Gives back:** `turn` about the vertical, for a hedge that of the way. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js).

## Seas, lakes, rivers and harbours that mirror what stands over them

`createMirroredWaters` of `rendering/mirrors/mirrored-waters.js`. The waters a planar reflection is offered, of a whole land or of a single coast: how each is sampled (`planar-water-bodies.js`), from how far and how high its reflection still counts, and what it is weighed by against the others in view. Hand it the reflection's own `registerWater`; from then on the mirror belongs, frame by frame, to the water that fills most of the view.

```js
import { createMirroredWaters } from 'roamwright/rendering/mirrors/mirrored-waters.js';
import { createPlanarReflection } from 'roamwright/rendering/mirrors/planar-reflection.js';

const { registerWater } = createPlanarReflection({ camera, renderer, scene, drawnSize }),
  mirrored = createMirroredWaters({ registerWater, materials: () => [water.material] });
mirrored.openWater({ id: 'bay', space: 'coast', level: 0, uniforms: water.material.uniforms, minX: -900, maxX: 900, minZ: 0, maxZ: 1400, groundAt });
```

**Gives back:** `landWaters` offers all of the land's, once it is baked: its `sea` level, and the uniforms of its `open` water and of its `streams`. `openWater` offers one water by itself, a coast, a harbour or a flood: `id`, the `space` it lies in, `level` in metres where it is sampled, `levelNow` its level now for one that rises, `stands` whether it stands at all now, its `uniforms`, more `materials` of its own, `minX`, `maxX`, `minZ` and `maxZ` where it is looked for, a point every `step` metres, where `groundAt` lies under it, and none further than `maxCellDistance` metres from the eye (0 for no limit).

## Sheaves standing in rows on reaped fields, or the trees of a planted grove

`createFieldOrchard` of `geometry/plants/field-rows.js`. What stands in rows on the parcels of worked fields (`irrigated-fields.js`), square of ground by square: the stooks of a reaped parcel down the lanes of its strip, and the trees of an orchard or a date grove, one to each square of its rows. The parcels bend with the land, and the rows with them.

```js
import { createIrrigatedFields } from 'roamwright/geometry/plants/irrigated-fields.js';
import { createFieldOrchard } from 'roamwright/geometry/plants/field-rows.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const fields = createIrrigatedFields({ noise: createNoise(7).vnoise, hash: createHash(7) }),
  parcelAt = (x, z) => fields.fieldsAt(x, z, [], Infinity, true),
  plantOrchards = createFieldOrchard({ fields, parcelAt, isPlanted: parcel => parcel.use === 'grove' }),
  palms = [];
plantOrchards([9000, 9200, 9000, 9200], mulberry32(3), (kind, x, z, size) => palms.push([x, z, size]));
```

**Gives back:** Plants those that stand in the square [x0, x1, z0, z1).

## Ships at their berths, told by a world's builders one by one

`createMoorings` of `motion/ships/moorings.js`. The vessels moored by a world's builders, waiting to be raised as one fleet (rendering/ships/moored-fleet.js). It needs no page, so a worker's pass can note its berths and the page moor them after: a ship goes from one to the other by the name of her kind.

```js
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createMoorings } from 'roamwright/motion/ships/moorings.js';

const { moor, moored } = createMoorings();
moor(SHIP_PRESETS.cog, 4, 0, -2, 0, 14, mulberry32(5)); // fourteen metres long, her bow to +z
moored; // for `createMooredFleet`, which raises them all
```

**Gives back:** moor(ship, x, y, z, ry, len, R, out) moors a vessel at (x, y, z), `ship` the name of her kind or her row (`Ship`, geometry/ships/ship-kinds.js; those of one name, or of one row, are drawn together, and `moored` has them under the name wherever the row is a kind's), her bow to `ry` as a prop's front (+z turned by ry), `len` metres long; a fishing boat is given `out`, the way from her berth to open water ([x, z], a metre long), to put out by day. It gives back her berth, which carries scaled hull dimensions (`len`, `beam`, `draught`, `weight`, `freeboard`, `underway`) so the fleet's motion rule scales naturally by hull size without reading mesh shape. noteMoorings() notes the vessels moored from then on, in place of mooring them, until the function it gives back is called: that returns the list, which can be sent to a page for its moorAll(list).

## Still pools lying about on ice, rock or mud

`createOpenPools` of `rendering/water/open-pools.js`. Pools that lie in the open and only mirror the sky: melt on an ice field, rain on a flat rock, brine on a salt pan. Each has a ragged outline of its own and thins out to nothing at its edge, so that it lies in the ground and not on it. All of them are one draw.

```js
import * as THREE from 'three';
import { createOpenPools } from 'roamwright/rendering/water/open-pools.js';

createOpenPools({ parent: new THREE.Group(), pools: [{ x: 0, y: 0.05, z: -12, wide: 14, deep: 9 }], sky: 0x8a96a0, depth: 0x4a5a64 });
```

## Street lamps at night, whose light falls on what is about them

`standWorldLamps` of `rendering/world/world-lamps.js`. The street lamps of a small world: posts along its roads, or where its author wants them, that are lit at dusk and light the ground, the houses and the people about them. Their light lies in one small picture of the ground that all these read, so ten lamps cost what one does.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { standWorldLamps } from 'roamwright/rendering/world/world-lamps.js';

const lamps = standWorldLamps({ parent: worldGroup, camera, renderer, roads, groundAt, homes });
lamps.shineOn(worldGroup); // once all stands there, before it is first drawn
lamps.update(1 / 60, 1 - sky.env.day); // each frame
// the light alone, for lanterns that hang on the houses (`planDoorLanterns`)
standWorldLamps({ parent: worldGroup, camera, renderer, groundAt, list: [{ x: 4, z: 2, up: 2 }], posts: false, reach: 8, light: 2.5 });
```

**Gives back:** `lamps`: where the flames are; `outlines`: the posts, for `addHouses`; `under` lets a material take their light before it is first drawn, and `shineOn` all lit materials below an object; `update` is told how dark it is, 0 by day to 1. **Ends:** `dispose()`. **Costs:** three draws and the points of light, however many lamps; one read of a texture for each point of a lit surface

## Streets with kerbs, gutters and pavements, sett lanes, stepped lanes and a banded square laid along their lines

`pavedWays` of `geometry/ground/paved-ways.js`. Streets, lanes and squares as they are paved: a carriageway laid along every bend, gutters at its sides or down its middle, kerbs and pavements beside it, stairs where a street climbs in steps, and bands of another stone that ring a square's middle and run out from it. Rows for `layGround`. Worker-safe.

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

## Students in the rooms of a building, people in an office, a waiting room, a canteen

`peopleIndoors` of `motion/towns/people-indoors.js`. The people of a house told by a plan (geometry/premises/building-plan.js): who sits in which room, at what, and at which hours, and who goes along its corridors. From rows of data it finds the seats in the rooms' own furniture, the ways from door to door and the doors and stairs people come by, one storey after another, for `createPlacePeople`.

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
];
const storeys = peopleIndoors(building, rows, { seed: 3 }).map(options => createPlacePeople(options));
```

**Gives back:** One for each storey with people.

## The ball of a match somebody watches

`createGameBall` of `rendering/people/game-ball.js`. The ball of a game (`createCourtGame`), drawn: it is where the players have it, turns as it flies, and is put away while nobody plays.

```js
import { MeshStandardMaterial } from 'three';
import { createCourtGame } from 'roamwright/motion/towns/court-game.js';
import { createGameBall } from 'roamwright/rendering/people/game-ball.js';

const game = createCourtGame({ court: { x: 0, z: 0 } }), // one of the `movers` of a world's people
  ball = createGameBall(scene, new MeshStandardMaterial({ vertexColors: true })); // in a house its kit's `inside.cloth`
onFrame(seconds => ball.follow([game], seconds));
```

**Gives back:** `mesh`, `follow`, `dispose`. **Ends:** `dispose()`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## The bodies of my people and beasts made on a worker, not in a frame

`crowdJobs` of `geometry/people/crowd-jobs.js`. The bodies of a world's people and beasts made on a worker: some tenths of a second to a look, which no frame has.

```js
import { riderHorseWork } from 'roamwright/geometry/animals/animal-horse-body.js';
import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
import { crowdJobs } from 'roamwright/geometry/people/crowd-jobs.js';

// people alone need no options; here with beasts of the world's own, and a horse under whoever rides one
const jobs = crowdJobs({
  beasts: { hound: look => canineWork(look) },
  beside: { horse: look => look.horse && riderHorseWork(look) },
});
// in the worker: attachWorker({ port: self, jobs }); (runtime/workers/worker.js)
```

**Gives back:** The jobs by name, for `attachWorker`: each gives its arrays, a promise of them, or work in steps.

## The city beyond a quarter: a skyline of towers on a grid, with the known ones in their places

`planSkyline` of `geometry/towns/skyline.js`. The city round a quarter, seen over its roofs and at the end of its streets: blocks of towers on a grid, turned as the city's is, thinner the farther out they lie, with the known towers of its skyline each in its place. The houses are descriptions for `buildHouse`, which `createCityQuarterView` draws in their plainest form as its `beyond`. (`skylineHouses` in `city-skyline.js` is for a quarter with a quay: rows on the far bank.) Worker-safe.

```js
import { planSkyline } from 'roamwright/geometry/towns/skyline.js';

// a dense grid of towers, with one far above the others
const beyond = planSkyline({ seed: 4, turn: 0.5, block: [240, 60], streets: [28, 20], reach: 900, inner: 300, towers: [{ x: 380, z: -930, height: 470, wide: 30 }] });
// a low old city of small blocks, one house in twenty a tower
planSkyline({ seed: 4, block: [70, 45], streets: [12, 10], reach: 500, inner: 150, heights: [9, 22], tall: { share: 0.05, heights: [50, 80] } });
// only the known towers, over a plain
planSkyline({ reach: 0, towers: [{ x: -900, z: 200, height: 250, wide: 45, age: 8 }] });
```

**Gives back:** The houses, the known towers first. **Shown by:** [times-square/horizon.js](../../examples/times-square/horizon.js), [times-square/towers.js](../../examples/times-square/towers.js).

## The coast of a land from a few points set down by hand

`createCoast` of `geometry/land/coastline.js`. A coast from a few hand-placed points. A land's outline drawn by hand is a polygon: straight for a kilometre, then a corner. `createCoast` answers the signed distance to the shore that nature would have made of it: corners worn round, headlands where the rock is hard and curved bays between them, small coves in rocky shores and long gentle lines on low sandy ones, skerries off the points, sand spits along the beaches, and a widened mouth with its bars where a river comes out.

```js
import { createCoast } from 'roamwright/geometry/land/coastline.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const coast = createCoast({
  noise: createNoise(7),
  outlines: [
    [
      [-900, -900],
      [900, -900],
      [900, 900],
      [-900, 900],
    ],
  ],
  area: { x0: -1500, z0: -1500, size: 3000 },
});
coast.distanceAt(0, 0); // metres from the shore, more than nought on land
```

**Gives back:** `distanceAt`: metres inland of the shore (negative out to sea); `rockAt`: how rocky the shore is there, 0 to 1; `drawnAt`: the distance to the outline as it was drawn.

## The colours and covers of a land's ground from its data: meadow, desert, woods, scree, snow

`createLandPainter` of `geometry/land/land-painter.js`. The ground of a land painted from its data: what grows and lies on each point of its sheet and in which colour, worked out from what the land's height function noted of the place (`land-site.js`). A land says which climate it has and where its woods, meadows, wastes, storm sand, screes, glaciers and snow lie; two painters take it from there, one for a dry land and one for a green one, and a third lays bare rock, scree and old snow by the slope once the heights are finished. The covers are the ones `createSheetGround` (`rendering/land/sheet-ground.js`) draws. Plain arithmetic, the same on a page and in a worker.

```js
import { createLandPainter } from 'roamwright/geometry/land/land-painter.js';
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const site = createLandSite();
const painter = createLandPainter({ noise: createNoise(7), site });
painter.layOut({ climate: 'temperate', waterLevel: 0, forests: [{ x: 0, z: 0, rx: 300, rz: 200 }] });

const sheet = { colors: new Uint8Array(3), cover: new Uint8Array(4) };
site.shore = 900; // metres inland
painter.paint(sheet, 0, 40, 20, 12, 1); // point 0, at (40, 20), 12 m up, clear of the water: a wood's floor
```

**Gives back:** `layOut` takes a land; `paint(sheet, k, x, z, height, land)` writes the colour and cover of point k, `land` 0 at the water's edge to 1 clear of it; `slope` is `createLand`'s; `townCover` the cover's town channel of the place in the record. The others say how far a place lies in the land's waste, blown sand, town grass, woods, or in zones of one's own (`growthCover(zones, x, z)`).

## The corridors, halls and stairs of a school of art hung with work, with no long bare wall in the house

`artSchoolDressing` of `geometry/premises/art-school-dressing.js`. The rules by which a school of art, design or architecture is dressed (`dressRoom`): what every house of today has, and along its corridors, in its halls and on its stairs the work of its students, pinned up, framed, on plinths; lockers and benches between; and no long wall left bare in any room.

```js
import { artSchoolDressing, underStairs } from 'roamwright/geometry/premises/art-school-dressing.js';

const style = { dressing: artSchoolDressing({ texts: ['Life drawing\nTuesday 18.00\nstudio 214'] }) }; // of a building's plan
const stairs = { things: underStairs([4.2, 6.5]) }; // of the ground floor's words for the room of its stairs
```

**Shown by:** [bilkent/buildings/fa.js](../../examples/bilkent/buildings/fa.js), [bilkent/buildings/fd.js](../../examples/bilkent/buildings/fd.js).

## The corridors, stair houses and lecture halls of a school or a university, hung and furnished as those of a house in use

`schoolDressing` of `geometry/premises/school-dressing.js`. The small things of a house where people learn: what `DRESSINGS.today` gives every room, and with it what a school or a university has in its corridors, its stair houses and its lecture halls: notice boards, benches of three seats, pictures, timetables beside the doors, posters, plants, showcases with what is taught there, padded walls round a hall's rows, and here and there a bag, a cup or a coat that somebody has left. A house tells its own words and things; how thickly all this hangs is the same everywhere.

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

**Gives back:** For a house's `style.dressing`. **Shown by:** [bilkent/dress.js](../../examples/bilkent/dress.js).

## The country round a land running on to the horizon as the land's own ground does

`createLandPastEdge` of `geometry/land/land-past-edge.js`. The country past the edge of a land, kept while the land is (`land-edge.js`): the land's own height function goes on past its sheet, so its coasts, ranges and rivers run out as they ran within it. The grid is laid out before the land's heights are worn, by a worker or here, and joined to the finished sheet when it is first asked for. Where the land has a further sheet of its own (`sheetBeyond`), the grid lies just under its rim and well under the rest of it.

```js
import { createLandPastEdge } from 'roamwright/geometry/land/land-past-edge.js';

const groundAt = (x, z) => 20 + 15 * Math.sin(x / 700) * Math.cos(z / 900),
  sheet = { id: 'home', x0: 0, z0: 0, size: 2048, spacing: 8 },
  past = createLandPastEdge({
    sheet,
    sea: () => 0,
    groundAt,
    shoreAt: () => 900,
    sheetHeightAt: groundAt,
    toneAt: here => Object.assign(here, { colors: [120, 130, 80], cover: [0, 90, 0, 0] }),
  });
past.heightAt(-300, 500); // the ground 300 m past the western edge
```

**Gives back:** `layOut` makes the grid of the land laid out, plain data with its `tones` for the ground's shader (`aEdgeTone`, `aEdgeCover`), on a page or in a worker; `take` has one that a worker made taken for the land `id`. `grid` is the grid joined to the finished sheet, laid out here where none was taken, and `heightAt` its ground, NaN within the land's sheet and off the grid.

## The country round my land as the map has it, in the colours of its woods, fields and towns

`layFarLand` of `rendering/land/far-land.js`. The land round a world's own ground, out to its horizon, where its heights are known: one broad mesh in the colours of what grows there, a zone at a time (a city's trodden earth, a park, scrub with fields), sunk a little under the near ground so that the two never shimmer.

```js
import { layFarLand } from 'roamwright/rendering/land/far-land.js';

layFarLand({
  parent: worldGroup,
  heightAt: (x, z) => 20 * Math.sin(x / 700),
  size: 6000,
  near: 400,
  tones: { open: [0.27, 0.24, 0.125], grown: [0.12, 0.15, 0.065], every: 170, fields: [90, 130] },
  zones: [{ points: [[500, 500], [1500, 500], [1000, 1500]], open: [0.27, 0.22, 0.15], grown: [0.15, 0.17, 0.07], every: 55, octaves: 1 }],
});
```

**Shown by:** [istanbul-1580/ground.js](../../examples/istanbul-1580/ground.js).

## The deep of the sea, a void or a dream with nothing in it to stand on

`createEmptyDark` of `rendering/effects/empty-dark.js`. A place with no ground, no sky and no walls: the deep of a sea, a void, a dream. A dark that closes round it on every side, and a scatter of drifting motes in it, by which one sees that one moves.

```js
import { Scene } from 'three';
import { createEmptyDark } from 'roamwright/rendering/effects/empty-dark.js';

const scene = new Scene();
const deep = createEmptyDark({ reach: 80, color: 0x04121e, motes: { count: 3400, wide: 23, high: [-12, 22], color: 0x68bbca }, pointScale: { value: 800 }, parent: scene });
deep.motes.rotation.y = 0.1; // they drift as the world says
```

**Gives back:** `dark`, `motes`, `dispose`. **Ends:** `dispose()`.

## The doors, seats and queues reachable on a network of footpaths

`layPlaces` of `motion/towns/place-layout.js`. Where the people of a place can go on foot. Keeps the largest connected set of ways and fits the doors, seats and queues to it.

```js
import { layPlaces } from 'roamwright/motion/towns/place-layout.js';

const layout = layPlaces({
  ways: [{ line: [[0, 0], [10, 0]] }],
  doors: [{ x: 0, z: 0 }, { x: 10, z: 0 }],
  heightAt: () => 0,
});
```

**Gives back:** The routes and their destinations, the middle of the place and how far it reaches.

## The edge of a river or a harbour of today: its wall, its railing or its bollards and tyres

`buildEmbankment` of `geometry/towns/city-embankment.js`. The wall of a river or a dock through a town of today: great blocks down into the water, a string-course and a coping over them, an iron railing, and what keepers and boats need along it: stairs down to a landing, ladders in their recesses, mooring rings, fenders and the mouths of drains. A quay where boats are worked has bollards and tyres in the place of the railing. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildEmbankment, buildQuay } from 'roamwright/geometry/towns/city-embankment.js';

const faces = new CityFaces();
buildEmbankment(faces, [0, 0], [60, 0], { level: -4, stairs: [20] }); // a river's wall, with its railing
// a harbour's quay along its shore, low, with boats at it, and open where a bridge begins
buildQuay(faces, [[0, 40], [70, 46], [110, 30]], { level: -1.5, railed: false, bollards: 9, tyres: 4.5, y: 1.5, open: [[30, 52]] });
```

**Shown by:** [istanbul-today/birds.js](../../examples/istanbul-today/birds.js).

## The furniture of a room told in a plan

`fitRoom` of `geometry/premises/room-fittings.js`. What stands in a room of a plan: its use (`furnishRoom`), things of its own, a hall's rising rows (`tieredHall`), built in the building's frame, with what of it stops a walker and what is walked on. Worker-safe.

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

**Gives back:** Each of `fits` built in a frame of its own, which `matrix` lays in the building's; the prisms, boxes and lamps are in the building's frame already, as are its `seats`: `{ thing, x, y, z, yaw, desk, tipped, support? }`, `support` the drop and reach to the middle of the shoes on a stool rail or a tier (`{ drop, ahead }` in metres from the seat), `tipped` for a folding seat that is up, `y` the height one sits at and `desk` how high over the floor the board or the table before it is, 0 where there is none; `isStation` where one is not seated: on a running belt, on a mat.

## The ground of a real region out to the horizon: its woods, fields, quarters and roads where the map has them

`landCoverPicture` of `geometry/land/land-cover-picture.js`. The colours of a wide land as one picture, from what the map says lies on it: woods, fields, quarters, works, bare earth and water in their true outlines, roads in their breadth, and between them open grassland, greener in the hollows, bare on the steep and on the ribs. Drawn once, by the row, so that several workers may share it. Worker-safe.

```js
import { landCoverPicture } from 'roamwright/geometry/land/land-cover-picture.js';
import { midwardSheet } from 'roamwright/math/land/drawn-in-picture.js';

const sheet = midwardSheet({ size: 512, reach: 9000 }),
  picture = landCoverPicture({
    sheet,
    heightAt: (x, z) => Math.sin(x / 700) * 50,
    covers: { wood: [[[500, 0], [2500, 200], [900, 2400]]], homes: [[[-2000, 0], [-900, 0], [-900, 900]]] },
    roads: [{ width: 11, lines: [[[-9000, 300], [9000, -200]]] }],
  });
const rows = picture.paint(0, 512); // RGBA, sRGB; its alpha is how much light the ground has at night, and under `WET` water
```

**Gives back:** The rows from `from` up to `to`, and what lies at a place. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js).

## The ground plan of a buried town laid bare: streets, houses, canals, bridges

`planBaredTown` of `geometry/towns/bared-town.js`. What is left of a town once the sand or the sea has gone from over it: a grid of blocks with the plans of their houses, a great building here and there that filled its block, canals beside every few streets between their banks, and the stubs of the bridges. Lines on the ground and nothing else, for `wallFeet` (`footing-parts.js`) and a road's builder. Plain arithmetic, for workers and the page alike.

```js
import { planBaredTown } from 'roamwright/geometry/towns/bared-town.js';
import { wallFeet } from 'roamwright/geometry/props/footing-parts.js';

const town = planBaredTown({ from: [-80, -60], to: [80, 60], seed: 7 });
wallFeet(into, { lines: town.houses, groundAt });
wallFeet(into, { lines: town.banks, wide: 0.8, high: [0.35, 0.45], groundAt });
```

**Gives back:** Lines of walls, of canal banks, of the middles of canal beds, and across the bridges' stubs.

## The ground, the bounds and the map of a quarter of a town of today

`quarterLand` of `geometry/towns/quarter-land.js`. The land under a quarter of a town of today, for a world: how high its streets lie, the bed of its river, how far a visitor gets, and what the world's map draws of it. The streets, the river and its banks are drawn by others; this only says where they are. Worker-safe.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterLand } from 'roamwright/geometry/towns/quarter-land.js';

const quarter = planQuarter({ seed: 7 }),
  land = quarterLand({ quarter, river: { wide: 120 } }); // the `land` of `createWorld`: `land: () => land`
land.groundAt(0, 60); // under water
```

**Gives back:** What `createWorld` takes for a land that others draw: `groundAt`, `seaLevel`, `size`, `bound`, `extent`, `roads`, and `map`, the streets and houses for the world's map; also `bounds` (`quarterBounds`). **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## The ground, waters and streets of a place from its map, drawn

`drawPlaceGround` of `rendering/land/place-ground.js`. The ground of a place made from map data (`openMapPlace`), drawn: the sheet in chunks that grow finer towards the eye, the country round it, its waters, and its streets.

```js
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { drawPlaceGround } from 'roamwright/rendering/land/place-ground.js';

const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
const place = await openMapPlace({ data: { heights, streets: [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }] }, seed: 7 });
const ground = drawPlaceGround(place, { parent: scene, camera, PieceBatch: createPieceBatch({ renderer, camera }) });
await ground.ready;
ground.update(seconds); // each frame
```

**Gives back:** `update`, for each frame; `ready`, when every street lies there. **Shown by:** [from-map.js](../../examples/from-map.js).

## The headlamps of a town's traffic thrown on its streets

`createStreetBeams` of `rendering/vehicles/street-beams.js`. The head and tail lamps of what drives through a town, thrown on its streets: each vehicle's cones are drawn from above into a small map round the viewer, which the town's ground and walls read beside that of the street lamps (`city-material.js`). So kerbs, pavements and house fronts are lit as the road is, each in its own colour, and no lamp is added to the scene.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetBeams } from 'roamwright/rendering/vehicles/street-beams.js';

const beams = createStreetBeams({ renderer, uniforms: cityUniforms() });
beams.begin(camera); // each frame
beams.put(4, -10, 0, 1.8, 4.4, { head: 1, tail: 0.4 }); // a car: where it is, the way it heads, its breadth and its length
beams.draw(true);
```

**Gives back:** `ready` is kept once the card can draw it: a dusk that waits for it holds no frame. Once a frame `begin`, then `put` for every vehicle: its middle and the way it heads (`yaw`, 0 towards +z), its breadth and length in metres, and how bright its lamps are, `turn` 1 for the left indicator and -1 for the right; then `draw`, before the scene; not `on` by day, when nothing is drawn or read. **Ends:** `dispose()`.

## The hills and valleys round a real place, out to the horizon, from few numbers

`nestedHeights` of `geometry/maps/nested-heights.js`. The height of a wide land from several grids of measured heights, fine in the middle and coarser round it: at the edge of each it goes over, unseen, into the next.

```js
import { nestedHeights } from 'roamwright/geometry/maps/nested-heights.js';

const square = (side, step) => ({ columns: side, rows: side, x0: (-step * (side - 1)) / 2, z0: (-step * (side - 1)) / 2, spacing: step, values: new Float32Array(side * side) });
const { heightAt } = nestedHeights([square(21, 50), square(41, 400)]);
heightAt(5200, -300);
```

**Gives back:** Metres; past the last grid the land goes on as at its edge. `reach` is how far that lies from the origin. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js).

## The houses of a place from its map, stood where the viewer goes

`standPlaceTown` of `rendering/towns/place-town.js`. The buildings of a place made from map data (`openMapPlace`), stood a tile at a time: each tile is a settlement, one mesh far off, plain houses nearer, and near the viewer its houses built in detail a block at a time. The nearest tiles are asked for first, and each comes to stand over as many frames as it needs.

```js
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { standPlaceTown } from 'roamwright/rendering/towns/place-town.js';

const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
const footprints = [{ outline: [[0, 0], [9, 0], [9, 7], [0, 7]], height: 6 }];
const place = await openMapPlace({ data: { heights, footprints }, seed: 7 });
const town = standPlaceTown(place, { parent: scene, camera, stream: { PieceBatch: createPieceBatch({ renderer, camera }) } });
town.update(); // each frame
```

**Gives back:** `update`, for each frame; `ready`, when every tile stands, with how many buildings. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## The landmarks of a skyline: what one knows a city by from far off

`createFarWalls` of `geometry/towns/far-bodies.js`. Bodies with a shape of their own among far houses: a tower with a head, a great mosque, a silo, a stadium. Each is told by its parts, bodies turned round an upright line and blocks that stand on an outline, and becomes walls for the material of `createFarHouses` (rendering/towns/far-houses.js), so that however many there are they cost no draw of their own. Worker-safe: arrays only.

```js
import { createFarWalls, raiseFarBody } from 'roamwright/geometry/towns/far-bodies.js';

const walls = createFarWalls();
raiseFarBody(walls, 'all', { x: 9000, y: 40, z: 0, parts: [
  { turned: [[6, 0], [4, 80], [14, 86], [14, 94], [0, 104]], wall: 0xd9d5c9, isLit: true },
  { block: [60, 40], from: 0, to: 12, wall: 0xe2ddd0, roof: 0x9b9890, windows: { kind: 2, bay: 3.2, storey: 3.7 } },
] });
walls.close(); // files for `createFarHouses`
```

**Gives back:** `face` takes three or four corners, `look` as red, green, blue and the kind, 0 to 255 each, and for each corner how many bays along its wall and how many storeys up it lies. **Shown by:** [bilkent/around/landmarks.js](../../examples/bilkent/around/landmarks.js).

## The lanes of a town's streets, and which leads into which

`streetLanes` of `motion/towns/street-lanes.js`. The lanes of a street plan as ways to drive along: one for each lane of each street, and at every junction the links from each lane to those it may be left for, with what each link crosses. Pure arithmetic on `planStreets`' plan; nothing drives here (`street-traffic.js`).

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

## The light of a house's door lamps and glazed entrance on the ground by night

`glowsOutside` of `geometry/premises/glows-outside.js`. What of a house lights the ground before it by night: the lamps that stand and hang around it and in its courts, and the glazed fronts its doors stand in, with the lit hall behind. Read from the same data the house is built from, for the map of light on a town's ground. Worker-safe.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';

const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
  around = { things: [{ thing: 'wallGlobe', y: 2.2, places: [[4.6, 8, 0], [7.4, 8, 0]] }] };
lightStreets(cityUniforms(), { items: [], more: glowsOutside({ ...plan, around }) }); // two pools of light before the door
```

**Gives back:** In the world, `more` for `lightStreets`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## The lights of a far town, a shore or a road at night

`farLights` of `geometry/towns/far-lights.js`. The lights of a town across a valley or a water, as points: lamps along its streets and lit windows between them, thick by its shore or its middle and thinner up its hills, for `createLightPoints` to draw in one go. Worker-safe.

```js
import * as THREE from 'three';
import { farLights } from 'roamwright/geometry/towns/far-lights.js';
import { createLightPoints } from 'roamwright/rendering/light/light-points.js';

const shore = [[-900, 800], [700, 800], [700, 1400], [-900, 1400]];
const city = farLights({ outline: shore, every: 22, heightAt: (x, z) => (z - 800) * 0.08, seed: 3 }); // a hillside full of lights
const village = farLights({ outline: shore, every: 90, share: 0.4, up: [2, 4], heightAt: () => 5, seed: 3 }); // a few, low down
const road = farLights({ line: [[-900, 780], [700, 780]], every: 35, up: [8, 8], heightAt: () => 2 }); // the lamps along a quay or a bridge
const looks = { color: new THREE.Color(1, 0.7, 0.36), pointScale: { value: 900 }, emitterDiameter: 1.2, haloDiameter: 9 };
createLightPoints({ ...city, ...looks, intensity: { value: 1 } }); // 0 by day
```

**Gives back:** Three numbers and one for each, as `createLightPoints` takes them. **Shown by:** [istanbul-today/far.js](../../examples/istanbul-today/far.js).

## The lights of a town, a shore or a road over the water at night

`createShoreLights` of `rendering/towns/shore-lights.js`. The lights of far towns, roads and quays by night, as points that keep their size in every window: rows of `farLights` drawn, each in its colour. They shine as the town's own lamps do.

```js
import { farLights } from 'roamwright/geometry/towns/far-lights.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createShoreLights } from 'roamwright/rendering/towns/shore-lights.js';

const uniforms = cityUniforms(),
  outline = [[0, 0], [400, 0], [400, 200], [0, 200]],
  lights = createShoreLights({ group: scene, uniforms, rows: [farLights({ outline, every: 20, heightAt })] });
lights.update(canvas, camera); // once a frame
createShoreLights({ group: scene, uniforms, rows: [{ ...farLights({ line: [[0, 0], [400, 0]], every: 30 }), colour: [1, 0.8, 0.52], halo: 13 }] }); // the lamps of a road
```

**Gives back:** `points`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## The lit and paved streets of several towns drawn by one ground

`packStreetMaps` of `rendering/towns/street-atlas.js`. The street maps of several towns side by side in one texture, so that the ground's shader reads one however many towns stand on it. Empty columns between two keep one town's edge from bleeding into the next in the texture's smaller copies. A town that may go dark has a second copy of its map with no lantern light in it, so that putting its lamps out touches neither a shader nor the graphics card.

```js
import { packStreetMaps } from 'roamwright/rendering/towns/street-atlas.js';

const map = { width: 2, depth: 1, data: new Uint8Array(8).fill(200), dark: true },
  atlas = packStreetMaps([map]); // map.x0 is 0 and map.darkX0 is 18: the columns its two copies begin at
```

**Gives back:** The atlas, smoothed and with its smaller copies; its bytes are let go once they are on the card.

## The lush, the parched and the shaded reaches of open country in the ground's own colours

`colourOpenCountry` of `geometry/land/open-country-colour.js`. The tones of a land's open country laid over its sheet's own: lush and parched by the lie of the land and its soil, and the shaded floor of its woods (`open-country.js` says where each lies). What must keep its own colour (trodden, tilled, sandy, white, a face of rock) is the caller's to say. Plain arithmetic, for a worker as for the page.

```js
import { colourOpenCountry } from 'roamwright/geometry/land/open-country-colour.js';

const colors = new Uint8Array(9 * 3).fill(120),
  sheet = { heights: new Float32Array(9), colors, stride: 3, spacing: 4, x0: 0, z0: 0 },
  tones = { lush: [72, 94, 48], dry: [146, 134, 86], floor: [46, 60, 40], strength: 0.6 };
colourOpenCountry({ sheet, tones, at: (x, z, out) => Object.assign(out, { wood: 0, lush: 1 }), own: () => 1 }); // a meadow, lush all over
```

## The materials of buildings one walks into, lit by their windows and lamps

`createWalkInKit` of `rendering/premises/walk-in-kit.js`. What all buildings that are walked into share: their materials out of doors and indoors, the glass, and the one light of their rooms by the hour. Made once for a page: each material is a shader of its own.

```js
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const kit = createWalkInKit({ mirrored: skyTexture });
kit.update(dt, daylight); // once a frame: the sky's light now, as `updateRoomLight` takes it
```

**Gives back:** `inside.city` for what is built of `CityFaces`, the others for `GeometryBuilder`s; `glass` the uniforms of the painted panes; `lampLight` the colour of the rooms' lamps, as bright as they burn now. `turns` and `bakeWorker` are for who builds rooms with it. **Ends:** `dispose()`.

## The noise of a city's streets: horns, a siren far off, cups at the tables

`streetSounds` of `runtime/sound/street-sounds.js`. What is heard in the streets of a large town of today, as rows for `createSoundPlaces`: horns out of the traffic, each from the car that sounds it, a siren that goes by behind the houses, cups at the tables outside.

```js
import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';
import { streetSounds } from 'roamwright/runtime/sound/street-sounds.js';

const sound = createSoundscape({ host: {}, listenerAt: () => camera.position }),
  streets = { traffic: null }; // a `createStreetTraffic`, once it is there
const places = createSoundPlaces(streetSounds({ traffic: () => streets.traffic, heightAt: () => 0, sirens: [[90, 3, -30]], tables: [[4, 0.8, 9]] }));
places.play(sound, 18.5); // as `also` of `createWorldSound`
```

## The people in the houses of a place, by the plans of those houses

`houseJobs` of `motion/towns/house-people.js`. Who is in the houses of a place, told house by house: the plan, how many there are at most, and the rows of `peopleIndoors` that say who does what in which room. A worker reads the rooms while the page is open, once somebody comes near the house; without one the page does.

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

`createLatePeople` of `motion/towns/late-people.js`. People of a place that is told of later than its crowd is made: what a worker reads out of a building's rooms comes when the page is open already. Their figures are there from the first, and nobody sees them until their places have come.

```js
import { createLatePeople } from 'roamwright/motion/towns/late-people.js';
import { indoorsOf } from 'roamwright/motion/towns/people-indoors.js';

const people = createLatePeople({
  most: 90,
  ...{ middle: { x: 40, z: 12 }, reach: 25, seen: 50 },
  told: pool.run('people indoors', 'refectory').then(storeys => storeys.map(indoorsOf)),
}); // one of the `movers` of `standWorldPeople`
```

**Gives back:** `ready` once they are there; whoever asks for it has them told.

## The pools of street lamps, shop windows and signs on a town's ground by night

`lightStreets` of `rendering/towns/street-light-map.js`. The light over a town's streets by night, laid as a map on its ground that all its materials read (`cityUniforms`, city-material.js): the pools of the street lamps, and what falls out of shop windows and from signs.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';

const { fittings, houses } = planQuarter({ seed: 7 }),
  uniforms = cityUniforms();
lightStreets(uniforms, { items: fittings.items, houses }); // every material made with these reads it
```

**Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## The porch, the steps, the colonnade and the canopy of a house told beside its plan

`layAround` of `geometry/premises/around-house.js`. What stands outside a house and belongs to it, told as data in the frame of its plan: porches, decks, colonnades, bridges and things, which the house brings with it, and steps, ramps and paving before its doors, which are laid with the ground. The words are in docs/walk-in-buildings.md, "Around a house". Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { groundAround, layAround } from 'roamwright/geometry/premises/around-house.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';

const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
  around = { flights: [{ from: [6, 11], to: [6, 9.8], y0: -0.6, y1: 0, width: 3, steps: 4 }], things: [{ thing: 'doorCanopy', wide: 3, places: [[6, 8, 0]] }] },
  [faces, panes] = [new CityFaces(), new CityFaces()];
const { areas, flights, grades } = groundAround(plan, around); // for `layGround` and `workedHeights`
const { solids, build, things } = layAround(readBuilding(plan), around);
build(faces, panes);
```

**Gives back:** All in the plan's frame; `things` are rows as `furnishRows` takes them; the glass goes into `panes`. **Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/ground.js](../../examples/bilkent/ground.js).

## The quarters of a real city round a place, each house where the map has it, out to the horizon

`buildFarHouses` of `geometry/towns/far-houses.js`. Whole quarters of a city seen from one to thirteen kilometres off, each house in its true place: thousands of plain bodies as copies of one, told by their middle, their sides, their storeys and their look; the few whose shape one still makes out as walls along their own outline; mosques with dome and minarets. What makes them houses, their rows of windows and balconies, the shader draws (`createFarHouses`, rendering/towns/far-houses.js). Worker-safe: arrays only.

```js
import { buildFarHouses } from 'roamwright/geometry/towns/far-houses.js';

const { copies, walls } = buildFarHouses({
  boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }],
  outlines: [{ points: [[1500, 0], [1560, 0], [1560, 40], [1530, 40], [1530, 20], [1500, 20]], storeys: 5, look: 'public' }],
  squares: [{ x: 6000, z: 0, side: 150, count: 14, size: 10, storeys: 3, turn: 0.3 }],
  heightAt: () => 0,
});
```

**Gives back:** The files of both, and where the houses stand, as `landCoverPicture` takes them.

## The rest of a town of today, seen round its quarter and over its river

`quarterBounds` of `geometry/towns/city-skyline.js`. What stands round a quarter of a town of today: where the quarter ends, and the houses beyond it and over its river. Worker-safe.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterBounds, skylineHouses } from 'roamwright/geometry/towns/city-skyline.js';

const quarter = planQuarter({ seed: 7 }),
  bounds = quarterBounds(quarter.plan);
const beyond = skylineHouses({ seed: 7, bounds }); // for `createCityQuarterView`
```

**Gives back:** Its bounds. A plan without a quay throws. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## The round of a tram or a bus through a town, and its stops

`junctionsAlong` of `motion/towns/street-rounds.js`. The rounds of a town's trams and buses: which lanes one goes by, where it stops, and what goes there. Pure arithmetic on a plan and its lanes; `street-traffic.js` drives them.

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

**Gives back:** The junctions' numbers. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## The same face for somebody in all their clothes and years, and faces for everybody else

`giveKnownPeople` of `geometry/people/known-people.js`. The heads and bodies of a whole cast at once: everybody who can have one gets a face of their own from their seed and the words of their look, and whoever a world knows more of has that in every guise, the same person in each.

```js
import { giveKnownPeople } from 'roamwright/geometry/people/known-people.js';

const cast = { ada: { name: 'Ada', look: { garb: 'robe', skin: 0xb98f6e, h: 1 } }, ada_old: { name: 'Ada', look: { garb: 'fur', skin: 0xb98f6e, h: 0.97 } } };
giveKnownPeople(cast, { rows: { ada: { age: 0.6, traits: { nose: 1.3 } } }, called: { Ada: 'ada' } });
cast.ada_old.look.person.age; // 0.6, and her `faceSeed` is that of `ada`
```

**Gives back:** The same cast.

## The small rooms down both sides of a hallway, one behind each door

`hallwayRooms` of `geometry/rooms/hallway-rooms.js`. The rooms down both sides of a hallway, as in an inn's upper floor, a tenement, a barracks or a prison: from where the doors are, how far each room runs, and the shell of each with its window in the outer wall. The hallway's own walls close them on the near side.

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

## The stone quays of a place from its map, and the water of its rivers

`buildMapQuays` of `geometry/maps/map-works.js`. What stands and lies along the lines of a map besides its houses: the water of its rivers, and its stone quays. A lake's water is `waterShape` (rendering/water/water-shape.js) of its outline.

```js
import { buildMapQuays } from 'roamwright/geometry/maps/map-works.js';

const quays = [{ line: [[-40, 0], [40, 0]], height: 1.8 }]; // the land lies on the left along the line
const bollards = buildMapQuays(into, quays, { sea: 0 }); // into a geometry builder
bollards[0]; // where the first stands, and the turn that looks out over the water
```

**Gives back:** Where each bollard stands, and the turn that looks out over the water: for lamps, boats and cranes. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## The switches, sockets, blinds, radiators, signs and detectors of every room of a house, without naming their places

`dressRoom` of `geometry/premises/room-dressing.js`. The small things every room of a house has and no plan tells one by one: a switch and a sign beside each door, blinds in the windows, radiators under them, sockets along the walls, what hangs under the ceiling. A house names a list of rules, `style: { dressing: 'today' }`, and each room gets them where its own doors, windows, walls and lamps are, and where nothing stands yet. A list is data: a castle has torches along its walls and curtains by its windows by the same rules. Worker-safe.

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

**Gives back:** In the plan's frame, `y` over the room's floor, as `furnish` takes them.

## The traffic lights of a town, lit

`createSignalLamps` of `rendering/light/signal-lamps.js`. The lit lenses of a town's traffic lights, all in one draw: of each head the lens that shows what its street may do now.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { createSignalLamps } from 'roamwright/rendering/light/signal-lamps.js';

const { plan, fittings } = planQuarter({ seed: 7 }),
  lamps = createSignalLamps({ items: fittings.items, signals: createSignals(plan) });
scene.add(lamps.mesh);
lamps.update(seconds); // each frame
```

**Gives back:** `update`, once a frame, changes the lenses that have to. **Ends:** `dispose()`.

## The trees along the pavements of a town of today, or a few unlike trees in its gardens

`createStreetTrees` of `rendering/towns/street-trees.js`. The trees in the pavements and gardens of a town of today, of the kinds of `geometry/plants/street-tree-kinds.js`: planes pruned high over the walk with mottled bark, tall weedy ones with long feathered leaves, light locusts, small round ones, cypresses. No two are of one green, and the sun comes through their leaves.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetTrees } from 'roamwright/rendering/towns/street-trees.js';

const { fittings } = planQuarter({ seed: 7 }),
  trees = createStreetTrees({ trees: fittings.trees, group: scene, uniforms: cityUniforms(), seed: 7 });
trees.update(camera.position); // each frame
```

**Gives back:** `update`, once a frame: draws those near the eye in full and the rest lightly. `setReach`: they pass so many times as far off, never nearer, for a level that holds nothing back (`reach` of `QUALITY_LEVELS`). **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## The water and the jets of a fountain, a basin or a pool of any outline

`createBasinWater` of `rendering/water/basin-water.js`. The water of basins and pools of any outline (`basinArea`, geometry/ground/basin.js): clear when one looks down into it, a mirror of the sky from the side, stirred by a light wind, with rings that run out from where its jets fall back; and those jets. All sheets are one draw, the jets two more.

```js
import * as THREE from 'three';
import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';
import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';

const pool = basinArea({ points: roundOutline(0, 0, 5), y: 0, jets: [{ x: 0, z: 0, high: 2 }] }),
  water = createBasinWater({ parent: new THREE.Group(), basins: [pool] });
water.update(1 / 60); // each frame, the seconds since the last
```

**Gives back:** `strikes`: where the jets fall in, for a sound there; `setJets` turns the fountain off and on. **Ends:** `dispose()`.

## The white water of a fountain, a hydrant or a burst main, as drops that fly and fall back

`createThrownDrops` of `rendering/water/thrown-drops.js`. Water thrown up as a fountain throws it: no smooth rod but a crowd of drops, close and white where they leave the nozzle, torn apart as they rise, slow at the top and falling back as beads, each splashing up small ones where it strikes. Every drop flies as a thrown thing does; the card works out where each is, so a hundred jets are one draw.

```js
import * as THREE from 'three';
import { createThrownDrops } from 'roamwright/rendering/water/thrown-drops.js';

const time = { value: 0 },
  drops = createThrownDrops({ parent: new THREE.Group(), jets: [{ x: 0, y: 0.4, z: 0, speed: 6, rises: Math.PI / 2, foot: 0.4, thick: 0.08 }], time });
time.value += 1 / 60; // each frame
```

**Gives back:** `mesh`, `count`, `dispose`. **Ends:** `dispose()`. **Costs:** One draw; four corners a drop.

## The woods and planted slopes round a place, out to the horizon

`planFarWoods` of `geometry/plants/far-woods.js`. The trees of a wide land seen from its middle: close together where one makes out each of them, and farther off one crown for ever more trees, so that a wood is a wood at a hundred metres as at eight thousand. Woods stand where the land's cover has them; on open slopes young trees stand in rows, as they were planted, in patches. Worker-safe.

```js
import { planFarWoods } from 'roamwright/geometry/plants/far-woods.js';

const [trees] = planFarWoods({ kindAt: x => (x > 900 ? 'wood' : null), heightAt: () => 0, from: 400, to: 6000 });
trees.places; // x, y, z and the breadth of each crown
```

**Gives back:** File by file, for each tree x, y, z and the breadth of its crown, metres; and its height as a share of 24 m, its shade and its turn, 0 to 255 each, and 0 for a conifer or 255 for a tree with leaves. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js).

## Things and houses from rows of data in one group that is shown, hidden or moved as one

`createStoodGroup` of `rendering/props/stood-group.js`. What rows of data stand on a set, in one group of its own: houses and things together, made a few at a time so that frames can be drawn between them. For a scene's set to show, to hide and to hang where it will.

```js
import { GeometryBuilder } from 'roamwright';
import { createStoodGroup } from 'roamwright/rendering/props/stood-group.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';

const set = createSetFrame({ space: { ground: groundAt }, origin: { x: 0, z: 0 }, createKit: () => ({ rock: new GeometryBuilder() }) }), // a set's frame on a space's ground, with a builder for what its things are made of
  group = await createStoodGroup(set, { name: 'the camp', things: [{ kind: 'cairn' }, { kind: 'cairn', x: 1.6 }] }); // kinds a world has told
```

**Gives back:** The group, hung nowhere yet.

## Thousands of far houses with windows, by day and at night

`createFarHouses` of `rendering/towns/far-houses.js`. Draws the houses of `buildFarHouses`: quarters by the thousand in a few draws, with rows of windows and balconies that melt into the colour of the wall as they grow smaller than a dot, and windows alight at night, more of them in the evening than toward morning.

```js
import * as THREE from 'three';
import { buildFarHouses } from 'roamwright/geometry/towns/far-houses.js';
import { createFarHouses } from 'roamwright/rendering/towns/far-houses.js';

const quarters = createFarHouses({ parent: worldGroup, uniforms: { uNight: { value: 0 }, uAwake: { value: new THREE.Vector2(0.6, 0.2) } } });
quarters.add(buildFarHouses({ boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }], heightAt: () => 0 }));
```

**Gives back:** `add` takes what `buildFarHouses` gave. **Ends:** `dispose()`.

## Thousands of planned plants or stones turned into instanced batches, leaning and tinted

`copiesInCells` of `geometry/land/cover-copies.js`. The plants and stones of a country, once each has its place, made into the copies they are drawn as: a matrix and a tint to each, by cells of ground, so that only the cells near by are drawn. It is done on a worker or on the page, and comes out the same.

```js
import { copiesInCells, createCoverCopies } from 'roamwright/geometry/land/cover-copies.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const makeCopies = createCoverCopies({ hash: createHash(7) }),
  random = mulberry32(3),
  bushes = [[4, 0, 9, 1.1, 0.3, 0], [260, 0, 12, 0.8, 2.1, 0]]; // x, y, z, size, yaw, how steep
for (const cell of copiesInCells(bushes, 192)) console.log(makeCopies({ tones: [0xffffff, 0xe8e0c8] }, cell, random).matrices.length / 16);
```

**Gives back:** The places of each cell that has any, in the order they came.

## Tiers of benches round a floor, for a council, a lecture or a play

`ringTiers` of `geometry/rooms/ring-tiers.js`. Tiers of benches round an open floor, as in a council's chamber, a lecture hall or a small theatre: broad steps that rise away from the middle, a bench on each from aisle to aisle, and a panelled back behind the highest.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { ringTiers } from 'roamwright/geometry/rooms/ring-tiers.js';

const room = startRoom('chamber', { x: 0, z: 0 }),
  heightAt = ringTiers(room, { radius: 3, open: 0.7, aisles: [Math.PI] }); // open to the east, its aisle from the west
heightAt(-4, 1); // how high the floor is there, for whoever walks on it
```

**Gives back:** How high the tiers stand over a point of the room, 0 beside them.

## To find the soldiers or the horses of one sort among a scene's troops

`holdsSort` of `motion/troops/troop-find.js`. Finds someone in a scene's troops: the troops that hold a body, a kind or a beast, and their members who have come on.

```js
import { TROOP_UNSEEN } from 'roamwright/motion/troops/troop-director.js';
import { holdsSort, shownMembers } from 'roamwright/motion/troops/troop-find.js';

const guard = { name: 'guard', spec: { body: 'spearman' }, list: [{ home: 0, ax: 4, az: 9 }, { home: 1, ax: 30, az: 2 }] },
  hidden = { name: 'reserve', spec: { body: 'spearman' }, list: [{ home: TROOP_UNSEEN, ax: 5, az: 9 }] };
const spearmen = [guard, hidden].filter(troop => holdsSort(troop, 'spearman'));
shownMembers(spearmen).length; // 2: the reserve has not come on
```

## Townspeople about their day, planned

`planTownsfolk` of `motion/towns/crowd-town.js`. Town pedestrian and twilight utility-crew planners: generates stallholders, well-goers, porters, terraced-avenue errand walkers, and twilight valve/station crews from town street-life records and layout predicates.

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

`quarterDay` of `motion/towns/quarter-day.js`. The people of a quarter of a town by the day's hours, from what its map and its houses already say: they come out of their own front doors, go along the lanes and over the squares, stop where people meet, at the stalls or before a temple when it calls, stand in line at a fountain, and are home when the gates shut. For `movers` of a world's people; whoever has other needs calls `createPlacePeople` itself.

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

## Traffic on roads far off

`createFarTraffic` of `rendering/towns/far-traffic.js`. Draws the traffic of `planFarTraffic`: by day small bodies that drive along the far roads, at night their lamps, white coming and red going. Two draws and no script a frame but the clock.

```js
import { planFarTraffic } from 'roamwright/geometry/towns/far-traffic.js';
import { createFarTraffic } from 'roamwright/rendering/towns/far-traffic.js';

const plan = planFarTraffic({ roads: [{ width: 11, cars: 20, lines: [[[700, 0], [3000, 200]]] }], heightAt: () => 0 }),
  traffic = createFarTraffic({ parent: worldGroup, ...plan, uniforms: { uNight: { value: 0 } }, pointScale: { value: 900 } });
traffic.update(1 / 60); // every frame
```

**Gives back:** `group`, `update`, `dispose`. **Ends:** `dispose()`.

## Trees over a land, near and far

`standWorldTrees` of `rendering/world/world-trees.js`. Trees over a small world's open ground in one call: in groves with single trees between them, off the roads and clear of the houses, each drawn by how far off it stands (`standPlaceTrees`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { standWorldTrees } from 'roamwright/rendering/world/world-trees.js';

const trees = standWorldTrees({ parent: worldGroup, camera, groundAt, size: 900, count: 500 });
trees.update(seconds); // each frame
```

**Gives back:** `update`, once a frame; `follow` takes a level of `createWorldQuality`; `ready`, with how many stand; `places`, where. **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## Trees set down one by one, near and far

`standTrees` of `rendering/plants/stand-trees.js`. A stand of trees set down one by one where a place wants them: about a clearing, along a road, on a hill. Near the eye each is the whole tree, further off its lighter forms, so that a wood of hundreds costs what a grove does.

```js
import { standTrees } from 'roamwright/rendering/plants/stand-trees.js';

const placements = [[0, 0, 0, 1, 0], [6, 0, 2, 1.2, 1.4], [-5, 0, 4, 0.8, 3, 0.7]];
standTrees(worldGroup, { near: geometry, far: geometry }, placements, { material });
```

**Gives back:** The mesh, for one form alone.

## Trees, boulders and ground cover meshed square by square

`meshBoulders` of `rendering/plants/plant-cells.js`. Planted things meshed into cells for a level of detail: bins of trees by kind, boulders sharing one rock, and cells of ground cover by form. Each cell is an instanced mesh with, where the model has one, a far twin drawing the same copies, which a cell level of detail shows in its place (`createCellLod`).

```js
import * as THREE from 'three';
import { cragRock } from 'roamwright/geometry/land/strata-rocks.js';
import { meshBoulders } from 'roamwright/rendering/plants/plant-cells.js';

const boulders = { matrices: new Float32Array(new THREE.Matrix4().elements), colours: new Float32Array([0.4, 0.38, 0.35]) };
meshBoulders(boulders, { rock: cragRock(1), material, group: scene });
```

**Gives back:** The boulders' meshes, one to a rock of the family.

## Vines, vegetables and bushes that the parts of a town plant, drawn in a world

`createWorldGarden` of `rendering/world/world-garden.js`. What grows in a world's gardens, yards and courts: the plants the parts of a town set by name (`grownPlants`, `pergola`, `climber`, `plantTub`) are gathered while it is built, and stood in one go. A site takes `plant`; without it those parts stay bare.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { houseYard } from 'roamwright/geometry/towns/house-yard.js';
import { createWorldGarden } from 'roamwright/rendering/world/world-garden.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const garden = createWorldGarden({ parent: worldGroup, frame: houses.kitFrame }); // and `wind`, the sky's
const into = houses.site({ ...houses.kitNew(), plant: garden.plant }, { seed: 3 });
houseYard(into, { holds: ['bed', 'vine'] });
garden.stand(); // once all is built
garden.update(2.5); // each frame, with the seconds the world has stood
```

**Gives back:** `plant(name, tone, matrix)`, for a site; `stand`, once, when everything has been planted; `update`, each frame, with how long the world has stood. **Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Walls of loose stone round fields, paddocks and farmyards

`createFieldWalls` of `rendering/towns/field-walls.js`. The drystone walls of a country's fields and yards, laid length by length over its ground: near the eye stone by stone, from afar a plain ridge, in square cells that are each drawn as one. What `createWallCells` (geometry/towns/wall-cells.js) gathers and `meshFarmCells` (farm-cells.js) draws, for a world that lays its own walls.

```js
import { mulberry32 } from 'roamwright';
import { createFieldWalls } from 'roamwright/rendering/towns/field-walls.js';

const { wall, finish } = createFieldWalls({ parent: scene, ground: () => 0, random: mulberry32(4), stone: material, far: material, drain: material });
wall([0, 0], [4.5, 0], 1.1); // from place to place, 1.1 m high
for (const { group, far, range } of finish()) console.log(group.count, far, range); // for the world's level of detail
```

**Gives back:** `wall` lays one length from place to place; `finish` draws them all and gives back their cells for the world's level of detail: `{ group, far, x, y, z, range, box }`, the stones, the ridge that stands for them beyond `range` metres of the cell's middle, and the `box` they lie in.

## Water spouting out of a cracked dam, a leaking wall, a spout or a burst pipe

`waterJetArrays` of `geometry/land/water-jet.js`. Water that spouts out of a wall: where a dam leaks, a dyke fails, a pipe or a gargoyle lets go. Each jet leaves its hole at a speed and falls in an arc as a thrown thing does, spreading and tearing as it goes, round as seen from every side. Plain arrays, worker-safe; its marks are those of a waterfall (`waterfall.js`), so one material draws both. `createWaterJets` (`rendering/water/water-jets.js`) makes the meshes.

```js
import { waterJetArrays } from 'roamwright/geometry/land/water-jet.js';

const { position, fall, index } = waterJetArrays([{ x: 0, y: 6, z: 0, speed: 4, thick: 0.4, foot: 0 }]);
```

**Gives back:** `fall` as `waterfallArrays` gives it: metres across, seconds since it left, how far it is broken, how whole; `strikes`, where each lands, how broad it is there and with what speed.

## Where a place of the data stands, and where one arrives at it

`placeSpot` of `runtime/visitor/place-spot.js`. Where a place written as data stands: at its own spot, or so far from an anchor; and where one who travels there is set down.

```js
import { placeSpot } from 'roamwright/runtime/visitor/place-spot.js';

placeSpot({ off: [4, -10], arrive: [4, 2] }, { x: 100, z: 200 }); // { x: 104, z: 190, ax: 104, az: 202, aup: undefined }
```

**Gives back:** Metres; null without a spot or an anchor.

## Where cliffs of layered rock stand on a land, and their shape

`createStrataField` of `geometry/land/strata-field.js`. Cliffs of layered rock on a grid of land: where they stand and what shape they have.

```js
import { createStrataField } from 'roamwright/geometry/land/strata-field.js';

const field = createStrataField({ seed: 7, cells: 8, spacing: 4 }), // a land of eight cells a side, each four metres
  points = 9 * 9,
  heights = Float32Array.from({ length: points }, (_, i) => (i % 9 < 5 ? 0 : 24)); // a step 24 m high
field.planCliffShape({ heights, colours: new Uint8Array(3 * points), normals: new Float32Array(3 * points), exposure: () => 2 });
field.cliffMask(0, 0); // how much bare rock shows there
```

**Gives back:** The field, for `createStrataTiles`.

## Wild country to the horizon at the price of one small map

`createWildCountryMap` of `rendering/land/wild-country-map.js`. The slow part of a wild country (`wild-country-surface.js`) drawn once into a small map on the card: how lush the ground lies, how well it suits a wood, how far it lies in a farmed reach and how its fields' lines bend. All change over tens to hundreds of metres, and are a dozen layers of noise at every pixel otherwise; the ground's shader reads them here, and what is finer from a small tile of chance, the grain. A second layer holds the country itself as it looks from far off, for the pixels as wide as a point of the map, and a third the middle of it with its points closer together.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createWildCountryMap } from 'roamwright/rendering/land/wild-country-map.js';

const country = createWildCountry({ noise: createNoise(7) }),
  tones = { lush: [62, 74, 38], dry: [122, 104, 66], floor: [44, 46, 28], strength: 0.6 },
  map = createWildCountryMap({ country, worldSeed: 7, tones, map: { centre: [0, 0], reach: 6000 } });
```

**Gives back:** `uniforms` are the ground shader's; `drawWith` has the map drawn just before `material` first is. **Ends:** `dispose()`.

## Windmills whose sails turn in the wind

`createHouseMovers` of `rendering/towns/house-movers.js`. The parts of houses that move: a windmill's sails, a watermill's wheel, a vane, a sign that swings. A kind of house says in `moves` how each of them turns (geometry/towns/house-kinds.js). All that have one shape are one instanced mesh, so a hundred mills cost what one costs in draws.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { createWind } from 'roamwright/motion/weather/wind.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { createHouseMovers } from 'roamwright/rendering/towns/house-movers.js';

const houseKit = createHouseKit({ shapes: createUnitShapes(), movingApart: true }), // leaves them out of the houses
  houses = [{ form: 'towerMill', x: 40, y: 0, z: 8, w: 6, d: 6, h: 9, seed: 2 }], // the kind of geometry/towns/mill-parts.js
  breeze = createWind({ speed: 4 });
const movers = createHouseMovers({ houseKit, houses, parent: scene, meshes: createHouseKitMeshes() });
movers.update(1.5, breeze); // each frame
```

**Gives back:** `group`, `count`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [small-world-town.js](../../examples/small-world-town.js).

## Woods and patches of lush or parched grass that follow my hills and streams

`layOpenCountry` of `geometry/land/open-country.js`. What the lie of a land makes of its open country: where woods stand and where the ground is lush or parched. A wood keeps to the hollows, the foot of slopes, the shaded side of a hill and the banks of streams, on ground too steep or too wet to plough, and leaves the crowns bare; so a land seen from the air reads as country and not as one noise. Worked out once, on a coarse grid over the land's finished heights (`layOpenCountry`), and read between its points with a ragged edge of its own (`createOpenCountry`): the ground's colour and whatever is planted ask the same reader, so a wood seen from two thousand metres is the wood one lands beside. Pure arithmetic over a noise the world passes in: worker-safe, and the same place always gives the same land.

```js
import { createOpenCountry, layOpenCountry } from 'roamwright/geometry/land/open-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { vnoise } = createNoise(7),
  grid = { x0: -600, z0: -600, spacing: 25, stride: 49 },
  hill = (x, z) => 30 * Math.sin(x / 170) * Math.cos(z / 140),
  heights = Float32Array.from({ length: 49 * 49 }, (_, k) => hill(-600 + (k % 49) * 25, -600 + Math.floor(k / 49) * 25));
const country = layOpenCountry({ grid, heights, noise: vnoise, free: (k, x) => (Math.abs(x) < 20 ? 0 : 1) }); // no wood on the road at x = 0
const open = createOpenCountry({ country, noise: vnoise });
const { wood, lush } = open.at(120, -80, {}); // plant a tree where `wood` is high, and tint the grass by `lush`
```

**Gives back:** The plan, plain data: two bytes to a point, how far it is a wood's ground and how lush it lies, each about the middle of its range. **Costs:** Some 20 to 50 ms for a land 4 km across (161 points a side), once, and a worker may do it; two bytes to a point of a coarse grid. Reading a place costs two noises.

## Woods and planted slopes that one sees from a few hundred metres

`createFarTrees` of `rendering/plants/far-trees.js`. Draws the nearer trees of `planFarWoods` as pictures of grown trees, seen from eight sides: from a few hundred metres one still makes out boughs and gaps, which the plain crowns of `createFarCrowns` have not. Two triangles to a tree, one material for all.

```js
import { planFarWoods } from 'roamwright/geometry/plants/far-woods.js';
import { createFarTrees } from 'roamwright/rendering/plants/far-trees.js';
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';

const { row } = worldJobs()['grown tree']({ name: 'blackPine' }), // or by a worker: `workers.run('grown tree', { name })`
  trees = createFarTrees({ parent: worldGroup, conifers: [row], leafy: [row] });
planFarWoods({ kindAt: () => 'wood', heightAt: () => 0, from: 400, to: 900 }).forEach(trees.add);
```

**Gives back:** As `createFarCrowns`. **Ends:** `dispose()`.

## Woods on the hills round a place

`createFarCrowns` of `rendering/plants/far-crowns.js`. Draws the trees of `planFarWoods`: thousands of plain crowns, torn at the rim, darker underneath, no two the same, fading with the haze.

```js
import { planFarWoods } from 'roamwright/geometry/plants/far-woods.js';
import { createFarCrowns } from 'roamwright/rendering/plants/far-crowns.js';

const woods = createFarCrowns({ parent: worldGroup });
planFarWoods({ kindAt: () => 'wood', heightAt: () => 0, from: 400, to: 3000 }).forEach(woods.add);
```

**Gives back:** `group`, `add`, `dispose`. **Ends:** `dispose()`.

## Woods, farms or ice that run on past the edge of a land's map to the haze

`createOuterCountry` of `rendering/land/outer-country.js`. The wild country that runs on past the edge of a land's sheet, for the ground of the sheet to lay over the look of its border: woods, lush and dry reaches and farms, thinning out up the heights, and an ice field over part of it where a land has one.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createOuterCountry } from 'roamwright/rendering/land/outer-country.js';

const outer = createOuterCountry({
  country: createWildCountry({ noise: { vnoise: () => 0.5, fbm: () => 0.5 } }),
  worldSeed: 7,
  tones: { lush: [72, 94, 48], dry: [146, 134, 86], floor: [46, 60, 40], canopy: [70, 92, 52], strength: 0.6 },
  map: { centre: [0, 0], reach: 4096 },
  ice: { x: 0, z: -3000, r: 1800, tone: [0.7, 0.78, 0.85] },
});
// the `country` of a sheet ground's material (createSheetGround)
```

**Gives back:** The declarations and the step for the ground's shader, and the country's slow part, drawn once (`createWildCountryMap`). **Ends:** `dispose()`.

## Yards and gardens behind the houses of an old town, instead of bare ground

`planBackYards` of `geometry/towns/back-yards.js`. The ground behind close-set houses, parted into yards: behind each house as broad and as deep a piece as is free, never on a lane, in another house or in another's yard, and the plots nobody has built on. `planBackYards` says where, `standYards` builds them (`houseYard`). Worker-safe.

```js
import { planBackYards } from 'roamwright/geometry/towns/back-yards.js';
import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';

const lanes = [{ line: [[-60, 0], [60, 8]], width: 3 }];
const plots = planCloseRows({ lanes, empty: 0.15, keepEmpty: true, seed: 7 });
const yards = planBackYards({ plots, lanes }); // each { x, z, wide, deep, turn, plot }, its front towards its house, or its lane
```

**Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).
