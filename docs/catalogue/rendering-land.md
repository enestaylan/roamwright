---
title: rendering/land
---

# rendering/land

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/land/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A cliff of bedded rock, with dust, lichen and snow on it

`createStrataMaterial` of `rendering/land/strata-material.js` ([Matter and motion](matter.md)). The look of bedded rock: beds of different stone, dust, crust, lichen and snow.

```js
import { createStrataMaterial } from 'roamwright/rendering/land/strata-material.js';

const palette = {
    ...{ dark: [0.12, 0.08, 0.06], light: [0.42, 0.32, 0.22], iron: [0.3, 0.12, 0.06], shale: [0.1, 0.09, 0.09] },
    ...{ dust: [0.45, 0.36, 0.25], lichen: [0.2, 0.2, 0.12], crust: [0.5, 0.45, 0.38], snow: [0.85, 0.88, 0.92] },
  },
  { material, depth } = createStrataMaterial({ texture: rock, palette });
```

**Gives back:** `material`, `depth`.

**Made of:**

- `rendering/land/strata-far-beds.js`: Bedded rock beyond the reach of its real geometry.

## A crag or a harbour's rock in the same beds as the land's cliffs

`createStrataRock` of `rendering/land/strata-rock.js` ([Parts](part.md)). Bedded rock of any shape (a crag, a harbour's cleft, the foot of a sea wall) drawn as the land's own cliffs are: each corner is given its bed by its height, in beds of every thickness that dip, wander a little along the rock and have slipped at faults, some hard and some split in thin laminae, and how far it stands out of the water at its foot, where it is wet and dark.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createStrataRock } from 'roamwright/rendering/land/strata-rock.js';

const palette = {
    ...{ dark: [0.12, 0.08, 0.06], light: [0.42, 0.32, 0.22], iron: [0.3, 0.12, 0.06], shale: [0.1, 0.09, 0.09] },
    ...{ dust: [0.45, 0.36, 0.25], lichen: [0.2, 0.2, 0.12], crust: [0.5, 0.45, 0.38], snow: [0.85, 0.88, 0.92] },
  },
  crag = new GeometryBuilder(),
  rockMesh = createStrataRock({ noise: createNoise(4).vnoise, texture, palette });
crag.box(0, 6, 0, 20, 14, 12, [0.4, 0.4, 0.4]);
scene.add(rockMesh(crag.parts(), { water: 0.5 }));
```

**Gives back:** Makes the mesh of a builder's parts: `water` is the level at its foot, metres; `shade`, the share of the palette's lightness it takes (1), a material to each.

## A drawn shadow, a burn, a dark opening, or a line drawn in the sand or on a wall while somebody watches

`createLaidShapes` of `rendering/land/laid-marks.js` ([Parts](part.md)). Marks laid on the ground or on a wall while a scene is shown: flat shapes one can see through (a shadow drawn by hand, a burn, the dark of an opening), and lines that are drawn before one's eyes (a finger in the sand, a dagger on a wall, chalk on a floor).

```js
import { createDrawnLine, createLaidShapes } from 'roamwright/rendering/land/laid-marks.js';

scene.add(createLaidShapes([[[0, 0], [0.4, -0.1], [0.5, 0.2], [0.1, 0.1]]], { color: 0x140e10, opacity: 0.55, up: 0.012 }));
const hull = [[-0.2, 0, 0], [0, 0, 0.1], [0.2, 0, 0]], mast = [[0, 0, 0.1], [0, 0, -0.2]];
const { mesh, drawStrokes } = createDrawnLine([hull, mast], { thick: 0.02, color: 0x77603f, ridge: { color: 0xd9c39a } });
scene.add(mesh);
drawStrokes(1.5); // the hull, and half of the mast
```

**Gives back:** Seen from both sides, unlit; it hides nothing behind it and casts no shadow.

## A flood that comes up over ramps and banks, a causeway a tide covers

`createPosedEarth` of `rendering/land/posed-earth.js` ([Parts](part.md)). Forms of heaped earth that a rising water takes: ramps, a road's bank, ridges, each laid once from its rows and set for any level of the water, with the decks filed from them. A form is settled into the land as the water nears and dives into it at the water's edge (geometry/land/earth-drowning.js).

```js
import { MeshBasicMaterial, Group } from 'three';
import { rampRows } from 'roamwright/geometry/land/earth-rows.js';
import { createPosedEarth } from 'roamwright/rendering/land/posed-earth.js';

const ground = x => Math.max(0, 8 - x * 0.2), group = new Group(), earth = createPosedEarth(ground);
earth.take('ramp', [rampRows({ from: [0, 0], to: [40, 0], wide: [8, 14], level: [8.2, 0], ground })], () => [0.5, 0.4, 0.3]);
earth.mesh({ ramp: new MeshBasicMaterial({ vertexColors: true }) }, group);
earth.at(3); // the water stands three metres high
```

**Gives back:** `take`, `mesh`, `ridges`, `at`.

## A floor of mosaic in panels, each with its own picture, without end or for a hall; a picture of my own laid in small stones; a hole broken in a floor

`createMosaicFloor` of `rendering/land/mosaic-floor.js` ([Parts](part.md)). A floor of mosaic that runs to the horizon: square panels of small coloured stones, each with a picture of its own inside a border, set in dark grout. The panels are drawn once on a sheet, and the card picks one of them for each place of the floor, so none repeats beside itself. One panel can be a picture of your own, laid in the same stones; and holes can open in the floor, which is an inch thick over nothing.

```js
import { Scene } from 'three';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createFloorHole, createMosaicFloor } from 'roamwright/rendering/land/mosaic-floor.js';

const random = mulberry32(7),
  { fbm } = createNoise(createHash(7)),
  sheet = { random, noise: fbm, palettes: [['#8a3a2a', '#c8a060', '#2a3a5a', '#d8d0b8']], panels: 2 };
new Scene().add(createMosaicFloor({ ...sheet, panel: 8, reach: 400 }), createFloorHole(random));
```

## A ground's material built up in layers of your own GLSL

`createLandMaterial` of `rendering/land/land-material.js` ([Matter and motion](matter.md)). A land's ground material: one standard material whose program a world builds up in layers, each laid in at a named hook of Three's shaders, so the ground reads the maps its sheets were baked into (`geometry/land/land.js`) and draws a world's own covers, rock, towns and weather. The engine assembles the program; every layer's GLSL and every uniform is the world's.

```js
import { createLandMaterial } from 'roamwright/rendering/land/land-material.js';

const ground = createLandMaterial({
  parameters: { roughness: 1 },
  fragment: { '#include <color_fragment>': 'diffuseColor.rgb *= 0.9;' },
  cacheKey: 'meadow',
});
```

## A land out to the horizon in one draw

`paintedLand` of `rendering/land/painted-land.js` ([Parts](part.md)). Draws a land many kilometres wide from one picture that is finest in its middle (`landCoverPicture`): near by with grain and small ribs of its own, its water shining, its streets glowing at night; and the hills of its horizon, each line of them paler than the one before it.

```js
import { ringLand } from 'roamwright/geometry/land/ring-land.js';
import { paintedLand } from 'roamwright/rendering/land/painted-land.js';

const land = ringLand({ hole: { x0: -600, z0: -600, x1: 600, z1: 600 }, reach: 9000, heightAt: () => 0 }),
  dots = new Uint8Array(4 * 64 * 64).fill(200), // red, green, blue and lamplight; `landCoverPicture` paints a real one
  uniforms = { uNight: { value: 0 }, uShown: { value: 1 } };
worldGroup.add(paintedLand({ ...land, dots, size: 64, sheet: [900, Math.log(11), 0, 0], uniforms }).mesh);
```

**Gives back:** `sending` is the work of bringing the picture to the card band by band, for `overFrames`: 2048 dots a side hold a frame for 30 ms where the draw that first shows them has to send them. **Ends:** `dispose()`.

## A land seen from above without the pattern of a repeated tile

`panelAtlasGLSL` of `rendering/land/landscape-grain.js` ([Matter and motion](matter.md)). Ground textures without the pattern a repeat leaves when a land is seen from above.

```js
import { panelAtlasGLSL } from 'roamwright/rendering/land/landscape-grain.js';

material.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', panelAtlasGLSL(4));
};
```

**Gives back:** Fragment replacement for Three's map chunk.

## A land that goes on past the edge of its map, and does not end in streaks

`outerCountryGLSL` of `rendering/land/sheet-edge.js` ([Matter and motion](matter.md)). The ground past the edge of a land's sheet, as steps of the ground's shader. A map read past its edge repeats its last texel to the horizon, as streaks; these blur it, let its tones wander aside, and give the ground over to the look the land has along its edge, to a belt of dunes, or to its beach where the edge is a shore.

```js
import { outerCountryGLSL } from 'roamwright/rendering/land/sheet-edge.js';

const step = outerCountryGLSL({ farmsTo: [26, 48], woodsTo: [90, 170], hasIce: false });
```

**Gives back:** The step's GLSL.

## A land's ground read from its sheet: desert or green country with towns, tels, fields, rock, a shore and what lies past its edge

`createSheetGround` of `rendering/land/sheet-ground.js` ([Parts](part.md)). The ground of a land read from its sheet's maps, in one material: sand, scrub, cracked hardpan, salt crust, irrigated fields, towns laid out street by street, tels in their layers, bare rock and scree, the sea's shore and bed, dust and the wet after rain, and past the sheet's edge the look of its border, a belt of dunes, or a wild country running on to the haze.

```js
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createGroundLight } from 'roamwright/rendering/land/ground-light.js';
import { createSheetGround } from 'roamwright/rendering/land/sheet-ground.js';

const { uniforms, shadowGLSL } = createCloudField(),
  ground = createSheetGround({
    slots: 1,
    shared: { uTime: { value: 0 }, uNight: { value: 0 }, uDamp: { value: 0 }, uDust: { value: 0 }, uHorizonLight: { value: [0, 1, 0, 0] } },
    light: createGroundLight({ uniforms: { uGroundLift: { value: 0.2 } } }),
    clouds: { uniforms, shadeGLSL: shadowGLSL },
    seaBed: { tone: [0.18, 0.27, 0.22], beach: [0.73, 0.62, 0.41], weed: [0.12, 0.16, 0.1] },
  }),
  own = ground.uniformsOf({ x0: 0, z0: 0, spacing: 4, stride: 257, rows: 257 }, { waterLevel: 0, wind: [1, 0] }),
  desert = ground.material(own, { key: 'desert' });
// ground.fill(own, sheet), once the sheet is baked
```

**Gives back:** - `streets`, the atlas of its towns (`createStreetAtlas`); - `uniformsOf(sheet, { waterLevel, wind, dunes, isInner, fields })`, a sheet's own uniforms: the sea's level, the wind's direction `[x, z]`, a belt of `dunes` past its western edge (`{ z, within: [inner, outer], tone }`, `tone` in sRGB bytes), whether it lies past another sheet's edge and takes the outer land's look along its rims, and the fields' uniforms; - `material(uniforms, look)`, the material of a sheet or of a mesh laid on it: `key` (a different one for every look), `grain` (the soil's texture), `laid` (a name of ``tones` (`SHEET_TONES`), `flags` (`FLAGSTONES`), `wet`, how much darker the sea leaves its strand (0.5), `beddedStone`, `snowy`, `openPlain`, `beach` and `country` (`{ glsl, step, uniforms, drawWith ``); - `fill(uniforms, sheet)`, which packs a baked sheet into its maps once, and returns whether it did; - `readBorder(sheet, options)`, which gives the country past the edge the look of the land's border (`borderLook`).

**Made of:**

- `rendering/land/talus.js`: The look of broken stone on the ground's material, where no stones are laid.

## A map baked over a stretch of ground, for its shader to read

`bakeGroundMask` of `rendering/land/ground-maps.js` ([Matter and motion](matter.md)). Maps a land's ground is drawn from, baked over a stretch of it: a mask of what is paved, the distance to the nearest of many lanes, any number a shader asks for at a place. A map is given with its rectangle, the vector (x, z, 1 / width, 1 / depth) by which a shader finds its place on it: `(vWP.xz - rect.xy) * rect.zw`, 0 to 1 within.

```js
import { bakeGroundMask } from 'roamwright/rendering/land/ground-maps.js';

// a round court of paving, forty metres across, fading over its last two metres
const paved = bakeGroundMask({ x: -25, z: -25, width: 50, depth: 50, step: 0.5 }, (x, z) => (20 - Math.hypot(x, z)) / 2);
```

**Gives back:** The map and its rectangle.

## A meadow, a steppe, a lawn or waste ground with paths trodden over it, near by and from the air

`createNaturalGround` of `rendering/land/natural-ground.js` ([Matter and motion](matter.md)). Natural ground, drawn: turf, dry grass, bare earth, stones and trodden paths that meet softly, rock where it is too steep for earth to lie, sand by a sea, and all of it dark in the rain. What lies where is data (`createNaturalCover`); it is laid by the place in the world, so any mesh takes the material, and one that carries colours is tinted by them.

```js
import { createNaturalGround } from 'roamwright/rendering/land/natural-ground.js';

const { material, paint } = createNaturalGround({
  country: 'meadow',
  span: 300, // metres of it that are painted finely
  ways: [{ line: [[-60, 0], [0, 8], [60, 2]] }],
});
await paint(); // in a worker, if it is given some
```

**Gives back:** `paint` lays the map, with more `areas` over the others where a world has since built or trodden; `cover()` is what now lies there (`createNaturalCover`). **Ends:** `dispose()`.

## A patch of rock, rubble or ash, or a few boulders, put down on any ground for as long as they are shown

`layOnGround` of `rendering/land/laid-on-ground.js` ([Parts](part.md)). Things that lie on the ground wherever they are shown, for a film or a play that puts them down where the land has none: beds of rock, rubble or ash whose every vertex follows the ground, and stones each set at the ground's height under it.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { groundBed } from 'roamwright/geometry/land/ground-bed.js';
import { layOnGround } from 'roamwright/rendering/land/laid-on-ground.js';

const ash = groundBed({ rings: 5, sides: 20, reach: [3, 3], random: mulberry32(2), rise: () => 0.03, tint: () => [0.1, 0.1, 0.1] }),
  prop = layOnGround([ash], { material, groundAt });
prop.position.set(12, groundAt(12, 4), 4);
prop.userData.tick();
```

## A patch of trodden earth, mud or a stain laid over the ground

`createGroundDrape` of `rendering/land/ground-drape.js` ([Parts](part.md)). Draped ground-patch material and mesh binder: compiles the procedural surface shader for trodden earth (scuffs, hoof/foot prints, wandering wheel ruts, flat dung), dried cracked clay plates, pooled stains and forest-floor leaf/needle litter, and meshes gathered patches together with instanced loose stones and droppings.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createGroundDrape } from 'roamwright/rendering/land/ground-drape.js';

const { drape, groundPatches } = createGroundDrape();
const patches = groundPatches();
await drape(patches, { x0: 0, z0: 0, Y: groundAt }, mulberry32(23), 0, 6, 8, 5, [0.42, 0.36, 0.28]); // its middle, its breadth and depth, its colour
patches.mesh(scene);
```

**Gives back:** `groundPatches`, `drape`, `drapeShaped`, `patchSurface`, `pebbleGeometry`.

## A river's gorge with walls of rock, drifting ice and a bridge from rim to rim

`raiseGorge` of `rendering/land/gorge-works.js` ([Groups and places](place.md)). What a land's cells are too broad to draw of a river's gorge: a rock face on each of its walls from under the water to the rim, ice floes that ride its water, and one great stone arch for each road that crosses it.

```js
import { Group, MeshStandardMaterial } from 'three';
import { raiseGorge } from 'roamwright/rendering/land/gorge-works.js';

const river = { line: [[0, -200], [0, -100], [0, 0], [0, 100]], width: 14, mouthT: 1, level: () => 2, gorge: { walls: 9 }, bridges: ['ford'] },
  { walls, arches, decks } = raiseGorge(river, {
    group: new Group(),
    ground: (x, z) => (Math.abs(x) < 8 ? 0 : 24 + 0.01 * z),
    riverLevel: () => 2,
    seaLevel: 0,
    places: { ford: { x: 60, z: -50 } },
    roads: [{ pts: [[-60, -50], [0, -50], [60, -50]] }],
    materials: { rock: new MeshStandardMaterial(), ice: new MeshStandardMaterial(), stone: new MeshStandardMaterial() },
  });
```

**Gives back:** Each arch as `{ x, z, dx, dz, len, hw }`, and the floors one walks on.

## A rock, a boulder or a cave of my own shape in the same layered stone as the cliffs

`createBeddedMesh` of `rendering/land/bedded-mesh.js` ([Parts](part.md)). A rock of any shape drawn in layered stone, as `createStrataMaterial` draws a land's cliffs: each of its corners is told which bed it is in by its place, so that a ledge, a boulder as large as a house or the skin of a cave shows the same beds as the face behind it.

```js
import * as THREE from 'three';
import { createBeddedMesh } from 'roamwright/rendering/land/bedded-mesh.js';
import { createStrataMaterial } from 'roamwright/rendering/land/strata-material.js';

const strata = createStrataMaterial({ texture: rock, palette }),
  boulder = new THREE.IcosahedronGeometry(6, 4);
scene.add(createBeddedMesh(boulder, strata, (x, y, z) => ({ bed: 0.45 * (y + 0.05 * x), tone: 0.5, clear: (y + 6) / 3 })));
```

## A rutted cart track or a foot trail over the ground

`createCartTrackMaterial` of `rendering/land/cart-track.js` ([Matter and motion](matter.md)). A rutted cart track: packed earth with a wandering edge, two wheel ruts that drift across the way as a pair, grass on the crown between them, and puddles lying in the ruts after rain. And a foot trail worn by feet and hooves: no ruts, a packed line where the feet fall, edges broken by tufts of grass.

```js
import { createCartTrackMaterial, createFootTrailMaterial } from 'roamwright/rendering/land/cart-track.js';

const track = createCartTrackMaterial({ grit: texture }), // for a ribbon with `road` and `verge` to each point
  trail = createFootTrailMaterial({ grit: texture });
```

## A square, a pavement or a yard that is used: leaves, gum, scraps and stains on its paving

`createStrewnPaving` of `rendering/land/strewn-paving.js` ([Wholes](whole.md)). Draws what lies on paving people use (`strewPaving`): leaves, gum, cigarette ends and scraps as they lie, stains as films that darken the stone under them.

```js
import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';

const strewn = createStrewnPaving({ groundAt: () => 0, leaves: [{ x: 0, z: 0, reach: 4, count: 150 }] });
scene.add(strewn.group);
createStrewnPaving({ groundAt: () => 0, weeds: [{ line: [[-900, 9], [900, 9]], each: 0.3 }], square: 50, seenTo: 90 }); // along a whole road
```

**Gives back:** `count` is how many things lie there. **Ends:** `dispose()`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## A street that climbs a hill in steps

`laySteppedStreets` of `rendering/land/stepped-streets.js` ([Groups and places](place.md)). Streets that climb in steps, laid over the land: the paving of their treads and the stones at their edges, two draws a street, and how high one stands there.

```js
import * as THREE from 'three';
import { laySteppedStreets } from 'roamwright/rendering/land/stepped-streets.js';
import { createStreetSurfaces } from 'roamwright/rendering/land/street-surfaces.js';

const earth = createStreetSurfaces().earth;
const streets = [{ line: [[-20, 0], [20, 0]], width: 4, riser: 0.16, surface: earth }];
const heightAt = laySteppedStreets({ streets, parent: scene, ground: (x, z) => 0.1 * x, size: 100, stone: new THREE.Color(0x958b7a) });
```

**Gives back:** How high one stands: on a tread, or on the land.

## A town's paving of small stones, with footways along the houses

`avenueUniforms` of `rendering/land/street-setts.js` ([Matter and motion](matter.md)). The paving of a town laid on a land's own ground, as steps of the ground's shader: setts laid by hand in swaying courses, flagged footways along the house fronts of its broad avenues with a gutter at their edge, the ruts of the carts, stretches dug up and relaid, courtyards of beaten earth, straw round the stalls; and gardens with turf and gravel walks. Near by each stone is told from the next; further off they go over into their mean, so nothing shimmers.

```js
import { avenueUniforms, streetSettsGLSL } from 'roamwright/rendering/land/street-setts.js';

const uniforms = avenueUniforms({ along: [[0, -40, 40]] });
const paving = streetSettsGLSL();
```

**Gives back:** The uniforms `uAvenues`, `uCrossings` and `uCrossingsLean`.

## A whole land's ground: turf, rock, fields, trails, a paved town, a camp, a lake's shore, and the plain past its border

`createSettledGround` of `rendering/land/settled-ground.js` ([Parts](part.md)). The ground of a settled country in one material: turf and scree in the colours its mesh carries, bare rock on its steeps, farmland, dry washes and herds' trails, a paved town with its gardens and lamps, a camp, the shore and the bottom of a lake, and the same plain running on past the border to the haze. Every part but the grain and the cover is laid only where a world gives it.

```js
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createGroundLight } from 'roamwright/rendering/land/ground-light.js';
import { groundMap } from 'roamwright/rendering/land/ground-maps.js';
import { createSettledGround } from 'roamwright/rendering/land/settled-ground.js';

const { uniforms, packedShadowGLSL } = createCloudField(),
  ground = createSettledGround({
    size: 2000,
    grain: groundMap(new Uint8Array(4).fill(180), 1, 1),
    cover: { map: groundMap(new Uint8Array(4), 1, 1), points: 1 },
    weather: { uniforms: { ...uniforms, uTime: { value: 0 }, uDamp: { value: 0 } }, shadeGLSL: packedShadowGLSL },
    light: createGroundLight({ uniforms: { uGroundLift: { value: 0.2 } } }),
    horizonLight: { value: [0, 0, 0, 1] },
  });
// ground.materialFor() for a mesh with `color`, `uv`, `aHorizon0` and `aHorizon1` attributes
```

**Gives back:** The ground's plain material; `bed`, for the bottom of a lake; `materialFor({ fields, trails, camp })`, the material of a piece that reaches those parts; `past()`, the materials of the plain past the border, near and far; and `patch(step, key)`, which adds a step to the shader of the ground and of all its variants (`patchLandMaterial`).

## A wide ground whose texture does not repeat before the eye

`groundGrainGLSL` of `rendering/land/ground-grain.js` ([Matter and motion](matter.md)). The grain of a wide ground, as the first step of its shader's colour: one texture of soil read at three scales and on two lattices turned against it, so that its repeat never shows, neither underfoot nor from the air. It leaves `d1`, `d2` and `d3` (the fine, middle and broad grain), `dryness` (how parched the reach is) and `turned` for the steps after it, and `uvDx`, `uvDy`, `groundX` and `groundY`, how far the texture and the ground run across a pixel, taken before any branch so that a reading left out leaves the others' filtering exact.

```js
import { groundGrainGLSL } from 'roamwright/rendering/land/ground-grain.js';

const step = groundGrainGLSL({ half: 450 }); // for a land 900 metres wide
```

**Gives back:** The step's GLSL, for the start of a `map_fragment` layer.

## Basalt columns with joints, lichen and wet runs

`columnRockMaterial` of `rendering/land/column-rock-material.js` ([Matter and motion](matter.md)). The look of columnar basalt and its broken stone near by: grain and grit, the joints across its columns and between them, wet runs down its walls, rain standing on its floors, lichen, and frost at night. For the faces of `geometry/land/column-rock.js`.

```js
import * as THREE from 'three';
import { columnRockMaterial } from 'roamwright/rendering/land/column-rock-material.js';

const basalt = columnRockMaterial({ texture });
scene.add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 8, 6), basalt));
```

## Cliffs of layered rock over a whole land, with overhangs and ledges

`createStrataCliffs` of `rendering/land/strata-cliffs.js` ([Groups and places](place.md)). Cliffs of bedded rock over a whole land, tile by tile, finer near the eye.

```js
import * as THREE from 'three';
import { createStrataField } from 'roamwright/geometry/land/strata-field.js';
import { createStrataTiles } from 'roamwright/geometry/land/strata-tiles.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createStrataCliffs } from 'roamwright/rendering/land/strata-cliffs.js';

const [cells, spacing] = [32, 4];
const field = createStrataField({ seed: 11, cells, spacing });
const cliffs = createStrataCliffs({
  ...{ field, tiles: createStrataTiles({ size: cells * spacing, ...field }), half: (cells * spacing) / 2, terrain: groundAt, camera, parent: scene },
  heights: { data: new Float32Array((cells + 1) ** 2), side: cells, spacing }, // the land's own ground
  material: () => ({ material, depth: new THREE.MeshDepthMaterial() }),
});
```

**Gives back:** `begin()`: shapes the rock and begins the coarse level of every tile, as soon as the ground is coloured; `planned()`: the promise of the plan; `build()`: the promise of the coarse level's meshes, begun once the plan stands; `update()`: each frame's choice of levels and slice of building; `busy()`: whether a box is being built; `ground(x, z)`: the rock's surface where a cliff stands proud of the terrain, else the terrain's height.

## Cobbles, field stones or a rutted earth track for a village's roads

`createStreetSurfaces` of `rendering/land/street-surfaces.js` ([Matter and motion](matter.md)). What the streets of a small place are made of: cobbles in rows, stones as they were found, trodden earth, and earth with the ruts of carts in it, for ribbons laid over the ground (`layRoads`).

```js
import { createStreetSurfaces } from 'roamwright/rendering/land/street-surfaces.js';

const { cobbles, earth } = createStreetSurfaces(); // each its material and its tone
```

**Gives back:** Each surface's material, with the colour of the soil it lies on, and the colour of the grass beside a street; `ruts` is made when it is first asked for.

## Earth roads and foot trails that follow the ground from place to place

`layRoads` of `rendering/land/road-ribbons.js` ([Groups and places](place.md)). Earth roads and foot trails as strips laid over the ground.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { layRoads } from 'roamwright/rendering/land/road-ribbons.js';

const road = { w: 4, pts: [[-30, 0], [0, 5], [30, -4]] };
const [mesh] = layRoads({
  ...{ roads: [road], parent: scene, ground: groundAt, material: () => material },
  ...{ soil: () => ({ r: 0.3, g: 0.24, b: 0.17 }), verge: () => ({ r: 0.2, g: 0.25, b: 0.1 }) },
});
```

**Gives back:** The roads' meshes, in the order of the roads.

## Fallen stones and blocks at the foot of a cliff

`meshTalusStones` of `rendering/land/strata-talus.js` ([Groups and places](place.md)). The broken stone at the foot of a cliff, copied from a few shapes.

```js
import * as THREE from 'three';
import { planTalusStones } from 'roamwright/geometry/land/strata-talus.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { meshTalusStones } from 'roamwright/rendering/land/strata-talus.js';

const stone = new THREE.DodecahedronGeometry(1),
  shapes = { stone: [stone, stone], block: [stone, stone] }; // each near and far
const cover = new Uint8Array(33 * 33).fill(200); // how deep the fan lies at each point of the land's grid
const plan = planTalusStones({ size: 64, grid: { x0: -32, z0: -32, spacing: 2, stride: 33 }, cover, ground: groundAt, random: mulberry32(3) });
meshTalusStones({ plan, shapes, material, parent: scene, cells: [], groundTint: (cell, out) => out.splice(0, 3, 120, 110, 100) });
```

## Flagstones and beaten earth in a town's streets, light under its lanterns

`nearestTownGLSL` of `rendering/land/town-streets.js` ([Matter and motion](matter.md)). The ground of towns laid out street by street, as steps of the ground's shader: flagstones in courses where a town is paved, beaten earth with its ruts in the lanes, blown sand over buried ways, pools of lantern light by night, and the trodden earth and rough setts round a town that has no plan. The plans lie side by side in one atlas, each in its own town's frame: paving in red, beaten earth in green, lantern light in blue, and alpha within the walls. A pixel looks on one plan alone, that of the town nearest its triangle.

```js
import { createStreetAtlas, nearestTownGLSL } from 'roamwright/rendering/land/town-streets.js';

const atlas = createStreetAtlas(2); // room for two towns
const step = nearestTownGLSL(2);
```

**Gives back:** The step's GLSL.

## Footprints, scorched and bloodied earth

`createGroundMarks` of `rendering/land/ground-marks.js` ([Parts](part.md)). What feet and blows leave on the ground: prints, scorched and bloodied earth, thrown stones, all faded after a while.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createGroundMarks } from 'roamwright/rendering/land/ground-marks.js';

const marks = createGroundMarks({
  parent: scene,
  ground: () => 0,
  groundColor: () => [0.3, 0.26, 0.2],
  noise: createNoise(7).tfbm,
});
marks.build();
marks.addMark('fire', 0, 0, 0, 2);
```

## Furrows, young rows and ripe corn on the ground without a blade of geometry

`fieldSurfaceGLSL` of `rendering/land/field-surface.js` ([Matter and motion](matter.md)). The surface of worked land in the ground's shader: furrows, young rows, ripe corn, mown and grazed grass, drawn on the ground as colour and relief without a blade of geometry.

```js
import { fieldSurfaceGLSL } from 'roamwright/rendering/land/field-surface.js';

const glsl = fieldSurfaceGLSL({
  read: 'vec2 plan = vWP.xz; vec4 lot = texture2D(uLots, plan / 512.0);',
  ...{ dirt: ['vec3(.05,.03,.02)', 'vec3(.12,.08,.05)'], straw: ['vec3(.3,.22,.08)', 'vec3(.5,.38,.16)'] },
  ...{ pasture: ['vec3(.05,.08,.02)', 'vec3(.1,.15,.05)'], standing: ['vec3(.35,.25,.08)', 'vec3(.6,.45,.18)'] },
  baked: 'vec3(1.0)',
}); // a step of a ground's fragment shader
```

**Gives back:** Fragment statements for use within their own scope.

## Ground trodden by a camp, burnt by a siege or rutted by carts

`createCampWear` of `rendering/land/camp-ground.js` ([Parts](part.md)). The ground of an army's camp before a town, and of the siege round it: grass trodden thin between the tents and worn to mud along the lanes, the narrow ways between the tents and the rings round the cookfires, a cart track with its ruts from the camp to the town, soot where fire fell on the ground, and drifted ash. The marks are laid once, baked into distance fields, and drawn as a step of the ground's shader; the shader's own noise is added to the distances, so an edge is ragged at any size.

```js
import { createCampWear } from 'roamwright/rendering/land/camp-ground.js';

const camp = createCampWear({
  town: { x: 0, z: 0, r: 60 },
  camp: { x: 0, z: 160, r: 50 },
  tents: { from: -40, every: 5, rows: [-30, -14, 14, 30, 44] },
});
camp.marks.lanes[0].set(0, -40, 0, 40); // from (x, z) to (x, z), about the camp's middle
camp.marks.laneWidths[0] = 1.6; // half the lane's width, metres
camp.marks.fires[0].set(-8, 6);
camp.bake(); // once every mark is laid
// createSettledGround({ ..., camp }) draws it
```

**Gives back:** `marks`, to lay before the bake: `lanes` (from x, z to x, z about the camp's middle) with `laneWidths` (half widths, 0 for none), `fires` (x, z about it), `track` (the cart track, from x, z to x, z on the land) and `scars` (x, z, radius on the land, radius 0 for none); what its shader reads, declares and does; `reaches(x0, z0, x1, z1)`, whether it shows on a piece of ground; and `bake()`.

## Herd trails and dry stream beds drawn on a ground finer than its mesh

`createTrailMarks` of `rendering/land/land-trail-surface.js` ([Parts](part.md)). Dry stream beds and the trails herds tread, drawn on the ground's material from a small baked map.

```js
import { createTrailMarks } from 'roamwright/rendering/land/land-trail-surface.js';

const marks = createTrailMarks({ bounds: { x0: 0, z0: 0, x1: 600, z1: 400 } });
```

**Gives back:** `uniforms`, `reaches`, `bake`, `glsl`.

## How high whatever stands at a place reaches, read off the graphics card

`createHeightProbe` of `rendering/land/height-probe.js` ([Parts](part.md)). Asks the graphics card how high the ground, or whatever stands on it, is under a square of the world, for things no height function knows.

```js
import { createHeightProbe } from 'roamwright/rendering/land/height-probe.js';

const probe = createHeightProbe(renderer, scene, { layer: 9, size: 32, above: 110, below: 10 }),
  top = await probe.measure(0, 0, 0, 12);
```

## Low bushes over a whole landscape seen from the air

`landscapeCover` of `rendering/land/landscape-cover.js` ([Groups and places](place.md)). Low growth over a whole landscape in one draw, for a land seen from the air or as a model.

```js
import * as THREE from 'three';
import { landscapeCover } from 'roamwright/rendering/land/landscape-cover.js';

const hills = new THREE.PlaneGeometry(200, 200, 8, 8).rotateX(-Math.PI / 2);
const bushes = landscapeCover(hills, new THREE.SphereGeometry(), material, { centerX: 0, centerZ: 0, count: 40, radius: 2 });
```

**Gives back:** Static cover, or null for an empty area.

## No grass where a camp's floor or a road has been laid

`createLaidFloors` of `rendering/land/laid-floors.js` ([Parts](part.md)). The floors laid over a land: where trodden earth, a dried pan or a camp's ground lies, and whether it is there to be seen, so that what grows on the land keeps off it. A set lays its own floor as it is raised and takes it away with it; nothing that grows need be told how wide a set is.

```js
import { createLaidFloors } from 'roamwright/rendering/land/laid-floors.js';

const floors = createLaidFloors(); // give it to `createGroundDrape` as `floors`
floors.sync(); // each frame
const isBare = floors.covers(12, -4, 0.5); // no tuft is to stand here
```

**Gives back:** - `lay(mesh, floors)`: `mesh` holds these floors, flat numbers four to a floor: its middle's x and z and its radii along them, in world metres. They count while it is shown, and are let go of with it. - `covers(x, z, pick)`: whether a floor lies at (x, z), thinning in from its rim by `pick`, the asker's own number in [0, 1). - `sync()`: called each frame by whoever asks, looks now and then which floors have come and gone. - `watch(changed)`: `changed(x0, z0, x1, z1)` is called for the box of floors that came or went; returns how to stop it.

## Old blue ice with cracks inside it and snow on top

`createIceSheetTexture` of `rendering/land/ice-material.js` ([Matter and motion](matter.md)). Procedural weathered glacial ice material (`MeshStandardMaterial` patched via `onBeforeCompile`): refracted internal crack layers, milky cloud, surface rime, dirt/stain vertex-colour channels, derivative micro-relief cups, internal blue-cyan glow, optional height-based mist fade, and a transparent clear-ice variant.

```js
import * as THREE from 'three';
import { createIceMaterial, createIceSheetTexture } from 'roamwright/rendering/land/ice-material.js';

const ice = createIceMaterial({ sheet: createIceSheetTexture({ size: 64 }) });
scene.add(new THREE.Mesh(new THREE.IcosahedronGeometry(3, 4), ice));
```

## Open country in one mesh: turf, bare ground and rock, near by and from the air

`createCountryGroundMaterial` of `rendering/land/country-ground-material.js` ([Matter and motion](matter.md)). The ground of a stretch of open country, one mesh in its vertices' colours: grain and grit underfoot, plants where it is green, bare rock where it is too steep for earth to lie, and the clouds' shadows over all of it.

```js
import { DataTexture } from 'three';
import { createCloudField } from 'roamwright/rendering/sky/cloud-field.js';
import { createCountryGroundMaterial } from 'roamwright/rendering/land/country-ground-material.js';

const { uniforms, packedShadowGLSL } = createCloudField(),
  grain = new DataTexture(new Uint8Array(4), 1, 1),
  ground = createCountryGroundMaterial({ grain, clouds: { uniforms, shadeGLSL: packedShadowGLSL } });
```

## Open ground in the colours I gave its points, with a little grain

`createOpenGroundMaterial` of `rendering/land/open-ground.js` ([Matter and motion](matter.md)). Turf, soil and rock drawn in the colours their vertices carry, with a grain of their own near by.

```js
import * as THREE from 'three';
import { createOpenGroundMaterial } from 'roamwright/rendering/land/open-ground.js';

const ground = new THREE.Mesh(geometry, createOpenGroundMaterial());
```

## Paved streets and squares: flagstones, cobbles, puddles in the rain

`createPavedGroundMaterial` of `rendering/land/paved-ground.js` ([Matter and motion](matter.md)). Procedural paved-ground shader material: stone-by-stone ringed flagstone plazas, coursed flagstone streets with central foot-wear bands, and cobblestone fills with optional beaten-earth patches and after-rain standing puddles. Sub-pixel stones, joints and crowns anti-alias smoothly via `fwidth`.

```js
import * as THREE from 'three';
import { createPavedGroundMaterial } from 'roamwright/rendering/land/paved-ground.js';

const paving = createPavedGroundMaterial({ rings: [{ x: 0, z: 0, r: 9, ring: 1.4 }], strips: [{ x0: -4, z0: -22, x1: 4, z1: 22, len: 1.2, course: 0.9, along: 'z', wear: 1.8 }], wet: 0.6 });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), paving));
```

**Shown by:** [scenes.js](../../examples/scenes.js).

## Rock that glitters: crystal, dark volcanic glass, wet stone in a cave

`createCrystalMaterial` of `rendering/land/rock-materials.js` ([Matter and motion](matter.md)). Specialized rock and mineral materials for subterranean and geological sets.

```js
import * as THREE from 'three';
import { createCrystalMaterial, createWetStoneMaterial } from 'roamwright/rendering/land/rock-materials.js';

const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), createCrystalMaterial());
const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 1), createWetStoneMaterial());
```

## Rock that shows on the steep sides of my hills

`bareRockGLSL` of `rendering/land/bare-rock.js` ([Matter and motion](matter.md)). Bare rock coming through a land's ground where it is too steep for earth to lie, as a step of the ground's shader: the rock of `terrain-rock.js` in the land's own colours, its edge with the turf wandering with the ground's grain, and thin earth and grit at its foot. The step stands in a ground's `map_fragment` layer, where `d1`, `d2` and `d3` are the fine, middle and broad grain, `gTH` is the height of the relief, `steep` how much of the place is rock, and `diffuseColor` the ground's colour.

```js
import { bareRockGLSL } from 'roamwright/rendering/land/bare-rock.js';

const step = bareRockGLSL('groundNormal', { bedded: true }); // for the ground's shader
```

**Gives back:** The step's GLSL.

## Rocks or things strewn over whatever ground a scene is shown on

`thingsOnGround` of `rendering/land/things-on-ground.js` ([Wholes](whole.md)). Things and stones strewn over ground that is not known when they are made, as a film's are that is shown on any land: rows of data, all in one draw, each thing brought to the height of the ground under it whenever the whole is moved.

```js
import { thingsOnGround } from 'roamwright/rendering/land/things-on-ground.js';

const clearing = thingsOnGround(
  [
    { thing: 'rock', at: [-5, 0, -1], turn: 0.4, made: 'wind', wide: 2.6, high: 2.3 },
    { thing: 'boulder', at: [4, 0, 2], wide: 1.4 },
  ],
  { material, groundAt },
);
clearing.position.set(120, groundAt(120, 40), 40);
clearing.userData.tick(); // each frame it is shown
```

**Gives back:** With its `userData.tick`.

## Rubble on the steep sides of a town's mound

`MOUND_FLANKS` of `rendering/land/mound-flanks.js` ([Matter and motion](matter.md)). The flanks of ground that people have heaped up, as a step of the ground's shader: rubble and packed earth on the steep ground within a town's walls, the sides of a dug ditch and its bank, and the layers of a tel, a mound of towns built one on another: mud brick in courses, the fill of fallen walls, pale ash and a dark burnt floor, each thinning out along the face, with dust washed down over them.

```js
import { MOUND_FLANKS } from 'roamwright/rendering/land/mound-flanks.js';

material.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + MOUND_FLANKS);
};
```

## Sand with the wind's ripples, dust and dry pans on a wide ground

`sheetGrainGLSL` of `rendering/land/sheet-surface.js` ([Matter and motion](matter.md)). The soil of a ground read from a land's sheet, as steps of the ground's shader: its grain at three scales, blown sand with the wind's ripples on it, dry tussocks, hardpan dried into plates, salt with its ridged crust, bare rock with its scree, and dust running over it in a storm. `sheet-ground.js` lays them in order; each reads what those before it leave.

```js
import { WIND_RIPPLES, dustVeilGLSL, sheetGrainGLSL } from 'roamwright/rendering/land/sheet-surface.js';

const steps = sheetGrainGLSL() + WIND_RIPPLES + dustVeilGLSL();
```

**Gives back:** The step's GLSL.

## Scree, grit and pebbles on a rock, seen from near by only

`createLooseStones` of `rendering/land/loose-stones.js` ([Parts](part.md)). The small stones that lie on a rock (`restStones`), drawn only as far as each is seen: a stone comes in over the last part of its reach, growing.

```js
import * as THREE from 'three';
import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
import { createLooseStones } from 'roamwright/rendering/land/loose-stones.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { grit, stones } = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(), // its small stones, by kind
  group = new THREE.Group(),
  loose = createLooseStones({ grit, stones, material }); // the rock's own material
group.add(...loose.meshes);
loose.update(camera.position); // each frame: the camera's place in the group's frame
```

**Gives back:** `solidFaces` gives the faces of those as large as `least`, laid as they lie, for the ground that is walked on.

## Slopes too steep for grass to show rock in its beds

`terrainRockGLSL` of `rendering/land/terrain-rock.js` ([Matter and motion](matter.md)). Bare rock on a land's ground, on slopes and on sheer faces.

```js
import * as THREE from 'three';
import { terrainRockGLSL } from 'roamwright/rendering/land/terrain-rock.js';

const ground = new THREE.MeshStandardMaterial();
ground.onBeforeCompile = shader => (shader.fragmentShader = terrainRockGLSL + shader.fragmentShader); // its functions, for the ground's own colour to call
```

## Small stones pressed into bare earth, seen at my feet

`groundGritGLSL` of `rendering/land/ground-grit.js` ([Matter and motion](matter.md)). What bare ground is made of, seen within a few paces: grit, and beds of small stones pressed into it.

```js
import { groundGritGLSL } from 'roamwright/rendering/land/ground-grit.js';

material.onBeforeCompile = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + groundGritGLSL);
};
```

## The country and the sea past a land's edge, as meshes

`landEdgeMesh` of `rendering/land/land-edge-meshes.js` ([Parts](part.md)). A land-edge grid (`geometry/land/land-edge.js`) drawn: the land past a land's edge, and the sea's sheet over it. The grid is plain arrays; this module makes what a mesh is drawn from, its arrays let go once they are on the card (`cardOnly`), for a mesh that never moves.

```js
import * as THREE from 'three';
import { landEdgeGrid } from 'roamwright/geometry/land/land-edge.js';
import { landEdgeMesh } from 'roamwright/rendering/land/land-edge-meshes.js';

const sheet = { x0: -1000, z0: -1000, size: 2000 },
  grid = landEdgeGrid({ sheet, groundAt: () => 12, sea: 0 }),
  beyond = landEdgeMesh(grid, new THREE.MeshStandardMaterial({ vertexColors: true }));
```

## The country round my land as the map has it, in the colours of its woods, fields and towns

`layFarLand` of `rendering/land/far-land.js` ([Groups and places](place.md)). The land round a world's own ground, out to its horizon, where its heights are known: one broad mesh in the colours of what grows there, a zone at a time (a city's trodden earth, a park, scrub with fields), sunk a little under the near ground so that the two never shimmer.

```js
import { layFarLand } from 'roamwright/rendering/land/far-land.js';

layFarLand({
  parent: worldGroup,
  heightAt: (x, z) => 20 * Math.sin(x / 700),
  size: 6000,
  near: 400,
  tones: { open: [0.27, 0.24, 0.125], grown: [0.12, 0.15, 0.065], every: 170, fields: [90, 130] },
  zones: [{ points: [[500, 500], [1500, 500], [1000, 1500]], open: [0.27, 0.22, 0.15], grown: [0.15, 0.17, 0.07], every: 55, octaves: 1 }],
});
```

**Shown by:** [istanbul-1580/ground.js](../../examples/istanbul-1580/ground.js).

## The dark mouth of a pit, a cellar or a well on ground that is not cut

`layDarkMouths` of `rendering/land/dark-mouths.js` ([Parts](part.md)). The dark of holes on ground that is not cut: a pit's mouth, a cellar whose floor fell in, a well seen from above. Each lies on the ground wherever that rises and falls under it, and is drawn over what is laid there by itself (trodden earth, a drape of sand, a stain), but never over the feet of who stands in it.

```js
import { GeometryBuilder } from 'roamwright';
import { placesOnArc } from 'roamwright/math/plane/arc-places.js';
import { layDarkMouths } from 'roamwright/rendering/land/dark-mouths.js';

const pit = placesOnArc({ count: 8, radius: 3, middle: [12, 4] }), cellar = [[0, 0], [5, 0], [5, 3], [0, 3]];
layDarkMouths(scene, [pit, cellar], { builder: new GeometryBuilder(), groundAt: (x, z) => 0.1 * Math.sin(x) });
```

## The ground that splits open and glows

`createGroundCracks` of `rendering/land/ground-cracks.js` ([Parts](part.md)). Cracks splitting the ground outward from a point, drawn by the ground's own lighting: `groundCrackGeometry` binds the arrays of `geometry/land/ground-cracks.js`; `createGroundCrackMaterial` draws each crack only as far as it has run (`front`, metres from the point) and glows hot in its gash behind the front, cooling to dark (`heat`); `createGroundCracks` assembles a mesh with its two uniform handles.

```js
import { createGroundCracks } from 'roamwright/rendering/land/ground-cracks.js';

const cracks = createGroundCracks({ parent: scene });
```

**Gives back:** `mesh`, `geometry`, `material`, `front`, `heat`, `dispose`. **Ends:** `dispose()`.

## The ground, waters and streets of a place from its map, drawn

`drawPlaceGround` of `rendering/land/place-ground.js` ([Groups and places](place.md)). The ground of a place made from map data (`openMapPlace`), drawn: the sheet in chunks that grow finer towards the eye, the country round it, its waters, and its streets.

```js
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { drawPlaceGround } from 'roamwright/rendering/land/place-ground.js';

const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
const place = await openMapPlace({ data: { heights, streets: [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }] }, seed: 7 });
const ground = drawPlaceGround(place, { parent: scene, camera, PieceBatch: createPieceBatch({ renderer, camera }) });
await ground.ready;
ground.update(seconds); // each frame
```

**Gives back:** `update`, for each frame; `ready`, when every street lies there. **Shown by:** [from-map.js](../../examples/from-map.js).

## The light of a low sun and the weather on a ground of my own

`createGroundLight` of `rendering/land/ground-light.js` ([Matter and motion](matter.md)). How a land's ground is lit, and what the weather makes of it: the sun low over it, the horizon's shadow, the sky it sees, the clouds' shadows, and the dark sheen after rain. Every ground of a world takes the same, or two of them that meet show a seam in the light.

```js
import { createGroundLight, groundWeatherGLSL } from 'roamwright/rendering/land/ground-light.js';

const lightGround = createGroundLight({
  uniforms: { uGroundLift: { value: 0.2 }, uEnvSky: { value: [0.4, 0.5, 0.6] }, uEnvGround: { value: [0.2, 0.18, 0.15] } },
});
// an `after` step of createLandMaterial, whose emissivemap_fragment layer ends with groundWeatherGLSL()
```

**Gives back:** The step.

## The plain past a land's border, or a face, a wall or a ditch of a land's own earth, as a mesh

`groundRingsMesh` of `rendering/land/ground-meshes.js` ([Parts](part.md)). Meshes of a land's own ground from plain arrays, as workers and the geometry modules make them: the rings of the plain past a land's border, and what is laid over a sheet in its own earth, a cliff's face, a wall's stump or a ditch.

```js
import { landEdgeRings } from 'roamwright/geometry/land/land-edge.js';
import { groundRingsMesh } from 'roamwright/rendering/land/ground-meshes.js';

const rings = landEdgeRings({
    half: 500,
    past: [0, 40, 100, 300, 900],
    along: 50,
    level: 12,
    colourAt: (x, z, out) => ((out[0] = 0.2), (out[1] = 0.24), (out[2] = 0.1), out),
    meanFrom: [40, 300],
    nearRings: 2,
  }),
  plain = groundRingsMesh(rings, [material, material]); // the ground near the border, and the far plain's
```

**Gives back:** The mesh, in two groups.

## To draw a floating mountain of columns

`tornRockMesh` of `rendering/land/torn-rock-mesh.js` ([Parts](part.md)). The mesh of a mountain that hangs free (`createTornRock`), of basalt columns: one, from every distance.

```js
import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
import { columnRockMaterial } from 'roamwright/rendering/land/column-rock-material.js';
import { tornRockMesh } from 'roamwright/rendering/land/torn-rock-mesh.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const rock = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(); // a mountain as TORN_ROCK has it
scene.add(tornRockMesh(rock, columnRockMaterial({ texture }))); // the grain of its stone
```

## Tufts, grit and small plants on the ground near by, drawn by the shader

`groundCoverGLSL` of `rendering/land/ground-cover.js` ([Matter and motion](matter.md)). What lies on a ground's soil within a few score metres of the eye, as steps of the ground's shader: the finest grain and its relief, tufts and grit where the land's cover map has plants, bare soil or scree, the bottom of a lake under its water, and the light of lamps. The steps stand in a `map_fragment` layer after `groundGrainGLSL` (`ground-grain.js`).

```js
import { groundCoverGLSL } from 'roamwright/rendering/land/ground-cover.js';

const step = groundCoverGLSL({ points: 512, size: 900 });
```

**Gives back:** The step's GLSL.

## Watered fields drawn on the ground, flooded, sprouting, ripe or fallow

`createIrrigatedFieldSurface` of `rendering/land/irrigated-field-surface.js` ([Parts](part.md)). The look of watered fields (flooded, sprouting, ripe, fallow) on the ground's material, parcel by parcel.

```js
import { createIrrigatedFieldSurface } from 'roamwright/rendering/land/irrigated-field-surface.js';

const surface = createIrrigatedFieldSurface({ cities: 2, worldSeed: 7 });
```

**Gives back:** `pars`: the declarations and helpers the fields need in the fragment shader's head; `fields`: the fields under a pixel, for the ground's `map_fragment`, which expects `landUv`, `slopes` (the slope map's texel), `spanX` and `spanY` (the ground the pixel spans to its right and upward, taken outside every branch), `cityAt`, the detail samples `d2` and `d3`, `fleck` and `grit`, and `gTH`; `water`: for once the normal and roughness are set, the sky in a canal's still water; `uniforms(frames, { windDrift, sky, grid, rainfed })`: the uniform values the cities' frames fill, `grid` whether the land lays fields of its own (fieldsAt's `grid`), `rainfed` whether its fields go unwatered (a grass headland where a canal would run, no basin about a tree).

## Wild country to the horizon at the price of one small map

`createWildCountryMap` of `rendering/land/wild-country-map.js` ([Groups and places](place.md)). The slow part of a wild country (`wild-country-surface.js`) drawn once into a small map on the card: how lush the ground lies, how well it suits a wood, how far it lies in a farmed reach and how its fields' lines bend. All change over tens to hundreds of metres, and are a dozen layers of noise at every pixel otherwise; the ground's shader reads them here, and what is finer from a small tile of chance, the grain. A second layer holds the country itself as it looks from far off, for the pixels as wide as a point of the map, and a third the middle of it with its points closer together.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createWildCountryMap } from 'roamwright/rendering/land/wild-country-map.js';

const country = createWildCountry({ noise: createNoise(7) }),
  tones = { lush: [62, 74, 38], dry: [122, 104, 66], floor: [44, 46, 28], strength: 0.6 },
  map = createWildCountryMap({ country, worldSeed: 7, tones, map: { centre: [0, 0], reach: 6000 } });
```

**Gives back:** `uniforms` are the ground shader's; `drawWith` has the map drawn just before `material` first is. **Ends:** `dispose()`.

## Woods, farms or ice that run on past the edge of a land's map to the haze

`createOuterCountry` of `rendering/land/outer-country.js` ([Groups and places](place.md)). The wild country that runs on past the edge of a land's sheet, for the ground of the sheet to lay over the look of its border: woods, lush and dry reaches and farms, thinning out up the heights, and an ice field over part of it where a land has one.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createOuterCountry } from 'roamwright/rendering/land/outer-country.js';

const outer = createOuterCountry({
  country: createWildCountry({ noise: { vnoise: () => 0.5, fbm: () => 0.5 } }),
  worldSeed: 7,
  tones: { lush: [72, 94, 48], dry: [146, 134, 86], floor: [46, 60, 40], canopy: [70, 92, 52], strength: 0.6 },
  map: { centre: [0, 0], reach: 4096 },
  ice: { x: 0, z: -3000, r: 1800, tone: [0.7, 0.78, 0.85] },
});
// the `country` of a sheet ground's material (createSheetGround)
```

**Gives back:** The declarations and the step for the ground's shader, and the country's slow part, drawn once (`createWildCountryMap`). **Ends:** `dispose()`.

## Woods, heath and farms on ground too far off for anything to stand on it

`wildCountryGLSL` of `rendering/land/wild-country-surface.js` ([Matter and motion](matter.md)). The country of `geometry/land/wild-country.js` as a ground shader draws it, pixel by pixel from the same numbers: the lush and the parched reaches of its ground, its woods with their crowns, and, where a land is farmed, its farms: bent fields in strips between hedges, gathered in some reaches and missing in others. For ground that has no map of its own, as past the edge of a land. Every part fades into its own mean before a pixel grows too wide for it, so nothing shimmers and nothing changes as the eye climbs. Where a pixel is as wide as a point of the country's map, the whole of it is read there, drawn already.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { wildCountryGLSL } from 'roamwright/rendering/land/wild-country-surface.js';

const country = createWildCountry({ noise: createNoise(7) }),
  tones = { lush: [62, 74, 38], dry: [122, 104, 66], floor: [44, 46, 28], strength: 0.6 },
  glsl = wildCountryGLSL({ country, worldSeed: 7, tones, map: { centre: [0, 0], reach: 6000 } });
```

**Gives back:** GLSL that declares `uniform sampler2DArray uWildMap`, `uniform sampler2D uWildGrain` and `vec3 wildCountry(vec2 at, vec3 ground, float px, float farmed)`: the ground's colour at world X and Z `at`, in linear light, `ground` its own, `px` the metres a pixel spans and `farmed` how much of its farms lies there, 0 to 1.
