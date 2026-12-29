---
title: motion/weather
---

# motion/weather

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `motion/weather/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A weathervane, a flag's staff or a sign that turns with the wind

`vaneInWind` of `motion/weather/vane-turn.js` ([Parts](part.md)). A weathervane that swings with the wind: it eases round to it the shorter way, and trembles a little at its end.

```js
import { vaneInWind } from 'roamwright/motion/weather/vane-turn.js';

const vane = { rotation: { y: 0 } }, // a mesh, its head along +z
  turn = vaneInWind(vane);
turn({ x: 3, y: 1 }, 12.5, 1 / 60); // each frame: the wind along x and z, the seconds so far, this frame's own
```

**Gives back:** To be called each frame; `wind.y` is the wind along z.

## How high and how fast the waves of a lake run in the wind

`waterWarp` of `motion/weather/wind-waves.js` ([Matter and motion](matter.md)). The wind waves of open water and streams: the slope field the water shader lights and a hull rides, as a spectrum of plane waves.

```js
import { waterGust, waterWarp } from 'roamwright/motion/weather/wind-waves.js';

const at = waterWarp(4, 2, seconds, [0, 0]);
const gust = waterGust(at[0], at[1], seconds); // 0.5 to 1.1
```

**Gives back:** `out`.

## One wind for the trees, the sails and the smoke

`createWind` of `motion/weather/wind.js` ([Matter and motion](matter.md)). Share the same horizontal wind between simulation code and shader effects.

```js
import { createWind } from 'roamwright/motion/weather/wind.js';

const { wind, uniforms, update } = createWind({ speed: 1.5, direction: 0.4 });
update(seconds, 0); // once a frame; `uniforms` go into any material that sways
```

**Gives back:** `wind` holds a unit direction (x, z), speed and gust. In the shader, `uWind.xy` is X/Z velocity, `uWind.z` is gust, `uWindAxis` is the fixed prevailing direction, and `uWindDrift` is accumulated displacement in metres. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [from-map-meadow.js](../../examples/from-map-meadow.js).

## Washing, awnings and flags that move in one wind

`CLOTH_WIND_GLSL` of `motion/weather/cloth-wind.js` ([Matter and motion](matter.md)). Cloth in the shared wind (`createWind`, wind.js): what a piece hangs from and how it moves is one number to a vertex, its tag, so a street's washing, awnings, flags and a ship's sails are one still mesh that the vertex shader moves, all under the gusts the grass bows to. A tag of 0 is a thing that does not move, and a mesh with no tags at all stands still.

```js
import { CLOTH_WIND_GLSL } from 'roamwright/motion/weather/cloth-wind.js';

const { length } = CLOTH_WIND_GLSL; // for a material's vertex shader
```

## Weather that comes and goes

`createWeather` of `motion/weather/weather.js` ([A world](world.md)). Advance regional rain, dampness, dust and dawn mist for a world clock.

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
