---
title: rendering/light
---

# rendering/light

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/light/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A candle, a lantern, a torch or a hearth that gives light

`createFlameSources` of `rendering/light/flame-sources.js` ([Parts](part.md)). What gives light by burning: candles, lamps, torches, hearths and fires, each with its colour, strength and flicker, for the few real lights a scene can afford.

```js
import { createFireSite, createFlameSources } from 'roamwright/rendering/light/flame-sources.js';

const { sourceOf, flicker } = createFlameSources(),
  hearth = sourceOf(createFireSite({ x: 0, y: 0.4, z: 0, size: 0.6 }), 'fire', 0.5);
flicker(hearth, 3.2); // how bright it is just then
```

**Gives back:** `sourceOf`, `flicker`, `hourShare`.

## A cave's mouth or a gate that has to be found, marked by light

`createGateLight` of `rendering/light/gate-light.js` ([Parts](part.md)). A soft line of light round the mouth of a gate or a cave, by which it is found: up one jamb, round over and down the other. It is faint from close by, whole from further off, and gone from afar.

```js
import { createGateLight } from 'roamwright/rendering/light/gate-light.js';

const light = createGateLight({ a: 0, at: [40, 0, 0], y: 0, half: 3, height: 6 }, { gone: [700, 1100] });
scene.add(light.mesh);
light.update(camera.position, canvas); // each frame: the camera's place in the frame the light's mesh stands in
```

**Gives back:** `mesh`, `update`.

## A city that burns below, and its light on every wall and roof

`createFarFires` of `rendering/light/far-fires.js` ([Parts](part.md)). The glow of a few great fires on everything within sight of them: a quarter that burns under a castle, a line of beacons, a ship alight in a harbour. Each fire adds its light to what a material gives off, turned toward it and falling off with distance. It throws no shadow and takes no light of the budget, so it is for fires that stand above what they light, and reach a town rather than a room.

```js
import * as THREE from 'three';
import { createFarFires } from 'roamwright/rendering/light/far-fires.js';

const fires = createFarFires({ count: 3 });
const walls = fires.light(new THREE.MeshStandardMaterial({ color: 0x8a8378 }));
fires.set(0, { x: 40, y: 9, z: -20, power: 8 });
fires.flicker(1.5); // each frame, by the clock
```

**Gives back:** `light` lets them light a material, whatever else patches it, and gives it back; `set` lights the fire i at `{ x, y, z, power }`, with `pace` its two beats in radians a second and `phase`; `flicker` moves them all on to the clock t, seconds.

## A flare, a bloom or a glint in the air or under water, with no lamp in it

`createGlowSprites` of `rendering/light/glow-sprites.js` ([Parts](part.md)). Soft patches of light that hang in the air and always look at the eye: the flare of a sorcery under water, the broken glint of a surface far above, the tail of something that falls burning. They are added to what is behind them and light nothing; one bundle shines and dims as one.

```js
import { Scene } from 'three';
import { createGlowSprites } from 'roamwright/rendering/light/glow-sprites.js';

const scene = new Scene();
const bloom = createGlowSprites({ places: [{ size: 6 }, { x: 0.8, y: 0.6, size: 2 }], color: 0x22ff95, parent: scene });
bloom.shine(0.4);
```

**Gives back:** `shine` makes all of it so strong, and at 0 it is not drawn; `dispose` leaves a `map` it was given to its owner. **Ends:** `dispose()`.

## A glow in the air, holy or uncanny, that gathers and lights what is round it

`createGlowCloud` of `rendering/light/glow-cloud.js` ([Parts](part.md)). A light that hangs in the air with no lamp in it and no edge to it: what rises out of a dying saint, a spirit before it takes a shape, the warmth over a holy spring. It gathers over some seconds, drifts within itself, and lights what is round it.

```js
import { createGlowCloud } from 'roamwright/rendering/light/glow-cloud.js';

const { group, light, update } = createGlowCloud({ color: [1, 0.68, 0.24], gathers: 9 });
scene.add(group);
update(4); // seconds from its beginning; `light.power` is what a lamp there would give now
```

**Gives back:** The glow, the light it sheds, for a lamp of the world's own to follow, and what sets both as they are so long after its beginning.

## A lamp beside somebody lights their face by night from its own side, and costs the rest of the scene nothing

`lampsBeside` of `rendering/light/lamps-beside.js` ([Parts](part.md)). The light of the one or two lamps somebody stands beside, on them alone: it comes from where the lamp is, so that a face has a bright and a dark side by night. What else a town's lamps throw is read from their map (`putUnderLamps`, lamp-light.js), which knows no direction. No real light is made, which every surface of the scene would pay for: only what is told stands in it.

```js
import * as THREE from 'three';

const keeper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.4), new THREE.MeshStandardMaterial()),
  beside = lampsBeside([{ x: 2, y: 3.5, z: 1 }], { uNight: { value: 1 } }); // the uniforms of a town (`cityUniforms`), or a night of your own
beside.shineOn(keeper); // once, before they are first drawn
```

**Gives back:** `under` lets a material that is lit take it, over whatever it does to its shader itself, and `shineOn` all that are drawn below an object, each before it is first drawn.

## A lit window or a lamp's glass, for next to nothing

`glowMesh` of `rendering/light/glow-mesh.js` ([Matter and motion](matter.md)). Things that glow without lighting anything: window panes, lamp glass, pools of light on the ground. Equal ones share a material, so many cost little.

```js
import * as THREE from 'three';
import { glowMesh } from 'roamwright/rendering/light/glow-mesh.js';

const pane = glowMesh(new THREE.PlaneGeometry(0.6, 0.9), 0xffb45e, 1.4, scene);
```

## A material of one's own under the light of screens

`screenLightUniforms` of `rendering/light/screen-light-read.js` ([Matter and motion](matter.md)). How a surface reads the light that screens throw (`screen-light.js` reckons it): the uniforms it needs, dark until there are screens, and the shader's function that looks the light up by place and by the way a surface looks.

```js
import { screenLightRead, screenLightUniforms } from 'roamwright/rendering/light/screen-light-read.js';

const uniforms = screenLightUniforms(); // shared with `createScreenLight`
const fragment = `${screenLightRead}
  vec3 lit(vec3 colour, vec3 at, vec3 way) { return colour * screenLightAt(at, way); }`;
```

## A neon sign, or the outline of a building in lights

`glowLines` of `rendering/light/glow-lines.js` ([Parts](part.md)). Glowing lines a fixed number of pixels wide: the outline of a building at night, a drawn sign, a ward.

```js
import { glowLines } from 'roamwright/rendering/light/glow-lines.js';

const sign = glowLines([0, 3, 0, 2, 3, 0, 2, 3, 0, 2, 4, 0], [2, 0.6, 0.3]); // two lines, from and to
scene.add(sign);
```

**Gives back:** One mesh for all of them.

## A night lit by its own fires and lamps, only the nearest of them real lights

`createFireLightWatch` of `rendering/light/fire-light-watch.js` ([A world](world.md)). The night's own lights, watched for a world. Every flame that lights what is round it is a site in the world's list: a fire (`type: 'fire'`, which also sends up flames and smoke) or a light alone (`type: 'light'`: a lantern, a spell's glow), each known by its flame record (`createFlameSources`); and a world's street lamps may be watched as well. A few times a second the few that matter most, the nearest and strongest in view, are each handed one of a small set of real point lights made once at start-up, before any shader is compiled (`createLightBudget`). A light changing hands fades out and in again by intensity, and is never switched off; each frame it flickers with its flame. A fire on the ground that holds no real light lays a cheap pool of light round it instead (`createFirePools`), which fades as a real light takes it over, so a camp seen from the air still reads lit. Short flashes and a moving spell's light take their turn among the fires.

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

**Made of:**

- `rendering/light/light-budget.js`: Shares a few real lights among all the flames and lamps of a scene: the graphics card pays for each light on every pixel, so only those that matter most to the eye get one.

## A room lit by its windows and lamps, with dark corners, at no cost a frame

`createInteriorLightUniforms` of `rendering/light/interior-bake.js` ([Matter and motion](matter.md)). Interior light baker and material shader patch for enclosed architectural spaces. Wraps the worker-safe CPU ray-casting kernel (`math/light/interior-bake.js`) for Three.js `BufferGeometry` with synchronous, time-sliced main-thread, and parallel Web Worker baking paths, plus the material shader patch combining baked corner AO, window sky light, and lamp/hearth irradiance.

```js
import * as THREE from 'three';
import { bakeInteriorLight, createInteriorLightUniforms, patchInteriorMaterial } from 'roamwright/rendering/light/interior-bake.js';

const light = createInteriorLightUniforms();
const paint = patchInteriorMaterial(new THREE.MeshStandardMaterial(), light);
const walls = new THREE.BoxGeometry(6, 3, 6, 8, 4, 8);
bakeInteriorLight(walls, { bounds: { x0: -3, x1: 3, y0: -1.5, y1: 1.5, z0: -3, z1: 3 }, windows: [{ x: 0, y: 0, z: -3, w: 1, h: 1.4, nx: 0, nz: 1 }], lamps: [{ x: 1, y: 1, z: 1 }] });
```

## A square lit by its screens and advertisements, by day, at dusk and by night

`createLitScreens` of `rendering/light/lit-screens.js` ([Parts](part.md)). The screens of a square in one call: drawn, moving, and lighting the ground, the fronts, the cars and the people round them. By day they are as bright as a white wall in the shade and hardly light anything; at dusk they take over, and by night the place has its light from them.

```js
import { createLitScreens } from 'roamwright/rendering/light/lit-screens.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const uniforms = cityUniforms(); // of the materials round them
const screens = createLitScreens([{ line: [[0, 0], [14, 0]], up: [5, 13] }, { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }], {
  ...{ words: ['OROLO', 'Tansy'], lines: ['Rain by nightfall'], renderer, uniforms, bounds: { x0: -40, x1: 60, z0: -40, z1: 60 } },
});
scene.add(screens.mesh);
onFrame(seconds => screens.update(seconds, 0.2)); // the day, from 1 at noon to 0 by night
```

**Gives back:** The screens. `update` once a frame: at which second, and how much day there is, 1 to 0; it films the cast it was given by `setCast` too.

## A swarm of lights that gathers from many places and goes out in one

`createDrawnLights` of `rendering/light/drawn-lights.js` ([Groups and places](place.md)). Lights drawn from many places into one: sparks, wisps or souls that hang in threads between where they came from and a middle, then twist together, shrink into it and go out. Several swarms, each a little later than the last, come as waves.

```js
import { createDrawnLights } from 'roamwright/rendering/light/drawn-lights.js';

const pointScale = { value: 800 }; // pixels to a metre, one metre from the eye
const wisps = createDrawnLights({ sites: [[20, 3, 0], [-14, -2, 9]], count: 900, color: 0xc0d892, pointScale, random: Math.random, parent: scene });
wisps.step(7); // in every frame, the seconds since they first showed
```

**Gives back:** The swarm, and what sets it for a second.

## A tower, a city wall or a monument lit by floodlights from below at night

`ringOfFloods` of `rendering/light/flood-light.js` ([Matter and motion](matter.md)). Floodlights wash a wall, a group of moving people or a thin sheet. Use `createCityMaterial` on buildings and `floodWash` on standard materials. The lamps cast no shadows. A shared dimmer at zero skips their light calculation. Set them in a ring with `ringOfFloods` or along a line with `rowOfFloods`.

```js
import * as THREE from 'three';
import { floodWash, floodsRound, ringOfFloods, rowOfFloods } from 'roamwright/rendering/light/flood-light.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';

const round = ringOfFloods({ x: 0, y: 0, z: 0, away: 13, count: 6, up: 30 }); // a tower's, in warm white
const wall = rowOfFloods({ from: [0, 0, 6], to: [40, 0, 6], count: 5, aim: [0, 9, -6], colour: 0xffb066 }); // along a city wall
const skyline = floodsRound([{ x: 900, z: 400, size: 50, height: 40 }]); // each great thing of a far shore
const bridge = rowOfFloods({ from: [0, 1, 0], to: [0, 1, 90], count: 4, aim: [8, 14, 0], colour: 0x6f8cff, strength: 3, spread: 0.9 }); // blue, on a pier
const material = createCityMaterial(cityUniforms(), { floods: round });
const level = { value: 0 };
const light = floodWash(wall, { level, through: 0.4 });
const cloth = light(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }));
level.value = 0.8;
```

**Shown by:** [bilkent/life/people.js](../../examples/bilkent/life/people.js), [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## A wall of light round the foot of a house or a ring

`glowShell` of `rendering/light/glow-shell.js` ([Parts](part.md)). A thin glowing wall round the foot of a building, bright along its rim: what a glowing outline (`rendering/light/glow-lines`) looks like when the light also stands in the air.

```js
import { glowShell } from 'roamwright/rendering/light/glow-shell.js';

const wall = glowShell([0, 1, 0, 4, 1, 0, 4, 1, 0, 4, 1, 3], () => 0, [0.2, 0.6, 1]); // two edges, a metre up
scene.add(wall);
```

**Gives back:** One mesh for all the sheets.

## A word in the log where a broken light would draw the world black

`createLightWatch` of `rendering/light/light-watch.js` ([A page](page.md)). A light left NaN draws every lit surface black, with no error of its own: this says so, once, so that a page's checks fail on it rather than ship a black world.

```js
import { createLightWatch } from 'roamwright/rendering/light/light-watch.js';

const sun = { intensity: 2 }; // or a light of Three.js
const watch = createLightWatch({ sun });
watch(); // each frame, after the lights are set
```

**Gives back:** Asked once a frame, after the lights are set.

## Beams of light that stream out of a hand, a lamp, a gem or a gate, or tongues of cold fire along something

`shaftsAbout` of `rendering/light/light-shafts.js` ([Parts](part.md)). Shafts of light that stream from one place, soft at their sides and fading as they go: from the palm of a hand, a lamp that is a wonder, a gate, a gem. As tongues they burn along what they stand on, as fire does. Many such bundles are one draw.

```js
import { Matrix4, Scene } from 'three';
import { createLightShafts, shaftsAbout } from 'roamwright/rendering/light/light-shafts.js';

const scene = new Scene();
const rays = createLightShafts({ shafts: shaftsAbout({ count: 7, long: [4, 7], wide: 0.6, leans: 0.2, colors: [0x76ffad] }), parent: scene });
rays.set(0, new Matrix4().makeTranslation(0, 1.2, 0));
rays.shine(0.8);
```

**Gives back:** For `createLightShafts`.

## Glowing stones, crystals or panels in the walls of a vault, a mine or a buried keep

`shiningStones` of `rendering/light/shining-stones.js` ([Parts](part.md)). Stones that shine of themselves, let into a wall: plates a hand deep, brightest at their middle, with veins of light through them. All of a place are one draw. What they light is the world's own: a lamp of its room before each.

```js
import { shiningStones } from 'roamwright/rendering/light/shining-stones.js';

scene.add(shiningStones([{ x: 0, y: 1, z: -4, wide: 0.5, high: 1.5 }], { light: [0.17, 0.27, 0.29] }));
```

## Light winding in the faces of a crystal, a gate or a gem as large as a house

`createFacetLights` of `rendering/light/facet-light.js` ([Parts](part.md)). Light that moves in cut crystal: on each facet it winds down into a dark hole, in bands of every colour, as if one looked along a shaft inside the stone. All facets are one shape, each in a tint of its own. One draw, no texture; it needs no lamp.

```js
import { createFacetLights } from 'roamwright/rendering/light/facet-light.js';

const cut = createFacetLights({ wide: 2.8, high: 5.2, round: { count: 12, out: 5.6 }, tints: [[0.55, 0.83, 0.92], [0.87, 0.49, 0.29]] });
cut.mesh.position.set(0, 2.6, 0); // the middle of the crystal
```

**Gives back:** `mesh`, `dispose`. **Ends:** `dispose()`.

## Many lamps in a street, of which each wall is lit only by those that reach it

`installLocalLightCulling` of `rendering/light/local-lights.js` ([Matter and motion](matter.md)). Makes lamps and fires cheaper to draw by passing over those that are dark, too far or behind the surface.

```js
import { installLocalLightCulling } from 'roamwright/rendering/light/local-lights.js';

installLocalLightCulling(); // once, before the first material is compiled
```

## Metal, hide or wet stone in a cellar, a cave or a hall, lit by its lamps

`createRoomPaint` of `rendering/light/room-paint.js` ([Parts](part.md)). A painted surface that stands in a room's baked light: metal, iron, hide, whatever is no wall. Damp things give the lamps back when they are seen aslant; the baked light has no direction of its own, so their sheen goes by the eye, stronger on what lies level, as water does.

```js
import { createInteriorLightUniforms } from 'roamwright/rendering/light/interior-bake.js';
import { createRoomPaint } from 'roamwright/rendering/light/room-paint.js';

const light = createInteriorLightUniforms();
const bronze = createRoomPaint(light, { rough: 0.36, metal: 0.12, damp: 0.35 });
const curtain = createRoomPaint(light, { rough: 0.82, both: true });
```

## Moonlight on a floor, a glow in a window, or one lit window far off, without a lamp

`restless` of `rendering/light/light-patches.js` ([Parts](part.md)). Light seen on a surface, or in an opening, where nothing is lit: the moon through an arch on the floor of a dark temple, a storm's glare at two windows, one lit window far up in a fortress. Each patch is a pane with an even or a fading edge; together they are one draw.

```js
import { createLightPatches, restless } from 'roamwright/rendering/light/light-patches.js';

const moon = createLightPatches([{ wide: 1.7, long: 3.4, lies: true, up: 0.03 }], { light: [0.62, 0.76, 1], strength: 0.34, fades: 0.4 }),
  storm = createLightPatches([{ z: -4, up: 1.9 }, { z: 4, up: 1.9 }], { light: [0.16, 0.85, 0.42] });
scene.add(moon.mesh, storm.mesh);
storm.shine(restless(2.5)); // each frame, with the seconds
```

**Gives back:** About 0.34 to 0.88.

## People who are lit as they walk under a street lamp at night

`standUnderLamps` of `rendering/light/lamp-light.js` ([Matter and motion](matter.md)). The light of a town's street lamps on what stands and moves under them (its people): read from the map of the lamps' light over the ground that the town's own surfaces read (city-material.js).

```js
import * as THREE from 'three';
import { standUnderLamps } from 'roamwright/rendering/light/lamp-light.js';

const coat = new THREE.MeshStandardMaterial();
const lamps = { uNight: { value: 1 }, uLampMap: { value: texture }, uLampRect: { value: new THREE.Vector4(-20, -20, 1 / 40, 1 / 40) }, uLampColour: { value: new THREE.Color(1, 0.7, 0.4) } };
coat.onBeforeCompile = shader => standUnderLamps(shader, lamps);
```

**Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [bilkent/planting.js](../../examples/bilkent/planting.js).

## People, beasts or machines of my world on its screens, posters and advertisements, moving

`createScreenCast` of `rendering/light/screen-cast.js` ([Parts](part.md)). What screens show of a world itself: its people, beasts and machines, each filmed by a camera of its own, moving, cut out from what is behind them, on one sheet that all screens read. A few of them are filmed anew each frame by turns, so a dozen screens with people on them cost two small pictures a frame.

```js
import * as THREE from 'three';
import { createPerson } from 'roamwright/rendering/people/person.js';
import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';

const dancer = createPerson({ seed: 4 });
dancer.move('cheer');
const cast = createScreenCast({
  faces: [{ object: dancer.group, from: [0.3, 1.66, 1.4], at: [0, 1.6, 0], high: 0.42 }],
  figures: [{ object: dancer.group, from: [0, 1.2, 6], at: [0, 0.95, 0], high: 2, update: seconds => dancer.update(seconds % 1.8) }],
  things: [{ object: new THREE.Mesh(new THREE.TorusKnotGeometry(0.3, 0.1), new THREE.MeshStandardMaterial()), from: [0, 1, 3], at: [0, 0, 0], high: 1 }],
});
onFrame(seconds => cast.update(renderer, seconds)); // and `screens.setCast(cast)`
```

**Gives back:** The sheet, how many faces, figures and things are on it one after the other, what readies the card for them without a halt, and what films them, once a frame. The objects stay their maker's. **Ends:** `dispose()`. **Shown by:** [times-square/actors.js](../../examples/times-square/actors.js).

## Pools of light on the street under its lamps and windows

`createLampLightMap` of `rendering/light/lamp-light-map.js` ([Groups and places](place.md)). Where a town's street lamps and lit windows throw their light, baked into one canvas texture over the lamps: every lamp's soft disc added together in its red, and the windows near the street, each a soft patch on the paving before it, brightest near the wall, in its green (windows built in detail, laid as they are built) or its blue (far houses' windows likely to be lit, laid from the start). The ground, the walls and the people read it through the uniforms it is bound to.

```js
import * as THREE from 'three';
import { createLampLightMap } from 'roamwright/rendering/light/lamp-light-map.js';

const map = { value: null },
  rect = { value: new THREE.Vector4() }; // for the ground's shader to read
const lights = createLampLightMap({ map, rect, takeWindows: () => [] });
lights.bake([{ x: 0, z: 0 }, { x: 18, z: 2 }]);
```

**Gives back:** `bake(lamps)`: the map over the lamps `{ x, z }` (its texture bound, the windows waiting laid); `castWindows(fresh)`: lays the windows built since (none when not `fresh`: their light is there already); `castFarWindows(windows)`: lays far houses' windows, waiting until the map is baked; `baked()`, whether it is.

## Screens and advertisements that move, lit walls, letters that run round a building

`createScreens` of `rendering/light/screens.js` ([Parts](part.md)). Walls of moving light: any number of screens of any shape (`geometry/towns/screen-walls.js`), each with pictures of its own that move and are cut one to the next, letters that run along it, and near by the lamps it is made of; all in one draw. The light they throw on what is round them is `screen-light.js`'s. In a grid of panels, give two kinds of picture for neighbours to alternate, three or more for staggered cuts, or one for all of them to play variations on the same theme.

```js
import { createScreens } from 'roamwright/rendering/light/screens.js';

const screens = createScreens(
  [
    { line: [[0, 0], [14, 0]], up: [5, 13], show: { shots: ['silk', 'bottle'], words: [0, 1] } },
    { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }, // folded round a corner, all kinds by turns
    { line: [[0, 0.1], [14, 0.1]], up: [3.4, 4.4], show: { run: 3, colours: 6 } }, // letters that run
  ],
  { words: ['VELOUR', 'Nimbus', 'KITE & CO'], lines: ['Rain by nightfall', 'The harbour line is open again'] },
);
scene.add(screens.mesh);
onFrame(seconds => screens.update(seconds));
```

**Gives back:** `mesh`: all of them; `update` shows them as they are at a time; `setCast` gives them people and things to show (`screen-cast.js`), without whom the pictures `face`, `show`, `walk` and `thing` are others. **Ends:** `dispose()`.

**Made of:**

- `rendering/light/screen-sheet.js`: The words that screens show, set once on a sheet that all of them read: names in different types, and under them the lines that run round a building.

## Several towns with their lamps lit at night, near and on the horizon

`createCityLamplight` of `rendering/light/lamp-maps.js` ([Groups and places](place.md)). Many towns' lamp maps, of which the surfaces read one: that of the town nearest the viewer, within a span of it and in the land the viewer is in. Towns lie kilometres apart, so the map changes hands far from both. Each town's points of light in the distance are shown by night while the viewer is near enough to see them.

```js
import * as THREE from 'three';
import { createCityLamplight } from 'roamwright/rendering/light/lamp-maps.js';

const lamplight = createCityLamplight({ camera, map: { value: null }, rect: { value: new THREE.Vector4() }, night: { value: 1 }, land: () => 'world', pointScale: { value: 600 } });
```

**Gives back:** City lamplight registry.

## Shade under roofs, arches and trees

`createSkyOcclusionShader` of `rendering/light/sky-occlusion.js` ([A world](world.md)). Darkens what stands under a roof, an arch or trees by how much open sky it sees, from a small map drawn from above now and then.

```js
import * as THREE from 'three';
import { createSkyOcclusionShader } from 'roamwright/rendering/light/sky-occlusion.js';

const shade = createSkyOcclusionShader({ minimum: 0.2, underCover: 0.35 }),
  wall = new THREE.MeshStandardMaterial();
wall.onBeforeCompile = shader => shade.patch(shader); // its map is `createSkyOcclusion`'s to draw
```

**Gives back:** Call `patch` in a material's `onBeforeCompile`; `more` is shader text put before the light is dimmed.

## Something that moves on the screens of a town of today

`SCREEN_SHOTS` of `rendering/light/screen-pictures.js` ([Matter and motion](matter.md)). What moves on a screen, as shader text: pictures made up on the spot from colours, light and words (silk, a landscape, a bottle that turns, an eye, lights out of focus, shapes, great letters, a name on a lit stage, the sea, a city by night, a flight over clouds, a drink that is poured, a shoal, balloons, fireworks, a name that rolls by, and with those filmed by `screen-cast.js` a face, a play, clothes and a thing for sale), each held for some seconds and then cut to the next, and a line of letters that runs. One function gives the colour of a place of a picture at a time; the screens draw with it (`screens.js`), and the light they throw is reckoned with it (`screen-light.js`), so both always show the same.

```js
import { SCREEN_SHOTS } from 'roamwright/rendering/light/screen-pictures.js';

const { length } = SCREEN_SHOTS;
```

**In `SCREEN_SHOTS`:** `silk`, `words`, `land`, `bottle`, `shapes`, `eye`, `lights`, `stage`, `bars`, `sea`, `city`, `flight`, `face`, `show`, `walk`, `thing`, `pour`, `shoal`, `rise`, `sparks`, `roll`.

**Made of:**

- `rendering/light/screen-moving-shots.js`: More pictures that move, as shader text for `screen-pictures.js`, whose helpers they use: a drink that is poured and fizzes, a shoal of fish in lit water, balloons that rise, fireworks over a dark shore, and a name that rolls by in bands.

## The glow on the ground round a camp fire where no real light is to spare

`createFirePools` of `rendering/light/fire-pools.js` ([Groups and places](place.md)). The light a fire throws on the ground round it, where the scene has no real light to spare for it.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createFirePools } from 'roamwright/rendering/light/fire-pools.js';
import { createFlameSources } from 'roamwright/rendering/light/flame-sources.js';

const pools = createFirePools({ parent: scene, flicker: () => 1 });
pools.build();
pools.lay([createFlameSources().sourceOf({ x: 2, y: 0.3, z: 3, size: 0.6 }, 'fire', 1.1)], groundAt); // each frame
```

**Gives back:** `build`, `lay`, `shade`.

## The light of lamps on a town's walls by night

`createLampWashMaterial` of `rendering/light/lamp-wash.js` ([Parts](part.md)). Lamp light on walls, drawn: the fans of `lampWashArrays` added to what is drawn there, so they brighten the stone round each lamp, and only by night.

```js
import { lampWashArrays } from 'roamwright/geometry/towns/lamp-wash.js';
import { createLampWashMaterial, lampWashMesh } from 'roamwright/rendering/light/lamp-wash.js';

const wash = createLampWashMaterial({ night: { value: 1 } }), // one for all of them
  spots = [0, 2, 0, 1, 0, 3, 1, 0.5, 1]; // a lamp two metres up a wall that faces +x
scene.add(lampWashMesh(lampWashArrays(spots, [1, 0.5, 0.25]), wash));
```

**Gives back:** The material.

## The light of screens and large signs on a street, in their own colours

`createScreenLight` of `rendering/light/screen-light.js` ([Parts](part.md)). The light that screens throw on the street: on the ground, the houses, the cars and the people, each in the colours that the screens show at that moment and from the side they stand on. Every time it is told to, the card reckons how bright each screen is by now, and from that the light at every few metres of the place and at several heights, once for all that stands there; a material then only looks it up, so forty screens cost a wall no more than one.

```js
import { createScreenLight } from 'roamwright/rendering/light/screen-light.js';
import { createScreens } from 'roamwright/rendering/light/screens.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const uniforms = cityUniforms(),
  screens = createScreens([{ line: [[0, 0], [14, 0]], up: [5, 13] }], { words: ['OROLO', 'Tansy'] });
const light = createScreenLight(screens, { bounds: { x0: -40, x1: 60, z0: -40, z1: 60 }, uniforms });
onFrame(seconds => {
  screens.update(seconds);
  light.update(renderer);
});
```

**Gives back:** `update`, once a frame, reckons it as the screens are now, one of its heights after the other; all at once the first time, and where it is told `whole`. **Ends:** `dispose()`.

## The lights of a town far off at night

`createLightPoints` of `rendering/light/light-points.js` ([Groups and places](place.md)). Lamps and windows seen from afar as points of light with a soft halo: a whole town at night in one draw.

```js
import * as THREE from 'three';
import { createLightPoints } from 'roamwright/rendering/light/light-points.js';

const lights = createLightPoints({
  ...{ positions: new Float32Array([0, 4, -200, 12, 6, -210]), color: new THREE.Color(1, 0.6, 0.3), intensity: { value: 1 } },
  ...{ pointScale: { value: 700 }, emitterDiameter: 0.2, haloDiameter: 2 },
});
scene.add(lights);
```

**Gives back:** The points, to add to the scene.

## The same picture lit the short way on a phone

`createLeanLit` of `rendering/light/lean-lit.js` ([Matter and motion](matter.md)). A lean lit program for the near surfaces of a performance-aimed preset (a phone's): the sun with a cheap shadow, the sky's hemisphere and ambient light, an optional analytic sky and ground environment, dimmable point and spot lights, and the material's own colour and emissive stages, drawn without the physical material's specular, image-based light, normal perturbation and multi-tap shadow filtering.

```js
import * as THREE from 'three';
import { createLeanLit } from 'roamwright/rendering/light/lean-lit.js';

const lean = createLeanLit(),
  wall = lean.adopt(new THREE.MeshStandardMaterial());
lean.set(true, [scene]);
```

**Gives back:** `adopt` wraps a material's patch and program key (once; a material with no physical lighting is drawn as before), with the material's own sky light (`irradiance`, see `leanLightBlock`), which its program key must already part, and what it is (`role`: a name of the world's choice; `surface-material.js` gives `figure`, `leaf` and `built`); `set` turns the switch and marks every adopted material and every material drawn under `roots` for a new program. With it come the parts the lean program is to have (those not named are as the switch was made) and the roles that keep their own program all the same (`own`: people and cloth, say). It says whether anything changed; `enabled` reads the switch; `key` is the suffix the lean programs' keys carry now.

## The texture of a soft round light

`createLightPoolTexture` of `rendering/light/light-pool-texture.js` ([Matter and motion](matter.md)). The picture of a soft round light: white, and clearer from its middle out to its edge. For a pool of lamplight on the ground, a glow in the air, or whatever else is brightest in the middle.

```js
import { createLightPoolTexture } from 'roamwright/rendering/light/light-pool-texture.js';

const map = createLightPoolTexture({ size: 128, falloff: [[0, 1], [0.3, 0.2], [1, 0]] });
```

## The traffic lights of a town, lit

`createSignalLamps` of `rendering/light/signal-lamps.js` ([Groups and places](place.md)). The lit lenses of a town's traffic lights, all in one draw: of each head the lens that shows what its street may do now.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { createSignals } from 'roamwright/motion/towns/signal-phases.js';
import { createSignalLamps } from 'roamwright/rendering/light/signal-lamps.js';

const { plan, fittings } = planQuarter({ seed: 7 }),
  lamps = createSignalLamps({ items: fittings.items, signals: createSignals(plan) });
scene.add(lamps.mesh);
lamps.update(seconds); // each frame
```

**Gives back:** `update`, once a frame, changes the lenses that have to. **Ends:** `dispose()`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Inner parts that several share

- `rendering/light/screen-cast-sheet.js`: How the sheet is divided on which those are who are filmed for screens (`screen-cast.js`), as both who films and who draws the screens know it.
