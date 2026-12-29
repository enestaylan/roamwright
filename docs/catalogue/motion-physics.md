---
title: motion/physics
---

# motion/physics

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/physics/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A barrel that rolls down to where I want it

`createPropRoll` of `motion/physics/prop-roll.js` ([Matter and motion](matter.md)). Rolls a barrel or a wheel along the ground, turning as far as it goes.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createPropRoll } from 'roamwright/motion/physics/prop-roll.js';

const barrel = new THREE.Object3D();
const roll = createPropRoll(barrel, { x: 4, z: 0, radius: 0.35, seconds: 3, groundAt });
```

**Gives back:** Advances the roll and returns whether it has settled.

## A jar, a wall or a cart that breaks into pieces that roll and come to rest

`BrokenFall` of `motion/physics/broken-fall.js` ([Parts](part.md)). What broken things do once nothing holds them: every piece, a box of its own weight, flies, tumbles, strikes the ground with its corners, slides and comes to rest, and what lies already bears what comes after it, so that they heap. By numbers alone (rendering/props/breaking-thing.js draws them), by fixed slices of time: one fall is the same each time it is played.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { BrokenFall } from 'roamwright/motion/physics/broken-fall.js';

const pieces = new BrokenFall(20);
pieces.begin({ x: 0, z: 0, reach: 5, ground: groundAt });
pieces.add({ at: [0, 1.2, 0], half: [0.05, 0.03, 0.04], turn: [0, 0, 0, 1] }); // a shard, let go
const isMoving = pieces.step(dt); // each frame
```

**Made of:**

- `motion/physics/fallen-heap.js`: What broken things come to lie on: the ground, and the heap of those that fell before them.

## A scaffold that collapses

`createScaffoldFall` of `motion/physics/scaffold-fall.js` ([Parts](part.md)). A scaffold that comes down: a platform on its legs that goes over its ladder's foot.

```js
import { createScaffoldFall } from 'roamwright/motion/physics/scaffold-fall.js';

const fall = createScaffoldFall(1.35);
const lean = fall.at(0.8); // radians, so long after it began
```

**Gives back:** `at`: its tilt, radians, so long after it is let go; `strikes`: when it meets the ground, seconds; `speed`: metres a second its deck has then; `seconds`: when it lies still.

## A statue, a tower or a gate that tips over

`createTopple` of `motion/physics/topple.js` ([Matter and motion](matter.md)). A standing thing that goes over about its foot by its own weight: a gate off its hinges, a statue, a tower, a scaffold. It hardly moves at first, gathers speed as it leans, and strikes at the speed its height gives it: nobody says how long that takes. No Three.js; metres, seconds and radians.

```js
import { createTopple } from 'roamwright/motion/physics/topple.js';

const statue = createTopple({ height: 4 });
const lean = statue.at(1.5);
```

**Gives back:** `at`: its lean at a time after it is let go; `strikes`: when it first meets the ground, seconds; `speed`: metres a second its top has then; `seconds`: when it lies still.

## A thing or a person adrift in a spaceship

`driftState` of `motion/physics/drift-path.js` ([Matter and motion](matter.md)). How a body moves where nothing has weight. `createDriftPath` carries it along a path the only way it can go: straight on at one pace and one slow turn from push to push, its heading and speed changing only where something touches it. `createRailCrawl` takes it along a pair of rails hand over hand: a hand holds one place on its rail while the body is drawn past it, then lets go and reaches ahead, and the pull shows in the body's pace. Both are drivers for `createWeightless`. Plain numbers, no Three.js.

```js
import { createDriftPath, driftState } from 'roamwright/motion/physics/drift-path.js';

const drift = createDriftPath([[0, 0, 0, 0, 0, 0, 0], [4, 2, 1, 0, 0, 0.8, 0], [8, 2, 3, 0, 0, 1.6, 0]]); // the second, the place, the turn
const { x, y, yaw } = drift(seconds, driftState());
```

## A wagon, a rock or a crate that slides off a bridge, a cliff or a deck

`createEdgeFall` of `motion/physics/over-edge.js` ([Parts](part.md)). A heavy thing that slides over an edge: a wagon off a bridge, a boulder off a ledge, a chest off a deck. It creeps, gathers speed, tips about the edge as its middle passes it, and falls with the speed and the turn it has by then. No Three.js; metres, seconds and radians.

```js
import { createEdgeFall } from 'roamwright/motion/physics/over-edge.js';

const wagon = createEdgeFall({ reach: 2.9, slides: 3.6 }),
  way = { out: 0, down: 0, turned: 0 };
wagon.at(5, way);
console.log(way.down > 1); // true: half a second into its fall
```

**Gives back:** `at`: how far it has gone out over the edge, how far down, and how far it has turned over, so long after it is let go; `falls`: when it leaves the edge.

## An arrow or a stone that flies in an arc and lands where I say

`sampleBallisticFlight` of `motion/physics/ballistic-arc.js` ([Matter and motion](matter.md)). The arc of something thrown or shot, and how it sticks in what it hits.

```js
import * as THREE from 'three';
import { sampleBallisticFlight } from 'roamwright/motion/physics/ballistic-arc.js';

const at = new THREE.Vector3(),
  way = new THREE.Vector3();
sampleBallisticFlight(at, way, new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(0, 0, 40), 0.5, 1.8); // half way through 1.8 seconds
```

## How long a fall from a height takes and how fast it ends

`fallSpeed` of `motion/physics/free-fall.js` ([Matter and motion](matter.md)). How long a fall takes and how fast it ends: gravity against the drag of the air, which grows with the square of the speed. Metres, seconds, metres a second.

```js
import { fallSeconds, fallSpeed } from 'roamwright/motion/physics/free-fall.js';

const time = fallSeconds(120); // from 120 m, in air
const speed = fallSpeed(120);
```

## The ground shaking under a blow or a blast, felt by the camera

`sceneImpulse` of `motion/physics/scene-impulse.js` ([Parts](part.md)). Pushes that throw the things and people of a scene: a blast, a gust, a blow of the ground.

```js
import { sceneImpulse } from 'roamwright/motion/physics/scene-impulse.js';

const feel = ({ x, z, strength }) => console.log(`a blow at ${x}, ${z}: ${strength}`);
sceneImpulse(feel, 12, 0, -40, 0.6);
```

## The way of a star that falls into the sea, and the wave after it

`createImpactPath` of `motion/physics/sky-impact.js` ([Parts](part.md)). An absolute clock for a luminous descent and the wave it raises.

```js
import { createImpactPath } from 'roamwright/motion/physics/sky-impact.js';

const path = createImpactPath({ origin: [100, 100, -200], contact: [0, 0, 0], impact: 6 });
const { x, y, z } = path.positionAt(5, {}); // a second before it strikes
```
