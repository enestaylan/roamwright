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

## A cloud drawn over the sky for one scene

`drawOvercast` of `rendering/sky/overcast.js`. A cloud drawn over the sky for a scene, on top of the day cycle's own weather. By night it hides the moon: its light goes, and the sky's turns from the moon's blue to a dim grey, so pale stone open to the sky is not lit as if by a moon. By day it hides the sun: the sun's shadow fades as the cloud closes, gone under a sky near-whole; and over snow or ice the light is thrown back and forth between the white ground and the cloud's base until the air itself is white (a whiteout).

```js
import { drawOvercast } from 'roamwright/rendering/sky/overcast.js';

drawOvercast({ sun, hemi, scene }, { cloud: 0.8, day: 1 }); // each frame, after the day's own light
```

## A day that goes round: sun, moon, haze and shadow

`createDayCycle` of `rendering/sky/day-cycle.js`. Full day/night lighting driver: advances the world clock and lunar age, positions the sun and moon, blends sky, fog, hemisphere, cloud, and ground-lift lighting across hours and weather, updates the sky dome and PMREM environment probe, and tracks a texel-snapped directional shadow frustum.

```js
import { createDayCycle } from 'roamwright/rendering/sky/day-cycle.js';

const day = createDayCycle({ scene, camera });
```

**Gives back:** `env`, `sun`, `hemi`, `glow`, `shadowCfg`, `fitShadowCamera`, `openLight`, `update`, `dispose`, `SUN_STRENGTH`, `NOON_LIGHT`. **Ends:** `dispose()`.

## A film with people in it, told as data

`createFilmStage` of `rendering/films/film-stage.js`. Films with people who act, from data alone: who is in one, where each stands, what they do and when. It dresses and raises the cast, makes the things they handle, performs every step of the script, films it (by the film's own camera, or by itself where it has none), and lets them be heard. Every part of it is an engine's own that can be had alone; this is all of them bound to one another.

```js
import { createFilmStage } from 'roamwright/rendering/films/film-stage.js';

const bread = {
  name: 'Bread',
  cast: { ann: { look: { garb: 'gown' }, p: [-1, 0], face: [1, 0] }, bob: { p: [1, 0], face: [-1, 0] } },
  steps: [[1, 'prop', 'loaf', 'hand', 'ann'], [2, 'act', 'ann', 'give', 'bob'], [3, 'prop', 'loaf', 'hand', 'bob']],
};
const stage = createFilmStage({ films: [bread], parent: worldGroup, camera, groundAt });
await stage.open(bread);
stage.update(1 / 60); // each frame: the film goes on, and its camera moves
```

**Gives back:** `playback.line` is what is said now, whose words shape the mouth of whoever speaks. `open` raises a film's cast and its things and sets its first second; `update` plays it on and answers whether it goes on; `close` puts everybody away and gives the hour back. **Ends:** `dispose()`.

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

## A night lit by its own fires and lamps, only the nearest of them real lights

`createFireLightWatch` of `rendering/light/fire-light-watch.js`. The night's own lights, watched for a world. Every flame that lights what is round it is a site in the world's list: a fire (`type: 'fire'`, which also sends up flames and smoke) or a light alone (`type: 'light'`: a lantern, a spell's glow), each known by its flame record (`createFlameSources`); and a world's street lamps may be watched as well. A few times a second the few that matter most, the nearest and strongest in view, are each handed one of a small set of real point lights made once at start-up, before any shader is compiled (`createLightBudget`). A light changing hands fades out and in again by intensity, and is never switched off; each frame it flickers with its flame. A fire on the ground that holds no real light lays a cheap pool of light round it instead (`createFirePools`), which fades as a real light takes it over, so a camp seen from the air still reads lit. Short flashes and a moving spell's light take their turn among the fires.

```js
import { createFireLightWatch } from 'roamwright/rendering/light/fire-light-watch.js';
import { createFlameSources } from 'roamwright/rendering/light/flame-sources.js';

const { sourceOf, flicker, hourShare } = createFlameSources(),
  now = { elapsed: () => seconds, frame: () => frame, spaceId: () => 'world', ground: heightAt, openLight, direct },
  watch = createFireLightWatch({
    parent: scene,
    camera,
    sites,
    flameOf: site => sourceOf(site, 'fire', 0.6),
    flicker,
    hourShare,
    ...now,
  });
watch.build('high'); // before any shader is compiled
```

**Gives back:** `build(preset)` makes the lights (before any shader is compiled); `fitShadow(preset)` sizes the first light's shadow for a quality preset; `update(dt, night)` each frame (night: 0 by day, 1 at night); `watchLamps(list)`; `flash(x, y, z, tint, light, life)` a short light; `spell(r, g, b, { kind, reach })` a moving light with optional flame kind and reach in metres, returning `{ move(point, power), release() }`; `soon()` chooses again in the coming frame; `refreshShadow()` rescans lights and forces the point shadow to redraw on the next lit frame (e.g. after a scene places new cast members into an already-lit room); and `lead`, the brightest fire light now ({ position, intensity, on }).

## A page that comes back when the graphics card has dropped it

`watchContextLost` of `runtime/device/context-lost.js`. WebGL context-loss recovery controller: steps down quality for one visit when a visible page drops its GPU context, preserves manual Settings choices, ignores background-tab or pagehide losses, caps consecutive renewals per session, and reloads or renews the page in place. A page that is not shown is renewed only when it is shown again: renewed unseen, it would take from the page that is looked at. Worker-safe: canvas and browser host enter via parameters.

```js
import { watchContextLost } from 'roamwright/runtime/device/context-lost.js';

const stop = watchContextLost({ canvas, getQuality, isInWorld, keepOnce, keepFit, hasManualChoice, onRenew, onReload });
```

**Gives back:** `dispose`. **Ends:** `dispose()`.

## A reflection on misty water that stays sharp, and does not jump between two waters in a held shot

`withoutMist` of `rendering/mirrors/mirror-pass.js`. What goes on round a mirror's own pass, and when it may change hands. The mist over water is lowered to where the light's folded path sees it and the picture's depth softening is let go, so the reflection is as sharp as the thing reflected; and in a scene the mirror stays with the water it was given to until a cut, so that a held shot never shows its reflection changing hands.

```js
import { mirrorTurns, withoutMist } from 'roamwright/rendering/mirrors/mirror-pass.js';

const aroundRender = withoutMist({ mistNow: () => ({ level: 0, depth: 12, thick: 0.4 }), setMist, softness: sceneDepth.uSoft });
// the reflection is made with { aroundRender }, and drawn once a frame:
const render = mirrorTurns({ render: renderMirror, cuts, now: () => ({ space: 'harbour', enabled: true, frame }) });
```

**Gives back:** The reflection's `aroundRender`.

## A sky with clouds, a sun and far ridges

`createSky` of `rendering/sky/sky.js`. Render the sky and its depth mask from a cloud field and a cloud dome, sharing the coherent atmosphere function with height haze, painting parallax far-ridge silhouettes with pooled foot mist on open horizons, and drawing a lens-like Gaussian sun core with two atmospheric halos.

```js
import { createCloudDome } from 'roamwright/rendering/sky/cloud-dome.js';
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createSky } from 'roamwright/rendering/sky/sky.js';

const field = createCloudField(),
  sky = createSky({ field, dome: createCloudDome({ renderer, field }) });
```

**Gives back:** `mesh`, the sky; `mask`, the same drawn black and white for the light shafts; and `dispose`. **Ends:** `dispose()`.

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

## A still that is not taken from inside a wall or a tree

`createClearView` of `rendering/camera/clear-view.js`. A camera placed by hand, stepped clear of what it stands in: a still taken inside a house, a rock or a tree's crown shows its inside or a picture full of leaves. It moves to the nearest free place and keeps what it looked at in the middle.

```js
import * as THREE from 'three';
import { createClearView } from 'roamwright/rendering/camera/clear-view.js';

const camera = new THREE.PerspectiveCamera();
camera.position.set(0, 1.7, 0);
const inTheOak = (x, z, room) => Math.hypot(x, z) < 1 + room,
  clearView = createClearView({ camera, space: () => ({ id: 'wood', ground: () => 0 }), collide: inTheOak });
clearView(); // true: it stood in the oak, and stands beside it now
```

**Gives back:** Steps the camera clear; answers whether it had to move.

## A visitor who is handed to a film and set down again after it

`createFilmVisitor` of `motion/films/film-visitor.js`. The visitor of a world that shows films: what the director asks of them (`runtime/films/scene-director.js`, its `visitor`). They let go of what they hold down as a film begins, are remembered where they stood, set down there again or beside the film's place after it, and have their own view back.

```js
import { createFilmVisitor } from 'roamwright/motion/films/film-visitor.js';

const player = { x: 4, y: 1.7, z: 9, yaw: 0, pitch: 0 },
  guest = createFilmVisitor({ camera, player, space: () => ({ id: 'yard' }) });
const before = guest.whereabouts();
player.x = 90;
guest.goBack(before);
player.x; // 4
```

**Gives back:** `eye`, `view`, `halt`, `whereabouts`, `goBack`, `standBy`, `gaze`, `takeOver`.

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

## A visitor who walks, swims, climbs steps and flies

`createPlayer` of `motion/visitor/player.js`. First-person walking and flight over terrain, water and raised surfaces.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createPlayer } from 'roamwright/motion/visitor/player.js';

const spaces = createSpaces(
    { id: 'meadow', bound: 500, waterLevel: -10 },
    { deckCellSize: 24, colliderCellSize: 16, maxRadius: 1 },
  ),
  player = createPlayer(spaces);
player.input.forward = 1;
player.update(1 / 60);
```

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

## Clouds whose shadows lie under them

`createCloudField` of `rendering/sky/cloud-field.js`. Where the clouds are: the one field that the sky draws them from and the ground takes their shadows from, so that a shadow lies under its cloud.

```js
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';

const field = createCloudField({ height: 1200 });
```

## Clouds with depth for a few thousand pixels a frame

`createCloudDome` of `rendering/sky/cloud-dome.js`. Clouds with depth, drawn into a map of the sky a band at a time and only again when the sky has changed: the price of a cloudy sky is a few thousand pixels a frame, not the whole screen.

```js
import { createCloudDome } from 'roamwright/rendering/sky/cloud-dome.js';
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';

const clouds = createCloudDome({ renderer, field: createCloudField() });
```

**Gives back:** `uniforms` and `sampleGLSL` for the sky's own shader to read the map with, and the functions that move the clouds on and draw the bands that are due. `setDetail(level)` says how finely; `prepare(levels)`, called after it while the world loads, has the other levels ready that a world may change to while it is watched. Both promise when the programs are ready. `isAtLevel()` says whether the clouds on show are drawn at the level asked for last.

## Films: the camera flies its own way while lines are read

`createWorldFilms` of `rendering/world/world-films.js`. Short films in a world: the camera flies a way of its own round a place while a few lines are read, between two dark curtains, and the visitor is then where they were. A film is data: rows for the camera and rows for the lines, and in one with people who act, who they are (`cast`), what they do (`steps`) and what they handle (`things`), all as `createFilmStage` (`rendering/films/film-stage.js`) takes it.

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

**Gives back:** `ready` is kept once the stage of those with a cast stands; `play` resolves when the film is over; `update` moves the camera and answers whether a film has it. **Ends:** `dispose()`.

## Ground to stand on, decks, walls and the edge of the world

`createSpaces` of `motion/solids/spaces.js`. Keep terrain heights, raised decks and collision queries together for each space the player can enter.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 });
spaces.space.ground(10, 20); // metres
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [modern-town.js](../../examples/modern-town.js).

## Haze in the low ground and over the rim of the land

`installHeightHaze` of `rendering/sky/height-haze.js`. Haze that lies in the low ground and thins with height, takes the sun's colour towards the sun and closes over the rim of the land. It takes the place of the fog of Three.js in every material.

```js
import { installHeightHaze } from 'roamwright/rendering/sky/height-haze.js';

const haze = installHeightHaze(); // before any material with fog is compiled
```

**Gives back:** `setHaze`, `setMist` and `setClip` to call once a frame, `hazeData` (the numbers the shaders read) and `dispose`, which gives Three.js its own fog back. A second install before that throws. **Ends:** `dispose()`.

## Houses that nobody walks or flies through

`addHouses` of `motion/solids/house-solids.js`. Houses that hold whoever goes about among them, from their footprints alone: a flyer is stopped at their walls and set on their roofs, and a walker walks round them, or over the roof they came down on.

```js
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'valley' });
const takeAway = addHouses(spaces, [{ points: [[0, 0], [8, 0], [8, 6], [0, 6]], y0: 0, y1: 7 }]);
```

**Gives back:** Takes them all away again. **Shown by:** [modern-town.js](../../examples/modern-town.js), [small-world-town.js](../../examples/small-world-town.js).

## Rain that slants with the wind

`createRainStreaks` of `rendering/sky/rain-streaks.js`. Falling rain round the viewer, in one draw.

```js
import * as THREE from 'three';
import { createRainStreaks } from 'roamwright/rendering/sky/rain-streaks.js';

const rain = createRainStreaks({
  capacity: 4000,
  windUniforms: { uWind: { value: new THREE.Vector3() }, uWindDrift: { value: new THREE.Vector2() } },
});
scene.add(rain.mesh);
rain.update(camera.position, 0, 0.7);
```

**Gives back:** `mesh`, `color`, `update`. **Shown by:** [modern-town.js](../../examples/modern-town.js), [scenes.js](../../examples/scenes.js).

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

## Shade under roofs, arches and trees

`createSkyOcclusionShader` of `rendering/light/sky-occlusion.js`. Darkens what stands under a roof, an arch or trees by how much open sky it sees, from a small map drawn from above now and then.

```js
import * as THREE from 'three';
import { createSkyOcclusionShader } from 'roamwright/rendering/light/sky-occlusion.js';

const shade = createSkyOcclusionShader({ minimum: 0.2, underCover: 0.35 }),
  wall = new THREE.MeshStandardMaterial();
wall.onBeforeCompile = shader => shade.patch(shader); // its map is `createSkyOcclusion`'s to draw
```

**Gives back:** Call `patch` in a material's `onBeforeCompile`; `more` is shader text put before the light is dimmed.

## Shadows of hills and woods a kilometre off

`createFarShadow` of `rendering/shadows/far-shadow.js`. A second, wider shadow map for the sun: hills, towns and woods far off throw shadows too, and the near map can stay sharp round the visitor.

```js
import { createFarShadow } from 'roamwright/rendering/shadows/far-shadow.js';

const far = createFarShadow({ scene, camera, direction, ground: () => 0, config: { half: 900, depth: 3000 }, mapSize: 1024 });
```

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

`createSoundscape` of `runtime/sound/soundscape.js`. A world's sound, synthesised with the Web Audio API (nothing is loaded): an audio context made on the first unmute, a master gain whose mute fades, looping beds of filtered noise (wind, water, a crowd, talk, rain, a distant battle) whose levels the world sets, sounds placed in the world or somewhere round the listener, the listener carried with the camera, the walker's footfalls by stride, and the synthesised voices of `sound-voices.js`, `sound-impacts.js`, `sound-powers.js` and `sound-calls.js`.

```js
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ listenerAt: () => camera.position, listenerMatrix: () => camera.matrixWorld.elements });
sound.ready(); // false until the visitor first asks for sound
```

**Gives back:** The soundscape: `ctx`, `master`, `noise`, `beds`, `muted`, the methods below, and every voice.

## The films of a world to be found by walking up to them

`createStoryGuide` of `rendering/marks/story-guide.js`. The way through a world's films: a marker stands where each is set and starts it when somebody walks in, a pointer on the page leads to the one suggested next, and a line says what to do. The markers are `createSceneMarkers`'; here is when they stand, what they start and what the page says.

```js
import { createLabelRange } from 'roamwright/rendering/marks/label-range.js';
import { createStoryGuide } from 'roamwright/rendering/marks/story-guide.js';

const valley = { id: 'valley', flyable: true, ground: groundAt },
  guide = createStoryGuide({
    films: [{ title: 'The ford at dusk', space: 'valley', marker: [2, 0] }],
    markers: { camera, defaultParent: scene, getViewport: () => ({ width: 1280, height: 720 }), labelRange: createLabelRange(4, 30) },
    space: () => valley,
    spaceOf: () => valley,
    placeOf: (film, out) => Object.assign(out, { x: 40, y: 0, z: -12 }),
    isSeen: () => false,
    begin: film => console.log(film.title), // somebody has stepped into its ring
    visitor: { player: { x: 0, y: 1.7, z: 0 }, isFlying: () => false },
  });
guide.stand();
guide.refresh();
guide.update(1 / 60, seconds); // each frame
```

**Gives back:** `stand` sets a marker at each film whose space stands and has none; `refresh` shows those that can be played; `suggest` picks the next anew; `arrived` disarms them, so that a light is stepped into and never woken in; `letGo` forgets those of a space that is gone.

## The light of the sky on everything, without a stall as the hours pass

`createSkyPMREM` of `rendering/sky/sky-pmrem.js`. Incremental sky and cloud-dome PMREM baker. Allocates one persistent cube PMREM render target at boot so `scene.environment` is bound once (zero shader recompiles) and updates in place every few simulated minutes or smoothly across scripted `hour` glides (zero pops and zero runtime render-target allocations).

```js
import { createSkyPMREM } from 'roamwright/rendering/sky/sky-pmrem.js';

const light = createSkyPMREM({ renderer, skyMaterial, dome });
```

## The sound and the dust of a film's people without placing any

`createSceneFoley` of `motion/films/scene-foley.js`. All that is heard and thrown up under the people of a film: their footfalls and hooves, the scuff of a lunge, the air past one who falls and the ground that meets them, the sound of each step of the script, and a battle a long way off. Made of `createStrideFoley`, `createScriptFoley` and `createSurfaceClassifier` (`runtime/sound/`), which can each be had alone.

```js
import { createSceneFoley } from 'roamwright/motion/films/scene-foley.js';
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ host: globalThis }),
  foley = createSceneFoley({ sound, actors: { smith: actor }, groundAt, listenerAt: () => camera.position, underfoot: { isSand: () => true } });
foley.step([0, 'act', 'smith', 'draw'], { x: 0, y: 0, z: 0 }); // the blade is heard
foley.update(1 / 60, { cast: { smith: {} } }); // each frame: the steps of a film's cast
```

**Gives back:** `step`: a step of the script, as it fires. `scuff(x, y, z, hard?)`: a foot planted hard. `bodyFalls(x, y, z)`: what the ground throws up under a body. `leaves(actor, fall)` and `lands(actor, landing)` as the performer's `onLeft` and `onLanded` tell them. `update` follows the cast of the film that plays, a new one's from its first frame. `hostClash(x, y, z, 0..1)` and `hostVolley(x, y, z)`: two hosts far off. `clear` as it ends.

## The state one film plays by, shared by all that play it

`createScenePlayback` of `rendering/films/scene-playback.js`. What one film keeps while it plays: which one it is, where it is set, how far it has come, where its lens is and what the visitor goes back to. The director (`runtime/films/scene-director.js`), the performer, the stage and the shots all read and write this one record, so none of them needs another to know where the film stands.

```js
import { createScenePlayback } from 'roamwright/rendering/films/scene-playback.js';

const { playback, cues } = createScenePlayback();
playback.ev; // null: nothing plays
cues.nextIndex; // 0, the first step
```

**Gives back:** `cues`: the cursor over the film's steps. `playback`: `ev` (the film's record, null when none plays), `preparing`, `ready`, `paused`, `held` (its player holds the world still: paused, or seeking behind its curtain), `ending`, `replay`; `A` (where it is set, metres), `t` (seconds into it), `si` (its next step), `cap` (the caption showing, -1 for none), `spaceState` (the space's own state before a step raised another); `rig`, `p` and `l` (its camera, that one's place and what it looks at), `drawn` (metres it stands back on a narrow window, -1 before the first shot), `cut`, `blend`, `fromPos` and `fromQuat` (the visitor's own view, blended from), `back` (where they go back to) and `away` (who was sent off for it).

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

## Water that mirrors what stands about it

`createPlanarReflection` of `rendering/mirrors/planar-reflection.js`. Screen-budgeted planar water reflection pass with multi-body ownership, terrain line-of-sight checks, hysteresis, scene cut locking and mist-floor hooks.

```js
import { createPlanarReflection } from 'roamwright/rendering/mirrors/planar-reflection.js';

const mirror = createPlanarReflection({ renderer, scene, camera, now: () => ({ space: 'world', enabled: true, frame: 0 }) });
```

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
