---
title: rendering/effects
---

# rendering/effects

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/effects/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A beam of magic between two people

`createEnergyStreamPool` of `rendering/effects/energy-stream.js` ([Parts](part.md)). Ribbons of light that run through the air from one place to another: a spell, a beam, a charge.

```js
import { createEnergyStreamPool } from 'roamwright/rendering/effects/energy-stream.js';

const streams = createEnergyStreamPool({ capacity: 2 });
scene.add(streams.group);
const beam = streams.acquire();
beam.update((along, out) => out.set(8 * along, 1.5 + Math.sin(along * 3), 0), 0, 1, 0.1, 1); // its path, the part of it that shines, its breadth and strength
```

## A camp's fire, a chimney's smoke, mist over a marsh

`createParticleEmitters` of `rendering/effects/particle-emitters.js` ([Parts](part.md)). What sends particles up without end: mist over the ground, columns of smoke, fires.

```js
import { createParticleEmitters } from 'roamwright/rendering/effects/particle-emitters.js';

const emit = createParticleEmitters({ spawn, put });
```

**Gives back:** One function to each kind, called for every particle that is due.

## A chain of light or of a spell, thrown over a land or round somebody

`createGhostChains` of `rendering/effects/ghost-chains.js` ([Parts](part.md)). Great chains drawn in the air by a power, translucent and without weight: across a valley, over a whole land, round somebody who is bound. Each runs in a high arc from its one end to its other, link by link, all in one draw. A chain of iron is `linkedChain` (geometry/shapes/chain-links.js).

```js
import { createGhostChains } from 'roamwright/rendering/effects/ghost-chains.js';

const chains = createGhostChains([{ from: [0, 1, 2], to: [0, 3, 70], arch: 4.5 }], { color: [0.22, 0.32, 0.38] });
scene.add(chains);
chains.visible = true; // while the spell is worked
```

**Gives back:** All of them.

## A hole burnt through a floor, its edge still alight

`createBurntHole` of `rendering/effects/burnt-hole.js` ([Parts](part.md)). A hole burnt through a floor, a deck or a sail: black where it is gone, a rim that glows and cools, and char about it.

```js
import { createBurntHole } from 'roamwright/rendering/effects/burnt-hole.js';

const hole = createBurntHole({ gone: 0.16, seed: 3, parent: scene });
hole.cool(2.5); // in every frame, the seconds since it was burnt
```

**Gives back:** The hole, and what sets it for the seconds since it was burnt.

## A hole torn in the air that someone comes or goes through

`createAirRent` of `rendering/effects/air-rent.js` ([Parts](part.md)). A tear in the air as high as a person, dark inside with a ragged, shining edge: a way out of the world that opens, waits and shuts.

```js
import { createAirRent } from 'roamwright/rendering/effects/air-rent.js';

const { group, update } = createAirRent({ rim: 0x6b33d9 });
scene.add(group);
update(seconds, 1); // wholly open
```

**Gives back:** The tear, and what is called each frame with the time and how far it is open, 0 to 1; at 0 it is not drawn.

## A magic gate that is filled with mist or standing water

`createPortalVeil` of `rendering/effects/portal-veil.js` ([Parts](part.md)). A gateway's veil (`createPortalVeil`): a round-headed wall of mist that fills an arch and swirls about its middle, slowly and for ever: a sealed gate into another realm, a wizard's veil, a door made of weather. Or (`kind: 'water'`) a wall of standing water held back in the opening by a power: a river or a sea stopped where it stands, deep and dark at its foot, lit from a surface above by threads of light that drift across it, silt hanging in it, and a skin that runs slowly down its face. With `curl` its top leans over, as a wave's does before it breaks; several, one behind another, are a wave of mist. One draw, no texture.

```js
import { createPortalVeil } from 'roamwright/rendering/effects/portal-veil.js';

const veil = createPortalVeil({ width: 2.4, height: 3.2 });
scene.add(veil.mesh);
veil.update(seconds);
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## A magic shield: a dome of clear air over people in a storm

`createCalmDome` of `rendering/effects/calm-dome.js` ([Parts](part.md)). A dome of still air (`createCalmDome`): a translucent half sphere over a circle of ground, added to the picture so that it brightens what lies behind it rather than hiding it: a spell's circle of calm, a shield's shell, the glass of a conservatory. Hidden when made; its keeper shows it.

```js
import { createCalmDome } from 'roamwright/rendering/effects/calm-dome.js';

const dome = createCalmDome({ parent: scene, radius: 5, at: { x: 0, y: 0, z: 0 } });
dome.visible = true;
```

**Gives back:** The dome, hidden until shown.

## A meteor, or a ball of fire that falls out of the sky

`createFallingFire` of `rendering/effects/falling-fire.js` ([Parts](part.md)). A ball of fire that falls slantwise out of the sky: its glare and the smoke of its track, which widens and thins the longer it hangs, and the cloud of steam (or dust) that climbs from where it goes in. Every moment is worked out from the seconds since it was first seen, so a scene may be sought or shown again.

```js
import { createFallingFire } from 'roamwright/rendering/effects/falling-fire.js';

const meteor = createFallingFire({ from: [0, 100, 0], to: [50, 0, 0], seconds: 3 });
scene.add(meteor.group);
meteor.update(seconds); // since it was let go
```

**Gives back:** `update` takes the seconds since it was first seen. **Ends:** `dispose()`.

## A net, a cage or a web of fire, thrown over somebody by a spell

`createFireNet` of `rendering/effects/fire-net.js` ([Parts](part.md)). A net of fire thrown over somebody or something by a power: strands of flame knotted into a mesh of diamonds, hung in rings from its foot to its head and drawn in wherever a ring is told narrower, with tongues that lick from its knots. All of it flickers, and is drawn in three goes.

```js
import { createFireNet } from 'roamwright/rendering/effects/fire-net.js';

const net = createFireNet([[0.05, 0.9], [0.9, 0.8], [1.6, 0.5], [1.9, 0.2]], { knots: 12 }); // over a man on his knees
scene.add(net.group);
net.update(1 / 60);
```

**Gives back:** Its group, and what makes it flicker: called each frame with the seconds since the last.

## A pool of blood or oil on a floor

`createBloodPool` of `rendering/effects/blood-pool.js` ([Parts](part.md)). Procedural dark liquid / blood pools lying flat on a floor or soaked into the ground: uneven organic rim, thin and brighter at the edge, deeper and darker at the heart, with polygon offset so pools sit cleanly over floors and terrain without z-fighting.

```js
import { createBloodPool } from 'roamwright/rendering/effects/blood-pool.js';

const { bloodPool } = createBloodPool();
const pool = bloodPool();
pool.position.set(0, 0.01, 0);
scene.add(pool);
```

**Gives back:** `POOL_PLANE`, `bloodMap`, `bloodPoolMaterial`, `bloodPool`, `bloodPools`. **Shown by:** [scenes-fallen.js](../../examples/scenes-fallen.js).

## A shape that stirs behind dark glass, a hanging cloth in a drowned room

`veilDrift` of `rendering/effects/veil-drift.js` ([Parts](part.md)). Something that hangs behind glass, in water or in still air and is never quite at rest: it drifts to and fro along one line, two slow swings that never meet, and rises and sinks a little.

```js
import * as THREE from 'three';
import { veilDrift } from 'roamwright/rendering/effects/veil-drift.js';

const veil = new THREE.Object3D();
const drift = veilDrift(veil, { angle: Math.PI / 4, far: 0.6 });
drift(1 / 60); // each frame, with its seconds
```

**Gives back:** Moves it on by a frame.

## A streak of light behind a sword as it is swung

`createBladeTrailPool` of `rendering/effects/blade-trails.js` ([Parts](part.md)). Pooled additive ribbon trails that follow the outer edge of swinging blades and fade out over a brief lifetime without per-frame allocation.

```js
import * as THREE from 'three';
import { createBladeTrailPool } from 'roamwright/rendering/effects/blade-trails.js';

const trails = createBladeTrailPool({ scene, duration: 0.22 });
const trail = trails.acquire(); // when a stroke begins
trails.push(trail, new THREE.Vector3(0, 1.2, 0.3), new THREE.Vector3(0.2, 1.9, 0.9)); // each frame of it: the hilt and the point
trails.update(dt);
```

**Gives back:** `acquire`, `push`, `update`, `clear`, `dispose`, `trails`. **Ends:** `dispose()`. **Shown by:** [scenes.js](../../examples/scenes.js).

## A stream of things that fall, drift or are drawn through the air from one place to another, for ever

`createTumblingStream` of `rendering/effects/tumbling-stream.js` ([Groups and places](place.md)). Things that tumble along a way without end: out of one far point, past the watcher, and into whatever stands at the other end, where the first of them comes out again. A river of statues through a void, wreckage drawn to a whirlpool, leaves down a flue. Each sort is one draw.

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

## A sword that burns in a fighter's hand

`createBladeBurn` of `rendering/effects/blade-burn.js` ([Parts](part.md)). Fire that runs along a held blade: a sorcerous sword alight in a fighter's hand, its burst kind thrown out at points along the blade every frame for as long as it burns, so the flames go wherever the blade swings. Allocates nothing while it runs.

```js
import { createBladeBurn } from 'roamwright/rendering/effects/blade-burn.js';

const sparks = [];
const blades = createBladeBurn({ burst: (kind, x, y, z, count) => sparks.push({ kind, x, y, z, count }), lengthOf: () => 1 }); // a page's own bursts, and how long each blade is
blades.start(actor, 'darkFire', 2, { rate: 30 }); // for two seconds
blades.update(dt); // each frame
```

**Gives back:** `start`, `stop`, `update`, `clear`, `burning`.

## A town that burns house by house as the wind carries the fire

`createDistrictFire` of `rendering/effects/district-fire.js` ([Groups and places](place.md)). A sampled district, with two particle batches and a bounded set of ground pools.

```js
import * as THREE from 'three';
import { applyFireDamage, createDistrictFire } from 'roamwright/rendering/effects/district-fire.js';
import { planDistrictFire } from 'roamwright/runtime/towns/district-fire.js';

const house = { standing: new THREE.Mesh(geometry, material), height: 6 };
const sites = [{ x: 0, z: 0, y: 0, h: 6, size: 6, ignite: 0, fuel: 1 }];
const fire = createDistrictFire({ parent: scene, sites, plan: planDistrictFire(sites), apply: (_, state) => applyFireDamage(house, state) });
fire.sample(20); // twenty seconds after it broke out
```

## A wall of sorcery or energy that stands up across a road or before an army

`createEnergyBreakers` of `rendering/effects/energy-breakers.js` ([Parts](part.md)). Two walls of light that break against each other: a spell raised over a road, a power let loose along a front, a reactor's leak. Each is a curtain with an irregular crest, veined where it flickers and dark at its foot, and they run to and fro against one another, so that where they cross keeps changing. One material, two draws, nothing allocated while they run.

```js
import { createEnergyBreakers } from 'roamwright/rendering/effects/energy-breakers.js';

const breakers = createEnergyBreakers({ long: 80, high: 9, seed: 4 });
scene.add(breakers.group);
breakers.update(1 / 60, 0.5); // each frame: half as high as they can be
```

**Gives back:** `update` moves them on by `dt` seconds; where the group itself is scaled to raise them, tell it that scale as `rise` and the front keeps its length.

## A wall, a gate or a court sheathed in the light of a power

`createWallSheen` of `rendering/effects/wall-sheen.js` ([Parts](part.md)). A sheen of light that stands over a line on the ground, as a power does over the walls it guards: brightest at its foot and fading to nothing at its head, over every side of a court or along one wall. It adds light and hides nothing. One draw.

```js
import { createWallSheen } from 'roamwright/rendering/effects/wall-sheen.js';

const sheen = createWallSheen([[-30, 20], [30, 20], [30, -20], [-30, -20]], { closed: true, rise: 19, color: [0.78, 0.66, 0.92] });
scene.add(sheen);
sheen.material.opacity = 0.4 + 0.1 * Math.sin(seconds); // it breathes
```

**Gives back:** Its foot on the ground; the opacity of its material may be set at each frame.

## Blood, dust, sparks and splashes thrown out at one moment

`createParticleBursts` of `rendering/effects/particle-bursts.js` ([Parts](part.md)). One burst of particles for each blow, step, splash and spell: what is thrown, how fast, and in which colour.

```js
import { createParticleBursts } from 'roamwright/rendering/effects/particle-bursts.js';

const burst = createParticleBursts({ spawn, put, pools, groundColor: () => [0.3, 0.25, 0.2] });
```

**Gives back:** `burst`, `darkPuff`, `whirl`, `pall`.

**Made of:**

- `rendering/effects/particle-dark-fire.js`: A fire that burns black, for the particle system: tongues and threads of darkness round a body, which give no light and darken what stands behind them.
- `rendering/effects/particle-light-bursts.js`: The flash and the sparks of a burst, as particles; no real light is lit.

## Blood, tar or lava that creeps over a floor and fills its hollows

`createCreepingPool` of `rendering/effects/creeping-pool.js` ([Parts](part.md)). A thick liquid creeping over an uneven floor (`createCreepingPool`), and the heavy drops that feed it (`createHeavyDrip`). The pool finds the low places first, so its edge runs ahead along the joints of a paving and leaves the raised stones as islands till it is deep enough; its rim stands up round and catches the light. The drops swell where they gather, let go, and fall as slowly as they are told to; each sends a ring over the pool.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCreepingPool } from 'roamwright/rendering/effects/creeping-pool.js';

const pool = createCreepingPool({ at: [1, 2], reach: 3, ground: groundAt });
scene.add(pool.mesh);
pool.update(0.4); // how far it has crept, 0 to 1
```

**Gives back:** `update` sets how far it has crept and the seconds since a drop last fell in it; `covers` gives the creep that reaches a point. **Ends:** `dispose()`.

## Blood, water or oil that drips from a hand, a blade or a roof's edge

`createFallingDrops` of `rendering/effects/falling-drops.js` ([Parts](part.md)). Drops that gather, one by one, at places that may move, a hand's fingertips, a blade's point, an eaves' edge, swell there, let go and fall to what is under them, then gather again.

```js
import { Object3D } from 'three';
import { createFallingDrops } from 'roamwright/rendering/effects/falling-drops.js';

const room = new Object3D(),
  drops = createFallingDrops({ parent: room, waits: [0.2, 0.75, 0.45], color: 0x84150f });
drops.start();
drops.update(1 / 60, (which, out) => out.set(0.02 * which, 1.1, 0), 0.8); // every frame: where each gathers, and the height it falls to
```

**Gives back:** `update` is told where each drop gathers now, in the parent's frame, and the height it falls to.

## Cold or pale flames along the rim of a gate, a ring or a pit

`createEdgeFlames` of `rendering/effects/edge-flames.js` ([Parts](part.md)). Small tongues of pale fire that lick along an edge: the rim of a gate into somewhere else, a ring drawn on a floor, the lip of a pit. They sway and stretch where they are, each in its own time, and are one draw. They cast no light by themselves.

```js
import { MeshBasicMaterial, Scene } from 'three';
import { createEdgeFlames } from 'roamwright/rendering/effects/edge-flames.js';

const scene = new Scene();
const rim = createEdgeFlames({ line: [[1.5, 0, 0], [1.5, 3, 0], [-1.5, 3, 0], [-1.5, 0, 0]], material: new MeshBasicMaterial({ color: 0xdadada }), parent: scene });
rim.update(1.2); // each frame, the seconds
```

**Gives back:** `dispose` leaves the material to its owner. **Ends:** `dispose()`.

## Fire on something that is carried, thrown or put down

`createHeldFlames` of `rendering/effects/held-flames.js` ([Parts](part.md)). Flames on a thing that is carried, thrown or set down in a film: a torch in a hand, a burning spear, an arrow alight, a watch fire's coals. Each tongue is a small shape that adds its light to what is behind it and licks from its own root, so it goes with whatever holds it; a fire that stays where it burns has the world's particles instead (`fireOnCoals`, runtime/towns/effect-sites.js).

```js
import { createHeldFlames, tonguesOnCoals } from 'roamwright/rendering/effects/held-flames.js';

const torch = createHeldFlames([{ x: 0, y: 0.36, z: 0, high: 0.32 }, { x: 0.03, y: 0.36, z: -0.02, high: 0.28 }]),
  watchFire = createHeldFlames(tonguesOnCoals({ y: 1, wide: 0.6 }));
scene.add(torch.group, watchFire.group);
torch.update(1 / 60);
```

**Gives back:** Their group, and what makes them lick: called each frame with the seconds since the last.

## Fish that rise and leave rings on a lake

`createWaterRises` of `rendering/effects/effects-water-rises.js` ([Groups and places](place.md)). Water-surface fish rises and expanding ripple rings near the viewer: each rise spawns concentric GPU-expanded rings on open deep water, and a share of rises also launch a fish that throws itself clear of the surface, its tail still beating and the water streaming off it, and plunges back where the rings start.

```js
import * as THREE from 'three';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createWaterRises } from 'roamwright/rendering/effects/effects-water-rises.js';

const rises = createWaterRises({ parent: scene, camera, time: { value: 0 }, ground: () => -3, waterLevel: 0, random: mulberry32(7), material: () => new THREE.MeshStandardMaterial() });
```

**Gives back:** `rings`, `fish`, `water`, `update`.

## Fog or blown snow that closes round a place

`createMistWalls` of `rendering/effects/mist-wall.js` ([Parts](part.md)). Walls of mist round whoever stands within them: a whiteout, a fog called up at sea, the edge of what a dream shows. Each is a ring of torn vapour, the nearest the thinnest, so that what comes through them fades in; they thin towards the foot or towards the head, and leave no hard line on water or against the sky.

```js
import { createMistWalls } from 'roamwright/rendering/effects/mist-wall.js';

scene.add(createMistWalls({ high: 18, head: 6, rings: [{ radius: 32, opacity: 0.96 }, { radius: 15, opacity: 0.42 }] }));
```

**Gives back:** Seen from within only. It writes no depth.

## Ghosts, birds or lights that circle somebody, each on a way of its own

`createCirclingShapes` of `rendering/effects/circling-shapes.js` ([Parts](part.md)). Shapes that circle somebody or something: ghosts about a man in a pit, kites over a carcass, lanterns round a shrine. Each has its own oval way, height, pace and size, leans into its flight and bobs as it goes; all of them are one draw.

```js
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { cowledShade } from 'roamwright/geometry/props/cowled-shade.js';
import { createCirclingShapes } from 'roamwright/rendering/effects/circling-shapes.js';
import { createFaintMaterial } from 'roamwright/rendering/materials/faint-material.js';

const shade = new GeometryBuilder();
cowledShade(shade);
const ghosts = createCirclingShapes({
  geometry: shade.build(),
  material: createFaintMaterial({ opacity: 0.6, both: true }),
  orbits: [{ x: 0, z: 0, wide: 2.4, deep: 1.9, high: 0.6, speed: 0.4 }, { x: 0, z: 0, wide: 2.7, deep: 2.1, high: 0.8, speed: -0.3, from: 2 }],
});
const group = new THREE.Group(); // the one they circle: hung under it, they follow it
group.add(ghosts.mesh);
ghosts.at(seconds, { reach: 0.8 }); // each frame: the seconds since they began
```

**Gives back:** The mesh, and what puts them where they are at a time, seconds: `reach` times their ovals' size, `pace` times their speed, the middle of each moved by its own of `asides`, metres in x and z.

## Hands that open or close by themselves, a giant's or a statue's, many at one draw

`createOpeningHands` of `rendering/effects/opening-hands.js` ([Parts](part.md)). Hands that open and close, one or a hundred at a draw: a giant's that reach out of the sea, a statue's that wakes, the dead's in a crypt. They are the engine's sculpted hand and arm (hand-part.js, arm-part.js), bent on the graphics card from one grip to another, so that a finger turns at its joints and keeps its length.

```js
import { Matrix4, Scene } from 'three';
import { createOpeningHands } from 'roamwright/rendering/effects/opening-hands.js';

const scene = new Scene();
const hands = createOpeningHands({ count: 2, color: 0x7d8f86, arm: { gaunt: 0.5 }, parent: scene });
const place = new Matrix4().makeScale(90, 90, 90); // as tall as a tower
function frame(seconds) {
  for (let i = 0; i < 2; i++) hands.set(i, place.setPosition(i * 40, 0, 0), 0.5 + 0.5 * Math.sin(seconds + i));
}
```

**Gives back:** `set` puts one at its place, open from 0 to 1; `shine` says how bright the veins are now. **Ends:** `dispose()`.

## Rubble, dust or wreckage that hangs in the air without weight

`createHangingStones` of `rendering/effects/hanging-stones.js` ([Parts](part.md)). Stones, dust and rubble that hang in the air and do not fall: where weight has gone, in a wreck adrift, about a place out of the world. Each turns so slowly about its own way that only a second look shows it. All are one draw.

```js
import { BoxGeometry, MeshStandardMaterial, Scene } from 'three';
import { createHangingStones } from 'roamwright/rendering/effects/hanging-stones.js';

const scene = new Scene();
const rubble = createHangingStones({ shape: new BoxGeometry(), material: new MeshStandardMaterial(), count: 200, reach: [12, 5, 12], parent: scene });
rubble.update(3); // each frame, the seconds
```

**Gives back:** `dispose` leaves shape and material to their owner. **Ends:** `dispose()`.

## Shadows, rats or husks that pour over the ground and are gone

`createGroundStream` of `rendering/effects/ground-stream.js` ([Parts](part.md)). A stream of shapes that pours over the ground for a while and is gone: shadows before an army, blown husks, a run of rats. Each shape sets out a little after the first, skims the ground at its own pace, swaying, and shrinks away at the end of its way. All are one instanced draw.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createGroundStream } from 'roamwright/rendering/effects/ground-stream.js';

const step = createGroundStream({ geometry, material, parent: scene, ground: groundAt, random: mulberry32(3), x: 20, z: -50, width: 40, count: 30, start: 10, end: 40 });
step(seconds); // each frame
```

**Gives back:** Steps the stream to the second `t`. It allocates nothing.

## Smoke out of a town's chimneys, or a camp's fires, with nothing else set up

`createSiteEffects` of `rendering/effects/site-effects.js` ([Wholes](whole.md)). The smokes, fires and mists of a place that go on by themselves, in one call over the engine's particles: a town's chimneys at the hour its people cook, a camp's fires, mist on a marsh.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createSiteEffects } from 'roamwright/rendering/effects/site-effects.js';
import { hearthsLit } from 'roamwright/runtime/towns/effect-sites.js';

const effects = createSiteEffects({ fxScene, camera, groundAt, lit: () => hearthsLit(18) });
effects.sites.push({ type: 'smoke', x: 4, y: 7, z: 0, size: 0.8, rate: 3, hearth: true }); // a chimney, for as long as it is there
effects.update(1 / 60); // each frame, after the camera stands
```

**Gives back:** `sites`: what goes on, `{ type: 'smoke' | 'fire' | 'mist', x, y, z, size, rate }` as `createParticleEmitters` reads them, to be added to and taken from; `spawn`, `put` and `pools`, for bursts of one's own; `shaken`, the record a shake of the camera is written into. **Costs:** two draws, and nothing for a place out of range **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## Smoke, dust and flames by the thousand, moved by the graphics card

`createParticleSystem` of `rendering/effects/particles.js` ([Parts](part.md)). Smoke, dust, sparks, flames and mist: thousands of small sprites moved by the graphics card alone, in two draws.

```js
import { createParticleSystem } from 'roamwright/rendering/effects/particles.js';

const particles = createParticleSystem({ scene, pointScale: { value: 600 }, sceneDepth: { value: null }, elapsed: () => 0 });
```

**Gives back:** `emberMaterial`, `fxU`, `makeParticles`, `pFlush`, `pReset`, `pSpawn`, `spawn`. **Shown by:** [scenes.js](../../examples/scenes.js).

**Made of:**

- `rendering/effects/particle-writer.js`: Writes new particles into the buffers the graphics card reads, only those that changed.

## Smoke, dust or a swarm that the wind carries off at once

`createBlownOff` of `rendering/effects/blown-off.js` ([Matter and motion](matter.md)). What the wind takes off all at once: the dust about a ship's prow, a smoke, a swarm. It lifts, draws away faster and faster, and is out of sight after a few seconds; it can be put back.

```js
import * as THREE from 'three';
import { createBlownOff } from 'roamwright/rendering/effects/blown-off.js';

const dust = new THREE.Group(); // what hangs in the air
scene.add(dust);
const blown = createBlownOff(dust, { lasts: 6 });
blown.set(true); // it goes
blown.step(dt); // each frame
```

**Gives back:** What sends it off or puts it back, whether it has been sent, and what moves it.

## Smoke, fires and mist driven once a frame by the sky and the wind

`createEffectsFrame` of `rendering/effects/effects-frame.js` ([Parts](part.md)). Per-frame particle effects driver: synchronises sky, sun, fog, and wind uniforms for particle shaders, runs the effect-site schedule (`createSiteSchedule`), applies camera shake (`shakeCamera`), runs optional post-step hooks (e.g. smoke shadows), and flushes the additive and alpha particle pools. Zero per-frame allocations.

```js
import { createEffectsFrame } from 'roamwright/rendering/effects/effects-frame.js';

const pools = { uniforms, emitters, schedule, sites, fx, flush },
  sky = { camera, wind, env, sun, hemi, fogDensity: () => 0.0004, elapsed: () => seconds },
  place = { spaceId: () => 'world', groundOfSite: () => heightAt, qualityFx: () => 1, hearthShare: () => 1 },
  updateEffects = createEffectsFrame({ ...pools, ...sky, ...place });
updateEffects(1 / 60);
```

## Snow, grit or spores that drift past the camera

`createSpecks` of `rendering/effects/blown-specks.js` ([Parts](part.md)). Specks that hang in air or in water, or are blown through it: snow on the wind, the grit a river carries. They fill a box, as one cloud of points; with `wrap` the cloud can be blown along x without end.

```js
import { createSpecks } from 'roamwright/rendering/effects/blown-specks.js';

const snow = createSpecks({ box: [20, 8, 30], count: 2400, size: 0.022, color: 0xf2f6ff, wrap: 3 });
scene.add(snow);
function frame(seconds) {
  snow.position.x = (snow.position.x + seconds * 7) % 20;
}
```

## Something that falls from the sky into the sea and sends out a wave

`createSkyImpact` of `rendering/effects/sky-impact.js` ([Parts](part.md)). An absolute-time falling light, spray and breaking wave. The camera never owns the effect. Its only job is projecting the world positions.

```js
import { createImpactPath } from 'roamwright/motion/physics/sky-impact.js';
import { createSkyImpact } from 'roamwright/rendering/effects/sky-impact.js';

const impact = createSkyImpact({ path: createImpactPath(), parent: scene });
impact.update(7); // seconds on the film's clock, forwards or backwards
```

## Steam from a manhole, a pipe, a food cart

`createSteam` of `rendering/effects/steam.js` ([Parts](part.md)). Steam that rises without end from where it is hot: a manhole in a street in winter, a pipe over a kitchen, the grill of a food cart, a cup. Soft puffs that widen, lean with the air and thin out, all in one draw and moved by the card alone; in a town of today they take the light of its screens and its lamps (`cityUniforms`).

```js
import { createSteam } from 'roamwright/rendering/effects/steam.js';

const steam = createSteam([
  { x: 0, y: 0, z: 0 }, // from a manhole
  { x: 4, y: 2.7, z: 1, wide: 0.12, high: 1.6, seconds: 2.6, much: 0.7 }, // from a cart's flue
  { x: 9, y: 0, z: -3, wide: 0.9, high: 7, seconds: 9, much: 1.4 }, // a leak under the road, as high as a house
], { wind: [0.5, 0.1] });
scene.add(steam.mesh);
onFrame(seconds => steam.update(seconds, 1)); // 1 by day, 0 by night
```

**Gives back:** `update`, once a frame, takes the clock and how light it is, 0 by night to 1. **Ends:** `dispose()`. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js).

## Stones that rain out of the sky, slowly and without end

`createFallingStones` of `rendering/effects/falling-stones.js` ([Parts](part.md)). Broken stone that keeps falling out of the sky: a world breaking up, a mountain's rain of rock, what a great wind has let go of. Each stone comes from somewhere in a mouth above, turns as it falls at a pace of its own, and begins again at the top once it is down. Wide apart and slow it seems to float, as things do that are very far off and very large.

```js
import { createFallingStones } from 'roamwright/rendering/effects/falling-stones.js';

const fall = createFallingStones({ count: 120, mouth: [90, 30], spread: [180, 60], height: 190, least: 1, most: 6 });
fall.group.position.set(0, 0, -400); // its middle on the ground
fall.update(12.5); // each frame, with the clock's seconds
```

**Gives back:** `group`, `update`, `dispose`. **Ends:** `dispose()`.

## The deep of the sea, a void or a dream with nothing in it to stand on

`createEmptyDark` of `rendering/effects/empty-dark.js` ([Groups and places](place.md)). A place with no ground, no sky and no walls: the deep of a sea, a void, a dream. A dark that closes round it on every side, and a scatter of drifting motes in it, by which one sees that one moves.

```js
import { Scene } from 'three';
import { createEmptyDark } from 'roamwright/rendering/effects/empty-dark.js';

const scene = new Scene();
const deep = createEmptyDark({ reach: 80, color: 0x04121e, motes: { count: 3400, wide: 23, high: [-12, 22], color: 0x68bbca }, pointScale: { value: 800 }, parent: scene });
deep.motes.rotation.y = 0.1; // they drift as the world says
```

**Gives back:** `dark`, `motes`, `dispose`. **Ends:** `dispose()`.

## The glow of embers in the ruins of burnt houses

`emberBeds` of `rendering/effects/ember-beds.js` ([Parts](part.md)). Beds of embers in one mesh: a flat patch of glowing coals between the walls of each of many burnt houses, or on a forge's or a pyre's floor.

```js
import { createParticleSystem } from 'roamwright/rendering/effects/particles.js';
import { emberBeds } from 'roamwright/rendering/effects/ember-beds.js';

const particles = createParticleSystem({ scene, pointScale: { value: 1 }, sceneDepth, elapsed: () => seconds }),
  bed = { corners: [[0, 0], [4, 0], [4, 3], [0, 3]], y: 0.35, phase: 0.2, heat: 1 }; // one bed: four corners in turn
scene.add(emberBeds([bed], particles.emberMaterial(0.07)));
```

## The shadow a column of smoke lays on the ground

`createSmokeShadows` of `rendering/effects/smoke-shadows.js` ([Parts](part.md)). The shadow a column of smoke lays on the ground, without a shadow map.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createSmokeShadows } from 'roamwright/rendering/effects/smoke-shadows.js';

const shadows = createSmokeShadows({ parent: scene, noise: createNoise(7).tfbm });
shadows.build();
```

**Gives back:** `update(sites, eyeX, eyeZ, sunDirection, sunStrength, windX, windZ, ground, waterLevel, accept)`: `sites` the list of sites; the eye's place; the sun's direction (unit, towards the sun) and how strongly it casts now (0 to 1; 0 draws none); the wind's velocity over the ground in metres a second; `ground(x, z)` the ground's height; `waterLevel` below which no shadow is laid; `accept(site)` to leave sites out.

## Threads, strings or webs between two things or loose in the air

`createSlungThreads` of `rendering/effects/loose-threads.js` ([Parts](part.md)). Threads that move: a few slung from one thing to another, that sag, stir and are drawn taut, and a skein adrift from where it hangs, that spins away when it is cut. Each is two thin ribbons crossed, so that it is seen from every side.

```js
import { createDriftingThreads, createSlungThreads } from 'roamwright/rendering/effects/loose-threads.js';
import { createUnlitMaterial } from 'roamwright/rendering/materials/bright-materials.js';

const linen = createUnlitMaterial({ color: 0xd9cdb2, both: true }),
  tied = createSlungThreads({ from: [0, 0.14, 0], to: [-0.7, 0.36, 0.1], material: linen }),
  webs = createDriftingThreads({ material: createUnlitMaterial({ color: 0xaeb9d6, opacity: 0.7, both: true }) });
scene.add(tied.group, webs.group);
tied.update(seconds, 1); // drawn taut
webs.update(seconds, 0.4); // cut two fifths of a second ago
```

**Gives back:** `drawn` from 0, slack, to 1, taut.

## To stand on the bed of a river or a lake, with the water's surface overhead and silt in it

`createWaterOverhead` of `rendering/effects/water-overhead.js` ([Parts](part.md)). Deep water seen from its bed: the ripples of the surface far overhead, lit only where the light falls almost straight down, their edges bent down into the bed so that no long view ends in the open, and the silt that drifts by with the current. For a scene on the floor of a river, a lake or a sea.

```js
import { MeshBasicMaterial, Scene } from 'three';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createWaterOverhead } from 'roamwright/rendering/effects/water-overhead.js';

const { fbm } = createNoise(7),
  material = new MeshBasicMaterial({ vertexColors: true });
const water = createWaterOverhead({ parent: new Scene(), material, fbm, level: 18, size: [160, 220] });
water.update(12.5); // each frame, with the scene's seconds
```

**Gives back:** `group`, `update`.

## White water on a reef or a bar seen from the shore

`surfSpray` of `rendering/effects/surf-spray.js` ([Matter and motion](matter.md)). Spray thrown up along a line of breakers far off: a reef, a bar, the mouth of a bay, where the waves themselves are too small to see. What throws the spray is the world's own (`particle-bursts.js`).

```js
import { surfSpray } from 'roamwright/rendering/effects/surf-spray.js';

const spray = (x, y, z, count, size, up) => {}; // the world's own: throws `count` drops from there
const surf = surfSpray(spray, { x: 0, z: -110, level: 0.5 });
surf(0.016); // in every frame, the seconds since the last
```

**Gives back:** What moves them on by some seconds.

## Wreckage, leaves or bones that a whirlwind carries up

`createRisingCoils` of `rendering/effects/rising-coils.js` ([Parts](part.md)). What a whirlwind carries up: rings of things thrown together (`stickShower`, a heap of planks, fallen leaves), rising one after another through a column of dust, turning as they go and starting again at its foot. They may be of two shapes, the second taking over partway up: a load that is stripped as it rises.

```js
import { MeshLambertMaterial } from 'three';
import { mulberry32 } from 'roamwright';
import { stickShower } from 'roamwright/geometry/props/stick-shower.js';
import { createRisingCoils } from 'roamwright/rendering/effects/rising-coils.js';

const planks = stickShower(mulberry32(3), { colour: () => [0.3, 0.2, 0.1], size: [14, 6, 14] });
const coils = createRisingCoils({ parent: scene, shapes: [planks], material: new MeshLambertMaterial({ vertexColors: true }), high: 60 });
coils.update(12.5, 1); // each frame: the second, and how much of the column has filled
```

**Gives back:** `update` places them for the second `t`: `filled` is the share of the way up to which any are seen, 0 for none, and `bare` shows only the second shape. It allocates nothing.

## Inner parts that several share

- `rendering/effects/particle-water-bursts.js`: What bursts of water and vapour look like in the particle system: the drops and mist of something thrown into a sea or a ford, and breath or steam in the cold.
