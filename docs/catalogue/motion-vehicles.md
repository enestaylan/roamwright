---
title: motion/vehicles
---

# motion/vehicles

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/vehicles/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## How a vehicle lies on its way, on slopes and round bends

`layOnWay` of `motion/vehicles/vehicle-rolling.js` ([Matter and motion](matter.md)). How a vehicle that is drawn or driven lies on its way: its body along the line between its axles, on the slope there, its foremost axle turned to where it is drawn, and a little rocking on a rough road. All of it follows from the way and the metres gone, so that a scene can be wound back. Worker-safe.

```js
import { layOnWay, pointOnVehicle, straightWay, vehicleLie } from 'roamwright/motion/vehicles/vehicle-rolling.js';

const road = straightWay((x, z) => Math.sin(z / 9) * 0.5);
const lie = layOnWay(ahead => road(20 + ahead), { fore: 1.2, aft: -1.2, drawn: 3.4 }, 20, vehicleLie());
const lantern = pointOnVehicle(lie, { side: 0.9, up: 1.8, ahead: 1 });
```

**Gives back:** `lie`.

## Public, without an example yet

- `motion/vehicles/riders-aboard.js`: People carried on something that moves and turns under them (`createRidersAboard`): a coach's driver on the bench and its guards on the ledges, a crew at their posts.
- `motion/vehicles/vehicle-reach.js`: Where a vehicle's axles are along it, and where those stand that draw it, from the joints of its moving parts: what `layOnWay` (motion/vehicles/vehicle-rolling.js) lays it on its way by.
