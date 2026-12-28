---
title: Make a machine
---

# Make a machine

A machine is built like any other thing: from parts that stand on one another's joints ([Make a new kind](make-a-new-kind.md)). What it has besides is movement, and that follows from its parts. A wheel knows how high it is, so it rolls as far as the ground it covers. An axle that steers takes its wheels and its pole with it. You say which part does what, and drive it. A crane, a gate or a siege engine goes by itself: [What turns, lifts and opens](#what-turns-lifts-and-opens).

This page shows carts, wagons and coaches first, then [vehicles of today](#a-vehicle-of-today), then [ships and boats](#a-ship-or-a-boat).

## Stand one somewhere

```js
import { GeometryBuilder } from 'roamwright';
import { buildCart } from 'roamwright/geometry/vehicles/cart-kinds.js';

const into = new GeometryBuilder();
buildCart(into, 'cart');
buildCart(into, 'wagon', { wood: 0x6f4a35 }); // one word for all its wood
buildCart(into, 'tiltWagon', { tilt: { cloth: 0x7f9a8a, hoops: 7 }, foreWheels: { spokes: 8 } });
buildCart(into, 'cart', { wheels: { broken: 0.3 }, shafts: null }); // a wreck
```

The kinds are `cart`, `handcart` (for one person between its shafts, who draws it or, turned about, pushes it), `wagon`, `tiltWagon` and `flatbed` as they stand unharnessed, and `oxCart`, `oxWagon`, `horseWagon` and `coach` as a team draws them. Each stands on the ground round the origin, its front to +z.

The props of a town load them too: `propVehicle(kit, random, 'wagon', { load: 'barrels' })` of `createProps` takes the same words, and `load` is `sacks`, `crates`, `barrels`, `stores`, `sheaves` or null.

## Make one of your own

This little cart has wheels of planks. It is told to the engine once, and is then built, loaded and driven by its name.

```js
import { GeometryBuilder } from 'roamwright';
import { shafts } from 'roamwright/geometry/vehicles/cart-draught.js';
import { axle, bed, sides } from 'roamwright/geometry/vehicles/cart-frame.js';
import { buildCart } from 'roamwright/geometry/vehicles/cart-kinds.js';
import { wheel } from 'roamwright/geometry/vehicles/cart-wheel.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('vehicle', 'plankCart', {
  recipe: {
    axle: { part: axle, high: 0.8, wide: 1 }, // it stands on wheels 0.8 m high
    wheels: { part: wheel, on: 'axle.ends', spokes: 0 },
    bed: { part: bed, on: 'axle.bed', long: 1.4, wide: 0.8 },
    sides: { part: sides, on: 'bed.deck', high: 0.25 },
    handles: { part: shafts, on: 'bed.front', long: 1.1, wide: 0.6 },
  },
  moves: { wheels: 'rolls' },
});

buildCart(new GeometryBuilder(), 'plankCart', { wood: 0x8a6a48 });
```

To change one of the engine's, spread its recipe: `{ ...CARTS.wagon.recipe, bench: null }`.

## The parts

| Part            | File in `geometry/vehicles/` | What stands on it                 | What it takes, besides wood and iron                                |
| --------------- | ---------------------------- | --------------------------------- | ------------------------------------------------------------------- |
| `wheel`         | `cart-wheel.js`              | `hub`                             | `high`, `thick`, `spokes`, `dish`, `hub`, `cap`, `broken`           |
| `axle`          | `cart-frame.js`              | `ends` for wheels, `front`, `bed` | `wide`, `high`, `thick`                                             |
| `frame`         | `cart-frame.js`              | `fore` and `aft` for axles, `bed` | `axles`, `track`, `bolster`, `thick`                                |
| `bed`           | `cart-frame.js`              | `deck`, `front`, `edge`           | `long`, `wide`, `planks`, `gone` (of a wreck)                       |
| `sides`         | `cart-frame.js`              | `top`, `front`                    | `high`, `boards`, `gap`, `staves`, `flare`, `front`, `tail`, `gone` |
| `shafts`        | `cart-draught.js`            | `tip`                             | `long`, `wide`, `high`, `narrows`, `propped`                        |
| `pole`          | `cart-draught.js`            | `tip`, `bar`                      | `long`, `high`, `reaches`, `bar`, `bars`                            |
| `yoke`          | `cart-draught.js`            | `beasts`                          | `beasts`, `apart`, `over`, `bow`                                    |
| `collars`       | `cart-draught.js`            | `beasts`                          | `apart`, `back`, `drop`, `leather`                                  |
| `paddedHarness` | `cart-draught.js`            | `neck`                            | `horse`, `neck`, `tip`, `side`, `bar`, `tree`                       |
| `tilt`          | `cart-cover.js`              | `crown`                           | `high`, `hoops`, `over`, `cloth`, `rope`                            |
| `bench`         | `cart-cover.js`              | `seat`                            | `wide`, `deep`, `back`, `high`                                      |

A coach has these besides:

| Part          | File in `geometry/vehicles/` | What stands on it                                                  | What it takes                                                                                         |
| ------------- | ---------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `springs`     | `coach-running.js`           | `top`                                                              | `wide`, `apart`, `long`, `high`, `leaves` (0 hangs the body on straps of leather)                     |
| `coachBody`   | `coach-body.js`              | `top`, `floor`, `front`, `back`, `sides`, `left`, `right`, `lamps` | `long`, `wide`, `high`, `bays`, `fill`, `sill`, `tuck`, `lozenge`, `paint`, `panels`, `gilt`, `glass` |
| `coachRoof`   | `coach-body.js`              | `top`                                                              | `rise`, `round`, `over`, `cloth`                                                                      |
| `coachDoor`   | `coach-fittings.js`          | `step`, `sill`                                                     | `ahead`, `wide`, `high`, `window`                                                                     |
| `coachWindow` | `coach-fittings.js`          | `pane`                                                             | `ahead`, `up`, `wide`, `high`, `glass`                                                                |
| `panelRow`    | `coach-fittings.js`          |                                                                    | `count`, `long`, `up`, `high`, `lozenge`, `paint`, `gilt`                                             |
| `coachLamp`   | `coach-fittings.js`          | `flame`                                                            | `high`, `proud`, `lit`                                                                                |
| `boxSeat`     | `coach-fittings.js`          | `seat`, `foot`                                                     | `wide`, `long`, `up`, `high`, `deep`                                                                  |
| `coachBoot`   | `coach-fittings.js`          | `lid`                                                              | `wide`, `long`, `high`, `up`, `leather`                                                               |
| `roofRail`    | `coach-fittings.js`          | `deck`                                                             | `long`, `wide`, `high`, `posts`, `ends`                                                               |
| `coachStep`   | `coach-running.js`           | `tread`                                                            | `ahead`, `long`, `deep`, `drop`, `ring`                                                               |
| `brake`       | `coach-running.js`           | `shoe`                                                             | `high`, `inward`                                                                                      |
| `facePatches` | `coach-wear.js`              |                                                                    | `count`, `tones`, `low`, `ahead`, `lies` (on a roof): soot, mud or bare wood in patches               |
| `roofSheets`  | `coach-wear.js`              |                                                                    | `count`, `tones`, `over`, `askew`: a roof mended with sheets of metal                                 |

A part takes its measures from the joint it stands on where you give none: a wheel is as high as its axle asks, sides are as long as their bed. Each can be had alone. `wheel(into, { high: 1.4, spokes: 12 })` stands one on the ground for a wall to lean on.

## Let it go

A kind's `moves` names the parts that move. `rolls` turns a part on its axle by the ground covered, `steers` turns it to where the vehicle is drawn, and `gives` lets it sway on its springs, each with everything that stands on it.

`createVehicleTrains` draws up to so many of one kind, each moving part of all of them in one draw. Hand it the way, and it does the rest: the body lies on the slope between its axles, the fore axle turns into a bend before the body does, and each wheel turns by its own height.

```js
import { Group } from 'three';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { createVehicleTrains } from 'roamwright/rendering/vehicles/vehicle-train.js';

const shapes = createUnitShapes();
const houseKit = createHouseKit({ shapes });
const props = createProps({ houseKit, shapes, vnoise: createNoise(7).vnoise, hash: createHash(7) });
const { kitInstanced } = createHouseKitMeshes();
const { makeVehicles } = createVehicleTrains({ kitNew: houseKit.kitNew, kitInstanced, movingVehicle: props.movingVehicle });

const road = new Group();
const wagons = makeVehicles(road, 2, 'oxWagon', mulberry32(3));
const placeAt = metres => ({ x: Math.sin(metres / 20) * 6, y: 0, z: metres }); // your road, or a path over your ground

// each frame, `gone` metres on
const gone = 12;
wagons.begin();
wagons.follow(ahead => placeAt(gone + ahead), gone);
wagons.follow(ahead => placeAt(gone - 9 + ahead), gone);
wagons.end();
```

`wagons.beasts` has the places of the team before the wagon's middle, so that whoever draws oxen or horses knows where they go. `createRoadTrafficRenderer` does all of this for a land's roads: a convoy's members are `'walker'`, `'rider'` or a vehicle by its kind, and as many oxen walk before it as its yoke has room for.

How a vehicle lies on its way is `layOnWay` of `motion/vehicles/vehicle-rolling.js`. It is worked out from the way and the metres gone, so a scene can be wound back. The same module has `straightWay(heightAt, { x, z, heading })`, a straight road over your ground, and `pointOnVehicle(lie, { side, up, ahead })`, where a point of the vehicle is: `follow` returns the `lie`, so a rope can be tied to a pole's tip.

## One by itself

A scene has often only one of a kind, and wants to seat people in it, hang a light on it or take a wheel off. `createMovingWhole` draws one as nodes. This carriage is the engine's coach without its driver's box, on straps instead of springs:

```js
import { MeshStandardMaterial, PointLight } from 'three';
import { GeometryBuilder } from 'roamwright';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';
import { createMovingWhole } from 'roamwright/rendering/vehicles/moving-whole.js';

const paint = new MeshStandardMaterial({ vertexColors: true });
const carriage = createMovingWhole(CARTS.coach, {
  newInto: () => new GeometryBuilder(),
  meshesOf: (into, parent) => into.mesh(paint, parent),
  options: { paint: 0x2f4a3a, gilt: 0xcaa050, springs: { leaves: 0 }, box: null },
});

const [body] = carriage.nodes.body; // it sways, and so does what you hang on it
const light = new PointLight(0xffc070, 4, 8);
light.applyMatrix4(carriage.joints.lamps[0].flame.at);
body.add(light);
carriage.nodes.wheels[0].visible = false; // it lost a wheel

carriage.follow(ahead => ({ x: 0, y: 0, z: 30 + ahead }), 30); // each frame: thirty metres on
```

`nodes` has the moving parts by name, one for each place, and `nodes.still` the rest. `joints` are measured in the node their part moves with. `move({ travel: 3 })` rolls the wheels where the carriage stands. For a renderer of your own, `splitMoving(newInto, recipe, moves)` (`geometry/builder/moving-parts.js`) builds what stands still and each moving part apart; its `places` say which part each stands `on`, `at` which place in it, and how `high` it is there.

## A vehicle of today

Cars, vans, buses and bicycles are recipes as well, of parts with panes, lamps and seats. They are drawn by a fleet (`rendering/vehicles/vehicle-fleet.js`), which thins each one out as it gets farther off. This minibus has a body no other has, and drives in the streets once it is told of:

```js
import { busRoom } from 'roamwright/geometry/vehicles/vehicle-inside.js';
import { plainBody } from 'roamwright/geometry/vehicles/vehicle-plain-body.js';
import { roadWheel } from 'roamwright/geometry/vehicles/vehicle-running.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createVehicleFleet } from 'roamwright/rendering/vehicles/vehicle-fleet.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('vehicle', 'minibus', {
  title: 'Minibus',
  recipe: {
    body: { part: plainBody, long: 6.4, wide: 2.05, high: 2.55, windows: 5, doors: 2, axles: [1, 4.9], radius: 0.35 },
    wheels: { part: roadWheel, on: 'body.wheels', rim: { spokes: 8 } },
    room: { part: busRoom, on: 'body.inside', along: [1.9, 6], rows: [[2, 5.8]], floor: 0.5, roof: 2.4, wide: 1.8, driver: 1.5 },
  },
  paint: [
    [0xe8e4da, 3, 0], // a colour, how often it is met, and how much metal is in it
    [0x2d6a8a, 1, 0],
  ],
  street: { length: 6.4, width: 2.05, gains: 1.2, brakes: 2.2, pace: 12, often: 4 },
});

const fleet = createVehicleFleet({ group: scene, uniforms: cityGlassUniforms(cityUniforms(), null) });
fleet.begin(camera); // each frame
fleet.put('minibus', 0, 0, 20, 0, 0, { r: 0.8, g: 0.77, b: 0.7, metal: 0, roll: 3.1, steer: 0.1, lights: 1, signals: 0, seed: 0.4, crew: 5 });
fleet.end();
```

`street` is what the traffic knows of it: how long and wide it is in metres, how fast it gathers way and brakes in m/s², its pace in m/s, how often it is met, and whether it `parks`. Leave `street` out, and it only stands where you put it. With it, `createStreetTraffic` and `standingCars` take it in among the others ([Cars, taxis and buses of today](api.md)). If your streets are planned on a worker, tell it of the kind there too: put your kinds in one module, and import that in both. The [town of today](https://enestaylan.github.io/roamwright/examples/modern-town.html?view=carrier) does so with a carrier on three wheels, in `examples/modern-town-kinds.js`.

| Part                            | File in `geometry/vehicles/` | What stands on it                                   | What it takes                                                                                 |
| ------------------------------- | ---------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `plainBody`                     | `vehicle-plain-body.js`      | `wheels`, `skin`, `inside`, `roof`, `front`, `back` | `long`, `wide`, `low`, `high`, `nose`, `soft`, `windows`, `doors`, `loads`, `axles`, `radius` |
| `bodywork`                      | `vehicle-bodywork.js`        | the same                                            | `form`, `cabin`, `drawn`: a shell by its lines, as the rows of `vehicle-cars.js` have them    |
| `cargoBox`                      | `vehicle-bodywork.js`        | `wheels`, `skin`, `roof`, `back`                    | `from`, `long`, `wide`, `low`, `high`, `axles`, `guards`                                      |
| `chassis`                       | `vehicle-running.js`         | `wheels`, `inside`, `deck`, `front`, `back`         | `long`, `wide`, `axles`, `tracks`, `radius`, `steers`, `rails`                                |
| `roadWheel`                     | `vehicle-running.js`         | `hub`                                               | `radius`, `tread`, `rim`                                                                      |
| `cycleFrame`, `spokedWheel`     | `bicycle.js`                 | see the row `bicycle`                               | the bicycle's own frame, and its wheels of wire                                               |
| `carSeats`                      | `vehicle-inside.js`          | `seats`, `head`                                     | `hip`, `front`, `rear`, `aside`, `dash`, `dashTop`, `wide`                                    |
| `busRoom`                       | `vehicle-inside.js`          | `seats`, `head`                                     | `along`, `rows`, `floor`, `roof`, `wide`, `pitch`, `driver`                                   |
| `upperDeck`                     | `upper-deck.js`              | `seats`                                             | `along`, `rows`, `floor`, `cover`: the upper deck of a bus, open, covered in part or closed   |
| `pedalFrame`, `cabBench`        | `pedal-cab.js`               | `seats`                                             | `saddle`, `high`; `wide`, `hood`: a cab that is pedalled, on a `chassis` with one wheel ahead |
| `panel`, `tray`, `canopy`       | `vehicle-fixtures.js`        | `tray`: `floor`, `front`, `back`                    | `long`, `wide`, `high`, `stuff`: `paint`, `trim`, `cloth`, `glass`, `bright`                  |
| `lamp`, `seat`, `handlebars`    | `vehicle-fixtures.js`        | `seat`: `seats`, `head`; `handlebars`: `grips`      | `size`, `pair`, `kind`; `people`, `back`, `lean`; `wide`, `high`                              |
| `mirrors`, `plates`, `lineSign` | `vehicle-fittings.js`        | nothing                                             | what a body's `skin` wears                                                                    |

A `plainBody` that is given `axles` cuts a well for each wheel: stand its wheels on `body.wheels`. An open vehicle, or one of several boxes, begins with a `chassis`, and its wheels stand on `chassis.wheels`. An axle whose track is 0 has one wheel, in the middle. The foremost axle steers, unless `steers` names another, and each wheel rolls by its own radius: `roll` and `steer` are all you say. A craft without wheels is a `plainBody` and nothing more.

## A ship or a boat

A ship is put together in the same way. All of her stands on the joints of a `hull`, and the hull tells each part how broad and how high she is where it stands: a deck reaches her sides, a shroud comes down to her rail, an oar to the water.

```js
import { GeometryBuilder } from 'roamwright';
import { boatInside } from 'roamwright/geometry/ships/ship-decks.js';
import { oars, tiller } from 'roamwright/geometry/ships/ship-fittings.js';
import { hull, rudder } from 'roamwright/geometry/ships/ship-hull.js';
import { buildShip } from 'roamwright/geometry/ships/ship-kinds.js';
import { mast, shrouds, stays, yard } from 'roamwright/geometry/ships/ship-rig.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('ship', 'fisher', {
  recipe: {
    hull: { part: hull, long: 8, wide: 2.6, open: true, stern: 'pointed', planks: 'clinker', wood: 0x8a6a48, canvas: 0x9c3b2a },
    rudder: { part: rudder, on: 'hull.stern' },
    inside: { part: boatInside, on: 'hull.deck', thwarts: [2, 0.4, -1.8] }, // metres ahead of her middle
    mast: { part: mast, on: 'hull.deck', ahead: 0.6, high: 6, yards: [[0.88, 4, 3.6]] }, // a yard 4 m wide, its sail 3.6 m deep
    yards: { part: yard, on: 'mast.yards' },
    shrouds: { part: shrouds, on: 'mast.head' },
    stays: { part: stays, on: 'mast.head' },
    tiller: { part: tiller, on: 'hull.stern' },
    oars: { part: oars, on: 'hull.sides', laid: true },
  },
});

const yardOfYours = new GeometryBuilder();
buildShip(yardOfYours, 'fisher'); // afloat on y = 0, her bow to +z, her sail set
buildShip(yardOfYours, 'fisher', { furled: true, hull: { wide: 3 }, tiller: null }); // the same words as for a cart
```

Tell the hull her length and breadth. Her depth, her sheer and the number of her planks follow, unless you say them.

On a page, a ship kit knows her by her name, and how she floats, heels and rolls follows from her hull and her sails:

```js
import { Group } from 'three';
import { createShipKit, createShipMeshes, stationShip } from 'roamwright';
import { hull } from 'roamwright/geometry/ships/ship-hull.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('ship', 'raft', { recipe: { hull: { part: hull, long: 5, wide: 2.4, rail: 0.2 } } });

const world = new Group();
const { buildShip } = createShipMeshes({ kit: createShipKit() });
const raft = buildShip('raft');
const berth = stationShip(raft, 'raft', { x: 12, z: 30, moored: true });
world.add(raft.group);
berth.update(4.2); // each frame, the seconds gone
```

`createMoorings` and `createMooredFleet` take her name for a whole harbour, and `raiseOars` lets her `oars` pull. Say how she is worked beside her name: `{ kind: 'fisher', brace: 0.3 }` braces her yards round for the wind, `rags: true` lets her sails rot, `lateenYard: 'stowed'` lowers a lateen's yard along her. The [small world](https://enestaylan.github.io/roamwright/examples/small-world.html?view=trader) has a river trader of its own at the quay, in `examples/small-world-kinds.js`.

The engine's own are rows of numbers, `SHIP_PRESETS`. To change one of its parts, ask for its recipe: `shipRecipe(SHIP_PRESETS.cog)` of `geometry/ships/ship-recipe.js`. A row of numbers is a kind too, and it can be sent to a worker as it stands. A recipe holds functions, so only its name can be: put your kinds in one module, and import that in both.

| Part                                           | File in `geometry/ships/` | Where it stands                           | What it takes                                                                                                                                                                                                                                   |
| ---------------------------------------------- | ------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hull`                                         | `ship-hull.js`            | on the water                              | `long`, `wide`, `draught`, `waist`, `rail`, `open`, `sheer`, `rake`, `stern`, `planks`, `strakes`, `fore`, `aft`, `wales`, `paint`, `windows`, `gallery`, `prow`, `sternpost`, `head`, `beak`, `outrigger`, `wood`, `boards`, `spars`, `canvas` |
| `rudder`                                       | `ship-hull.js`            | `hull.stern`                              | `wide`, `thick`                                                                                                                                                                                                                                 |
| `deck`, `bulwarks`                             | `ship-decks.js`           | `hull.deck`, `hull.rail`                  | `hatch`                                                                                                                                                                                                                                         |
| `castle`                                       | `ship-decks.js`           | `hull.fore`, `hull.aft`                   | `doors`                                                                                                                                                                                                                                         |
| `boatInside`                                   | `ship-decks.js`           | `hull.deck`                               | `thwarts`                                                                                                                                                                                                                                       |
| `roomBelow`                                    | `ship-rooms.js`           | `hull.deck`                               | `from`, `to`, `floor`, `beams`, `open`, `heels`, `lights`, `steps`                                                                                                                                                                              |
| `rowersBench`                                  | `ship-rooms.js`           | `roomBelow.floor`                         | `wide`, `high`, `stretcher`                                                                                                                                                                                                                     |
| `mast`                                         | `ship-rig.js`             | `hull.deck`, or the ground                | `ahead`, `high`, `yards`                                                                                                                                                                                                                        |
| `yard`                                         | `ship-rig.js`             | `mast.yards`                              | `sail`, `bare`                                                                                                                                                                                                                                  |
| `mastTop`, `shrouds`, `stays`, `fifeRail`      | `ship-rig.js`             | `mast.head`, `mast.foot`                  | `nest`; `count`, `climb`; `forestay`                                                                                                                                                                                                            |
| `bowsprit`                                     | `ship-rig.js`             | `hull.stem`, and it `joins` a `mast.head` | nothing                                                                                                                                                                                                                                         |
| `lateenMast`, `lateenYard`                     | `ship-lateen.js`          | `hull.deck`, `mast.yard`                  | `ahead`, `high`, `slung`; `sail`                                                                                                                                                                                                                |
| `oars`, `steeringOars`, `tiller`, `anchors`    | `ship-fittings.js`        | `hull.sides`, `hull.stern`, `hull.stem`   | `banks`, `count`, `ahead`, `gap`, `reach`, `laid`; `binnacle`; `size`                                                                                                                                                                           |
| `hatchway`, `deckhouse`, `capstan`, `windlass` | `ship-fittings.js`        | `deck.hatch`, `hull.deck`                 | `along`, `high`, `roof`; `ahead`                                                                                                                                                                                                                |
| `lookoutBasket`, `sternSweep`                  | `ship-lookout.js`         | stood by `at`                             | `wide`, `high`, `hoops`; `long`, `blade`                                                                                                                                                                                                        |
| `cableCheeks`, `cableBitt`                     | `ship-cable.js`           | stood by `at`                             | `out`, `inboard`, `apart`, `knee`, `roller`; `turns`, `turned`, `from`                                                                                                                                                                          |
| `hullShells`                                   | `hull-growth.js`          | in the ship's own frame                   | `lines`, `clusters`, `each`, `along`, `up`, `thick`                                                                                                                                                                                             |
| `pinRails`, `pumps`, `ladder`, `bitts`         | `ship-deck-gear.js`       | `mast.foot`, `hull.fore`, `hull.stem`     | `side`                                                                                                                                                                                                                                          |
| `fenders`, `nets`, `casks`, `coils`            | `ship-stores.js`          | `hull.rail`, `hull.deck`                  | `berth`; `ahead`                                                                                                                                                                                                                                |
| `flag`, `sternLantern`, `ridingLight`          | `ship-stores.js`          | `mast.head`, `hull.stern`, `mast.foot`    | `flagColour`, `lanternColour`                                                                                                                                                                                                                   |
| `hungShields`                                  | `ship-war-gear.js`        | `hull.rail`                               | `count`, `rows`, `side`, `run`, `drop`, `apart`, `out`, `round`, `tones`, `boss`                                                                                                                                                                |
| `beastHead`                                    | `ship-war-gear.js`        | `hull.stem`                               | `size`, `rise`, `reach`, `ears`, `gape`, `mane`, `wood`, `muzzle`, `metal`, `eyes`                                                                                                                                                              |

An anchor that is let down while one looks hangs from `createAnchorCable` (`rendering/ships/anchor-cable.js`): `pay(metres)` says how much of its cable is out.

A ship at her berth or at anchor rides the water with all that is on her: `createRidingGroup` (`rendering/ships/riding-group.js`) is what is drawn with her, `createRidingDeck` (`motion/ships/riding-deck.js`) the deck a visitor stands on, by the same matrix, and `createMooringLines` (`rendering/ships/mooring-lines.js`) her hawsers, which slacken and draw taut as she moves.

`joins` names a second joint, for what runs from one part to another: `{ part: stays, on: 'mizzen.head', joins: 'main.foot' }`. A mast and all that hangs on it can stand ashore as well, and an `anchor` can hang by itself.

## What turns, lifts and opens

A crane, a gate, a drawbridge, a lift or a trebuchet stands where it is and works by itself. One row each, and `createWorld` has them drawn, solid and on its search:

```js
import { createWorld } from 'roamwright';

await createWorld({
  name: 'The quay',
  roads: [{ name: 'Quay street', line: [[-60, 0], [60, 0]] }], // prettier-ignore
  machines: [
    { kind: 'crane', x: 0, z: 14, options: { legs: { high: 8 }, burden: { of: 'crate' } } },
    { kind: 'gate', x: -40, z: 0, yaw: Math.PI / 2, name: 'The west gate' }, // open from six to eight
    { kind: 'drawbridge', x: 40, z: 14, works: null, state: { open: 0.4 } }, // it stays half drawn up
  ],
});
```

In a scene of your own it is `createMachines({ parent, groundAt, machines })` (`rendering/machines/machines.js`), with `update(seconds, { hour, breeze })` each frame and `outlines` for `addHouses`. All of one make are drawn together, so ten cranes cost the draws of one. To build one that stands still into a builder, a prop's or a wall's:

```js
import { GeometryBuilder } from 'roamwright';
import { buildMachine } from 'roamwright/geometry/machines/machine-kinds.js';
import { LOOSED } from 'roamwright/motion/machines/machine-work.js';

const camp = new GeometryBuilder();
buildMachine(camp, 'trebuchet', { wood: 0x5c4a36 }, { state: LOOSED }); // its arm up, its stone gone
buildMachine(camp, 'siegeTower', { tower: { ruined: true } }, { state: { open: 0.3 } });
buildMachine(camp, 'portcullis', { wide: 4 }, { state: { haul: 2.5 } }); // hauled up two and a half metres
```

| What it does    | Kinds                                                                            | File in `geometry/machines/` |
| --------------- | -------------------------------------------------------------------------------- | ---------------------------- |
| lifts           | `crane` (sheer-legs), `jibCrane`, `towerCrane`, `lift`, `headFrame` over a shaft | `lifting-kinds.js`           |
| opens and shuts | `gate`, `slidingGate`, `portcullis`, `drawbridge`, `swingBridge`, `barrier`      | `gate-kinds.js`              |
| makes war       | `trebuchet`, `mangonel`, `ballista`, `siegeTower`, `ram`                         | `siege-kinds.js`             |
| runs on rails   | `oreTub`                                                                         | `mine-kinds.js`              |

The name of a part in `options` changes that part alone, and any other word goes to every part that takes it: `{ wide: 4 }` is a wider gateway and its grille, `{ legs: { high: 8 } }` a crane's legs and not its windlass.

In the recipe of a wall, a quay or a house it is a part like any other: `{ part: placedMachine, kind: 'ballista', on: 'wall.top', state: LOOSED }` (`placed-machine.js`).

Mills are houses with a part that moves: see [Make a house](make-a-house.md).

### One of your own

A well with a windlass, for a farm. The bucket goes down as far as you say and comes up, the drum turns by as much rope as it pays out, and the rope goes from the one to the other:

```js
import { drum, rope, trestles } from 'roamwright/geometry/machines/gear-parts.js';
import { kibble } from 'roamwright/geometry/machines/mine-parts.js';
import { hoists } from 'roamwright/motion/machines/machine-work.js';
import { winds } from 'roamwright/motion/machines/part-moves.js';
import { createMachines } from 'roamwright/rendering/machines/machines.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('machine', 'drawWell', {
  title: 'Draw-well',
  recipe: {
    frame: { part: trestles, wide: 1.1, high: 1.4, low: -7 }, // seven metres down to the water
    drum: { part: drum, on: 'frame.drum', crank: true },
    bucket: { part: kibble, on: 'frame.hook', high: 0.4, wide: 0.35, full: false },
    rope: { part: rope, on: 'bucket.eye', joins: 'frame.fall' },
  },
  moves: { drum: winds(-1), bucket: 'lifts', rope: 'ties' },
  works: hoists({ up: 6, hold: 4, down: 5, rest: 9 }), // seconds
});

const farm = createMachines({ parent: scene, groundAt, machines: [{ kind: 'drawWell', x: 4, z: -3 }] });
farm.update(seconds, { hour: 9 }); // each frame
```

To change one of the engine's, spread its row and its recipe: `{ ...MACHINES.crane, recipe: { ...MACHINES.crane.recipe, drum: { part: treadwheel, on: 'winch.drum' } } }`.

### What a part does

`moves` says how each part follows the state of the machine, a word or a movement with measures of its own (`motion/machines/part-moves.js`). What stands on a part goes with it.

| Movement                     | What it does                                                         | It follows          |
| ---------------------------- | -------------------------------------------------------------------- | ------------------- |
| `'rolls'`                    | a wheel turns by the ground covered                                  | `travel`            |
| `'winds'`, `winds(share)`    | a drum or a sheave turns by the rope that runs over it               | `haul`              |
| `'lifts'`, `lifts(share)`    | a hook, a cage or a grille goes straight up                          | `haul`              |
| `'slews'`, `slews(told)`     | a crane's jib or a bridge turns about what is upright                | `slew`              |
| `'swings'`, `swings(told)`   | a gate's leaves turn on their hinges, both to one side               | `open`              |
| `'slides'`, `slides(told)`   | a leaf is pushed aside                                               | `open`              |
| `'tips'`, `tips(told)`       | a bridge, a boom or an arm goes up at its far end                    | `open`              |
| `'sways'`, `sways({ long })` | what hangs, hangs plumb and swings a little                          | `swing`             |
| `'ties'`, `ties(isThere)`    | a rope or a chain goes from its joint to the one it `joins`          | both its ends       |
| `flies({ pace, gone })`      | what was thrown is on its way                                        | `flown`             |
| a function                   | radians about the way out of its joint, from the state and its place | what you read in it |

`told` is `{ from, to }`, how far at `open` 0 and 1 (radians, or metres for what slides), or a function of the state.

`works` says what the machine does by itself, from the moment alone, so that a scene can be wound back (`motion/machines/machine-work.js`): `hoists({ up, hold, down, rest, turn })`, `opens({ hours: [6, 20], takes })` or `opens({ every, stays, takes })`, `strikes({ every })`, `looses({ winds, waits })`, `goesToAndFro({ far, pace })`, a list of them, or a function of your own that writes in the state: `state => void (state.open = state.wind > 8 ? 0 : 1)`. With `works: null` you write in `machines[0].state` yourself. A kind's `bars` names the parts that stop a walker while it is shut.

### Its parts

| Part                   | File in `geometry/machines/` | What stands on it                                            | What it takes, besides its colours                                                        |
| ---------------------- | ---------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `trestles`             | `gear-parts.js`              | `drum`, `rope`, `fall`, `hook`                               | `wide`, `high`, `thick`, `low`                                                            |
| `drum`                 | `gear-parts.js`              | `rim`                                                        | `long`, `thick`, `spikes`, `reach`, `crank`, `wound`                                      |
| `treadwheel`           | `gear-parts.js`              | `rim`                                                        | `high`, `wide`, `long`, `thick`                                                           |
| `sheave`, `block`      | `gear-parts.js`              | `rim`; `fall`                                                | `high`, `thick`, `spokes`; `size`, `hung`                                                 |
| `rope`                 | `gear-parts.js`              | `end`                                                        | `long`, `thick`, `links` (a chain)                                                        |
| `hook`, `burden`       | `gear-parts.js`              | `eye`, `load`; `foot`                                        | `size`; `of` (`sacks`, `stone`, `crate`, `container`), `size`, `sling`                    |
| `counterweight`        | `gear-parts.js`              | `eye`, `foot`                                                | `of`, `wide`, `high`, `deep`, `hung`                                                      |
| `sheerLegs`            | `lifting-parts.js`           | `head`, `fall`, `hook`, `winch`                              | `high`, `wide`, `lean`, `guys`, `low`, `thick`                                            |
| `mast`                 | `lifting-parts.js`           | `top`, `foot`                                                | `high`, `wide`, `lattice`, `braces`                                                       |
| `jib`                  | `lifting-parts.js`           | `tip`, `fall`, `hook`, `tail`, `drum`, `lead`                | `long`, `rise`, `back`, `wide`, `low`, `lattice`, `cab`                                   |
| `guides`, `cage`       | `lifting-parts.js`           | `cage`, `ropes`, `behind`, `weight`, `head`; `eye`, `floor`  | `high`, `wide`, `deep`, `thick`, `cage`, `every`; `wide`, `deep`, `high`, `bars`          |
| `gateway`              | `gate-parts.js`              | `hinges`, `aside`, `grille`, `head`, `lifts`, `eyes`, `sill` | `wide`, `high`, `thick`, `of`, `lintel`, `over`                                           |
| `leaf`, `grille`       | `gate-parts.js`              | `edge`, `ring`; `eyes`                                       | `wide`, `high`, `thick`, `planks`, `straps`, `bars`, `clear`; `gap`, `timber`             |
| `deck`, `pier`         | `gate-parts.js`              | `corners`, `end`, `tail`; `pivot`                            | `long`, `wide`, `back`, `thick`, `rails`; `wide`, `deep`                                  |
| `barrierPost`, `boom`  | `gate-parts.js`              | `pin`; `tip`, `tail`                                         | `high`, `thick`, `way`; `long`, `back`, `thick`, `weight`, `stripes`                      |
| `trebuchetFrame`       | `siege-parts.js`             | `axle`, `winch`, `shot`                                      | `long`, `wide`, `high`, `arm`                                                             |
| `mangonelFrame`        | `siege-parts.js`             | `skein`, `winch`, `shot`                                     | `long`, `wide`, `high`, `arm`                                                             |
| `throwingArm`, `sling` | `siege-parts.js`             | `tip`, `cup`, `butt`; `pouch`                                | `long`, `short`, `thick`, `cup`; `long`, `size`                                           |
| `shot`, `shotPile`     | `siege-parts.js`             |                                                              | `of`, `size`; `count`, `size`                                                             |
| `bowStand`, `bowStock` | `siege-parts.js`             | `top`; `arms`, `string`, `winch`, `shot`                     | `high`, `wide`, `thick`; `long`, `wide`, `draw`, `skein`                                  |
| `bowArm`, `bowSlide`   | `siege-parts.js`             | `tip`; `string`, `ring`, `shot`                              | `long`, `thick`; `size`                                                                   |
| `assaultTower`         | `siege-parts.js`             | `ends` for wheels, `bridge`, `eyes`, `floors`                | `foot`, `head`, `storey`, `storeys`, `wheel`, `ruined`, `hide`                            |
| `ramHouse`, `ramLog`   | `siege-parts.js`             | `ends`, `hooks`, `log`; `eyes`                               | `long`, `wide`, `high`, `roof`, `wheel`, `axles`, `hangs`, `hide`; `long`, `thick`, `out` |
| `shaftFrame`, `kibble` | `mine-parts.js`              | `axle`, `down`, `kibble`, `lead`, `winch`; `eye`             | `high`, `wide`, `foot`, `front`, `behind`, `winch`, `aside`, `sheave`, `deep`; `full`     |
| `tub`, `railWheel`     | `mine-parts.js`              | `ends` for wheels, `load`, `front`, `tail`; `rim`            | `long`, `wide`, `high`, `wheel`, `gauge`, `full`, `of`; `thick`                           |

## What is not there yet

- **The team.** An army's or a road's oxen are placed at the joints of what they draw. Horses are placed by the world that has them.
