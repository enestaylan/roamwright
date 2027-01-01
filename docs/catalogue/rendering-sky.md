---
title: rendering/sky
---

# rendering/sky

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/sky/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A broken rainbow, a shimmering sky, light in shards over a gate

`createBrokenBow` of `rendering/sky/broken-bow.js` ([Parts](part.md)). A rainbow in pieces: shards of coloured light in an arch across the sky, each faded at its edges and standing at a depth of its own, so that they part from each other as one walks by. It sways and breathes, slowly. One draw, no texture.

```js
import { createBrokenBow } from 'roamwright/rendering/sky/broken-bow.js';

const bow = createBrokenBow({ radius: 29, wide: 6 });
bow.mesh.position.set(0, 0, -71); // it faces +z, the middle of its arch at its foot
bow.update(12.5); // each frame, with the clock's seconds
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## A cloud drawn over the sky for one scene

`drawOvercast` of `rendering/sky/overcast.js` ([A world](world.md)). A cloud drawn over the sky for a scene, on top of the day cycle's own weather. By night it hides the moon: its light goes, and the sky's turns from the moon's blue to a dim grey, so pale stone open to the sky is not lit as if by a moon. By day it hides the sun: the sun's shadow fades as the cloud closes, gone under a sky near-whole; and over snow or ice the light is thrown back and forth between the white ground and the cloud's base until the air itself is white (a whiteout).

```js
import { drawOvercast } from 'roamwright/rendering/sky/overcast.js';

drawOvercast({ sun, hemi, scene }, { cloud: 0.8, day: 1 }); // each frame, after the day's own light
```

## A comet's tail, a falling star's trail, or a haze about the moon

`createSkyWisps` of `rendering/sky/sky-wisps.js` ([Parts](part.md)). Soft lights and hazes far out in a day's sky, beside its suns and moons (sky-bodies.js): the tail of something that burns as it falls, a veil about the moon. Each is a place in the sky, not on the land: nobody gets nearer to it.

```js
import { createSkyWisps } from 'roamwright/rendering/sky/sky-wisps.js';

const tail = createSkyWisps({ wisps: [{ color: 0xffb45c, opacity: 0.9, wide: 0.02, high: 0.12, turn: 0.4 }], parent: scene });
tail.place(0, 1.2, 0.3); // its bearing and its height in the sky, radians
tail.follow(camera.position); // each frame
```

**Gives back:** `place` sets one at a bearing, from +x towards +z, and a height over the horizon, radians; `follow` keeps all of them as far from the eye as they were. **Ends:** `dispose()`.

## A darkness, a haze or smoke that lies over a whole town, seen from a hill

`createDarkDome` of `rendering/sky/dark-dome.js` ([Parts](part.md)). A dome of darkness over a town or a wood, seen from outside: thickest where one looks straight through it and gone at its rim and its crown, so that what is under it sinks into the night while the sky over it stays clear. In a pale colour it is a haze of dust or smoke that lies over a place.

```js
import { createDarkDome } from 'roamwright/rendering/sky/dark-dome.js';

const night = createDarkDome({ wide: 580, high: 24 });
night.position.set(town.x, groundAt(town.x, town.z) - 4, town.z);
scene.add(night);
```

## A day that goes round: sun, moon, haze and shadow

`createDayCycle` of `rendering/sky/day-cycle.js` ([A world](world.md)). Full day/night lighting driver: advances the world clock and lunar age, positions the sun and moon, blends sky, fog, hemisphere, cloud, and ground-lift lighting across hours and weather, updates the sky dome and PMREM environment probe, and tracks a texel-snapped directional shadow frustum.

```js
import { createDayCycle } from 'roamwright/rendering/sky/day-cycle.js';

const day = createDayCycle({ scene, camera, palette: { clearZen: [0.06, 0.12, 0.24], viewZen: [0.04, 0.18, 1.1] } });
```

**Gives back:** `env`, `sun`, `hemi`, `glow`, `shadowCfg`, `fitShadowCamera`, `openLight`, `update`, `dispose`, `SUN_STRENGTH`, `NOON_LIGHT`. **Ends:** `dispose()`.

**Made of:**

- `rendering/sky/far-ridges.js`: The far ridges the sky paints along an open horizon (sky.js): which ridges a space shows, how far under the eye's level the horizon they stand on is seen, and the sky's ridge uniforms.
- `rendering/sky/fire-glow.js`: The glow of a great fire under the horizon: a light from its side of the sky that wavers as a fire does, and the red of it on the sky.
- `rendering/sky/own-sky.js`: A space's own sky laid over the hour's (an otherworld's grey air, golden glare or green deep): `createDayCycle` reads it from a space's `env.sky` and blends each colour it names in by its share, so the hour still turns the light under it.

## A heavy cloud that hangs over one mountain or one town

`createCloudBank` of `rendering/sky/cloud-bank.js` ([Parts](part.md)). A heavy bank of cloud standing over one place: soft billows drawn as quads turned to the viewer (so no sheet is ever seen edge on), each a round mass torn at its rim by drifting noise, dark along the bank's underside and paler over its heaped top, lit from sky and sun by day or night, and thinned near the eye so a flight into it fogs over rather than filling the screen with one flat billow. One instanced draw, no texture.

```js
import { createCloudBank } from 'roamwright/rendering/sky/cloud-bank.js';

const bank = createCloudBank({ parent: scene, count: 60, radius: 120, depth: 40, base: 160 });
bank.update(seconds, 1); // and how much of the day there is
```

**Gives back:** `update(time, day)` each frame (no allocation): the drift of its rims and its light for the day's share of noon (`day` 0 night, 1 day); `setStrength(0..1)` raises or drops it at once. **Ends:** `dispose()`.

## A huge moon low over the land, or one that comes up out of the dark

`createHungMoon` of `rendering/sky/hung-moon.js` ([Parts](part.md)). A moon hung in a scene, far too near: a pale disc with its darker seas, and rings of light about it. It is no body of the sky, as `createSkyBodies`' are, but a thing with a place, a size and a height, for the night a spell pulls it down over the hills, or for a painted heaven.

```js
import { createHungMoon } from 'roamwright/rendering/sky/hung-moon.js';

const { group, show } = createHungMoon({ radius: 34 });
group.position.set(-34, 58, -330);
scene.add(group);
show(0.5); // half come up out of the dark
```

**Gives back:** The moon, and what makes it come up out of the dark: 0 not there, 1 as it is.

## A light in the sky over the horizon, to one side of the world

`createLightCurtain` of `rendering/sky/light-curtain.js` ([Parts](part.md)). A light that stands over the horizon and flickers in curtains, brightest at its foot, with a bolt in it now and then: a storm that is not of this world, or the lights of the far north.

```js
import { createLightCurtain } from 'roamwright/rendering/sky/light-curtain.js';

const { group, update } = createLightCurtain({ far: 900, high: 430, bolts: 0 });
scene.add(group);
update(seconds);
```

**Gives back:** The light, and what moves it, to be called each frame.

## A sandstorm or a blizzard that comes over the horizon like a wall

`createStormWall` of `rendering/sky/storm-wall.js` ([Parts](part.md)). Animated layered storm wall effect (sandstorm, dust wall, or blizzard curtain): concentric curved sheets displaced downwind and torn by multi-scale drifting tiling noise, lit from sky and sun by day or night, with an inside-wall dust-density readout for atmospheric thickening.

```js
import { createStormWall } from 'roamwright/rendering/sky/storm-wall.js';

const storm = createStormWall({ parent: scene, x: -700, z: -400, radius: 800, height: 260 });
storm.update(seconds, 1);
```

**Gives back:** Storm wall handle and zero-allocation per-frame updater returning inside-wall density in `[0, 1]` (`strength`, 0 to 1, is eased towards over about fifty updates; a wall eased to nothing is not drawn); `setStrength` sets the strength at once (a wall that stands or is gone in another moment of a story, not one that rises or falls before the eyes); `setTint` multiplies the light the wall is lit by with a linear RGB tint from the next update on (a wall that has changed its colour, as when a storm takes up a different earth), without a new program; `[1, 1, 1]`, or no argument, puts back its palette's own; `setRise` stands the wall to that share of its built `height` from the next frame on (1 as built, 2 twice as tall: a storm that towers up as it comes, eased by whoever calls it), its foot where it was. **Ends:** `dispose()`.

## A sky with clouds, a sun and far ridges

`createSky` of `rendering/sky/sky.js` ([A world](world.md)). Render the sky and its depth mask from a cloud field and a cloud dome, sharing the coherent atmosphere function with height haze, painting parallax far-ridge silhouettes with pooled foot mist on open horizons, and drawing a lens-like Gaussian sun core with two atmospheric halos.

```js
import { createCloudDome } from 'roamwright/rendering/sky/cloud-dome.js';
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createSky } from 'roamwright/rendering/sky/sky.js';

const field = createCloudField(),
  sky = createSky({ field, dome: createCloudDome({ renderer, field }) });
```

**Gives back:** `mesh`, the sky; `mask`, the same drawn black and white for the light shafts; and `dispose`. **Ends:** `dispose()`.

## A sky, a sun with shadows, and haze

`createDaylightSky` of `rendering/sky/daylight-sky.js` ([A world](world.md)). Procedural equirectangular sky panoramas and a one-call daylight sky facade that sets up background sky texture, directional sun light with shadows, hemisphere fill, and exponential fog.

```js
import { createDaylightSky } from 'roamwright/rendering/sky/daylight-sky.js';

const { sun, lightDir } = createDaylightSky({ scene, renderer, seed: 7 });
sun.position.set(-40, 60, 30);
```

**Gives back:** `sky`, `sun`, `hemi`, `fog`, `lightDir`, `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [from-map.js](../../examples/from-map.js).

## A storm's cloud that closes over the whole sky and opens again

`createCloudLid` of `rendering/sky/cloud-lid.js` ([Parts](part.md)). A lid of cloud that closes over the stars, the moon and the sun, for a storm that comes up over one place while its scene is played.

```js
import { Color, Scene } from 'three';
import { createCloudLid } from 'roamwright/rendering/sky/cloud-lid.js';

const lid = createCloudLid({ radius: 1900 });
new Scene().add(lid.mesh);
lid.close(0.8, new Color(0x5a616c));
```

**Gives back:** `close` says how much of the sky it hides, 0 to 1, and its colour.

## A strange sky of stars, suns and clouds of light

`createStarSphere` of `rendering/sky/star-sphere.js` ([Parts](part.md)). A sky of strange stars (`createStarSphere`): a sphere drawn round the viewer behind everything, with stars in two sizes, glowing swirls of nebula, and optional suns and worlds drawn as discs in the same pass (no mesh per body): the night of an alien world, a void between worlds, the sky seen through a hole in a warren.

```js
import { createStarSphere } from 'roamwright/rendering/sky/star-sphere.js';

const sky = createStarSphere();
scene.add(sky.mesh);
sky.update(seconds);
```

**Gives back:** `mesh`, `material`, `update`, `dispose`. **Ends:** `dispose()`.

## A tear in the sky, a wound between worlds, a rent that opens in the air

`createSkyRent` of `rendering/sky/sky-rent.js` ([Parts](part.md)). A rent torn in the sky, or in the air of a room: a ragged hole into some other place. Its lips are shreds that glow and thin out into the air round it, light winds about it as cloud does about a storm's eye, and what lies behind stands back in layers, so that the hole has a depth as one walks past. All of it drifts, slowly and for ever. Its lips may burn, and storms may wind out of it in long arms. One draw, no texture.

```js
import { createSkyRent } from 'roamwright/rendering/sky/sky-rent.js';

const rent = createSkyRent({ width: 210, height: 100, edge: [0.45, 0.8, 0.2], ragged: 0.4 });
rent.mesh.position.set(0, 180, -400); // it faces +z
rent.update(12.5); // each frame, with the clock's seconds
rent.update(13, 0.5); // half torn open

const wound = createSkyRent({ reach: 2.4, flames: { high: 0.3 }, arms: { count: 9 } }); // fire along its lips, and arms of cloud
```

**Gives back:** `update` sets it to a moment; `open` (0 shut, 1 whole) lets it tear open or heal. **Ends:** `dispose()`.

## Another sky on another day: clear, veiled, a broken deck, tall heaps

`createSkyKinds` of `rendering/sky/sky-kinds.js` ([A world](world.md)). What kind of sky stands over a land: clear, veiled, a broken deck, fair heaps or tall ones. Each spell of some hours has one, picked by the land, the day and the hour, and it goes over into the next slowly; the same land at the same hour of the same day has the same sky. It holds no state and needs nothing of the page: what it gives is laid on the clouds' field, dome and sky by who asks.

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

`createCloudField` of `rendering/sky/cloud-field.js` ([A world](world.md)). Where the clouds are: the one field that the sky draws them from and the ground takes their shadows from, so that a shadow lies under its cloud.

```js
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';

const field = createCloudField({ height: 1200 });
```

## Clouds with depth for a few thousand pixels a frame

`createCloudDome` of `rendering/sky/cloud-dome.js` ([A world](world.md)). Clouds with depth, drawn into a map of the sky a band at a time and only again when the sky has changed: the price of a cloudy sky is a few thousand pixels a frame, not the whole screen.

```js
import { createCloudDome } from 'roamwright/rendering/sky/cloud-dome.js';
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';

const clouds = createCloudDome({ renderer, field: createCloudField() });
```

**Gives back:** `uniforms` and `sampleGLSL` for the sky's own shader to read the map with, and the functions that move the clouds on and draw the bands that are due. `setDetail(level)` says how finely; `prepare(levels)`, called after it while the world loads, has the other levels ready that a world may change to while it is watched. Both promise when the programs are ready. `isAtLevel()` says whether the clouds on show are drawn at the level asked for last.

## Fog that stays thick on the ground and lets me see the land from the air

`flightFogDensity` of `rendering/sky/fog-far.js` ([A world](world.md)). Fog seen from the air: how thick it may be so that the land below stays visible, and how near the far plane may be drawn once the fog hides what lies beyond.

```js
import { flightFogDensity } from 'roamwright/rendering/sky/fog-far.js';

const density = flightFogDensity(0.004, 120); // seen from 120 metres up
```

**Gives back:** Fog density for the current view.

## Haze in the low ground and over the rim of the land

`installHeightHaze` of `rendering/sky/height-haze.js` ([A world](world.md)). Haze that lies in the low ground and thins with height, takes the sun's colour towards the sun and closes over the rim of the land. It takes the place of the fog of Three.js in every material.

```js
import { installHeightHaze } from 'roamwright/rendering/sky/height-haze.js';

const haze = installHeightHaze(); // before any material with fog is compiled
```

**Gives back:** `setHaze`, `setMist` and `setClip` to call once a frame, `hazeData` (the numbers the shaders read) and `dispose`, which gives Three.js its own fog back. A second install before that throws. **Ends:** `dispose()`.

## How dark it is and how the sky glows so long after sunset

`createTwilight` of `rendering/sky/twilight.js` ([A world](world.md)). The sky between sunset and night, reckoned by how deep the sun has sunk: civil twilight to 6° under the horizon, nautical to 12°, astronomical to 18°. A real sky after sunset turns a deep blue overhead (the ozone takes the red out of the last light), stays lighter over the afterglow and darker opposite it, where the Earth's shadow rises; the first stars come out near the end of civil twilight and the last near the end of nautical; the full moon's light overtakes the sky's about 9° down. The same twilight runs backwards before sunrise. Above the horizon and past astronomical night nothing here changes the sky.

```js
import { resolveSkyPalette } from 'roamwright/rendering/sky/day-cycle-defaults.js';
import { createTwilight } from 'roamwright/rendering/sky/twilight.js';

const twilight = createTwilight(resolveSkyPalette());
```

**Gives back:** `update` takes the sine of the sun's height and the hour's zenith and horizon colours (as the day and sunset left them), lays the twilight sky over them in place and returns `state`: `under` how far the twilight sky has taken over, `left` the share of the twilight's light left, `duskShare` and `arch` what the sky's sunset glow and low-sun shading are to be given (multiplier of the dusk glow; least low-sun share), `dark` how dark the sky is for the stars and the moon's disc, and `moonShare` how much of the moon's light the sky lets tell.

## Rain that slants with the wind

`createRainStreaks` of `rendering/sky/rain-streaks.js` ([A world](world.md)). Falling rain round the viewer, in one draw.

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

## Shaded walls lit by the ground before them, sunlit or in their own shadow

`createGroundRadiance` of `rendering/sky/ground-radiance.js` ([A world](world.md)). How the ground under a sky shines into the shade, hour by hour: what it gives back where the sun lies on it, and what a face sees that is turned from a high sun and looks on its own shadow. The day cycle hands both to the light probe.

```js
import * as THREE from 'three';
import { createGroundRadiance } from 'roamwright/rendering/sky/ground-radiance.js';

const ground = createGroundRadiance({ groundGives: 0.5, groundShade: 0.6 });
const now = { returned: new THREE.Vector4(1, 1, 1, 0.3), colour: new THREE.Color(0.4, 0.4, 0.3), light: 3, openSun: 1, high: 1 };
ground.lay({ ...now, laid: new THREE.Color(0.3, 0.3, 0.25), horizon: new THREE.Color(0.2, 0.3, 0.4), zenith: new THREE.Color(0.05, 0.1, 0.2) });
```

**Gives back:** `lay` takes the hemisphere light's ground colour (`laid`), what the ground returns (`setReturnedLight`), its colour, the light of the sky, the light that falls on open ground, and how open (0 to 1) and how high (0 to 1) the sun stands. `loss` gives the fractional loss of diffuse light at the foot of a shaded wall, per channel. It vanishes as cloud closes the sky (`closed`, 0 to 1).

## Shafts of sunlight, and the dazzle of looking into the sun

`createSunInPicture` of `rendering/sky/sun-in-picture.js` ([Parts](part.md)). Where the sun stands in the picture, for what it does to the lens: shafts of light round it, and the dazzle of looking into it.

```js
import { createSunInPicture } from 'roamwright/rendering/sky/sun-in-picture.js';

const aimSun = createSunInPicture(camera);
const beforePasses = (post, env) => aimSun(post, env); // each frame, given what createPostProcessing and createDayCycle made
```

**Gives back:** Told the passes and the sky's figures once a frame, before the passes are drawn: it sets the lens, the sun and its shafts in the last pass, and the dazzle in the bloom. `isUnderSky` is false in a closed room.

## Something huge that looms in a dust storm

`createStormSilhouetteMaterial` of `rendering/sky/storm-silhouette.js` ([Parts](part.md)). A shape looming in a storm (`createStormSilhouetteMaterial`): the shape drawn as darker dust where it stands, torn by the dust blowing across it, its grazing edges and its feet lost in the air. Any geometry takes it: the world supplies the shape and drives `show` (how much of it is there), `time` and the `light` the dust holds.

```js
import * as THREE from 'three';
import { createStormSilhouetteMaterial } from 'roamwright/rendering/sky/storm-silhouette.js';

const shape = new THREE.Mesh(geometry, createStormSilhouetteMaterial());
```

## The colour of the sky at the horizon, for water or haze

`sampleAtmosphereHorizon` of `rendering/sky/atmosphere.js` ([Matter and motion](matter.md)). Shared atmospheric scattering and per-channel Rayleigh-like extinction model. Guarantees that the sky dome at the horizon (`dir.y = 0`), height haze on distant terrain/flocks, water sky reflections, cloud ambient, and particles evaluate the exact same radiance so distant land melts into the sky behind it without horizon seams on any land or hour.

```js
import * as THREE from 'three';
import { sampleAtmosphereHorizon } from 'roamwright/rendering/sky/atmosphere.js';
import { resolveSkyPalette } from 'roamwright/rendering/sky/day-cycle-defaults.js';

const { dayZen: zenith, dayHor: horizon } = resolveSkyPalette();
const haze = sampleAtmosphereHorizon(0, -1, {
  ...{ sunDir: new THREE.Vector3(0.6, 0.7, 0.3), sunCol: new THREE.Color(1, 0.95, 0.85), zenith, horizon },
  ...{ day: 1, low: 0, dusk: 0 },
}, new THREE.Color());
```

**Gives back:** `out`, linear.

## The light of the sky on everything, without a stall as the hours pass

`createSkyPMREM` of `rendering/sky/sky-pmrem.js` ([A world](world.md)). Incremental sky and cloud-dome PMREM baker. Allocates one persistent cube PMREM render target at boot so `scene.environment` is bound once (zero shader recompiles) and updates in place every few simulated minutes or smoothly across scripted `hour` glides (zero pops and zero runtime render-target allocations).

```js
import { createSkyPMREM } from 'roamwright/rendering/sky/sky-pmrem.js';

const light = createSkyPMREM({ renderer, skyMaterial, dome });
```

## The way of the sun and the moon through a day

`createSunMoonCycle` of `rendering/sky/daylight.js` ([A world](world.md)). Where the sun and the moon stand at each hour of each day, how much of the moon is lit, and the haze that lies over the land.

```js
import * as THREE from 'three';
import { createSunMoonCycle } from 'roamwright/rendering/sky/daylight.js';

const sunMoon = createSunMoonCycle();
const sun = new THREE.Vector3(),
  moon = new THREE.Vector3();
sunMoon(0.5, 3, 0, sun, moon); // noon of the third day: `sun` points up
```

**Gives back:** `hour` is the share of the day that has gone, 0 to 1 from midnight; `days` the days before it; `moonTurn` turns the moon's path, radians. **Shown by:** [small-world.js](../../examples/small-world.js).

## Two suns, a ringed planet or a huge moon in the sky by day

`createSkyBodies` of `rendering/sky/sky-bodies.js` ([Parts](part.md)). Suns and worlds in a day's sky (`createSkyBodies`): the discs of a star sphere's bodies (`packSkyBodies`) drawn alone over whatever sky is already there, so a world can have two suns at noon, or moons by day, without giving up its own sky's light and haze. A sun adds its burning disc and halo to the sky behind it; a world covers it, lit on its side towards the first sun. Drawn at the far plane after the sky, so anything nearer hides them.

```js
import { createSkyBodies } from 'roamwright/rendering/sky/sky-bodies.js';

const sky = createSkyBodies({ parent: scene, bodies: [{ direction: [0, 1, 0], size: 0.05, color: [1, 1, 1.4], glow: 1 }, { direction: [1, 0.2, 0], size: 0.08, color: [0.6, 0.3, 0.5] }] });
```

**Gives back:** `mesh`, `material`, `setBodies`, `setVeil`, `dispose`. **Ends:** `dispose()`.

## Walls of dust that whirl round a place

`createDustCurtain` of `rendering/sky/curtain-sheets.js` ([Parts](part.md)). Animated dust curtains: concentric rising billowing sheets (`dustCurtainGeometry`, `createDustCurtainMaterial`, `createDustCurtain`) shaded with 3D value-noise fBm, silhouette grazing fade, and directional near-side thinning.

```js
import { createDustCurtain } from 'roamwright/rendering/sky/curtain-sheets.js';

const dust = createDustCurtain({ parent: scene, rings: [14], height: 12 });
dust.update(seconds, 0.8, 0.9);
```

**Gives back:** `mesh`, `geometry`, `material`, `update`, `dispose`. **Ends:** `dispose()`.

## Which colours, hours and clouds a day has, to change some

`resolveSkyPalette` of `rendering/sky/day-cycle-defaults.js` ([A world](world.md)). Default palettes and physical tuning for `createDayCycle`. Worlds override any subset with their own latitude, sky hues, clock rate, cloud cover, and fog density.

```js
import { resolveSkyPalette } from 'roamwright/rendering/sky/day-cycle-defaults.js';

const palette = resolveSkyPalette({ dayZen: [0.12, 0.28, 0.6], viewZen: [0.04, 0.18, 1.1] });
```
