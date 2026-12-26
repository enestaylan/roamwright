---
title: Groups and places
---

# Groups and places

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Many together, and where they are: a crowd, a herd, a street, a quarter, a harbour, a stretch of land.

Level 4 of 6; made of: [Wholes](whole.md); goes into: [A world](world.md). [All needs](README.md).

## A camp of huts in rows with lanes between, for slaves, miners or soldiers

`hutRanks` of `geometry/towns/hut-ranks.js`. Huts in ranks with lanes between them, as a camp of slaves, miners or soldiers is laid out by whoever orders it and built by whoever must live there: none quite in line, none quite the size of the next, and here and there one missing. Worker-safe: it needs no Three.js.

```js
import { hutRanks } from 'roamwright/geometry/towns/hut-ranks.js';

const huts = hutRanks({ x: -40, z: -30, ranks: 6, columns: 9, apart: [9, 13] }, { clear: (x, z) => Math.hypot(x, z) > 12 });
// each { x, z, wide, deep, high, turn, rank, column, roll }
```

**Gives back:** Metres and radians; `roll`, 0 to 1, is each one's own number, for what it is built of.

## A camp, whole: tents, a fire, seats and goods, on any ground

`pitchCamp` of `geometry/props/camp.js`. Pitches a camp: tents round a fire with their doors to it, and about the fire what its people have set down: seats, a woodpile, barrels, crates, sacks, bedrolls. It takes the lie of the land from you, and tells where everything stands.

```js
import { pitchCamp } from 'roamwright/geometry/props/camp.js';

const { flames, solid } = pitchCamp(kit, { x: 40, z: -12, tents: 5, groundAt });
```

**Gives back:** How far it goes from its fire, where everything stands, where its fires burn, where people can sit and which way they look, and what bars the way. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## A crowd: many people, drawn for what a few would cost

`createCrowdSystem` of `rendering/people/crowd-system.js`. High-level crowd system facade wiring figure assembly, instanced crowd batches, pose texture, herd skins and rendering, street beasts, frustum visibility, alarms, and per-frame updating from one call.

```js
import * as THREE from 'three';
import { walkRound } from 'roamwright/motion/crowds/crowd-routine.js';
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';

const crowds = createCrowdSystem({ scene, camera, renderer, getTime: () => seconds, getLightDir: () => new THREE.Vector3(0, 1, 0) });
const porter = { ...walkRound([{ x: 0, z: 0, w: 2 }, { x: 30, z: 0 }], 1.2), role: 'carry' };
crowds.addCrowd([porter], { tones: [0x8c4b3a], x: 0, z: 0, range: 200, kind: 'city' });
crowds.build();
crowds.updateCrowds(); // once a frame
```

**Gives back:** Crowd system handle with `crowds`, `addCrowd`, `batches`, `poseTexture`, `herdSkins`, `herdRenderer`, `streetBeasts`, `beastsAbout`, `beastsLed`, `alarms`, `visibility`, `crowdPose`, `build`, `heads`, `createUpdater`, `updater`, `updateCrowds`, `orderLooksAround`, and `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [small-world-life.js](../../examples/small-world-life.js).

## A few houses of a town set down one by one from a list, to be seen from near and from afar

`standHouses` of `geometry/towns/single-houses.js`. Ordinary houses that stand by themselves, each where its row says: an inn on its square, a manor within its walls, the towers of a hall. Each is told to the town twice, as the spec of the house kit that is built in detail near by, and as the few blocks it is from afar.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standHouses } from 'roamwright/geometry/towns/single-houses.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const town = { add: (shape, x, y, z) => `${shape} at ${x}, ${y}, ${z}` }; // createSettlementTown gives one
const quarter = { add: (spec, blocks) => console.log(spec.form, blocks) }; // createQuarterStream gives one
standHouses({ houses, quarter, town }, { x: 120, y: 4, z: -30 }, [
  { form: 'gable', wide: 12, deep: 9, high: 7, rise: 4, across: true, wall: 0xc79f66, roof: 0x7c3d2b, seed: 1 },
  { form: 'round', x: 10, z: 4, wide: 9, deep: 9, high: 12, rise: 6, wall: 0xa79b86, roof: 0x3f6e68, seed: 2 },
]);
```

**Gives back:** Their specs.

## A gate, a row of columns or another piece of building inside a room

`raiseInRoom` of `geometry/towns/room-houses.js`. Raises a kind of house, or any piece of building told as one, in a room: a gate over a throne, a row of columns with gilt feet, a shaft with its ladder. The parts are those of houses, temples and palaces (docs/make-a-house.md); what is written into the room is what `furnish` writes for a thing: its shapes, and what stops whoever walks there. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { raiseInRoom } from 'roamwright/geometry/towns/room-houses.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { archStones } from 'roamwright/geometry/towns/front-parts.js';
import { pillar } from 'roamwright/geometry/towns/stonework-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'throneGate', {
  title: 'Gate over a throne',
  usual: { stuff: 'polished', stone: 0xc99c50 },
  recipe: {
    posts: { part: pillar, aside: 2.5, pair: true, high: 4, color: 0x4f8a79 },
    arch: { part: archStones, up: 4, wide: 4.6, count: 21 },
  },
});
const houses = createHouseKit({ shapes: createUnitShapes() });
const room = startRoom('hall', { x: 0, z: 0 });
raiseInRoom(room, [{ kind: 'throneGate', z: -10, y: 0.5 }], houses);
console.log(room.solid.length); // its two pillars
```

**Gives back:** The joints of each one's parts, by their names, in the world's metres.

## A herd at graze

`grazeHerd` of `motion/herds/herd-graze.js`. A herd at graze, at any number (`layHerd`): it moves on over its pasture together, a step or two at a time with the head down, all facing much the same way, yet no two at one moment; now and then one lifts its head, and those about it one after another; for a while it stands and some lie down; the young keep to their mothers' sides. Each beast is a crowd member on a timed round (motion/crowds/crowd-routine.js), drawn by the crowd's herds (rendering/animals/crowd-herd.js). Arithmetic only, worker-safe.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { grazeHerd } from 'roamwright/motion/herds/herd-graze.js';

const cattle = grazeHerd(mulberry32(7), { count: 12, x: 0, z: 0, radius: 20 });
cattle.length; // the grown and their young, for `addCrowd` with the kind 'herd'
```

**Gives back:** Crowd members, the grown first, then the young; each young one's `mother` is her place in the list. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## A herd or a pack of any creature that has a name

`createHerdSkins` of `rendering/animals/crowd-herd.js`. Herds of livestock, camels, dogs, cats and poultry, and of any other creature by its name: their skins are cast once in a few poses, on a worker or a little in each frame, and drawn as instances, lighter ones farther off.

```js
import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';
import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';

const herdSkins = createHerdSkins({ creatures: creatureHerd });
const look = herdSkins.herdLook('grazer'); // any kind of creature, by its name: `addCrowd(members, { tones, x, z, range, kind: 'herd', beasts: look })`
```

**Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## A land of a million points baked in seconds, with its wear, its horizon and its woods each on a core of its own

`bakeLandInOrder` of `runtime/workers/land-shaping.js`. The order a land's ground is baked in, so that every core has work from the first row to the last: its rows and those of its further sheet on all workers, then the wear of its hills on one while the others let their rows go, then the horizon's angles on one and its open country on another while the page works out the normals. Each stage is a job of a pool's worker, or done here where there is no pool or the job is refused (`land-bake.js`); the land says what each of them is.

```js
import { bakeLandInOrder } from 'roamwright/runtime/workers/land-shaping.js';

const heights = new Float32Array(64 * 64),
  onPage = { rowsOnPool: async () => false, rowsOnPage: async (rows, bake) => bake(0, rows), stage: async (job, input, here) => here() };
await bakeLandInOrder(onPage, {
  rows: [{ job: 'rows', input: {}, rows: 64, grids: [heights], bake: (from, to) => heights.fill(12, from * 64, to * 64) }],
  wear: { job: 'wear', input: { heights }, here: () => heights, into: heights },
});
```

**Gives back:** Once every grid is whole and the workers have let go.

## A land's ground from two or three functions of your own

`createLand` of `geometry/land/land.js`. A land's baked ground from a world's shape functions: one main sheet that every builder, walker and map of the land reads (`land-sheet.js`), and any coarser sheets that carry the ground on past its edge, which are only drawn. The world says what a point of ground is (`point`: its height and whatever channels it names, a colour, a cover, a water depth), what must be worked out once before the first row (`prepare`), what a slope does to a point's channels once the heights are finished (`slope`), and how its horizon angles are traced (`horizon`); this module owns everything else of the sheets' life: laying them out, baking their rows (on a pool's workers, `runtime/workers/land-bake.js`, or on the page: the same arithmetic), finishing their normals and horizon angles, the fixed order their arrays are kept and handed over in, and letting go.

```js
import { createLand } from 'roamwright/geometry/land/land.js';

const land = createLand({ point: (sheet, k, x, z) => (sheet.heights[k] = 10 + 6 * Math.sin(x / 120) * Math.cos(z / 90)) });
```

## A leaking dam, a failing dyke or spouts, moving and with their spray

`createWaterJets` of `rendering/water/water-jets.js`. Jets of water out of a wall (`geometry/land/water-jet.js` says how each is thrown), with the mist where they strike, drawn in the materials of falling water, all of them in two draws.

```js
import * as THREE from 'three';
import { createWaterJets } from 'roamwright/rendering/water/water-jets.js';

const time = { value: 0 },
  { strikes } = createWaterJets({ parent: new THREE.Group(), jets: [{ x: 0, y: 7, z: 2, speed: 3, thick: 0.5, foot: 0 }], time });
time.value += 1 / 60; // each frame
```

**Gives back:** `strikes`: where each lands, how broad and with what speed. **Ends:** `dispose()`.

## A net of streets, with its crossings and building plots

`planStreets` of `geometry/towns/street-plan.js`. Works out a street plan from its lines: where they meet, how far each street's own strip reaches before the junction begins, the rounded corners between two streets, and the blocks of building ground the streets enclose. Lines may cross at any angle, meet end to side, bend and end. Nothing is drawn here: `street-build.js` lays the streets and `city-lots.js` divides the blocks. Worker-safe.

```js
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';

const plan = planStreets({
  lines: [
    { kind: 'avenue', points: [[-80, 0], [80, 0]] },
    { kind: 'street', points: [[0, -60], [0, 60]] },
  ],
});
plan.nodes.length; // 5: one crossing and four ends
```

**Gives back:** `nodes`: `{ x, z, legs, corners }`, each corner with the points of its `kerb`, those of the house fronts behind it (`front`) and the ways from the kerb to the land at its two ends (`land`). `legs`: the streets between two junctions, each the line's numbers with its `way`, `from` and `to` (numbers of nodes), `cut` (metres each junction takes of it), `crossings` (`[from, to]` in metres along it where people cross near each end, or null) and `sections`. `blocks`: `{ outline, legs, outer }`, counter-clockwise seen from above, `legs` the street along each side; `outer` is the ground outside all of them. Throws where two junctions lie too near each other for the street between them. **Shown by:** [modern-town.js](../../examples/modern-town.js).

## A picket line before a camp

`buildPicketLine` of `geometry/towns/wagon-camp.js`. Where the beasts and the wagons of a camp stand: horses along a picket line, and wagons drawn up as a fort or a park.

```js
import { buildPicketLine } from 'roamwright/geometry/towns/wagon-camp.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const shelters = [],
  sentries = await buildPicketLine({
    zone: { x: 0, z: 0, width: 200, depth: 40 }, // metres
    random: mulberry32(6),
    onShelter: (x, z, yaw, look) => shelters.push({ x, z, yaw, look }),
  });
```

**Gives back:** Sentries and walkers along the picket line. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js).

## A range of mountains

`createMountainRanges` of `math/land/mountain-ranges.js`. Add seeded hills, ridges and escarpments to a terrain height function. `createMountainRanges` samples relief and loose rock for the same location.

```js
import { createMountainRanges } from 'roamwright/math/land/mountain-ranges.js';

const mountains = createMountainRanges(42);
mountains.layout([{ crest: [[0, 0, 0.6], [120, 40, 1]], wide: 50, h: 90, rough: 0.8 }]);
const elevation = 12 + mountains.heightAt(80, 25);
const looseRock = mountains.surface.scree;
```

## A real place from its map: heights, shores, streets, house plans

`openMapPlace` of `geometry/maps/map-place.js`. A place made from map data, on the page: its ground, the country past it, and what stands in it, a tile at a time. Workers lay the place out and work the ground, the houses and the woods out of it (`mapPlaceJobs`), so that a district of several kilometres a side comes to stand while the page goes on drawing; the page keeps the ground's sheet and asks for the rest as it is wanted.

```js
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';

// a slope down to the sea, a height every 40 m, and one street
const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
const streets = [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }];
const place = await openMapPlace({ data: { heights, streets }, seed: 7 }); // with `pool`, the work is done by workers
place.faults; // what in the map cannot be so, each in words
```

**Gives back:** The place, its ground baked. **Shown by:** [from-map.js](../../examples/from-map.js).

## A room furnished by its use, in a style of my own

`furnishRoom` of `geometry/rooms/room-uses.js`. A room furnished by its use: a study, a bedchamber, a hall to eat in. A use is a list of what stands in such a room and where, and a style is told to all of it at once. A world gives a use of its own as a list like these, with its own kinds in it.

```js
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';

const room = startRoom('hall', { x: 0, z: 0 });
furnishRoom(room, 'diningHall', { wide: 6, deep: 5, style: { wood: 0x5a4030 } });
```

**Gives back:** What stands where, and where in the world a flame burns, `[x, y, z]`, for the page's lamps. **Shown by:** [scenes-room.js](../../examples/scenes-room.js).

## A running herd's look, shared by several herds

`bindRunLook` of `rendering/animals/herd-run-poses.js`. What a running herd's look is drawn from: its cast poses put on the card, a table a level (rendering/bodies/pose-table.js).

```js
import { bindRunLook } from 'roamwright/rendering/animals/herd-run-poses.js';

const lookOf = arrays => bindRunLook(arrays); // `arrays` from a worker's `runArrays`: bound once, however many herds draw from it
```

**Gives back:** Each level's standing geometry (`stand`, and in `stands` how many ways it stands: the first poses of its table), the table itself and its rows of poses for the paces and the cues.

## A sky, a storm on the horizon, a bank of cloud or a gateway of a realm unlike the land

`createRealmAir` of `rendering/world/realm-air.js`. What stands in the air of a place that is not of this world: a sky of strange stars, a ring of storm or fire on every horizon, a heavy bank of cloud, the veil of mist in a gateway. Each is the engine's own (`star-sphere`, `storm-wall`, `cloud-bank`, `portal-veil`), bound once to a world's camera, clock and light, so that a place says only what is its own.

```js
import { PerspectiveCamera } from 'three';
import { createRealmAir } from 'roamwright/rendering/world/realm-air.js';

const air = createRealmAir({ camera: new PerspectiveCamera(), clock: () => seconds, day: () => 1, light: () => 1 }),
  stars = air.strangeSky(worldGroup, { stars: 400 }),
  veil = air.gatewayVeil(worldGroup, { x: 0, y: 0, z: -8, yaw: 0 });
stars();
veil();
```

## A small world of its own: a square of ground, the land that runs on round it to the horizon, and its waters

`createCountryside` of `rendering/world/countryside.js`. The open country of a place that is a small world of its own, far from any other: its square of ground, the land that runs on round it into the haze, finer ground where a small thing needs it, and its waters.

```js
import { Group, MeshStandardMaterial } from 'three';
import { createCountryside } from 'roamwright/rendering/world/countryside.js';

const island = new Group(),
  sand = new MeshStandardMaterial({ vertexColors: true }),
  country = createCountryside({ ground: sand, water: () => material });
country.ground(island, { x: 0, z: 0, size: 160, cells: 32, heightAt: groundAt, tint: () => [170, 150, 110], reach: 2000 });
country.sea(island, { x: 0, z: -900, width: 1800, depth: 900, y: 0.4 });
```

## A thing set down in a room, barring the way and holding what stands on it

`furnish` of `geometry/rooms/furnish.js`. Sets a thing down in a room (`startRoom`): one of the engine's kinds, or a world's own. What it does to the room it stands in is worked out from its shape, so a new kind has it too: it bars a walker's way, keeps the light from what is behind it, and has its tops told, for people to keep out of and lay their arms on.

```js
import { furnish } from 'roamwright/geometry/rooms/furnish.js';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';

const room = startRoom('study', { x: 0, z: 0 });
const { board } = furnish(room, 'table', { x: 1, z: 0.5, yaw: 0.2, wide: 1.6 });
furnish(room, 'jug', { on: board.top, x: 0.3 });
```

**Gives back:** The joints of its parts, for `on`.

## A thing stood on open ground, its shade under it

`standOnGround` of `geometry/props/on-ground.js`. Stands a thing out of doors: one of the engine's kinds, or a world's own, in the builders of a house kit, with the soft shade on the ground under it that a room's own light gives it indoors. `furnish` is the same for a room.

```js
import { standOnGround } from 'roamwright/geometry/props/on-ground.js';

standOnGround(kit, 'barrel', { x: 2, z: -1 });
standOnGround(kit, 'crate', { x: 2.8, z: -1, yaw: 0.3, wood: 0x6d583f });
```

**Gives back:** The joints of its parts. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## A town that keeps room for the films played in it

`sceneClearing` of `runtime/films/scene-clearings.js`. What a film needs kept clear where it plays: the spots its people stand on, walk to and are struck at, and its camera's ways. A town that is planned round its story asks for these before it sets a house or a tree down.

```js
import { sceneClearing } from 'roamwright/runtime/films/scene-clearings.js';

const { spots } = sceneClearing({ cast: { smith: { p: [2, 1] } }, steps: [[3, 'move', 'smith', 5, 1, 2]], cam: [] });
spots; // [[2, 1, 0], [5, 1, 0]]
```

**Gives back:** `spots` as `[east, south, up]` from the film's place, metres.

## A valley, an island or a land of your own height function, with its roads

`createWorldLand` of `rendering/world/world-land.js`. The land of a small world in one call: its ground, the roads that lie on it, and a sea if it has one. Without a word about it, a green valley: hills round a level middle as wide as what stands there.

```js
import { createWorldLand } from 'roamwright/rendering/world/world-land.js';

const land = createWorldLand({ parent: worldGroup, roads: [{ line: [[-50, 0], [50, 0]], width: 6 }], seed: 7 });
const y = land.groundAt(12, -4); // the height people, houses and the visitor stand at
```

**Gives back:** `groundAt` reads the ground as it is drawn; `update`, once a frame, moves the sea.

## A waterfall

`createRiverFalls` of `rendering/water/river-falls.js`. The falls of a world's rivers, from their lines: the falling water, its wet rock and mist (`rendering/water/falling-water`), and the boulders beside it, all the falls that run by one clock in one set of materials.

```js
import * as THREE from 'three';

const ground = (x, z) => 30 - Math.min(30, Math.max(0, x) * 2);
const points = Array.from({ length: 40 }, (_, i) => [-60 + i * 4, 0]);
const levels = points.map(([x, z]) => ground(x, z) + 0.3);
const addFalls = createRiverFalls({
  stone: { geometry: new THREE.DodecahedronGeometry(), material: () => new THREE.MeshStandardMaterial() },
  colours: { wet: [0.2, 0.18, 0.15], dry: [0.4, 0.36, 0.3], driftwood: [0.4, 0.4, 0.36] },
});
const [falls] = addFalls(new THREE.Group(), { rivers: [{ points, levels, width: 8 }], ground, clock: { value: 0 } });
console.log(falls.length); // 1
```

**Gives back:** Puts the falls of rivers that are seen together into `parent`, one mesh of each kind for them all, and returns the reaches where each river falls, for its ribbon to give way there: `rivers` as `createWaterfalls` takes them (a river may give its water's `surface` at a share of its line, 0 to 1, in place of `levels`, and need give no `seed`), `ground` the rock's height at a place, `clock` the uniform with the water's time, and `shape` changes to the shape of the falls.

## A whole quarter of a town of today

`planQuarter` of `geometry/towns/city-quarter.js`. A whole quarter of a town of today from a seed: its streets with a quay along a river, which houses stand on which plots, and what stands on the pavements. A world may give its own street lines instead. This module decides and lists; the faces are made one piece at a time by `buildQuarterPiece` and `buildHouse`, on a worker or over frames. Worker-safe.

```js
import { planQuarter, buildQuarterPiece } from 'roamwright/geometry/towns/city-quarter.js';

const quarter = planQuarter({ seed: 7 });
quarter.houses.length; // each a description for `buildHouse`
buildQuarterPiece(quarter, quarter.pieces[0]); // the faces of one street, crossroads, yard or row of lamps
```

**Gives back:** `houses`: descriptions for `buildHouse`, each with its middle `x` and `z`; `landmarks`: each in its place; `fittings`: `{ items, trees }` (`planFittings`); `pieces`: everything else to be built. **Shown by:** [modern-town-landmarks.js](../../examples/modern-town-landmarks.js), [modern-town-people.js](../../examples/modern-town-people.js).

## A wood

`scatterTrees` of `rendering/batches/scatter-instances.js`. Instanced foliage and scenery scattering: binds worker-safe placements from `planScatterInstances` into `THREE.InstancedMesh` pools for arbitrary geometries, plant-kit trees, and grass tussocks.

```js
import { scatterTrees } from 'roamwright/rendering/batches/scatter-instances.js';

const wood = scatterTrees({ parent: scene, seed: 7, attempts: 200, groundAt: () => 0, sample: () => [Math.random() * 80, Math.random() * 80] });
wood.total; // how many found a place
```

**Gives back:** `meshes`, `material`, `total`, `dispose`. **Ends:** `dispose()`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [scenes.js](../../examples/scenes.js).

## An army or a herd of great beasts, hundreds of them

`createStrideHerd` of `rendering/animals/stride-herd.js`. Hundreds of one beast in a few draws, each as fine as its distance asks: a figure is baked standing and at the moments of its stride in every one of its skins, and each of the herd is an instance of one of them (rendering/animals/frame-beasts.js).

```js
import * as THREE from 'three';
import { saurianAtOnce } from 'roamwright/geometry/animals/saurian-body.js';
import { SAURIAN_MANNERS, THEROPOD } from 'roamwright/geometry/animals/saurian-builds.js';
import { saurianMoment } from 'roamwright/motion/animals/saurian-pose.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createSaurianFigure } from 'roamwright/rendering/animals/saurian-figure.js';
import { createStrideHerd } from 'roamwright/rendering/animals/stride-herd.js';

const herd = createStrideHerd({
  skins: async () => [2, 1].map(level => saurianAtOnce(THEROPOD, { level })), // from the finest to the lightest
  figureOf: (far, near) =>
    createSaurianFigure({ build: THEROPOD, manner: SAURIAN_MANNERS.theropod, prepared: [far, near], material: creatureMaterial(true) }),
  momentOf: ({ rig }, phase, moving) => saurianMoment(rig, phase, moving),
  stride: 3.1,
  from: [0, 12],
  camera,
  warmShaders: () => Promise.resolve(),
  material: () => creatureMaterial(true),
});
await herd.ready();
const herdOf800 = herd.make(new THREE.Group(), 800); // rendering/animals/frame-beasts.js says how each is put in its place
```

**Gives back:** `ready` bakes it, once, a step at a time, with `breathe` between them; `make` then puts `count` of them into a group and gives what moves each.

## Birds over a harbour or a field

`createBirdFlock` of `rendering/animals/bird-flock.js`. Flocks of birds of a kind (geometry/animals/bird-kinds.js): feathered and near, or a speck in the sky, each instance by how far off it is. Every bird is skinned on the graphics card from two rows of its kind's poses (motion/animals/bird-rows.js) and flown by motion/animals/bird-flight.js.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';

const gulls = createBirdFlock({ count: 9, kind: 'gull', lens: camera, random: mulberry32(7) });
scene.add(gulls.mesh);
gulls.update(0, 26, 0, 40, 8, seconds, 9); // round (0, 26, 0), 40 m wide and 8 m deep, at 9 m a second
```

**Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## Boulders, dead trees, driftwood or scrub scattered over open country, each on the ground and off the road

`strewThings` of `geometry/props/strewn-things.js`. Things strewn over open country, many of one kind and no two of a size: boulders the ice left, broken trees behind a shore, scrub on a pass. Each stands on the ground where it is, off the roads and out of what must stay clear. For thousands of small stones there is the `scree` of `rock-kinds.js`, which shares its shapes; for a set's own rows, in a ring, of several kinds by turns or each looking a way, `strewnRows` of `strewn-rows.js`. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { strewThings } from 'roamwright/geometry/props/strewn-things.js';

const kit = createHouseKit({ shapes: createUnitShapes() }).kitNew();
strewThings(kit, [{ kind: 'boulder', x: 0, z: 0, wide: 60, deep: 40, count: 12, least: 0.6, most: 4, told: { moss: 0x69704a }, bars: 1.4 }], {
  groundAt: (x, z) => 0.1 * x,
  keeps: (x, z) => Math.abs(z) > 3, // the track
  block: ({ x, z, r }) => {}, // for the world's colliders
});
```

**Gives back:** Where each of them stands.

## Buildings of my own kinds on a stage, from a list, with what stops a visitor

`raiseHouses` of `geometry/towns/raised-houses.js`. Houses stood on a set from rows of data: each a kind told with `defineKind('house', ...)`, on the ground where its row says, with what stops a visitor, and the steps and floors that carry one, handed to the set. A set is any stage that knows its ground and holds a kit (`createSetFrame`, runtime/loading/lazy-sets.js).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { raiseHouses } from 'roamwright/geometry/towns/raised-houses.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('house', 'tollHouse', { title: 'Toll house', recipe: { walls: { part: wallMass, wide: 6, deep: 5, high: 7 } } });
const houses = createHouseKit({ shapes: createUnitShapes() });
const space = { ground: () => 0, group: null };
const set = createSetFrame({ space, origin: { x: 100, z: 40 }, createKit: houses.kitNew });
raiseHouses(set, [{ kind: 'tollHouse', x: 8, turn: Math.PI / 2 }], houses);
console.log(set.solid); // for the colliders
```

**Gives back:** The joints of each one's parts, by their names.

## Cliffs that are rock and not a stretched slope

`createCliffFaces` of `geometry/land/cliff-faces.js`. The cliffs of a tableland (`geometry/land/mountain-climate.js` `createTableland`) as rock. A land's mesh has a point every few metres, so a wall of a hundred metres stands on two or three of them: its rim is cut into teeth by the grid and its face is as smooth as a drum. Each cliff is given a mesh of its own here, laid along its rim: rows of points at the partings of its beds, a column every few metres. Hard beds stand out and soft ones step back under them, joints open into clefts that notch the rim, stretches have fallen out and lie as scree at the foot (`geometry/land/cliff-rock.js`), and the rim is worn round, each stretch by its own amount.

```js
import { createCliffFaces } from 'roamwright/geometry/land/cliff-faces.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

// a round mesa 120 m high and 400 m wide on a plain
const cliffs = createCliffFaces({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
const outline = Array.from({ length: 48 }, (_, i) => [200 * Math.cos((i * Math.PI) / 24), 200 * Math.sin((i * Math.PI) / 24)]);
const distance = (x, z) => 200 - Math.hypot(x, z);
const heights = Float32Array.from({ length: 101 * 101 }, (_, k) =>
  120 * Math.min(1, Math.max(0, 0.5 + distance((k % 101) * 6 - 300, Math.floor(k / 101) * 6 - 300) / 16)),
);
const sheet = { x0: -300, z0: -300, spacing: 6, stride: 101, heights };
const faces = cliffs.layFaces([{ outline, distance }], sheet);
cliffs.adopt(faces, sheet); // from now on cliffs.heightAt(x, z) is the rock's height
```

## Country that runs on past my land, to the horizon

`createWildCountry` of `geometry/land/wild-country.js`. Country that goes on for ever: where woods stand and how lush the ground lies at any place, worked out from the place alone, with no grid laid out first. For the ground past a land's edge, which is seen for kilometres and never baked, and for a land whose every thread asks after its woods. The ground's shader draws the same country pixel by pixel from the same numbers (`rendering/land/wild-country-surface.js`), so the trees planted by this stand in the woods it paints. Woods gather in the hollows of the land's own swells and leave the crowns bare; a land with finished heights to read has `open-country.js`, which knows its slopes and streams too.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wild = createWildCountry({ noise: createNoise(7), look: { woods: 0.2 } }); // a fifth of it wooded
const { wood, lush } = wild.at(5200, -8100, {}); // anywhere, however far, with nothing laid out first
```

**Gives back:** `at` fills `out`: `wood`, 0 to 1, thinning at its ragged edge, and `lush`, -1 (parched) to 1; `bare` makes a place that much less a wood's (a steppe's edge). `least` and `look` are what the shader is made with.

## Cranes, gates, bridges or engines that work by themselves in a place of my own

`createMachines` of `rendering/machines/machines.js`. Machines that work by themselves where they stand: cranes, gates, bridges, lifts, engines of war, each by the hour, the wind or its own round (motion/machines/machine-work.js). All of one make are drawn together, each part of them once, so ten cranes cost the draws of one.

```js
import { createMachines } from 'roamwright/rendering/machines/machines.js';

const works = createMachines({
  parent: scene,
  groundAt,
  machines: [
    { kind: 'jibCrane', x: 6, z: -4, options: { burden: { of: 'crate' } } },
    { kind: 'gate', x: 0, z: 12, works: state => void (state.open = state.hour > 7 ? 1 : 0) },
  ],
});
works.update(seconds, { hour: 9 }); // each frame
```

**Costs:** a draw for each part that moves and one for what stands still, however many machines of one make; more where a kit has several materials **Shown by:** [small-world-town.js](../../examples/small-world-town.js).

## Farms scattered over a country, each at the end of a track of its own

`planFarmsteads` of `geometry/towns/farmstead-plan.js`. Where the farmsteads of an open country stand, as plain numbers: of the sites its data gives, those that are dry, level and out of others' way, each turned to the nearest road with a grassy track from its gate down to it. A world lays the tracks with its roads, keeps its meadow off the yards and raises each yard (`planFarmyard`, farmyard-plan.js). Worker-safe.

```js
import { planFarmsteads } from 'roamwright/geometry/towns/farmstead-plan.js';

const roads = [{ w: 5, pts: [[-300, 0], [300, 0]] }];
const { farms, tracks } = planFarmsteads([{ x: 40, z: 90 }], { roads, ground: () => 4, wet: () => false });
console.log(farms[0].angle, tracks[0].pts); // it looks down to the road
```

**Gives back:** The yards, their fronts turned `angle` radians; the tracks to them, as roads; and the ground a meadow keeps off, as roads of no length.

## Furniture and small things on a stage, from a list, with what stops a visitor

`standThings` of `geometry/props/things-on-set.js`. Things stood on a set from rows of data, each on the ground under it, with what stops a visitor handed to the set: the furniture of a hawker's place, what lies about a yard. A set is any stage that knows its ground and holds a kit (`createSetFrame`, runtime/loading/lazy-sets.js); `raiseHouses` does the same for houses.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standThings } from 'roamwright/geometry/props/things-on-set.js';
import { createSetFrame } from 'roamwright/runtime/loading/lazy-sets.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const space = { ground: () => 0, group: null };
const set = createSetFrame({ space, origin: { x: 100, z: 40 }, createKit: houses.kitNew });
standThings(set, [
  { kind: 'marketShade' },
  { kind: 'table', x: 1.6, z: -0.5, stops: [0.8, 0.45], told: { wide: 1.5, wood: 0x614436 } },
  { kind: 'jug', x: 1.4, up: 0.76, z: -0.5 },
]);
console.log(set.solid); // for the colliders
```

**Gives back:** The joints of each one's parts, by their names.

## Geese or cranes flying over in a V

`createBirdSkeins` of `rendering/animals/bird-skeins.js`. Long-necked birds that pass over in arrowheads, high and far off: cranes, geese, swans on their way. Each is a handful of triangles, seen from below as from above, and all the skeins of a sky are one draw. (Birds that wheel or perch: `createBirdFlock`, `bird-flock.js`.)

```js
import * as THREE from 'three';
import { createBirdSkeins } from 'roamwright/rendering/animals/bird-skeins.js';

const { update } = createBirdSkeins({ parent: new THREE.Group(), skeins: [{ x: 0, y: 60, z: -200, count: 11 }] });
update(12.5); // each frame, the seconds that have passed
```

**Gives back:** `mesh`, `update`, `dispose`. **Ends:** `dispose()`.

## Grass over the open country of a world that has no fields there

`createOpenGrass` of `geometry/plants/open-grass.js`. The grass of an open country, cell by cell round the eye: from what its ground is like at a place it says which tuft stands there, how high, how dry and in what colour, and what else has its place among them: tide wrack on a shore, a wood's ferns, flowers, dead leaves where nothing grows. What a tuft patch asks (`rendering/plants/plant-tuft-patch.js`). Two countries to begin from: `OPEN_GRASS.meadow`, and `OPEN_GRASS.steppe`, whose grass stands in thin bunches, cured to straw. Worker-safe, and nothing is allocated for a tuft.

```js
import { createOpenGrass } from 'roamwright/geometry/plants/open-grass.js';

const noise = (x, z, seed) => 0.5 + 0.5 * Math.sin(x * 12.9 + z * 78.2 + seed);
const tuftAt = createOpenGrass({
  noise,
  ground: () => 2,
  depth: () => -5, // metres of water: dry land
  coverAt: (x, z, out) => Object.assign(out, [0.1, 0.4, 0, 0]),
  colorAt: (x, z, out) => Object.assign(out, [90, 110, 60]),
});
const tuft = {};
if (tuftAt(3, 4, 0.7, 0.6, 8, 11, tuft, 0.36)) console.log(tuft.plant, tuft.tall);
```

**Gives back:** Writes the tuft of a cell at (x, z) into `tuft`, or gives back false where there is none: `chance` and `mix` its two draws in 0 to 1, (ix, iz) the cell, `cell` its size.

## Ground from a function that gives its height

`createHeightfieldMesh` of `geometry/land/heightfield.js`. Build, sample and refine regular terrain grids in local X/Z coordinates. Heights follow the triangles used to render the surface.

```js
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';

const land = createHeightfieldMesh({
  size: 400,
  heightAt: (x, z) => 6 * Math.sin(x / 40) * Math.cos(z / 50),
  colorAt: (x, y, z, up, out) => out.set(up > 0.9 ? 0x6b7f4b : 0x7c7970), // grass where it is level, rock where it is steep
});
scene.add(land);
```

**Gives back:** The ground, with vertex colours and `receiveShadow` set; sample it with `heightfieldSampler`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js), [scenes.js](../../examples/scenes.js).

## Ground many kilometres wide, fine underfoot and coarse far off

`terrainChunks` of `geometry/land/terrain-chunks.js`. Render a heightfield in chunks and change each chunk’s mesh resolution as the camera moves.

```js
import * as THREE from 'three';
import { terrainChunks } from 'roamwright/geometry/land/terrain-chunks.js';

const update = terrainChunks(scene, land, material, { camera, createBatch: with_ => new THREE.BatchedMesh(64, 1e6, 2e6, with_) });
// each frame
update();
```

## How far any place lies from a town's wall or a lake's shore

`polyField` of `geometry/ground/outline-grid.js`. How far any place is from a closed outline on the ground (a city's wall, a lake's shore), worked out once on a grid and then read.

```js
import { polyField } from 'roamwright/geometry/ground/outline-grid.js';

const wall = [
    [-200, -150],
    [220, -160],
    [240, 170],
    [-190, 180],
  ],
  fromWall = polyField(wall, 10, 60); // read sixty metres round it and more
fromWall(0, 0); // metres, less than nought inside
```

## How far any point lies from the shore

`createShoreGrid` of `geometry/ground/shore-grid.js`. Measure signed distance to a land outline directly or bake distances for repeated shoreline queries.

```js
import { createShoreGrid } from 'roamwright/geometry/ground/shore-grid.js';

const shore = createShoreGrid();
shore.layOutShore(-8, -8, 1, 17);
shore.bakeShore([[[-4, -4], [4, -4], [4, 4], [-4, 4]]]);
const inland = shore.shoreDistance(0, 0); // 4 metres
const offshore = shore.shoreDistance(6, 0); // -2 metres
```

## Many of one thing strewn about, in a ring or along a line, from one row of data

`strewnRows` of `geometry/props/strewn-rows.js`. Rows for `standThings` out of one line of data: so many of a thing strewn round a place, set in a ring or laid along a line, each turned and sized by its own chance. The same seed lays the same rows. What country grows and sheds by itself, built straight into a kit: `strewThings` of `strewn-things.js`. Worker-safe.

```js
import { strewnRows } from 'roamwright/geometry/props/strewn-rows.js';

// twenty skulls in a ring that look out, and graves over the slope beyond them
const rows = [
  ...strewnRows({ kind: 'skull', count: 20, from: 8, to: 10, even: true, faces: 'out', seed: 3 }),
  ...strewnRows({ kind: 'grassyGrave', count: 46, from: 11, to: 50, seed: 4, between: { long: [1.9, 2.5] }, among: { earth: [0x7c7a4a, 0x6e7046] } }),
];
```

**Gives back:** The rows, in the order of its kinds.

## Monkeys on a roof, a cliff or a ship

`createPrimateTroop` of `rendering/animals/primate-troop.js`. A troop of small apes that live where a place puts them, on a ledge, a roof or a ship's rail: each sits, scratches and looks about by itself, in a coat as fine as its distance asks.

```js
import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
import { createPrimateTroop } from 'roamwright/rendering/animals/primate-troop.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const look = { breed: 'ape', h: 0.4 },
  [far, near] = atOnce(canineWork(look, 1)).map(geometryOf);
const troop = createPrimateTroop([[0, 2, 0, 0], [1.5, 2, 0.3, 1]], { look, skins: Promise.resolve([near, near, far]), material: creatureMaterial(), random: mulberry32(3) });
scene.add(troop.mesh);
troop.shift({ x: 0, z: 0 }, 0, camera.position); // each frame
```

**Gives back:** What is drawn of them, and what sets each in its place and lets it live. On a moving deck the eye and the spots share the hull's frame.

## Mountains and hills worn by rain and weather, with the roads and places on them left as built

`weatherLand` of `geometry/land/weathered-land.js`. What weather makes of a land's finished heights, all of it in one call: its mountains' flanks cut by their own water (`carved-flanks.js`), the rain's gullies and what it lays down at their feet (`erosion.js`), and the tops rounded (`worn-tops.js`). What people built is left: no mountain is cut near a kept place or a road, and the rain's wear is taken off the roads again.

```js
import { weatherLand } from 'roamwright/geometry/land/weathered-land.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const width = 65,
  heights = Float32Array.from({ length: width * width }, (_, k) => 120 * Math.sin((Math.PI * (k % width)) / 64)),
  wild = new Float32Array(width * width).fill(1); // how far each point may be worn, 0 to 1
weatherLand(heights, width, wild, { spacing: 8, noise: createNoise(7).vnoise, hash: createHash(7), random: mulberry32(7) });
```

**Gives back:** The same heights.

## Mountains with gullies, broken crests and scree at their foot

`carveFlanks` of `geometry/land/carved-flanks.js`. Cuts a range's smooth flanks as water and frost do, once its heights lie in a grid: gullies that gather downhill, ridges between them under a broken crest, strong beds left as ledges, broken rock heaped against the faces and washed out in fans at the foot. A wall that stood sheer is first laid back to what its rock bears. The weather rounds the crests and tops, weak rock more than strong, and no hollow is left without a way out for its water. `mask` keeps what must not move, a road or a town: nothing is changed where it is 0. Every figure stands in `CARVED_FLANKS`, in metres for mountains some hundreds of metres high, and `shape` replaces any: `weathers` says how sharp a crest may be, `springs` how far the gullies lie apart, `scree` what lies at the foot. Lower mountains want them smaller by as much. Worker-safe. It asks for a grid of a few metres between points.

```js
import { carveFlanks } from 'roamwright/geometry/land/carved-flanks.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';

const width = 129; // points a side, 8 m apart: here a bare cone 400 m high, cut in place
const heights = Float32Array.from({ length: width * width }, (_, k) => {
  return Math.max(0, 400 - 0.9 * 8 * Math.hypot((k % width) - 64, Math.floor(k / width) - 64));
});
const mask = new Float32Array(width * width).fill(1); // 0 where a road or a house stands
const { vnoise } = createNoise(42);
carveFlanks(heights, width, mask, { spacing: 8, noise: vnoise, hash: createHash(42) });
```

**Gives back:** How far each vertex is a flank that was cut, 0 to 1. **Costs:** A sheet of 1025 by 1025 points takes a second or two: make it in a worker.

## One person as you want them, among many

`planPeople` of `motion/towns/people-rows.js`. People told one by one: a row of data says where somebody stands, where they walk and how they look, and becomes what a crowd system takes. Each is a crowd of one, in a uniform of their own, so that their colors are theirs and nobody else's, and a lower quality leaves them out last.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { planPeople } from 'roamwright/motion/towns/people-rows.js';
import { createCrowdSystem } from 'roamwright/rendering/people/crowd-system.js';

const rows = [{ name: 'The smith', x: 4, z: -7, hair: 0x2a5fd0, build: 1.2 }, { x: -20, z: 1, walk: [[30, 1]], look: 'basket' }];
const { people, kinds } = planPeople({ rows, random: mulberry32(7) });
const crowds = createCrowdSystem({ scene, camera, renderer, kinds });
for (const { list, clothes, x, z, reach, kind, uniform } of people)
  crowds.addCrowd(list, { tones: clothes, x, z, range: reach + 300, kind, uniform });
```

**Gives back:** `people`: a crowd for each, `reach` how far from (x, z) they go; `kinds`: the list for the crowd system, the one given with these people's own words over it.

## People about a place, without planning each

`standWorldPeople` of `rendering/world/world-people.js`. The people of a small world in one call: who is about, some told one by one (`planPeople`) and as many more as are asked for (`planRoadWalkers`), drawn and moved by the engine's crowds, their bodies made by workers so that the page goes on meanwhile.

```js
import { standWorldPeople } from 'roamwright/rendering/world/world-people.js';

const people = standWorldPeople({ parent: worldGroup, camera, renderer, spaces, groundAt, roads, homes, count: 20, workers });
await people.ready; // their bodies have come from the workers
people.update(1 / 60, sky.env.lightDir); // each frame
```

**Gives back:** `ready` is kept once they stand: until then `update` does nothing; by its hour of the day most of those along the roads go in at night, and those of the list stay. `follow` takes a level of `createWorldQuality`: the share of the people shown, and how far out they keep their detail.

## Rock faces on the steep walls of a land's mesas, with its roads and rivers left as they run

`createLandCliffs` of `geometry/land/land-cliffs.js`. The cliffs of a land's benches, and of the mesas in its dry basin, as rock: which walls are too steep for the points of its sheet, and where each of them is given a face (`cliff-faces.js`). What people cut or built keeps its ground: no rim is worked where a road climbs the wall or a river falls over it, a wall's foot is left where a road runs along it, and so is every wall the land names.

```js
import { createLandCliffs } from 'roamwright/geometry/land/land-cliffs.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const cliffs = createLandCliffs({ vnoise: createNoise(7).vnoise, hash2: createHash(7) });
cliffs.has({ benches: [{ lip: 4 }] }); // true: a wall 8 m through is steeper than a sheet can show
```

**Gives back:** `has` says whether a land (its `benches`, and a `desert`) has cliffs that are given faces. `layFaces` lays them over its baked sheet: `land` its data (`benches`, `roads`, `rivers`, and `keptWalls`, the places whose walls keep the land's own ground, each [x, z, metres round it, metres over the wall's foot, or none for the whole of it]), `worn` the metres weather has worn the rims (`land-benches.js`); the faces survive structured cloning. `laying` notes that a land's faces are being laid, `adopted` settling once they are, and `standOn` then stands copies of models (`matrices`, sixteen numbers each) on them.

## Rocks and buildings that nobody flies into, for as long as their space stands

`markSolid` of `rendering/towns/standing-solids.js`. What nobody flies into in the spaces of a world: its great rocks and its buildings, each kept in the registry of solids (`motion/solids/keep-out.js`) for as long as its space stands. A rock is taken as filled, by distances baked from its mesh (`motion/solids/solid-field.js`); a building stops a flyer with its own drawn faces (`motion/solids/solid-shell.js`), so its doors, gates and courts are open. Walkers have their own walls and floors on all of them.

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

## Seas, lakes, rivers and harbours that mirror what stands over them

`createMirroredWaters` of `rendering/mirrors/mirrored-waters.js`. The waters a planar reflection is offered, of a whole land or of a single coast: how each is sampled (`planar-water-bodies.js`), from how far and how high its reflection still counts, and what it is weighed by against the others in view. Hand it the reflection's own `registerWater`; from then on the mirror belongs, frame by frame, to the water that fills most of the view.

```js
import { createMirroredWaters } from 'roamwright/rendering/mirrors/mirrored-waters.js';
import { createPlanarReflection } from 'roamwright/rendering/mirrors/planar-reflection.js';

const { registerWater } = createPlanarReflection({ camera, renderer, scene, drawnSize }),
  mirrored = createMirroredWaters({ registerWater, materials: () => [water.material] });
mirrored.openWater({ id: 'bay', space: 'coast', level: 0, uniforms: water.material.uniforms, minX: -900, maxX: 900, minZ: 0, maxZ: 1400, groundAt });
```

**Gives back:** `landWaters` offers all of the land's, once it is baked: its `sea` level, and the uniforms of its `open` water and of its `streams`. `openWater` offers one water by itself, a coast, a harbour or a flood: `id`, the `space` it lies in, `level` in metres where it is sampled, `levelNow` its level now for one that rises, `stands` whether it stands at all now, its `uniforms`, more `materials` of its own, `minX`, `maxX`, `minZ` and `maxZ` where it is looked for, a point every `step` metres, where `groundAt` lies under it, and none further than `maxCellDistance` metres from the eye (0 for no limit).

## Still pools lying about on ice, rock or mud

`createOpenPools` of `rendering/water/open-pools.js`. Pools that lie in the open and only mirror the sky: melt on an ice field, rain on a flat rock, brine on a salt pan. Each has a ragged outline of its own and thins out to nothing at its edge, so that it lies in the ground and not on it. All of them are one draw.

```js
import * as THREE from 'three';
import { createOpenPools } from 'roamwright/rendering/water/open-pools.js';

createOpenPools({ parent: new THREE.Group(), pools: [{ x: 0, y: 0.05, z: -12, wide: 14, deep: 9 }], sky: 0x8a96a0, depth: 0x4a5a64 });
```

## Street lamps at night, whose light falls on what is about them

`standWorldLamps` of `rendering/world/world-lamps.js`. The street lamps of a small world: posts along its roads, or where its author wants them, that are lit at dusk and light the ground, the houses and the people about them. Their light lies in one small picture of the ground that all these read, so ten lamps cost what one does.

```js
import { standWorldLamps } from 'roamwright/rendering/world/world-lamps.js';

const lamps = standWorldLamps({ parent: worldGroup, camera, renderer, roads, groundAt, homes });
lamps.shineOn(worldGroup); // once all stands there, before it is first drawn
lamps.update(1 / 60, 1 - sky.env.day); // each frame
```

**Gives back:** `lamps`: where the flames are; `outlines`: the posts, for `addHouses`; `under` lets a material take their light before it is first drawn, and `shineOn` all lit materials below an object; `update` is told how dark it is, 0 by day to 1. **Ends:** `dispose()`. **Costs:** three draws and the points of light, however many lamps; one read of a texture for each point of a lit surface

## The bodies of my people and beasts made on a worker, not in a frame

`crowdJobs` of `geometry/people/crowd-jobs.js`. The bodies of a world's people and beasts made on a worker: some tenths of a second to a look, which no frame has.

```js
import { riderHorseWork } from 'roamwright/geometry/animals/animal-horse-body.js';
import { canineWork } from 'roamwright/geometry/animals/canine-body.js';
import { crowdJobs } from 'roamwright/geometry/people/crowd-jobs.js';

// people alone need no options; here with beasts of the world's own, and a horse under whoever rides one
const jobs = crowdJobs({
  beasts: { hound: look => canineWork(look) },
  beside: { horse: look => look.horse && riderHorseWork(look) },
});
// in the worker: attachWorker({ port: self, jobs }); (runtime/workers/worker.js)
```

**Gives back:** The jobs by name, for `attachWorker`: each gives its arrays, a promise of them, or work in steps.

## The coast of a land from a few points set down by hand

`createCoast` of `geometry/land/coastline.js`. A coast from a few hand-placed points. A land's outline drawn by hand is a polygon: straight for a kilometre, then a corner. `createCoast` answers the signed distance to the shore that nature would have made of it: corners worn round, headlands where the rock is hard and curved bays between them, small coves in rocky shores and long gentle lines on low sandy ones, skerries off the points, sand spits along the beaches, and a widened mouth with its bars where a river comes out.

```js
import { createCoast } from 'roamwright/geometry/land/coastline.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const coast = createCoast({
  noise: createNoise(7),
  outlines: [
    [
      [-900, -900],
      [900, -900],
      [900, 900],
      [-900, 900],
    ],
  ],
  area: { x0: -1500, z0: -1500, size: 3000 },
});
coast.distanceAt(0, 0); // metres from the shore, more than nought on land
```

**Gives back:** `distanceAt`: metres inland of the shore (negative out to sea); `rockAt`: how rocky the shore is there, 0 to 1; `drawnAt`: the distance to the outline as it was drawn.

## The colours and covers of a land's ground from its data: meadow, desert, woods, scree, snow

`createLandPainter` of `geometry/land/land-painter.js`. The ground of a land painted from its data: what grows and lies on each point of its sheet and in which colour, worked out from what the land's height function noted of the place (`land-site.js`). A land says which climate it has and where its woods, meadows, wastes, storm sand, screes, glaciers and snow lie; two painters take it from there, one for a dry land and one for a green one, and a third lays bare rock, scree and old snow by the slope once the heights are finished. The covers are the ones `createSheetGround` (`rendering/land/sheet-ground.js`) draws. Plain arithmetic, the same on a page and in a worker.

```js
import { createLandPainter } from 'roamwright/geometry/land/land-painter.js';
import { createLandSite } from 'roamwright/geometry/land/land-site.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const site = createLandSite();
const painter = createLandPainter({ noise: createNoise(7), site });
painter.layOut({ climate: 'temperate', waterLevel: 0, forests: [{ x: 0, z: 0, rx: 300, rz: 200 }] });

const sheet = { colors: new Uint8Array(3), cover: new Uint8Array(4) };
site.shore = 900; // metres inland
painter.paint(sheet, 0, 40, 20, 12, 1); // point 0, at (40, 20), 12 m up, clear of the water: a wood's floor
```

**Gives back:** `layOut` takes a land; `paint(sheet, k, x, z, height, land)` writes the colour and cover of point k, `land` 0 at the water's edge to 1 clear of it; `slope` is `createLand`'s; `townCover` the cover's town channel of the place in the record. The others say how far a place lies in the land's waste, blown sand, town grass, woods, or in zones of one's own (`growthCover(zones, x, z)`).

## The country round a land running on to the horizon as the land's own ground does

`createLandPastEdge` of `geometry/land/land-past-edge.js`. The country past the edge of a land, kept while the land is (`land-edge.js`): the land's own height function goes on past its sheet, so its coasts, ranges and rivers run out as they ran within it. The grid is laid out before the land's heights are worn, by a worker or here, and joined to the finished sheet when it is first asked for. Where the land has a further sheet of its own (`sheetBeyond`), the grid lies just under its rim and well under the rest of it.

```js
import { createLandPastEdge } from 'roamwright/geometry/land/land-past-edge.js';

const groundAt = (x, z) => 20 + 15 * Math.sin(x / 700) * Math.cos(z / 900),
  sheet = { id: 'home', x0: 0, z0: 0, size: 2048, spacing: 8 },
  past = createLandPastEdge({
    sheet,
    sea: () => 0,
    groundAt,
    shoreAt: () => 900,
    sheetHeightAt: groundAt,
    toneAt: here => Object.assign(here, { colors: [120, 130, 80], cover: [0, 90, 0, 0] }),
  });
past.heightAt(-300, 500); // the ground 300 m past the western edge
```

**Gives back:** `layOut` makes the grid of the land laid out, plain data with its `tones` for the ground's shader (`aEdgeTone`, `aEdgeCover`), on a page or in a worker; `take` has one that a worker made taken for the land `id`. `grid` is the grid joined to the finished sheet, laid out here where none was taken, and `heightAt` its ground, NaN within the land's sheet and off the grid.

## The ground plan of a buried town laid bare: streets, houses, canals, bridges

`planBaredTown` of `geometry/towns/bared-town.js`. What is left of a town once the sand or the sea has gone from over it: a grid of blocks with the plans of their houses, a great building here and there that filled its block, canals beside every few streets between their banks, and the stubs of the bridges. Lines on the ground and nothing else, for `wallFeet` (`footing-parts.js`) and a road's builder. Plain arithmetic, for workers and the page alike.

```js
import { planBaredTown } from 'roamwright/geometry/towns/bared-town.js';
import { wallFeet } from 'roamwright/geometry/props/footing-parts.js';

const town = planBaredTown({ from: [-80, -60], to: [80, 60], seed: 7 });
wallFeet(into, { lines: town.houses, groundAt });
wallFeet(into, { lines: town.banks, wide: 0.8, high: [0.35, 0.45], groundAt });
```

**Gives back:** Lines of walls, of canal banks, of the middles of canal beds, and across the bridges' stubs.

## The lush, the parched and the shaded reaches of open country in the ground's own colours

`colourOpenCountry` of `geometry/land/open-country-colour.js`. The tones of a land's open country laid over its sheet's own: lush and parched by the lie of the land and its soil, and the shaded floor of its woods (`open-country.js` says where each lies). What must keep its own colour (trodden, tilled, sandy, white, a face of rock) is the caller's to say. Plain arithmetic, for a worker as for the page.

```js
import { colourOpenCountry } from 'roamwright/geometry/land/open-country-colour.js';

const colors = new Uint8Array(9 * 3).fill(120),
  sheet = { heights: new Float32Array(9), colors, stride: 3, spacing: 4, x0: 0, z0: 0 },
  tones = { lush: [72, 94, 48], dry: [146, 134, 86], floor: [46, 60, 40], strength: 0.6 };
colourOpenCountry({ sheet, tones, at: (x, z, out) => Object.assign(out, { wood: 0, lush: 1 }), own: () => 1 }); // a meadow, lush all over
```

## The same face for somebody in all their clothes and years, and faces for everybody else

`giveKnownPeople` of `geometry/people/known-people.js`. The heads and bodies of a whole cast at once: everybody who can have one gets a face of their own from their seed and the words of their look, and whoever a world knows more of has that in every guise, the same person in each.

```js
import { giveKnownPeople } from 'roamwright/geometry/people/known-people.js';

const cast = { ada: { name: 'Ada', look: { garb: 'robe', skin: 0xb98f6e, h: 1 } }, ada_old: { name: 'Ada', look: { garb: 'fur', skin: 0xb98f6e, h: 0.97 } } };
giveKnownPeople(cast, { rows: { ada: { age: 0.6, traits: { nose: 1.3 } } }, called: { Ada: 'ada' } });
cast.ada_old.look.person.age; // 0.6, and her `faceSeed` is that of `ada`
```

**Gives back:** The same cast.

## Townspeople about their day, planned

`planTownsfolk` of `motion/towns/crowd-town.js`. Town pedestrian and twilight utility-crew planners: generates stallholders, well-goers, porters, terraced-avenue errand walkers, and twilight valve/station crews from town street-life records and layout predicates.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { planTownsfolk } from 'roamwright/motion/towns/crowd-town.js';

const people = planTownsfolk({
  rng: mulberry32(7),
  life: { routes: [{ sp: 1.2, pts: [{ x: -20, z: 0, w: 3 }, { x: 20, z: 0, w: 5 }] }] },
  bounds: { x0: -20, spanX: 40, z0: -4, spanZ: 8 },
  avenues: [0],
  crossLane: (lane, along, offset) => ({ x: offset, z: along }),
  walkers: 12,
});
people.length; // for `addCrowd` of a crowd system
```

**Gives back:** Plain crowd member descriptors ready for `addCrowd`. **Shown by:** [small-world-life.js](../../examples/small-world-life.js).

## Trees over a land, near and far

`standWorldTrees` of `rendering/world/world-trees.js`. Trees over a small world's open ground in one call: in groves with single trees between them, off the roads and clear of the houses, each drawn by how far off it stands (`standPlaceTrees`).

```js
import { standWorldTrees } from 'roamwright/rendering/world/world-trees.js';

const trees = standWorldTrees({ parent: worldGroup, camera, groundAt, size: 900, count: 500 });
trees.update(); // each frame
```

**Gives back:** `update`, once a frame; `ready`, with how many stand; `places`, where.

## Trees set down one by one, near and far

`standTrees` of `rendering/plants/stand-trees.js`. A stand of trees set down one by one where a place wants them: about a clearing, along a road, on a hill. Near the eye each is the whole tree, further off its lighter forms, so that a wood of hundreds costs what a grove does.

```js
import { standTrees } from 'roamwright/rendering/plants/stand-trees.js';

const placements = [[0, 0, 0, 1, 0], [6, 0, 2, 1.2, 1.4], [-5, 0, 4, 0.8, 3, 0.7]];
standTrees(worldGroup, { near: geometry, far: geometry }, placements, { material });
```

**Gives back:** The mesh, for one form alone.

## Water spouting out of a cracked dam, a leaking wall, a spout or a burst pipe

`waterJetArrays` of `geometry/land/water-jet.js`. Water that spouts out of a wall: where a dam leaks, a dyke fails, a pipe or a gargoyle lets go. Each jet leaves its hole at a speed and falls in an arc as a thrown thing does, spreading and tearing as it goes, round as seen from every side. Plain arrays, worker-safe; its marks are those of a waterfall (`waterfall.js`), so one material draws both. `createWaterJets` (`rendering/water/water-jets.js`) makes the meshes.

```js
import { waterJetArrays } from 'roamwright/geometry/land/water-jet.js';

const { position, fall, index } = waterJetArrays([{ x: 0, y: 6, z: 0, speed: 4, thick: 0.4, foot: 0 }]);
```

**Gives back:** `fall` as `waterfallArrays` gives it: metres across, seconds since it left, how far it is broken, how whole; `strikes`, where each lands, how broad it is there and with what speed.

## Where a place of the data stands, and where one arrives at it

`placeSpot` of `runtime/visitor/place-spot.js`. Where a place written as data stands: at its own spot, or so far from an anchor; and where one who travels there is set down.

```js
import { placeSpot } from 'roamwright/runtime/visitor/place-spot.js';

placeSpot({ off: [4, -10], arrive: [4, 2] }, { x: 100, z: 200 }); // { x: 104, z: 190, ax: 104, az: 202, aup: undefined }
```

**Gives back:** Metres; null without a spot or an anchor.

## Wild country to the horizon at the price of one small map

`createWildCountryMap` of `rendering/land/wild-country-map.js`. The slow part of a wild country (`wild-country-surface.js`) drawn once into a small map on the card: how lush the ground lies, how well it suits a wood, how far it lies in a farmed reach and how its fields' lines bend. All change over tens to hundreds of metres, and are a dozen layers of noise at every pixel otherwise; the ground's shader reads them here, and what is finer from a small tile of chance, the grain. A second layer holds the country itself as it looks from far off, for the pixels as wide as a point of the map, and a third the middle of it with its points closer together.

```js
import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createWildCountryMap } from 'roamwright/rendering/land/wild-country-map.js';

const country = createWildCountry({ noise: createNoise(7) }),
  tones = { lush: [62, 74, 38], dry: [122, 104, 66], floor: [44, 46, 28], strength: 0.6 },
  map = createWildCountryMap({ country, worldSeed: 7, tones, map: { centre: [0, 0], reach: 6000 } });
```

**Gives back:** `uniforms` are the ground shader's; `drawWith` has the map drawn just before `material` first is. **Ends:** `dispose()`.

## Windmills whose sails turn in the wind

`createHouseMovers` of `rendering/towns/house-movers.js`. The parts of houses that move: a windmill's sails, a watermill's wheel, a vane, a sign that swings. A kind of house says in `moves` how each of them turns (geometry/towns/house-kinds.js). All that have one shape are one instanced mesh, so a hundred mills cost what one costs in draws.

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

## Woods and patches of lush or parched grass that follow my hills and streams

`layOpenCountry` of `geometry/land/open-country.js`. What the lie of a land makes of its open country: where woods stand and where the ground is lush or parched. A wood keeps to the hollows, the foot of slopes, the shaded side of a hill and the banks of streams, on ground too steep or too wet to plough, and leaves the crowns bare; so a land seen from the air reads as country and not as one noise. Worked out once, on a coarse grid over the land's finished heights (`layOpenCountry`), and read between its points with a ragged edge of its own (`createOpenCountry`): the ground's colour and whatever is planted ask the same reader, so a wood seen from two thousand metres is the wood one lands beside. Pure arithmetic over a noise the world passes in: worker-safe, and the same place always gives the same land.

```js
import { createOpenCountry, layOpenCountry } from 'roamwright/geometry/land/open-country.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const { vnoise } = createNoise(7),
  grid = { x0: -600, z0: -600, spacing: 25, stride: 49 },
  hill = (x, z) => 30 * Math.sin(x / 170) * Math.cos(z / 140),
  heights = Float32Array.from({ length: 49 * 49 }, (_, k) => hill(-600 + (k % 49) * 25, -600 + Math.floor(k / 49) * 25));
const country = layOpenCountry({ grid, heights, noise: vnoise, free: (k, x) => (Math.abs(x) < 20 ? 0 : 1) }); // no wood on the road at x = 0
const open = createOpenCountry({ country, noise: vnoise });
const { wood, lush } = open.at(120, -80, {}); // plant a tree where `wood` is high, and tint the grass by `lush`
```

**Gives back:** The plan, plain data: two bytes to a point, how far it is a wood's ground and how lush it lies, each about the middle of its range. **Costs:** Some 20 to 50 ms for a land 4 km across (161 points a side), once, and a worker may do it; two bytes to a point of a coarse grid. Reading a place costs two noises.

## Woods, farms or ice that run on past the edge of a land's map to the haze

`createOuterCountry` of `rendering/land/outer-country.js`. The wild country that runs on past the edge of a land's sheet, for the ground of the sheet to lay over the look of its border: woods, lush and dry reaches and farms, thinning out up the heights, and an ice field over part of it where a land has one.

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
