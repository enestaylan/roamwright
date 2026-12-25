---
title: A world
---

# A world

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

What holds for the whole of it: sky, weather, sound, the visitor who walks and flies, and what keeps the frame rate.

Level 5 of 6; made of: [Groups and places](place.md); goes into: [A page](page.md). [All needs](README.md).

## A clock for each frame that never jumps and rests while the page is hidden

`createFrameLoop` of `runtime/frames/frame-loop.js`. The animation loop of a world: one step and one drawing per screen refresh, paused while the page is hidden, with the world's step held to a longest one, the script's work watched, and the frame rate read out now and then.

```js
import { createFrameLoop } from 'roamwright/runtime/frames/frame-loop.js';

const loop = createFrameLoop({
  isPaused: () => document.hidden,
  step: dt => dt > 0, // the world moves by `dt` seconds, never more than a tenth
  render: () => renderer.render(scene, camera),
  requestFrame: () => {},
});
loop.frame(0); // or requestAnimationFrame(loop.frame)
```

**Gives back:** `readings`: `fps`, `ms` (a frame), `scriptMs` (the script's part of a frame), and the `seconds` and `frames` they were read over. `rest()` forgets when the last frame was, so the next only marks the time; `readOutSoon()` reads out at the next frame.

## A journey behind the dark, with a bar and words for each step

`createGuidedJourneys` of `runtime/visitor/guided-journey.js`. A journey the visitor does not see the inside of: the bar says where it goes, the view darkens, the work is done step by step, they are told where they are and the dark lifts. When a step fails, the screen comes back and they are told that too.

```js
import { createGuidedJourneys } from 'roamwright/runtime/visitor/guided-journey.js';

const { journey } = createGuidedJourneys({
  curtain: { fadeTo: async share => console.log('dark', share) },
  screen: { progress: (step, steps, text) => console.log(text), done() {}, say: text => console.log(text) },
  failed: name => console.log(`The way to ${name} is closed.`),
});
journey({ name: 'the harbour', steps: [['Travelling to the harbour', () => {}]], arrived: 'You arrive at the harbour.' });
```

**Gives back:** Resolves true once the dark begins to lift. `steps` are done in turn, the first once it is dark; the bar counts `count` of them, where more follow elsewhere. `arrived` is told at the end; a function may still say that nothing need be. With `lifts: false` the last step has brought the view back itself, and the bar and the dark are left to it.

## A sky with its day and night, clouds, haze, wind and rain in one call

`createWorldSky` of `rendering/world/world-sky.js`. The whole sky of a world as one part: sun, moon and stars, drifting clouds, the haze over the land, wind, weather and the rain it brings, all by one clock. Made of `createDayCycle`, `createSky`, `createCloudDome`, `installHeightHaze`, `createWeather` and `createRainStreaks`, each of which can be had by itself.

```js
import { createWorldSky } from 'roamwright/rendering/world/world-sky.js';

const sky = createWorldSky({ scene, camera, renderer, space: spaces.worldSpace, hour: 17 });
await sky.ready; // the clouds have their tiles
sky.update(1 / 60); // each frame
sky.setHour(23); // the visitor asks for the night
```

**Gives back:** `env`, the sky's state (`createDayCycle`), with `sun`, `hemi`, `wind` and `skyMask`; `update(seconds)`, once a drawn frame; `getHour()` and `setHour(hour)`, `turnTo(hour)`, which lets the sky run there; `isPassing()` and `letPass(passes)`; `setClouds(level)`, `setRain(density)`; `ready`, a promise kept when the clouds can be drawn; `cycle`, all `createDayCycle` gave; `dispose()`. **Ends:** `dispose()`.

## A sky, a sun with shadows, and haze

`createDaylightSky` of `rendering/sky/daylight-sky.js`. Procedural equirectangular sky panoramas and a one-call daylight sky facade that sets up background sky texture, directional sun light with shadows, hemisphere fill, and exponential fog.

```js
import { createDaylightSky } from 'roamwright/rendering/sky/daylight-sky.js';

const { sun, lightDir } = createDaylightSky({ scene, renderer, seed: 7 });
sun.position.set(-40, 60, 30);
```

**Gives back:** `sky`, `sun`, `hemi`, `fog`, `lightDir`, `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [from-map.js](../../examples/from-map.js).

## A visitor who walks and flies, on a desk and on a phone

`createWalkAndFly` of `motion/visitor/walk-and-fly.js`. Going about a world in the first person, ready made: the player (`motion/visitor/player.js`) and the bindings (`runtime/visitor/world-controls.js`) joined, on foot or on the wing. W A S D or the arrows go, the mouse looks, Shift goes faster, F or Space twice changes between flying and walking, Space jumps or rises, Q sinks, Esc or a double click frees the mouse; on a touch screen a stick comes up under the left thumb; one button takes off and rises, another sinks and, at the ground, lands. `createKeyGuide` tells these keys on the page.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createWalkAndFly } from 'roamwright/motion/visitor/walk-and-fly.js';
import { createKeyGuide } from 'roamwright/runtime/pages/key-guide.js';

const spaces = createSpaces({ id: 'town', flyable: true, ground: (x, z) => 0, bound: 400 });
const visitor = createWalkAndFly({ camera, canvas, spaces });
createKeyGuide();
visitor.begin();
visitor.update(1 / 60); // once a frame, the seconds since the last
```

**Gives back:** `update` moves the visitor and the camera, once a frame; `begin` sets off from where the camera is, on the wing unless told `false`; `arrive` sets them down in flight before a place, facing it, over what stands in between; `where` is the visitor, or the camera while nobody goes about. **Ends:** `dispose()`. **Shown by:** [modern-town.js](../../examples/modern-town.js).

## A whole world from its data, in one call

`createWorld` of `rendering/world/world.js`. A whole world in one call: from the data of a place its land, houses, trees and people, a sky with day, night and weather, the picture, someone to walk and fly there, sound, films, the page round it, and what keeps it fast (work on workers, a quality that fits the device, programs made ready before they are seen, frames that rest while nobody looks).

```js
import { createWorld } from 'roamwright/rendering/world/world.js';

const world = await createWorld({
  name: 'The valley',
  seed: 7,
  roads: [{ name: 'The street', line: [[-50, 0], [50, 0]] }],
  houses: 10,
  people: 20,
});
world.sky.setHour(21);
```

**Gives back:** Once the world stands, whether the visitor is in or not: `renderer`, `scene`, `camera`, `worldGroup`, `canvas`, `kinds` as it was given, `spaces`, `homes`, each part by its name (null where there is none), `page`, `ground(x, z)`, `loop` and `dispose()`. **Ends:** `dispose()`. **Shown by:** [small-place/world.js](../../examples/small-place/world.js).

## A world's slow work done by workers

`createWorldWorkers` of `rendering/world/world-workers.js`. The workers of a world made with `createWorld`: people's bodies and the clouds' tiles come from them, and the page draws on meanwhile.

```js
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';
import { createWorldWorkers } from 'roamwright/rendering/world/world-workers.js';
import { createBodyOrders } from 'roamwright/runtime/workers/figure-orders.js';

const workers = await createWorldWorkers();
createCrowdSystem({ scene, camera, orderCrowdLook: createBodyOrders(workers).orderCrowdLook });
```

**Gives back:** The pool of `createPool`, whose `pooled()` says whether there are workers.

## Another sky on another day: clear, veiled, a broken deck, tall heaps

`createSkyKinds` of `rendering/sky/sky-kinds.js`. What kind of sky stands over a land: clear, veiled, a broken deck, fair heaps or tall ones. Each spell of some hours has one, picked by the land, the day and the hour, and it goes over into the next slowly; the same land at the same hour of the same day has the same sky. It holds no state and needs nothing of the page: what it gives is laid on the clouds' field, dome and sky by who asks.

```js
import { createHash } from 'roamwright/math/numbers/random.js';
import { createSkyKinds } from 'roamwright/rendering/sky/sky-kinds.js';

const skies = createSkyKinds({ hash: createHash(7) }),
  likely = { fair: 0.4, clear: 0.2, veils: 0.2, deck: 0.1, heaps: { share: 0, more: 0.6, at: 0.64 } }; // tall heaps in the afternoon
const sky = skies.at(1, 12, 0.6, likely, {}); // land 1, day 12, a little after two: once a frame
// sky.cloud is added to the day cycle's `cloud`; sky.layer and sky.reach go to the clouds' dome, sky.veil and sky.flecks to `uVeil` of the sky
```

**Gives back:** `kindAt(land, spell, likely)`, a spell's kind by name, and `at(land, day, hour, likely, out)`, which fills `out` with the sky's numbers.

## Films: the camera flies its own way while lines are read

`createWorldFilms` of `rendering/world/world-films.js`. Short films in a world: the camera flies a way of its own round a place while a few lines are read, between two dark curtains, and the visitor is then where they were. A film is data: rows for the camera and rows for the lines. For films with people who act there are the scenes (`runtime/films/scene-director.js`).

```js
import { createWorldFilms } from 'roamwright/rendering/world/world-films.js';

const films = createWorldFilms({
  camera,
  groundAt,
  films: [
    {
      name: 'Morning in the street',
      x: 0,
      z: 0,
      camera: [[0, -60, 14, 20, 0, 3, 0], [9, 40, 6, 12, 0, 3, 0]],
      lines: [[1, 8, 'The street wakes before the hills do.']],
    },
  ],
});
films.play('Morning in the street');
films.update(1 / 60); // each frame, after the visitor's
```

**Gives back:** `play` resolves when the film is over; `update` moves the camera and answers whether a film has it. **Ends:** `dispose()`.

## Ground to stand on, decks, walls and the edge of the world

`createSpaces` of `motion/solids/spaces.js`. Keep terrain heights, raised decks and collision queries together for each space the player can enter.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 });
spaces.space.ground(10, 20); // metres
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [modern-town.js](../../examples/modern-town.js).

## Houses that nobody walks or flies through

`addHouses` of `motion/solids/house-solids.js`. Houses that hold whoever goes about among them, from their footprints alone: a flyer is stopped at their walls and set on their roofs, and a walker walks round them, or over the roof they came down on.

```js
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'valley' });
const takeAway = addHouses(spaces, [{ points: [[0, 0], [8, 0], [8, 6], [0, 6]], y0: 0, y1: 7 }]);
```

**Gives back:** Takes them all away again. **Shown by:** [modern-town.js](../../examples/modern-town.js), [small-world-town.js](../../examples/small-world-town.js).

## One wind for the trees, the sails and the smoke

`createWind` of `motion/weather/wind.js`. Share the same horizontal wind between simulation code and shader effects.

```js
import { createWind } from 'roamwright/motion/weather/wind.js';

const { wind, uniforms, update } = createWind({ speed: 1.5, direction: 0.4 });
update(seconds, 0); // once a frame; `uniforms` go into any material that sways
```

**Gives back:** `wind` holds a unit direction (x, z), speed and gust. In the shader, `uWind.xy` is X/Z velocity, `uWind.z` is gust, `uWindAxis` is the fixed prevailing direction, and `uWindDrift` is accumulated displacement in metres. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [from-map-meadow.js](../../examples/from-map-meadow.js).

## Setting the visitor down before a place, out of walls and facing it

`createVisitorStand` of `runtime/visitor/visitor-stand.js`. How a visitor is stood somewhere in the world: out of any wall, facing what they came to see, on foot or in flight, at the height the view asks for. Travel, the way back, a search and the first arrival all end here, so that each stands them the same way.

```js
import { createVisitorStand } from 'roamwright/runtime/visitor/visitor-stand.js';

const player = { x: 0, y: 1.7, z: 0, yaw: 0, pitch: 0 },
  page = { fly: false },
  level = { ground: () => 0 };
const { face } = createVisitorStand({
  page,
  body: { at: player, place: (x, z, yaw) => Object.assign(player, { x, z, yaw }), look() {} },
  current: () => level,
  collide: () => null, // no wall is near
  setFly: on => (page.fly = on),
});
face({ x: 12, z: 40, lookX: 0, lookZ: 0 });
```

**Gives back:** - `stand({ x, z, yaw, y, pitch, fly })`: at a spot, as it says. `y` is the eye's own height, `fly` left out keeps how they go. - `face({ x, z, lookX, lookZ, up })`: clear of walls and turned to a point. `up`, for a flyer: metres higher, looking down at the point; or `{ y, pitch }`, the eye's own. - `spotOf(space, place, { flying, clear })`: where they stand before a place `off` from a space's origin, for `stand`; with `lookX`, `lookZ` where `frame` chose it. The place may say where to stand (`arrive`, from the origin), how high it is (`h`), whether one stands in it (`kind: 'district'`) and whether one comes flying (`fly`). - `eyeAt(space, x, z, { fly, up })`: where the eyes will be there, for whoever makes the view ready first.

## Sound: wind, sea, rain, birds, talk and steps

`createWorldSound` of `runtime/sound/world-sound.js`. What a small world sounds like: wind that grows with height, the sea at its shore, rain, talk among the houses by day, songbirds in the open, crickets and an owl at night, and the visitor's own steps. It is `createSoundscape` with those rules in it.

```js
import { createWorldSound } from 'roamwright/runtime/sound/world-sound.js';

const sound = createWorldSound({ camera, groundAt, air: sky.env, player: visitor.player, homes });
sound.mute(false); // in the visitor's own click
sound.update(1 / 60); // each frame
```

**Gives back:** The soundscape, silent until `mute(false)`; `update(seconds)`, once a frame.

## Sound: wind, water, a crowd, footsteps, with no recordings

`createSoundscape` of `runtime/sound/soundscape.js`. A world's sound, synthesised with the Web Audio API (nothing is loaded): an audio context made on the first unmute, a master gain whose mute fades, looping beds of filtered noise (wind, water, a crowd, talk, rain, a distant battle) whose levels the world sets, sounds placed in the world or somewhere round the listener, the listener carried with the camera, the walker's footfalls by stride, and the synthesised voices of `sound-voices.js`, `sound-impacts.js` and `sound-calls.js`.

```js
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ listenerAt: () => camera.position, listenerMatrix: () => camera.matrixWorld.elements });
sound.ready(); // false until the visitor first asks for sound
```

**Gives back:** The soundscape: `ctx`, `master`, `noise`, `beds`, `muted`, the methods below, and every voice.

## The way of the sun and the moon through a day

`createSunMoonCycle` of `rendering/sky/daylight.js`. Where the sun and the moon stand at each hour of each day, how much of the moon is lit, and the haze that lies over the land.

```js
import * as THREE from 'three';
import { createSunMoonCycle } from 'roamwright/rendering/sky/daylight.js';

const sunMoon = createSunMoonCycle();
const sun = new THREE.Vector3(),
  moon = new THREE.Vector3();
sunMoon(0.5, 3, 0, sun, moon); // noon of the third day: `sun` points up
```

**Gives back:** `hour` is the share of the day that has gone, 0 to 1 from midnight; `days` the days before it; `moonTurn` turns the moon's path, radians. **Shown by:** [small-world.js](../../examples/small-world.js).

## Weather that comes and goes

`createWeather` of `motion/weather/weather.js`. Advance regional rain, dampness, dust and dawn mist for a world clock.

```js
import { mulberry32 } from 'roamwright';
import { createWeather } from 'roamwright/motion/weather/weather.js';
import { createWind } from 'roamwright/motion/weather/wind.js';

const updateWeather = createWeather({ random: mulberry32(42) });
const wind = createWind({ speed: 3 });
const state = { wet: 0, rain: 0, damp: 0, gust: 0, dust: 0, dustStorm: 0, mist: 0, storm: -1 };
const coast = { spell: 'squall', every: [30, 60], lasts: [15, 25], mist: true };
function frame(elapsedSeconds, deltaSeconds, dayFraction) {
  updateWeather(state, deltaSeconds, dayFraction, { region: 'coast', weather: coast, x: 0, z: 0 });
  wind.update(elapsedSeconds, state.gust);
}
frame(1, 1, 0.25);
```

**Shown by:** [scenes.js](../../examples/scenes.js).

## What an address of a world leads to, and where an old one leads now

`createSiteAddresses` of `runtime/pages/site-addresses.js`. The addresses of a world's scenes, places and people, and what stands behind each: which space a page raises for an address, on which land a space stands, where the address of a room or a scene that is gone leads now, and whether an address names nothing. It reads the world's own lists as they are at that moment, so a part fetched later is found too. `createSitePages` holds one; a world that has no pages of its own can make it alone. Worker-safe.

```js
import { createSiteAddresses } from 'roamwright/runtime/pages/site-addresses.js';

const addresses = createSiteAddresses({
  getLocations: () => [{ id: 'quay', name: 'Northport Quay', space: 'valley' }],
  getVisions: () => [{ id: 'cellar', title: 'The Old Cellar' }],
  lands: ['valley'],
  movedScenes: { 'the-last-bell': { at: 'quay' } },
});
addresses.pageOfPath('location/northport-quay'); // 'valley'
addresses.pageOfPath('location/old-cellar'); // 'cellar': it stands alone
addresses.outdoors('scene/the-last-bell'); // 'location/northport-quay'
addresses.unknownPlace('location/atlantis'); // true
```

**Gives back:** The addresses.

## Work done on other threads, so that the picture never waits

`createPool` of `runtime/workers/pool.js`. Schedule jobs across workers, prepare per-worker data and release idle workers.

```js
import { createPool } from 'roamwright/runtime/workers/pool.js';

const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
// const { positions } = await pool.run('hill', { seed: 7 });
```

**Shown by:** [from-map.js](../../examples/from-map.js), [modern-town-people.js](../../examples/modern-town-people.js).
