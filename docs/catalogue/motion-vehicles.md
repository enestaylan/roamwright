---
title: motion/vehicles
---

# motion/vehicles

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/vehicles/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A driver on the bench of a coach, and people who stand on a moving cart

`createRidersAboard` of `motion/vehicles/riders-aboard.js` ([Wholes](whole.md)). People carried on something that moves and turns under them (`createRidersAboard`): a coach's driver on the bench and its guards on the ledges, a crew at their posts. Each keeps a seat given in the vehicle's own frame, so that all of them go round a bend together. It is ticked after the vehicle has been moved, which may be after the cast was posed: the figures are taken along by what the seat has moved since, and no one is a frame behind the plank they stand on. Metres, seconds and radians.

```js
import * as THREE from 'three';
import { createRidersAboard } from 'roamwright/motion/vehicles/riders-aboard.js';

const coach = new THREE.Group();
const riders = createRidersAboard();
riders.board(actor, coach, [0, 2, 4]); // his place on it
```

**Gives back:** `board(a, vehicle, [x, y, z], { yaw, seconds })` gives an actor a seat of an Object3D (its place in the vehicle's frame, and the way it faces there, 0 the vehicle's own), climbing to it over `seconds` (0: there at once); `alight(a, x, y, z, seconds)` sets it down at a place of the world, where it stands on the ground again and is free; `clear()` lets everyone go. An actor's `aboard` is true meanwhile: what it stands on may move under it.

## How a vehicle lies on its way, on slopes and round bends

`layOnWay` of `motion/vehicles/vehicle-rolling.js` ([Matter and motion](matter.md)). How a vehicle that is drawn or driven lies on its way: its body along the line between its axles, on the slope there, its foremost axle turned to where it is drawn, and a little rocking on a rough road. All of it follows from the way and the metres gone, so that a scene can be wound back. Worker-safe.

```js
import { layOnWay, pointOnVehicle, straightWay, vehicleLie } from 'roamwright/motion/vehicles/vehicle-rolling.js';

const road = straightWay((x, z) => Math.sin(z / 9) * 0.5);
const lie = layOnWay(ahead => road(20 + ahead), { fore: 1.2, aft: -1.2, drawn: 3.4 }, 20, vehicleLie());
const lantern = pointOnVehicle(lie, { side: 0.9, up: 1.8, ahead: 1 });
```

**Gives back:** `lie`.

## Where a cart's axles are and where its horses stand

`vehicleReach` of `motion/vehicles/vehicle-reach.js` ([Parts](part.md)). Where a vehicle's axles are along it, and where those stand that draw it, from the joints of its moving parts: what `layOnWay` (motion/vehicles/vehicle-rolling.js) lays it on its way by. Worker-safe.

```js
import { splitMoving } from 'roamwright/geometry/builder/moving-parts.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { vehicleReach } from 'roamwright/motion/vehicles/vehicle-reach.js';

const houseKit = createHouseKit({ shapes: createUnitShapes() });
const { movingVehicle } = createProps({ houseKit, shapes: createUnitShapes(), vnoise: createNoise(5).vnoise, hash: createHash(5) });
const wagon = movingVehicle({ kitNew: houseKit.kitNew, takeApart: splitMoving }, mulberry32(4), 'oxWagon');
const { beasts, fore, aft } = vehicleReach(wagon);
```

**Gives back:** Metres from its middle: where its beasts stand, its last axle, its foremost one, and where it is drawn from.
