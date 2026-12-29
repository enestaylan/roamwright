---
title: motion/machines
---

# motion/machines

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/machines/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A crane, a gate or an engine that works by itself

`machineState` of `motion/machines/machine-work.js` ([Parts](part.md)). What machines do by themselves: a crane that lifts and lowers all day, a gate that opens in the morning, an engine that is wound and let go. Each is a function of the moment alone, `(state, reach) => void`: it reads the clock in `state` and writes there what the machine does now, which its parts move by (motion/machines/part-moves.js). So a film can go back, and two pages show the same. A kind has one in its row's `works`, or a list of them; one of your own is written the same way. Nothing here makes anything new in a frame. Worker-safe.

```js
import { hoists, machineState } from 'roamwright/motion/machines/machine-work.js';

const work = hoists({ up: 6, turn: 1.6 }), state = machineState(3);
const reach = { lift: 5 };
state.time = 12;
work(state, reach);
state.haul; // metres hauled up at twelve seconds

const drawbridge = state => void (state.open = state.hour > 7 && state.hour < 19 ? 1 : 0); // one of my own
```

**Gives back:** One that does nothing, at noon. **Shown by:** [small-world-crane.js](../../examples/small-world-crane.js).

## A door, a lift or a drawbridge that moves through set places

`createSetMotion` of `motion/machines/set-motion.js` ([Parts](part.md)). Moves the parts of a stage set (doors, lifts, wheels) along a few given places.

```js
import * as THREE from 'three';
import { createSetMotion } from 'roamwright/motion/machines/set-motion.js';

const bridge = new THREE.Group();
const motion = createSetMotion(1, pose => (bridge.rotation.x = pose[0]));
motion.play([[0, -1.4], [4, 0]]); // from up to down in four seconds
motion.tick(dt); // each frame
```

**Gives back:** `play`, `tick`, `reset`.

## A wall or a tower that leans before it falls, or a slab, a lid or a door that is heaved over on its edge

`createFootLean` of `motion/machines/heavy-lean.js` ([Parts](part.md)). Leans what is heavy about its foot or its edge, as a scene tells it: a tower that groans, sinks and hangs over before it falls, a slab that people heave over against a wall. How fast it goes is the caller's: rows of a cue (`createSetMotion`), its own weight (`createTopple`, motion/physics/topple.js) or the hands that push it.

```js
import { Group, Mesh, BoxGeometry, Vector3 } from 'three';
import { createEdgeTurn, createFootLean } from 'roamwright/motion/machines/heavy-lean.js';

const tower = new Mesh(new BoxGeometry(4, 12, 4).translate(30, 6, 8)), // built where it stands
  lean = createFootLean(tower, { axis: new Vector3(0, 0, 1) });
lean(0.07, 0.3); // a little toward -x, its foot 0.3 m down
lean(0); // upright again

const carried = new Group(), // what the scene moves
  slab = new Group(), // its far edge at its origin, the slab before it
  turn = createEdgeTurn(carried, slab, { half: 1.5 });
carried.position.z -= 0.75; // its middle is half-way to the edge
console.log(turn()); // 0.5: and it stands half over on that edge, which has not moved
```

**Gives back:** Sets it so many radians over and so many metres down, counted from how it was built.

## Something of a scene that falls, hops, leans, grows or sways as its seconds go by

`createTimedPose` of `motion/machines/timed-pose.js` ([Parts](part.md)). Where a thing is at a moment of its scene, told as rows and words: what comes down out of the sky and grows as it nears, a pillar of dust that leans and goes over, a sheet of hail that falls again and again, what is flung and hops before it rolls to rest, a shadow that sways. Each of its ways (`x`, `turn`, `size` and so on) is told by itself, and what is not told is left as it was. Any moment may be asked for, in any order. A prop of several parts, built and moved at once, is `createMovingProp`'s (`rendering/props/moving-prop.js`).

```js
import { Object3D } from 'three';
import { createTimedPose } from 'roamwright/motion/machines/timed-pose.js';

const star = new Object3D();
const fall = createTimedPose(star, {
  x: [[0, -40], [16, 150, 'even']],
  y: [[0, 210], [16, 30, 'gathers']],
  size: [[0, 0.7], [16, 3.3, 'gathers']],
  turn: { pace: 0.4 }, // radians a second, without end
  tip: { sways: [0.14, 1] },
  shown: [0, 16],
});
fall(8); // half way
```

**Gives back:** Puts it there; answers whether it is seen. Nothing is moved while it is not.

## Something that drifts, bobs, sways or goes on its way in a scene, told in numbers

`moveByClock` of `motion/machines/clock-ways.js` ([Parts](part.md)). How a thing of a scene goes by the clock: it stands, sways, turns at an even pace, or goes from place to place at moments that are told. What it does is said in numbers and worked out afresh for the moment asked, so a film may be wound back or looked at out of turn.

```js
import { Object3D } from 'three';
import { moveByClock } from 'roamwright/motion/machines/clock-ways.js';

const BUOY = {
  x: 4, // it stays there
  y: { from: 0.2, sways: [[0.3, 5]] }, // up and down 0.3 m, once in 5 seconds
  z: [[0, -20], [12, -3]], // comes nearer in the first twelve
  turn: { pace: 0.1 },
};
const buoy = new Object3D();
moveByClock(buoy, BUOY, 6);
console.log(buoy.position.z.toFixed(1)); // -11.5
```

## To know where the hook, the leaf or the wheel of a machine is now

`poseParts` of `motion/machines/pose-parts.js` ([Parts](part.md)). Where each moving part of a whole is at a moment, by what the whole does: the parts of `splitMoving` (geometry/builder/moving-parts.js), each moved as its kind says and carried by the one it stands on, and the ropes between them. What draws them only copies the frames. It makes nothing new in a frame. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { splitMoving } from 'roamwright/geometry/builder/moving-parts.js';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';
import { poseParts } from 'roamwright/motion/machines/pose-parts.js';

const moves = { fore: 'steers', wheels: 'rolls' };
const posed = poseParts(splitMoving(() => new GeometryBuilder(), CARTS.wagon.recipe, moves));
posed.pose({ travel: 3, steer: 0.2 });
posed.parts[1].frames[0]; // where its fore axle is now
```

**Gives back:** `pose` works out for each part and each of its places `locals`, its frame on the part it stands on, and `frames`, the same in the world if `body`, where the whole stands, is given, else in the whole's own. Of a rope between two parts both are the latter. `lift`: the metres that the part which goes up highest can go, by the joint it hangs on.

## To move the parts of a machine or a vehicle that I draw myself

`tips` of `motion/machines/part-moves.js` ([Parts](part.md)). How each moving part of a whole is turned or shifted in a frame, by what the whole does. A kind says in `moves` how each of its parts moves (`splitMoving`, geometry/builder/moving-parts.js): by a word, `'rolls'`; by one of the movements here with numbers of its own, `swings({ to: 2 })`; or by a function of what the whole does, `state => radians`, by which the part turns about the way out of its joint, as a mill's sails by the wind. They keep nothing of their own and make nothing new. Worker-safe.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { splitMoving } from 'roamwright/geometry/builder/moving-parts.js';
import { CARTS } from 'roamwright/geometry/vehicles/cart-kinds.js';
import { movePart, tips } from 'roamwright/motion/machines/part-moves.js';
import { vehicleLie } from 'roamwright/motion/vehicles/vehicle-rolling.js';

const [, wheels] = splitMoving(() => new GeometryBuilder(), CARTS.cart.recipe, { wheels: 'rolls' });
const at = new THREE.Matrix4().copy(wheels.places[0].at);
movePart(at, 'rolls', wheels.places[0], { ...vehicleLie(), travel: 12 });

const barrier = { boom: tips({ to: 1.2 }) }; // the `moves` of a kind: up as its state's `open` goes from 0 to 1
```

## Tongs, a staff or a rope that reaches from one moving thing to another

`layBetween` of `motion/machines/held-between.js` ([Parts](part.md)). Lays something long from one place to another, whichever way that is and however far: tongs from the coin they hold to the hand that holds them, a staff from the ground to a fist, a rope to what it hauls. For what is built standing on its origin along y.

```js
import { Object3D, Vector3 } from 'three';
import { layBetween } from 'roamwright/motion/machines/held-between.js';

const tongs = new Object3D(); // 0.5 m long from its origin up
layBetween(tongs, new Vector3(0, 1, 0), new Vector3(0.3, 1.2, 0), { long: 0.5 });
```

**Gives back:** Metres from the one to the other. Where that is nothing, it is left as it was.
