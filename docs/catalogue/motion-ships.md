---
title: motion/ships
---

# motion/ships

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/ships/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A ferry that keeps to its timetable between two landings

`createFerryRun` of `motion/ships/ferry-run.js` ([Groups and places](place.md)). A ferry's run between two landings by the clock: she lies at one, crosses in a bow that brings her alongside, lies at the other and comes back. Where she is is read off the time, so nothing has to be kept.

```js
import { createFerryRun } from 'roamwright/motion/ships/ferry-run.js';

const run = createFerryRun({ from: { x: 0, z: 0 }, to: { x: 40, z: 300 }, stream: [1, 0] });
const now = run.at(seconds, {}); // where she is, the way she faces and how fast she goes
```

**Gives back:** `round`: seconds for there and back; `length`: metres across; `at` writes where she is: `{ x, z, yaw, pace }`, her length along `yaw` (0 looks along +z), `pace` in metres a second. **Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A ship becalmed or hove to, that one walks aboard of while she moves

`createShipAtSea` of `motion/ships/ship-at-sea.js` ([Parts](part.md)). A whole ship that lies in one place on an open sea: she rolls, pitches and heaves with it, what hangs in her swings, and she carries whoever walks her deck. The sea may change under her: write to `sea` and she follows.

```js
import { shipStops, createShipAtSea } from 'roamwright/motion/ships/ship-at-sea.js';

const spec = { L: 12, beam: 3, draught: 1.6, masts: [{ z: -2 }] };
const ship = { group: null, deckAt: () => 1.4, half: z => 3 * Math.sqrt(Math.max(0, 1 - (z / 12) ** 2)) }; // what the ship kit's buildShip gives
const lies = createShipAtSea(ship, { spec, x: 40, z: 10, sea: { open: 0.4 } });
lies.sea.open = 1.4; // a storm
console.log(lies.deckHeight(41, 12, 3.5)); // metres, 3.5 s on the clock
console.log(lies.deckHeight(90, 12, 3.5)); // null: beside her
console.log(shipStops(ship, { spec, x: 40, z: 10 }).length); // her rails and masts
```

**Gives back:** `update` sets her where she is at a time of the clock; `deckHeight`, of her deck then, null beside her.

## A ship that rolls, pitches and heaves as one of her size does

`solveHullMotion` of `motion/ships/vessel-motion.js` ([Parts](part.md)). Naval-architecture vessel motion on open and sheltered water: one physical rule for every hull, driven strictly by length, beam, draught and displacement (never mesh shape), coupled to the water shader's wave spectrum (`motion/weather/wind-waves`) and evaluated as a pure function of time with zero per-frame allocations so films seek without popping.

```js
import { hullDimensions, hullPeriods } from 'roamwright/motion/ships/hull-hydrostatics.js';
import { solveHullMotion } from 'roamwright/motion/ships/vessel-motion.js';

const hull = hullPeriods(hullDimensions({ L: 12, beam: 3, draught: 1.6 }));
const { heave, pitch, roll } = solveHullMotion(0, 0, seconds, 0, hull);
```

**Gives back:** Populated motion record.

## Boats that put out from their berths, sail a lake or a bay, and come home

`openWaterCourse` of `motion/ships/boat-sailing.js` ([Groups and places](place.md)). Boats that sail a lake or a bay through the day: each puts out from her berth when her hour comes, sails a course of her own through open water round and round, easing in and out of her way, and comes home to lie at her berth again. A fishing skiff lies to her nets a while; a rowed boat surges at each stroke. She rides the waves the water draws under her (water-ride.js), and under way heels to the wind; near she is shown in full, far as a light hull, and beyond that not at all.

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

## How slowly a ship of a given length and weight rolls and pitches

`hullDimensions` of `motion/ships/hull-hydrostatics.js` ([Matter and motion](matter.md)). Hull dimensions, hydrostatics and natural oscillation periods for vessel seakeeping. Depends strictly on scalar length, beam, draught and displacement (never on hull or rig mesh shape).

```js
import { hullDimensions, hullPeriods } from 'roamwright/motion/ships/hull-hydrostatics.js';

const { rollPeriod } = hullPeriods(hullDimensions({ L: 12, beam: 3, draught: 1.6 })); // seconds
```

**Gives back:** Full dimensions in metres (and metric tons for `weight`). **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## Lanterns, flags and nets that swing as the ship rolls

`pendulumLag` of `motion/ships/ship-hanging.js` ([Parts](part.md)). Hanging attachments aboard a rolling and pitching vessel — lanterns, riding lights, flags, pennants, loose sheets, fenders and nets — modelled as damped physical pendulums forced by hull motion. Evaluated strictly as a pure function of absolute time `t` with zero per-frame allocations and zero frame-to-frame state so films seek forward or backward to the exact same pose.

```js
import { pendulumLag } from 'roamwright/motion/ships/ship-hanging.js';

const lantern = pendulumLag(0.6, 1.2); // its period, and how far behind the hull it comes
```

**Gives back:** Pendulum dynamics.

## Ships at their berths, told by a world's builders one by one

`createMoorings` of `motion/ships/moorings.js` ([Groups and places](place.md)). The vessels moored by a world's builders, waiting to be raised as one fleet (rendering/ships/moored-fleet.js). It needs no page, so a worker's pass can note its berths and the page moor them after: a ship goes from one to the other by the name of her kind.

```js
import { SHIP_PRESETS } from 'roamwright/geometry/ships/ship-presets.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createMoorings } from 'roamwright/motion/ships/moorings.js';

const { moor, moored } = createMoorings();
moor(SHIP_PRESETS.cog, 4, 0, -2, 0, 14, mulberry32(5)); // fourteen metres long, her bow to +z
moored; // for `createMooredFleet`, which raises them all
```

**Gives back:** moor(ship, x, y, z, ry, len, R, out) moors a vessel at (x, y, z), `ship` the name of her kind or her row (`Ship`, geometry/ships/ship-kinds.js; those of one name, or of one row, are drawn together, and `moored` has them under the name wherever the row is a kind's), her bow to `ry` as a prop's front (+z turned by ry), `len` metres long; a fishing boat is given `out`, the way from her berth to open water ([x, z], a metre long), to put out by day. It gives back her berth, which carries scaled hull dimensions (`len`, `beam`, `draught`, `weight`, `freeboard`, `underway`) so the fleet's motion rule scales naturally by hull size without reading mesh shape. noteMoorings() notes the vessels moored from then on, in place of mooring them, until the function it gives back is called: that returns the list, which can be sent to a page for its moorAll(list).

## Ships sailing past in the distance, or something adrift on the water

`createShipsPassing` of `motion/ships/afloat.js` ([Parts](part.md)). What moves on the water by itself: ships that go by far off, one after another and over again, and a thing adrift that comes and goes about its place. Each is worked out from the time alone, so that a film may begin anywhere in it.

```js
import { Object3D } from 'three';
import { createAdrift, createShipsPassing } from 'roamwright/motion/ships/afloat.js';
import { hullDimensions, hullPeriods } from 'roamwright/motion/ships/hull-hydrostatics.js';

const ships = [new Object3D(), new Object3D()],
  spec = { L: 12, beam: 3, draught: 1.6 }; // half her length and half her breadth
const sail = createShipsPassing(ships, { from: [-900, 400], to: [900, 400], speed: 4, hull: hullPeriods(hullDimensions(spec)) });
const float = createAdrift({ x: 3, z: -8, wander: [0.4, 0.9] });
sail(12.5); // seconds: every ship is where she is then
float(12.5, ships[1].position);
```

## The height of a ship's deck, a raft or a platform under somebody's feet while it rides and rolls

`createRidingDeck` of `motion/ships/riding-deck.js` ([Parts](part.md)). The deck of something that rides, as one walks on it: a ship at her berth, a raft, a lift, the howdah of a beast. Whoever stands there goes up, down and over with it. Told where it is now and how high its floors are in its own frame, it says how high they are in the world.

```js
import * as THREE from 'three';
import { createRidingDeck } from 'roamwright/motion/ships/riding-deck.js';

const matrix = new THREE.Matrix4(); // where she rides, set each frame
const deck = createRidingDeck(matrix, { half: [2.4, 14], heightAt: (x, z) => (z < -9 ? 3.1 : 1.8) }); // her forecastle and her waist
deck(1.2, -10); // metres, or -Infinity beside her
```

**Gives back:** The height of the floor over a place of the world, metres; -Infinity where there is none.

## Whatever floats on my water to rise with its waves and heel in its gusts

`createWaterRide` of `motion/ships/water-ride.js` ([Parts](part.md)). How the water a hull floats on lifts and tilts her: binds the water's squall state (`gust`) and delegates every hull to the unified naval-architecture motion solver (`motion/ships/vessel-motion`). A boat rises with the waves drawn under her at her place and time, rolling and pitching at the natural periods her beam, length, draught and weight give her.

```js
import { hullDimensions, hullPeriods } from 'roamwright/motion/ships/hull-hydrostatics.js';
import { createWaterRide } from 'roamwright/motion/ships/water-ride.js';

const ride = createWaterRide({ gust: () => 0.4 });
const hull = hullPeriods(hullDimensions({ L: 12, beam: 3, draught: 1.6 }));
const { heave, roll } = ride(0, 0, seconds, 0, hull, 1); // on open water; near 0 in a harbour
```

**Gives back:** Pure-time wave ride evaluator writing `{ heave, surge, pitch, roll, yaw, windHeel, turnHeel, waveRoll, wavePitch }` into `out`.

## Where a small boat lies at a pier, and how she leaves it and comes back

`berthAt` of `motion/ships/pier-berths.js` ([Parts](part.md)). Berths along a harbour's piers for boats that sail by day (`createBoatSailing`): where each lies, bow out, and her passages: out past the pier's end in the morning, and in the evening in down the water beside the pier, round in a turn at its inner end, and alongside again.

```js
import { course } from 'roamwright/math/plane/ways.js';
import { berthAt, wayHomeTo, wayOutOf } from 'roamwright/motion/ships/pier-berths.js';

const berth = berthAt({ ex: 0, ez: 0, dir: 0 }, { inward: 7, off: 4.4 }), // a pier's end, and the way in along it
  out = wayOutOf(berth, course([[-80, 0], [-120, 30], [-90, 60]]), 10, 1),
  home = wayHomeTo(berth, -90, 20, 1, 0);
```

**Gives back:** Where she lies, bow out (a boat's bow is her -z); `at(out, off)` gives a point `out` metres out from the pier's end and `off` metres from it on her own side.
