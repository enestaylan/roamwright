---
title: motion/physics
---

# motion/physics

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/physics/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## The ground shaking under a blow or a blast, felt by the camera

`sceneImpulse` of `motion/physics/scene-impulse.js` ([Parts](part.md)). Pushes that throw the things and people of a scene: a blast, a gust, a blow of the ground.

```js
import { sceneImpulse } from 'roamwright/motion/physics/scene-impulse.js';

const feel = ({ x, z, strength }) => console.log(`a blow at ${x}, ${z}: ${strength}`);
sceneImpulse(feel, 12, 0, -40, 0.6);
```

## Public, without an example yet

- `motion/physics/ballistic-arc.js`: The arc of something thrown or shot, and how it sticks in what it hits.
- `motion/physics/broken-fall.js`: What broken things do once nothing holds them: every piece, a box of its own weight, flies, tumbles, strikes the ground with its corners, slides and comes to rest, and what lies already bears what comes after it, so that they heap.
  - `motion/physics/fallen-heap.js`: What broken things come to lie on: the ground, and the heap of those that fell before them.
- `motion/physics/drift-path.js`: How a body moves where nothing has weight.
- `motion/physics/free-fall.js`: How long a fall takes and how fast it ends: gravity against the drag of the air, which grows with the square of the speed.
- `motion/physics/prop-roll.js`: Rolls a barrel or a wheel along the ground, turning as far as it goes.
- `motion/physics/scaffold-fall.js`: A scaffold that comes down: a platform on its legs that goes over its ladder's foot.
- `motion/physics/sky-impact.js`: An absolute clock for a luminous descent and the wave it raises.
- `motion/physics/topple.js`: A standing thing that goes over about its foot by its own weight: a gate off its hinges, a statue, a tower, a scaffold.
