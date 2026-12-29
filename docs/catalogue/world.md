---
title: A world
---

# A world

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

What holds for the whole of it: sky, weather, sound, the visitor who walks and flies, and what keeps the frame rate.

Level 5 of 6; made of: [Groups and places](place.md); goes into: [A page](page.md). [All needs](README.md).

## A clock for each frame that never jumps and rests while the page is hidden

`createFrameLoop` of `runtime/frames/frame-loop.js`. The animation loop of a world: one step and one drawing per screen refresh, at most sixty a second, paused while the page is hidden, with the world's step held to a longest one, the script's work watched, and the frame rate read out now and then.

```js
import { createFrameLoop } from 'roamwright/runtime/frames/frame-loop.js';

const loop = createFrameLoop({
  isPaused: () => document.hidden,
  step: dt => dt > 0, // the world moves by `dt` seconds, never more than a tenth
  render: () => renderer.render(scene, camera),
  requestFrame: () => {},
});
loop.frame(0); // one frame by hand; `loop.start()` lets them follow the screen
```

**Gives back:** `start` has the first frame drawn at the screen's next refresh, and the others after it. `readings`: `fps`, `ms` (a frame), `scriptMs` (the script's part of a frame), and the `seconds` and `frames` they were read over. `rest()` forgets when the last frame was, so the next only marks the time; `readOutSoon()` reads out at the next frame; `uncap()` draws at every refresh, for a tool that times frames, until `uncap(false)`.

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

## A frame drawn through its passes, with mirrors and far shadows before it and names over it

`createFramePicture` of `rendering/world/frame-picture.js`. One frame of a world on the screen: what stands is placed, mirrors and far shadows are drawn, then the scene through its passes, and the names over it. In the hidden frames of an arrival only the one heavy pass whose turn it is.

```js
import { createFramePicture } from 'roamwright/rendering/world/frame-picture.js';

const draw = createFramePicture({
  renderer,
  scene,
  camera,
  post: { on: false }, // or createPostProcessing's
  page: { elapsed: 0, arrivalFrame: -1 },
  before: [() => scene.updateMatrixWorld()],
});
draw(1 / 60);
```

**Gives back:** Draws a frame, told the seconds since the last.

## A harbour, a lake or a river before a town of today, with the town mirrored in it and wakes behind its boats

`createCityWater` of `rendering/towns/city-water.js`. The water a town of today lies by, a river, a harbour or a lake: one level sheet with the sky and the town mirrored in it, that carries the wakes of the boats on it. The mirror is a second drawing of the town, so it is drawn only for one who stands near the water or high over it.

```js
import { createCityAir } from 'roamwright/rendering/towns/city-air.js';
import { createCityFerry } from 'roamwright/rendering/towns/city-ferry.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createCityWater } from 'roamwright/rendering/towns/city-water.js';

// a harbour before a town: water wherever `isWater` says so, down to the horizon
const uniforms = cityUniforms(),
  air = createCityAir({ sky, uniforms: cityGlassUniforms(uniforms, null) }),
  water = createCityWater({
    renderer, scene, camera, group: scene,
    rect: { x0: -3000, z0: 0, x1: 3000, z1: 6000 },
    isWater: (x, z) => z > 40 + x * 0.1,
    reach: { near: 150, over: 60 },
  });
createCityFerry({ group: scene, uniforms, water, route: { from: { x: 0, z: 60 }, to: { x: 900, z: 900 }, stream: [1, 0], level: 0 } });
water.light(air.water); // each frame: the hour, as `createCityAir` keeps it
water.draw(seconds);
```

**Gives back:** `light` gives the water the hour's sky, `draw` moves it and draws what it mirrors, once a frame before the scene. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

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

## A lit square of a city of today with its people, cars, things and screens, by one call

`standCitySquare` of `rendering/world/city-square.js`. Sets a square of a city of today into a world of `createWorld`, as one call from its `build`: its quarter (`standCityQuarter`), what stands and lies about in it, posts with signals at its crossings, steps to sit on, screens that light it, steam, the city as far as one sees, and all who walk and drive. The place brings rows and numbers; every part may be left out.

```js
import { createWorld } from 'roamwright';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { standCitySquare } from 'roamwright/rendering/world/city-square.js';

const { plan, houses } = planQuarter({ seed: 7 });
let square = null;
await createWorld({
  name: 'The square',
  build: world => void (square = standCitySquare({ world, plan, houses, things: [{ kind: 'bin', x: 4, z: 9 }], sirens: [[90, 3, -30]] })),
  onFrame: dt => square?.update(dt),
});
```

**Gives back:** `sound` lets its streets be heard, as `also` of `createWorldSound`; `update` once a frame with its seconds; true once all in reach stands and walks. **Shown by:** [times-square/world.js](../../examples/times-square/world.js).

## A map, a list or a search that takes the visitor to a point, on this land or another

`createLandTravel` of `runtime/visitor/land-travel.js`. Journeys to a point of a land: the dark, the crossing to another land where one is needed, the ground and houses made ready behind the dark, and the visitor set down facing what they came to see. A journey that crosses is noted, and taken up again on the far side.

```js
import { createLandTravel } from 'roamwright/runtime/visitor/land-travel.js';

const { travel } = createLandTravel({ page, lands, notes, stand, journey, stage, prepare });
travel({ land: 'north', x: 40, z: 12, lookX: 60, lookZ: 12, name: 'the mill' });
```

**Gives back:** `travelToMarker` ends where a scene's marker is well seen, sought from a point beside it.

## A named place that a label, a map and an address all lead to

`createPlaceTravel` of `runtime/visitor/place-travel.js`. Journeys to a named place, wherever it stands: at a point of a land that is there, on a land that must be raised first, or inside a space of its own (a ship, a cellar, a town of a few streets), which is entered on the way. A label, a choice on the map and a shared address all end at the same spot.

```js
import { createPlaceTravel } from 'roamwright/runtime/visitor/place-travel.js';

const { travelTo } = createPlaceTravel({
  ...{ page, spaces, isBuilt, current, ensure, pageOf, pathOf, land, view, journey, stand, enter, show },
  ...{ first: 'world', beside: 2, isInside: place => place.space !== undefined },
});
travelTo({ id: 'mill', name: 'The mill', x: 40, z: 12 });
```

**Gives back:** `travelTo(place, 'place')` calls that arrival at its end; `travelInto` goes to a place in a space; `spot` is where such a place stands, in the world's metres, and `setDownAt` where the visitor is set down there, the last three only where the view was framed anew.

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

**Gives back:** `build(preset)` makes the lights (before any shader is compiled); `fitShadow(preset)` sizes the first light's shadow for a quality preset; `update(dt, night)` each frame (night: 0 by day, 1 at night); `watchLamps(list)`; `flash(x, y, z, tint, light, life)` a short light; `spell(r, g, b, { kind, reach })` a moving light with optional flame kind and reach in metres, returning `{ move(point, power), release() }`; `soon()` chooses again in the coming frame; `cut()` chooses now, every light at once at its full, for a camera that has jumped (a film's cut); `refreshShadow()` rescans lights and forces the point shadow to redraw on the next lit frame (e.g. after a scene places new cast members into an already-lit room); and `lead`, the brightest fire light now ({ position, intensity, on }).

## A page that comes back when the graphics card has dropped it

`watchContextLost` of `runtime/device/context-lost.js`. WebGL context-loss recovery controller: steps down quality for one visit when a visible page drops its GPU context, preserves manual Settings choices, ignores background-tab or pagehide losses, caps consecutive renewals per session, and reloads or renews the page in place. A page that is not shown is renewed only when it is shown again: renewed unseen, it would take from the page that is looked at. Worker-safe: canvas and browser host enter via parameters.

```js
import { watchContextLost } from 'roamwright/runtime/device/context-lost.js';

const stop = watchContextLost({ canvas, getQuality, isInWorld, keepOnce, keepFit, hasManualChoice, onRenew, onReload });
```

**Gives back:** `dispose`. **Ends:** `dispose()`.

## A page that measures itself, wound on to a second of a film and held there

`createProbeFilm` of `runtime/frames/probe-world.js`. What only the world knows of a page that measures itself (`rendering/measure/perf-probe.js`): the films it can wind on and hold, its light, and changes of its own to try.

```js
import { createProbeFilm } from 'roamwright/runtime/frames/probe-world.js';

const director = { ev: { id: 'arrival' }, t: 0, ready: true, ending: false, paused: false };
const film = createProbeFilm({ director, page: { mode: 'scene' }, step: seconds => (director.t += seconds) });
await film.seekScene(12); // twelve seconds in, without a picture between
film.holdScene(true);
```

**Gives back:** `getScene`, `seekScene`, `holdScene`.

## A pool or a basin that mirrors the trees, houses and people about it

`createBasinMirror` of `rendering/water/basin-mirror.js`. What stands about a pool, mirrored in it: the engine's flat mirror (`planar-reflection.js`) laid on the water of basins (`basin-water.js`). One sheet at a time, the one the viewer is nearest to and has in view; the others, and all of them from afar, mirror the sky alone as they do without it.

```js
import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';
import { createBasinMirror } from 'roamwright/rendering/water/basin-mirror.js';
import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';

const basins = [basinArea({ points: roundOutline(0, 0, 5), y: 0 })],
  water = createBasinWater({ parent: scene, basins }),
  mirror = createBasinMirror({ renderer, scene, camera, basins, material: water.mesh.material });
let frame = 0;
mirror.draw(frame++); // before each frame, when the camera stands where the frame is seen from
```

**Gives back:** `size`, when the screen's size has changed. **Ends:** `dispose()`. **Costs:** what the pool can show is drawn a second time, at `scale` of the screen, while the viewer is within `reach` of it; else nothing **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## A quarter of a town of today in a world of its own, by one call

`standCityQuarter` of `rendering/towns/city-in-world.js`. Sets a quarter of a town of today into a world of `createWorld`, as one call from its `build`: its houses, streets and trees, the light of its lamps and windows by the world's own sky, wet streets that mirror it, and walls one cannot walk through. The quarter may be planned from a seed (`planQuarter`) or stand on the outlines of a map (`planMappedQuarter`).

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterLand } from 'roamwright/geometry/towns/quarter-land.js';
import { standCityQuarter } from 'roamwright/rendering/towns/city-in-world.js';
import { createWorld } from 'roamwright/rendering/world/world.js';

const quarter = planQuarter({ seed: 7 });
let city = null;
await createWorld({
  name: 'The quarter',
  land: () => quarterLand({ quarter, river: null }),
  houses: false,
  people: false,
  build: world => void (city = standCityQuarter({ world, quarter })),
  onFrame: () => city?.update(),
});
```

**Gives back:** `update`, once a frame before the picture; true once every house in reach stands in the form it is due. `air` tells `isDark()` and the light on the `water`. `raised()`: how much of it `all` stands, from 0 to 1, and how much of what is `inSight`, for `world.tellRaised`. **Ends:** `dispose()`. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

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

**Gives back:** `env`, the sky's state (`createDayCycle`), with `sun`, `hemi`, `wind` and `skyMask`; `update(seconds)`, once a drawn frame; `getHour()` and `setHour(hour)`, `turnTo(hour)`, which lets the sky run there; `isPassing()` and `letPass(passes)`; `setClouds(level)`, `holdRain(rain)`, which lets it rain so hard (0 to 1) at once, or keeps it dry with 0, until it is given null; `setRain(density)`, how thickly rain is drawn; `skyPicture(width)`, the sky as it is now in one picture, for what mirrors it by itself (`createSkyPMREM`), and `lightOfSky()`, how strongly it lights the scene; `ready`, a promise kept when the clouds can be drawn; `cycle`, all `createDayCycle` gave; `dispose()`. **Ends:** `dispose()`.

## A sky, a sun with shadows, and haze

`createDaylightSky` of `rendering/sky/daylight-sky.js`. Procedural equirectangular sky panoramas and a one-call daylight sky facade that sets up background sky texture, directional sun light with shadows, hemisphere fill, and exponential fog.

```js
import { createDaylightSky } from 'roamwright/rendering/sky/daylight-sky.js';

const { sun, lightDir } = createDaylightSky({ scene, renderer, seed: 7 });
sun.position.set(-40, 60, 30);
```

**Gives back:** `sky`, `sun`, `hemi`, `fog`, `lightDir`, `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [from-map.js](../../examples/from-map.js).

## A spot before each place of a world from which a visitor sees it, clear of walls and trees

`createPlaceStands` of `motion/visitor/place-stands.js`. Where a visitor is set down at a place of a world, just over the ground and with the place before them: some metres out from the main door of a house one walks into, else beside the place where nothing stands about them and nothing hides it. The same place gives the same stand each time, so that its address opens on the same sight. Worker-safe.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { createPlaceStands } from 'roamwright/motion/visitor/place-stands.js';

const spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 });
const standAt = createPlaceStands({ spaces, towards: { x: 0, z: 0 } });
standAt({ name: 'The old mill', x: 40, z: 0, reach: 8 }); // { eye: [26, 1.8, 0], look: [40, 2.4, 0] }
```

**Gives back:** Finds a place's: `[x, y, z]`, `y` the height itself; null where there is no room anywhere about it.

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

## A sun's shadow drawn once for what stands, and each frame for what moves

`createStillSunShadow` of `rendering/shadows/still-sun-shadow.js`. The sun's shadow of a town that stands still with people and vehicles moving in it: the shadow of what stands is drawn once and kept, and each frame only what moves is drawn over a copy of it.

```js
import * as THREE from 'three';
import { createStillSunShadow } from 'roamwright/rendering/shadows/still-sun-shadow.js';

const sun = new THREE.DirectionalLight(),
  shadows = createStillSunShadow(renderer, sun);
shadows.moves(barrier); // told once of each thing that moves
shadows.begin(); // each frame, before anything is drawn
```

**Gives back:** `moves` tells of a mesh that moves; `begin`, once a frame before anything is drawn, has the moving shadows drawn anew with the next picture; `cloud`, when the hour changes, tells whether the sun stands behind closed cloud: it then casts no shadow, and none is drawn or read. No program is built anew for it. **Ends:** `dispose()`.

## A town of many buildings that stops walkers, hides what is behind it and is drawn a square at a time

`createTownSite` of `rendering/world/town-site.js`. Where a world is built upon: gives every part of a town its site by its place, gathers what is built in squares of the plan that are drawn or left out as one, keeps what stops a walker and what hides the view, and hands it all to the world. What the first picture does not show can be built after it, a step at a time.

```js
import * as THREE from 'three';
import { cargoLot } from 'roamwright/geometry/towns/cargo-lot.js';
import { oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { createTownSite } from 'roamwright/rendering/world/town-site.js';
import { createWorld } from 'roamwright/rendering/world/world.js';
import { overFrames } from 'roamwright/runtime/frames/in-steps.js';

let goods;
await createWorld({
  name: 'The storehouse',
  houses: false,
  build(world) {
    const site = createTownSite(world, { seed: 4 });
    const at = (x, z) => new THREE.Matrix4().makeTranslation(x, site.ground(x, z), z);
    site.stand(oldTownHouse(site.siteAt(4, -9), { at: at(4, -9) }));
    site.done();
    const lots = [{ x: 12, z: -9, of: 'crates' }];
    goods = site.later(lots, ({ x, z, of }) => cargoLot(site.siteAt(x, z), { at: at(x, z), of }));
  },
});
await overFrames(goods); // the first picture need not wait for the cargo
```

**Gives back:** `siteAt`, the kit's site for a part there; `stand`, keeps what a part tells it stands on, including its exact roof and chimney where it gives `stands` for `addHouses`, and its sheds where it gives `roofs`; `standDrawn`, the same of what is great or has domes and arches: `build` is given the site for that place, and what it draws there stops who flies and carries who lands, face by face; `stop`, more of the kind, `{ x, z, halfWide, halfDeep, turn, round, y, high }`; `done` hands over all there is since the last time; `later`, the steps of building more, for `overFrames`. **Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A visitor who flies as a bird and sees a little of it

`createVisitorBird` of `rendering/animals/visitor-bird.js`. The bird a visitor is while they fly: they look out of its eyes, as they do on foot, and of itself they see only the small head with its bill, at the foot of the picture. The camera is `createPlayer`'s and is never touched. The head lies still in the view whichever way one looks, and does nothing by itself. On foot, in a room, and in a film that has taken the camera there is none.

```js
import { createPlayer } from 'roamwright/motion/visitor/player.js';
import { createVisitorBird } from 'roamwright/rendering/animals/visitor-bird.js';

const { player, input, update, applyCamera } = createPlayer(spaces, { fly: 24, flyFast: 70 }),
  bird = createVisitorBird({ parent: scene, spaces, input });
// each frame
update(1 / 60);
bird.update(1 / 60);
applyCamera(camera); // of createPlayer: the visitor's own eyes
bird.applyTo(camera);
bird.carriedIn(temporalAA.carryHistory); // the smoothed picture is told that it goes along
```

**Gives back:** `update` once a frame, and `applyTo` once the camera stands at the visitor's eyes; `carriedIn` tells a smoothed picture (`carryHistory`) what goes along with it; `hide` takes it out of the picture until `applyTo` is called again, as for a film; `rest` ends the flight at once; `settle` has it in its place at once, where the visitor has been put. **Ends:** `dispose()`.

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

## A wet street that mirrors the town over it

`createWetStreetMirror` of `rendering/towns/city-wet-mirror.js`. The street as its wet ground mirrors it: the engine's flat mirror (`planar-reflection.js`) laid at the level of the road, for the material of a town of today.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterBounds } from 'roamwright/geometry/towns/city-skyline.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createWetStreetMirror } from 'roamwright/rendering/towns/city-wet-mirror.js';

const uniforms = cityUniforms(),
  bounds = quarterBounds(planQuarter({ seed: 7 }).plan),
  mirror = createWetStreetMirror({ renderer, scene, camera, uniforms, bounds });
mirror.draw(0, true, 0); // before each frame: the road's height, whether it is wet, and the frame's number
```

**Gives back:** `draw`, before each frame: `level`, the road's height in metres near the viewer; `on`, whether the ground is wet and the viewer near enough to see it. `size`, when the screen's size has changed. **Ends:** `dispose()`.

## A whole town that hides what is behind it and that no flyer goes through

`blockField` of `motion/solids/block-field.js`. A town's walls and houses for the eye and for whoever flies, as upright blocks: thousands of them make one solid that is asked in no time, because only the few about a point are looked at. The blocks are what `standingGround` tells of a building that says how `high` it is; walkers are stopped by the space's own colliders and feel nothing of these.

```js
import { createSpaces } from 'roamwright';
import { blockField } from 'roamwright/motion/solids/block-field.js';

const spaces = createSpaces({ id: 'town' });
spaces.solids.add(blockField([{ x: 4, y: 0, z: -9, halfWide: 3, halfDeep: 4, turn: 0.3, high: 7 }]));
```

**Gives back:** A solid for `createKeepOut` (`spaces.solids`). Its distance is never more than the true one, and right within twelve metres.

## A world whose steps of quality can be measured

`createWorldTable` of `rendering/world/world-table.js`. What `tools/quality-table.cjs` asks of a world of `createWorld`: the steps of its quality, how to draw with any of them, who is near, and what the page holds in memory. A tool fetches it; a visitor never does.

```js
import { createWorldTable } from 'roamwright/rendering/world/world-table.js';

const { qualitySteps, memory } = createWorldTable(world);
const { steps, start, use } = qualitySteps();
use({ ...start, shadow: 0 }); // the sun's shadows whole, from the next frame on
memory().textures; // bytes
```

**Gives back:** `qualitySteps`: `steps`, `start`, `full`, `use(place, share)`, `people()` and `busy()`, as the head of `tools/quality-table.cjs` says of them; `memory`: bytes, as `estimateMemory` reckons them.

## A world's slow work done by workers

`createWorldWorkers` of `rendering/world/world-workers.js`. The workers of a world made with `createWorld`: people's bodies and the clouds' tiles come from them, and the page draws on meanwhile.

```js
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';
import { createWorldWorkers } from 'roamwright/rendering/world/world-workers.js';
import { createBodyOrders } from 'roamwright/runtime/workers/figure-orders.js';

const workers = await createWorldWorkers();
createCrowdSystem({ scene, camera, orderCrowdLook: createBodyOrders(workers).orderCrowdLook });
```

**Gives back:** The pool of `createPool`, whose `pooled()` says whether there are workers. **Shown by:** [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## A world's workers do work of its own besides

`worldJobs` of `rendering/world/world-jobs.js`. What the workers of a world do: people's bodies, the tiles of the clouds and of what is built, the cover of the ground, the pictures of trees seen from afar, the light in rooms. A world that has more for them to do writes a worker of its own round these, and names it to `createWorldWorkers`.

```js
// the world's own worker
import { worldJobs } from 'roamwright/rendering/world/world-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';

attachWorker({ port: self, jobs: { ...worldJobs(), 'my town': ({ seed }) => ({ seed }) } });
```

**Gives back:** The jobs by name, for `attachWorker`. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [istanbul-1580/worker.js](../../examples/istanbul-1580/worker.js).

## An address for each place, that the browser's Back and Forward follow

`parseRoutePath` of `runtime/pages/url-router.js`. Browser URL address bar and history router for explorable worlds: normalises paths under a site base folder, consumes `?r=<path>` fallback redirects, parses slugged route segments, defers deep link arrival behind a settle window, keeps `history` and `document.title` synchronized with the active view, and handles browser Back/Forward navigation. Worker-safe: host objects enter via parameters.

```js
import { parseRoutePath } from 'roamwright/runtime/pages/url-router.js';

const to = parseRoutePath('location/the-old-mill');
console.log(to.kind, to.id, to.is('old-mill')); // 'location' 'the-old-mill' true
```

**Gives back:** `kind`, `raw`, `id`, `term`, `is`.

## An address made from the name of each place, and the place a visitor is at

`createPlaceAddresses` of `runtime/pages/place-addresses.js`. The address of every place of a world, made from its name: `location/the-old-mill`. The rows are read as the world names them, so that a place has its address by its name alone. Two that would share one are refused when the world starts.

```js
import { createPlaceAddresses } from 'roamwright/runtime/pages/place-addresses.js';

const places = createPlaceAddresses([
  { name: 'The old mill', x: 40, z: -12, reach: 8 },
  { name: 'Çarşı Kapısı', called: 'The market gate', x: -30, z: 6 },
]);
places.pathOf(places.rows[1]); // 'location/the-market-gate'
places.find('location/the-old-mill').name; // 'The old mill'
places.at(44, -10).name; // 'The old mill': the visitor is within its reach
```

**Gives back:** `rows`: those that have an address of their own; `find`: the place an address names, null if none does; `isPlace`: whether an address is of the places' folder at all; `rowOf`: the place that something found by a search or on a map is; `at`: the place a point is at: the smallest that reaches over it, else the nearest within `within` metres (35) of what it reaches, and still `last` until another is nearer by `keeps` metres (6).

## An arrival behind the dark whose first view is spread over frames

`movesPeople` of `runtime/frames/arrival-frames.js`. What each frame does behind the dark curtain of an arrival (`runtime/loading/arrival-stage.js`), so that no two heavy parts of the first view fall into one frame. Frames count from 0, where the visitor is set down; `ARRIVAL_AWAY` is the time before, while the place is being prepared, and any other number below 0 is a frame of no arrival, which does everything.

```js
import { drawnInArrival, movesPeople } from 'roamwright/runtime/frames/arrival-frames.js';

drawnInArrival(1); // 'farShadow': of the hidden frames, the second draws only that
movesPeople(1); // false: people are stepped from the third on
```

**Gives back:** Whether people, crowds, labels and effects are stepped in it.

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

## Buildings of a plan's kind that nobody goes into: neighbours, a skyline of a campus, what is not told from within yet

`standClosedHouses` of `rendering/premises/closed-houses.js`. Buildings that stand closed: only their outsides, out of the same plans as those one walks into (`createWalkInBuilding`), with a painted room behind every window. Many of them are a few draws, for what lies near one another is one mesh.

```js
import { standClosedHouses } from 'roamwright/rendering/premises/closed-houses.js';
import { createWalkInKit } from 'roamwright/rendering/premises/walk-in-kit.js';

const kit = createWalkInKit({ mirrored: skyTexture }),
  shed = {
    name: 'Shed',
    at: [30, -12],
    outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
    storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8, barred: true }] } }],
  };
standClosedHouses({ plans: [shed], kit, parent: scene });
```

**Gives back:** `houses` as `addHouses` takes them, their outlines in the world; `ready` once all stand. **Ends:** `dispose()`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Buttons on the page for what the keys do

`pageButtonsHtml` of `runtime/pages/page-buttons.js`. A column of small buttons at the page's left edge, one for each thing a key opens, so that a visitor with only fingers has them too. On a low page they shrink until all of them fit.

```js
import { PAGE_ICONS, pageButtonsHtml } from 'roamwright/runtime/pages/page-buttons.js';

document.body.insertAdjacentHTML('beforeend', pageButtonsHtml([{ id: 'b-settings', name: 'Settings', key: 'O', icon: PAGE_ICONS.settings }]));
```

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

## Far shadows and the open sky's shade drawn by turns, never two in a frame

`createShadeTurns` of `rendering/shadows/shade-turns.js`. The far shadow, the near one and the maps of the open sky by turns, so that no two of these heavy passes fall into one frame: not while the visitor walks, and not in the hidden frames of an arrival, where each has a frame of its own.

```js
import { createShadeTurns } from 'roamwright/rendering/shadows/shade-turns.js';

const page = { arrivalFrame: -1 },
  sun = { shadow: { autoUpdate: true, needsUpdate: false } };
const followShade = createShadeTurns({
  page,
  sun,
  far: (seconds, { defer }) => !defer, // createFarShadow's update: whether its map is drawn in this frame
  sky: (seconds, { defer }) => {}, // createSkyOcclusion's update
  isSkyPending: () => false,
});
followShade(1 / 60); // each frame, once the camera and the light stand
```

**Gives back:** Called once a frame.

## Goats on a slope, a pack mule by a market, street dogs and cats, all in a world told by its data

`bringHerds` of `rendering/world/world-herds.js`. The beasts of a world told by rows: herds that graze about a place, and dogs and cats that go about among its people. What it gives is the `bring` of the world's people, for a crowd draws only who is in it when it is raised.

```js
import { bringHerds } from 'roamwright/rendering/world/world-herds.js';

const people = {
  count: 20,
  bring: bringHerds({ herds: [{ kind: 'goat', x: -34, z: -92, radius: 16, count: 11 }], strays: [{ about: [0, 20], reach: 90, dog: 6, cat: 7 }], seed: 4 }),
};
```

**Gives back:** For `people.bring` of `createWorld`. **Shown by:** [istanbul-1580/life.js](../../examples/istanbul-1580/life.js).

## Ground to stand on, decks, walls and the edge of the world

`createSpaces` of `motion/solids/spaces.js`. Keep terrain heights, raised decks and collision queries together for each space the player can enter.

```js
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'valley', flyable: true, ground: (x, z) => 0, bound: 400 });
spaces.space.ground(10, 20); // metres
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [small-world.js](../../examples/small-world.js).

## Halls, towers and walls that nobody flies through and that one can land on

`addDrawn` of `motion/solids/drawn-solids.js`. Great buildings that stop who flies with the very faces they are drawn of, and carry who comes down on them: a hall with its domes and its porch, a tower, a town's wall, a landing stage. Their arches, gates and porches stay open. For the many houses of a town a few plain shapes each are the lighter way (`addHouses`).

```js
import { addDrawn } from 'roamwright/motion/solids/drawn-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'harbour', flyable: true, ground: () => 0 }),
  roof = new Float32Array([0, 6, 0, 0, 6, 9, 9, 6, 0]); // three corners to a face
const takeAway = addDrawn(spaces, [{ position: roof }]);
spaces.overhead.ground(2, 2, 50); // 6: one stands on it
```

**Gives back:** Takes them away again.

## Haze in the low ground and over the rim of the land

`installHeightHaze` of `rendering/sky/height-haze.js`. Haze that lies in the low ground and thins with height, takes the sun's colour towards the sun and closes over the rim of the land. It takes the place of the fog of Three.js in every material.

```js
import { installHeightHaze } from 'roamwright/rendering/sky/height-haze.js';

const haze = installHeightHaze(); // before any material with fog is compiled
```

**Gives back:** `setHaze`, `setMist` and `setClip` to call once a frame, `hazeData` (the numbers the shaders read) and `dispose`, which gives Three.js its own fog back. A second install before that throws. **Ends:** `dispose()`.

## Houses that nobody walks or flies through

`addHouses` of `motion/solids/house-solids.js`. Houses that hold whoever goes about among them, from their footprints and a few plain shapes over them: a flyer is stopped at their walls, roofs and chimneys and set on them, and a walker walks round them, or over the roof they came down on.

```js
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';

const spaces = createSpaces({ id: 'valley' });
const points = [[0, 0], [8, 0], [8, 6], [0, 6]],
  ridge = { points, y0: 7, slopes: [[0, 0.5, 7], [0, -0.5, 10]] }; // up from both long sides, half a metre to a metre
const takeAway = addHouses(spaces, [{ points, y0: 0, y1: 7, over: [ridge] }]);
```

**Gives back:** Takes them all away again. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## Many houses that stay shut, built away from the page

`closedSquares` of `geometry/premises/closed-squares.js`. The outsides of houses nobody goes into, as arrays: all that lie in one square of the land joined to one body of walls and one of panes. A page makes them itself, or has its workers do it while it lays its land. Worker-safe.

```js
import { closedSquares } from 'roamwright/geometry/premises/closed-squares.js';

const shed = {
  name: 'Shed',
  at: [30, -12],
  outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
  storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8, barred: true }] } }],
};
const [{ walls, panes, houses }] = closedSquares([shed]);
console.log(walls.faces, panes.faces, houses[0].y1);
```

**Gives back:** For each square its two bodies, as `cityMesh` takes them, and its houses as `addHouses` does, all in the world. **Shown by:** [bilkent/worker.js](../../examples/bilkent/worker.js), [bilkent/world.js](../../examples/bilkent/world.js).

## One look for everything that stands round the world

`applyPageTheme` of `runtime/pages/page-theme.js`. The look that everything round a world shares (its map, panels, title, wiki, graphs): a few colours, two typefaces, sizes and spacing. A page reads each as a custom property `--rw-<name>` with the default beside it, so that nothing has to be set, one word recolours every page, and a world's own stylesheet can set the same properties instead.

```js
import { applyPageTheme } from 'roamwright/runtime/pages/page-theme.js';

applyPageTheme(document.body, { accent: '#ffb25a', display: 'Georgia, serif' });
```

## One part of the page telling the others that something happened

`createEvents` of `runtime/pages/events.js`. Events between the parts of a page that do not know one another: one part says that something happened, others listen for it by name.

```js
import { createEvents } from 'roamwright/runtime/pages/events.js';

const { emit, on } = createEvents();
on('land:raised', land => console.log(land + ' stands'));
emit('land:raised', 'haven');
```

**Gives back:** `on`, `onFor`, `releaseListeners`, `emit`.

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

**Gives back:** `mesh`, `color`, `update`. **Shown by:** [scenes.js](../../examples/scenes.js).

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

## Somebody of my own making who stands in a place of my world and turns to whoever comes near

`standPerson` of `rendering/people/standing-person.js`. Somebody of one's own who stands in their place in a world: a guide at a gate, a keeper beside a door, a man by a statue. A worker builds them, their shapes go to the card a part in each frame, nobody walks through them, and they heed what goes on about them. Who they are, where they stand and what they look at is told.

```js
import { createPerson } from 'roamwright/rendering/people/person.js';
import { standPerson } from 'roamwright/rendering/people/standing-person.js';

// `keeper` is one of the people of the worker's `personJobs`; `build` is the `build` of `createWorld`, given the world
const build = world => {
  const keeper = standPerson(world, {
    name: 'keeper',
    make: bodies => createPerson({ seed: 3, age: 55 }, { bodies }),
    at: { x: 4, z: -7, yaw: Math.PI },
    heeds: { near: 3, sights: [{ x: 0, y: 2, z: -30 }] },
  });
  return seconds => keeper.update(seconds); // once a frame
};
```

**Gives back:** `ready` is kept with them once they stand. `update` goes once a frame: the seconds since the last, and the bodies of whoever moves about. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Sound: wind, sea, rain, birds, talk and steps

`createWorldSound` of `runtime/sound/world-sound.js`. What a small world sounds like: wind that grows with height and with the speed one flies at, the sea at its shore, rain, talk among the houses by day, songbirds in the open, crickets and an owl at night, and the visitor's own steps. It is `createSoundscape` with those rules in it.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createWorldSound } from 'roamwright/runtime/sound/world-sound.js';

const sound = createWorldSound({ camera, groundAt, air: sky.env, player: visitor.player, homes });
sound.mute(false); // in the visitor's own click
sound.update(1 / 60); // each frame
```

**Gives back:** The soundscape, silent until `mute(false)`; `update(seconds)`, once a frame. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## Sound: wind, water, a crowd, footsteps, with no recordings

`createSoundscape` of `runtime/sound/soundscape.js`. A world's sound, synthesised with the Web Audio API (nothing is loaded): an audio context made on the first unmute, a master gain whose mute fades, looping beds of filtered noise (wind, water, a crowd, talk, rain, a distant battle) whose levels the world sets, sounds placed in the world or somewhere round the listener, the listener carried with the camera, the walker's footfalls by stride, and the synthesised voices of `sound-voices.js`, `sound-impacts.js`, `sound-powers.js` and `sound-calls.js`.

```js
import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';

const sound = createSoundscape({ listenerAt: () => camera.position, listenerMatrix: () => camera.matrixWorld.elements });
sound.ready(); // false until the visitor first asks for sound
```

**Gives back:** The soundscape: `ctx`, `master`, `noise`, `beds`, `muted`, the methods below, and every voice.

## The address bar, the tab's title and Back and Forward that follow a visitor from place to place

`createAddressBar` of `runtime/pages/address-bar.js`. The address bar of a world: it says which place the visitor is at, all by itself. Whoever walks about has it follow them; whoever travels makes a step that the browser's Back undoes; the tab is named after the place; and a page opened at a place's address says which that is, so that the world opens there. `createWorld` has one from its places, their names and nothing else. A world with pages of its own (a scene, a panel, an article) tells what lies over the view just now (`over`) and what its own addresses do (`opens`).

```js
import { createAddressBar } from 'roamwright/runtime/pages/address-bar.js';
import { createPlaceAddresses } from 'roamwright/runtime/pages/place-addresses.js';

const places = createPlaceAddresses([{ name: 'The old mill', x: 40, z: -12, reach: 8 }]);
const eye = { x: 0, z: 0 };
const bar = createAddressBar({
  name: 'The valley',
  places,
  where: () => eye,
  lead: place => Object.assign(eye, { x: place.x, z: place.z }),
});
bar.start(); // once the visitor is in; `bar.opened` was the place to begin at
bar.travelled(places.rows[0]); // /valley/location/the-old-mill/, and Back leads to where they were
```

**Gives back:** `opened`: the place whose address the page was opened by, where the world is to begin; `missing`: the name of one there is not; `start`: from now on the bar follows; `travelled`: the visitor was set down at a place, or somewhere that is none; `sync`: writes the address now, not at the next look; `addressOf`: the whole address of a place, and of the world for null. **Ends:** `dispose()`.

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

## The light of a town of today under a world's own sky, at any hour and in any weather

`createCityAir` of `rendering/towns/city-air.js`. The light of a town of today under its world's own sky, at any hour and in any weather: when its lamps burn, how much daylight falls in at a window and lies on the house over the way, which windows are alight, how wet the streets are, and what panes and cars mirror. It reads all of it from the sky, so a town has no hours of its own to set.

```js
import { createCityAir } from 'roamwright/rendering/towns/city-air.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createWorldSky } from 'roamwright/rendering/world/world-sky.js';

const uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null),
  sky = createWorldSky({ scene, camera, renderer, hour: 17 }), // or the `sky` of a `createWorld`
  air = createCityAir({ sky, uniforms: glassUniforms });
air.update(); // each frame, after the sky's own
```

**Gives back:** `isDark`: whether cars have their lamps on; `water`: the hour as `createCityRiver`'s `light` takes it, kept up to date in place. **Costs:** a few sums a frame; and a picture of the sky, 512 x 256 points, whenever the sky has changed enough to be seen **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js), [modern-town/world.js](../../examples/modern-town/world.js).

## The light of the sky on everything, without a stall as the hours pass

`createSkyPMREM` of `rendering/sky/sky-pmrem.js`. Incremental sky and cloud-dome PMREM baker. Allocates one persistent cube PMREM render target at boot so `scene.environment` is bound once (zero shader recompiles) and updates in place every few simulated minutes or smoothly across scripted `hour` glides (zero pops and zero runtime render-target allocations).

```js
import { createSkyPMREM } from 'roamwright/rendering/sky/sky-pmrem.js';

const light = createSkyPMREM({ renderer, skyMaterial, dome });
```

## The order of all that a world does in a frame, and what of it rests unseen

`createWorldLoop` of `runtime/frames/world-loop.js`. The frame of a whole world: who moves, what follows them, what is drawn, each a row in the order it is done, and each resting when nobody would see it: behind the dark of an arrival, in the steps of a film that is wound on, while a film is held still, under a panel, or while the page is hidden.

```js
import { createWorldLoop } from 'roamwright/runtime/frames/world-loop.js';

const page = { mode: 'play', elapsed: 0, frame: 0, arrivalFrame: -1, panel: null },
  told = [];
const loop = createWorldLoop({
  page,
  modes: { play: seconds => told.push('the visitor') },
  steps: [
    seconds => told.push('the wind'),
    { from: 'people', steps: [seconds => told.push('the crowd')] },
    { isSeenOnly: true, steps: [seconds => told.push('the names over the houses')] },
  ],
  render: seconds => told.push('the picture'),
  requestFrame: () => {},
});
loop.frame(0); // one frame by hand; `loop.start()` lets them follow the screen
loop.update(1 / 60); // one step by hand, for a check
```

**Gives back:** `frame`, `readings`, `rest`, `readOutSoon` and `uncap` as `createFrameLoop` gives them; `update` is one step of the world without its picture; `dispose()` stops listening to the page. **Ends:** `dispose()`.

## The people of a town of today: they walk, shop, wait, cross, sit and talk

`dressStreetLife` of `rendering/towns/street-life.js`. All who are about on foot and on bicycles in a town of today, as one call: people who walk, alone and with a friend, shop, wait, cross, sit and talk, the riders of what is ridden, and the dogs some go out with. The town gives its plan, its traffic and whose city it is.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { createStreetTraffic } from 'roamwright/motion/towns/street-traffic.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetLife, dressStreetLife } from 'roamwright/rendering/towns/street-life.js';

const { plan, heightAt, fittings } = planQuarter({ seed: 7 }),
  signals = createSignals(plan),
  traffic = createStreetTraffic({ net: streetLanes(plan), signals, count: 4, seed: 7 });
// `await dressStreetLife(pool, { city: 'turkish', season: 'warm' })` first, as early as may be
const life = createStreetLife({
  ...{ plan, heightAt, items: fittings.items, signals, traffic, poseOf: () => null, count: 40, seed: 7 }, // `poseOf` as `createStreetTrafficView` gives it
  ...{ city: 'turkish', season: 'warm', headDistance: 10, pool, uniforms: cityUniforms(), group: scene, scene, renderer, camera, sun },
});
life.update(dt, seconds, false); // each frame, after the traffic's; false by day
```

**Gives back:** Kept when their clothes are painted: `createStreetLife` may then be called. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## The people of one place in the cast, what they share told once, and a list of them for the page of who is who

`personOf` of `runtime/films/cast-rows.js`. The entries of a cast that share what they are: the people of one city, one company, one book. What they share is told once, and each has its own name, part and look; and a list of them for a page of who is who, with what the cast already tells of each.

```js
import { castGroup, personOf } from 'roamwright/runtime/films/cast-rows.js';

const villager = personOf({ race: 'Human', faction: 'village' }),
  cast = {
    ann: villager('Ann', 'The miller', 'She runs the mill by the ford.', { garb: 'tunic' }),
    bob: villager('Bob', 'A pedlar', 'He comes by in spring.', { garb: 'coat' }, { faction: 'road' }),
  };
castGroup({ title: 'The ford', cast, who: ['ann', ['bob', 'Bob, in his winter coat']] });
```

**Gives back:** An entry: what somebody is called, what they are in a line, what is told of them, how they look, and what of the shared is different.

## The performance numbers of a whole world

`createWorldReadout` of `rendering/world/world-readout.js`. What the box of numbers of a world reads (`world-edges.js`): the frames its loop counts, the card's own clock while the box is on show, the size of the picture, the memory and the workers.

```js
import { createWorldReadout } from 'roamwright/rendering/world/world-readout.js';
import { createWorldLoop } from 'roamwright/runtime/frames/world-loop.js';

const readout = createWorldReadout(world);
const loop = createWorldLoop({ page, steps: [seconds => console.log(seconds)], render, ...readout.loop });
```

**Gives back:** `page`: for the `numbers` of `createWorldPage`; `loop`: for `createWorldLoop`.

## The picture's passes, fetched beside the page and not before it

`loadPostAddons` of `rendering/picture/post-addons.js`. The add-on of three.js that draws a picture's passes one after another, fetched while the visitor still chooses. A world whose add-on does not come is drawn without its glow, and not left standing.

```js
import { EffectComposer, loadPostAddons, postAvailable } from 'roamwright/rendering/picture/post-addons.js';

await loadPostAddons(() => import('three/addons/postprocessing/EffectComposer.js'));
const composer = postAvailable ? new EffectComposer(renderer) : null; // live names: read them once the promise is kept
```

**Gives back:** Kept once it is there or has failed: it never throws.

## The river of a town of today, with the town mirrored in it

`createCityRiver` of `rendering/towns/city-river.js`. The river of a town of today: its water with the sky and the town mirrored in it, and the walls and the ground on both its banks.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterBounds } from 'roamwright/geometry/towns/city-skyline.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createCityRiver } from 'roamwright/rendering/towns/city-river.js';

const uniforms = cityUniforms(),
  river = createCityRiver({
    renderer,
    scene,
    camera,
    group: scene,
    material: createCityMaterial(uniforms),
    bounds: quarterBounds(planQuarter({ seed: 7 }).plan),
  });
river.draw(seconds); // each frame
```

**Gives back:** `wakes`: what follows a hull's wake (`createCityFerry` takes the whole river); `light` gives the water the hour's sky, `draw` its mirror, each frame. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## The same person older, wounded or in other clothes, beside who they were

`laterSelf` of `runtime/films/later-self.js`. The same person at another time: older, wounded, in other clothes, as an entry of the cast beside the one they already have. The earlier entry stays as it is, and one person is not met twice.

```js
import { laterSelf } from 'roamwright/runtime/films/later-self.js';

const cast = { miller: { name: 'The miller', look: { garb: 'tunic', hair: 0x2a2018 }, home: { at: 'mill', d: [2, 1] } } };
cast.miller_old = laterSelf(cast.miller, { hair: 0xb8b4ac, age: 1 }, { at: 'inn', d: [0, 3] });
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

## The streets of a town of today full of life, people and traffic together, by one call

`fillCityStreets` of `rendering/vehicles/city-streets.js`. The life in the streets of a town of today, as one call: what drives and who walks, minding each other at the lights and the crossings. Workers make them, and they come once the town itself has been seen.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterLand } from 'roamwright/geometry/towns/quarter-land.js';
import { standCityQuarter } from 'roamwright/rendering/towns/city-in-world.js';
import { fillCityStreets } from 'roamwright/rendering/vehicles/city-streets.js';
import { createWorld } from 'roamwright/rendering/world/world.js';

const quarter = planQuarter({ seed: 7 });
let city = null,
  streets = null;
await createWorld({
  name: 'The quarter',
  land: () => quarterLand({ quarter, river: null }),
  workers: { script: new URL('./worker.js', import.meta.url) }, // it does `todayJobs()` and `vehicleJobs()` besides a world's own
  ...{ houses: false, people: false },
  build(world) {
    city = standCityQuarter({ world, quarter });
    streets = fillCityStreets({ world, city, quarter, traffic: { count: 60 }, people: { count: 300, city: 'american', season: 'cool' } });
  },
  onFrame(seconds) {
    city?.update();
    streets?.update(seconds);
  },
});
```

**Gives back:** `update`, once a frame after the city's: moves and draws all of them; true once every one of them is there. `life` is null until then. `raised()`: how much of it `all` stands, from 0 to 1, and how much of whoever is `inSight`, for `world.tellRaised`. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## The traffic of a town of today: cars, buses, trams, bicycles, parked cars and lights

`createCityTraffic` of `rendering/vehicles/city-traffic.js`. All that drives through a quarter of a town of today, as one call: cars, vans, lorries and bicycles at will, trams and buses on their rounds with the tram's rails and wires, cars standing in their bays, bicycles at their stands, and the traffic lights they mind. Workers make the vehicles; they are in the streets once `ready` is kept.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createCityTraffic } from 'roamwright/rendering/vehicles/city-traffic.js';

const quarter = planQuarter({ seed: 7 }),
  uniforms = cityUniforms(), // these two are what `standCityQuarter` gives, where it stands the quarter
  glassUniforms = cityGlassUniforms(uniforms, null),
  traffic = createCityTraffic({ quarter, group: scene, uniforms, glassUniforms, renderer, scene, camera, pool, count: 60, seed: 7 });
await traffic.ready;
// each frame: false by day; what `createStreetLife` is told of time comes back
const seconds = traffic.update(dt, false);
```

**Gives back:** `walkers.on`, which `createStreetLife` gives, tells the drivers who is on a crossing. `setReach`: `reach` times this, for a slower device. `update`, once a frame, moves and draws everything and gives back the town's own clock, seconds.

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

## To say what each key does, and when

`createKeyTable` of `runtime/pages/key-table.js`. What the keys of a page do, as a table: a row for each key, with the moments in which it counts, so that a page says its keys in one place and none of them acts behind a film, a panel or a field that is written in.

```js
import { createKeyTable } from 'roamwright/runtime/pages/key-table.js';

const keys = createKeyTable({
  now: () => 'world',
  rows: [
    { key: 'KeyM', in: 'world panel', does: () => console.log('the map') },
    { key: '/', in: 'world', does: () => console.log('the search') },
  ],
});
addEventListener('keydown', keys.press);
```

**Gives back:** `press` says whether a row took the key; the browser then does nothing with it. A key held down counts once, unless its row `repeats`. Keys pressed in a field, or with Ctrl, Alt or Meta, are the field's and the browser's.

## Views of a world by name and number key, with a camera that drifts until somebody takes it

`createNamedViews` of `runtime/visitor/named-views.js`. The named views of a world, without a button on the page: each has a number key, and the first is where the world opens: there the visitor is on the wing at once, just over the ground. `#view=square` behind the page's address opens it at another, for whoever makes the world and wants just that picture. There the camera drifts slowly about what it looks at until the visitor takes it, by a drag, a key or a finger, and goes on from there on foot or on the wing.

```js
import * as THREE from 'three';
import { createNamedViews } from 'roamwright/runtime/visitor/named-views.js';

const views = createNamedViews({
  views: [{ name: 'square', eye: [4, 1.7, 30], look: [0, 3, 0], hour: 18.2 }, { name: 'roofs', eye: [40, 34, 60], look: [0, 6, 0] }],
  camera: new THREE.PerspectiveCamera(50, 16 / 9),
  groundAt: (x, z) => 0,
  setHour: hour => console.log(`it is ${hour}`), // `setHour` of a `createWorldSky`
});
views.open(); // the one `#view=` names, else the first
views.update(1 / 60); // each frame, before the picture
```

**Gives back:** `standAt` tells where a view stands and what it looks at, in heights of the world; `open` goes to the view that `#view=` names, or sets off on the wing at the first (on foot if that says `fly: false`, and drifting where there is no visitor); `go` to one by its name or its number from 0, and says whether there is one; `now` is the view on show, null once the camera is somebody else's; `take` gives the camera to the visitor, `leave` to nobody; `update` says whether it has moved the camera. **Ends:** `dispose()`.

## Walking and looking by keys, mouse or thumb

`createWorldControls` of `runtime/visitor/world-controls.js`. Generic first-person world input bindings: touch virtual joystick + look drag + tap picking, mouse drag + Pointer Lock with release cooldown + double-click escape, keyboard movement key tracking with double-Space flight toggle, and press-and-hold vertical flight buttons.

```js
import { createWorldControls } from 'roamwright/runtime/visitor/world-controls.js';

const keys = new Set(), // what is pressed, read by whoever moves the visitor
  controls = createWorldControls({
    canvas,
    keys,
    pad: { x: 0, y: 0, up: 0, joyId: -1, lookId: -1 },
    isPlaying: () => true,
    look: (across, up) => console.log('turned by', across, up),
    onTap: (x, y) => console.log('pressed at', x, y),
  });
controls.dispose();
```

**Gives back:** `dispose`, `resetDoubleSpace`. **Ends:** `dispose()`.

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

## What a frame costs, by script and by card, part by part and from fixed views

`createFrameBench` of `rendering/measure/frame-bench.js`. What a frame of a world costs, whatever the screen shows: frames handed over back to back and the graphics card waited for once at the end; then the same with one part of the picture left out at a time; then from fixed views, by which a world's speed is told from one build to the next. The three are the `bench`, `stageTimes` and `perfTest` that the tools ask a page for (`tools/README.md`).

```js
import { createFrameBench } from 'roamwright/rendering/measure/frame-bench.js';

const { bench } = createFrameBench({
  page: { measuring: false },
  step: seconds => {},
  draw: () => renderer.render(scene, camera),
  renderer,
  cardDone: async () => ({ at: performance.now() }), // createGpuTiming's
});
const { ms, calls } = await bench(20); // 16.7 ms or less: sixty frames a second are within reach
```

**Gives back:** - `bench(20)`: `ms`, what a frame costs (the script's work or the card's, whichever takes longer), `fps`, and the script's share `cpu`, split into `update` and `draw` (handing over the calls); `calls`, `tris`, and the size in pixels `px`. - `stageTimes()`: `whole` and `script`, and for each part what the frame gains without it, in milliseconds: they need not add up. - `perfTest({ w, h, pr, only })`: a row for each view whose name holds `only`, at that size of screen (1728 x 1117 at 2).

## What a page holds in memory, on a phone that nothing can be attached to

`estimateMemory` of `rendering/gpu/memory-estimate.js`. Reckons what a page holds in memory, on the page and on the graphics card, for a report from a phone that cannot be looked into.

```js
import { estimateMemory } from 'roamwright/rendering/gpu/memory-estimate.js';

const { meshes, textures } = estimateMemory(scene); // bytes; a walk through the whole scene, so never inside a frame
console.log(`${Math.round((meshes + textures) / 1e6)} MB on the card`);
```

**Gives back:** `script`, `meshes`, `textures`, `targets`.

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

## Which parts of a frame cost what

`leastFrame` of `rendering/measure/part-costs.js`. What each part of a drawn scene costs the frame: the frame is measured whole, then again with one part hidden at a time, and each part's figure is what the frame gains without it. The parts need not add up to the whole (what one hides, another may have covered), and a gain no larger than the smallest parts read is the measurement's own noise. For finding what to make cheaper before anything is thinned: the dearest part is seldom the one that looks busiest.

```js
import * as THREE from 'three';
import { leastFrame, partCosts } from 'roamwright/rendering/measure/part-costs.js';

const hill = new THREE.Mesh(geometry, material);
hill.name = 'hill';
scene.add(hill);
const { whole, parts } = await partCosts(scene, leastFrame(async () => ({ ms: hill.visible ? 9 : 6 }))); // `ms` is a bench of the page's
console.log(whole, parts[0].name, parts[0].gain); // 9 'hill' 3: what the frame gains without it
```

**Gives back:** Milliseconds.

## Which sounds of a town, a harbour, a river or the sea are heard at a place in the open, and where a town's paving lies

`landPaving` of `motion/solids/land-conditions.js`. What a land with towns, rivers and a coast is like at any point of it: whether paving lies underfoot, and how much of a stream, the shore, a town and its harbour is heard there. These are the samplers `stoneUnder` and `heardAt` ask of a land (motion/solids/space-conditions.js).

```js
import { landPaving, landSounds } from 'roamwright/motion/solids/land-conditions.js';

const pavedAt = landPaving({ decks: [], frames: [], onRoad: (x, z) => Math.abs(x) < 3 });
pavedAt(1, 40); // true
const heard = landSounds({ frames: [], bank: x => Math.abs(x - 30), shore: () => 500, waterside: () => 0 })(31, 0, {});
heard.stream; // 1, by the river at x 30
```

## Work done on other threads, so that the picture never waits

`createPool` of `runtime/workers/pool.js`. Schedule jobs across workers, prepare per-worker data and release idle workers.

```js
import { createPool } from 'roamwright/runtime/workers/pool.js';

const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
// const { positions } = await pool.run('hill', { seed: 7 });
```

**Shown by:** [from-map.js](../../examples/from-map.js).
