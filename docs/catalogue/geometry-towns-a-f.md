---
title: geometry/towns, a-f
---

# geometry/towns, a-f

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/towns/` whose name begins with a to f, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bank for a road, a dismantled causeway, the rim of a crater, what a blast has burned, a trench with its spoil, a pit on ground that is not cut

`earthBank` of `geometry/towns/earthwork-parts.js` ([Parts](part.md)). Earth that was dug, blown up or heaped, as parts that lie on a land's own ground: the bank of an old road, whole or broken into lengths, the rim of a crater, the burned ground of a blast, a trench between the banks of its own spoil, and the dark mouth of a hole where the ground itself is not cut.

```js
import { blastPit, craterRim, dugTrench, earthBank, holeMouth } from 'roamwright/geometry/towns/earthwork-parts.js';

earthBank(into, { line: [[0, 0], [60, 20], [140, 10]], runs: [5, 9], gaps: [3, 6], groundAt });
craterRim(into, { wide: 7, groundAt });
blastPit(into, { wide: 12, groundAt });
holeMouth(into, { wide: 0.9, deep: 1.7, groundAt });
dugTrench(into, { line: [[-8, 0], [8, 0]], wide: 1.6, spoil: 'right', groundAt });
```

## A barn's doors, a haystack or a heap of stones by a field

`buildHaystacks` of `geometry/towns/farm-props.js` ([Groups and places](place.md)). Haystacks and the heaps of stone cleared from a field.

```js
import { buildBarnDoors, buildHaystacks } from 'roamwright/geometry/towns/farm-props.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildHaystacks(into, mulberry32(4));
buildBarnDoors(into, mulberry32(5), { z: -1 });
```

## A bell in a belfry, a gate or a ship's waist; a hatch or a trapdoor in a floor

`hungBell` of `geometry/towns/belfry-parts.js` ([Parts](part.md)). What hangs and opens at the head of a tower: a bell in its yoke, a hatch over the head of a stair. Each is built into a house's site (`houseKit.site`), among the posts, beams and roofs of the parts beside this one. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { floorHatch, hungBell } from 'roamwright/geometry/towns/belfry-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { mouth } = hungBell(into, { up: 3.2, wide: 1.1 }); // 3.2 m is the underside of the beam it hangs from
floorHatch(into, { aside: 1.5, wide: 1, open: 1 }); // its leaf thrown right back
```

## A boatyard, a timber yard, a tannery's racks or a raft of logs

`createCraftYards` of `geometry/towns/craft-yards.js` ([Groups and places](place.md)). The yards of a waterside town's crafts, each built round its own origin: a slipway running down into the water with a hull in frame on its keel blocks, squared timber stacked to season, round logs piled, a saw trestle with a baulk on it, a raft of logs afloat, and a rack hung with split fish or hides to dry. Each is built into a set of geometry builders named as a house kit's (`wood`, `stone`, `trim`, `cloth`); where it stands and how it is turned are the caller's (a kit frame, or a builder's matrix). Worker-safe: no DOM, no WebGL.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { createCraftYards } from 'roamwright/geometry/towns/craft-yards.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const yards = createCraftYards(),
  parts = { wood: new GB(), stone: new GB(), trim: new GB(), cloth: new GB() };
yards.hullInFrame(parts, mulberry32(4), { length: 12 }); // a ship half built
```

**Gives back:** Each `(B, random, options)` builds one part into the builders `B` round its origin; see each for its frame.

## A camp's tents laid out: a ring, an army's rows or a scattered crowd of shelters

`buildScatterCamp` of `geometry/towns/camp-layout.js` ([Groups and places](place.md)). Encampment layout builders: tribal ring camps, fortified and open army camps (with hubs, standards, pickets, horse lines and fire pits), scattered horde/clan grounds, picket lines, and wagon forts/supply parks. Re-exports all camp primitives (`buildTentLines`, `buildWagonLine`, `buildCampRampart`, etc.) so consumers import every camp builder from this module. Worker-safe (no Three.js imports).

```js
import { buildScatterCamp } from 'roamwright/geometry/towns/camp-layout.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const tents = [];
await buildScatterCamp({
  ...{ grounds: [{ x: 0, z: 0, rx: 30, rz: 20, n: 18 }], random: mulberry32(31), looks: 3 },
  onShelter: (x, z, yaw, look) => tents.push({ x, z, yaw, look }), // which of three looks each has
});
```

**Gives back:** All generated walkers across grounds.

## A cart, a barrow or a wagon of one's own to sell from in a street

`cartForm` of `geometry/towns/cart-forms.js` ([Wholes](whole.md)). The forms of a cart that sells in a street of today, as rows of numbers: `CART_FORMS` has the engine's own, `defineKind('cart', name, row)` adds a world's. `buildStreetCart` (`geometry/towns/street-cart.js`) builds any of them. Worker-safe.

```js
import { cartForm } from 'roamwright/geometry/towns/cart-forms.js';

cartForm({ base: 'barrow', long: 3 }).counter; // 0.86: what is not said comes from the base
```

**Gives back:** All that is said of it.

## A castle on a cliff, with its keep and flared towers

`buildKeepTowers` of `geometry/towns/fort-keep.js` ([Groups and places](place.md)). Cliffside and coastal fortress architecture: a flagged curtain wall-walk with pierced and weathered merlons over a corbel table, a buttressed keep citadel with an arched iron-strapped oak doorway and roof tower, and flared cylindrical flanking towers with corbel rings, multi-level slits, and optional conical roofs. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { buildKeepTowers } from 'roamwright/geometry/towns/fort-keep.js';

const keep = { stone: into, iron: into, masonry: () => [0.2, 0.19, 0.17] };
buildKeepTowers(keep, [{ x: 0, z: 0, radius: 6.5, y0: 0, y1: 40, roof: true }], { shapes: createUnitShapes() });
```

## A city that goes on to the horizon round the part I built

`createCityRing` of `geometry/towns/city-ring.js` ([Groups and places](place.md)). Merged single-draw city impostor ring for aerial and horizon views beyond an authored urban core. Emits flat-shaded masonry blocks, pitched or terraced roofs, occasional skyline towers, and an optional perimeter curtain wall with bastion towers and avenue gates into transferable typed arrays (`cityRingArrays`) or a Three.js `BufferGeometry` (`cityRingGeometry`).

```js
import { createCityRing } from 'roamwright/geometry/towns/city-ring.js';

const ring = createCityRing({ seed: 7, innerRadius: 120, outerRadius: 280, blockSpacing: 40 });
```

**Gives back:** Static city ring mesh, or null when no geometry was emitted.

## A city's or a fort's wall with a sloping face, in bays and courses; a platform or a hill raised by hand, its sides sloping

`batteredWall` of `geometry/towns/battered-parts.js` ([Parts](part.md)). A wall whose outer face leans back as it goes up: the curtain of a city or a fort, a terrace, the foot of a tower. Its face is laid in courses of their own colors, between ribs of stone that part it into bays, so that its stains break at the joints and it does not look like one slab. And a platform whose four sides slope: the revetments a palace stands on, a hill raised by hand. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { batteredPlatform, batteredWall } from 'roamwright/geometry/towns/battered-parts.js';
import { battlement } from 'roamwright/geometry/towns/masonry-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { top, walk } = batteredWall(into, { long: 60, high: 11, deep: 14, leans: 4 });
battlement(into, { at: top.at, long: 60 }); // on its outer edge
console.log(walk.deep); // metres of walk behind it

const hill = batteredPlatform(into, { ahead: 60, wide: 40, deep: 30, high: 4, way: [0, 6] }); // a stair may come up its front
console.log(hill.top.wide); // what is built on it stands there
```

## A cliff town, a keep inside a hill of rock, galleries with doors one over another

`rockWalls` of `geometry/towns/cliff-parts.js` ([Parts](part.md)). A town cut into rock, as parts: the rock itself, standing as a steep hill round what is hollowed out of it, and the floors of galleries that climb its inner face, each with its ledge, its parapet, its doors and its windows. They stand among a house's other parts in one recipe, and are built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { galleryRows, rockWalls } from 'roamwright/geometry/towns/cliff-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 6 });
rockWalls(into, { wide: 40, deep: 30, high: 24, gate: [5, 6] }); // a way in through its front, 5 m wide and 6 m high
galleryRows(into, { ahead: -9, wide: 20, high: 22, floors: 7 });
```

## A club's stand on a campus, an information stand in a square, a table of a fair with people at it

`buildClubStand` of `geometry/towns/club-stand.js` ([Wholes](whole.md)). A stand that a club, a charity or a party of friends sets up in a square for a day: tables in a row under cloths with its name, leaflets on them, chairs behind, banners that roll out of their cases at its sides, a tent over it or none, a loudspeaker, feather flags. Its parts are those of `stand-parts.js`; it tells where those who keep it stand and sit, and where those stop who ask. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildClubStand } from 'roamwright/geometry/towns/club-stand.js';

const faces = new CityFaces();
const { keepers, visitors } = buildClubStand(
  faces,
  { name: 'CHESS SOCIETY', cloth: 0x1f3f2f, tent: null, rollUps: [{ print: { words: [{ text: 'PLAY', at: 0.7, high: 0.1 }] } }] },
  { x: 4, z: -2, turn: 0.3 },
);
keepers[0]; // { x, z, turn, seated }
```

**Gives back:** Where its people are, and the rest. **Shown by:** [bilkent/extras/index.js](../../examples/bilkent/extras/index.js).

## A cobbled place before a town's gate, or a raised road up to it

`buildGateApron` of `geometry/towns/fort-gate-approach.js` ([Parts](part.md)). Exterior approaches for walled city gates: raised cobbled road causeways with kerbs, soil embankments, walkable decks, and roadside lean-to shelters; and fanned cobbled gate aprons with kerbstones, approach verge lamps, horse troughs, waiting-traffic props, and outskirt shacks. Worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildGateApron } from 'roamwright/geometry/towns/fort-gate-approach.js';

buildGateApron({ gate: { x: 0, z: 0, nx: 0, nz: -1, approachLamps: [8, 16] }, ground: groundAt, stone: into, lamp: (x, z) => into.box(x, 1, z, 0.2, 2, 0.2, [0.1, 0.1, 0.1]) });
```

## A courtyard, a roof terrace, a wind tower

`courtyardWalls` of `geometry/towns/courtyard-parts.js` ([Parts](part.md)). A courtyard house in parts: its walls (one block, four wings round an open court, or a tower of six faces), the buttresses and the stair against them, the parapet, and what stands on the roof: a sleeping gallery, a room, a wind tower, a dome, and the terrace with its awning, washing and jars. Each stands on any flat roof as well as on its own house. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { courtyardWalls, windTower } from 'roamwright/geometry/towns/courtyard-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { eaves } = courtyardWalls(into, { wide: 18, deep: 16, high: 6.4, court: [7, 6] });
windTower(into, { at: eaves.at, fits: eaves, x: -7, z: 6 }); // or in a recipe: { part: windTower, on: 'walls.eaves', x: -7 }
```

## A cross, a crescent, a ball or a weather vane on top of a roof

`finial` of `geometry/towns/finial.js` ([Parts](part.md)). What crowns a dome, a cone, a gable or a tent's pole: balls on a rod, and over them a cross, a crescent or a vane. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { finial } from 'roamwright/geometry/towns/finial.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 4 });
finial(into, { up: 6, high: 1.2, ends: 'crescent' }); // on a dome
finial(into, { aside: 4, up: 9, high: 1.6, ends: 'cross', balls: 1 }); // on the gable of a church
finial(into, { aside: 8, up: 7, high: 1.4, ends: 'vane', gilt: 0x4a4c4e, turn: 0.7 }); // on a town hall
```

## A dish, rain pipes, cables or old patches on a wall of a town of today

`hangDish` of `geometry/towns/city-wall-things.js` ([Parts](part.md)). What years leave on the walls of a town of today: rain pipes with their hoppers and brackets, cables and their boxes, dishes, vents, the plates of iron ties; and on the bare walls between houses the patches, the line of a roof long gone and a sign that has all but faded, in a script nobody reads. Each is built in the frame of its wall. Worker-safe.

```js
import { CityFaces, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { hangDish } from 'roamwright/geometry/towns/city-wall-things.js';

const walls = new CityFaces();
walls.place(wallFrame([0, 0], [6, 0], 0).frame);
hangDish({ walls, dress: { seed: 4 } }, 2.5, 4);
```

## A dome on a tower, a gatepost or a rotunda; a dome of stained glass, from outside or within

`capDome` of `geometry/towns/dome-parts.js` ([Parts](part.md)). Domes as parts of a great building: a plain half sphere for a turret, a gatepost or a lantern, and one of leaded panes between broad ribs, seen from outside or, where it is over a hall, from within; and one whose crown has fallen in. (A dome laid in gores on its ring, whole or still building, is `domeRoof` of house-parts.js.) Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { capDome, paneDome } from 'roamwright/geometry/towns/dome-parts.js';
import { drumMass, pillar } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { top } = drumMass(into, { wide: 12, high: 5 });
paneDome(into, { at: top.at, wide: 11.6, high: 5.4, panes: [0x884a44, 0x426666, 0xa07839] });
const posts = pillar(into, { aside: 9, pair: true, square: true, high: 2 });
for (const post of posts) capDome(into, { at: post.top.at, fits: post.top, over: 0.05 });
```

## A far shore or skyline of roofs, domes and towers

`buildFarShore` of `geometry/towns/far-shore.js` ([Groups and places](place.md)). What stands far off round a town of today or of old: a shore or a ridge of roofs over each other, domed halls with half domes and slender towers, round or square towers that end as they like, long rows of arches, and a wall with its towers along a line. A great hall that the eye rests on is `greatDomedHall` (great-domed-hall.js). Each thing is one plain row that says where it is, by a place on the map or by a bearing and a distance, and how large; what it needs of faces is what is seen of it from half a kilometre and more. Its windows are alight by night. For `createCityMaterial`. Worker-safe.

```js
import { buildFarShore } from 'roamwright/geometry/towns/far-shore.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';

const things = [
  // a hall with a dome, two half domes, a court before it and four slender towers
  { kind: 'domes', x: -870, z: 1040, size: 60, height: 53, halves: 2, court: true, spires: [76, 76, 56, 56] },
  // a small one with a single tower beside it, by its bearing (0 north, 90 east) and how far off it is
  { kind: 'domes', bearing: 190, distance: 940, size: 18, height: 15, spires: [31] },
  { kind: 'tower', bearing: 215, distance: 1600, width: 11, height: 85, cap: 'dome', tiers: 3 }, // an old one of stone
  { kind: 'tower', bearing: 350, distance: 6000, width: 42, height: 230, isGlass: true, tiers: 2, cap: 'mast' }, // a high one of glass
  { kind: 'arches', x: -1596, z: 1052, length: 900, height: 27, turn: 0.6 },
  { kind: 'roofs', outline: [[-600, 860], [100, 960], [400, 1900], [-1400, 1900]], heights: [9, 17], every: 15 },
  { kind: 'roofs', outline: [[-600, 200], [0, 260], [0, 700]], heights: [5, 9], every: 13, tiled: 1, walls: [0x6f5d4b, 0x84493a], tiles: [0x9a5f48] }, // of timber
  { kind: 'wall', line: [[-600, 850], [100, 950], [400, 1200]], height: 10, every: 50 }, // along the water
  { kind: 'cells', x: -930, z: 990, width: 40, deep: 34 }, // a school round its court, a small dome over each room
];
const mesh = cityMesh(buildFarShore({ things, seed: 7 }), createCityMaterial(cityUniforms()));
```

**Gives back:** Its faces, for `cityMesh` with `createCityMaterial`. **Shown by:** [istanbul-today/far.js](../../examples/istanbul-today/far.js), [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## A farm or a house in ruins, its roof fallen in

`fallenRoof` of `geometry/towns/fallen-roof.js` ([Parts](part.md)). A roof that has come down into the house it covered: the posts and the plates at the eaves still stand, and the boards hang from them down to the floor in the middle, those there broken or gone.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { fallenRoof } from 'roamwright/geometry/towns/fallen-roof.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { solids } = fallenRoof(into, { wide: 7, deep: 9, high: 2.4, gone: 0.4 }); // both of its slopes, on the ground of a ruin
console.log(solids.length);
```

## A farmhouse and its barn about a walled yard

`planFarmyard` of `geometry/towns/farmyard-plan.js` ([Groups and places](place.md)). A farmyard, as plain numbers: a farmhouse and a barn across one corner of a yard walled round in lengths of drystone, with a gap for its track, and its cart, woodpile, haystacks and stone pile. A world draws the buildings in its own style, lays the walls with its field walls and sets its own props down where the plan puts them.

```js
import { planFarmyard } from 'roamwright/geometry/towns/farmyard-plan.js';

const { buildings } = planFarmyard(100, 50, 0.4); // where each stands, for a house kit to build
```

**Gives back:** Its farmhouse and barn (`h` to the eaves), the lengths of its wall in the order they are laid, and its props, each in the order a world raises them.

## A fence of tall sharpened logs round a village, with its gate

`buildLogPalisade` of `geometry/towns/fort-palisade.js` ([Groups and places](place.md)). Towering vertical log palisade for villages and timber forts (`with an optional deep roofed gate-tunnel passage and automatic village-perimeter layout helper ({@link planVillagePalisade`) composable with `village-layout.js`. Worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildLogPalisade } from 'roamwright/geometry/towns/fort-palisade.js';

buildLogPalisade(into, { points: [[0, 0], [20, 0], [20, 15]], groundAt });
```

**Gives back:** `postCount`, `gates`, `decks`, `solids`. **Shown by:** [camps-longhouse.js](../../examples/camps-longhouse.js).

## A ferry terminal, a landing hall or a pier with a waiting room

`buildFerryHall` of `geometry/towns/ferry-hall.js` ([Wholes](whole.md)). The hall one waits in for a ferry of today: a long low house on a landing of its own that floats before the quay or stands there on piles, glazed between slim posts, under a roof that reaches far over, with its name along the edge, the gates one goes aboard by and the bridges that lead to it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { FERRY_HALLS, buildFerryHall } from 'roamwright/geometry/towns/ferry-hall.js';

const faces = new CityFaces(), glass = new CityFaces({ panes: true }),
  quay = { x: 0, y: 0, z: 10, ax: 1, az: 0, nx: 0, nz: 1 }; // y the water's level, the quay behind it, open water before it
buildFerryHall(faces, glass, { ...quay, up: 1.5 }, { ...FERRY_HALLS.hall, name: 'OLD QUAY' }); // hipped tiles and wood
buildFerryHall(faces, glass, { ...quay, x: 60, up: 1.5 }, { ...FERRY_HALLS.pavilion, name: 'NORTH PIER', length: 24 }); // a flat roof and glass
buildFerryHall(faces, glass, { ...quay, x: 110, up: 1.5 }, FERRY_HALLS.stop); // a roof on posts on a small float
```

**Gives back:** How high its floor is over the water, its outline on the map, `[x, z]`, and its floors and bridges as `createSpaces` takes them, for who walks on it. **Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

**In `FERRY_HALLS`:** `hall`, `pavilion`, `stop`.

## A flag with a crescent and a star, a university's banner with its seal, a star on a cloth, a badge of rays over waves

`crescentPrint` of `geometry/towns/flag-prints.js` ([Parts](part.md)). What is printed on flags and long banners, as `layPrint` (printed-face.js) takes it: a star of five points, a crescent with its star, a seal on two halves. Colours are the caller's. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { crescentPrint, raysBadge, sealPrint } from 'roamwright/geometry/towns/flag-prints.js';
import { layPrint } from 'roamwright/geometry/towns/printed-face.js';

const faces = new CityFaces(),
  sheet = { wide: 2.6, high: 5 };
faces.place({ x: 0, y: 3, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
layPrint(faces, crescentPrint({ ...sheet, ground: 0x1f5a3c, ink: 0xffffff }), { ...sheet, cloth: true });
faces.place({ x: 4, y: 3, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
layPrint(faces, sealPrint({ ...sheet, upper: 0x7a1f2b, lower: 0x23406e, seal: 0xf2f0ea, slant: 0.2 }), { ...sheet, cloth: true });
```

**Shown by:** [bilkent/odeon/dressing.js](../../examples/bilkent/odeon/dressing.js).

## A floor of patterned stone in a temple, a hall or a tomb, whole or damaged

`figuredFloor` of `geometry/towns/floor-parts.js` ([Parts](part.md)). Floors with a pattern: eight-sided flags with small squares between them, plain or each cut with a figure, scored and torn up where something has been across them; and square flags in bands of two stones about the middle, with what was dug through them left open. A floor of plain square flags is `flagFloor` (masonry-parts.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { bandedFloor, figuredFloor } from 'roamwright/geometry/towns/floor-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
figuredFloor(into, { wide: 10.4, eight: true, rise: 0.45, size: 1.3, stone: 0x9a8a74, between: 0x4a3e38, figured: 1, scored: 0.5 });
bandedFloor(into, { ahead: 14, wide: 9, eight: true, bed: 1.2, open: [[2, 1, 0.95, 2.1, 0.4]] }); // and one with a grave dug through it
```

## A football pitch, a tennis or a basketball court in the open, fenced and lit

`ballCourt` of `geometry/towns/ball-court.js` ([Wholes](whole.md)). A playing court or field in the open: its level floor and the lines of its game as areas of a laid ground (`layGround`), and what stands on it as a town's faces: goals with their nets, hoops on posts or a net across, a high wire fence with its gates, floodlights on masts. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { ballCourt } from 'roamwright/geometry/towns/ball-court.js';

const faces = new CityFaces();
const pitch = ballCourt({ game: 'football', at: [0, 0], long: 42, wide: 24, lights: 4, fence: { gates: [[60, 63]] } }); // a small one of artificial turf
const tennis = ballCourt({ game: 'tennis', at: [50, 0], turn: Math.PI / 2, y: 1.2, fence: {} });
const { lamps, solids } = pitch.build(faces); // and pitch.level, pitch.areas for the ground
```

**Gives back:** `level`: the ground it wants flat; `areas`: its floor and lines, for a laid ground. `lamps` are where light comes from, `{ x, y, z }`. **Shown by:** [bilkent/dorms/sports-ground.js](../../examples/bilkent/dorms/sports-ground.js).

## A gargoyle or a stone beast on a pillar; a statue of a robed figure; what is left of a fallen colossus; masks carved up a doorway; a coiled serpent carved on a wall; the arms and horns of a great idol; beasts carved round a door

`grotesque` of `geometry/towns/carved-parts.js` ([Parts](part.md)). Carved stone on a front or in a square: a grotesque crouching on a capital or a gatepost, masks between curled leaves in a column of blocks, a worm or a serpent coiled in relief, a standing figure in a long robe, the feet of a colossus that is gone, a limb or a horn along a line of its own, and any shape a world has, a beast or a flower, as a border round a door. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { carvedMasks, grotesque, robedFigure } from 'roamwright/geometry/towns/carved-parts.js';
import { pillar } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
for (const { top } of pillar(into, { aside: 2.2, pair: true, square: true, high: 7 })) grotesque(into, { at: top.at, stone: 0x585453 });
carvedMasks(into, { aside: 3.3, pair: true, count: 6 });
robedFigure(into, { ahead: 4, high: 2.1 }); // a statue before it
```

## A gate in the wall of a terrace, with the ramp or the steps up to it

`createTerraceGates` of `geometry/towns/fort-terrace-gates.js` ([Parts](part.md)). Terraced retaining-wall landings, stepped cart ramps, masonry stair flights, buttressed flight side walls, and twin-towered terrace gatehouses (open arches with tablets, timber-leafed gates, or spiked-portcullis watch gatehouses). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createTerraceGates } from 'roamwright/geometry/towns/fort-terrace-gates.js';
import { createTerraceFrame } from 'roamwright/geometry/towns/fort-terrace-plan.js';
import { createKitFrame } from 'roamwright/geometry/towns/house-kit-frame.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { wallAt, wallBox, wallAdd, wallDeck } = createTerraceFrame({ tierBand: () => [0, 4] });
const { buildLandings } = createTerraceGates({ wallAt, wallBox, wallAdd, wallDeck, shapes: createUnitShapes() });
const gate = { kind: 'gate', zc: 0, half: 3.2, F: { x: 0, z: 0, d: 0, ry: 0, c: 1, s: 0 }, yT: 6, sides: [{ dir: 1, type: 'ramp', len: 18 }, { dir: -1, type: 'stair', len: 10 }] };
const place = { Y: groundAt, SB: createKitFrame().kitNew(), gb: into, sp: { id: 'terrace', grid: new Map() }, lamp() {} },
  look = { stone: [0.35, 0.31, 0.25], cope: [0.48, 0.43, 0.35], plinth: [0.21, 0.18, 0.14], roof: [0.16, 0.2, 0.25] };
buildLandings([gate], () => ({ depth: 5, towerWidth: 3.4, towerHeight: 11, crenellated: true, closing: 'gatehouse' }), place, look, mulberry32(5));
```

**Gives back:** `buildLanding`, `buildFlight`, `dressFlight`, `buildGateTowers`, `buildGateArch`, `buildGateLeaves`, `buildGatehouse`, `buildGate`, `buildLandings`.

## A giant's or a buried statue's finger rising out of sand, snow or water

`colossusFinger` of `geometry/towns/colossus-finger.js` ([Parts](part.md)). A finger of a colossus standing out of the ground, all that is seen of a hand that is buried: its joints with their knuckles and the folds of skin over them, its nail, and the stone's veins. Its feet are `colossusFeet` in `geometry/towns/carved-parts.js`. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { colossusFinger } from 'roamwright/geometry/towns/colossus-finger.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { tip } = colossusFinger(into, { long: 12, thick: 2.6, leans: 0.3, stone: 0x6f7a72 });
```

## A harbour after a fire, with charred piles and wreckage on its quay

`burnedPier` of `geometry/towns/burned-quay.js` ([Groups and places](place.md)). A burned harbour's leavings: a pier whose deck the fire took, its piles standing to the deck or burned off near the water and a crossbeam left here and there, the last charred planks at the quay's foot; and fallen beams with their char strewn over a quay's apron. Built into a town pass (`wood`, `stone`) in its frame of `u` along the quay, `v` out from it, placed at (u, y, -v) save the pier, which runs out along +z from the quay's face as a harbour's piers do. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { burnedPier, quayDebris } from 'roamwright/geometry/towns/burned-quay.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const kit = { stone: into, wood: into, rock: into, Y: groundAt, solid() {} },
  shapes = createUnitShapes();
burnedPier(kit, mulberry32(4), shapes, { u: 0, reach: 20, sea: 0, top: 2.4, width: 5, pileStep: 3 });
quayDebris(kit, mulberry32(5), shapes, { u0: -30, u1: 30, apron: 16, quay: 2.4 });
```

## A harbour in a cleft of the cliffs, with ledges, huts and nets over the water

`buildCleftHarbour` of `geometry/towns/cleft-harbour.js` ([Groups and places](place.md)). The works of a cleft harbour (cleft-plan.js): a harbour without docks, cut into a cliff-top town. Its sheer sides are worked into long pier ledges a little over the water, with mooring rings driven into the stone below them at high-tide level and stairs built down the faces; above the ledges the faces are the fissure's own rock, broken in and out and banded in beds, dressed flat only where a stair is cut along them; a causeway with a parapet runs along each rim, and behind it a paved apron closes the ground the land's cells slope into the dig; and broad nets may span the cut from rim to rim, carrying the plank platforms, huts and sheds of the people who live on them (cleft-rigging.js).

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { buildCleftHarbour } from 'roamwright/geometry/towns/cleft-harbour.js';
import { createCleft } from 'roamwright/geometry/towns/cleft-plan.js';

const cleft = createCleft({ pts: [[0, -40], [0, 20], [-30, 90], [-20, 170]], width: 40 }),
  parts = { face: new GB(), stone: new GB(), wood: new GB() };
const ground = (u, v) => (cleft.measure(u, v).outside > 0 ? 24 : -9); // the town on its cliffs, 24 m up
buildCleftHarbour(parts, cleft, { level: () => 24, ground, water: 0, look: { huts: { count: 6, seed: 2 } } });
```

**Gives back:** The causeways, and the apron behind them, as walkable decks, each a level rectangle at (u, v) of the frame, `along` and `across` its half-length and half-width, `turn` the angle its length makes from u towards v (the yaw of a box laid along it in the kit's space, x = u and z = -v); and how many platforms the nets carry.

## A harbour in a narrow crack of a cliff

`createCleft` of `geometry/towns/cleft-plan.js` ([Parts](part.md)). The shape of a cleft harbour: a narrow, crooked sea inlet cut deep into a cliff-top town's ground, with no beach and no docks, its water narrowing from the mouth to the apex and a pier ledge cut into each sheer side.

```js
import { createCleft } from 'roamwright/geometry/towns/cleft-plan.js';

const cleft = createCleft({ pts: [[0, -40], [0, 20], [-30, 90], [-20, 170]], width: 40 });
const { across, outside } = cleft.measure(12, 30); // from its middle line, and out of the cut: below 0 within
```

## A heap of casks, crates, sacks, jars or bales on a quay, in a market or beside a cart

`cargoLot` of `geometry/towns/cargo-lot.js` ([Wholes](whole.md)). Goods put down in a heap by one merchant: casks, crates, sacks, jars, bales, firewood or nets, as they lie on a quay, in a market's corner, in the yard of an inn or beside a cart. Say what is in it and how much ground it has; how many there are and how they lie comes from that. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { cargoLot } from 'roamwright/geometry/towns/cargo-lot.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
cargoLot(into, { of: 'casks', wide: 3, deep: 2 }); // for a ship that waits
cargoLot(into, { aside: 5, of: 'sacks', wide: 1.4, deep: 1, high: 3 }); // corn, three deep
cargoLot(into, { aside: 9, of: 'jars', wide: 2, deep: 2, high: 1, full: 0.5 }); // half of them sold
cargoLot(into, { aside: 13, of: 'casks', wide: 3, deep: 2, covered: true }); // under a sail, against the rain
```

**Costs:** some 800 to 1,700 triangles a square metre, by what lies there; casks with `detail: 1` a fifth **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A high retaining wall along a terrace, old, patched and with plants in its joints

`createTerraceWall` of `geometry/towns/fort-terrace-wall.js` ([Groups and places](place.md)). Terraced retaining-wall masonry body: coursed ashlar and repair-patched wall face, paved upper walk, stepped footing and string courses, runoff stains, wall weeds, buttresses, drainage spouts, open parapets, street lamps, and square pyramid-roofed end towers. Pairs with `fort-terrace-plan.js` and `fort-terrace-gates.js`. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createTerraceFrame, planTerrace } from 'roamwright/geometry/towns/fort-terrace-plan.js';
import { createTerraceWall } from 'roamwright/geometry/towns/fort-terrace-wall.js';
import { createKitFrame } from 'roamwright/geometry/towns/house-kit-frame.js';

const line = (tier, z) => Math.sin(z * 0.01) * 4,
  ground = x => (x > 2 ? 7 : 1); // the terrace over it, and the street under it
const frame = createTerraceFrame({ tierBand: (tier, z) => [line(tier, z), line(tier, z) + 4] });
const tier = planTerrace({ index: 0, frame, tierLine: line, centerZ: 0, inside: (x, z) => Math.abs(z) < 70, ground, gatePlaces: [0], keep: [] });
const { tierLook, buildFace } = createTerraceWall({ frame, shapes: createUnitShapes() });
buildFace(tier, { Y: ground, SB: createKitFrame().kitNew() }, tierLook(tier, { stoneHex: 0xa69a82, roofHex: 0xc67051 }));
```

**Gives back:** `tierLook`, `repairPatch`, `buildFace`, `buildFooting`, `buildButtresses`, `buildSpouts`, `buildParapet`, `lightWall`, `buildEndTowers`, `buildWallBody`.

## A house struck by a siege engine, a mine or a spell

`breachedWall` of `geometry/towns/breached-wall.js` ([Parts](part.md)). A hole blown in the front of a house, to stand against the wall it broke: the dark of the rooms behind, torn courses of stone round its edge, and a floor cut off half way up with its joists sticking out.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { breachedWall } from 'roamwright/geometry/towns/breached-wall.js';

breachedWall(into, { random: mulberry32(67) });
```

## A house, a shop, an office or a tower of today from its footprint

`buildHouse` of `geometry/towns/city-building.js` ([Wholes](whole.md)). Builds a house of a town of today by rule, from its footprint, its height, its use and its age: a terrace, a walk-up, an apartment block, a shop with flats over it, an office or a tower that steps back as it rises. The same description gives the same house, at three levels of detail that agree. Worker-safe.

```js
import { buildHouse } from 'roamwright/geometry/towns/city-building.js';

const footprint = [[0, 0], [12, 0], [12, -14], [0, -14]], // counter-clockwise seen from above; the first side is the front
  sides = ['street', 'party', 'court', 'party'];
const house = buildHouse({ footprint, sides, height: 21, use: 'home', age: 110, seed: 7 });
house.walls.position; // arrays for rendering/towns/city-material.js, house.glass for rendering/towns/city-glass.js

// a way of building by its name, with what is to be otherwise: closed bays three windows wide, arched windows, a tiled roof
const flats = { like: 'apartment', roof: 'hip', walling: { arch: 1, over: ['surround'], quoins: 0.5 }, extras: { oriels: 1 } };
buildHouse({ footprint, sides, height: 20, style: { ...flats, bays: { windows: [3], at: 'middle', depth: 0.9, foot: 'brackets' } } });
// narrow bays of boards at both ends of a lower house
buildHouse({ footprint, sides, height: 13, style: { ...flats, bays: { windows: [1], at: 'ends', timber: true } } });
// on a street that falls by 1.2 m along the front and on round the corner
buildHouse({ footprint, sides, height: 18, style: 'apartment', falls: [[0, -0.5, -1.2], [-1.2, -1.6], [-1.6, 0], [0, 0]] });
// one of several masses: a broad foot with shops, a slab of glass on it that ends in a lower and a higher part
const [slab, crown] = [[[1, -2], [9, -2], [9, -12], [1, -12]], [[1, -2], [5, -2], [5, -12], [1, -12]]];
buildHouse({ footprint, height: 12, style: 'ribbon', tiers: [{ top: 12 }, { outline: slab, top: 60, style: 'glass' }, { outline: crown, top: 74, style: 'glass' }] });
```

**Gives back:** Its faces as arrays, the panes apart from all else, and the name of its row. **Shown by:** [times-square/towers.js](../../examples/times-square/towers.js).

**Made of:**

- `geometry/towns/city-ground-floor.js`: The lowest storey of a house in a town of today: the shops (`city-shops.js`), front doors with their steps, the glass halls of offices, and the gates of stores.
- `geometry/towns/city-roof.js`: The roofs of the houses of a town of today: flat ones behind a parapet with all that stands on them, steep slated ones with dormers, and gables between party walls with their chimneys.

## A large round fountain before a public building, with a bowl that runs over

`bowlFountain` of `geometry/towns/bowl-fountain.js` ([Groups and places](place.md)). A round fountain in steps: a low ring of polished stone one may sit on, water in it, and out of that a sloping drum with a full bowl on top, which runs over; spouts sit round the drum and a jet stands in the bowl. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { bowlFountain } from 'roamwright/geometry/towns/bowl-fountain.js';

const faces = new CityFaces(),
  { basins, solids } = bowlFountain(faces, { at: [0, 0, 0], radius: 5 }); // `basins` for `createBasinWater`
```

**Gives back:** The sheets of water and the jet, as `createBasinWater` takes them, and what bars the way. **Shown by:** [bilkent/odeon/forecourt.js](../../examples/bilkent/odeon/forecourt.js).

## A long bridge or causeway of stone that climbs over an abyss or runs raised over a plain, and a gate of two leaning piers under a lintel

`easedProfile` of `geometry/towns/causeway-parts.js` ([Parts](part.md)). A way of great stones over nothing: a bridge or a causeway of slabs that climbs and falls as its profile says, on masses of masonry that go down out of sight or on a bank that stands on the ground under it, with no parapet unless one is told; and a gate of two piers that lean together under one lintel. Both are parts of a recipe. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { easedProfile, leaningGate, slabWay } from 'roamwright/geometry/towns/causeway-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const points = [[0, 14], [-110, 20.5], [-210, 8.5]]; // so high, so far along it
slabWay(into, { points, wide: 7.7, piers: 24 });
slabWay(into, { points: [[0, 0], [60, 3]], banked: true, facing: 0.6, walked: true }); // and one on a bank, that carries a visitor
leaningGate(into, { ahead: -210, up: 8.5, wide: 9, high: 7.8 });
console.log(easedProfile(points)(-55)); // the height underfoot, for whoever walks on it
```

**Gives back:** How high it is there.

## A long stone bridge of many arches over a broad river

`buildArcadeBridge` of `geometry/towns/arcade-bridge.js` ([Parts](part.md)). A long bridge of many segmental arches on cutwatered piers across a broad river (`buildArcadeBridge`), beside the shorter arched bridges of `bridge-masonry.js` and on the same planned frames. Ground-height tags (`builder.tg` / `builder.tv`) are populated at the piers' footings so moss-aware stone shaders darken damp bases.

```js
import { buildArcadeBridge } from 'roamwright/geometry/towns/arcade-bridge.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const frame = { x: 0, z: 0, y: 6, len: 120, w: 4, rot: 0, dx: 1, dz: 0, px: 0, pz: 1 }; // its middle, its deck's height, and the way it runs
buildArcadeBridge(into, frame, { ground: x => Math.min(5, -3 + Math.abs(x) * 0.12), spans: 7, random: mulberry32(5) });
```

**Gives back:** The builder, and each arch's middle along the axis, clear span and springing height (for boats, lights or wear laid under it).

## A modern window that shows a room, with bars, a sill and an air cooler under it

`LEVEL` of `geometry/towns/city-window.js` ([Parts](part.md)). One window of a house of today at three levels of detail: its hole in the wall, the pane that shows a room, the frame with its bars, the sill and what stands over it. Worker-safe.

```js
import { LEVEL } from 'roamwright/geometry/towns/city-window.js';

const near = LEVEL.near; // one of three, each with fewer parts
```

**Shown by:** [bilkent/odeon/house.js](../../examples/bilkent/odeon/house.js), [bilkent/odeon/towers.js](../../examples/bilkent/odeon/towers.js).

**In `LEVEL`:** `near`, `middle`, `far`.

**Made of:**

- `geometry/towns/city-window-head.js`: The heads of the windows of a house of today, flat or round, and what stands over them: a stone across, a border, a small roof on brackets, a gable.

## A painted picture of food on a board, a sign or a menu

`layFoodPicture` of `geometry/towns/food-pictures.js` ([Parts](part.md)). Pictures of food as a sign painter does them, flat on a board: each thing its shade, itself and the light on it, in coats a hair apart. For the boards of a cart, a shop's sign, a menu by a door. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layFoodPicture } from 'roamwright/geometry/towns/food-pictures.js';

const faces = new CityFaces();
layFoodPicture(faces, 'cup', { at: [0, 1.2, 0.01], size: 0.2 }); // on a wall that looks along `out`
layFoodPicture(faces, 'cone', { at: [1, 1.2, 0.01], size: 0.2, tones: { upper: [0x4f7a3a, 0x9cc76a, 0xd6ecb8] } }); // of another taste
```

## A pergola, an arbour, a covered walk or a vine on a trellis in a garden or before a house

`pergola` of `geometry/towns/arbour-parts.js` ([Parts](part.md)). A walk under leaves: two rows of posts with beams along them and laths across, a climber grown up the posts and over the top, hanging where it has passed the edge, with its fruit under the laths. The plants go into the site's `plant`, a list the world grows with its others; without one the timber stands bare. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { createPlantList } from 'roamwright/geometry/plants/plant-garden.js';
import { pergola } from 'roamwright/geometry/towns/arbour-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const plant = createPlantList({ frame: houses.kitFrame });
const into = houses.site({ ...houses.kitNew(), plant }, { seed: 2 });
pergola(into, { long: 7, wide: 2.8, high: 2.6 }); // with a vine and its grapes
pergola(into, { aside: 8, long: 4, fruit: null, overgrown: 0.4 });
```

## A place along a canal, and which way it runs there

`canalSampleAt` of `geometry/towns/canal-line.js` ([Parts](part.md)). A canal as a line through a town: a place along it, and the strip a town plan keeps free for it.

```js
import { canalSampleAt } from 'roamwright/geometry/towns/canal-line.js';

const canal = [[0, 0], [60, 0], [90, 40]], // prettier-ignore
  { u, v, ang } = canalSampleAt(canal, 70); // 70 m from its beginning
```

**Gives back:** `u`, `v`, `du`, `dv`, `nu`, `nv`, `ang`, `s`.

## A plank bridge from one bank to another, with piles and rails

`plankBridge` of `geometry/towns/bridge-parts.js` ([Parts](part.md)). A bridge of planks over a ditch, a brook or a cut: the planks on their bearers, piles down to whatever the ground does under it, and a rail on either side. It lies along its joint's front, the middle of its deck at the joint, level or rising from one bank to the other, and is built into a house's site (`houseKit.site`). A walk along or round a water is `boardwalk`. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { plankBridge } from 'roamwright/geometry/towns/bridge-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site({ ...houses.kitNew(), groundAt: (aside, ahead) => -3 + Math.abs(ahead) / 3 }, { seed: 2 });
plankBridge(into, { wide: 3, long: 18, climbs: 0.6, piles: 5, rails: [0.5, 1] });
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A pool, a basin or a fountain's trough in a court or a garden

`kerbedPool` of `geometry/towns/basin-parts.js` ([Parts](part.md)). Water kept in a court: a pool with its kerb of dressed stone and its floor of glazed tiles. The water is a sheet of its own, for the page's own material lies on it: the joint `water` says where and how large (`addStillPool`, rendering/water/still-pool.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { kerbedPool } from 'roamwright/geometry/towns/basin-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { water } = kerbedPool(into, { wide: 3.7, deep: 5, high: 0.42, tile: [0x2f6f78, 0x3f8a86, 0xd8cfb4] });
console.log(water.wide, water.deep); // of the sheet to lay at water.at
```

## A potter's kiln, or a bread oven in a yard

`buildClayKiln` of `geometry/towns/clay-kiln.js` ([Wholes](whole.md)). Ovens of clay: a potter's kiln, a round shell with its fire hole and an open top, and the low domed oven a household bakes its bread in.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { buildClayKiln, buildClayOven } from 'roamwright/geometry/towns/clay-kiln.js';

const rubble = new GB(),
  soot = new GB();
buildClayKiln({ rubble }, { radius: 2, height: 2.5 });
buildClayOven({ clay: rubble, soot }, { x: 6, z: 2, colour: [0.5, 0.36, 0.22] });
```

## A prefabricated security cabin at a side gate, red and white flexible posts along a kerb, a guide pylon at an entrance

`DRIVE_THINGS` of `geometry/towns/drive-things.js` ([Parts](part.md)). What stands where a side drive leaves a street of today: the moulded cabin its guard sits in, brought whole on a lorry, the flexible posts that keep a mouth free, and the guide sign of those behind it. The guard house that is built on the spot is `guardHouse` (guard-house.js), the barrier `boom` (parking-boom.js), the cones `cones`. Each is a fitting, made by its name with `buildFitting` (street-fittings.js). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { DRIVE_THINGS } from 'roamwright/geometry/towns/drive-things.js';

const faces = new CityFaces();
DRIVE_THINGS.guardCabin(faces, { text: 'SECURITY', door: 1.9 }); // its door stands open
// or by its name, where it stands: buildFitting(faces, { kind: 'flexPosts', x: 6, y: 0, z: 0, ax: 1, az: 0, pick: 0.5, count: 5, apart: 1.5 });
```

**Shown by:** [bilkent/around/side-drives.js](../../examples/bilkent/around/side-drives.js), [bilkent/gates.js](../../examples/bilkent/gates.js).

**In `DRIVE_THINGS`:** `guardCabin`, `guidePylon`, `gatePost`, `flexPosts`.

## A quarter of a town on fire, seen from above it

`burnRows` of `geometry/towns/burning-rows.js` ([Groups and places](place.md)). A fire gone through a town that is laid out in rows (street-rows.js): which of its houses are gutted, which of those still burn, and the soot on what stands near them; each gutted one as four broken walls with fallen rafters; the bed of embers where its floors were; and the fire and the smoke over it, as rows for the world's fires.

```js
import { GeometryBuilder, mulberry32 } from 'roamwright';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { burnRows, fireOver, guttedHouse } from 'roamwright/geometry/towns/burning-rows.js';
import { planStreetRows, raiseStreetRows } from 'roamwright/geometry/towns/street-rows.js';
import { createTowns } from 'roamwright/rendering/towns/settlement-town.js';

const { Town } = createTowns({ shapes: createUnitShapes(), farMaterial: () => material, gableMaterial: () => material }),
  quarter = { wide: [5, 4], high: [5, 4], walls: [0x8a7a66, 0x9a8f7c], roofs: [0x5a3a30, 0x454a50], roof: { high: [2, 2], along: 0.7 }, chimney: 0.6, burns: true },
  houses = planStreetRows({ across: [-200, 200], down: [0, 180], quarterAt: () => quarter, random: mulberry32(5) }), // as street-rows.js lays them
  random = mulberry32(9);
burnRows(houses, { blazes: [[-58, 104], [18, 118]], random }); // then raiseStreetRows raises the others, and each learns its height
raiseStreetRows(new Town(material, material), houses, { groundAt: () => 0, random: mulberry32(6) });
const burnt = houses.filter(house => house.burnt),
  stone = new GeometryBuilder(), // the town's builder of stone
  beds = burnt.map(house => guttedHouse(stone, house, { random })), // for `emberBeds`
  fires = fireOver(burnt, { random }); // rows: { type, x, y, z, rate, size, ... }
```

## A real country round a place out to the horizon, built beside the page

`farCountryJobs` of `geometry/towns/far-country.js` ([Groups and places](place.md)). All that is built of a real country round a place, in parts that several workers make at once: its relief, the picture of its ground, its quarters, its woods, the lamps along its roads and the hills on its horizon. The workers share the description of the country. Only the woods need the positions of local trees from the page. Worker-safe.

```js
import { farCountryJobs } from 'roamwright/geometry/towns/far-country.js';
import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';

const jobs = farCountryJobs(() => ({
  hole: { x0: -600, z0: -600, x1: 600, z1: 600 },
  reach: 12000, colour: 0x988962, edgeCover: () => createNaturalCover({ country: 'steppe' }),
  horizon: { colour: 0x897660, clear: 0.44, scatter: [0.9, 0.85, 0.8] },
  heightAt: (x, z) => Math.sin(x / 900) * 40,
  covers: { wood: [[[900, 0], [2500, 200], [900, 2400]]] },
  houses: { boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }] },
}));
// in the worker's script they stand among its jobs: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
jobs['far country']({ part: 'houses' }).copies; // one file with one house
jobs['far country']({ part: 'woods', trunks: new Float32Array([905, 18]), treeRoom: 2 }).files;
```

**Gives back:** The job `far country` for `attachWorker`. Its parts: `land`, the rows `from` to `to` of its `picture` of `size` dots, `houses`, `woods`, `lamps`, `traffic` and `crests`. For `woods`, `trunks` holds local x,z pairs and `treeRoom` the clearance in metres (default 2). **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js), [bilkent/own-jobs.js](../../examples/bilkent/own-jobs.js).

## A round city wall with its towers, whole or breached by a siege

`buildRingFortification` of `geometry/towns/fort-ring-wall.js` ([Groups and places](place.md)). Circular curtain fortification (intact or siege-breached): segmented ring curtain wall with crenellated parapet or stepped rubble breaks, battered footing, intact (crenellated and optionally roofed) or ruined round towers with protruding timbers, and a portcullis gatehouse. Worker-safe.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildRingFortification } from 'roamwright/geometry/towns/fort-ring-wall.js';
import { createRubbleStone } from 'roamwright/geometry/towns/ruins-rubble.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const random = mulberry32(4),
  stuffs = Object.fromEntries(['stone', 'cloth', 'roof', 'wood', 'iron', 'rubble'].map(name => [name, new GB()]));
const site = {
  ...{ city: { x: 0, z: 0 }, wallRadius: 120, rng: random, ground: groundAt, space: { id: 'ring', grid: new Map() }, use: () => stuffs, cell: stuffs },
  ...{ between: (a, b) => a + random() * (b - a), charcoal: () => [0.01, 0.01, 0.01], wallDamage: () => 0, stoneCol: () => [0.15, 0.13, 0.1] },
};
const towers = [[0, 0.55, false], [90, 1, true], [180, 1, true]]; // degrees round it, how much of each still stands, and whether it has a roof
buildRingFortification(site, { towers, shapes: createUnitShapes(), rubbleStone: createRubbleStone() });
```

## A round tower of stone that is seen from close by, or climbed past, whole or fallen in

`coursedTower` of `geometry/towns/coursed-tower.js` ([Parts](part.md)). A round tower laid block by block, for one that is seen from near: courses of dressed stone on a dark core, drawing in as they rise, some of them weathered back; string courses, slits winding up it, corbels under its head, a parapet, and a low dome inside that. Told `broken` it is a ruin: hollow, open to the sky, one side of it come down. `roundTower` (masonry-parts.js) is the same from afar, smooth and far lighter. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { coursedTower } from 'roamwright/geometry/towns/coursed-tower.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { top } = coursedTower(into, { wide: 6.6, high: 27, strings: [0.33, 0.67], slits: 7, dome: 2.4, stone: 0xcfc3a4 });
coursedTower(into, { aside: 14, wide: 10, high: 8, course: 0.9, blocks: 14, deep: 1.3, broken: 0.8, brokenTo: 0.6 }); // of rough blocks, long fallen in
```

## A round tower, a row of battlements or a portcullis for a castle of my own

`addRoundTower` of `geometry/towns/fort-parts.js` ([Parts](part.md)). Shared procedural fortification building blocks: radial and linear merlon rows, round towers with battered bases and corbelled heads, town-frame battlements, iron portcullis lattices, sloped walkable ramp decks, and polyline gate framing. Worker-safe: uses only geometry builders and unit transforms, with no DOM or WebGL globals.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { addRoundTower } from 'roamwright/geometry/towns/fort-parts.js';

addRoundTower(into, { x: 0, z: 0, diameter: 8, height: 14, color: [0.22, 0.2, 0.17], cylinder: createUnitShapes().cyl16, loops: 4 });
```

## A row of domed brick stores for grain or for the dead

`buildBeehiveStoreRow` of `geometry/towns/beehive-store.js` ([Wholes](whole.md)). Segmented brick beehive storage chambers arranged in an elongated row (`or singly ({@link buildBeehiveStore`): parabolic corbelled masonry domes seated on a stepped stone plinth, joined by recessed masonry dividers, with low arched brick doorways, recessed timber doors, and crown vent collars. Worker-safe.

```js
import { buildBeehiveStoreRow } from 'roamwright/geometry/towns/beehive-store.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';

const { chambers } = buildBeehiveStoreRow(into, { x: 12, z: 8, yaw: 0.35, count: 6, groundAt });
```

**Gives back:** `chambers`, `length`, `width`. **Shown by:** [camps-longhouse.js](../../examples/camps-longhouse.js).

## A shelter of rags, an awning over a street, a crumbled wall or a stone fence

`createCampShelters` of `geometry/towns/camp-shelters.js` ([Groups and places](place.md)). What people without a house live under, or put up for a season: a shelter of rags against a stump of wall, a screened dwelling on an old footing, a bay of a market's street-long awning, an awning of reeds before a door, and the runs a ruin's wall and a kraal's fence are made of. Each is built into a house kit's builders round the kit frame's origin, its front to +z, and takes its measures and its colours from its own random stream, so copies of a look are alike and looks differ. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createCampShelters } from 'roamwright/geometry/towns/camp-shelters.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  kit = houses.kitNew(),
  { stoneFence } = createCampShelters();
houses.kitAt(kit, 4, 0, 2, 0.3, false, stoneFence, mulberry32(3)); // at x 4, z 2, turned by 0.3
```

**Gives back:** Builders, each (kit, random, ...) into a kit's builders. `reedAwning(kit, random, wide, deep)` stands before the front of a hut `wide` by `deep` metres; `crumbledWall(kit, random, height, thick)` takes metres. **Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## A small mosque with its porch and minaret, a domed church, a bathhouse or a tomb

`domedHall` of `geometry/towns/domed-hall.js` ([Wholes](whole.md)). A hall under one dome, as people have built it for a dozen faiths and uses: four walls of rubble, a drum pierced by windows, a dome of lead sheets, and where it has them a porch of arches under small domes and a slender tower with a gallery. It is a recipe of public parts: with other words it is a small mosque, a church of a village by the sea, a bathhouse lit by the holes of its dome, or a tomb. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { domedHall } from 'roamwright/geometry/towns/domed-hall.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 4 });
domedHall(into, { wide: 10, porch: 3, tower: 19 }); // a small mosque
domedHall(into, { aside: 30, wide: 9, deep: 14, drumHigh: 3.4, ends: 'cross', tower: 0, wall: 0xd8cdb8 }); // a church
domedHall(into, { aside: 60, wide: 13, high: 4, drumHigh: 0, lights: 40, tower: 0, ends: 'none', parts: { walls: { windowWide: 0.3, windowHigh: 0.4 } } }); // a bathhouse
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A sound shell, a canopy of wood over a stage or a bandstand, a ceiling in stepped rings with lamps

`acousticCanopy` of `geometry/towns/acoustic-canopy.js` ([Parts](part.md)). The bowl that hangs over an open stage and throws the sound back to the rows: rings of boards one under the other, stepping down and back to the stage's opening, with lamps let into them, battens, and a broad band round its rim. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { acousticCanopy } from 'roamwright/geometry/towns/acoustic-canopy.js';

const faces = new CityFaces();
acousticCanopy(faces, { at: [0, 9, 0], radius: 6 }); // its back is towards +x
```

**Gives back:** The edge of each ring from the rim's foot in, and `[x, y, z]` of each lamp. **Shown by:** [bilkent/odeon/house.js](../../examples/bilkent/odeon/house.js).

## A steep bank faced with concrete or stone, below a street or behind a yard

`buildBankFacing` of `geometry/towns/bank-facing.js` ([Parts](part.md)). The facing of a steep bank between two levels: a sheet of concrete or stone cast on the slope from its upper edge down to a low toe, in bays with open joints. Held land is a net of squares, and where it falls by metres within one of them its triangles stand up as teeth along any bend; let the land fall short behind the sheet and it is the sheet one sees. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildBankFacing } from 'roamwright/geometry/towns/bank-facing.js';

const faces = new CityFaces();
buildBankFacing(faces, { top: [[0, 0], [20, 0], [38, 6]], foot: [[0, 3], [19.4, 3], [36.8, 8.8]], heightAt: (x, z) => (z > 9 ? 0 : 5) });
```

**Gives back:** Its outline as seen from above. **Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

## A stone bridge of one arch over a stream or a gorge

`buildStoneBridge` of `geometry/towns/bridge-masonry.js` ([Parts](part.md)). Arched stone bridge masonry builders paired with `planRoadBridges`: a full semicircular-arch bridge with dressed voussoirs, string course, coped parapets, parapet piers and splayed wing walls (`a lower segmental-arch stream bridge with splayed wings, end posts and optional parapet colliders ({@link buildSegmentalBridge`); the long many-arched river bridge is `arcade-bridge.js`'s. Ground-height tags (`builder.tg` / `builder.tv`) are populated at footings so moss-aware stone shaders darken damp bases.

```js
import { buildStoneBridge } from 'roamwright/geometry/towns/bridge-masonry.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const frame = { x: 0, z: 0, y: 12, len: 46, rot: 0, dx: 1, dz: 0, px: 0, pz: 1 };
buildStoneBridge(into, frame, { style: 'arch', ground: x => (Math.abs(x) < 12 ? 1.5 : 8.5), random: mulberry32(19) });
```

**Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## A tall pointed gateway with tiles, for an inn, a palace or a mosque's court

`buildPortalGateway` of `geometry/towns/fort-portal.js` ([Parts](part.md)). Monumental recessed pointed-arch portal gateway (for walled inns, compounds, and palace fronts) and its lighting descriptors: projecting piers, deep pointed arch with stepped shaded vault tiers, moulded frame, glazed tile frieze, crenellated crown, and open or shut timber doors. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { buildPortalGateway } from 'roamwright/geometry/towns/fort-portal.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';

const shapes = createUnitShapes(),
  { archRing, kitNew } = createHouseKit({ shapes });
buildPortalGateway(kitNew(), 0, { ...{ color: [0.45, 0.17, 0.08], plaster: [0.68, 0.58, 0.4], tile: [0.04, 0.16, 0.22], timber: [0.07, 0.04, 0.02] }, archRing, box: shapes.box });
```

## A tennis or basketball court from the outline a map has of it

`courtOnOutline` of `geometry/towns/court-on-outline.js` ([Parts](part.md)). A playing court where a map draws one: from the outline of its whole floor, how `playCourt` lays it there. Worker-safe.

```js
import { courtOnOutline } from 'roamwright/geometry/towns/court-on-outline.js';
import { playCourt } from 'roamwright/geometry/towns/play-court.js';

const court = playCourt({ ...courtOnOutline([[0, 0], [17, 0], [17, 36], [0, 36]], 'tennis'), floor: 0x64639a }); // prettier-ignore
```

**Gives back:** Options of `playCourt`: the court lies in the middle, along the way in which the floor reaches farthest. **Shown by:** [bilkent/outskirts.js](../../examples/bilkent/outskirts.js).

## A town wall along any line, with corner towers and gates where the roads come in

`buildPolylineWall` of `geometry/towns/fort-polyline.js` ([Groups and places](place.md)). Polyline landward curtain wall with square pyramid-roofed corner towers, partially dismantled stretches, twin-tower gatehouses with corbelled fighting chambers, raised portcullises and folded timber leaves, plus arched grated culverts where streams pass under the wall. Builds on `wall-runs.js` (`wallRun`) and `fort-parts.js` (`wallGateFrames`). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildPolylineWall } from 'roamwright/geometry/towns/fort-polyline.js';
import { createWallRuns } from 'roamwright/geometry/towns/wall-runs.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { wallRun, markWall } = createWallRuns({ ground: groundAt }),
  wall = [[-80, -40], [80, -40], [80, 60]];
buildPolylineWall({ wall, rawGates: [{ id: 'south', x: 0, z: -40 }], ground: groundAt, rng: mulberry32(7), stone: into, wood: into, wallRun, markWall, shapes: createUnitShapes() });
```

**Gives back:** Resolved gate frames.

## A town's houses built without holding a frame

`cityHouseJobs` of `geometry/towns/city-house-jobs.js` ([Groups and places](place.md)). The houses of a town of today built on workers, one form of one house at a time: a finely made house is some tens of milliseconds' work, which no frame has when one walks into a street.

```js
import { cityHouseJobs, orderCityHouses } from 'roamwright/geometry/towns/city-house-jobs.js';
import { createPool } from 'roamwright/runtime/workers/pool.js';

// the worker: attachWorker({ port: self, jobs: cityHouseJobs() });
const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
const makeHouse = orderCityHouses(pool); // the `makeHouse` of `createCityQuarterView`; without workers the page builds them itself
```

**Gives back:** The jobs by their names, for `attachWorker`. **Shown by:** [bilkent/estates/stand.js](../../examples/bilkent/estates/stand.js), [bilkent/worker.js](../../examples/bilkent/worker.js).

## A town's wall or a cloister of domed rooms, seen from far away

`frameOf` of `geometry/towns/far-shore-parts.js` ([Parts](part.md)). Parts of a far shore (`buildFarShore`), seen from half a kilometre and more: a town's wall with its towers, and a court of small domed rooms. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { farCells, farWall, frameOf } from 'roamwright/geometry/towns/far-shore-parts.js';

const faces = new CityFaces();
faces.place(frameOf({ x: 0, z: -900 }, 12));
farCells(faces, { width: 40, deep: 34 }); // a school or an inn
farWall(faces, { line: [[-80, -700], [90, -720]], height: 10 }, { heightAt: () => 2 });
```

**Gives back:** Its place, the way along its front and the way out of it.

## A walk of boards on piles round a pond or along a bank

`boardwalk` of `geometry/towns/boardwalk-parts.js` ([Parts](part.md)). A walk of boards on piles along a bank, as a part of a recipe: straight, bent, or right round a pond. It lies level and its piles go down to whatever is under them. It says what carries a walker, what stops one, and where a lamp hangs. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { boardwalk } from 'roamwright/geometry/towns/boardwalk-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 }); // with `groundAt(x, z)` its piles reach the bed
boardwalk(into, { round: [22, 17], pieces: 36, tall: [5, 17, 27] }); // round a pond, three of its piles tall enough for a lamp
boardwalk(into, { points: [[0, 30], [8, 34], [20, 34]], wide: 2 });
```

## A wall of loose field stones along a field or a road

`drystoneStone` of `geometry/towns/drystone-wall.js` ([Parts](part.md)). A wall of stones laid without mortar: how it is built up, in one place for the walls of fields, farms and roads.

```js
import * as THREE from 'three';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { drystoneStone, planDrystoneWall } from 'roamwright/geometry/towns/drystone-wall.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { stones, tints } = planDrystoneWall([0, 0], [8, 0], 1, mulberry32(5), { ground: groundAt });
const wall = new THREE.InstancedMesh(drystoneStone(), new THREE.MeshStandardMaterial({ vertexColors: true }), stones.length / 16); // `stones` are its matrices
```

**Gives back:** With `position`, `normal` and a `color` attribute near white.

## A walled town with towers and gates all round

`createCityFortification` of `geometry/towns/fort-city-walls.js` ([Groups and places](place.md)). A plan's optional `lowWall` is its enclosure height in metres. It keeps a plain stone coping and square gate towers. Town-frame fortifications: crenellated curtain walls with round or square towers and arched or lintel gates (a plan's `round` gives round towers and arched gates, its `squareTowers` square towers on such a wall), of one masonry or a stone core faced in brick (its `facing`, `fort-wall-face.js`), masoned walled courts with stepped plinths, masonry lifts, putlog holes, counterforts and arched gateways, and arched quay gates; a plan's `towerFires` sets a watch fire on every curtain tower's top (`K.doors`; not on `wallWalk` great walls). Builds on `land-town-ground.js`'s `gateFrame`, `fort-parts.js` and a house kit's arch primitives. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const fort = createCityFortification({ shapes: createUnitShapes() }),
  plan = { yaw: 0.2, half: 80, depth: 140, wall: 0xb0a088, inland: true, gates: [{ side: 'front', u: 0 }, { side: 'back', u: 0 }] };
const town = fort.cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
fort.cityWalls(town, mulberry32(42));
```

**Gives back:** `cityKit`, `cityWalls`, `courtWall`, `quayGate`, `curtain`, `gateHead`, `roundTower`, `tower`, `ownGateMouth`, `noteGate`. **Shown by:** [small-world-town.js](../../examples/small-world-town.js).

**Made of:**

- `geometry/towns/court-walls.js`: A length of the wall round a court: a stepped plinth, masonry laid in lifts with the holes of its scaffold, a walk behind merlons, and piers on the inside.
- `geometry/towns/fort-enclosure.js`: A low wall round a yard, a burial ground or a small town, with its gate and towers.

## A wheel, a glass case, a grill with a flue or a striped roof for a stand or a cart in a street

`layWheels` of `geometry/towns/cart-parts.js` ([Parts](part.md)). The parts of a cart that sells in a street of today, in the frame of its middle: wheels, body with its painted boards, handle, case, grill with its flue, roof, and the walls of a wagon. `buildStreetCart` (`geometry/towns/street-cart.js`) puts them together. Each takes the whole of a `CartForm` and leaves out what that does not have. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { cartForm } from 'roamwright/geometry/towns/cart-forms.js';
import { layRoof, layWheels } from 'roamwright/geometry/towns/cart-parts.js';

const faces = new CityFaces(),
  stand = cartForm({ base: 'grill', wheels: { count: 4, radius: 0.2 } });
layWheels(faces, stand); // the wheels alone, under a counter of your own
layRoof(faces, stand); // and its striped roof
```

## A whole city on the horizon in one mesh

`buildPlainHouse` of `geometry/towns/city-plain.js` ([Wholes](whole.md)). The houses of a city a kilometre off and farther: each part of a house is four fronts of one face, a roof and what is largest on it, so that ten thousand of them are one mesh. They have the same colours, set-backs and windows as `buildHouse` gives them near by. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildPlainHouse } from 'roamwright/geometry/towns/city-plain.js';
import { planSkyline } from 'roamwright/geometry/towns/skyline.js';

const walls = new CityFaces(), glass = new CityFaces({ panes: true });
for (const house of planSkyline({ seed: 2, reach: 900 })) buildPlainHouse(house, { walls, glass });
```

## A whole quarter of a town of today

`planQuarter` of `geometry/towns/city-quarter.js` ([Groups and places](place.md)). A whole quarter of a town of today from a seed: its streets with a quay along a river, which houses stand on which plots, and what stands on the pavements. A world may give its own street lines instead. This module decides and lists; the faces are made one piece at a time by `buildQuarterPiece` and `buildHouse`, on a worker or over frames. Worker-safe.

```js
import { planQuarter, buildQuarterPiece } from 'roamwright/geometry/towns/city-quarter.js';

const quarter = planQuarter({ seed: 7 });
quarter.houses.length; // each a description for `buildHouse`
buildQuarterPiece(quarter, quarter.pieces[0]); // the faces of one street, crossroads, yard or row of lamps
```

**Gives back:** `houses`: descriptions for `buildHouse`, each with its middle `x` and `z`; `landmarks`: each in its place; `fittings`: `{ items, trees }` (`planFittings`); `pieces`: everything else to be built. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

**Made of:**

- `geometry/towns/street-build.js`: Lays the streets of a plan (`street-plan.js`): the carriageway with its fall to the gutters, strips for standing cars, kerbs that drop where people cross, pavements, and the junctions with their rounded corners, all joined edge to edge.

## A windowless palace, a jumbled keep: blind masses of stone with thrust-out upper walls, ledges and broken roofs

`blindMass` of `geometry/towns/blind-parts.js` ([Parts](part.md)). A blind mass of stone, with neither window nor door: one block of a palace nobody people know built, of a jumbled keep, of a crag cut into walls. Set several of unlike breadths and turns against one another, and no two corners agree. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { blindMass } from 'roamwright/geometry/towns/blind-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const masses = blindMass(into, { wide: 30, deep: 38, high: 26, wall: 0x686964, places: [[0, 0, 0], [22, 0, 6, 0.4]] });
console.log(masses.length, masses[0].solids); // one of each place, and what bars a walker there
```

## Adjoining mapped courts at one height inside one fence

`courtGroup` of `geometry/towns/court-group.js` ([Groups and places](place.md)). Playing courts drawn separately on a map, on one level behind a shared fence. Plan once for both the earthwork and the worker that builds the nets.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { courtGroup, courtGround, buildCourtGroups } from 'roamwright/geometry/towns/court-group.js';

const groups = [courtGroup({ outlines: [[[0, 0], [36, 0], [36, 18], [0, 18]]] })];
const ground = courtGround(groups, () => 2);
const { panels, nets, solids } = buildCourtGroups(new CityFaces(), groups, () => 2);
```

**Gives back:** The courts and their enclosing line, with a common point at which to sample the ground. **Shown by:** [bilkent/estates/club-halls.js](../../examples/bilkent/estates/club-halls.js), [bilkent/estates/courts.js](../../examples/bilkent/estates/courts.js).

## An aqueduct from a pump house, a walk on arches between two buildings

`arcadeWay` of `geometry/towns/arcade-parts.js` ([Parts](part.md)). An aqueduct or a raised way as a part of a recipe: a course on arches that runs straight out from what it lies on, dry or with water in it, and says where its piers stop a walker and where it ends. The arches are those of `buildArcadeBridge` (arcade-bridge.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { arcadeWay } from 'roamwright/geometry/towns/arcade-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 12, deep: 10, high: 13 });
const { end } = arcadeWay(into, { at: front.at, high: 8, long: 30, spans: 3, water: 0x45645d }); // `end`: over its last pier
```

## An arena with its rows of stone seats and gates

`buildAmphitheatre` of `geometry/towns/amphitheatre.js` ([Groups and places](place.md)). An amphitheatre: an elliptical outer wall of arcaded storeys round a cavea of stepped stone seating that falls to a walled arena, with gateways through the wall and the seats on the long and short axes. Every part is a box set on the ellipse, so it goes into any geometry builder with the stone of the town it stands in.

```js
import { buildAmphitheatre } from 'roamwright/geometry/towns/amphitheatre.js';

const { arena, gates } = buildAmphitheatre(into, { x: 0, z: 0, y: 0 }); // where one may stand, and the ways in
```

**Gives back:** The builder, the arena's half-axes, each gateway's outer middle in the world, and the height of the wall's top.

## An awning over a shop or a window

`buildAwning` of `geometry/towns/city-awning.js` ([Parts](part.md)). The awnings over the shops and windows of a town of today: canvas over ribs and a front bar, sagging a little between them, on folding arms, on straight arms that let it drop steeply, or over the bows of a hood that is closed at its sides; plain, striped or edged, its front hanging in scallops or straight, let down more or less far. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildAwning } from 'roamwright/geometry/towns/city-awning.js';

const work = { walls: new CityFaces(), level: 0, dress: { awning: { colour: [0.02, 0.05, 0.2] }, wear: 0.3, seed: 4 } }; // as a house gives it
buildAwning(work, [0.3, 4.7], 3.4, 0.8); // on folding arms, as the house is dressed
buildAwning(work, [0.3, 4.7], 3.4, 1, { kind: 'drop', pattern: 'edged', edge: 'straight' });
buildAwning(work, [0.3, 1.9], 2.9, 1, { kind: 'hood', out: 0.9, fall: 0.9, pattern: 'plain' });
```

## An old city over the water, with its great domes and thousands of roofs

`buildFarCity` of `geometry/towns/far-city.js` ([Groups and places](place.md)). A whole city seen over water or across a valley: its great halls in full (`greatDomedHall`), each with the courts and tombs that belong to it, and round them everything a far shore has (`buildFarShore`): dense quarters that keep off the halls, a wall, towers, smaller domes. Quarters and walls may follow a shore instead of an outline of their own. Worker-safe: it gives arrays, for `kitMeshes` and `cityMesh`.

```js
import { buildFarCity } from 'roamwright/geometry/towns/far-city.js';

const { halls, shore } = buildFarCity({
  halls: [{ x: 0, z: 1200, turn: Math.PI, dome: 24, high: 46, towers: [{ at: 'door', high: 40, wide: 3 }], around: [[70, 0, 40, 34]] }],
  things: [
    { kind: 'roofs', shore: [-600, 600], away: 28, outline: [[600, 1900], [-600, 1900]], heights: [5, 9], every: 12 },
    { kind: 'wall', shore: [-600, 600], away: 18, height: 9 },
  ],
  shoreAt: (x, z) => z - 800,
  out: () => 500,
  heightAt: (x, z) => Math.max(0, (z - 800) / 12),
});
```

**Gives back:** The halls' arrays by what they are made of, for `kitMeshes`; the rest, for `cityMesh`. **Shown by:** [istanbul-1580/far-city.js](../../examples/istanbul-1580/far-city.js).

## An old painted wall whose wash has faded and run; a wall that a catapult's stones have struck

`fadedWash` of `geometry/towns/aged-parts.js` ([Parts](part.md)). What age and war have left on the face of a great wall: its wash faded in patches and streaked by the rain, and the wounds where heavy stones struck it. Each lies on a wall's face (`wallMass`, `boxWall`, `stand`), its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { fadedWash, stoneWound } from 'roamwright/geometry/towns/aged-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 46, deep: 40, high: 30, wall: 0xa06e60 });
fadedWash(into, { at: front.at, wide: 46, high: 30, wash: 0xa06e60, faded: 0xa8806f });
stoneWound(into, { at: front.at, up: 18, aside: -8 });
```

## An old water channel on piers, run dry

`conduitRun` of `geometry/towns/dry-conduit.js` ([Parts](part.md)). A raised conduit on piers, run dry: a channel's bed with low sides, silt dried in it, carried on square stone piers at a bay's spacing, each pier a solid. Laid along one axis of a town pass's frame (`u` across, `v` along, placed at (u, y, -v)), the channel level and the piers standing from below the ground to its bed. Worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { conduitRun } from 'roamwright/geometry/towns/dry-conduit.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

conduitRun({ stone: into, Y: groundAt, solid() {} }, mulberry32(4), { u0: -20, v0: 4, u1: 20, v1: 4, level: 6 });
```

## Balconies of iron, stone or glass on a house front, with flowers, washing and air conditioners

`buildBalcony` of `geometry/towns/city-balconies.js` ([Parts](part.md)). The balconies of a town of today and what people keep on them. `says where a front has them: in columns, along whole storeys, in the middle or here and there, some left out and some of another make than the house's own. {@link buildBalcony` makes one, one window broad or many: behind iron bars, straight or bellied, behind stone balusters, a wall or glass, glazed in, or no more than a rail before a door; on brackets, on mouldings or on iron struts; with flowers, washing and an air conditioner. More plainly farther off. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildBalcony } from 'roamwright/geometry/towns/city-balconies.js';
import { CITY_STYLES, dressHouse } from 'roamwright/geometry/towns/city-styles.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const walls = new CityFaces(),
  random = mulberry32(3),
  style = CITY_STYLES.apartment,
  work = { walls, glass: new CityFaces({ panes: true }), style, dress: dressHouse(style, 110, random), level: 0, chance: createHash(3) };
buildBalcony(work, [0, 1.8], 4); // iron bars on two brackets
buildBalcony(work, [3, 9], 4, { kind: 'stone', foot: 'moulding', depth: 0.9, things: { plants: 0.7 } }); // a long one, of a great house
buildBalcony(work, [10, 12.4], 4, { kind: 'closed', foot: 'struts', things: { cooler: 1 } }); // glazed in to win a room
buildBalcony(work, [13, 15], 4, { kind: 'bellied', things: { washing: 1, plants: 0.4 } });
```

## Benches, jars and barrels before the houses of an old street, the doors left free

`planBeforeDoors` of `geometry/towns/before-doors.js` ([Groups and places](place.md)). What the people of a street keep before their houses, as places alone: a bench, jars, a barrel, a stack of baskets, in a row along the foot of the front, the door left free and no two fronts alike. `standOnGround` stands each. Worker-safe.

```js
import { planBeforeDoors } from 'roamwright/geometry/towns/before-doors.js';

const plots = [{ x: 0, z: -7, wide: 8, deep: 8, turn: 0 }, { x: 9, z: -7, wide: 7, deep: 8, turn: 0 }]; // as `planCloseRows` gives them
const rows = planBeforeDoors({ plots, things: ['bench', 'jars', { thing: 'barrel', words: { wide: 0.5 } }], share: 0.8, seed: 3 });
rows[0]; // { thing, x, z, yaw, words, wide, deep }: its back to the wall
```

**Gives back:** `thing`, `x`, `z`, `yaw`, `words`, `wide`, `deep`. **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Bicycles, stands, carts and cabinets that stand on a slope without a foot in the air

`standFitting` of `geometry/towns/feet-on-ground.js` ([Groups and places](place.md)). Things of a street on ground that slopes: a row of bicycles, a stand, a cart keep each foot on the ground under it, and what has a floor or a door of its own (a cabinet, a machine) stands level with its plinth drawn down to the ground on the low side; what rolls (a container) stands on a level slab of concrete (`slab: true` in its row: also where the ground is level). Whoever sets a thing out of doors sets it with `standFitting`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';

const faces = new CityFaces(),
  heightAt = x => x * 0.06;
standFitting(faces, { kind: 'bicycles', x: 0, z: 0, ax: 1, az: 0, pick: 0.4, count: 4, parked: 1 }, { heightAt }); // each wheel is on the slope
standFitting(faces, { kind: 'container', x: 6, z: 0, ax: 1, az: 0, pick: 0.4 }, { heightAt }); // it does not roll away
```

**Gives back:** The row with its `y` at the base of the fitting, including any lift above the slope. **Shown by:** [bilkent/furnished.js](../../examples/bilkent/furnished.js), [bilkent/green/things.js](../../examples/bilkent/green/things.js).

## Bread, fruit, nuts, cans, bottles or cut flowers set out on a shelf in a street

`layGoods` of `geometry/towns/cart-goods.js` ([Parts](part.md)). What a cart or a stand of today has to sell, as faces for a town's material: rings of bread, rolls, cobs, a heap of nuts with paper cones in it, fruit in a pyramid, cans, bottles, flowers in buckets. `layGoods` fills a shelf of any size with one of them. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layGoods } from 'roamwright/geometry/towns/cart-goods.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const faces = new CityFaces().place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
layGoods(faces, { what: 'cans', across: [-0.5, 0.5], deep: [-0.2, 0.2], up: 0.9, random: mulberry32(3) });
```

## Canals through a town, with locks, bridges, stairs and boats

`createCanalNetwork` of `geometry/towns/canal-network.js` ([Groups and places](place.md)). Navigable canal networks set in a town frame: stone-lined channels cut below street level with weathered embankments and projecting coping, iron mooring rings along the walls, masonry water stairs descending to the waterline, stepped locks with mitre gates and balance beams, arched stone street bridges, elevated high footbridges spanning between tower pairs, optional tiered viewing galleries along a reach, and protruding older stonework stubs where a canal cut an older street grid. All water surfaces go into one sheet ordered with the town's pool material by default. Worker-safe: pure geometry builders with no DOM, WebGL or Three.js imports.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { createCanalNetwork } from 'roamwright/geometry/towns/canal-network.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';

const { buildCanalNetwork } = createCanalNetwork();
const town = {
  ...{ f: townFrame({ id: 'canals', plan: { yaw: 0 }, x: 0, z: 0 }), Y: () => 6, sp: { decks: [] }, orders: [], solid() {} },
  ...{ grey: new GB(), wood: new GB(), iron: new GB() },
};
buildCanalNetwork(town, { canals: [{ id: 'main', pts: [[-50, 20], [10, 20], [50, 40]], width: 9, bridges: [{ s: 52, width: 6.4 }] }] });
```

**Gives back:** `buildCanalNetwork`, `canalReachRuns`, `canalSampleAt`.

**Made of:**

- `geometry/towns/canal-lining.js`: The stone sides and quays of a town's canals.
- `geometry/towns/canal-structures.js`: Canal engineering structures for `geometry/towns/canal-network`: stepped canal locks with mitre gates and balance beams, arched stone street bridges, elevated high footbridges spanning between tower pairs, and multi-tiered viewing galleries overlooking a reach.

## City walls so thick that people walk along their tops, with great gatehouses

`createGreatWalls` of `geometry/towns/fort-great-walls.js` ([Groups and places](place.md)). Walkable monumental city walls: high thick stone curtains with battlements and buttresses, square towers with corbelled heads reached by flights of steps from the walk, interior stairs up from the ground, and vaulted gatehouses with lintels, soffit ribs, murder holes, raised portcullises, and iron-bound timber doors. Every walk, tower head and stair flight registers a walkable deck so visitors can walk the whole rampart circuit. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createGreatWalls, greatGateMouth } from 'roamwright/geometry/towns/fort-great-walls.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { greatWalls, greatGateMouth } = createGreatWalls(),
  fort = createCityFortification({ shapes: createUnitShapes(), greatWalls, greatGateMouth }),
  plan = { yaw: 0, half: 80, depth: 140, wall: 0xb0a088, inland: true, wallWalk: true, gates: [{ side: 'back', u: 0, great: true }] };
const town = fort.cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
fort.cityWalls(town, mulberry32(42));
```

**Gives back:** `battlement`, `flight`, `floor`, `greatGateMouth`, `greatWalls`.

## Close-set houses along crooked lanes, without a gap and without two in one place

`planCloseRows` of `geometry/towns/close-rows.js` ([Groups and places](place.md)). Houses wall to wall along lanes that bend and climb, as an old town grew: each of its own breadth and depth, its front on the lane and square to it, none standing in another, on another lane or outside the town, with plots left empty where you say. What stands on each plot is the caller's: rows of `HOME_FIELDS`, `oldTownHouse`, a stall or a shed. Houses with gardens round them, in a village, are `standHousesAlong`.

```js
import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';

const lanes = [{ line: [[-60, 0], [-10, 8], [40, -4]], width: 3 }, { line: [[-10, 8], [-16, 60]], width: 2.5, stepped: true }];
const plots = planCloseRows({ lanes, empty: (x, z) => (z > 40 ? 0.5 : 0.1), seed: 7 });
const house = plots[0]; // { x, z, wide, deep, turn, lane, along, side }: the middle of its ground, its front towards its lane
```

**Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js).

## Farmland parted into fields, each put to its use, with its yards and tracks

`createFieldSurvey` of `geometry/towns/field-survey.js` ([Parts](part.md)). Parts a farmed land into parcels, as people have parted it over a long time, and says what each is put to.

```js
import { createFieldSurvey } from 'roamwright/geometry/towns/field-survey.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const survey = createFieldSurvey({ noise: createNoise(7).vnoise, height: () => 15 });
```

**Gives back:** `USE`, `bend`, `unbend`, `plan`, `boundary`, `yardAt`, `trackAt`, `layOut`, `draw`, `maps`, `lot`, `points`, `pixel`, `cleared`.

## Farms scattered over a country, each at the end of a track of its own

`planFarmsteads` of `geometry/towns/farmstead-plan.js` ([Groups and places](place.md)). Where the farmsteads of an open country stand, as plain numbers: of the sites its data gives, those that are dry, level and out of others' way, each turned to the nearest road with a grassy track from its gate down to it. A world lays the tracks with its roads, keeps its meadow off the yards and raises each yard (`planFarmyard`, farmyard-plan.js). Worker-safe.

```js
import { planFarmsteads } from 'roamwright/geometry/towns/farmstead-plan.js';

const roads = [{ w: 5, pts: [[-300, 0], [300, 0]] }];
const { farms, tracks } = planFarmsteads([{ x: 40, z: 90 }], { roads, ground: () => 4, wet: () => false });
console.log(farms[0].angle, tracks[0].pts); // it looks down to the road
```

**Gives back:** The yards, their fronts turned `angle` radians; the tracks to them, as roads; and the ground a meadow keeps off, as roads of no length.

## Fields at harvest, with stooks, haycocks, herds and a plough

`planFarmLife` of `geometry/towns/farm-life.js` ([Groups and places](place.md)). What work leaves in the fields by the season: stooks, sheaves, heaps, tools.

```js
import { planFarmLife } from 'roamwright/geometry/towns/farm-life.js';
import { createFieldSurvey } from 'roamwright/geometry/towns/field-survey.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const survey = createFieldSurvey({ noise: createNoise(3).vnoise, road: () => 40, river: () => 50, height: () => 15, clear: () => true, stamp() {}, random: mulberry32 }),
  fields = { ...{ x: -160, z: -160, w: 320, d: 320, scale: 2 }, parcels: [], yards: [], tracks: [], ditches: [] };
survey.plan(fields, { seed: 55, areas: [{ x: -120, z: -120, dx: [60, 60, 60, 60], dz: [60, 60, 60, 60], slant: 0.02 }], yards: [], roads: [] }, [], 64);
survey.layOut(fields);
survey.draw(fields);
const { lots, herds } = planFarmLife({ fields, survey, random: mulberry32(11) }); // for a farm's fields, once they are mapped
```

**Gives back:** `lots`: in the order the shapes come, each the copies of one shape (by `id`: `stook` or `haycock`) drawn within `near` metres in full, and their sites `[x, z, yaw, size, tint]`; `herds`: each herd's build, middle and animals, as `penFlocks` (motion/herds/pen-flocks.js) takes a pen, and the room to keep round each, for the caller's walker.

## Flags on the fronts of a street

`frontFlags` of `geometry/towns/front-flags.js` ([Parts](part.md)). Flags on poles that lean out from the fronts of a street's houses, as hotels, theatres and great shops have them: where each hangs. `createFrontFlags` (rendering/towns/front-flags.js) draws them, moving in the wind. Worker-safe.

```js
import { frontFlags } from 'roamwright/geometry/towns/front-flags.js';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';

const { houses } = planQuarter({ seed: 7 });
const rows = frontFlags(houses, { every: 30, kinds: ['striped', 'halves'] }); // a shopping street
const parade = frontFlags(houses, { every: 9, kinds: ['disc'], seed: 4 }); // a festival
const port = frontFlags(houses, { every: 60, colours: [[0x113855, 0xffffff, 0xb27540]] }); // the quays
```

**Shown by:** [times-square/signs.js](../../examples/times-square/signs.js).

## Hedges, walls, ditches and orchards between the fields of a farm

`planFieldBoundaries` of `geometry/towns/farm-boundaries.js` ([Groups and places](place.md)). The hedges, walls, ditches and orchard trees that part a farm's fields.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { planFieldBoundaries } from 'roamwright/geometry/towns/farm-boundaries.js';
import { createFieldSurvey } from 'roamwright/geometry/towns/field-survey.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const survey = createFieldSurvey({ noise: createNoise(3).vnoise, road: () => 40, river: () => 50, height: () => 15, clear: () => true, stamp() {}, random: mulberry32 }),
  fields = { ...{ x: -160, z: -160, w: 320, d: 320, scale: 2 }, parcels: [], yards: [], tracks: [], ditches: [] };
survey.plan(fields, { seed: 55, areas: [{ x: -120, z: -120, dx: [60, 60, 60, 60], dz: [60, 60, 60, 60], slant: 0.02 }], yards: [], roads: [] }, [], 64);
survey.layOut(fields);
survey.draw(fields);
const { cells, trees } = planFieldBoundaries({ fields, survey, ground: groundAt, hash: createHash(3), random: mulberry32(9) }); // for a farm's fields, once they are mapped
```

**Gives back:** `cells`: by 140 m square, the stones of its walls (a matrix to a stone, and a linear colour to a stone), their far boxes as parts, and its drains' strips as parts; `trees`: rows `[x, z, kind, scale, shade]`, a hedge's with its heading after; `wall(a, b, height)`: lays a wall from `a` to `b` and returns its foot for the caller's walker to collide with.

## Lamps, signs, bins and benches along a road, a path, an avenue or a campus

`furnishWays` of `geometry/towns/furnished-ways.js` ([Groups and places](place.md)). What stands along roads and paths, set out by rule: lamps every so many metres, bins, benches, signs that whoever drives by can read, twin lamps on the island between two carriageways. Each road names what it has; every thing stands behind the kerb, off crossings, junctions and whatever else a world keeps clear. The rows are told to `buildFitting` (street-fittings.js) or built by squares with `buildInSquares`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildInSquares, furnishWays } from 'roamwright/geometry/towns/furnished-ways.js';

const rows = furnishWays({
  ways: [{ line: [[0, 0], [200, 0]], width: 7, things: [
    { kind: 'roadLamp', every: 30, side: 1, back: 0.5 },
    { kind: 'roadSign', face: 'noParking', every: 70, side: 1, back: 0.5, looks: 'traffic' },
    { kind: 'bench', every: 45, side: -1, back: 2.4 },
  ] }],
  seed: 4,
});
const squares = buildInSquares(rows, { heightAt: () => 0 }); // each a `CityFaces`, for `cityMesh`
```

**Gives back:** Rows for `buildFitting`, without `y`. **Shown by:** [bilkent/furnished.js](../../examples/bilkent/furnished.js), [bilkent/standing.js](../../examples/bilkent/standing.js).

## Moles that close a harbour against the sea, with a light at the mouth

`createSeawall` of `geometry/towns/fort-seawall.js` ([Groups and places](place.md)). Fortified harbour seawalls: concentric curving masonry moles stepping seaward from a port frame, or straight moles running out along a line of points, with copings, battlements, walkable decks, sea-piled armour rubble, and round fire-basket lighthouses flanking every harbour mouth or ending a straight mole. Worker-safe.

```js
import { createSeawall } from 'roamwright/geometry/towns/fort-seawall.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { moleRun } = createSeawall();
moleRun(city, mulberry32(4), 0, { pts: [[0, 0], [0, -60]], top: 3 }, [0.45, 0.4, 0.3]); // from the shore out, its top 3 m over the sea
```

**Gives back:** `moleLight`, `mole`, `moleRun`, `seawall`.

## Nets and huts slung over the water between two cliffs

`netPlan` of `geometry/towns/cleft-rigging.js` ([Groups and places](place.md)). The rigging of a cleft harbour (cleft-harbour.js): broad nets slung from rim to rim over the water, and the people who live on them. Heavy hawsers cross the cut square to it at even intervals, each sagging in one curve from rim to rim, with ropes along both rims between them; the net between two hawsers is a sheet (`netSheets`) that droops further, most in the middle of the cut, to be drawn with a net texture rather than built cord by cord. On the hawsers lie plank platforms with huts of weathered boards under roofs of hides, or lean-to sheds; slack sway-lines run down from the hawsers to the mooring rings in the faces below them, and a few lines hang straight down to the water.

```js
import { CLEFT_HARBOUR_DEFAULTS } from 'roamwright/geometry/towns/cleft-harbour.js';
import { createCleft } from 'roamwright/geometry/towns/cleft-plan.js';
import { netPlan } from 'roamwright/geometry/towns/cleft-rigging.js';

const cleft = createCleft({ pts: [[0, -40], [0, 20], [-30, 90], [-20, 170]], width: 40 }),
  rim = cleft.edge(cleft.ledge, CLEFT_HARBOUR_DEFAULTS.faceStep);
const { rows } = netPlan(cleft, CLEFT_HARBOUR_DEFAULTS, rim, rim.map(() => 24), 2); // the knots of each net
```

**Gives back:** Each crossing (`a` and `b` its rim points' indices) with its knots [x, y, z] in the kit's space (x = u, z = -v), and how many pieces a crossing is cut into.

## Pedestrian crossing and speed hump signs, a newsstand, newspaper boxes, crowd barriers, a subway entrance, a sidewalk shed, a steam stack

`stairHole` of `geometry/towns/avenue-things.js` ([Parts](part.md)). What stands on the pavements of a great city's avenue: boxes that sell newspapers, a newsstand with its magazines, steel fences that hold a crowd back, a stair down to the underground railway, the shed of planks and poles under a house that is being mended, a striped stack that carries steam over the road. Kinds of `buildFitting`, each by its numbers. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { stairHole, stairSolid } from 'roamwright/geometry/towns/avenue-things.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  stair = { kind: 'subwayStair', x: 8, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, long: 6.5, name: 'SUBWAY' };
buildFitting(faces, { kind: 'newsstand', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3, name: 'NEWS  SNACKS' });
buildFitting(faces, { kind: 'humpSign', x: 2, y: 0, z: 0, ax: 1, az: 0, pick: 0.2, name: 'HUMP' });
buildFitting(faces, { kind: 'crossingSign', x: 5, y: 0, z: 0, ax: 0, az: 1, pick: 0, wide: 0.64, foot: 1.75 });
buildFitting(faces, stair);
const holes = [stairHole(stair)]; // what `layGround` is to leave open for it
const solids = [stairSolid(stair)]; // and what `addHouses` is to keep visitors out of
```

**Shown by:** [times-square/pavement.js](../../examples/times-square/pavement.js).

## People to walk along the pavements of a real map and to cross where it says so

`footWays` of `geometry/towns/foot-ways.js` ([Groups and places](place.md)). Where one goes on foot in a real town, worked out from the kerbs on its map: a way round every block, along its pavement, and the crossings that join them over the roadways. `createOpenWalkers` (motion/towns/open-walkers.js) sets people on them; a world adds lines of its own over its squares. Worker-safe.

```js
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';
import { footWays, mapCrossings } from 'roamwright/geometry/towns/foot-ways.js';

const crossings = [[[6, -4], [6, 4]]]; // from kerb to kerb
const plan = planStreets({ lines: [{ kind: 'street', points: [[-60, 0], [60, 0]] }, { kind: 'street', points: [[0, -60], [0, 60]] }] });
const ids = mapCrossings(plan, crossings); // the traffic stops where the map says that people cross
const ways = footWays({ blocks: [[[5, 5], [5, 40], [40, 40], [40, 5]], [[5, -40], [5, -5], [40, -5], [40, -40]]], crossings, ids });
ways.filter(({ crosses }) => crosses !== undefined).length; // 1
```

**Gives back:** For `createOpenWalkers`. **Shown by:** [times-square/streets.js](../../examples/times-square/streets.js).

## People who walk round the carts, stands, bicycles and cabinets of a street

`boxesOf` of `geometry/towns/fitting-room.js` ([Wholes](whole.md)). How much ground the things of a street take that stand in the way of whoever walks: carts, stands, bicycles, cabinets, machines at a wall. By it people walk round them (`roundPlacesOf`), nobody walks through them (`boxesOf`, which `solidsOfRows` of furnished-ways.js asks for), and a test can tell whether one stands in a door. Worker-safe.

```js
import { boxesOf, roundPlacesOf } from 'roamwright/geometry/towns/fitting-room.js';

const row = { kind: 'cabinet', x: 4, z: 2, ax: 1, az: 0 };
boxesOf(row); // [{ points: [[3.37, 1.75], ...], high: 1.345 }]
roundPlacesOf(row); // [{ x: 3.685, z: 2, r: 0.49 }, ...] for the `blocks` of a crowd
```

**Gives back:** `[x, z]` corners, and metres over the ground. **Shown by:** [bilkent/extras/index.js](../../examples/bilkent/extras/index.js).

## Piers along a city's river

`fingerPiers` of `geometry/towns/finger-piers.js` ([Groups and places](place.md)). The piers of a port that has grown into a city: one beside another out from a shore, some with a long shed, some bare, some laid out as gardens. Descriptions of houses for `buildPlainHouse` and `createCityHorizon`. Worker-safe.

```js
import { fingerPiers } from 'roamwright/geometry/towns/finger-piers.js';

const piers = fingerPiers({ shore: [[-1560, 0], [-1350, -390], [-760, -1500]], seed: 3, long: [150, 280] });
piers[0].footprint; // four corners, the first side along the shore
```

**Gives back:** The decks, and the sheds on them. **Shown by:** [times-square/horizon.js](../../examples/times-square/horizon.js).

## Quarters of tall flats on the horizon

`buildFarFlats` of `geometry/towns/far-flats.js` ([Parts](part.md)). Blocks of flats a kilometre off, as a city's edge is seen from outside it: each a dark body with a pale band of balconies round every storey, which is all one sees of it from there. Of nearer ones `planQuarter` (city-quarter.js) has the houses.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFarFlats } from 'roamwright/geometry/towns/far-flats.js';

const faces = new CityFaces();
buildFarFlats(faces, { quarters: [{ x: -900, z: 300, over: [200, 300], count: 20, storeys: [8, 14] }], groundAt: () => 0, seed: 29 });
```

## Roads far off with traffic on them, by day and at night

`planFarTraffic` of `geometry/towns/far-traffic.js` ([Groups and places](place.md)). The traffic on the roads of a far country: roads joined end to end into long ways, and vehicles spread over them, each with its way, its place and its pace. Where each is at a moment the shader works out (`createFarTraffic`, rendering/towns/far-traffic.js), so that thousands drive without a line of script a frame. Worker-safe.

```js
import { planFarTraffic } from 'roamwright/geometry/towns/far-traffic.js';

const { ways, cars } = planFarTraffic({ roads: [{ width: 11, cars: 20, lines: [[[700, 0], [3000, 200]]] }], heightAt: () => 0 });
cars.length / 4; // 46 vehicles
```

**Gives back:** `ways`: `count` rows of `WAY_POINTS` points evenly along each, `x, y, z` and the way's length, metres. For each vehicle its row, its place on it (0 to 1), its speed in metres a second, under 0 against the way, and how far right of the middle it keeps; and its colour, with 255 for a large one.

## Rows of windows, a gate of two leaves, a balcony or barred shutters on a wall

`windowRows` of `geometry/towns/front-parts.js` ([Parts](part.md)). What stands on the front of a great building: rows of windows, a ring of stones over an arch, a door of one or two strapped leaves between its jambs, a fanlight, a balcony, barred shutters (its signs are in sign-parts.js). Each lies on a wall's face (`wallMass`, `boxWall`), its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { balcony, leafDoor, windowRows } from 'roamwright/geometry/towns/front-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { front } = wallMass(into, { wide: 14, deep: 10, high: 9 });
windowRows(into, { at: front.at, columns: [-4.5, 0, 4.5], sills: [1.2, 5.4], arched: true, but: [[1, 0]] }); // a door is in the middle
leafDoor(into, { at: front.at, leaves: 2, wide: 2.2, high: 3 });
balcony(into, { at: front.at, up: 5.2, wide: 4 });
```

## Shops along a street of today, with lit signs, panes and awnings

`divideShops` of `geometry/towns/city-shops.js` ([Parts](part.md)). The shops in the lowest storey of a house of today: panes over a low wall, a glazed door, a sign over them that may be painted, lit or of glowing tubes, an awning or a shutter; and the light all that throws on the pavement by night. What a sign says and what stands behind the panes are one trade (`shop-trades.js`). Worker-safe.

```js
import { divideShops } from 'roamwright/geometry/towns/city-shops.js';

const { units } = divideShops({ dress: { seed: 4, has: { awnings: true } }, chance: () => 0.4, trades: [] }, 14, 0); // along a front of 14 m
```

**Gives back:** `entry`: the breadth left to the house's own door, 0 for none; `at`: where that begins.

## Somebody who stands or paces about a camp

`inCamp` of `geometry/towns/camp-primitives.js` ([Parts](part.md)). Low-level encampment geometry primitives: local camp transforms, open-ground clearance, footprint strips, look routing, pitched tent grids, wagon lines, and fortified earthen ramparts with stakes. Worker-safe (no Three.js imports).

```js
import { campWalker, inCamp } from 'roamwright/geometry/towns/camp-primitives.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const [x, z] = inCamp({ x: 40, z: -20, turn: 0.4 }, 6, -2), // 6 m to the camp's right and 2 m back from its middle
  sentry = campWalker(mulberry32(3), x, z, { dx: 12, pace: 0.8 });
```

**Shown by:** [camps-longhouse.js](../../examples/camps-longhouse.js), [camps-shelters.js](../../examples/camps-shelters.js).

## Stacked blocks, a ruined tower's broken head, corner stones, a heap of rubble, riprap before a breakwater

`brokenCrown` of `geometry/towns/block-parts.js` ([Parts](part.md)). Single stones: blocks stacked in courses, the stones that show in a wall's face or bond its corners, the jagged head of a tower that has come down, what lies at its foot, and the stones thrown down before a wall in the water. They stand on or beside the walls of stonework-parts.js. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { brokenCrown, riprap, rubbleHeap } from 'roamwright/geometry/towns/block-parts.js';
import { drumMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { top } = drumMass(into, { wide: 5, high: 6 }); // a broken round tower
brokenCrown(into, { at: top.at, fits: top });
rubbleHeap(into, { ahead: 4, wide: 3 });
riprap(into, { ahead: 12, long: 30 }); // along a breakwater
```

## The arches of a porch, a cloister or a bridge whose curve is seen from near by

`archWall` of `geometry/towns/arch-wall.js` ([Parts](part.md)). The wall over an arch struck from two centres: its two faces and its soffit follow the curve, and a ring of cut stones stands a little proud of it. With `rise` half the opening it is a round arch; with more, a pointed one (less it cannot be). It is laid in the frame the builder stands in, the wall along x and its thickness about z = 0, the middle of the opening at x = 0. Worker-safe.

```js
import { archWall } from 'roamwright/geometry/towns/arch-wall.js';

archWall(kit.stone, { clear: 2.4, rise: 1.7, spring: 2.2, half: 1.5, top: 4.4, thick: 0.46 }, [0.6, 0.55, 0.45]);
```

**Costs:** some 520 triangles with 9 stones

## The bodies of a city's houses, for a shadow or a small model

`prismsOf` of `geometry/towns/city-prisms.js` ([Wholes](whole.md)). The houses of a town as bare bodies: every part of each as its walls and its flat top, nothing more. For a shadow of a whole city, or a picture of it so small that nobody sees a window. Worker-safe.

```js
import { prismsOf } from 'roamwright/geometry/towns/city-prisms.js';

const corners = prismsOf([{ footprint: [[0, 0], [20, 0], [20, -20], [0, -20]], height: 90, age: 90, seed: 4 }]);
corners.length / 9; // triangles, three corners of x, y and z each
```

**Gives back:** Triangles, `x, y, z` of each corner, metres; they look outward.

## The edge of a river or a harbour of today: its wall, its railing or its bollards and tyres

`buildEmbankment` of `geometry/towns/city-embankment.js` ([Groups and places](place.md)). The wall of a river or a dock through a town of today: great blocks down into the water, a string-course and a coping over them, an iron railing, and what keepers and boats need along it: stairs down to a landing, ladders in their recesses, mooring rings, fenders and the mouths of drains. A quay where boats are worked has bollards and tyres in the place of the railing. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildEmbankment, buildQuay } from 'roamwright/geometry/towns/city-embankment.js';

const faces = new CityFaces();
buildEmbankment(faces, [0, 0], [60, 0], { level: -4, stairs: [20] }); // a river's wall, with its railing
// a harbour's quay along its shore, low, with boats at it, and open where a bridge begins
buildQuay(faces, [[0, 40], [70, 46], [110, 30]], { level: -1.5, railed: false, bollards: 9, tyres: 4.5, y: 1.5, open: [[30, 52]] });
```

**Shown by:** [istanbul-today/birds.js](../../examples/istanbul-today/birds.js).

## The ends of a long bridge, down to its banks

`bridgeDecks` of `geometry/towns/bridge-landings.js` ([Parts](part.md)). How a long bridge comes down to its banks: at each end a causeway with its parapets, falling from the bridge's deck to the ground, and the abutment it lands on, with wing walls splayed into the bank. For a bridge of `buildArcadeBridge` or any other on such a frame; and the decks a visitor walks on over all of it. Worker-safe.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { buildArcadeBridge } from 'roamwright/geometry/towns/arcade-bridge.js';
import { bridgeDecks, buildBridgeLandings } from 'roamwright/geometry/towns/bridge-landings.js';

const stone = new GeometryBuilder(),
  ground = (x, z) => Math.min(0, Math.abs(x) - 40) * 0.1,
  frame = { x: 0, z: 0, y: 5, len: 80, w: 4, dx: 1, dz: 0 };
buildArcadeBridge(stone, { ...frame, px: 0, pz: 1, rot: 0 }, { ground, spans: 5 });
buildBridgeLandings(stone, frame, { ground, ramp: 30 });
console.log(bridgeDecks(frame, { ground, ramp: 30 }).length); // 3: the span and the two causeways
```

**Gives back:** `{ surface, x, z, hx, hz, c, s, y, k }`, the span's first: `hx` half as wide, `hz` half as long, `k` how it falls to the metre.

## The ground plan of a buried town laid bare: streets, houses, canals, bridges

`planBaredTown` of `geometry/towns/bared-town.js` ([Groups and places](place.md)). What is left of a town once the sand or the sea has gone from over it: a grid of blocks with the plans of their houses, a great building here and there that filled its block, canals beside every few streets between their banks, and the stubs of the bridges. Lines on the ground and nothing else, for `wallFeet` (`footing-parts.js`) and a road's builder. Plain arithmetic, for workers and the page alike.

```js
import { planBaredTown } from 'roamwright/geometry/towns/bared-town.js';
import { wallFeet } from 'roamwright/geometry/props/footing-parts.js';

const town = planBaredTown({ from: [-80, -60], to: [80, 60], seed: 7 });
wallFeet(into, { lines: town.houses, groundAt });
wallFeet(into, { lines: town.banks, wide: 0.8, high: [0.35, 0.45], groundAt });
```

**Gives back:** Lines of walls, of canal banks, of the middles of canal beds, and across the bridges' stubs.

## The house of a lift, the head of the stairs, roof lights, aerials, coolers and sun panels on a flat roof

`buildRoofThing` of `geometry/towns/city-roof-things.js` ([Parts](part.md)). What stands on the flat roofs of a town of today: stair heads, lift houses, water tanks on legs, coolers, ducts, vents, roof lights, aerials, dishes, sun panels and chimneys. Each is built round the origin of a frame on the roof. Worker-safe.

```js
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { buildRoofThing } from 'roamwright/geometry/towns/city-roof-things.js';

const [walls, glass] = [new CityFaces(), new CityFaces()], // both frames where it is to stand, at the height of the roof
  dress = { seed: 7, wear: 0.4, wall: { surface: SURFACE.render, colour: [0.6, 0.55, 0.47] } };
buildRoofThing({ walls, glass, dress, level: 0 }, 'liftHouse', 0.3);
```

**Made of:**

- `geometry/towns/city-roof-houses.js`: The small houses on the flat roofs of a town of today: the head of the stairs, by whose door one steps out, and the house of the lift's engine with its louvres, ladder and railing.

## The landmarks of a skyline: what one knows a city by from far off

`createFarWalls` of `geometry/towns/far-bodies.js` ([Groups and places](place.md)). Bodies with a shape of their own among far houses: a tower with a head, a great mosque, a silo, a stadium. Each is told by its parts, bodies turned round an upright line and blocks that stand on an outline, and becomes walls for the material of `createFarHouses` (rendering/towns/far-houses.js), so that however many there are they cost no draw of their own. Worker-safe: arrays only.

```js
import { createFarWalls, raiseFarBody } from 'roamwright/geometry/towns/far-bodies.js';

const walls = createFarWalls();
raiseFarBody(walls, 'all', { x: 9000, y: 40, z: 0, parts: [
  { turned: [[6, 0], [4, 80], [14, 86], [14, 94], [0, 104]], wall: 0xd9d5c9, isLit: true },
  { block: [60, 40], from: 0, to: 12, wall: 0xe2ddd0, roof: 0x9b9890, windows: { kind: 2, bay: 3.2, storey: 3.7 } },
] });
walls.close(); // files for `createFarHouses`
```

**Gives back:** `face` takes three or four corners, `look` as red, green, blue and the kind, 0 to 255 each, and for each corner how many bays along its wall and how many storeys up it lies. **Shown by:** [bilkent/around/landmarks.js](../../examples/bilkent/around/landmarks.js).

## The lights of a far town, a shore or a road at night

`farLights` of `geometry/towns/far-lights.js` ([Groups and places](place.md)). The lights of a town across a valley or a water, as points: lamps along its streets and lit windows between them, thick by its shore or its middle and thinner up its hills, for `createLightPoints` to draw in one go. Worker-safe.

```js
import * as THREE from 'three';
import { farLights } from 'roamwright/geometry/towns/far-lights.js';
import { createLightPoints } from 'roamwright/rendering/light/light-points.js';

const shore = [[-900, 800], [700, 800], [700, 1400], [-900, 1400]];
const city = farLights({ outline: shore, every: 22, heightAt: (x, z) => (z - 800) * 0.08, seed: 3 }); // a hillside full of lights
const village = farLights({ outline: shore, every: 90, share: 0.4, up: [2, 4], heightAt: () => 5, seed: 3 }); // a few, low down
const road = farLights({ line: [[-900, 780], [700, 780]], every: 35, up: [8, 8], heightAt: () => 2 }); // the lamps along a quay or a bridge
const looks = { color: new THREE.Color(1, 0.7, 0.36), pointScale: { value: 900 }, emitterDiameter: 1.2, haloDiameter: 9 };
createLightPoints({ ...city, ...looks, intensity: { value: 1 } }); // 0 by day
```

**Gives back:** Three numbers and one for each, as `createLightPoints` takes them. **Shown by:** [istanbul-today/far.js](../../examples/istanbul-today/far.js).

## The pitched roofs and chimneys of a town that nobody flies through

`solidsOfHouse` of `geometry/towns/city-solids.js` ([Wholes](whole.md)). The houses of a town of today as they stop who flies: their walls up to the eaves, and over them every slope, chimney, parapet, dormer and tank as one plain shape, told by the same roof builders that draw them. A dozen shapes to a house, no triangle among them. Worker-safe.

```js
import { addHouses } from 'roamwright/motion/solids/house-solids.js';
import { createSpaces } from 'roamwright/motion/solids/spaces.js';
import { standingHouse } from 'roamwright/geometry/towns/city-solids.js';

const spaces = createSpaces({ id: 'town', flyable: true, ground: () => 0, bound: 200 }),
  footprint = [[0, 0], [12, 0], [12, -14], [0, -14]],
  house = { footprint, height: 13, seed: 7, style: { like: 'apartment', roof: 'hip' } };
addHouses(spaces, [standingHouse(house)]); // worked out when somebody first comes near; `solidsOfHouse(house)` tells it at once
console.log(spaces.overhead.ground(6, -7, 40) > 13); // true: the ridge, over the walls
```

**Gives back:** Its parts one over another, for `addHouses`: the outline of each, the foot and the top of its walls in the world, and `over`: what stands on them, for `solidUnder`. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js).

## The quarters of a real city round a place, each house where the map has it, out to the horizon

`buildFarHouses` of `geometry/towns/far-houses.js` ([Groups and places](place.md)). Whole quarters of a city seen from one to thirteen kilometres off, each house in its true place: thousands of plain bodies as copies of one, told by their middle, their sides, their storeys and their look; the few whose shape one still makes out as walls along their own outline; mosques with dome and minarets. What makes them houses, their rows of windows and balconies, the shader draws (`createFarHouses`, rendering/towns/far-houses.js). Worker-safe: arrays only.

```js
import { buildFarHouses } from 'roamwright/geometry/towns/far-houses.js';

const { copies, walls } = buildFarHouses({
  boxes: [{ x: 900, z: -300, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' }],
  outlines: [{ points: [[1500, 0], [1560, 0], [1560, 40], [1530, 40], [1530, 20], [1500, 20]], storeys: 5, look: 'public' }],
  squares: [{ x: 6000, z: 0, side: 150, count: 14, size: 10, storeys: 3, turn: 0.3 }],
  heightAt: () => 0,
});
```

**Gives back:** The files of both, and where the houses stand, as `landCoverPicture` takes them.

## The rest of a town of today, seen round its quarter and over its river

`quarterBounds` of `geometry/towns/city-skyline.js` ([Groups and places](place.md)). What stands round a quarter of a town of today: where the quarter ends, and the houses beyond it and over its river. Worker-safe.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterBounds, skylineHouses } from 'roamwright/geometry/towns/city-skyline.js';

const quarter = planQuarter({ seed: 7 }),
  bounds = quarterBounds(quarter.plan);
const beyond = skylineHouses({ seed: 7, bounds }); // for `createCityQuarterView`
```

**Gives back:** Its bounds. A plan without a quay throws. **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## The ruins of a burned house: corners of its walls and the rafters of its roof

`wallCorner` of `geometry/towns/burned-parts.js` ([Parts](part.md)). What a fire leaves standing of a house, as parts of a kind of building: a corner where two of its walls still hold each other up, and the charred rafters of a roof that burned through. The rest is made of other parts: a chimney of `wallMass`, fallen beams of `strut`, rubble of `rubbleHeap`. A house of the kit that burned is house-kit-charred.js.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { charredRafters, wallCorner } from 'roamwright/geometry/towns/burned-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
wallCorner(into, { high: 4, places: [[-4, 0, -3], { aside: 4, ahead: 3, turn: Math.PI, high: 5.5 }] }); // two that face each other
charredRafters(into, { up: 3.6, wide: 7.4, deep: 5, rise: 2.2 });
```

## The walls of a town that was burned or sacked

`sootWalls` of `geometry/towns/burned-walls.js` ([Parts](part.md)). The soot a burned town leaves on its own walls (`createCityWalls`): climbing their faces from fires set against them, in a band along their inner foot where the houses beside them burned, and pouring out over the passages of their gates. Each is a skin of the wall's own stone laid a hand's breadth off its face (`stainWallFaces`), so the stone's courses run on through it. Built into a town pass in its frame, `u` across and `v` along, placed at (u, y, -v). Worker-safe.

```js
import { mulberry32 } from 'roamwright';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { sootWalls } from 'roamwright/geometry/towns/burned-walls.js';
import { gateFrame } from 'roamwright/geometry/towns/town-frame.js';

// `town` is the town pass (its stone builder and its ground), `plan` what the town's data tell
sootWalls(town, mulberry32(3), { outline: plan.outline, gates: plan.gates.map(gate => gateFrame(plan, gate)), stone: C(plan.wall) });
```

## Things set or strewn along a quay, a road or a wall

`placesBeside` of `geometry/towns/beside-line.js` ([Parts](part.md)). Places beside a line: along a quay, a road or a wall, one every so many metres, each looking over the line; and things strewn there by chance. For `things` of a planned quarter, birds on an edge, lamps, boats. Worker-safe.

```js
import { kerbBags, placesBeside, strewBeside } from 'roamwright/geometry/towns/beside-line.js';

const block = [[0, 0], [0, 30], [60, 30], [60, 0]]; // prettier-ignore
kerbBags([block]); // bags put out along a residential street
kerbBags([block], { every: 8, count: [3, 7], size: [1.1, 1.5] }); // market after closing
kerbBags([block], { back: [2, 3], colours: [0x556633], count: [1, 2] }); // garden waste
const kerb = [[0, 9], [40, 9], [60, 14]];
placesBeside([[0, 0], [60, 0]], 3, 9); // seats every 9 m, 3 m behind a quay's edge
strewBeside([[0, 0], [60, 0]], { kind: 'nets', every: 10, back: [1.4, 4.5], seed: 3 }); // rows for `planMappedQuarter({ things })`
strewBeside(kerb, { kind: 'bags', every: 14, back: [0.4, 0.6], turns: 0.2, taken: 0.4, seed: 8 });
```

**Gives back:** `[x, z, yaw]` of each: it looks over the line. **Shown by:** [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js), [istanbul-today/birds.js](../../examples/istanbul-today/birds.js).

## To know whether a place is clear of streets, houses and isolated objects

`clearGround` of `geometry/towns/clear-ground.js` ([Parts](part.md)). Where there is still room between a town's streets, houses and individual trees or posts. Worker-safe.

```js
import { clearGround } from 'roamwright/geometry/towns/clear-ground.js';

const isFree = clearGround({
  roads: [{ width: 20, line: [[-50, 0], [50, 0]] }],
  houses: [{ footprint: [[0, 40], [20, 40], [20, 20], [0, 20]] }],
  points: [{ x: -20, z: 30 }], pointRoom: 2,
});
isFree(0, 8); // false: on the road
isFree(-19, 30); // false: within two metres of the tree
isFree(-2, 30, 1); // a narrow object needs only a metre beside the house
isFree(-40, 60); // true
```

**Gives back:** Whether a place is clear. Pass a smaller house clearance for a narrow object, up to the indexed distance apart. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js), [bilkent/estates/streets.js](../../examples/bilkent/estates/streets.js).

## Town walls with a stone core and a face of brick

`isFaced` of `geometry/towns/fort-wall-face.js` ([Matter and motion](matter.md)). The facing of a town's curtain walls and towers (`fort-city-walls.js`): by default a wall is one masonry, its body, coping and merlons all in the wall's colour. A plan's `facing` builds a stone core faced in brick instead: the body stays in the wall's own colour (the brick face, drawn in the town's stone builder), while the core's dressed stone shows where a faced wall shows it, in a projecting footing course, the coping and merlons, and a string course round each tower, all in the town's grey builder. Worker-safe.

```js
import { isFaced } from 'roamwright/geometry/towns/fort-wall-face.js';

const isBrick = isFaced({ facing: { core: 0x8c8474 } });
```

**Gives back:** Whether the plan's walls are a stone core faced in brick.

## What grows on each square of a wide farmland, in a byte or two

`softenFieldCoverage` of `geometry/towns/field-map.js` ([Parts](part.md)). The map of a farmed land as the ground's shader reads it, a few bytes to a square: what grows there, where a path runs.

```js
import { softenFieldCoverage } from 'roamwright/geometry/towns/field-map.js';

const map = new Uint8Array(4 * 64 * 64);
softenFieldCoverage(map, 64, 64); // the fields' edges no longer step from square to square
```

## Where the gates, ramps and steps of a city built in terraces go

`createTerraceFrame` of `geometry/towns/fort-terrace-plan.js` ([Groups and places](place.md)). Terraced retaining-wall local frames and layout planning: computes wall-aligned frames along curved terrace contours, fits straight wall stretches by least squares, places avenue gate landings with cart ramps and stairs, and fills open stretches between gates with alternating stair flights while keeping clearance zones unobstructed. Worker-safe.

```js
import { createTerraceFrame, planTerrace } from 'roamwright/geometry/towns/fort-terrace-plan.js';

const line = (tier, z) => Math.sin(z * 0.01) * 4; // where the wall of a terrace runs
const frame = createTerraceFrame({ tierBand: (tier, z) => [line(tier, z), line(tier, z) + 4] });
const { items } = planTerrace({ index: 0, frame, tierLine: line, centerZ: 0, inside: (x, z) => Math.abs(z) < 70, ground: x => (x > 2 ? 7 : 1), gatePlaces: [0], keep: [] });
```

**Gives back:** `faceX`, `backX`, `topY`, `frameAt`, `straightFace`, `wallAt`, `wallBox`, `wallAdd`, `wallCollider`, `wallDeck`.

## Yards and gardens behind the houses of an old town, instead of bare ground

`planBackYards` of `geometry/towns/back-yards.js` ([Groups and places](place.md)). The ground behind close-set houses, parted into yards: behind each house as broad and as deep a piece as is free, never on a lane, in another house or in another's yard, and the plots nobody has built on. `planBackYards` says where, `standYards` builds them (`houseYard`). Worker-safe.

```js
import { planBackYards } from 'roamwright/geometry/towns/back-yards.js';
import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';

const lanes = [{ line: [[-60, 0], [60, 8]], width: 3 }];
const plots = planCloseRows({ lanes, empty: 0.15, keepEmpty: true, seed: 7 });
const yards = planBackYards({ plots, lanes }); // each { x, z, wide, deep, turn, plot }, its front towards its house, or its lane
```

**Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Inner parts that several share

- `geometry/towns/arch-line.js`: The line of a flat arch: a piece of a circle through both springings and the crown.
- `geometry/towns/canal-plan.js`: Canal footprints for town lots and excavation for the terrain bake.
- `geometry/towns/city-attachments.js`: The fire stairs on the fronts of a town of today, built in the frame of its front, more plainly farther off.
- `geometry/towns/city-bays.js`: The closed bays that stand out of the fronts of houses of today over the street: one window wide or several, over all storeys or some, on brackets or on a moulding, of stone or of boards, with panes to three sides; or shallow fields of another colour that stand on the ground and run up the whole house, with a gable at their top.
- `geometry/towns/city-crowns.js`: How the towers of a city end where they do not end flat: a pointed roof of copper or slate, one long slope, or a lantern of steps with a mast that is lit by night.
- `geometry/towns/city-doors.js`: The front doors of a town of today: a leaf with its panels in a frame, a light over it, and the steps up to it with their rails.
- `geometry/towns/city-facade-windows.js`: A front of windows in a wall of a town of today: which column has balconies, which a bay or a loggia, what stands over the windows of each storey, and the stones, bands and flat piers laid on the wall between them.
- `geometry/towns/city-facade.js`: The fronts of the houses of a town of today above their lowest storey: windows in a wall, piers with windows between, bands of glass, glass all over or a lattice of concrete, with the courses, cornices, balconies and bays that go with each.
- `geometry/towns/city-far-front.js`: A front as it is seen from afar: all its windows on one face, which the panes' shader divides by storey and bay (`rendering/towns/city-glass.js`).
- `geometry/towns/city-footing.js`: How a house of a town of today meets ground that is not level: how high the ground lies along a wall, the base of stone under a floor that stands clear of it, the steps up to a door, and the windows that a front gains where its street falls away.
- `geometry/towns/city-lots.js`: Divides a block of a street plan into the plots houses stand on: rows along every street, shoulder to shoulder, the corner houses turned to both streets, a yard left in the middle where the block is deep enough; or one plot for the whole block.
- `geometry/towns/city-roof-hipped.js`: The hipped roof of a house of a town of today: tiled slopes that rise from the eaves of every open side of any outline and meet in hips and a ridge, gables against the neighbours, tiles over the hips and a gutter along the eaves.
- `geometry/towns/city-roof-plant.js`: What stands on the large flat roofs of a city and on the terraces where its towers step back: a house for the machines in the middle, open cooling towers with their fans, runs of ducts, groups of water tanks, the crane that hangs the window cleaners over the edge, solar panels, decks with plants and seats.
- `geometry/towns/city-styles.js`: The ways houses of today's towns are built, as rows of numbers and names: which uses and ages a row is for, how high it goes, how its front is divided, what it is made of, how it ends at the top and what hangs on it.
- `geometry/towns/city-walling.js`: The wall of a house of today by itself: pierced for its windows, in the house's own stuffs, and what room lies behind each window.
- `geometry/towns/drum-openings.js`: Where the door and the windows of a round wall are.
- `geometry/towns/fabric-roofs.js`: Light roofs of today over large ground: the hall of white fabric stretched over arches in which one plays tennis in winter, and the roof of sun panels over a row of parked cars.
