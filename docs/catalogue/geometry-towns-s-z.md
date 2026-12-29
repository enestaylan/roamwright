---
title: geometry/towns, s-z
---

# geometry/towns, s-z

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/towns/` whose name begins with s to z, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A balustrade round a terrace or a roof, an urn, a stone bench, a garden pool with a fountain, a square's great fountain of bowls

`balustrade` of `geometry/towns/terrace-parts.js` ([Parts](part.md)). What a terrace, a stair head or a formal garden is furnished with in stone: a balustrade of turned balusters between newels, an urn with a clipped bush, a bench, a round basin with its fountain, the bowls of a great one. Each stands on its joint, its front to +z, is built into a house's site (`houseKit.site`), and says what stops a walker. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { balustrade, fountainTiers, gardenBasin, stoneBench, stoneUrn } from 'roamwright/geometry/towns/terrace-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { newels } = balustrade(into, { line: [[-6, 0], [-6, 5], [6, 5], [6, 0]] }); // round three sides of a terrace
for (const { at } of newels) stoneUrn(into, { at });
stoneBench(into, { ahead: 2, aside: 3, pair: true });
const { water } = gardenBasin(into, { ahead: 12, wide: 5, spout: 2.2 }); // where the world lays its water, `wide` across
gardenBasin(into, { ahead: 24, wide: 6 });
const { bowls } = fountainTiers(into, { ahead: 24 }); // a great fountain's middle, two bowls one over the other
```

## A bus shelter or a sign behind the kerb of the nearest road, the nearest spot on a road, room for something near a place

`besideWay` of `geometry/towns/way-places.js` ([Parts](part.md)). Places beside roads and paths, for what stands there one by one: the nearest spot of any way, a spot behind its kerb that looks at whoever passes, and the nearest free one round a place a map or a photograph gives only roughly. Rows that go on along a way are set out by `furnishWays` (furnished-ways.js). Worker-safe.

```js
import { besideWay, roomNear } from 'roamwright/geometry/towns/way-places.js';

const ways = [{ line: [[0, 0], [80, 0]], width: 7 }],
  stop = besideWay(ways, [30, 9], { back: 3 }), // 3 m behind the kerb, looking at the road
  [x, z] = roomNear([50, 2], (px, pz) => Math.abs(pz) > 4); // the nearest place off the road
```

**Gives back:** As `buildFitting` takes it, looking at the way; null where there is none, or no kerb. **Shown by:** [bilkent/furnished.js](../../examples/bilkent/furnished.js), [bilkent/road-looks.js](../../examples/bilkent/road-looks.js).

## A cash machine, a vending machine, parcel lockers, a charging post for cars, a box for returned books

`layScreen` of `geometry/towns/wall-machines.js` ([Parts](part.md)). Machines that stand at a wall or in a row out of doors and serve whoever comes by: one that gives cash, one that sells cans and snacks behind glass, lockers that parcels are left in, a post that charges cars, a box books are given back through. Kinds of `buildFitting`; their backs are at the frame's origin, so that a row with its place on a wall and its way out of it stands them there. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { layScreen } from 'roamwright/geometry/towns/wall-machines.js';

const faces = new CityFaces(),
  at = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...at, kind: 'cashMachine', x: 0, name: 'ATM', colour: 0x1f5fa8 });
buildFitting(faces, { ...at, kind: 'vendingMachine', x: 2, sells: 'cans' });
buildFitting(faces, { ...at, kind: 'parcelLockers', x: 5, columns: 6 });
buildFitting(faces, { ...at, kind: 'returnBox', x: 8, name: 'BOOK RETURN' });
layScreen(faces, { v: 1.4, out: 0.6, wide: 0.4, high: 0.3 }); // a screen on a machine of your own
```

## A drinking fountain in a wall at a street corner, or a long trough under spouts for beasts

`wallFountain` of `geometry/towns/wall-fountain.js` ([Parts](part.md)). A fountain in a wall: a niche under an arch between piers of dressed stone, spouts of bronze in its back, a tablet over them, and a trough before it, under eaves or a plain coping. One finds it at the corner of a street, in a court, by a stable or on a road over a hill. Its water is the page's: a joint stands at each spout, and one on the trough's water. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { wallFountain } from 'roamwright/geometry/towns/wall-fountain.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 2 });
const { spouts } = wallFountain(into, { wide: 2.8, tablet: true, eaves: 0.5 }); // at a street's corner
wallFountain(into, { aside: 6, wide: 1.5, high: 1.6, pointed: 0, trough: 0.4 }); // a plain one for whoever goes by
wallFountain(into, { aside: 14, wide: 7, high: 2, spouts: 4, trough: 5.6, pointed: 0 }); // where a herd drinks
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A few houses of a town set down one by one from a list, to be seen from near and from afar

`standHouses` of `geometry/towns/single-houses.js` ([Groups and places](place.md)). Ordinary houses that stand by themselves, each where its row says: an inn on its square, a manor within its walls, the towers of a hall. Each is told to the town twice, as the spec of the house kit that is built in detail near by, and as the few blocks it is from afar.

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

## A food cart, a baker's or a fruit seller's barrow, an ice cream chest, a coffee wagon in a street

`buildStreetCart` of `geometry/towns/street-cart.js` ([Wholes](whole.md)). A cart that sells in a street of today: a body on wheels with a counter, a case, a grill or a brazier with its flue, a roof of its own, goods set out, a name on it. Its forms come from numbers alone (`geometry/towns/cart-forms.js`): a steel cart with a grill, a baker's red case on spoked wheels, a roaster's barrow, a chest of ice cream, a wagon somebody stands in. It tells where who sells stands and who buys, where smoke rises, and where a parasol goes. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildStreetCart } from 'roamwright/geometry/towns/street-cart.js';

const faces = new CityFaces();
const { smoke } = buildStreetCart(faces, 'grill', { x: 4, z: -2, turn: 0.3 }); // steel, with cans and a flue
buildStreetCart(faces, 'rings', { x: 9, z: -2 }); // a red case full of rings of bread
buildStreetCart(faces, { base: 'barrow', paint: 0x2f5d3a, goods: [{ what: 'fruit', high: 3 }] }, { x: 14, z: -2 });
smoke.length; // 1: where to let it rise
```

**Gives back:** In the world: where who sells stands and who buys (`turn` as here), where smoke rises, where the pole of a parasol goes, where its lamp is, and how much ground it takes, `[along, across]`. **Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A frame of posts and braces, boards for a wall, a floor or a lean-to, a ladder, a wreck's splinters

`timberFrame` of `geometry/towns/woodwork-parts.js` ([Parts](part.md)). The carpentry of a building and its yard: a frame of posts, rails and braces on a wall, single posts and beams, boards laid side by side as a floor, a wall or a roof, struts and ladders, whole or with boards gone, and broken wood in a heap. Each stands on its joint, its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { boarding, timberFrame } from 'roamwright/geometry/towns/woodwork-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
boarding(into, { stands: true, wide: 4, long: 2.4, count: 12, missing: 0.1, wood: 0x6b5236 }); // a wall of planks, some gone
timberFrame(into, { ahead: 0.15, posts: [-2, 2], high: 2.6, rails: [0.3, 2.3], braces: [[-2, 0.3, 2, 2.3]] });
boarding(into, { up: 2.6, wide: 4.2, long: 3, count: 9 }); // and its roof
```

## A gallery with battlements or a railing round the head of a tower

`galleryRing` of `geometry/towns/tower-head-parts.js` ([Parts](part.md)). What stands on a great round tower: a gallery thrust out on corbels, behind merlons, a plain parapet or an iron rail; a tall cone of lead or copper sheets with standing seams, dormers and a finial; and a stair that climbs round the tower's foot to a door above the ground. Each takes its breadth from what it stands on, or is told it. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { piercedDrum } from 'roamwright/geometry/towns/pierced-drum.js';
import { galleryRing, seamedCone, stairAround } from 'roamwright/geometry/towns/tower-head-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { top } = piercedDrum(into, { wide: 9, high: 14 });
const { floor } = galleryRing(into, { at: top.at, fits: top, out: 0.8 });
seamedCone(into, { at: floor.at, wide: 8, rise: 7, dormers: [{ up: 1.2, count: 4 }] });
stairAround(into, { round: 9, high: 3, from: 1.2, to: 0 }); // up to a door in its front
```

## A gazebo, a roll-up banner, a feather flag, a banner between two poles, a table under a cloth with leaflets, a notice on a post

`layTableCloth` of `geometry/towns/stand-parts.js` ([Parts](part.md)). The parts of a stand that a club, a firm or a town sets up for a day in a square: a folding table under a cloth that falls to the ground, what lies on it, a tent on four legs, a banner that rolls out of its case, a flag shaped like a feather, a cloth tied between two poles, a notice on its post, a folding chair, a loudspeaker on a tripod. Kinds of `buildFitting`; `buildClubStand` (club-stand.js) makes a whole stand of them. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { layTableCloth } from 'roamwright/geometry/towns/stand-parts.js';

const faces = new CityFaces(),
  at = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...at, kind: 'marketTent', x: 0, size: [3, 3] });
buildFitting(faces, { ...at, kind: 'rollUp', x: 3, print: { ground: 0x17406e, words: [{ text: 'CONCERT', at: 0.8, high: 0.1, colour: 0xffffff }] } });
buildFitting(faces, { ...at, kind: 'polesBanner', x: 8, long: 5, print: { ground: 0xf2f1ec, words: [{ text: 'SPRING FAIR', at: 0.3, high: 0.4 }] } });
layTableCloth(faces, { long: 2, deep: 0.8, high: 0.76, colour: 0x7c2f28 }); // a cloth alone, over a table of your own
```

## A grove of old trees by a town, or a nursery of young ones in rows; palms leaning over a beach

`growTownGroves` of `geometry/towns/town-groves.js` ([Parts](part.md)). The trees a town grows outside its walls: groves of old ones standing about a middle, and nursery rows of young ones set out in lines to be lifted and sold; and the palms that lean out over a beach either side of its walls. It says where each stands, on dry ground only; which tree it is, is whoever draws them's.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { growBeachPalms, growTownGroves } from 'roamwright/geometry/towns/town-groves.js';

const kit = { f: { water: 0, world: (u, v) => [u, -v] }, Y: () => 4, solid: () => {} },
  trees = growTownGroves(kit, { groves: [{ u: 0, v: 40, r: 30, n: 9 }], nursery: [{ u: 60, v: 0, rows: 4, per: 12, gap: 1.4, row: 2 }] }, mulberry32(3)),
  palms = growBeachPalms({ ...kit, Y: (u, v) => v * 0.1 }, { from: 60, reach: 90 }, mulberry32(3));
```

**Gives back:** Sixteen numbers a tree, its place in the land; a tree of scale 1 is an old one of full height.

## A headstone, a tablet or the back of a stone throne with a round, pointed or shouldered head

`standingSlab` of `geometry/towns/slab-parts.js` ([Parts](part.md)). One slab of stone that stands on edge, its head cut to a shape and its rim bevelled: a headstone, a boundary stone, the high back of a stone throne, a tablet on a wall. A slab with a square head and no more is a `wallMass` (stonework-parts.js).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { standingSlab } from 'roamwright/geometry/towns/slab-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
standingSlab(into, { wide: 0.7, high: 1.1, thick: 0.14, lean: 0.06 }); // an old headstone, leaning back
standingSlab(into, { aside: 4, wide: 1.2, high: 1.7, head: 'shouldered', thick: 0.16 }); // the back of a throne
```

## A hydrant, a street cabinet, a transformer house with a warning plate, a cage for the bins, a skip, a post for ash

`layDanger` of `geometry/towns/service-things.js` ([Parts](part.md)). What serves the houses of a town and stands about them unseen: hydrants, cabinets of the light, the telephone and the traffic, small houses for a transformer with its warning, cages for the bins, skips, posts for ash and cigarette ends. Kinds of `buildFitting`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { layDanger } from 'roamwright/geometry/towns/service-things.js';

const faces = new CityFaces(),
  at = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...at, kind: 'hydrant', x: 0, form: 'pillar' });
buildFitting(faces, { ...at, kind: 'cabinet', x: 2, size: [1.2, 0.4, 1.3], doors: 2, danger: true });
buildFitting(faces, { ...at, kind: 'transformer', x: 6 });
buildFitting(faces, { ...at, kind: 'binCage', x: 11, colour: 0x2f4a38 });
layDanger(faces, { v: 1.5, out: 1.27 }); // the plate alone, where one of your own needs it
```

## A lean-to or a porch roofed with thatch, reeds or palm leaves

`thatchSlope` of `geometry/towns/thatch-slope.js` ([Parts](part.md)). One slope of thatch over a porch, a lean-to or a market's shade, laid as it is by hand: in courses from the eave up, each lapping the one under it, bundle beside bundle and no two of a length, so that its eave hangs ragged. It is seen from below too.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { thatchSlope } from 'roamwright/geometry/towns/thatch-slope.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
thatchSlope(into, { up: 2.6, wide: 12, deep: 4.5, rise: 0.8 }); // its low side to the front
```

## A lighthouse, a round tower that swells and narrows, or splintered rock about its foot

`turnedMass` of `geometry/towns/turned-parts.js` ([Parts](part.md)). What is round and of no one breadth, and rock that stands up in splinters: the shaft of a lighthouse with its foot, waist and gallery, a well head, a chimney, a stack of basalt, the jagged ribs of a tower that was never dressed. Built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { shards, turnedMass } from 'roamwright/geometry/towns/turned-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const site = houses.site(houses.kitNew(), { seed: 5 });
const { top } = turnedMass(site, { shape: [[9, 0], [8, 1], [5.4, 18], [7.4, 19], [7.4, 19.6]], sides: 20 });
shards(site, { count: 40, wide: 26, inner: 9, high: 6, falls: 0.7 });
```

## A long stone bench with worn edges and things left on it

`stoneBench` of `geometry/towns/stone-bench.js` ([Parts](part.md)). A long bench of stone as a public square has it: blocks set one beside the other with a joint between, their edges rounded and rubbed pale by who sits there, and what people have put down on it for a moment: a paper cup, a bag, yesterday's paper. A kind of `buildFitting`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { stoneBench } from 'roamwright/geometry/towns/stone-bench.js';

const faces = new CityFaces();
stoneBench(faces, { long: 8, left: 5, pick: 0.4 }); // about the middle of the frame, five things on it; among the things of a street: `{ kind: 'wedgeBench', ... }`
stoneBench(new CityFaces(), { long: 2, low: 0.45, high: 0.45, left: 0 }); // a garden seat
stoneBench(new CityFaces(), { long: 14, low: 0.9, high: 0.9, every: 2, left: 0 }); // a terrace wall
```

## A low wall of piled stones round a yard or beside a lane, or an iron gate in one

`fieldstoneWall` of `geometry/towns/yard-bound-parts.js` ([Parts](part.md)). What bounds a yard nobody has cared for: a low wall of field stones piled without mortar, and a gate of iron bars under a hoop. Each is a part of a recipe; the wall follows the ground it is piled on. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { barredGate, fieldstoneWall } from 'roamwright/geometry/towns/yard-bound-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
fieldstoneWall(into, { round: 14, open: 3 }); // once round a yard, open to the front
barredGate(into, { ahead: 14, wide: 2.8, ajar: 0.7 });
```

## A minaret, a factory chimney or a slim light on a quay

`slenderTower` of `geometry/towns/slender-tower.js` ([Parts](part.md)). A tower far higher than it is broad: a square foot, a many-sided shaft that narrows, balconies on corbels in steps, a set-back head and a pointed cap. The same call is a minaret, the chimney of a works or a light over a harbour. A broad round tower with windows is `greatTower` (great-tower.js). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { slenderTower } from 'roamwright/geometry/towns/slender-tower.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 4 });
slenderTower(into, { high: 18 }); // a minaret with one balcony
slenderTower(into, { aside: 20, high: 34, wide: 2.6, sides: 16, balconies: [], head: 0, cap: 0, crown: 0.7, foot: 5, stuff: 'brick', wall: 0x8c4c38 }); // a chimney
slenderTower(into, { aside: 40, high: 15, wide: 3.4, sides: 8, narrows: 0.7, footWide: 4.4, head: 2.2, headStuff: 'glass', cap: 1.4, ends: 'ball' }); // a harbour light
```

## A net of streets, with its crossings and building plots

`planStreets` of `geometry/towns/street-plan.js` ([Groups and places](place.md)). Works out a street plan from its lines: where they meet, how far each street's own strip reaches before the junction begins, the rounded corners between two streets, and the blocks of building ground the streets enclose. Lines may cross at any angle, meet end to side, bend and end. Nothing is drawn here: `street-build.js` lays the streets and `city-lots.js` divides the blocks. Worker-safe.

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

**Gives back:** `nodes`: `{ x, z, legs, corners }`, each corner with the points of its `kerb`, those of the house fronts behind it (`front`) and the ways from the kerb to the land at its two ends (`land`). `legs`: the streets between two junctions, each the line's numbers with its `way`, `from` and `to` (numbers of nodes), `cut` (metres each junction takes of it), `crossings` (`[from, to]` in metres along it where people cross near each end, or null) and `sections`. `blocks`: `{ outline, legs, outer }`, counter-clockwise seen from above, `legs` the street along each side; `outer` is the ground outside all of them. Throws where two junctions lie too near each other for the street between them. **Shown by:** [times-square/streets.js](../../examples/times-square/streets.js).

## A picket line before a camp

`buildPicketLine` of `geometry/towns/wagon-camp.js` ([Groups and places](place.md)). Where the beasts and the wagons of a camp stand: horses along a picket line, and wagons drawn up as a fort or a park.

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

## A port in a cleft of a cliff, or the sea cliff a whole town stands on

`raiseCleftHarbour` of `geometry/towns/town-cliffs.js` ([Groups and places](place.md)). The rock a port stands in, built into the town's kit: the harbour that is a cleft cut through its cliff in place of a quay (geometry/towns/cleft-harbour.js), with the net slung over it, and the sea cliff along its front. The faces go into builders of their own (`kit.strata`, `kit.cliff`), to be drawn as the land's rock and not the town's stone; the hawsers and what hangs on them into `kit.rig`, drawn near and far alike.

```js
import { raiseCleftHarbour, raiseTownCliff } from 'roamwright/geometry/towns/town-cliffs.js';

raiseCleftHarbour(city, groundAt); // `city`, the town's kit; the ground's height there before the cleft was cut
raiseTownCliff(city);
```

## A quay, a stone jetty with bollards, a river bank with a walk on piles, a town's stone bridge, a bridge on piers over a moat

`quayFront` of `geometry/towns/waterside-parts.js` ([Parts](part.md)). The stonework along a harbour or a river in a town, as parts: a quay's front with its coping and fenders, a jetty with mooring posts, a bank built up in brick with a walk of planks on piles before it, a bridge of one flat arch or on piers. Each has its joint on what people walk on and goes down from there into the water, its front to +z, and is built into a house's site (`houseKit.site`). A whole harbour from a line of data is `createHarbourKit` (harbour-kit.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { embankment, flatBridge, pierBridge, quayFront, stoneJetty } from 'roamwright/geometry/towns/waterside-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
quayFront(into, { long: 60, open: [[26, 34]] }); // no facing where the jetty meets it
stoneJetty(into, { long: 40, wide: 7 });
flatBridge(into, { aside: -55, ahead: 14, turn: Math.PI / 2, long: 28, span: 20 });
pierBridge(into, { aside: 40, up: 6, long: 30, climbs: 1.5, piers: [-6, 6] }); // over a dry moat
embankment(into, { line: [[-60, 0], [-50, 1], [-40, 0], [-30, 0]] });
```

## A queue, or people at a stall

`waitingLine` of `geometry/towns/who-waits.js` ([Parts](part.md)). Who stands waiting in a street: a queue along a line, where some talk to the next and some look at their phones; the one who sells at a cart and those who buy. Places for `fillCityStreets` (`seats` of its walkers). Worker-safe.

```js
import { atCart, waitingLine } from 'roamwright/geometry/towns/who-waits.js';

const staying = [
  ...waitingLine([[0, 0], [0, 12], [2, 12], [2, 0]]), // before a ticket booth at 0, 0, once round
  ...waitingLine([[20, 0], [20, 3], [24, 7]], { count: 9, pairs: 0.4, wander: 0.5, thins: 0.6 }), // at a kiosk nobody has put ropes before
  ...atCart({ x: 8, z: 3, yaw: 0.4 }),
];
```

**Gives back:** The first first. Of a queue that thins the last are only there when the day is full (`home`). **Shown by:** [bilkent/extras/index.js](../../examples/bilkent/extras/index.js), [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A roof of boards over an open shed or a hall with no ceiling, its rafters seen from within

`beamRoof` of `geometry/towns/shed-parts.js` ([Parts](part.md)). The roof of a shed, a smithy, a barn or a hall that is open to its rafters: two slopes of boards on their beams, seen from beneath as well as from above. It runs along its joint's front, its springing at the joint's height, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { beamRoof } from 'roamwright/geometry/towns/shed-parts.js';
import { post } from 'roamwright/geometry/towns/woodwork-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
post(into, { aside: 4, pair: true, row: 3, gap: 4, rowAlong: 'ahead', wide: 0.4, high: 3.6, sunk: 0.4 });
beamRoof(into, { up: 3.6, wide: 8, deep: 8, rise: 2.4, rafters: 5, ties: 3, boards: 7 });
```

## A roof whose tiles are seen one by one, whole or with a hole in it

`tiledSlope` of `geometry/towns/tiled-slope.js` ([Parts](part.md)). One slope of a roof, tile by tile: courses of tiles, slates or shingles that lie one over another, a hole blown or fallen through them, and what of them is strewn about it. For a roof that is seen from close by or stood upon; a street's roofs have their tiles in the picture on them (`gableRoof`).

```js
import { GeometryBuilder } from 'roamwright';
import { tiledSlope } from 'roamwright/geometry/towns/tiled-slope.js';

const roof = new GeometryBuilder();
// two slopes of a ridge 2.4 m over eaves 8 m apart, the one torn open
tiledSlope(roof, { ahead: 4, wide: 9, long: 4.66, pitch: 0.54, hole: { x: 1, up: 2.6, wide: 2, long: 1.6 } });
tiledSlope(roof, { ahead: -4, turn: Math.PI, wide: 9, long: 4.66, pitch: 0.54 });
```

## A round roof for a barn or a boathouse, a net of strands and stones under a vault

`barrelRoof` of `geometry/towns/vault-parts.js` ([Parts](part.md)). Curved roofs: the round roof of a barn or a boathouse with its ribs, closed at both ends; and a net of gilt strands with a stone at each crossing, hung under a vault. Each runs along its joint's front, its springing at the joint's height, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { hollowWalls } from 'roamwright/geometry/towns/stonework-parts.js';
import { barrelRoof, vaultNet } from 'roamwright/geometry/towns/vault-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { top } = hollowWalls(into, { wide: 14, deep: 20, high: 5, doorWide: 4, doorHigh: 3.6 });
barrelRoof(into, { at: top.at, fits: top, rise: 5, ribs: 6 });
vaultNet(into, { ahead: 30, wide: 10, rise: 3, long: 24 });
```

## A round wall of logs, a ring of boulders or a roof of turf

`boulderRing` of `geometry/towns/turf-parts.js` ([Parts](part.md)). The parts of a round house under turf: a ring of boulders laid dry, walls of logs with a door of planks, and a thick roof of sod with a hole at its crown for the smoke. Parts of a house as those of house-parts.js; the way in, to +z, breaks the stone and the timber. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { boulderRing, logRing, turfRoof } from 'roamwright/geometry/towns/turf-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
const { floor } = boulderRing(into, { wide: 7 });
const { eaves } = logRing(into, { at: floor.at, fits: floor, high: 2.8, wall: 0x7a6248 });
turfRoof(into, { at: eaves.at, fits: eaves, rise: 2.4, roof: 0x5a6b3c });
```

## A shelter where people wait for a tram or a bus

`buildStop` of `geometry/towns/street-stop.js` ([Parts](part.md)). A stop of a tram or a bus on a pavement: a shelter open to the road, with a roof, a bench, a frame of panes or boards behind it, a poster lit from inside by night and a strip of light under the roof; or a post with a plate alone, where there is no room for more. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildStop } from 'roamwright/geometry/towns/street-stop.js';

const faces = new CityFaces();
faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
buildStop(faces); // of glass and steel, with a poster at its end
buildStop(faces, { long: 3, back: 'boards', roof: 'arched', poster: false, paint: [0.02, 0.09, 0.05] }); // of timber, in a village
buildStop(faces, { long: 0 }); // a post with a plate
```

**Shown by:** [bilkent/stops.js](../../examples/bilkent/stops.js).

## A shipwright's or a timber yard, a corral or boats on a beach, placed in a town's plan

`raiseTownYards` of `geometry/towns/town-yards.js` ([Groups and places](place.md)). The craft yards of a town, from rows: slipways, seasoning timber, log piles, saw trestles, log rafts and drying racks (geometry/towns/craft-yards.js), corrals of post and rail with their trough and fodder, and boats drawn up on a beach. Each is built into the town's own timber and stone, so a yard is seen as far as the town's quay and piers are, and keeps the visitor off its ground.

```js
import { Matrix4 } from 'three';
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { raiseTownYards } from 'roamwright/geometry/towns/town-yards.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const M = new Matrix4(), // the town's frame, shared by its builders
  town = {
    wood: Object.assign(new GeometryBuilder(), { M }),
    grey: Object.assign(new GeometryBuilder(), { M }),
    f: { world: (u, v) => [u, -v], water: 0 },
    Y: () => 2,
    solid: () => {}, // told the ground a yard keeps the visitor off
    herds: [],
  };
raiseTownYards(
  town,
  [
    { kind: 'slipway', u: 40, v: 6, rise: 0.4, hull: { length: 20 } },
    { kind: 'corral', u: -30, v: 50, r: 9, horses: 4 },
  ],
  mulberry32(3),
);
```

## A sign over a door, a round of rings on a wall, or cloth hung down a front

`hangingSign` of `geometry/towns/sign-parts.js` ([Parts](part.md)). What hangs on a front to be seen from the street: a round of rings, a boss, a board hung out on its arm, and strips of cloth. Each lies on a wall's face, its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { hangingSign } from 'roamwright/geometry/towns/sign-parts.js';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
hangingSign(into, { at: wallMass(into, { wide: 6, deep: 8, high: 6 }).front.at, up: 3 });
```

## A skeletal spiral stair of bronze or iron, or a narrow winding stair of planks

`windingStair` of `geometry/towns/winding-stair.js` ([Parts](part.md)). An open stair of metal or wood that winds round a newel in the middle of a room or up the inside of a tower, seen through from every side: treads fanned round the newel, a post at the outer end of each and a rail that climbs with them. A stair of stone that fills its shaft is `spiralStair` of a room (geometry/rooms/room-stairs.js).

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { windingStair } from 'roamwright/geometry/towns/winding-stair.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
windingStair(into, { up: 0.1, high: 13, turns: 3.6, metal: 0xad8f6f }); // it hangs from the vault, its foot off the floor
windingStair(into, { wide: 3, high: 5.6, turns: 1.7, pierced: true, above: 1.2, metal: 0x34302e }); // of iron gratings, up through a floor
```

## A stack of logs, or the blocks and shores under a ship on the slip

`logStack` of `geometry/towns/timber-yard-parts.js` ([Parts](part.md)). What lies in a timber yard and on a building slip: logs stacked on bearers, sorted by length, and the blocks and shores that hold a hull upright while it is planked. Each stands on its joint and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { hullCradle, logStack } from 'roamwright/geometry/towns/timber-yard-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
logStack(into, { long: 12, count: 5, courses: 2 });
hullCradle(into, { ahead: 9, long: 14, wide: 4 }); // for a hull 14 m long that lies along x
```

## A stair or a walk up and round a natural hill, a path cut into a hillside with its retaining walls

`hillStair` of `geometry/towns/slope-parts.js` ([Parts](part.md)). Ways built into a slope of living ground: a stair that climbs a hillside from corner to corner, each step on the ground under it, and a path cut level across a bank with the walls that hold it. They read the ground they stand on, so they suit a hill as it is and need no terrace first; for a flight between two levels take `stairFlight` (masonry-parts.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { benchedPath, hillStair } from 'roamwright/geometry/towns/slope-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const groundAt = (x, z) => Math.max(0, 9 - Math.hypot(x, z) * 0.4); // metres over the building's own ground
const site = houses.site({ ...houses.kitNew(), groundAt }, { seed: 3 });
hillStair(site, { onGround: true, points: [[20, 4], [10, 9], [4, 2]], parapet: 0.6 });
const round = Array.from({ length: 48 }, (_, i) => [Math.sin(i / 7.64) * 13, Math.cos(i / 7.64) * 13]);
benchedPath(site, { onGround: true, points: round, closed: true, gaps: [[12, 7, 4]] });
```

## A stand of steps to sit on and look out from: glowing glass, boards or stone

`stepStand` of `geometry/towns/step-stand.js` ([Parts](part.md)). A stand of broad steps in the open, on which people sit and look out over a square: as wide at the back as at the foot or wider, its steps of stone, of boards or of glass with light under it, panes or walls at its sides and a wall behind. One climbs it as any ground: its steps are areas of a laid ground (`layGround`), and its sides are faces and bars that stand on them. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { stepStand } from 'roamwright/geometry/towns/step-stand.js';

// glass steps alight from within, spreading towards the back, panes at the sides
const glow = stepStand({ x: 0, z: 0, yaw: 0, width: 10, back: 16, deep: 18, high: 5, steps: 28, tread: { surface: 'signal', colour: 0xc8102e }, strip: {} });
// three high rows of boards on a court
stepStand({ x: 30, z: 0, yaw: Math.PI / 2, width: 24, deep: 4, high: 1.5, steps: 3, tread: { surface: 'wood', colour: 0x9a7650 }, sides: 'none' });
// steps of stone before a hall, low walls beside them
stepStand({ x: 0, z: 40, yaw: Math.PI, width: 30, deep: 8, high: 2.4, steps: 15, tread: { surface: 'stone', colour: 0xb9b1a2 }, nose: { width: 0.08, colour: 0x6d6a64 }, sides: 'wall' });
const walls = new CityFaces(), glass = new CityFaces();
glow.build(walls, glass);
```

**Gives back:** `areas` for `layGround`, after those it stands on; `outline` its ground plan; `solids` what holds a walker at its sides and its back, for `addHouses`; `build` adds the sides and the back; `seats({ taken, seed, from, ways, doing })` tells who sits on its steps, for `createOpenWalkers`: the share of its places taken, by parties, from which step up; how often each way to sit is met (`ground`, `cross`) and what they do there (`phone`, `chat`, `eat`, `drink` ..., '' for nothing). **Shown by:** [times-square/ground.js](../../examples/times-square/ground.js).

## A street lamp, a globe lamp, a road sign, a direction board, a bench, a bin, a bollard, a hydrant, a floodlight at a monument, a flagpole, a pillar of posters or a glazed notice board, for a street, a square, a park or a campus

`buildFitting` of `geometry/towns/street-fittings.js` ([Groups and places](place.md)). What stands on the pavements of a town of today: lamps, traffic lights, trees in their pits, signs, bins, benches, bollards, hydrants, letter boxes, cabinets, stands for bicycles, and the stops of trams and buses. `says what stands where, {@link buildFitting` makes it of faces. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces();
buildFitting(faces, { kind: 'globe', globes: 2, up: 4, x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3 });
buildFitting(faces, { kind: 'pillar', posters: 12, colour: 0x8e3b2e, x: 4, y: 0, z: 0, ax: 1, az: 0, pick: 0.7 });
```

**Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

**Made of:**

- `geometry/towns/doorstep-things.js`: The small things that stand before the houses of a lived-in street: plants in pots and old oil tins, bowls put out for the cats, demijohns of water, tied bags, a board with the day's dishes, a rack of cards, a container on wheels, a scooter, cones, a stool with a glass of tea.
- `geometry/towns/quay-things.js`: What lies about on a quay where boats are worked: stacks of crates, some with fish on ice, heaps of net with their floats, coils of rope, drums and the rings boats are made fast to.
- `geometry/towns/square-fittings.js`: What stands in a square, a park and on a campus: globe lamps with one globe or two, bowls that light the trees over them, bins on a post, floodlights, bare flagpoles, a pillar pasted with posters, a glazed notice board, a stone box of clipped balls, the boom before a car park.

## A street or a lane of an old town that climbs in long low steps with worn stones at their edges

`steppedStreet` of `geometry/towns/stepped-street.js` ([Parts](part.md)). A street that climbs its hill in long low steps: paved treads, each held at its front by a row of dressed stones that feet have rounded. A tread is level along the street and leans across it as the hill does, so the doors on both sides stay at its height. Worker-safe.

```js
import { steppedStreet } from 'roamwright/geometry/towns/stepped-street.js';

const { treads, stones, decks } = steppedStreet({ line: [[0, 0], [2, 30], [0, 60]], width: 4, riser: 0.15 }, (x, z) => z * 0.12);
decks.length; // the treads, as `createDeckSurface` takes them: how high one stands on the street
```

**Gives back:** Triangles, three corners each: the paving with its sides, and the stones at the edges, `tone` how light each is; `decks` as `createDeckSurface` takes them. **Costs:** some 80 triangles a step of a street four metres wide

## A subway grating, cellar doors in a pavement, a steel plate over a trench, a utility's paint marks

`strewIron` of `geometry/towns/street-iron.js` ([Parts](part.md)). The iron of a large city's streets, and what is done to it: gratings over the shafts of an underground railway, the steel doors of cellars in the pavement, plates laid over a trench in the road, the coloured lines by which it is told what runs below. Kinds of `buildFitting`, beside the lids and gullies of underfoot-things.js; `strewIron` spreads them along kerbs and lanes. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { strewIron } from 'roamwright/geometry/towns/street-iron.js';

const faces = new CityFaces();
buildFitting(faces, { kind: 'grating', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.2, size: [6, 1.5], bays: 4 }); // over a shaft
buildFitting(faces, { kind: 'cellarDoors', x: 0, y: 0, z: 4, ax: 1, az: 0, pick: 0.6, ajar: 0.9 }); // one leaf stands open
const rows = strewIron({ kerbs: [[[0, 0], [80, 0]]], roads: [{ line: [[0, 8], [80, 8]], width: 12 }], seed: 3 }); // for `placeThings`
```

**Gives back:** Rows for `placeThings`.

## A tall lit sign with a name from top to foot that stands out from a house, as a theatre's, a diner's or a hotel's

`buildTallSign` of `geometry/towns/tall-sign.js` ([Wholes](whole.md)). Tall signs that stand out from the front of a house and are read by who comes along the street: a case of painted sheet on brackets, a name in glass tubes from top to foot on both its sides, bulbs round its edge, and an arrow, a disc or a star over it. `makes one, {@link tallSigns` hangs them along the fronts of a town. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { buildTallSign, tallSigns } from 'roamwright/geometry/towns/tall-sign.js';

const faces = new CityFaces();
buildTallSign(faces, { name: 'DINER', high: 5, crown: 'arrow' }); // local: it stands out along +u from the wall at u = 0
buildTallSign(faces, { name: 'HOTEL', high: 9, wide: 1.3, paint: 0x1c2a3a, light: 0x59d0ff, bulbs: 0, crown: 'none' }); // plain and tall, one colour of light
const rows = tallSigns(planQuarter({ seed: 7 }).houses, { names: ['DINER', 'HATS', 'JAZZ'], every: 24 }); // rows for `placeThings`
```

**Shown by:** [times-square/signs.js](../../examples/times-square/signs.js).

## A temple, a palace or a great hall: walls with bands, pillars, steps before the door, a roof of solid stone

`wallMass` of `geometry/towns/stonework-parts.js` ([Parts](part.md)). The stonework of a great building: a mass of wall with its bands, the four walls of a house one can walk into, a drum with its bands, a pillar, a flight of steps before a door, a wall round a yard with its piers, a solid wedge for a roof of slabs. Single stones, laid or fallen, are in block-parts.js. They are few large shapes, for palaces, temples and halls that are seen from all over a town, and stand among the house's own parts (house-parts.js) in one recipe. Each stands upright on its joint, its front to +z, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { gableRoof } from 'roamwright/geometry/towns/house-parts.js';
import { doorSteps, pillar, wallMass } from 'roamwright/geometry/towns/stonework-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { top, front } = wallMass(into, { wide: 12, deep: 18, high: 9, wall: 0xb39d82, bands: [[0, 0.5, 0.3], [8.5, 0.4, 0.25]] });
gableRoof(into, { at: top.at, fits: top, rise: 3, lights: false });
doorSteps(into, { at: front.at, wide: 12, count: 5, deep: 5 });
pillar(into, { at: front.at, ahead: 2, up: 0.95, row: 4, gap: 3.4, high: 8 }); // four in a row
```

## A town's own directions on a land: along its front, inland from it, out of its gates

`townFrame` of `geometry/towns/town-frame.js` ([Parts](part.md)). A town's own frame on a land: `u` along its front, `v` inland from it, the frame of each of its gates, and how far a place lies in or about the town. Plain arithmetic, the same on a page and in a worker.

```js
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';

const plan = { yaw: 0.3, half: 160, depth: 220, quayHalf: 90, quay: 3, rise: 10, gates: [] },
  frame = townFrame({ id: 'port', x: 400, z: -200, water: 0, plan });
const [x, z] = frame.world(0, 80); // eighty metres inland of the middle of its front
```

**Shown by:** [small-world-town.js](../../examples/small-world-town.js).

## A tram's rails in the road and its wire over them

`layTramLine` of `geometry/towns/tram-line.js` ([Groups and places](place.md)). The line of a tram: grooved rails let into the road along the ways it takes, and the wire it draws its current from, hung from cross-wires between posts on the pavements. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { layTramLine, layTramTrack } from 'roamwright/geometry/towns/tram-line.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';
import { junctionsAlong, wideRound } from 'roamwright/motion/towns/street-rounds.js';

const { plan, heightAt } = planQuarter({ seed: 7 }),
  net = streetLanes(plan),
  round = wideRound(net, junctionsAlong(plan, plan.legs[0].line)),
  [rails, wires] = [new CityFaces(), new CityFaces()];
layTramLine(rails, wires, { plan, net, round, heightAt });
// along any line of a map, two tracks side by side, the wires over both held by posts out at the kerbs
layTramTrack(rails, wires, { line: [[0, 0], [60, 10], [90, 60]], heightAt, tracks: [-1.7, 1.7], posts: 7 });
// a single track whose wire hangs from what is there
layTramTrack(rails, wires, { line: [[0, 80], [120, 80]], heightAt });
```

**Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## A wall of moving light on a front, round a corner or round a drum

`arcLine` of `geometry/towns/screen-walls.js` ([Parts](part.md)). Walls of moving light as shapes: a screen follows any line on the ground plan, so it lies flat on a front, bends with it, folds round a corner or closes round a drum; it can be one picture or a wall of boards, have windows left free in it, stand before the wall on a frame of steel. What it shows is `rendering/light/screens.js`'s. Worker-safe.

```js
import { arcLine, buildScreens } from 'roamwright/geometry/towns/screen-walls.js';

const { panels, face } = buildScreens([
  { line: [[0, 0], [14, 0]], up: [5, 13] }, // flat, looking to +z
  { line: [[20, -8], [20, 0], [34, 0]], up: [5, 18] }, // folded round a corner
  { line: arcLine([50, 0], 9, 0.2, Math.PI - 0.2), up: [10, 40], holes: { size: 1.7, apart: [5, 6] } }, // round a drum
  { line: [[60, 0], [100, 0]], up: [4.5, 17], cells: [4, 2] }, // eight boards
]);
panels.length; // 11
face.index.length / 3; // its triangles
```

**Gives back:** The points, as `ScreenRow` wants them. **Shown by:** [times-square/signs.js](../../examples/times-square/signs.js).

## A walled town's or a castle's wall with towers and gates, over a hill

`townWall` of `geometry/towns/town-wall.js` ([Groups and places](place.md)). The wall of an old town along a line of your own, over falling ground: stretches of rampart between towers that stand out from it, square, half round or round, open or under a pointed roof, each a little unlike the next, and gates with their arch, their leaves and a chamber over them. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { townWall } from 'roamwright/geometry/towns/town-wall.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site({ ...houses.kitNew(), groundAt: (x, z) => 0.05 * x }, { seed: 2 });
const { gates } = townWall(into, {
  line: [[-70, 10], [0, 0], [60, 24]], // its outside to the right of its way
  courses: {},
  towers: [{ at: 12 }, { at: 45, form: 'half', roof: 'cone' }, { at: 104, form: 'round', high: 14 }],
  gates: [{ at: 78, wide: 3.4 }],
});
// gates[0].front is the foot of its arch on the outside: a bridge goes there
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A whole city below a wall or a hill, looked down on and never walked in

`planStreetRows` of `geometry/towns/street-rows.js` ([Groups and places](place.md)). A town seen from over its roofs, laid out in rows: blocks of houses back to back between streets that all run one way, bent by a formula so that none is straight, each house after the quarter it falls in (its breadth, its height, its walls and its roof). It is the plainest way to a whole city that is looked down on from a wall or a hill and not walked in; one that is walked in is a settlement (`createTownPlan`). What a fire does to it is burning-rows.js.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { mulberry32 } from 'roamwright';
import { createTowns } from 'roamwright/rendering/towns/settlement-town.js';
import { planStreetRows, raiseStreetRows } from 'roamwright/geometry/towns/street-rows.js';

const { Town } = createTowns({ shapes: createUnitShapes(), farMaterial: () => material, gableMaterial: () => material }),
  quarter = { wide: [5, 4], high: [5, 4], walls: [0x8a7a66, 0x9a8f7c], roofs: [0x5a3a30, 0x454a50], roof: { high: [2, 2], along: 0.7 }, chimney: 0.6 };
const houses = planStreetRows({ across: [-200, 200], down: [0, 180], quarterAt: () => quarter, random: mulberry32(5) });
raiseStreetRows(new Town(material, material), houses, { groundAt: () => 0, random: mulberry32(6) }); // then `town.build(group)`
```

**Gives back:** The houses: `{ x, z, yaw, wide, deep, quarter }`, metres and radians.

## A wooden jetty or a pier on piles, sound or broken off

`timberJetty` of `geometry/towns/timber-jetty.js` ([Parts](part.md)). A jetty of timber on piles, sound or wrecked: bays of planks between two rows of mooring piles, and past the last sound one, where a storm or a fire has had the rest, splintered boards that hang down, leaning piles broken off over the water and planks that drift.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { timberJetty } from 'roamwright/geometry/towns/timber-jetty.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
timberJetty(into, { bays: 4 }); // out over the water to +z
timberJetty(into, { aside: 20, bays: 1, lost: 3, water: 1.8 });
```

## Carved writing, a painted sign, a scrawl, moss, soot or runoff on a wall

`signRows` of `geometry/towns/wall-marks.js` ([Parts](part.md)). What is cut, scratched or painted on a wall: rows of signs that nobody can read any more, a drawing told as its strokes, the print of a hand; and the moss that grows there, the soot over an opening that smoke came out of and the runoff under a ledge or out of a joint. Each lies on a wall's face, its front to +z, and is a thin layer of flat strokes. It is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { wallMass } from 'roamwright/geometry/towns/stonework-parts.js';
import { handPrint, mossPatches, signRows, wallDrawing, wallSoot, wallStains } from 'roamwright/geometry/towns/wall-marks.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { front } = wallMass(into, { wide: 3, deep: 0.6, high: 2 });
signRows(into, { at: front.at, up: 1.1, columns: 9, rows: 3 });
const boat = [[[-0.5, 0.2], [-0.3, 0], [0.3, 0], [0.5, 0.2]], [[0, 0], [0, 0.7]]]; // a hull and its mast
wallDrawing(into, { at: front.at, up: 0.2, lines: boat, color: 0x7a2c1e });
handPrint(into, { at: front.at, aside: 1.2, up: 0.9 });
mossPatches(into, { at: front.at, fits: front, high: 2, count: 5 });
mossPatches(into, { aside: 6, ahead: 2, round: 2, wide: 12.5, high: 7, count: 20 }); // all round a tower of 2 m
wallSoot(into, { at: front.at, up: 1, high: 1, coats: 3 }); // over a window that burned
wallStains(into, { at: front.at, up: 1.8, columns: [-0.8, 0.8], wide: 1, strips: 5, ragged: 0.2 }); // out of a joint that weeps
```

## Crates, benches and other props before a building; the ground worn before its door; a tilled bed; a patch of grass, mud or bare earth; cloths hung from a line or a ceiling; shade strung over a lane

`kitProp` of `geometry/towns/yard-parts.js` ([Parts](part.md)). What stands and lies about a building, as parts of its recipe: any prop a kit makes with a function of its own (crates, a bench, a cart), and the ground worn dark where many pass, tilled in furrows or of another kind altogether, and cloths hung up or slung across a lane. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { hangingCloth, kitProp, laidGround, sunCloth, tilledGround, trodGround } from 'roamwright/geometry/towns/yard-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const crate = (kit, random) => kit.wood.box(0, 0, 0, 0.9, 0.7 + 0.3 * random(), 0.9, [0.3, 0.2, 0.12]);
kitProp(into, { make: crate, row: 3, gap: 1.2, solid: [0.9, 0.9] }); // three of them, each by its own chance
trodGround(into, { ahead: 2, wide: 7, deep: 3 });
laidGround(into, { ahead: 9, wide: 12, deep: 8, color: 0x8a7a3a, onGround: true }); // dry grass
tilledGround(into, { aside: 9, wide: 6, deep: 12 }); // the kitchen garden beside it
hangingCloth(into, { up: 2.4, wide: 0.9, long: 1.6, row: 3, gap: 0.3 }); // from a line, a lintel, a ceiling
sunCloth(into, { ahead: 6, up: 3.5, wide: 3.2, deep: 1.3, row: 4, gap: 2.2, rowAlong: 'ahead', cloths: [0xc8b890, 0x2c3a5a] });
```

## Drystone walls laid over the fields, near and far

`createWallCells` of `geometry/towns/wall-cells.js` ([Groups and places](place.md)). Puts field walls into the world square by square, their stones near the eye and a plain ridge far off.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createWallCells } from 'roamwright/geometry/towns/wall-cells.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { cells, wall } = createWallCells({ ground: groundAt, random: mulberry32(5) });
wall([10, 10], [40, 10], 1.1); // from one place to another, a metre and a bit high
```

**Gives back:** `cells` by key; `batch(x, z)` the cell a place lies in, made on first use; `wall(a, b, height)` lays a wall from `a` to `b` (`[x, z]`) into the cell its middle lies in and returns its foot.

## Ivy, a vine or a creeper on a wall, a fence or a tower in a town of today

`buildIvy` of `geometry/towns/wall-ivy.js` ([Parts](part.md)). A creeper on a wall of a town of today, as the town's own faces: leaves that lie over one another on their stems, thick where it has long hold and thin at its rim, with the wall bare between. Told by the wall's own shape, so that it goes round a tower as well as up a fence. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildIvy } from 'roamwright/geometry/towns/wall-ivy.js';

const faces = new CityFaces().place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
buildIvy(faces, { at: (along, up) => ({ point: [along, up, 0], looks: [0, 0, 1] }), long: 8, high: 3 });
// a vine in autumn, on the lower half of a round tower
const round = (along, up) => ({ point: [5 * Math.sin(along / 5), up, 5 * Math.cos(along / 5)], looks: [Math.sin(along / 5), 0, Math.cos(along / 5)] });
buildIvy(faces, { at: round, long: 14, high: 6, share: 0.4, leaf: 0.13, greens: [0x8a2f1c, 0xa4481f, 0x6f5a24] });
buildIvy(faces, { at: (along, up) => ({ point: [along, up, 0], looks: [0, 0, 1] }), long: 3, high: 2, share: 0.95, hangs: true }); // over a coping, hanging down
```

## Loose stones and bushes on a slope, a pasture or waste ground

`strewGround` of `geometry/towns/strewn-ground.js` ([Groups and places](place.md)). What lies and grows wild on open ground about a town, a farm or a ruin: loose stones, many small and few large, brush by the patch, and what people have let fall there: straw, a sherd, a chip of wood. The ways across it and whatever else is told stay free. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { strewGround } from 'roamwright/geometry/towns/strewn-ground.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const kit = houses.kitNew();
strewGround(() => houses.site(kit, { seed: 2 }), {
  groundAt: (x, z) => x / 20,
  stones: { count: 40, size: [0.2, 1.4], area: [-40, -40, 40, 40] },
  litter: [{ thing: 'straw', count: 12, area: [-6, -6, 6, 6], words: { wide: 1.4 } }],
  brush: [{ at: [10, 5], wide: 20, deep: 12, grows: ['bramble', 'thistle'], count: 30, size: 0.8 }], // on a site that has `plant`
  but: (x, z) => Math.abs(z) < 3, // the road
});
```

**Costs:** some 350 triangles a stone **Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Many tables outside a cafe or in a square, with people at them

`tableGroups` of `geometry/towns/table-groups.js` ([Wholes](whole.md)). Groups of tables in a square or before a cafe: rows that people have pushed out of line, a parasol over some, and who sits at them. Rows for `placeThings` and places for `fillCityStreets`. Worker-safe.

```js
import { tableGroups, tableGuests } from 'roamwright/geometry/towns/table-groups.js';

const { tables, parasols } = tableGroups([{ x: 0, z: 0, wide: 7, deep: 11, count: 15, shade: 5 }], { turn: 0.4, set: { chair: 'slats', colour: 0xc01f24 } }),
  guests = tableGuests(tables, { taken: 0.6, heightAt: () => 0 }); // where they sit, and the way they look
```

**Gives back:** Things for `placeThings`. **Shown by:** [times-square/crowd.js](../../examples/times-square/crowd.js).

## Scooters and motorbikes parked along a street

`layScooter` of `geometry/towns/scooter.js` ([Parts](part.md)). Small motorcycles as they stand at every kerb of a southern town: a scooter with its shield, a courier's with his box, a motorbike. One is a form of a few numbers, built about its frame's origin with its nose along the frame, leaning on its stand. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { SCOOTERS, layScooter } from 'roamwright/geometry/towns/scooter.js';

const faces = new CityFaces();
faces.place({ x: 4, y: 0, z: 2, ax: 1, az: 0, nx: 0, nz: 1 });
layScooter(faces, SCOOTERS.scooter);
layScooter(faces, { ...SCOOTERS.courier, paint: 0x2f6f9a });
layScooter(faces, SCOOTERS.motorbike);
```

**In `SCOOTERS`:** `scooter`, `courier`, `motorbike`.

## Strings of lights, lanterns, pennants or wires across a street, from house to house

`buildGarland` of `geometry/towns/street-garlands.js` ([Parts](part.md)). What hangs on lines over and along a street of any time: strings of bulbs, paper lanterns, pennants and bare wires from wall to wall, and ropes between posts. `finds the walls on both sides of a street to hang them from, {@link buildGarland` makes one, and `garlandGlows` is the light it throws on the ground by night. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildGarland } from 'roamwright/geometry/towns/street-garlands.js';

const faces = new CityFaces();
const span = { from: [0, 5, 0], to: [9, 5.4, 2] };
buildGarland(faces, span); // a string of warm bulbs
buildGarland(faces, { ...span, hangs: 'lanterns', every: 1.5, sag: 0.9, colours: [0xc23a2c, 0xe0a030] }); // paper lanterns for a feast
buildGarland(faces, { ...span, hangs: 'pennants', every: 0.3, colours: [0xb8322c, 0xe8e2d2, 0x2f5d8a] }); // for a fair
buildGarland(faces, { ...span, hangs: 'none', sag: 0.15, thick: 0.012 }); // a wire between two houses
buildGarland(faces, { from: [0, 0.95, 4], to: [2, 0.95, 4], hangs: 'none', sag: 0.22, thick: 0.022, line: 0x7a1f28, posts: 0.95 }); // a rope for a queue
```

**Shown by:** [istanbul-today/quay.js](../../examples/istanbul-today/quay.js), [istanbul-today/square.js](../../examples/istanbul-today/square.js).

## The city beyond a quarter: a skyline of towers on a grid, with the known ones in their places

`planSkyline` of `geometry/towns/skyline.js` ([Groups and places](place.md)). The city round a quarter, seen over its roofs and at the end of its streets: blocks of towers on a grid, turned as the city's is, thinner the farther out they lie, with the known towers of its skyline each in its place. The houses are descriptions for `buildHouse`, which `createCityQuarterView` draws in their plainest form as its `beyond`. (`skylineHouses` in `city-skyline.js` is for a quarter with a quay: rows on the far bank.) Worker-safe.

```js
import { planSkyline } from 'roamwright/geometry/towns/skyline.js';

// a dense grid of towers, with one far above the others
const beyond = planSkyline({ seed: 4, turn: 0.5, block: [240, 60], streets: [28, 20], reach: 900, inner: 300, towers: [{ x: 380, z: -930, height: 470, wide: 30 }] });
// a low old city of small blocks, one house in twenty a tower
planSkyline({ seed: 4, block: [70, 45], streets: [12, 10], reach: 500, inner: 150, heights: [9, 22], tall: { share: 0.05, heights: [50, 80] } });
// only the known towers, over a plain
planSkyline({ reach: 0, towers: [{ x: -900, z: 200, height: 250, wide: 45, age: 8 }] });
```

**Gives back:** The houses, the known towers first. **Shown by:** [times-square/horizon.js](../../examples/times-square/horizon.js), [times-square/towers.js](../../examples/times-square/towers.js).

## The gutters, gratings, lids, plates and litter of a city's streets, laid by its kerbs and lanes

`wornStreets` of `geometry/towns/worn-streets.js` ([Wholes](whole.md)). The ground of a street as years of use leave it, in one call: the gutter along every kerb with its silt and scraps, lids and gratings and cellar doors in the pavements, plates and paint and patches on the road, and what fell from somebody's hand. Areas for `layGround` and rows for `placeThings`; each part is one of the engine's own, by itself.

```js
import { wornStreets } from 'roamwright/geometry/towns/worn-streets.js';

const square = [[0, 0], [40, 0], [40, 24], [0, 24]];
const { areas, things } = wornStreets({ pavements: [square], roads: [{ line: [[-20, -7], [60, -7]], width: 12 }], isPavement: (x, z) => x > 0 && x < 40 && z > 0 && z < 24, seed: 3 });
const quiet = wornStreets({ pavements: [square], every: { grating: 0, roadPlate: 0, sprayed: 0 }, litter: 30, gutter: { width: 0.7 } }); // a village: no railway under it
```

**Gives back:** `areas` go before the pavements, under whose edges one half of them lies, and before what is painted on the road; `kerbs` are the sides of the pavements along which a road runs. **Shown by:** [times-square/pavement.js](../../examples/times-square/pavement.js).

## The wreck of a ship or a boat: a keel, bare ribs and what is left of her planks

`shipBones` of `geometry/towns/ship-bones.js` ([Parts](part.md)). What time leaves of a ship on a shore or on the bed of a sea that has gone: her keel and posts, her ribs, bare or broken off, and the strakes that still hold to them. The ribs follow the same lines a whole hull is planked on, so a wreck and a ship of one size are one ship.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { shipBones } from 'roamwright/geometry/towns/ship-bones.js';

shipBones(into, { long: 22 }); // heeled a little on her bilge
shipBones(into, { at: standing(12, 0, 4, 1.1), long: 7, planked: 0.2, broken: 0.5, weed: 0x3a3a24, bleached: 0xe0ddd0 }); // a boat above the tide
```

## Towers of every age for a city's skyline, with set-backs, crowns, louvred storeys and full roofs

`towerStyle` of `geometry/towns/tower-styles.js` ([Parts](part.md)). The towers of a city of a hundred and thirty years, each age with its own: lofts with a heavy cornice, blocks of stone and brick that step back like a cake, slender shafts of limestone with a crown, dark slabs with their storeys of louvres, white ones of fins, flats with balconies, granite under a pointed roof, blue glass that runs up past its own roof, and needles. Every row is a way of building for `buildHouse`: take it as it is, or change what is to be otherwise. Worker-safe.

```js
import { TOWER_STYLES, towerStyle } from 'roamwright/geometry/towns/tower-styles.js';
import { buildHouse } from 'roamwright/geometry/towns/city-building.js';

const footprint = [[0, 0], [52, 0], [52, -44], [0, -44]];
buildHouse({ footprint, height: 180, age: 95, seed: 3, style: towerStyle({ height: 180, age: 95 }, () => 0.4) });
// the same city in red stone and with green copper roofs
const spire = { ...TOWER_STYLES.spire, walls: [['stone', [0x9a6a58]]], slates: [0x5f8f7c] };
buildHouse({ footprint, height: 230, age: 95, seed: 3, style: spire });
```

**Gives back:** One of the rows; the nearest where none fits. **Shown by:** [times-square/horizon.js](../../examples/times-square/horizon.js), [times-square/towers.js](../../examples/times-square/towers.js).

**In `TOWER_STYLES`:** `loft`, `tenement`, `cake`, `spire`, `slab`, `fins`, `bands`, `flats`, `granite`, `crystal`, `needle`.

## Trodden ground about a town that ends in tongues and not in a square

`createTownFray` of `geometry/towns/town-fray.js` ([Parts](part.md)). How the bare ground about a dry land's town ends: out from where feet and herds have trodden it, in tongues and notches, so that no edge of a field or of the scrub runs square round a town. Never nearer the walls than the mask it is given: what stands there stands on bare ground still.

```js
import { createTownFray } from 'roamwright/geometry/towns/town-fray.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wornAbout = createTownFray({ noise: createNoise(7).vnoise });
wornAbout(0.4, 210, -80); // 0.4 or more: how far the ground is worn there
```

**Gives back:** Takes how far a place is a town's ground by its walls alone (`townMask`, 1 at them to 0) and returns it with its tongues.

## Public, without an example yet

- `geometry/towns/shop-trades.js`: What shops sell and what they call themselves: a sign says what stands on the shelves, and no two shops close to one another sell the same.
- `geometry/towns/standing-stones.js`: Lofted standing stones, a ring of megaliths and the sealed stone entrance to a mound.
- `geometry/towns/stone-stairs.js`: Outdoor stone stair flights: builds straight flights of grounded masonry treads (each solid down to `footY` so sloping ground never shows daylight beneath them), optional flanking cheek walls and collider callbacks, and returns the flight metrics needed to bind a walkable ramp deck.
- `geometry/towns/street-kinds.js`: The kinds of street a town of today has, as rows of numbers, and how a line of a street plan is read with them.
- `geometry/towns/street-markings.js`: What is painted on a street and let into it: the line between the two ways, lane lines, crossings with their stop lines, bays for standing cars, gullies along the kerbs and manhole covers.
- `geometry/towns/street-sand.js`: Blown sand over a laid-out town: a sheet of sand laid into the town ground atlas across the streets' whole width, deeper where it banks against walls, and the drifts heaped at wall feet and doorsteps as placements for one shared unit shape.
- `geometry/towns/timber-bay.js`: A bay of a timber shed or hall, to be set one after another.
- `geometry/towns/timber-fence.js`: Timber post-and-rail paddock fence builder: constructs circular post-and-rail enclosures grounded on arbitrary terrain heights into a `GeometryBuilder` (worker-safe) or directly as a static `THREE.Mesh`.
- `geometry/towns/tower-masses.js`: How a tower is put together: a foot that fills its lot, parts that step back as they rise, a shaft with its corners cut, small steps under its top, and the storeys that hold its machines, behind louvres.
- `geometry/towns/town-burned.js`: A burned district: a town quarter that fire has gone through.
- `geometry/towns/town-cemetery.js`: A walled arid-land burial ground built into a town pass: low perimeter wall with gate posts, rows of stone-kerbed graves (some wind-scoured open with exposed skeletons, others under intact or broken slabs with standing, leaning or fallen headstones), house tombs along the back side, scattered bones between rows, and wind-driven sand banked against the walls.
- `geometry/towns/town-civic.js`: Capital-scale civic works built into a walled town pass: terraced palace with colonnaded hall and monumental steps, caravan concourse inside a landward gate, garrison parade and drill ground (kerbed perimeter, worn cobbles, practice pells, archery butts, barracks and reviewing stand), and a spiral-carved victory column.
- `geometry/towns/town-compound.js`: Circular self-contained town compounds: a perimeter wall and gate around inward-facing houses, an open hub and an optional well pool.
- `geometry/towns/town-courtyard-inn.js`: Fortified courtyard inn (caravanserai / roadhouse): square crenellated brick enclosure with round corner towers and mid-wall half-round towers, monumental recessed pointed-arch portal gateway, two-storey interior domed room ranges fronted by pointed-arch arcades, lit room doorways, entry steps and walkable decks, arcade lanterns, court well and caravan loads.
- `geometry/towns/town-fields.js`: Worked agricultural plots around an arid or warm-climate town or village: mud-walled irrigated beds with central water channel and fallow rows, stone-kerbed threshing floors with straw heaps and threshing board, and circular cut-thorn livestock pens (near limbs and far silhouette).
- `geometry/towns/town-garden.js`: Walled courtyard gardens for planned towns: rendered perimeter wall with brick plinth, stone coping and pointed-arch gate, four-quarter layout cut by paved walks and stone-lined water rills meeting at a central square pool, a pillared pavilion closing the long walk (domed, or under a tiled pyramid), sunken raked flower and shrub beds bordered by clipped hedges, shade trees along the walls, benches, water planes, and colliders.
  - `geometry/towns/garden-walls.js`: What stands round and in a walled garden of stone: its wall with a brick plinth, a coping and a pointed gate or a boarded wicket, and the pillared pavilion that closes its long walk.
  - `geometry/towns/town-garden-terrace.js`: The parts of a raised or dead town garden: a bed's stone terrace behind its retaining wall and coping, and the podium and stair that carry a pavilion up to the top terrace.
- `geometry/towns/town-ground.js`: Town ground-surface and lamplight atlas rasteriser: converts a laid-out town plan and its lantern coordinates into a 1-metre-per-texel RGBA map (R = softened paving, G = beaten earth, B = quadratic lantern light pools, A = walled town interior) plus a packed bitmask of paved cells for fast footstep/surface queries.
- `geometry/towns/town-houses.js`: Planned-town house-spec synthesis and far-block assembly: turns surveyed town lots into full house specifications (storeys, render, brick, domes, wind towers, roof rooms, drying shades, sleeping galleries, frontage profiles, party-wall heights, outside stairs and foundation depths), emits matching distant instanced blocks, registers box colliders, and supports standalone placed houses.
- `geometry/towns/town-lights.js`: Planned-town nocturnal lighting and hearth smoke: places wall-bracket lanterns along streets and lit lanes, chained lanterns along covered market lanes, square and compound braziers, perimeter keep lanterns with wall-wash records, builder-registered doorway/gateway lights (`K.doors`: lanterns `[u, v, y, chain, rot]`, and fires `[u, v]` on the ground or `[u, v, y]` standing on a structure at height `y`), rooftop hearth smoke sites, and distant city light point arrays.
- `geometry/towns/town-lots.js`: Walled-town building-lot subdivision: places shoulder-to-shoulder lots along arterial streets, canal quays, covered market lanes and secondary lanes, fills interior pockets with courtyard or small back lots, optionally opens the outermost ordinary lots in compact towns, and probes each lot's four neighbours for party-wall coverage.
  - `geometry/towns/town-blocks.js`: A town plan's blocks: the ground its streets, squares and kept ground (canal reserves among it) enclose, its lanes running through them, each with the one or two alignments its houses take.
- `geometry/towns/town-minaret.js`: Slender towers for a town's skyline: a minaret (a square foot, a round shaft ringed by balconies, an onion or needle cap), a needle spire on a drum, and a square tower under such a spire.
- `geometry/towns/town-outskirts.js`: Walled-town outskirts built into a town pass: traders' tent camps and poor shacks outside gates, walled irrigated field plots and threshing floors along gate roads, a stone-walled garrison compound with barracks, stables, storehouse, training pells and supply yard, and configured outlying grounds (caravan staging with picket lines, livestock thorn pens, roadside wells, middens and burial grounds) with distant silhouettes.
  - `geometry/towns/town-midden.js`: A town's midden: heaps of ash and tipped earth, sherds and bones strewn over them.
- `geometry/towns/town-palace.js`: A walled town's ruling compound, built inside `plan.keep` of a town frame in the form the plan names (`keep.form`, see `raiseKeep`; a world adds forms of its own by name): a city's palace (domed hall behind a gateway, wings, a fountain court and palms), a garrison's dark stone keep (a cluster of towers in a plain curtain), and a small port's fort (one corner tower, barracks, a well and trough, lamps at the doors and two watch fires).
- `geometry/towns/town-pitched.js`: A pitched district's defaults and the far version of its houses, apart from the town's houses (town-houses.js) that read them.
- `geometry/towns/town-plan.js`: Walled-town street and district grid planner: allocates a 1-metre occupancy grid over a town frame (`u` from `-half` to `+half`, `v` from `0` to `depth`), stamps reserved grounds, wall margins, squares and arterial streets, and lays wandering district lanes and cross-alleys that never run parallel inside a main street's frontage; a port's cleft harbour (cleft-plan.js) is kept clear along its rims.
- `geometry/towns/town-quarter.js`: Generic walled-port quarter, keep, street-sand drift, avenue palm, waterfront and distant-roof builders for town passes.
- `geometry/towns/town-temple.js`: A town's temple precinct, set in a town frame: a domed hall on a dais of broad, shallow steps facing a square, and a cluster of domed halls with slender spires on a stepped rise.
- `geometry/towns/town-works.js`: Planned-town street furniture and civic works: pointed-arch street arcades, planter-lined boulevards, rectangular and circular market squares with fountains, wells, benches and worn paving stones, covered market lanes with sagging striped awnings and stalls/chests, house-courtyard palms and pools, level and sloped walkable decks, and instanced grove placement matrices.
- `geometry/towns/village-layout.js`: A village strung along its roads: house plots both sides of each road, nearest the village's middle first, each house facing its road with a fenced yard behind (`layVillageYards`), carts, goods and a bench at the crossroads, and shade trees beside some yards and on the green.
  - `geometry/towns/village-yards.js`: What lies about a village's houses (`layVillage`): each house's trodden mud toward its road, and a fenced yard behind it, of stakes and wattle or rails, with a woodpile, a hen coop on legs or a cabbage and bean patch, sometimes a line of washing, and a water barrel by the door.
- `geometry/towns/wall-runs.js`: Free-standing walls on uneven ground: a straight run of wall sunk below the lowest ground under it and topped level over the highest, and a walled rectangle with a gate between two piers.
- `geometry/towns/window-dress.js`: A house's windows chosen from its own seed, one choice to each window by where it is (face, storey, bay) and what is chosen (a salt), the same in the detailed house (JavaScript) and in its far version's painted facade (GLSL): which windows a face leaves out, their sizes, shutters, screens, bars, curtains and which burn at night.
- `geometry/towns/worked-field.js`: Static geometry for a partly tilled and irrigated field.

## Inner parts that several share

- `geometry/towns/sign-letters.js`: Writing on signs: Latin letters, capital and small, digits and stops drawn with one pen, as wide and as fine as a sign wants them, with the marks over and under the letters that many tongues write (Ç, Ğ, İ, Ö, É, Ñ, Å ...).
- `geometry/towns/town-interior.js`: Which cells of a town's plan lie inside its walls.
- `geometry/towns/underfoot-things.js`: What lies in the ground of a town of today and on it: iron lids over what runs below, gratings where the rain goes, and what people and trees let fall.
- `geometry/towns/wall-tags.js`: What is sprayed by night on the shutters and walls of a town: a name written in one breath with a single can, or swollen letters filled with a pale colour inside a dark line.
