---
title: rendering/towns
---

# rendering/towns

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/towns/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A city to the horizon, seen from the air: streets, cars, rivers, a park and thousands of houses

`createCityHorizon` of `rendering/towns/city-horizon.js` ([Groups and places](place.md)). A city that goes on to the horizon round the quarter one walks in: its streets on their grid, with cars, crossings and trees that read from the air, its rivers and its park where they lie, and its houses in their thousands. All of it is one ground and a few meshes, for whoever looks from a roof or flies.

```js
import { createCityHorizon } from 'roamwright/rendering/towns/city-horizon.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { planSkyline } from 'roamwright/geometry/towns/skyline.js';

const grid = { x: 0, z: 0, turn: 0.5, block: [240, 60], streets: [28, 20] },
  river = [[-1500, -6000], [-1500, 6000], [-2800, 6000], [-2800, -6000]],
  horizon = createCityHorizon({
    parent: worldGroup, glassUniforms: cityGlassUniforms(cityUniforms(), null), grid, own: [-268, 268, -300, 320], water: [river],
    houses: planSkyline({ ...grid, seed: 3, inner: 900, reach: 3600, isFree: (x, z) => x > -1450 }),
  });
horizon.update(seconds, camera.position.y); // once a frame
```

**Gives back:** `ready` once all its houses stand; `update` moves its cars, and told the height of the eye, metres, leaves out by the street what is seen from the roofs alone. **Ends:** `dispose()`.

**Made of:**

- `rendering/towns/city-horizon-shader.js`: The ground of a city out to the horizon, as a shader's text: streets and avenues on their grid with lanes, crossings, parked and driving cars and rows of trees, the yards inside the blocks, water that mirrors the sky, woods and lawns of a park, and the small roofs of the low towns on the far banks.

## A crowd of today's people, in the clothes of their city

`paintStreetPeople` of `rendering/towns/street-people.js` ([Groups and places](place.md)). The people of a town of today as one crowd: their looks (geometry/people/crowd-today.js), made on workers, the materials they are drawn with under the town's lamps, and for the few nearest the eye a head of their own (crowd-heads.js).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetPeople, paintStreetPeople } from 'roamwright/rendering/towns/street-people.js';

// `pool` are workers that do `todayJobs()`; `paintStreetPeople(pool)` had them paint skin and cloth
const { addCrowd, build } = createStreetPeople({
  ...{ uniforms: cityUniforms(), pool, city: 'american', scene, camera, renderer, groundAt, spaceKit: spaces },
  ...{ getTime: () => seconds, getFrame: () => frame, getLightDir: () => direction },
});
// `addCrowd(people, { x, z, range })` for each crowd, then `build()`
```

**Gives back:** Kept when their clothes may be drawn; their skins are waited for with their heads. What no worker could paint the page does.

## A ferry that crosses the river of a town of today

`createCityFerry` of `rendering/towns/city-ferry.js` ([Groups and places](place.md)). The ferries of a town of today, which cross its water and back, and the landings they lie at: over a straight river from bank to bank, or between any two places of a harbour, in any of the forms of `ferry.js`.

```js
import { FERRY_FORMS } from 'roamwright/geometry/vehicles/ferry.js';
import { createCityFerry } from 'roamwright/rendering/towns/city-ferry.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const ferry = createCityFerry({ group: scene, uniforms: cityUniforms(), x: 20, river }); // `river` as `createCityRiver` gives it
ferry.update(1 / 60, seconds); // each frame
// a harbour's steamer from one quay to another, already under way
createCityFerry({
  group: scene, uniforms, form: FERRY_FORMS.harbour, late: 90,
  route: { from: { x: -60, z: 440 }, to: { x: 900, z: 1100 }, stream: [0.8, 0.6], level: 0 },
});
```

**Gives back:** `at`: where she is now and how fast, metres and radians. **Shown by:** [istanbul-today/life.js](../../examples/istanbul-today/life.js), [modern-town/world.js](../../examples/modern-town/world.js).

## A harbour, a lake or a river before a town of today, with the town mirrored in it and wakes behind its boats

`createCityWater` of `rendering/towns/city-water.js` ([A world](world.md)). The water a town of today lies by, a river, a harbour or a lake: one level sheet with the sky and the town mirrored in it, that carries the wakes of the boats on it. The mirror is a second drawing of the town, so it is drawn only for one who stands near the water or high over it.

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

## A lantern on a wall with its light on the ground, a still pool, a small flame

`addLightPool` of `rendering/towns/ruins-fittings.js` ([Wholes](whole.md)). Architectural fittings and light decals for ruins and courtyards: additive radial ground light pools, small flames and iron wall lanterns. A dark still pool is `addStillPool` (rendering/water/still-pool.js).

```js
import { addFlame, addLightPool } from 'roamwright/rendering/towns/ruins-fittings.js';

addLightPool(scene, { x: 1, y: 0, z: 2, radius: 4 });
const { site } = addFlame(scene, { x: 0, y: 2.2, z: 4, size: 0.5 }); // `site` is what a page's own fire effects take
```

## A net slung across a harbour, over a pit or under a high bridge

`createSlungNet` of `rendering/towns/slung-net.js` ([Parts](part.md)). A net slung between ropes, seen from near and from far: one sheet through its knots, drawn with a card of knotted cord cut out by its alpha, so the mesh reads as netting at its own fine scale and goes thread-like with distance, rather than being built cord by cord.

```js
import { createSlungNet } from 'roamwright/rendering/towns/slung-net.js';

const net = createSlungNet({
  position: new Float32Array([0, 2, 0, 4, 1.4, 0, 0, 2, 3]),
  uv: new Float32Array([0, 0, 4, 0, 0, 3]), // metres
  index: new Uint32Array([0, 2, 1]),
});
```

## A paved highway with its milestones and an avenue of trees

`layPavedRoad` of `rendering/towns/paved-road.js` ([Groups and places](place.md)). Scene binding for paved stone highways and roadside cedar avenues: distance-dissolved near/far flagstone paving, stone milestones and arches, and stretched instanced tree avenues with per-tree LOD dissolve handover.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { layPavedRoad } from 'roamwright/rendering/towns/paved-road.js';

layPavedRoad({ road: { pts: [[-4, 24], [-4, -24]], w: 6 }, ground: groundAt, parent: scene, random: mulberry32(8), stoneMaterial: material });
```

**Gives back:** `line`, `avenueOffset`, `trees`, `hand`.

## A quarter of a town of today drawn, near and far

`createCityQuarterView` of `rendering/towns/city-quarter-view.js` ([Groups and places](place.md)). Shows a quarter of a town of today: the houses near the eye in full, those farther off with less and less of what cannot be seen, the streets under them, all in a handful of draws. Houses are made as they are wanted, one at a time. One form passes into the next pixel by pixel over a stretch of distance, so nobody who moves sees a house change.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';

const uniforms = cityUniforms(),
  view = createCityQuarterView({
    Batch: createPieceBatch({ renderer, camera }),
    group: scene,
    quarter: planQuarter({ seed: 7 }),
    uniforms,
    glassUniforms: cityGlassUniforms(uniforms, null),
  });
view.update(camera.position); // each frame
```

**Gives back:** `update`, once a frame: shows the level each house is due and makes what is missing for up to `share` seconds, the nearest first; true once nothing is missing and no house is changing. `setReach`: all distances times this, for a slower device. `faces`: how many faces the levels now shown have. `raised()`: how much of it `all` stands, from 0 to 1, and how much of what is `inSight`, for `world.tellRaised`. **Ends:** `dispose()`. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A quarter of a town of today in a world of its own, by one call

`standCityQuarter` of `rendering/towns/city-in-world.js` ([A world](world.md)). Sets a quarter of a town of today into a world of `createWorld`, as one call from its `build`: its houses, streets and trees, the light of its lamps and windows by the world's own sky, wet streets that mirror it, and walls one cannot walk through. The quarter may be planned from a seed (`planQuarter`) or stand on the outlines of a map (`planMappedQuarter`).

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

## A quay with bollards and tyres, a ferry's landing before it and the walls behind it

`createQuayside` of `rendering/towns/quayside.js` ([Groups and places](place.md)). A town's edge on the water, drawn: the quay's wall with what boats lie at, walls of ramps and terraces behind it, and a landing hall with its floats before it. What it is built of are `buildQuay` and `buildFerryHall`; this puts them in the world and says where one can walk.

```js
import { FERRY_HALLS } from 'roamwright/geometry/towns/ferry-hall.js';
import { cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createQuayside } from 'roamwright/rendering/towns/quayside.js';

const uniforms = cityUniforms(),
  drawn = { group: scene, material: createCityMaterial(uniforms), glass: createCityGlass(cityGlassUniforms(uniforms, null)) },
  line = [[-60, 0], [60, 0]], // the land to the left of who walks along it
  at = { x: 0, y: 0, z: 2.4, up: 1.1, ax: 1, az: 0, nx: 0, nz: 1 };
const { decks } = createQuayside({ ...drawn, quay: { line, y: 1.1 } }); // a bare quay
createQuayside({ ...drawn, quay: { line, y: 1.1, tyres: 4.5 }, landing: { at, form: FERRY_HALLS.hall, gap: 2.4 } }); // boats and a hall
createQuayside({ ...drawn, walls: [{ line: [[60, 0], [60, -40]], y: 6, foot: 1.1, open: [[4, 9]] }] }); // the wall of a ramp
```

**Gives back:** `decks`: floors one can stand on, for a space's `decks`. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A real country round a world, out to the horizon

`createFarCountry` of `rendering/towns/far-country.js` ([A world](world.md)). The country round a place, seen and never walked: its hills, fields, woods, quarters, traffic and lamps out to the horizon and the mountains behind it, as the workers build them from what is told of it (`farCountryJobs`, geometry/towns/far-country.js). It comes after the first picture and out of the haze, the near parts first. What it is made of is drawn by `paintedLand`, `createFarHouses`, `createFarCrowns`, `createFarTrees` and `createLightPoints`, any of which a world may use alone.

```js
import * as THREE from 'three';
import { farCountryJobs } from 'roamwright/geometry/towns/far-country.js';
import { createFarCountry } from 'roamwright/rendering/towns/far-country.js';

// these jobs belong in the script of the world's workers; here they are done where the page is
const jobs = farCountryJobs(() => ({ hole: { x0: -600, z0: -600, x1: 600, z1: 600 }, reach: 5000, heightAt: x => Math.sin(x / 900) * 40 })),
  workers = { run: async (job, input) => jobs[job](input) },
  uniforms = { uNight: { value: 0 }, uAwake: { value: new THREE.Vector2(0.6, 0.2) } },
  country = createFarCountry({ parent: worldGroup, workers, uniforms, renderer, camera, size: 256, localTrees: new Float32Array([3, 0, 5, 1, 0.4]), treeRoom: 2 });
world.farLand = country; // for `createWorld`: a lookout and the names beyond it wait until the country stands
country.setLevel({ reach: 0.7 }); // `world.followLevel({ houses: true }, country.setLevel)`
country.update(1 / 60); // every frame
```

**Gives back:** `ready` is kept when all of it is there. `heightAt(x, z)` reads the relief for distant names, null on local ground or before the land arrives. `beforeView()` waits until the country has faded in, null when already clear. With `true` the title still covers the view and the next frame can show the country in full. `setLevel`: at a `reach` under 1 the small houses past the last of the country's `tiers` go, under 0.6 the trees there, the lamps and the traffic too. **Ends:** `dispose()`. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## A town of today on a hill lit by its street lamps

`laySlopingStreets` of `rendering/towns/street-heights.js` ([Matter and motion](matter.md)). How high the streets of a town lie, for all its materials: over a street the lamps hang, dirt splashes and houses are mirrored, and in a town on a hill each street has a height of its own. The vertex shaders read it from a map of the ground; a level town needs none, its one height stands in `uStreet`.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';

const uniforms = cityUniforms();
laySlopingStreets(uniforms, { heightAt: (x, z) => 12 + x * 0.05, x: -200, z: -200, width: 400, depth: 400 });
```

**Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A town seen across a strait or a plain, by day and by night

`createFarTown` of `rendering/towns/far-town.js` ([Groups and places](place.md)). A town on a far shore, in two draws: blocks of a coarse grid for its roofs and walls, and a point of light to each lamp, a pixel or two wide however far off it is, lit as the night comes. The rows are those `outlineTown` (geometry/towns/roof-cells.js) makes of a built town.

```js
import * as THREE from 'three';
import { createFarTown } from 'roamwright/rendering/towns/far-town.js';

const night = { value: 1 },
  town = createFarTown({
    roofs: [[0, 0, 12, 0], [1, 0, 7, 1]],
    lamps: [[3, 14.5, 6]],
    colours: [[0.6, 0.5, 0.36], [0.4, 0.3, 0.2]],
    origin: { x: 900, z: -400 },
    ground: () => 4,
    material: new THREE.MeshLambertMaterial({ vertexColors: true }),
    night,
  });
new THREE.Scene().add(town.blocks, town.lights);
town.tick(); // once a frame
```

**Gives back:** To be added where the world is drawn; `tick` lights the lamps with the night, once a frame.

## A town that is built in detail only when somebody heads for it

`createSettlementApproach` of `rendering/towns/settlement-approach.js` ([Groups and places](place.md)). Near detail built on approach. A settlement (`createTowns`) whose near meshes are not built with its land: they are asked for when the visitor heads for it, well before they could be seen, built (on workers, where the caller's builder sends them), their programs compiled, and handed to the graphics card a few at a time, so no frame is long; only then does the settlement give its far version up for them (`createSettlementSwitch` waits while it is `pending`). A journey or a scene that sets the visitor down near one waits for it (`nearDetailAt`). Once the visitor has long been far away they are let go, and built again on the next approach. A place only names how its near meshes are made (`buildOnApproach`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createSettlementApproach } from 'roamwright/rendering/towns/settlement-approach.js';

const approach = createSettlementApproach({ camera, ground: groundAt, standing: land => land === 'world' });
approach.approachTick(); // each frame; `buildOnApproach` tells it of a town
```

**Gives back:** `buildOnApproach(s, land, parent, make, { shown, built, sharedGeometries })`: watches settlement `s` of the land `land`, `make(holder, signal)` building its near meshes into `holder` (its promise kept with what it notes elsewhere, if anything: `{ add(), remove() }`), shown under `parent` (at once where `shown`; `built`: `{ meshes, notes }` where they stand already); `approachTick(full)`, each time the settlements are fitted to the view; `nearDetailAt(land, x, z, loading)`, the promise that every near detail seen from (x, z) stands; `whenNear(hook)`, what else a land builds near a place first (`hook(land, x, z)` gives a promise); `inReach(s, x, z)`; `expectArrival(spot, path)` and `arrivalExpected(land)`, where the visitor will be set down once the land being built stands.

## A town that turns into one light mesh once I am far away

`createSettlementSwitch` of `rendering/towns/settlement-switch.js` ([Groups and places](place.md)). Each settlement's near detail or its far version, by the viewer's distance: a town (`createTowns`) gives its instanced parts up for its mesh for the distance beyond its range, with a margin either way so the two do not trade places at the edge, and keeps its far version while its near detail is still being built (`pending`: `createSettlementApproach`). A viewer at rest keeps no margin, so a settlement standing still in view is drawn the same whatever way the viewer came to it.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createSettlementSwitch } from 'roamwright/rendering/towns/settlement-switch.js';

const settlements = createSettlementSwitch({ camera, ground: groundAt });
settlements.update(); // each frame
```

**Gives back:** `update()`, the settlements fitted to the view (each frame, or when the preset changes); `watch(fn)`, adds what is fitted to the view whenever they are.

## A wet street that mirrors the town over it

`createWetStreetMirror` of `rendering/towns/city-wet-mirror.js` ([A world](world.md)). The street as its wet ground mirrors it: the engine's flat mirror (`planar-reflection.js`) laid at the level of the road, for the material of a town of today.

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

## A whole town seen from far off, hundreds of buildings in a few draws

`createTowns` of `rendering/towns/settlement-town.js` ([Groups and places](place.md)). A settlement's far version: its buildings as instanced unit shapes sharing its materials (walls, more walls for houses built otherwise, and roofs; gable ends in plaster of their walls' colour under roofs drawn as `eaves`), each part able to be hidden on its own while a detailed block stands over it (`createQuarterStream`), and a whole-town mesh for the distance.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createTowns } from 'roamwright/rendering/towns/settlement-town.js';

const { Town } = createTowns({ shapes: createUnitShapes(), farMaterial: () => material, gableMaterial: () => material });
const town = new Town(material, material); // what its walls and its roofs are drawn with
town.add('box', 0, 0, 0, 8, 6, 7, 0.2, [0.7, 0.6, 0.5]); // x, y, z, breadth, height, depth, turn, colour
town.build(scene);
```

**Gives back:** `Town(wallMaterial, roofMaterial, ...moreWalls)`: its `items` by part kind, as data a worker can build (`add`, `gableRoof`); `build(parent)` makes its instanced meshes; `buildFar(parent, roofs)` its mesh for the distance (the arrays `roofs`, or a box over every third wall); `hide(ids, on)` hides the parts `ids` (`[kind, index]`) or shows them again; `setFar(far)` shows the mesh for the distance in place of its parts. `Town.all` is `towns`. `release()` removes a town and its rows from that list and lets go what is the town's own; `Town.releaseParent(parent)` releases those raised under it, directly or within a group of its own. A wall (box or cylinder) carries its window dressing (window-dress.js's FAR_DRESS_ATTRIBUTES, instance attributes the wall material's facade reads), given to `add`; a round tower's drum (a `cyl16` dressed as one) carries its openings' plan too (window-dress.js's DRUM_DRESS_ATTRIBUTE), on the meshes of a town where one stands.

## Bicycles, market carts or hydrants that are fine near by and cost little from afar

`nearFarMesh` of `rendering/towns/near-far-mesh.js` ([Parts](part.md)). The things of one square of a town as a mesh that draws those with two forms in full while one stands by, and plainly from farther off. Those in full are built as somebody comes near and let go behind them, by whoever keeps what is near in the world the mesh is added to (`comersOf`); outside a world they are built once an eye is near.

```js
import * as THREE from 'three';
import { buildNearAndFar } from 'roamwright/geometry/towns/furnished-ways.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { nearFarMesh } from 'roamwright/rendering/towns/near-far-mesh.js';

const scene = new THREE.Scene(),
  material = createCityMaterial(cityUniforms()),
  rows = [{ kind: 'bicycles', x: 0, z: 0, ax: 1, az: 0, pick: 0.4, count: 6, parked: 0.8 }];
for (const square of buildNearAndFar(rows, { heightAt: () => 0 })) scene.add(nearFarMesh(square, material));
```

**Gives back:** The mesh; each eye that draws it goes by its own distance, and its shadow is always that of the plain ones. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## Brick, stone, paint and asphalt for a town of today, wet or dry

`cityUniforms` of `rendering/towns/city-material.js` ([Matter and motion](matter.md)). The materials of a town of today: one for everything of its houses and streets that is not glass, and one for what is painted on the road, which lies over it. Bricks, joints, patches, stains and puddles are worked out by the pixel in metres, so nothing repeats and nothing is loaded. The faces come from `CityFaces` (`geometry/builder/city-surface.js`).

```js
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';

// Seeds 4, 5 and 6 of setts: a fan court, a cobbled lane and a circular mosaic in each panel.
const uniforms = cityUniforms({ fans: [{ pattern: 'quarters', panel: 2, trimLight: 0.5 }, { pattern: 'rows', sett: 0.12 }, { pattern: 'rings', panel: 3, sett: 0.04 }] }),
  walls = createCityMaterial(uniforms),
  markings = createCityMaterial(uniforms, { over: true }); // paint, which lies over the road
// createLaidLand and createCityAir set these from the day cycle. For a stand-alone wall:
uniforms.uShadeSun.value.set(0, 0.8, 0.6);
uniforms.uGroundLoss.value.setRGB(0.4, 0.3, 0.16);
uniforms.uWet.value = 1; // it has rained
```

**Gives back:** `uWet`: 0 dry to 1 in the rain; `uNight`: 0 by day to 1; `uSpill`: the share of its lamps' light that a street throws back (`lampSpillRead`, lamp-light.js), none unless set; `uGleam`: how many times as strongly a wet street mirrors by night, for a lamp is brighter by far than a picture holds, 1 unless set; `uLampMap` and `uLampRect`: the lamps' light over the ground (`lampTexels`, `lampMapTexture`), its red the street lamps' in the colour `uLampColour`, linear, its green, blue and alpha that of shop windows and of signs in the columns of `uGlowColours` (`glowTexels`); `uBeamMap` and `uBeamRect`: the lamps of what drives by (`street-beams.js`); `uStreet`: the height of the streets, metres, over which the lamps hang, and `uStreetMap` and `uStreetRect` how it changes on a hill (`street-heights.js`); `uMirror`, `uMirrorAt` and `uMirrorOn`: the street as wet ground mirrors it, the matrix from the world to that picture, and 1 while there is one (`city-wet-mirror.js`); `uPolish`: how smooth many feet and wheels have worn the ground, 0 to 1: so much of that picture it shows when it is dry, blurred; `uPlain`: 1 while the town is drawn for that picture, where nobody sees the grain of a wall or what stands in a room, and 0 else; `uDamp`: how much its ground shows of a day's use when it has not rained, 0 to 1: patches hosed or spilt that have not dried, gum and stains; none unless set; `uIndoors`: 1 for what stands under a roof, where walls are rubbed by chairs and shoes and no rain runs down them; `uSkyDark`: 0 by day to 1, for rooms alone, whose `uNight` stays 0: how dark the glass in their roofs is (`SKY_GLASS`, city-surface.js); `uUnglow`: what the sky's light on a wall turned away from a low sun is multiplied by besides, which takes the glow of the dusk out of it (`clears` of `CITY_AIR`); `uSkylight`: what the sky's light on walls and streets is multiplied by, by day: warm in narrow streets, where most of it comes off other fronts; `uGroundLoss`: the share of indirect daylight lost to shaded ground at a wall, linear RGB from `sky.env.groundLoss` (zero without a sky). The loss falls away over two storeys. In the first, the wall also screens the sky from the ground beside it. Returns and sunward faces keep their light. `uCovered`: what of that light is left by day where no sky is seen; by night it is a street's; the light of screens on the town's fronts, dark until there is some (`screenLightUniforms`), and the wide shadow of its houses (`sunShadeUniforms`). **Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Bring a settlement's detail in and out as one on approach

`settlementDetail` of `rendering/towns/settlement-detail.js` ([Groups and places](place.md)). A settlement's near groups, cells and moving parts, put into the land together when ready and withdrawn together on departure. The notes are the result of a builder passed to `buildOnApproach` (settlement-approach.js). Only the finished entries stay alive with them, never a worker's plan.

```js
import { Group } from 'three';
import { settlementDetail } from 'roamwright/rendering/towns/settlement-detail.js';

const land = { nearGroups: [], ticks: [] }, gate = new Group();
const notes = settlementDetail(land, { seen: [{ group: gate, x: 0, z: 0, range: 300 }], late: true });
notes.add(); // hidden until updateNearGroups runs
notes.remove();
```

**Gives back:** A builder's notes for buildOnApproach.

## Buildings one can enter, told by a soft light on their edges

`createDoorwayLights` of `rendering/towns/doorway-lights.js` ([Groups and places](place.md)). The ways into buildings whose insides are spaces of their own, shown by the buildings themselves: a building's outline is drawn as a soft line of light, which from the air marks it out among the roofs and dims as the visitor comes close, and a faint glow hangs down its walls from it, so the building shines a little, brighter at its edges; both breathe slowly, as a lamp's flame does. A pillar of light can stand beside the doorway, rising over the building. The doorway takes a visitor inside, on foot or flying in to it, and so does the building itself, wherever they walk into its walls or fly through them or its roof (`runtime/towns/building-bodies.js`).

```js
import { createDoorwayLights } from 'roamwright/rendering/towns/doorway-lights.js';

const doors = createDoorwayLights({
  places: [{ id: 'mill', enter: 'cellar', x: 40, z: -20, door: [0, 4] }],
  spaces: { world: spaces.space },
  isBuilt: id => id === 'world',
  getSpace: () => spaces.space,
  root: scene,
});
console.log(typeof doors);
```

**Gives back:** `build()` raises the lights of what stands now; `update()` runs each frame; `disarm()` as the visitor arrives anywhere, so that nobody is taken straight back through a door; `release(id)` when a space is let go, its lights with it; `buildingWithin(distance)` is the nearest place whose door is open and whose walls can be gone into, that many metres about the visitor or nearer.

## Chain link, a welded mesh, a court's net or any wire one sees through

`createWireMesh` of `rendering/towns/wire-mesh.js` ([Matter and motion](matter.md)). Mesh one sees through: the wire of a fence, a cage about bins, the net across a court. A wire is thinner than a pixel from a few metres on, so how much of each pixel it covers is worked out and not sampled: from afar the mesh is an even haze and never a shimmer of dots.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';

const faces = new CityFaces(),
  { panels } = buildMeshFence(faces, { line: [[0, 0], [36, 0], [36, 18], [0, 18]], closed: true }),
  cage = buildMeshFence(faces, { line: [[40, 0], [43, 0], [43, 2], [40, 2]], closed: true }).panels;
scene.add(createWireMesh(panels)); // chain link, galvanised
scene.add(createWireMesh(cage, { weave: 'square', cell: [0.05, 0.05], colour: 0x3f6b4a, uniforms }));
```

**Gives back:** One mesh of them all. **Shown by:** [bilkent/lojmans/show.js](../../examples/bilkent/lojmans/show.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Draw the posts, chain link and court nets of a quarter together

`quarterFenceMeshes` of `rendering/towns/quarter-fences.js` ([Groups and places](place.md)). The fixed metalwork of a neighbourhood. Posts cast shadows and the open weaves let light through.

```js
import { MeshStandardMaterial } from 'three';
import { buildQuarterGrounds } from 'roamwright/geometry/towns/mapped-quarter-jobs.js';
import { quarterFenceMeshes } from 'roamwright/rendering/towns/quarter-fences.js';
const { meshes } = buildQuarterGrounds({ wire: [{ line: [[0,0],[10,0]] }] });
const fences = quarterFenceMeshes(meshes, new MeshStandardMaterial());
```

**Gives back:** The nonempty groups in drawing order. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js).

## Draw what a town's builders order from a worker: trees, pools, lamplight on walls, plants, masonry

`createSettlementOrders` of `rendering/towns/settlement-orders.js` ([Groups and places](place.md)). What the builders of a town order of the page. They may run in a worker, which has no materials and no meshes, so they hand back plain rows and arrays, and here each order is drawn: its trees in cells, its pools and lit panes, the lamplight on its walls, its plants, its carved pillars, its water, and whatever else is a mesh of the builders' own arrays.

```js
import { BoxGeometry, Group, Matrix4, MeshStandardMaterial, SphereGeometry } from 'three';
import { createSettlementOrders } from 'roamwright/rendering/towns/settlement-orders.js';

const leaf = new MeshStandardMaterial(),
  stand = createSettlementOrders({
    trees: { palms: { kind: 'palm', models: () => [{ near: new SphereGeometry(2), far: new BoxGeometry(3, 3, 3) }] } },
    treeMaterial: () => leaf,
  }),
  seen = []; // for updateNearGroups, once a frame
stand({ palms: new Float32Array(new Matrix4().makeTranslation(4, 0, 9).elements) }, { parent: new Group(), seen });
```

**Gives back:** Draws one order.

## Drops of rain that glitter in the light under street lamps

`createLampDrizzle` of `rendering/towns/lamp-drizzle.js` ([Parts](part.md)). The rain that is seen under the lamps of a town by night: in the light that falls from each a cone of fine drops, brightest right under the lamp and lost before it comes to the ground. One draw for all lamps, and none by day or when it is dry.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createLampDrizzle } from 'roamwright/rendering/towns/lamp-drizzle.js';

const drizzle = createLampDrizzle({ lamps: [{ x: 4, y: 7.5, z: -2, high: 7.5 }], uniforms: cityUniforms() });
scene.add(drizzle.mesh);
drizzle.update(12.5, 0.8); // each frame: the clock, and how hard it rains
```

**Gives back:** `update`, once a frame: the clock, and how hard it rains, 0 to 1. **Ends:** `dispose()`.

## Field walls, sheaves and haycocks set out over farmland

`scatterFarmLots` of `rendering/towns/farm-cells.js` ([Groups and places](place.md)). Puts a planned farm into the world: its walls stone by stone, and what the season has left lying in its fields.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { scatterFarmLots } from 'roamwright/rendering/towns/farm-cells.js';

const cover = []; // for a page's `createCellLod`
const sheaf = { near: new THREE.ConeGeometry(0.4, 1.2, 12), far: new THREE.ConeGeometry(0.4, 1.2, 4) };
const lots = new Map([['0,0', { id: 'stook', near: 60, sites: [[4, 7, 0.2, 1, 0xffffff], [9, 7, 1.1, 1, 0xffffff]] }]]);
scatterFarmLots({ lots, shapes: { stook: sheaf }, material, ground: groundAt, parent: scene, cover });
```

## Flags that wave on houses or on roofs

`createFrontFlags` of `rendering/towns/front-flags.js` ([Parts](part.md)). Flags on their poles, moving in the wind: each cloth hangs from a pole that leans out of a wall or stands on a roof, its folds run out from the pole to its free end and it lifts with the gusts. One draw for all of them.

```js
import { createFrontFlags } from 'roamwright/rendering/towns/front-flags.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const flags = createFrontFlags([
  { x: 0, y: 7, z: 0, ax: 0, az: 1, kind: 'striped', colours: [0x9c1c28, 0xe9e5da, 0x20305c] },
  { x: 5, y: 0, z: 0, ax: 0, az: 1, kind: 'crescent', colours: [0x1f5a3c, 0xffffff], lean: Math.PI / 2, long: 9 },
  { x: 8, y: 12, z: 0, ax: 0, az: 1, kind: 'disc', lean: Math.PI / 2, long: 5 }, // roof mast
  { x: 2, y: 1, z: 4, ax: 1, az: 0, kind: 'halves', size: [0.4, 0.6], long: 1 }, // course marker
], { uniforms: cityUniforms(), wind: [2, 0.6] });
scene.add(flags.mesh);
flags.update(seconds); // each frame
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js), [bilkent/world.js](../../examples/bilkent/world.js).

## Glass one sees through out of doors: a glasshouse, a shelter, a screen

`createSheetGlass` of `rendering/towns/sheet-glass.js` ([Matter and motion](matter.md)). Plain sheets of glass that stand in the open: the panes of a glasshouse, a bus shelter, a wind screen or a show case. One sees through them, less so the flatter one looks along them, for then they mirror the sky; old ones are dim with dust and whitewash.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildGlasshouse } from 'roamwright/geometry/towns/glasshouse.js';
import { createSheetGlass } from 'roamwright/rendering/towns/sheet-glass.js';

const faces = new CityFaces(),
  { panes } = buildGlasshouse(faces, { at: [40, -12] });
scene.add(createSheetGlass(panes, { uniforms })); // dim with dust, lit by the lamps
scene.add(createSheetGlass(panes, { dust: 0.05, colour: 0xdfeeea })); // or cleaner and greener
```

**Gives back:** One mesh of them all. **Shown by:** [bilkent/lojmans/show.js](../../examples/bilkent/lojmans/show.js).

## Houses far off that light their windows by night

`createPlainHouseMaterials` of `rendering/towns/plain-houses.js` ([Parts](part.md)). What the plain houses of a settlement are drawn with, as they stand past the reach of their detail (`createTowns`): walls that paint their own windows, doors and timber where the house near by has them, and roofs in its colour.

```js
import { createPlainHouseMaterials } from 'roamwright/rendering/towns/plain-houses.js';

const night = { value: 0 }, // 1 when it is dark
  plain = createPlainHouseMaterials({ night }); // `walls`, `roofs`, `gables` and `distant`, for `standPlaceTown({ plain })`
```

**Gives back:** For `standPlaceTown`'s `plain`, or a `Town`'s walls and roofs, `createTowns`' gables and its mesh for the distance. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## Houses with plain walls that a fire blackened, for the morning after a sack

`sootOnHouses` of `rendering/towns/burned-houses.js` ([Parts](part.md)). The soot a fire leaves on the walls of houses that were burned and still stand: the whole wall smoked darker towards its top, over each opening of each storey a plume that narrows as it climbs, a band under the parapet where the fire came over it, and a splash of ash at the wall's foot. One mesh for a street of them, its patches fading into the wall, laid on whatever the walls are drawn with; put up and taken away as a scene asks.

```js
import { Scene } from 'three';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { sootOnHouses } from 'roamwright/rendering/towns/burned-houses.js';

const { fbm } = createNoise(createHash(3)),
  houses = [{ x: 0, y: 0, z: 0, w: 9, d: 7, h: 6.2, rot: 0.3 }]; // their middles on the ground, how large they are and how they are turned
new Scene().add(sootOnHouses(houses, { random: mulberry32(5), noise: fbm }));
```

**Gives back:** In the world's own metres, moved by nothing.

## Long shadows of towers over a city seen from the air

`createCitySunShade` of `rendering/towns/city-sun-shade.js` ([Groups and places](place.md)). The shadows of a whole town of houses, for whoever looks at it from a roof or from the air: every house as a bare body in one picture from the sun, drawn anew only when the sun has moved on. The world's own shadow stays as it is and is the sharper one near the visitor.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createCitySunShade } from 'roamwright/rendering/towns/city-sun-shade.js';

const uniforms = cityUniforms(), // what the materials of that town share
  houses = [{ footprint: [[0, 0], [20, 0], [20, -20], [0, -20]], x: 10, z: -10, height: 90, use: 'office', age: 90, seed: 4 }],
  shade = createCitySunShade({ renderer, uniforms, houses });
shade.update(sky.env.lightDir); // once a frame, before the picture
```

**Gives back:** `update` tells whether it drew. **Ends:** `dispose()`.

## Mounds with buried walls that are built only when the visitor comes near

`raiseMoundRuins` of `rendering/towns/ruins-mound.js` ([Groups and places](place.md)). Two-LOD async mound-ruins streamer: raises near (full walls and sherds) and far (lighter walls alone) ruin meshes on approach via a worker pass or synchronous builder, warms their shaders and hands them to the GPU before showing them, aborting cleanly if the parent space unloads mid-build.

```js
import * as THREE from 'three';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { raiseMoundRuins } from 'roamwright/rendering/towns/ruins-mound.js';

const walls = { position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), index: new Uint16Array([0, 1, 2]) };
const mound = raiseMoundRuins({
  ...{ parent: scene, mound: { x: 0, z: 0, r: 20, h: 4 }, seed: 5, far: true, build: async () => ({ walls }) }, // on a worker: `createMoundRuins`
  buildWallMesh: arrays => new THREE.Mesh(geometryOf(arrays), material),
});
```

**Gives back:** Static group attached to `parent` immediately; meshes appear once ready.

## People of a town of today lit by its street lamps

`createStreetPeopleMaterial` of `rendering/towns/street-people-material.js` ([Parts](part.md)). What the people of a town of today are drawn with: their clothes by how they are sewn (clothes-surface.js), and everything about them lit by the street lamps by night.

```js
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetPeopleMaterial } from 'roamwright/rendering/towns/street-people-material.js';

const material = createStreetPeopleMaterial(cityUniforms());
```

## Rocks and buildings that nobody flies into, for as long as their space stands

`markSolid` of `rendering/towns/standing-solids.js` ([Groups and places](place.md)). What nobody flies into in the spaces of a world: its great rocks and its buildings, each kept in the registry of solids (`motion/solids/keep-out.js`) for as long as its space stands. A rock is taken as filled, by distances baked from its mesh (`motion/solids/solid-field.js`); a building stops a flyer with its own drawn faces (`motion/solids/solid-shell.js`), so its doors, gates and courts are open. Walkers have their own walls and floors on all of them.

```js
import * as THREE from 'three';
import { createKeepOut } from 'roamwright/motion/solids/keep-out.js';
import { createStandingSolids, markSolid } from 'roamwright/rendering/towns/standing-solids.js';

const wall = markSolid(new THREE.Mesh(geometry, material));
scene.add(wall);
const { keepOutOfMarked, release } = createStandingSolids({ solids: createKeepOut(), isIn: space => space === 'vale' });
keepOutOfMarked('vale', scene);
release('vale'); // when its space goes
```

**Gives back:** The same.

## Street lamps by the hundred that light up at dusk

`createStreetLamps` of `rendering/towns/street-lamps.js` ([Groups and places](place.md)). Street lamps by the hundred, instanced: a post of iron with a lantern on it (a floor and a rim under its cap, four bars between them and the burner), the mantle glowing in each lantern, its sooty panes, and the points of light that carry the lamps' glow into the distance. By day the mantles are ash and the panes dark glass; by night (a uniform from 0 to 1) they glow.

```js
import * as THREE from 'three';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createStreetLamps } from 'roamwright/rendering/towns/street-lamps.js';

const lamps = createStreetLamps({
  ...{ lamps: [{ x: 0, y: 4, z: 0 }, { x: 18, y: 4, z: 0 }], color: new THREE.Color(1, 0.74, 0.44), pointScale: { value: 600 } },
  uniforms: { night: { value: 1 }, time: { value: 0 }, sky: { value: new THREE.Color(0.1, 0.12, 0.2) } },
  ...{ shapes: createUnitShapes(), postMaterial: material },
});
scene.add(lamps.posts, lamps.mantles, lamps.panes, lamps.points);
```

**Gives back:** The lamps' meshes, to be added to the scene. **Shown by:** [from-map-town.js](../../examples/from-map-town.js), [small-world-town.js](../../examples/small-world-town.js).

## The faces of a town of today as a mesh of their own

`cityMesh` of `rendering/towns/city-mesh.js` ([Matter and motion](matter.md)). The faces of a town of today (`CityFaces`, geometry/builder/city-surface.js) as three.js takes them: a geometry for a batch, or a mesh.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';

const faces = new CityFaces();
buildFitting(faces, { kind: 'bench', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4 });
scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
```

**Gives back:** The mesh. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## The houses of a place from its map, stood where the viewer goes

`standPlaceTown` of `rendering/towns/place-town.js` ([Groups and places](place.md)). The buildings of a place made from map data (`openMapPlace`), stood a tile at a time: each tile is a settlement, one mesh far off, plain houses nearer, and near the viewer its houses built in detail a block at a time. The nearest tiles are asked for first, and each comes to stand over as many frames as it needs.

```js
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { standPlaceTown } from 'roamwright/rendering/towns/place-town.js';

const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
const footprints = [{ outline: [[0, 0], [9, 0], [9, 7], [0, 7]], height: 6 }];
const place = await openMapPlace({ data: { heights, footprints }, seed: 7 });
const town = standPlaceTown(place, { parent: scene, camera, stream: { PieceBatch: createPieceBatch({ renderer, camera }) } });
town.update(); // each frame
```

**Gives back:** `update`, for each frame; `ready`, when every tile stands, with how many buildings. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## The houses round me in full, block by block, while the rest of the town stays light

`createQuarterStream` of `rendering/towns/settlement-quarter.js` ([Groups and places](place.md)). A settlement's houses near the viewer, built in detail a block at a time from the house kit's specs over its far version (`createTowns`). Within near reach all kit kinds build; in the far reach only the shell builds (omitting small trim/cloth), lean when `lean` is set. Plain houses run on workers (`isPlain`), custom houses build on the page, and all blocks of a kind share one `PieceBatch` draw call.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { createHouseKitMaterials } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { createQuarterStream } from 'roamwright/rendering/towns/settlement-quarter.js';

const { Quarter, updateQuarters } = createQuarterStream({
  ...{ camera, ground: groundAt, houseKit: createHouseKit({ shapes: createUnitShapes() }), materials: createHouseKitMaterials() },
  ...{ arriving: { value: 1 }, PieceBatch: createPieceBatch({ renderer, camera }), reach: { near: 80, far: null } },
  handOver: { anyFrameDrawn: () => true, countHanded() {}, frameFull: () => false, shareLeft: () => Infinity },
});
updateQuarters(); // each frame
```

**Gives back:** `Quarter(town, parent, { cell, near, lean, materialOf, quadFaces })`, `updateQuarters()`, and `prepareQuarters(pos, opts)`.

**Made of:**

- `rendering/towns/settlement-dissolve.js`: How a settlement's blocks built in detail dissolve in over their far version, and out again when let go, batch by batch: every block finished while one batch is dissolving waits and goes in together with the next.
- `rendering/towns/settlement-quarter-parts.js`: The blocks a quarter of a town is drawn in, and how the mesh of each is set up.
- `rendering/towns/settlement-quarter-rest.js`: A quarter stream's blocks once the viewer is at rest: what they hold is then what lies within reach of where the viewer stands, the same whatever way it came, however many workers built the blocks, in what order and at what frame rate.
- `rendering/towns/settlement-quarter-stage.js`: Staged veiled-arrival builder for settlement quarters: frees out-of-range departure blocks, builds wanted destination blocks across frames, pre-reserves `PieceBatch` buffers once per kind, and routes every GPU upload through `preShow.prepare(..., { uploads })` so near houses are resident on the GPU before the arrival veil lifts.

## The light of a town of today under a world's own sky, at any hour and in any weather

`createCityAir` of `rendering/towns/city-air.js` ([A world](world.md)). The light of a town of today under its world's own sky, at any hour and in any weather: when its lamps burn, how much daylight falls in at a window and lies on the house over the way, which windows are alight, how wet the streets are, and what panes and cars mirror. It reads all of it from the sky, so a town has no hours of its own to set.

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

## The lights of a town, a shore or a road over the water at night

`createShoreLights` of `rendering/towns/shore-lights.js` ([Groups and places](place.md)). The lights of far towns, roads and quays by night, as points that keep their size in every window: rows of `farLights` drawn, each in its colour. They shine as the town's own lamps do.

```js
import { farLights } from 'roamwright/geometry/towns/far-lights.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createShoreLights } from 'roamwright/rendering/towns/shore-lights.js';

const uniforms = cityUniforms(),
  outline = [[0, 0], [400, 0], [400, 200], [0, 200]],
  lights = createShoreLights({ group: scene, uniforms, rows: [farLights({ outline, every: 20, heightAt })] });
lights.update(canvas, camera); // once a frame
createShoreLights({ group: scene, uniforms, rows: [{ ...farLights({ line: [[0, 0], [400, 0]], every: 30 }), colour: [1, 0.8, 0.52], halo: 13 }] }); // the lamps of a road
```

**Gives back:** `points`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## The lit and paved streets of several towns drawn by one ground

`packStreetMaps` of `rendering/towns/street-atlas.js` ([Groups and places](place.md)). The street maps of several towns side by side in one texture, so that the ground's shader reads one however many towns stand on it. Empty columns between two keep one town's edge from bleeding into the next in the texture's smaller copies. A town that may go dark has a second copy of its map with no lantern light in it, so that putting its lamps out touches neither a shader nor the graphics card.

```js
import { packStreetMaps } from 'roamwright/rendering/towns/street-atlas.js';

const map = { width: 2, depth: 1, data: new Uint8Array(8).fill(200), dark: true },
  atlas = packStreetMaps([map]); // map.x0 is 0 and map.darkX0 is 18: the columns its two copies begin at
```

**Gives back:** The atlas, smoothed and with its smaller copies; its bytes are let go once they are on the card.

## The people of a town of today: they walk, shop, wait, cross, sit and talk

`dressStreetLife` of `rendering/towns/street-life.js` ([A world](world.md)). All who are about on foot and on bicycles in a town of today, as one call: people who walk, alone and with a friend, shop, wait, cross, sit and talk, the riders of what is ridden, and the dogs some go out with. The town gives its plan, its traffic and whose city it is.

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

## The pools of street lamps, shop windows and signs on a town's ground by night

`lightStreets` of `rendering/towns/street-light-map.js` ([Groups and places](place.md)). The light over a town's streets by night, laid as a map on its ground that all its materials read (`cityUniforms`, city-material.js): the pools of the street lamps, the short pools beneath the louvres of path lights, and what falls out of shop windows and from signs.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';

const { fittings, houses } = planQuarter({ seed: 7 }),
  uniforms = cityUniforms();
lightStreets(uniforms, { items: fittings.items, houses }); // every material made with these reads it
```

**Shown by:** [bilkent/building.js](../../examples/bilkent/building.js), [bilkent/world.js](../../examples/bilkent/world.js).

## The river of a town of today, with the town mirrored in it

`createCityRiver` of `rendering/towns/city-river.js` ([A world](world.md)). The river of a town of today: its water with the sky and the town mirrored in it, and the walls and the ground on both its banks.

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

## The shade under an avenue neutral, and under the open sky blue

`shadeUnderTrees` of `rendering/towns/canopy-light.js` ([Groups and places](place.md)). The shade under trees: how much of the sky their crowns hide from the ground and from what stands on it. The sun casts its own moving shadows; the sky's light needs this besides, or a paving, a stair or a wall under a closed avenue is as blue as one in the open. The share goes once into the channel in which a town's faces keep how much sky they see, while they are still on the page: their material then lays the light of what hides the sky in its place (`covered` of `cityUniforms`), at no cost to a frame.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { BoxGeometry, Mesh, MeshStandardMaterial } from 'three';
import { shadeStandardMesh, shadeUnderTrees } from 'roamwright/rendering/towns/canopy-light.js';

const faces = new CityFaces();
faces.use(SURFACE.setts, [0.32, 0.33, 0.34]);
faces.ground([[2,0,8], [4,0,8], [2,0,6], [4,0,6]], [[0,0], [2,0], [0,2], [2,2]]);
const tile = cityMesh(faces);
const trees = new Float32Array([3, 0, 7, 1, 0.5]); // one tree at 3,7
const skyAt = shadeUnderTrees([tile], { trees, crowns: [{ foot: 3, top: 10, reach: 4 }] });
const stone = new Mesh(new BoxGeometry().translate(3, 0.5, 7), new MeshStandardMaterial());
shadeStandardMesh(stone, skyAt);
```

**Gives back:** The open share at a point, looking up unless given a unit normal. Pass it to `buildNearAndFar` while furnishing the place, then let it go. **Shown by:** [bilkent/planting.js](../../examples/bilkent/planting.js), [from-map-town.js](../../examples/from-map-town.js).

## The trees along the pavements of a town of today, or a few unlike trees in its gardens

`createStreetTrees` of `rendering/towns/street-trees.js` ([Groups and places](place.md)). The trees in the pavements and gardens of a town of today, of the kinds of `geometry/plants/street-tree-kinds.js`: planes pruned high over the walk with mottled bark, tall weedy ones with long feathered leaves, light locusts, small round ones, cypresses. No two are of one green, and the sun comes through their leaves.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createStreetTrees } from 'roamwright/rendering/towns/street-trees.js';

const { fittings } = planQuarter({ seed: 7 }),
  trees = createStreetTrees({ trees: fittings.trees, group: scene, uniforms: cityUniforms(), seed: 7 });
trees.update(camera.position); // each frame
```

**Gives back:** `update`, once a frame: draws those near the eye in full and the rest lightly. `setReach`: they pass so many times as far off, never nearer, for a level that holds nothing back (`reach` of `QUALITY_LEVELS`). **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## The walls and fences of a whole place, built at once, without drawing them where nobody looks

`cityBatch` of `rendering/towns/city-batch.js` ([Groups and places](place.md)). Draws wide things of one stuff, all the walls, kerbs and fences of a campus, as one: in one draw, and of them only the squares that are in view. As a mesh they would be drawn whole for every picture, for the shadows and for a pool.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { cityBatch } from 'roamwright/rendering/towns/city-batch.js';
import { createCityMaterial } from 'roamwright/rendering/towns/city-material.js';

const walls = new CityFaces(),
  fences = new CityFaces(); // … with all that the place has of them
scene.add(cityBatch([walls, fences], createCityMaterial(uniforms), { renderer, camera }));
```

**Gives back:** It throws a shadow and takes one. Its `free()` gives the card its memory back. **Costs:** one draw, and the boxes of its squares looked through for each picture **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js).

## The water of a fountain, still in its bowls and falling between them

`createFountainWater` of `rendering/towns/fountain-water.js` ([Parts](part.md)). The water of a fountain of bowls: still in its basin and in each bowl, and let down between them in round sheets that foam where they land. It takes the joints of the engine's stonework as they are (`gardenBasin`, `fountainTiers`).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { fountainTiers, gardenBasin } from 'roamwright/geometry/towns/terrace-parts.js';
import { createFountainWater } from 'roamwright/rendering/towns/fountain-water.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 3 });
const { water } = gardenBasin(into, { wide: 6 }),
  { bowls } = fountainTiers(into);
const fountain = createFountainWater(scene, { basin: water, bowls }); // `material`: the world's own water
// each frame
fountain.setTime(seconds);
```

**Gives back:** `pools`, `setTime`, `dispose`. **Ends:** `dispose()`.

## Thousands of far houses with windows, by day and at night

`createFarHouses` of `rendering/towns/far-houses.js` ([Groups and places](place.md)). Draws the houses of `buildFarHouses`: quarters by the thousand in a few draws, with rows of windows and balconies that melt into the colour of the wall as they grow smaller than a dot, and windows alight at night, more of them in the evening than toward morning.

```js
import * as THREE from 'three';
import { buildFarHouses } from 'roamwright/geometry/towns/far-houses.js';
import { createFarHouses } from 'roamwright/rendering/towns/far-houses.js';

const quarters = createFarHouses({ parent: worldGroup, uniforms: { uNight: { value: 0 }, uAwake: { value: new THREE.Vector2(0.6, 0.2) } } });
quarters.add(buildFarHouses({ boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }], heightAt: () => 0 }));
```

**Gives back:** `add` takes what `buildFarHouses` gave. **Ends:** `dispose()`.

## To see on the page the houses I have built with the house kit

`createHouseKitMeshes` of `rendering/towns/house-kit-meshes.js` ([Parts](part.md)). A house kit's arrays as meshes: one mesh to a kind, instanced copies of them, or the cells of a cut kit as batches that cull cell by cell and are written to the graphics card a frame's share at a time.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';

const { kitNew, genHouse } = createHouseKit({ shapes: createUnitShapes() });
const kit = kitNew();
genHouse(kit, { x: 0, y: 0, z: 0, w: 8, d: 7, h: 6, rot: 0, form: 'gable', rise: 2, col: [0.6, 0.5, 0.4], rc: [0.3, 0.1, 0.05], seed: 4 });
createHouseKitMeshes().kitStatic(kit, scene);
```

**Gives back:** `materials` (the resolved material map), `kitStatic(kit, parent, materialOf, pad)`, `kitStaticWork`, the same as work for `overFrames`, `kitMeshes(parts, parent, materialOf, pad)`, `kitMeshesPaced(parts, parent, breathe, materialOf, pad)`, `instancedOf(meshes, n, group)`, `kitInstanced(kit, n, group)`, `cellPieces(cellsOfKinds, parent, far, detail, materialOf)`, `pieceSwitch(batch, id)`, and `toCard(steps, signal)`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [istanbul-1580/world.js](../../examples/istanbul-1580/world.js).

## Traffic on roads far off

`createFarTraffic` of `rendering/towns/far-traffic.js` ([Groups and places](place.md)). Draws the traffic of `planFarTraffic`: by day small bodies that drive along the far roads, at night their lamps, white coming and red going. Two draws and no script a frame but the clock.

```js
import { planFarTraffic } from 'roamwright/geometry/towns/far-traffic.js';
import { createFarTraffic } from 'roamwright/rendering/towns/far-traffic.js';

const plan = planFarTraffic({ roads: [{ width: 11, cars: 20, lines: [[[700, 0], [3000, 200]]] }], heightAt: () => 0 }),
  traffic = createFarTraffic({ parent: worldGroup, ...plan, uniforms: { uNight: { value: 0 } }, pointScale: { value: 900 } });
traffic.update(1 / 60); // every frame
```

**Gives back:** `group`, `update`, `dispose`. **Ends:** `dispose()`.

## Walls of loose stone round fields, paddocks and farmyards

`createFieldWalls` of `rendering/towns/field-walls.js` ([Groups and places](place.md)). The drystone walls of a country's fields and yards, laid length by length over its ground: near the eye stone by stone, from afar a plain ridge, in square cells that are each drawn as one. What `createWallCells` (geometry/towns/wall-cells.js) gathers and `meshFarmCells` (farm-cells.js) draws, for a world that lays its own walls.

```js
import { mulberry32 } from 'roamwright';
import { createFieldWalls } from 'roamwright/rendering/towns/field-walls.js';

const { wall, finish } = createFieldWalls({ parent: scene, ground: () => 0, random: mulberry32(4), stone: material, far: material, drain: material });
wall([0, 0], [4.5, 0], 1.1); // from place to place, 1.1 m high
for (const { group, far, range } of finish()) console.log(group.count, far, range); // for the world's level of detail
```

**Gives back:** `wall` lays one length from place to place; `finish` draws them all and gives back their cells for the world's level of detail: `{ group, far, x, y, z, range, box }`, the stones, the ridge that stands for them beyond `range` metres of the cell's middle, and the `box` they lie in.

## Walls, roofs, woodwork and windows of an old town that look weathered and not like cardboard

`createBuildingStuffs` of `rendering/towns/building-stuffs.js` ([Parts](part.md)). What a town of any time before concrete is built of, as materials ready to wear: cut stone, rubble, plaster, boards, roof tiles, sheets of lead, canvas, window panes with rooms behind them. Each has its texture and its relief, damp at its foot, runs of rain, moss where it stays wet, tiles laid anew here and there; it darkens in the rain and lights its windows at night. They are the materials of a house kit's kinds, and serve as well for a wall, a tower or a boat put together from parts.

```js
import { createBuildingStuffs } from 'roamwright/rendering/towns/building-stuffs.js';

const stuffs = createBuildingStuffs({ seed: 7, age: 0.8 }), // an old, damp town
  { stone, rubble, roof } = stuffs.materials;
await stuffs.ready; // its textures are painted
stuffs.update(12, 1); // each frame: the seconds gone by, and how dark it is
```

**Gives back:** `materials` by the house kit's kinds; `uniforms`, which a sky sets (`createWorldSky({ surfaces })`); `surfaceMaterial`, for one more of the same family, with `texture(name)` for its tile; `ready` once all are painted; `update`, once a frame, with how dark it is, 0 to 1, and the hour, 0 to 24, by which the lamps in the windows go out.

## Windmills whose sails turn in the wind

`createHouseMovers` of `rendering/towns/house-movers.js` ([Groups and places](place.md)). The parts of houses that move: a windmill's sails, a watermill's wheel, a vane, a sign that swings. A kind of house says in `moves` how each of them turns (geometry/towns/house-kinds.js). All that have one shape are one instanced mesh, so a hundred mills cost what one costs in draws.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { createWind } from 'roamwright/motion/weather/wind.js';
import { createHouseKitMeshes } from 'roamwright/rendering/towns/house-kit-meshes.js';
import { createHouseMovers } from 'roamwright/rendering/towns/house-movers.js';

const houseKit = createHouseKit({ shapes: createUnitShapes(), movingApart: true }), // leaves them out of the houses
  houses = [{ form: 'towerMill', x: 40, y: 0, z: 8, w: 6, d: 6, h: 9, seed: 2 }], // the kind of geometry/towns/mill-parts.js
  breeze = createWind({ speed: 4 });
const movers = createHouseMovers({ houseKit, houses, parent: scene, meshes: createHouseKitMeshes() });
movers.update(1.5, breeze); // each frame
```

**Gives back:** `group`, `count`, `update`, `dispose`. **Ends:** `dispose()`. **Shown by:** [small-world-town.js](../../examples/small-world-town.js).

## Windows with a furnished room behind each, for a town of today

`awakeAt` of `rendering/towns/city-glass.js` ([Parts](part.md)). The windows of a town of today: every pane shows a furnished room that has no geometry, with curtains or blinds of its own, and mirrors the sky over the houses opposite. By night some are alight. The panes come from `CityFaces` with a `ROOM` for a surface.

```js
import { awakeAt, cityGlassUniforms, createCityGlass } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';

const glassUniforms = cityGlassUniforms(cityUniforms(), texture), // the sky the panes mirror
  windows = createCityGlass(glassUniforms),
  clear = createCityGlass(glassUniforms, { clear: true }); // the same panes when the rooms themselves are drawn
glassUniforms.uAwake.value = awakeAt(21.5); // how many rooms are alight at half past nine
```

**Gives back:** The share of rooms alight at home, then in offices, 0 to 1: homes fill towards evening and go to bed round midnight, offices empty as they do, but for who works late and who cleans; before the sun is up the first are at breakfast, and the offices fill after them. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

**Made of:**

- `rendering/towns/city-far-front-shader.js`: The text of the panes' shader for a whole front seen from afar (`frontKind`, geometry/towns/city-far-front.js): the wall and all its windows on one face.
- `rendering/towns/city-shop-dazzle-shader.js`: How loudly the shops of a town show what they have, as shader text for `city-glass.js`: pictures with light behind them over the shelves, and in the window plinths with one large thing on each, hung cards and small groups, in the shop's own colours.
- `rendering/towns/city-shop-shader.js`: What the shops of a town of today sell, as shader text: shelves of folded clothes, tins and cartons, books, bottles, crockery, bread, flowers, shoes or lamps, a rail of clothes, instruments of music on a wall, crates of fruit, and the show in the window, all worked out by the pixel for rooms that have no geometry (`city-glass.js`).
- `rendering/towns/city-shop-wares-shader.js`: What the shops of a square full of visitors sell, as shader text: gifts, sweets, gadgets, hot meals, scents, bags and toys, each drawn by the pixel as `city-shop-shader.js` draws loaves and shoes.

## Inner parts that several share

- `rendering/towns/city-marble.js`: Polished stone in the surface shader of a town: marble in slabs with clouds and veins, no slab cut as the next, and travertine sawn along its beds and rubbed smooth.
- `rendering/towns/city-soil.js`: Grass, earth and gravel in the surface shader of a town.
- `rendering/towns/city-sun-shade-read.js`: How the materials of a town read the wide shadow of its houses (`city-sun-shade.js`): beyond the sharp shadow round the visitor a tower's shadow goes on over streets, roofs and the towers behind it.
- `rendering/towns/city-surface-shader.js`: The shader text that tells the surfaces of a town of today apart: brick, stone, concrete, render, metal, asphalt, slabs, setts, paint and the rest, each worked out in metres from the numbers its corners carry (`geometry/builder/city-surface.js`).
- `rendering/towns/city-travertine.js`: Sawn travertine in the surface shader of a town: slabs of one shade with beds that run through each and break at its joint, and long mottled ones honeycombed in patches.
- `rendering/towns/city-wall-shader.js`: Brick, stone, plaster and sheet finishes of a town.
