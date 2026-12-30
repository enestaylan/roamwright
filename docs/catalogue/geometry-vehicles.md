---
title: geometry/vehicles
---

# geometry/vehicles

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/vehicles/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bed of planks on an axle, with sides, to make a cart of my own

`axle` of `geometry/vehicles/cart-frame.js` ([Parts](part.md)). What a cart or a wagon stands and is loaded on: its axles, the frame that holds them together, the bed of planks, and the sides round it. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { axle, bed, sides } from 'roamwright/geometry/vehicles/cart-frame.js';

const cart = new GeometryBuilder();
const under = axle(cart, { high: 0.8, wide: 1 }); // as high as wheels of 0.8 m carry it
const { deck } = bed(cart, { at: under.bed.at, long: 1.4, wide: 0.8 });
sides(cart, { at: deck.at, fits: deck, high: 0.25 });
```

## A bicycle, or a thin wheel with spokes for a light vehicle

`spokedWheel` of `geometry/vehicles/bicycle.js` ([Parts](part.md)). The parts of a bicycle: `spokedWheel`, a thin tyre with wires to its hub, `carrierBox`, in which a cook's dishes are carried, and `cycleFrame`, the tubes, fork, bars, saddle and cranks between two of them. Worker-safe.

```js
import { spokedWheel } from 'roamwright/geometry/vehicles/bicycle.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
spokedWheel(into, { radius: 0.3, spokes: 12 }); // it stands on the ground, by itself
```

## A boat at a quay that fries fish, or sells fruit or flowers, lit all evening

`sellingBoat` of `geometry/vehicles/selling-boat.js` ([Wholes](whole.md)). Boats that lie at a quay and sell from their decks: a broad hull with a counter towards the land, a roof over it and strings of bulbs from bow to stern. One that fries fish, one heaped with fruit, one with flowers; any goods, colours and name. A row of `sellingBoat` is one of `createMooredBoats`.

```js
import { SELLING_BOATS, sellingBoat, sellingFolk, sellingGlows, sellingQueue } from 'roamwright/geometry/vehicles/selling-boat.js';

const quay = [[0, 0], [60, 4]]; // its edge, the water to the right of it
const boats = [
  sellingBoat('fryer', { on: quay, at: 8, name: 'FISH & BREAD', hull: 0x20497a }),
  sellingBoat('fruit', { on: quay, at: 24, name: 'ORANGES', paint: 0x2f6a3a }),
  sellingBoat({ ...SELLING_BOATS.flowers, long: 6 }, { on: quay, at: 40, paint: 0x8a3a5a }),
];
const glows = boats.flatMap(boat => sellingGlows(boat)); // her light on the paving, for `lightStreets`
const folk = boats.flatMap(boat => sellingFolk(boat, { buyers: 5 })); // who sells, who is served and who eats, for `createStreetLife`'s `stayers`
const queues = boats.map(boat => sellingQueue(boat)); // the lines of who queues, for `waitingLine` (geometry/towns/who-waits.js)
```

**Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A car, a bus, a lorry, a tram of today or a vehicle of my own

`buildVehicle` of `geometry/vehicles/vehicle-build.js` ([Wholes](whole.md)). Builds a vehicle of today from the recipe of its kind (`vehicle-kinds.js`): its body, cut into panels, with all that is fixed to it and seen in it, at five levels of detail, ready to be drawn many times over; and tells its shape: where its axles and its seats are. Worker-safe.

```js
import { buildVehicle } from 'roamwright/geometry/vehicles/vehicle-build.js';

buildVehicle('saloon', 0).triangles; // near, in full
buildVehicle('saloon', 2).triangles; // far off
```

**Gives back:** Its corners about the middle of its length on the road, facing +z. `face`: what each belongs to (`VEHICLE_FACE`); `wheel`: `[z, y, x]` of the axle a wheel's corner turns about, `y` 0 for all else and `x` 0 where the wheel does not steer; `mark`: as `VehicleMesh#corner` takes it; `glass`: the same of the panes and lenses one sees through, near by only.

## A cart, a wagon or a coach, of the engine or of my own parts

`buildCart` of `geometry/vehicles/cart-kinds.js` ([Wholes](whole.md)). The engine's carts, wagons and coaches, each a recipe of the parts in this folder, and the one call that builds one: one of these, or a world's own.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildCart } from 'roamwright/geometry/vehicles/cart-kinds.js';

const yard = new GeometryBuilder();
buildCart(yard, 'tiltWagon', { wood: 0x6f4a35, tilt: { cloth: 0x7f9a8a } });
```

**Gives back:** The joints of each part.

**Made of:**

- `geometry/vehicles/cart-cover.js`: What stands over a bed or on it: a tilt of canvas on hoops, and a bench for whoever drives.

## A coach body with panels, windows and a roof, to make a carriage or a caravan of my own

`coachBody` of `geometry/vehicles/coach-body.js` ([Parts](part.md)). The body of a coach, a carriage or a caravan: a box of posts and rails with a floor, panels, shutters or curtains between the posts, and its roof. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { coachBody, coachRoof } from 'roamwright/geometry/vehicles/coach-body.js';

const yard = new GeometryBuilder();
const { top } = coachBody(yard, { long: 2.2, wide: 1.4, high: 1.4, bays: 2, tuck: 0.12 });
coachRoof(yard, { at: top.at, fits: top, rise: 0.2, round: true });
```

## A double-deck bus, open or closed

`upperDeck` of `geometry/vehicles/upper-deck.js` ([Parts](part.md)). The upper deck of a bus as a part on the `inside` of a body: a floor over the lower roof, a wall round it with rounded corners in the vehicle's paint, rows of seats; open to the sky, covered over a part of its length, or closed all along with windows. Those who sit up there are seen from the street (its joint `seats`). Worker-safe.

```js
import { upperDeck } from 'roamwright/geometry/vehicles/upper-deck.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
upperDeck(into, { along: [0.3, 9], floor: 2.5, rows: [[1.6, 8.6]] }); // open
upperDeck(into, { along: [0.3, 9], floor: 2.5, rows: [[1.6, 8.6]], cover: [0.3, 3.4] }); // a roof over the front third
upperDeck(into, { along: [0.1, 9], floor: 2.4, rows: [[1.2, 8.6]], cover: [0, 9] }).seats.length; // closed: 40
```

## A ferry or a harbour steamer of today

`layFerry` of `geometry/vehicles/ferry.js` ([Wholes](whole.md)). The ferries of a town of today and the landing they lie at, made of a town's own faces (`city-surface.js`): double-ended hulls with one saloon or two over each other, windows all round that are alight by night, an open upper deck with a rail and seats, a wheelhouse in the middle or one at each end, a funnel, a mast. They have no name and no mark. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { FERRY, FERRY_FORMS, layFerry } from 'roamwright/geometry/vehicles/ferry.js';

const faces = new CityFaces(),
  frame = { x: 40, y: 0, z: 12, ax: 1, az: 0, nx: 0, nz: 1 }; // at the water, her bow along `ax`, `az`
layFerry(faces.place(frame)); // a river's: one saloon under an open deck, a wheelhouse in the middle
layFerry(faces.place(frame), FERRY_FORMS.harbour); // a harbour's steamer: two saloons, a wheelhouse at each end, a tall funnel
layFerry(faces.place(frame), { ...FERRY, length: 14, beam: 4.4, seats: 2, wheelhouses: 'fore', colours: { hull: 0xe6e2d6, house: 0x8a5a34 } });
```

**Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

**In `FERRY`:** `length`, `beam`, `draught`, `deck`, `upper`.

**In `FERRY_FORMS`:** `river`, `harbour`, `launch`.

## A panel, a window, a tray, a canopy, a lamp, a seat or handlebars for a vehicle of my own

`tray` of `geometry/vehicles/vehicle-fixtures.js` ([Parts](part.md)). Plain parts to put a vehicle of today, or one of days to come, together with: a panel or a pane, a tray to load, a canopy on its posts, a lamp, a seat and handlebars. Each stands on any joint of a chassis, a body or another part, `aside`, `up` and `ahead` of it by so many metres, and thins out by itself farther off. Worker-safe.

```js
import { lamp, seat, tray } from 'roamwright/geometry/vehicles/vehicle-fixtures.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { floor, front } = tray(into, { long: 2, wide: 1.2, up: 0.5 }); // half a metre over the ground
seat(into, { at: floor.at, ahead: 0.4, people: 2 });
lamp(into, { at: front.at, pair: 0.9 });
```

## A pedal cab, a rickshaw or a carrier's tricycle

`cabBench` of `geometry/vehicles/pedal-cab.js` ([Parts](part.md)). What a cab that is pedalled is made of, as parts on the `inside` of a `chassis` with one wheel ahead and two behind: `pedalFrame`, the tubes, fork, bars, saddle and cranks its driver sits on, and `cabBench`, a bench for two with its mudguards and, over it, a folding hood. With a box for goods in the bench's place it is a carrier's tricycle. Worker-safe.

```js
import { cabBench } from 'roamwright/geometry/vehicles/pedal-cab.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
cabBench(into, { wide: 1.1, hood: 0.8 }).seats.length; // 2
```

## A small boat of today: a dinghy, a fishing boat, a launch with an awning

`layWorkBoat` of `geometry/vehicles/work-boat.js` ([Wholes](whole.md)). A small boat of today that is worked or hired: an open dinghy, a fishing boat with her little wheelhouse, a launch with benches under an awning. Her hull is one round from the stem to the stern, sharp below at the bow, with her frames and boards inside; what lies about in her comes with her. By one form she is made broad or fine, sharp at both ends or cut off square.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { WORK_BOATS, layWorkBoat } from 'roamwright/geometry/vehicles/work-boat.js';

const faces = new CityFaces();
faces.place({ x: 0, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }); // her bow to +z, the water at y = 0
layWorkBoat(faces, WORK_BOATS.fishing);
layWorkBoat(faces.place({ x: 6, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }), WORK_BOATS.dinghy);
layWorkBoat(faces.place({ x: 14, y: 0, z: 0, ax: 0, az: 1, nx: -1, nz: 0 }), { ...WORK_BOATS.launch, awning: 0x2f6a5a, colours: { hull: 0x1f3a5a } });
```

**In `WORK_BOATS`:** `dinghy`, `fishing`, `launch`.

## A town's vehicles, my own among them, made without holding up the page

`vehicleJobs` of `geometry/vehicles/vehicle-jobs.js` ([Wholes](whole.md)). A town's vehicles and those who sit in them, made on workers: all kinds together are over a second's work, which no frame has. The worker of a page without a bundler is told where the packages are that this imports (runtime/workers/worker-imports.js).

```js
import { orderVehicles, vehicleJobs } from 'roamwright/geometry/vehicles/vehicle-jobs.js';

// the worker hands these to `attachWorker` (runtime/workers/worker.js)
const jobs = vehicleJobs();

// the page asks as early as it can, while the town's streets are laid out; `pool` is that of `createPool` (runtime/workers/pool.js)
const pool = { run: async (job, input) => jobs[job](input) };
const made = await orderVehicles(pool, { names: ['taxi', 'bus'] });
```

**Gives back:** The jobs by name, for `attachWorker`. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-today/worker.js](../../examples/istanbul-today/worker.js).

## A wheel for a car, a cart with an engine or a machine that drives, or a chassis with two, three or more of them

`roadWheel` of `geometry/vehicles/vehicle-running.js` ([Parts](part.md)). What a vehicle of today runs on, as parts: `chassis`, which draws a plain frame or nothing and says where the wheels and all else stand, and `roadWheel`, a tyre on its rim with the dark well round it. A wheel turns by the way the vehicle goes, and one that steers turns into the bend, since every corner of it carries its axle: nobody has to move it. Worker-safe.

```js
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';
import { chassis, roadWheel } from 'roamwright/geometry/vehicles/vehicle-running.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { wheels } = chassis(into, { long: 2.4, wide: 1.1, axles: [0.3, 2], tracks: [0, 1.1], rails: 0.06 }); // three wheels
for (const wheel of wheels) roadWheel(into, { at: wheel.at, fits: wheel });
```

**Made of:**

- `geometry/vehicles/vehicle-wheel.js`: A wheel of a vehicle of today: a tyre with its walls and its tread, a rim with spokes one looks through, and the brake behind them.

## A wheel of wood, for a cart, a barrow or a wall to lean on

`wheel` of `geometry/vehicles/cart-wheel.js` ([Parts](part.md)). The wheel of a cart, a wagon, a coach, a barrow or an engine of war: a hub turned from one block, spokes that lean out to a rim of felloes, and a tyre of iron round it; or, without spokes, a disc of planks. Worker-safe.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { wheel } from 'roamwright/geometry/vehicles/cart-wheel.js';

const yard = new GeometryBuilder();
wheel(yard, { high: 1.4, spokes: 12 });
wheel(yard, { at: new THREE.Matrix4().makeTranslation(2, 0, 0), high: 0.5, spokes: 0 }); // a disc of planks
```

## Doors, windows, painted panels, lamps, a driver's box and a roof rail for a coach of my own

`coachDoor` of `geometry/vehicles/coach-fittings.js` ([Parts](part.md)). What makes a body into a coach: its doors and windows, the lamps, the box its driver sits on, a boot, and a rail for what lies on the roof. Each finds its place on the joint it stands on, and has one by itself. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { coachBody } from 'roamwright/geometry/vehicles/coach-body.js';
import { boxSeat, coachDoor, roofRail } from 'roamwright/geometry/vehicles/coach-fittings.js';

const yard = new GeometryBuilder();
const { sides, front, top } = coachBody(yard, { long: 2.4, high: 1.5 });
coachDoor(yard, { at: sides[0].at, fits: sides[0], ahead: 0.2 });
boxSeat(yard, { at: front.at, fits: front });
roofRail(yard, { at: top.at, fits: top });
```

## Mirrors, number plates, lamps, handles or a sign on a vehicle's body

`plates` of `geometry/vehicles/vehicle-fittings.js` ([Parts](part.md)). What is fixed to the skin of a vehicle of today, each a part on the `skin` of a body (`vehicle-bodywork.js`): mirrors, plates, the lit sign of a line, what lies behind the glass of its lamps, and its trim: handles, wipers, rails, pipes. Each finds its own place on the skin, so that it fits a body of any shape. Worker-safe.

```js
import { plates } from 'roamwright/geometry/vehicles/vehicle-fittings.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';
import { plainBody } from 'roamwright/geometry/vehicles/vehicle-plain-body.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { skin } = plainBody(into, { long: 4.2, axles: [0.8, 3.4] });
plates(into, { at: skin.at, fits: skin, front: 0.45, rear: 0.6 });
```

**Made of:**

- `geometry/vehicles/vehicle-lamps.js`: What lies behind the glass of a car's lamps: projecting lenses in their rings, the strip that burns by day, the lamps for turning, and at the rear the bars of light behind the red.

## Seats, a dashboard and a steering wheel, or the inside of a bus

`carSeats` of `geometry/vehicles/vehicle-inside.js` ([Parts](part.md)). What is seen through the windows of a vehicle of today, as parts on the `inside` of a body or a chassis: `carSeats`, with the dashboard and the wheel, `doorCards`, and `busRoom` with rows of seats, poles and lamps. They are drawn near by only, but tell at every distance where people sit (their joints `seats`, the driver's first), and `rendering/vehicles/vehicle-riders.js` seats them there. Worker-safe.

```js
import { carSeats } from 'roamwright/geometry/vehicles/vehicle-inside.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { seats } = carSeats(into, { hip: 0.5, front: 1.6, rear: 2.5, dash: 1.1 }); // metres behind the nose
```

## Shafts, a pole, a yoke or collars for a beast to pull by

`pole` of `geometry/vehicles/cart-draught.js` ([Parts](part.md)). What a cart or a wagon is drawn by: a pair of shafts for one beast, a pole for a team, the yoke of oxen and the collars and traces of horses. Each gives the places where its beasts stand. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { pole, yoke } from 'roamwright/geometry/vehicles/cart-draught.js';

const harness = new GeometryBuilder();
const { tip } = pole(harness, { long: 3.4, high: 1.3 });
const { beasts } = yoke(harness, { at: tip.at, beasts: 2 }); // where the oxen stand
```

## Soot, mud or peeling paint in patches on a coach, a wagon or a door; a roof of battered sheets of copper or iron

`facePatches` of `geometry/vehicles/coach-wear.js` ([Parts](part.md)). What a hard road leaves on a coach's body: soot and mud in patches over its paint, and the battered sheets its roof was mended with. Each lies on a face of the body, or on any other flat one. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { coachBody, coachRoof } from 'roamwright/geometry/vehicles/coach-body.js';
import { facePatches, roofSheets } from 'roamwright/geometry/vehicles/coach-wear.js';

const yard = new GeometryBuilder();
const { sides, top } = coachBody(yard, { long: 2.4 });
for (const side of sides) facePatches(yard, { at: side.at, fits: side, count: 14, tones: [0x1c1612, 0x3a2214] }); // it drove through a fire
const roof = coachRoof(yard, { at: top.at, fits: top });
roofSheets(yard, { at: roof.top.at, fits: roof.top, tones: [0x8f5236, 0x5c6e58] });
```

## Springs under a body, a step or a brake, for a coach or a wagon of my own

`springs` of `geometry/vehicles/coach-running.js` ([Parts](part.md)). What carries a coach's body and stops it: the springs between the frame and the body, steps and ledges on its sides, and brakes on the wheels. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright';
import { frame } from 'roamwright/geometry/vehicles/cart-frame.js';
import { coachBody } from 'roamwright/geometry/vehicles/coach-body.js';
import { springs } from 'roamwright/geometry/vehicles/coach-running.js';

const yard = new GeometryBuilder();
const under = frame(yard, { track: 1.6 });
const { top } = springs(yard, { at: under.bed.at, fits: under.bed, apart: 1.8 });
coachBody(yard, { at: top.at, long: 2.4 }); // hangs on them
```

## The body of a car, a van or a bus, or a closed box to carry goods in

`cargoBox` of `geometry/vehicles/vehicle-bodywork.js` ([Parts](part.md)). The body of a vehicle of today as two parts: `bodywork`, a skin of sheet metal cut into its panels, panes and lamps, with a cabin on it or with windows of its own, and `cargoBox`, a closed box on a frame. On their joints stand the wheels, the lamps, mirrors and plates (`vehicle-fittings.js`) and the seats (`vehicle-inside.js`). All are written into the meshes that `buildVehicle` hands them. Worker-safe.

```js
import { cargoBox } from 'roamwright/geometry/vehicles/vehicle-bodywork.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const { roof } = cargoBox(into, { long: 2.4, wide: 1.7, low: 0.5, high: 2.2 });
```

**Made of:**

- `geometry/vehicles/vehicle-box-drawings.js`: What is cut into the skin of a vehicle that is one box from its nose to its tail: a van, a lorry's cab and its load, a bus, a car of a tram.

## The body of a van, a cab, a shuttle or a bus of my own from a few measures

`plainBody` of `geometry/vehicles/vehicle-plain-body.js` ([Parts](part.md)). A body for a vehicle of one's own that takes a handful of measures and no drawing: `plainBody`, a van, a carrier's cab, a shuttle or a bus, with a windscreen, a row of windows, doors, lamps and a grille where its measures put them. The skin is that of `bodywork` (`vehicle-bodywork.js`), so mirrors, plates, lamps and seats stand on it as on any other. Worker-safe.

```js
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';
import { plainBody } from 'roamwright/geometry/vehicles/vehicle-plain-body.js';

const into = { mesh: new VehicleMesh(), glass: new VehicleMesh(), level: 0 }; // as near as can be
const shuttle = plainBody(into, { long: 5.2, wide: 1.9, high: 2.3, windows: 4, doors: 1, axles: [0.9, 4.2] });
```

## The vehicles of a street of today, and one of my own among them

`vehicleKind` of `geometry/vehicles/vehicle-kinds.js` ([Wholes](whole.md)). The vehicles of a town of today, each a recipe of parts: cars (`vehicle-cars.js`), a van, a lorry, a bus and the cars of a tram (`vehicle-large.js`), and a bicycle. They are of no maker and carry no name. A world tells of its own with `defineKind`; from then on the streets, the bays and the fleet know them as they know these. Worker-safe.

```js
import { vehicleKind } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const saloon = vehicleKind('saloon');
defineKind('vehicle', 'longSaloon', { ...saloon, recipe: { ...saloon.recipe, body: { ...saloon.recipe.body, long: 5.4 } } });
```

**Gives back:** Its row. **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js), [times-square/streets.js](../../examples/times-square/streets.js).

**Made of:**

- `geometry/vehicles/vehicle-cars.js`: The cars of a town of today as rows of numbers: a small hatchback, a saloon, an estate, a tall family car, and a taxi low and tall.
- `geometry/vehicles/vehicle-large.js`: The large vehicles of a town of today as rows of numbers: a van, a delivery lorry, a bus and the cars of a tram.
- `geometry/vehicles/vehicle-recipe.js`: The recipe of a car, a van, a bus or a car of a tram from its row of numbers: the parts such a vehicle always has, in the order they are written, each told its own of the numbers.

## The wood, iron and cloth of a cart, a mill or a crane I build myself

`beam` of `geometry/vehicles/part-stuffs.js` ([Parts](part.md)). What the parts of a cart, a mill or a gate share: the builder of each stuff they are made of, the frame they are built in, a sawn timber from one place to another, a lattice of iron, and a thing turned on a lathe. Worker-safe.

```js
import { beam } from 'roamwright/geometry/vehicles/part-stuffs.js';

beam(into, [[0, 1, -1], [0, 1, 1]], [0.12, 0.16], [0.3, 0.2, 0.12]);
```

## What a car's paint, glass, lamps and tyres are told apart by

`VehicleMesh` of `geometry/vehicles/vehicle-mesh.js` ([Matter and motion](matter.md)). What the triangles of a vehicle are gathered in, and what a face of one can be. Worker-safe.

```js
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const mesh = new VehicleMesh();
```

## Where the feet, the hands and the seat of a cyclist belong

`BICYCLE_AT` of `geometry/vehicles/rider-on-bicycle.js` ([Matter and motion](matter.md)). Where a rider and a bicycle meet, by itself: the crowd's poses, which every page with people loads, need the places and not the bicycle.

```js
import { BICYCLE_AT } from 'roamwright/geometry/vehicles/rider-on-bicycle.js';

const { saddle, grips, pedal } = BICYCLE_AT;
```

**In `BICYCLE_AT`:** `saddle`, `grips`, `crank`, `pedal`, `step`, `gear`.

## Inner parts that several share

- `geometry/vehicles/vehicle-body.js`: The bodies of vehicles of today as two forms that a grid can be laid on: the body itself, with its nose, its flanks and its tail, and the cabin that stands on it.
- `geometry/vehicles/vehicle-drawings.js`: What is cut into the skin of a car: its panes, lamps, grilles and wheel arches, and the gaps between its panels, each an outline of a few numbers of its kind (`vehicle-kinds.js`).
- `geometry/vehicles/vehicle-parts.js`: What is fixed to the body of a vehicle of today, or lies in it: mirrors on their feet, cushions, boxes, bars and tubes.
