---
title: rendering/vehicles
---

# rendering/vehicles

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/vehicles/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bus that opens its doors at a stop, in the colours of its line

`createLineBuses` of `rendering/vehicles/line-buses.js` ([Groups and places](place.md)). Draws the buses of a line (`createBusLine`, motion/towns/bus-line.js): the town's own bus in the line's paint, people in its seats, its wheels turning, and at a stop its doors open, their leaves swung in, so that whoever gets on goes in at them. Their forms are made by the workers.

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

## A car for an advertisement on a screen

`screenVehicle` of `rendering/vehicles/screen-vehicle.js` ([Groups and places](place.md)). A vehicle that turns on its stand before a camera, to be filmed for screens (`rendering/light/screen-cast.js`).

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

## A town's traffic and its parked cars, drawn

`carsInBays` of `rendering/vehicles/street-traffic-view.js` ([Groups and places](place.md)). Shows a town's traffic (`motion/towns/street-traffic.js`) and the cars that stand in its bays with a fleet of vehicles: each on its axles along its way, in its own paint, its lamps by day and night, a tram as cars one behind another.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { createStreetTraffic } from 'roamwright/motion/towns/street-traffic.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { carsInBays, createStreetTrafficView, standingCars } from 'roamwright/rendering/vehicles/street-traffic-view.js';
import { createVehicleFleet } from 'roamwright/rendering/vehicles/vehicle-fleet.js';

const { plan, heightAt } = planQuarter({ seed: 7 }),
  traffic = createStreetTraffic({ net: streetLanes(plan), signals: createSignals(plan), count: 4, seed: 7 }),
  fleet = createVehicleFleet({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null) }),
  view = createStreetTrafficView({ fleet, traffic, standing: standingCars(plan, { heightAt, seed: 7 }), heightAt });
const parked = carsInBays([{ x: 2, z: 3, yaw: 0, lot: 1 }], { heightAt, taken: [0.25, 0.5], byLot: new Map([[1, [0.3, 0.4]]]) });
const cab = carsInBays([{ x: 4, z: 8, yaw: 0, directed: true, vehicle: 'taxi', crew: 1 }], { heightAt, taken: 1 });
view.update(camera, seconds, false); // each frame, after the traffic's own
```

**Gives back:** The cars, tilted to the ground under their tyres (pitch uphill, bank up on the left, radians), `standing` for `createLineRoad` or `createStreetTrafficView`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Boats moored along a quay, rocked by the water

`boatsAlong` of `rendering/vehicles/moored-boats.js` ([Wholes](whole.md)). Boats that lie at a quay or at anchor and are rocked by the water, each in its own time: small ones quicker than large ones, all of them more in a wind. Any forms of `work-boat.js`, or any other faces built round a hull.

```js
import { WORK_BOATS } from 'roamwright/geometry/vehicles/work-boat.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { boatsAlong, createMooredBoats } from 'roamwright/rendering/vehicles/moored-boats.js';

const boats = createMooredBoats({
  group: scene,
  uniforms: cityUniforms(),
  boats: [
    { form: 'fishing', x: 0, z: 4, yaw: 1.57 },
    { form: 'dinghy', x: 6, z: 3.4, yaw: 1.5, colours: { hull: 0x2f6a5a }, line: [6, 1.4, 1] }, // made fast to a post on the quay
    // one that sells from her deck, under strings of bulbs
    {
      ...{ form: { ...WORK_BOATS.launch, house: undefined, awning: undefined, deck: 0.7 }, x: 24, z: 6, yaw: 1.57 },
      aboard: [{ form: { base: 'grill', wheels: { count: 0 }, clear: 0, name: 'FISH' }, y: 0.7, turn: Math.PI / 2 }],
      strings: [{ from: [0, 3.4, -5], to: [0, 3.4, 5], posts: 2.7 }],
    },
    ...boatsAlong([[10, 4], [60, 9]], { out: 2.4, forms: ['fishing', 'fishing', 'launch'], every: 13, seed: 3 }),
  ],
});
boats.update(seconds); // each frame
boats.smoke; // [[x, y, z]]: over whose grills it rises, for `createSteam`
```

**Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## Cars, buses and a tram on a road or a bridge of a map, without a street plan

`createLineRoad` of `rendering/vehicles/line-road.js` ([Groups and places](place.md)). Vehicles that drive along lines of a map, and all that is drawn of them: cars and buses over a bridge, a tram on its rails with the wire over it, their lamps on the road by night. For a road without a plan of streets; `createCityTraffic` is for a planned quarter.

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

## Carts and wagons that roll along a road

`createVehicleTrains` of `rendering/vehicles/vehicle-train.js` ([Groups and places](place.md)). Vehicles that move: up to n of one kind, each drawn again from one set of instanced meshes, its wheels turning on their axles by the ground it has covered and its foremost axle turned to where it is drawn (a road's traffic, an army's train).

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

## Carts, riders and walkers who travel the roads between towns

`createRoadTrafficRenderer` of `rendering/vehicles/road-traffic.js` ([Groups and places](place.md)). Road convoy rendering and lifecycle controller paired with `createRoadTraffic`: registers convoy travellers into a world's crowd system, lazily raises instanced horses, oxen, carts and wagons when the viewer approaches, warms vehicle shaders before first draw, and updates every convoy member per frame with zero allocations.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createRoadTrafficRenderer } from 'roamwright/rendering/vehicles/road-traffic.js';

const traffic = createRoadTrafficRenderer({
  ...{ entries: [['lane', 'caravan']], specs: { caravan: { pace: 0.9, members: [['walker', 0, 0.8], ['walker', 2.6, 1.9]] } } },
  ...{ roads: [{ id: 'lane', pts: [[-140, 0], [140, 0]] }], ground: groundAt, group: worldGroup, camera, random: mulberry32(7) },
  addCrowd: list => ({ list }), // `createCrowdLifecycle`'s in a page
});
traffic.tick(dt); // each frame
```

**Gives back:** `tick`, `convoys`.

## Many vehicles drawn at once, plainer the farther they are

`createVehicleFleet` of `rendering/vehicles/vehicle-fleet.js` ([Groups and places](place.md)). Draws a town's vehicles: every kind in five levels of detail, all of one material, each level of a kind in one draw; near by with panes one sees through and people in their seats. What stands and what drives is handed in each frame; nothing is made while it runs but those people, one a frame at the start.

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

**Gives back:** `shapeOf` tells where a kind's axles and seats are. Each frame `begin`, then `put(name, x, y, z, yaw, pitch, look, bank = 0)` for each, then `end`. Angles in radians: pitch raises the nose, bank raises the left side of the whole vehicle on a cross slope. `look`: `{ r, g, b, metal, roll, steer, lights, signals, seed, crew, dive, lean }` as `createVehicleMaterial` reads them, the last four 0 if not said; `led: false` leaves the driver's seat empty. **Ends:** `dispose()`.

**Made of:**

- `rendering/vehicles/vehicle-material.js`: The skin of a town's vehicles, one material for every kind: lacquered paint with flakes of metal in it and dust low down, the gaps between panels, plastic, chrome, tyres, lamps and what is seen inside; and the glass of windows and lamps, a second one, drawn over it near by.
- `rendering/vehicles/vehicle-riders.js`: Who sits in a town's vehicles, seen through their windows near by: people of the crowd bent into their seats (`geometry/people/seated-person.js`), a driver's hands on the wheel, the others' in their laps.
- `rendering/vehicles/vehicle-shader.js`: What the skin and the glass of a town's vehicles share in their shaders: how a copy is placed, its wheels turned and its body leant, and what a polished thing in a street sees.

## One cart, coach or machine of my own that moves by its parts

`createMovingWhole` of `rendering/vehicles/moving-whole.js` ([Wholes](whole.md)). One vehicle or machine that moves, drawn by itself: each of its moving parts a node under the one it stands on, so that a scene can hang its own things on them, light them and take a wheel away. For many of one kind, `createVehicleTrains` (rendering/vehicles/vehicle-train.js) draws them all together.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';
import { createMovingWhole } from 'roamwright/rendering/vehicles/moving-whole.js';

const paint = new THREE.MeshStandardMaterial({ vertexColors: true });
const cart = createMovingWhole(CARTS.cart, {
  newInto: () => new GeometryBuilder(),
  meshesOf: (into, parent) => into.mesh(paint, parent),
});
cart.follow(ahead => ({ x: 0, y: 0, z: 12 + ahead }), 12); // twelve metres on, its wheels turned by as much
```

## The headlamps of a town's traffic thrown on its streets

`createStreetBeams` of `rendering/vehicles/street-beams.js` ([Groups and places](place.md)). The head and tail lamps of what drives through a town, thrown on its streets: each vehicle's cones are drawn from above into a small map round the viewer, which the town's ground and walls read beside that of the street lamps (`city-material.js`). So kerbs, pavements and house fronts are lit as the road is, each in its own colour, and no lamp is added to the scene.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetBeams } from 'roamwright/rendering/vehicles/street-beams.js';

const beams = createStreetBeams({ renderer, uniforms: cityUniforms() });
beams.begin(camera); // each frame
beams.put(4, -10, 0, 1.8, 4.4, { head: 1, tail: 0.4 }); // a car: where it is, the way it heads, its breadth and its length
beams.draw(true);
```

**Gives back:** `ready` is kept once the card can draw it: a dusk that waits for it holds no frame. Once a frame `begin`, then `put` for every vehicle: its middle and the way it heads (`yaw`, 0 towards +z), its breadth and length in metres, and how bright its lamps are, `turn` 1 for the left indicator and -1 for the right; then `draw`, before the scene; not `on` by day, when nothing is drawn or read. **Ends:** `dispose()`.

## The streets of a town of today full of life, people and traffic together, by one call

`fillCityStreets` of `rendering/vehicles/city-streets.js` ([A world](world.md)). The life in the streets of a town of today, as one call: what drives and who walks, minding each other at the lights and the crossings. Workers make them, and they come once the town itself has been seen.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterLand } from 'roamwright/geometry/towns/quarter-land.js';
import { standCityQuarter } from 'roamwright/rendering/towns/city-in-world.js';
import { fillCityStreets } from 'roamwright/rendering/vehicles/city-streets.js';
import { createWorld } from 'roamwright/rendering/world/world.js';

const quarter = planQuarter({ seed: 7 });
let city = null,
  streets = null;
await createWorld({
  name: 'The quarter',
  land: () => quarterLand({ quarter, river: null }),
  workers: { script: new URL('./worker.js', import.meta.url) }, // it does `todayJobs()` and `vehicleJobs()` besides a world's own
  ...{ houses: false, people: false },
  build(world) {
    city = standCityQuarter({ world, quarter });
    streets = fillCityStreets({ world, city, quarter, traffic: { count: 60 }, people: { count: 300, city: 'american', season: 'cool' } });
  },
  onFrame(seconds) {
    city?.update();
    streets?.update(seconds);
  },
});
```

**Gives back:** `update`, once a frame after the city's: moves and draws all of them; true once every one of them is there. `life` is null until then. `raised()`: how much of it `all` stands, from 0 to 1, and how much of whoever is `inSight`, for `world.tellRaised`. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## The traffic of a town of today: cars, buses, trams, bicycles, parked cars and lights

`createCityTraffic` of `rendering/vehicles/city-traffic.js` ([A world](world.md)). All that drives through a quarter of a town of today, as one call: cars, vans, lorries and bicycles at will, trams and buses on their rounds with the tram's rails and wires, cars standing in their bays, bicycles at their stands, and the traffic lights they mind. Workers make the vehicles; they are in the streets once `ready` is kept.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createCityTraffic } from 'roamwright/rendering/vehicles/city-traffic.js';

const quarter = planQuarter({ seed: 7 }),
  uniforms = cityUniforms(), // these two are what `standCityQuarter` gives, where it stands the quarter
  glassUniforms = cityGlassUniforms(uniforms, null),
  traffic = createCityTraffic({ quarter, group: scene, uniforms, glassUniforms, renderer, scene, camera, pool, count: 60, seed: 7 });
await traffic.ready;
// each frame: false by day; what `createStreetLife` is told of time comes back
const seconds = traffic.update(dt, false);
```

**Gives back:** `walkers.on`, which `createStreetLife` gives, tells the drivers who is on a crossing. `setReach`: `reach` times this, for a slower device. `update`, once a frame, moves and draws everything and gives back the town's own clock, seconds.

## Inner parts that several share

- `rendering/vehicles/vehicle-ground.js`: The dark a vehicle leaves on the road under it, where the sky does not reach, deepest where its tyres touch.
