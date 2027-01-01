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

**Gives back:** As `buildFitting` takes it, looking at the way; null where there is none, or no kerb. **Shown by:** [bilkent/estates/streets.js](../../examples/bilkent/estates/streets.js), [bilkent/furnished.js](../../examples/bilkent/furnished.js).

## A capital's palace, parade ground, caravan yard and column

`createTownCivic` of `geometry/towns/town-civic.js` ([Groups and places](place.md)). Capital-scale civic works built into a walled town pass: terraced palace with colonnaded hall and monumental steps, caravan concourse inside a landward gate, garrison parade and drill ground (kerbed perimeter, worn cobbles, practice pells, archery butts, barracks and reviewing stand), and a spiral-carved victory column. Worker-safe (no DOM or WebGL).

```js
import { setDown } from 'roamwright/geometry/premises/set-down.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createTownCivic } from 'roamwright/geometry/towns/town-civic.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [], column: { u: 0, v: 60, h: 28 } },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const { spiralColumn } = createTownCivic({ setDown() {}, props: {} }); // a town's own `setDown` and `props` put standards round it
spiralColumn(town, mulberry32(4)); // where the plan has its `column`
```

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

## A check that nothing on a slope hangs in the air and that every road sign stands by a road

`thingsInAir` of `geometry/towns/stands-right.js` ([Parts](part.md)). Three questions to whatever a world sets out along its ways, for its tests: which thing has a corner in the air, which sign stands where nobody passes, and what stands before the lens of a view one is led to. A thing that is level where the ground falls hangs over it at one corner, and a sign that was put "about there" ends up in the middle of a lawn; neither shows from the height a world is mostly looked at. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';
import { signsAstray, thingBefore, thingsInAir } from 'roamwright/geometry/towns/stands-right.js';

const heightAt = x => x * 0.1,
  bench = { kind: 'bench', x: 4, z: 0, ax: 1, az: 0, pick: 0.4 };
thingsInAir(faces => standFitting(faces, bench, { heightAt }), { heightAt }); // []
signsAstray([{ kind: 'roadSign', x: 0, z: 9 }], { isWay: (x, z) => Math.abs(z) < 3 }); // [{ x: 0, z: 9, far: Infinity, row }]

const faces = new CityFaces();
standFitting(faces, bench, { heightAt });
thingBefore(faces, { eye: [4, 2, 2], look: [4, 1, -5] }, { heightAt }); // { x, z, far: 1.8, high: 0.8 }, nearly
```

**Gives back:** Where such a thing stands, and how far its highest foot is off the ground, metres. **Shown by:** [bilkent/furnished.js](../../examples/bilkent/furnished.js), [bilkent/signs.js](../../examples/bilkent/signs.js).

## A domed temple on broad steps, or a cluster of domes and spires

`createTownTemple` of `geometry/towns/town-temple.js` ([Groups and places](place.md)). A town's temple precinct, set in a town frame: a domed hall on a dais of broad, shallow steps facing a square, and a cluster of domed halls with slender spires on a stepped rise. The halls and spires go through the caller's town-house placer, so a world keeps its own houses and colours; the dais and the rise are stone blocks among the town's far parts (`K.town`, drawn near and far as the houses' parts are), with a walkable deck on every step.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createTownTemple } from 'roamwright/geometry/towns/town-temple.js';
import { mulberry32, pickR } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const halls = [];
const { steppedHall } = createTownTemple({
  ...{ placeHouse: (kit, random, u, v, spec) => halls.push({ u, v, ...spec }), pick: pickR }, // a town's own is `createTownHouses`'s
  palette: { fired: [0xb08050, 0xa07048], domes: [0x5080a0, 0x40a090] },
});
const { door } = steppedHall(Object.assign(town, { town: { add: kind => [kind, 0] } }), mulberry32(4), { u: 0, v: 60 });
```

**Gives back:** The precinct builders and the temple's house placer.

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

## A field half ploughed, with its furrows, clods and wet ground

`createWorkedField` of `geometry/towns/worked-field.js` ([Groups and places](place.md)). Static geometry for a partly tilled and irrigated field. Worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createWorkedField } from 'roamwright/geometry/towns/worked-field.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const field = createWorkedField({ bounds: { x0: 0, x1: 22, z0: 0, z1: 5 }, spacing: 1.4, frontAt: () => 16, earthTones: [0x887350, 0x967b56], furrowTone: 0x574331 });
field.buildRidges(into, { Y: groundAt }, mulberry32(61));
```

**Gives back:** The rows, draped patches and static field works. Each method takes an optional final frame breather.

## A flat roof covered with solar panels, seen from the air or from a higher house

`sunFields` of `geometry/towns/sun-fields.js` ([Parts](part.md)). The panels to the sun with which the flat roofs of works, offices and flats are covered: dark fields in rows along the longest wall, each tilted up a little from its outer edge, with ways between them and a free rim, however the outline runs. One face a field, so that a hall of two hectares takes a few hundred. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { sunFields } from 'roamwright/geometry/towns/sun-fields.js';

const faces = new CityFaces();
sunFields(faces, { points: [[0, 0], [0, 30], [60, 30], [60, 0]], y: 9 });
```

**Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

## A flight case, a stage monitor, a music stand, things for a concert, a stage that is being set up

`STAGE_THINGS` of `geometry/towns/stage-things.js` ([Parts](part.md)). What stands about a stage while it is made ready and when it is played on: cases on castors with metal edges, monitors that lie before a singer, a stand for the notes. Kinds of `buildFitting`, beside its `speaker` and `coil`. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { STAGE_THINGS } from 'roamwright/geometry/towns/stage-things.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  at = { y: 1, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...at, kind: 'flightCase', x: 0, size: [1.2, 0.6, 0.8] });
buildFitting(faces, { ...at, kind: 'stageMonitor', x: 2 });
buildFitting(faces, { ...at, kind: 'musicStand', x: 3, up: 0.95 });
console.log(Object.keys(STAGE_THINGS)); // all there are
```

**In `STAGE_THINGS`:** `flightCase`, `stageMonitor`, `musicStand`.

## A flight of stone steps up a slope or to a podium

`stoneStairFlight` of `geometry/towns/stone-stairs.js` ([Parts](part.md)). Outdoor stone stair flights: builds straight flights of grounded masonry treads (each solid down to `footY` so sloping ground never shows daylight beneath them), optional flanking cheek walls and collider callbacks, and returns the flight metrics needed to bind a walkable ramp deck. Works in standard builder `(x, z)` coordinates (for a town's `(u, v)` frame pass `[u, -v]`). Worker-safe.

```js
import { stoneStairFlight } from 'roamwright/geometry/towns/stone-stairs.js';

const { steps } = stoneStairFlight(into, { from: [0, -10], to: [14, -10], width: 6, baseY: 0, topY: 4.5, color: [0.4, 0.37, 0.32] });
```

**Gives back:** `steps`, `riser`, `tread`, `run`, `width`, `baseY`, `topY`.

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

## A gate of steel slats, a tall gate to a stand, a yard or a stage door

`slatGate` of `geometry/towns/slat-gate.js` ([Parts](part.md)). A gate of upright slats on two rails, as before a stadium, a yard or a stand: one leaf that hangs on a post, shut or turned open. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { slatGate } from 'roamwright/geometry/towns/slat-gate.js';

const faces = new CityFaces();
slatGate(faces, { hinge: [0, 0], way: [1, 0], wide: 1.8 });
slatGate(faces, { hinge: [4, 0], way: [1, 0], wide: 1.8, open: 1.4, colour: 0x3b5a46 }); // turned open
```

**Gives back:** What it bars, for `createPrismField`. **Shown by:** [bilkent/odeon/wings.js](../../examples/bilkent/odeon/wings.js).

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

`slenderTower` of `geometry/towns/slender-tower.js` ([Parts](part.md)). A tower far higher than it is broad: a square foot, a many-sided shaft that narrows, balconies on corbels in steps, a set-back head and a pointed cap. The same call is a minaret, the chimney of a works or a light over a harbour. A broad round tower with windows is `greatTower` (great-tower.js). One of today, square and clad in slabs, is `layCladTower` (geometry/premises/clad-tower.js). Worker-safe.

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

## A minaret, a spire or a square tower in a town's skyline

`layFarTower` of `geometry/towns/town-minaret.js` ([Wholes](whole.md)). Slender towers for a town's skyline: a minaret (a square foot, a round shaft ringed by balconies, an onion or needle cap), a needle spire on a drum, and a square tower under such a spire. Each is a list of parts in the tower's own frame, its foot's middle at the origin, so a world sends the same list to its near builder (each part a unit shape of `createUnitShapes`, or the house kit's `minaret` build) and the parts marked `far` to its town's far set (`TOWN_PARTS`), placed with `partsAt`. Worker-safe: no Three.js.

```js
import * as THREE from 'three';
import { layFarTower } from 'roamwright/geometry/towns/town-minaret.js';

const far = { add: (kind, x, y, z, wide, high, deep, turn, colour) => [kind, x, y, z] }; // a town's far parts take one so
const outline = layFarTower(far, { form: 'minaret', height: 40, balconies: [0.6, 0.8] }, { x: 30, y: 0, z: -10 }, hex => new THREE.Color(hex).toArray());
```

**Gives back:** What the set gave back for each: to hide them once the tower is built in detail.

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

## A palace, a keep or a fort for whoever rules a town

`createTownPalace` of `geometry/towns/town-palace.js` ([Groups and places](place.md)). A walled town's ruling compound, built inside `plan.keep` of a town frame in the form the plan names (`keep.form`, see `raiseKeep`; a world adds forms of its own by name): a city's palace (domed hall behind a gateway, wings, a fountain court and palms), a garrison's dark stone keep (a cluster of towers in a plain curtain), and a small port's fort (one corner tower, barracks, a well and trough, lamps at the doors and two watch fires). Every piece goes through the caller's town-house placer and wall, gateway and prop builders, so a world keeps its own houses and colours.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createTownHouses } from 'roamwright/geometry/towns/town-houses.js';
import { createTownPalace } from 'roamwright/geometry/towns/town-palace.js';
import { mulberry32, pickR } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [], keep: { u: 0, v: 100, w: 90, d: 80, col: 0xd0c0a0, dome: 0x5080a0 } },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const houses = createTownHouses({ houseKit: createHouseKit({ shapes: createUnitShapes() }) }),
  placed = [];
const { palaceHouse } = createTownPalace({
  ...{ placeHouse: (kit, random, u, v, spec) => placed.push({ u, v, ...spec }), pick: pickR, props: {} },
  palette: { fired: [0xb08050, 0xa07048], domes: [0x5080a0], timber: [0x604020] },
});
palaceHouse(town, mulberry32(3), 0, 10, { w: 30, d: 20, n: 2 }); // one of its halls, ten metres behind the keep's middle
```

**Gives back:** The builder that raises the form a plan names, the three compound builders, the palace's house placer and the great hall's outline.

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

## A quarter of a town after a fire, its houses roofless or black with soot

`buildFireAftermath` of `geometry/towns/town-burned.js` ([Wholes](whole.md)). A burned district: a town quarter that fire has gone through. A share of its houses are left roofless shells (the house kit's ruin), and the rest still stand with soot climbing their walls above their windows and doors, and no light in any of them. A district asks for it by its style's `burned` (`createTownHouses`); each house is decided from its own seed, so the town's random stream, and every other house and district, stay as they were. Worker-safe.

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { buildFireAftermath } from 'roamwright/geometry/towns/town-burned.js';
import { planDistrictFire } from 'roamwright/runtime/towns/district-fire.js';

const houseKit = createHouseKit({ shapes: createUnitShapes() }),
  kit = houseKit.kitNew();
const spec = { x: 0, y: 0, z: 0, w: 6, d: 7, h: 6, rot: 0, form: 'gable', rise: 2, seed: 12, col: [0.5, 0.4, 0.3], rc: [0.1, 0.1, 0.1] };
const [parcel] = planDistrictFire([{ ...spec, ignite: 1, fuel: 2, ruin: 1 }]); // when it catches, and what stands of it after
const left = buildFireAftermath({ houseKit, kit, spec, parcel, glass: new GB() });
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

## A ring of standing stones, or a stone door into a mound

`buildStandingStones` of `geometry/towns/standing-stones.js` ([Groups and places](place.md)). Lofted standing stones, a ring of megaliths and the sealed stone entrance to a mound.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildStandingStones } from 'roamwright/geometry/towns/standing-stones.js';

buildStandingStones(into, { x: 0, z: 0 }, { ground: groundAt, radius: 14, count: 11 });
```

**Gives back:** Approach point, four metres in front of the door if present.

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

## A round compound with its own wall, gate and well, its houses facing inwards

`compoundLots` of `geometry/towns/town-compound.js` ([Groups and places](place.md)). Circular self-contained town compounds: a perimeter wall and gate around inward-facing houses, an open hub and an optional well pool. The lots join the ordinary town-house pipeline; the wall and well use the same town-frame builders and colliders.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { compoundLots, createTownCompounds } from 'roamwright/geometry/towns/town-compound.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { layTown } from 'roamwright/geometry/towns/town-plan.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const camp = { id: 'camp', u: 0, v: 60, r: 34, gate: 0 };
const laid = layTown({ ...plan, town: { margin: 6, kept: [], squares: [], streets: [], camps: [camp], districts: [{ id: 'home', u0: -90, u1: 90, v0: 6, v1: 190, lanes: 8, alleys: 6, lane: 4 }] } }, mulberry32(4));
const lots = compoundLots(laid, mulberry32(5)); // where its houses stand
createTownCompounds().townCompounds(town, mulberry32(7), laid);
```

**Gives back:** Ordinary lots for `townLots`, with depth axes pointing towards the hub.

## A round fence of posts and rails for horses

`addFenceRing` of `geometry/towns/timber-fence.js` ([Parts](part.md)). Timber post-and-rail paddock fence builder: constructs circular post-and-rail enclosures grounded on arbitrary terrain heights into a `GeometryBuilder` (worker-safe) or directly as a static `THREE.Mesh`.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { addFenceRing } from 'roamwright/geometry/towns/timber-fence.js';

addFenceRing(into, { groundAt, cx: 0, cz: 0, radius: 8, posts: 16 });
```

**Gives back:** The supplied `builder` for chaining.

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

## A shed or a hall of timber, as long as I like

`buildTimberBay` of `geometry/towns/timber-bay.js` ([Parts](part.md)). A bay of a timber shed or hall, to be set one after another.

```js
import { buildTimberBay } from 'roamwright/geometry/towns/timber-bay.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const kit = { wood: into, cloth: into, roof: into };
for (let z = 0; z < 12; z += 4) buildTimberBay(kit, { z0: z, z1: z + 4, width: 6, floor: 0.3, eaves: 2.6, rise: 1.4, front: z === 0, rear: z === 8 }, mulberry32(z + 1));
```

## A shelter where people wait for a tram or a bus

`buildStop` of `geometry/towns/street-stop.js` ([Parts](part.md)). A stop of a tram or a bus on a pavement: a shelter open to the road, with a roof, a bench, a frame of panes or boards behind it, a poster lit from inside by night and a strip of light under the roof; or a post with a plate alone, where there is no room for more. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildStop, stopPaving, stopSolids } from 'roamwright/geometry/towns/street-stop.js';

const faces = new CityFaces();
faces.place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
buildStop(faces); // of glass and steel, with a poster at its end
buildStop(faces, { long: 3, back: 'boards', roof: 'arched', poster: false, paint: [0.02, 0.09, 0.05] }); // of timber, in a village
const form = { roof: 'arched', ribs: 3, frosted: [0.42, 0.41, 0.36], fascia: 0.36, poster: false };
const frame = { x: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };
const areas = stopPaving(frame, form, (x, z) => x * 0.05, { sides: 1, rear: 1.2 }); // for layGround
const [pad] = areas;
faces.place({ ...frame, y: pad.y });
buildStop(faces, form);
const solids = stopSolids({ ...frame, y: pad.y }, form);
// On a steep street, grade the ends under a longer roof. Lay these areas before using the resulting ground height for the posts.
const long = { ...form, long: 8 };
const hillside = stopPaving(frame, long, (x, z) => x * 0.07, { ends: [-2, -2], sides: 2, approach: 2, rear: 2 });
buildStop(faces, { long: 0, postHeight: 2.6, plateSize: [0.3, 0.4] }); // a post with a plate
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

## A skyscraper that steps back as it rises

`massesOf` of `geometry/towns/tower-masses.js` ([Parts](part.md)). How a tower is put together: a foot that fills its lot, parts that step back as they rise, a shaft with its corners cut, small steps under its top, and the storeys that hold its machines, behind louvres. What a rule leaves open is drawn by the house's own seed. Worker-safe.

```js
import { massesOf } from 'roamwright/geometry/towns/tower-masses.js';

const footprint = [[0, 0], [60, 0], [60, -50], [0, -50]], sides = ['street', 'street', 'street', 'street'];
// set back four times on the lower half, its corners notched, three small steps at its top
massesOf({ footprint, sides, height: 160 }, { foot: [24, 36], steps: [4, 4], inset: [3, 5], by: 0.55, corners: 'notch', cut: 4, cap: { steps: 3, high: 5, inset: 1.8 } }, 7);
// one shaft with two storeys of louvres every sixty metres and at its top
massesOf({ footprint, sides, height: 210 }, { plant: { every: 60, high: 8 } }, 7);
```

**Gives back:** From the foot up. `front`: how this part's fronts are built where they are not as the house's; `joined`: whether the next goes on from it without a roof between.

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
const walls = new CityFaces(), glass = new CityFaces({ panes: true });
glow.build(walls, glass);
```

**Gives back:** `areas` for `layGround`, after those it stands on; `outline` its ground plan; `solids` what holds a walker at its sides and its back, for `addHouses`; `build` adds the sides and the back; `seats({ taken, seed, from, ways, doing })` tells who sits on its steps, for `createOpenWalkers`: the share of its places taken, by parties, from which step up; how often each way to sit is met (`ground`, `cross`) and what they do there (`phone`, `chat`, `eat`, `drink` ..., '' for nothing). **Shown by:** [bilkent/dorms/sports-ground.js](../../examples/bilkent/dorms/sports-ground.js), [times-square/ground.js](../../examples/times-square/ground.js).

## A storage tank: a round oil or water tank with a ladder, or a lying gas tank on saddles

`buildStorageTanks` of `geometry/towns/storage-tanks.js` ([Parts](part.md)). Tanks of works and boiler houses: the round one of welded plates that stands on its ring of concrete, with a rail round its low roof and a ladder up its side, and the long one that lies on two saddles, for gas or fuel. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildStorageTanks } from 'roamwright/geometry/towns/storage-tanks.js';

const faces = new CityFaces();
const solids = buildStorageTanks(faces, [
  { x: 0, z: 0, radius: 6.5, high: 8 },
  { x: 14, z: 0, radius: 1.2, long: 9, turn: 0.3 },
]);
```

**Gives back:** What bars the way. **Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

## A street lamp, a globe lamp, a road sign, a direction board, a bench, a bin, a bollard, a hydrant, a floodlight at a monument, a flagpole, a pillar of posters, a glazed notice board, a niche for a house's bins, a roof over parked cars, swings and a slide or a line of washing, a porter's hut or a wall with an estate's name at its gate, a hall of stretched fabric over a tennis court, a roof of solar panels over a row of parked cars, for a street, a yard, a square, a park or a campus, swings and a slide, a line of washing, a house number, steps to a raised door or a roof over parked cars

`buildFitting` of `geometry/towns/street-fittings.js` ([Groups and places](place.md)). What stands on the pavements of a town of today: lamps, traffic lights, trees in their pits, signs, bins, benches, bollards, hydrants, letter boxes, cabinets, stands for bicycles, and the stops of trams and buses. `says what stands where, {@link buildFitting` makes it of faces. Worker-safe.

```js
import { CityFaces, OPEN_SKY } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces();
const kerb = { kind: 'cabinet', x: 0, y: 0, z: 2, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, kerb);
buildFitting(faces, { ...kerb, x: 3, size: [0.75, 0.32, 0.855], colour: 0xd6dadc });
buildFitting(faces, { ...kerb, x: 6, size: [1.5, 0.7, 1.955], colour: 0x35546b });
const marker = { ...kerb, kind: 'bollard', z: 5 };
buildFitting(faces, { ...marker, form: 'ball' });
buildFitting(faces, { ...marker, x: 2, form: 'dome', wide: 0.65 });
buildFitting(faces, { ...marker, x: 4, form: 'drum', surface: 'metal', high: 1 });
const light = { ...kerb, kind: 'floodlight', z: 7 };
buildFitting(faces, light);
buildFitting(faces, { ...light, x: 2, lamps: 2, spread: 0.32 });
buildFitting(faces, { ...light, x: 5, lamps: 4, wide: 0.22, apart: 0.42, lean: 1 });
buildFitting(faces, { kind: 'lamp', twin: true, up: 10, arm: 3, bow: 0.6, coat: 0xc3c4c6, view: OPEN_SKY, x: 10, y: 0, z: 0, ax: 1, az: 0, pick: 0.6 });
buildFitting(faces, { kind: 'lightMast', heads: 6, up: 18, x: 15, y: 0, z: 0, ax: 1, az: 0, pick: 0.5 });
buildFitting(faces, { kind: 'islandSign', fork: true, x: 18, y: 0, z: 0, ax: 1, az: 0, pick: 0.5 });
buildFitting(faces, { kind: 'globe', globes: 4, up: 4, x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3 });
buildFitting(faces, { kind: 'nameWall', text: 'PARK EVLERİ', badge: 'fir', long: 6, x: 9, y: 0, z: 0, ax: 1, az: 0, pick: 0.2 }); // by an estate's gate
buildFitting(faces, { kind: 'pillar', posters: 12, colour: 0x8e3b2e, x: 4, y: 0, z: 0, ax: 1, az: 0, pick: 0.7 });
```

**Shown by:** [bilkent/odeon/mason.js](../../examples/bilkent/odeon/mason.js), [bilkent/planting.js](../../examples/bilkent/planting.js).

**Made of:**

- `geometry/towns/doorstep-things.js`: The small things that stand before the houses of a lived-in street: plants in pots and old oil tins, bowls put out for the cats, demijohns of water, tied bags, a board with the day's dishes, a rack of cards, a container on wheels, a scooter, cones, a stool with a glass of tea.
- `geometry/towns/estate-gate.js`: The gate of an estate, a hospital, a campus or a works of today: the porter's hut with glass on all sides, and the wall that bears the name in letters of steel on a board.
- `geometry/towns/quay-things.js`: What lies about on a quay where boats are worked: stacks of crates, some with fish on ice, heaps of net with their floats, coils of rope, drums and the rings boats are made fast to.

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

## A ticket window, a box office, a counter in a wall, a hatch one is served at

`ticketWindowPlan` of `geometry/towns/ticket-windows.js` ([Parts](part.md)). Windows in a wall at which one is served from within: tickets before a theatre, a stadium, a station or a museum, change at a kiosk. Each has a frame, a stone shelf with a hollow to pass money under the glass, a round of holes to speak through, a shutter that is up, half down or shut, and a board over them all with a name. A kind of `buildFitting`; its back is at the frame's origin, so that it stands on a wall and needs no opening in it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { ticketWindowPlan } from 'roamwright/geometry/towns/ticket-windows.js';

const faces = new CityFaces(),
  windows = { open: [1, 0.4, 0], wide: 0.9, between: 0.3 };
buildFitting(faces, { kind: 'ticketWindow', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, name: 'TICKETS', ...windows });
const [first] = ticketWindowPlan(windows).at; // centre of the open window relative to the row
```

**Gives back:** The overall width including frames and the offset of each window centre from the middle of the row, in metres.

## A town by night: lanterns along its streets, braziers in its squares, smoke from its hearths

`createTownLights` of `geometry/towns/town-lights.js` ([Groups and places](place.md)). Planned-town nocturnal lighting and hearth smoke: places wall-bracket lanterns along streets and lit lanes, chained lanterns along covered market lanes, square and compound braziers, perimeter keep lanterns with wall-wash records, builder-registered doorway/gateway lights (`K.doors`: lanterns `[u, v, y, chain, rot]`, and fires `[u, v]` on the ground or `[u, v, y]` standing on a structure at height `y`), rooftop hearth smoke sites, and distant city light point arrays. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createTownLights } from 'roamwright/geometry/towns/town-lights.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const { lantern, facePut, kitAt } = createHouseKit({ shapes: createUnitShapes() }),
  fires = [];
const { brazier } = createTownLights({ lantern, facePut, kitAt, addSite: site => fires.push(site) }); // each flame and smoke, for the page to light
brazier(town, mulberry32(4), 0, 60, []);
```

**Gives back:** `wayLanterns`, `streetLanterns`, `brazier`, `squareBraziers`, `washSpot`, `keepLights`, `doorLights`, `hearthSmoke`, `townNight`.

## A town's arcades, fountains, squares and covered market lanes

`createTownWorks` of `geometry/towns/town-works.js` ([Groups and places](place.md)). Planned-town street furniture and civic works: pointed-arch street arcades, planter-lined boulevards, rectangular and circular market squares with fountains, wells, benches and worn paving stones, covered market lanes with sagging striped awnings and stalls/chests, house-courtyard palms and pools, level and sloped walkable decks, and instanced grove placement matrices. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createTownWorks } from 'roamwright/geometry/towns/town-works.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const { archOpening, facePut, waterJar, kitAt } = createHouseKit({ shapes: createUnitShapes() });
const { fountain } = createTownWorks({ archOpening, facePut, waterJar, kitAt });
fountain(town, mulberry32(4), 0, 60); // in the middle of a square
```

**Gives back:** `BAY`, `WALK`, `facing`, `arcadeBay`, `arcades`, `streetPalms`, `fountain`, `squares`, `roundSquare`, `carvedChest`, `soukAwning`, `souk`, `courtyards`, `levelFloor`, `rampFloor`, `palmGrove`, `townWorks`.

## A town's own directions on a land: along its front, inland from it, out of its gates

`townFrame` of `geometry/towns/town-frame.js` ([Parts](part.md)). A town's own frame on a land: `u` along its front, `v` inland from it, the frame of each of its gates, and how far a place lies in or about the town. Plain arithmetic, the same on a page and in a worker.

```js
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';

const plan = { yaw: 0.3, half: 160, depth: 220, quayHalf: 90, quay: 3, rise: 10, gates: [] },
  frame = townFrame({ id: 'port', x: 400, z: -200, water: 0, plan });
const [x, z] = frame.world(0, 80); // eighty metres inland of the middle of its front
```

**Shown by:** [small-world-town.js](../../examples/small-world-town.js).

## A town's streets, lanes and squares laid out inside its walls

`layTown` of `geometry/towns/town-plan.js` ([Parts](part.md)). Walled-town street and district grid planner: allocates a 1-metre occupancy grid over a town frame (`u` from `-half` to `+half`, `v` from `0` to `depth`), stamps reserved grounds, wall margins, squares and arterial streets, and lays wandering district lanes and cross-alleys that never run parallel inside a main street's frontage; a port's cleft harbour (cleft-plan.js) is kept clear along its rims. Worker-safe.

```js
import { STREET, layTown } from 'roamwright/geometry/towns/town-plan.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = layTown({
  ...{ half: 70, depth: 120, inland: true },
  town: {
    ...{ margin: 6, kept: [], squares: [{ id: 'market', u: -20, v: 60, w: 20, d: 18 }], streets: [{ id: 'high', w: 8, pts: [[0, 6], [0, 114]] }] },
    districts: [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }],
  },
}, mulberry32(4));
const isStreet = plan.at(0, 40) === STREET;
```

**Gives back:** Populated town plan.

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

## A village strung along its road, with yards, carts and shade trees

`layVillage` of `geometry/towns/village-layout.js` ([Groups and places](place.md)). A village strung along its roads: house plots both sides of each road, nearest the village's middle first, each house facing its road with a fenced yard behind (`layVillageYards`), carts, goods and a bench at the crossroads, and shade trees beside some yards and on the green. What a world's village has of its own (a landmark inn, boats drawn up on a shore) it lays through hooks. Worker-safe: it fills a house kit's builders, a town's far parts and a quarter's specs, and makes no meshes.

```js
import * as THREE from 'three';
import { TRS, createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { layVillage } from 'roamwright/geometry/towns/village-layout.js';
import { addBox } from 'roamwright/geometry/vehicles/vehicle-parts.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const kit = createHouseKit({ shapes: createUnitShapes() }),
  shapes = createUnitShapes(),
  road = { w: 6, fine: Array.from({ length: 61 }, (_, i) => [i * 3 - 90, 0]) };
const { homes } = layVillage({
  ...{ centre: { x: 0, z: 0, r: 60, houses: 12 }, roads: [road], ground: groundAt, roadDistance: (x, z) => Math.abs(z), riverDistance: () => 99, waterLevel: -5 },
  ...{ random: mulberry32(1), crossRandom: mulberry32(2), yardRandom: mulberry32(3), noise: () => 0.5 },
  ...{ town: { add: () => 0, gableRoof: () => [] }, quarter: { add() {} }, space: {}, addBox() {}, kit, builder: kit.kitNew(), shapes, transform: TRS, color: hex => new THREE.Color(hex).toArray() },
  ...{ dress: () => ({ style: 'any', col: [0.7, 0.6, 0.5], rc: [0.4, 0.2, 0.1], rise: 2 }), woodpile() {}, landmarks() {}, shore() {} },
  shade: { random: mulberry32(4), plant() {} },
});
```

**Gives back:** The houses laid (`{ x, y, z, w, d, rot, side, off, r }`), the circles kept clear (`[x, z, r]`) and, for each yard with a coop, `[x, z, hens, metres they stray]`.

**Made of:**

- `geometry/towns/village-yards.js`: What lies about a village's houses (`layVillage`): each house's trodden mud toward its road, and a fenced yard behind it, of stakes and wattle or rails, with a woodpile, a hen coop on legs or a cabbage and bean patch, sometimes a line of washing, and a water barrel by the door.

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

**Gives back:** The points, as `ScreenRow` wants them. **Shown by:** [bilkent/life/outdoors.js](../../examples/bilkent/life/outdoors.js), [bilkent/things.js](../../examples/bilkent/things.js).

## A wall or a walled yard on uneven ground, that nobody walks through

`createWallRuns` of `geometry/towns/wall-runs.js` ([Parts](part.md)). Free-standing walls on uneven ground: a straight run of wall sunk below the lowest ground under it and topped level over the highest, and a walled rectangle with a gate between two piers. Each run is laid as a collider in a space and marked where it stands (a map draws the marks), by the space's id.

```js
import { createWallRuns } from 'roamwright/geometry/towns/wall-runs.js';

const { wallRun } = createWallRuns({ ground: (x, z) => Math.sin(x / 9) });
wallRun(into, { id: 'yard' }, 0, 0, 24, 0, 2.2, 0.5, [0.4, 0.36, 0.3]); // from (0, 0) to (24, 0), 2.2 m high
```

**Gives back:** `wallRun(builder, space, x1, z1, x2, z2, height, thickness, colour, sunk)`: a run from (x1, z1) to (x2, z2) into a geometry builder (`GeometryBuilder`), `height` metres over the highest ground at its ends and sunk `sunk` metres (1.5) under the lowest at its ends and middle, the builder's `tv` set to the ground at its foot; its top's height. `wallRect(builder, space, cx, cz, hx, hz, height, colour, gate, gateWidth)`: four runs round a rectangle, `hx` by `hz` metres either side of (cx, cz), a gate `gateWidth` (5) wide between two piers in its side `gate` ('n', 'e', 's' or 'w'); the runs, `[x1, z1, x2, z2, top]`. `markWall(space, x, z, hx, hz, rot)`, a mark of a stretch of wall; `wallMarks`, the marks. A run laid with no space is neither collider nor mark.

## A walled garden with water channels, a pool, beds and a pavilion

`createTownGarden` of `geometry/towns/town-garden.js` ([Groups and places](place.md)). Walled courtyard gardens for planned towns: rendered perimeter wall with brick plinth, stone coping and pointed-arch gate, four-quarter layout cut by paved walks and stone-lined water rills meeting at a central square pool, a pillared pavilion closing the long walk (domed, or under a tiled pyramid), sunken raked flower and shrub beds bordered by clipped hedges, shade trees along the walls, benches, water planes, and colliders. A kept plot may ask for a raised garden (its beds on stone terraces stepped up from the walks, the pavilion on a podium at the top terrace with a stair down to the walks) and a dry one (withered hedges and shrubs, no flowers, the rills and pool silted and empty, bare trees). Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createTownGarden } from 'roamwright/geometry/towns/town-garden.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const { archRing, facePut, kitPush, kitPop, kitAt } = createHouseKit({ shapes: createUnitShapes() });
const { townGardens } = createTownGarden({ archRing, facePut, kitPush, kitPop, kitAt });
const palms = []; // where a palm is to stand
townGardens(town, mulberry32(9), { town: { kept: [{ id: 'garden', u: 0, v: 20, w: 30, d: 22, garden: true }] } }, palms);
```

**Gives back:** Garden building helpers. `walledGarden`'s `look` and each kept plot of `townGardens` may carry `raised` (`true` or `{ rise = 1.1, steps = 2 }`: the gate row of beds one `rise` above the walks, the far row and the pavilion `steps` rises) and `dry: true`. A raised garden's living trees go into `palms` with a fourth number, their height; a dry garden's trees are built bare by the garden and none goes into `palms`. The far pass (`near:false`) skips its surface dressing. An optional `passage` has its mouth at `u,v` and runs along +v for `length` metres, with clear `width` between two plots of `gardenWidth`. The optional `wallHeight` measures to the underside of the coping. Each plot has `palmsPerSide` palms with a vertical `crownScale` relative to the palm model and a turn for the town works' palm grove.

**Made of:**

- `geometry/towns/garden-walls.js`: What stands round and in a walled garden of stone: its wall with a brick plinth, a coping and a pointed gate or a boarded wicket, and the pillared pavilion that closes its long walk.
- `geometry/towns/town-garden-terrace.js`: The parts of a raised or dead town garden: a bed's stone terrace behind its retaining wall and coping, and the podium and stair that carry a pavilion up to the top terrace.

## A walled graveyard with headstones and tombs, some of them open

`createTownCemetery` of `geometry/towns/town-cemetery.js` ([Groups and places](place.md)). A walled arid-land burial ground built into a town pass: low perimeter wall with gate posts, rows of stone-kerbed graves (some wind-scoured open with exposed skeletons, others under intact or broken slabs with standing, leaning or fallen headstones), house tombs along the back side, scattered bones between rows, and wind-driven sand banked against the walls. Worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createTownCemetery } from 'roamwright/geometry/towns/town-cemetery.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const { cemetery } = createTownCemetery();
cemetery(town, mulberry32(42), { u: 0, v: 60, w: 36, d: 28 });
```

**Gives back:** `cemetery`, `cemeteryWall`, `grave`.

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

## A whole quarter of a walled port, with only its roofs drawn from afar

`ordersOf` of `geometry/towns/town-quarter.js` ([Groups and places](place.md)). Generic walled-port quarter, keep, street-sand drift, avenue palm, waterfront and distant-roof builders for town passes. Worker-safe (no DOM or WebGL).

```js
import { GB } from 'roamwright/geometry/builder/builder.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { ordersOf } from 'roamwright/geometry/towns/town-quarter.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const orders = [{ mesh: into, mat: 'stone', shadow: true }, { mesh: new GB(), mat: 'stone', seen: { x: 0, z: 0, range: 60 } }];
const { far, close } = ordersOf(orders, true, false); // what is always drawn, and what only from near
```

**Gives back:** `far`, `close`.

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

## An avenue, a side street, a lane or a quay with lanes, pavements and trees of the right width

`streetLine` of `geometry/towns/street-kinds.js` ([Groups and places](place.md)). The kinds of street a town of today has, as rows of numbers, and how a line of a street plan is read with them. A world adds rows of its own or changes one for a single street.

```js
import { streetLine } from 'roamwright/geometry/towns/street-kinds.js';

const street = streetLine({ kind: 'lane', points: [[0, 0], [80, 10]] });
```

**Gives back:** The line with every property of its kind, `half` (half its carriageway, metres) and `walks` (`[left, right]`, the widths of its pavements).

## An inn about a court, with a great gate, arcades and rooms on two floors

`createCourtyardInn` of `geometry/towns/town-courtyard-inn.js` ([Groups and places](place.md)). Fortified courtyard inn (caravanserai / roadhouse): square crenellated brick enclosure with round corner towers and mid-wall half-round towers, monumental recessed pointed-arch portal gateway, two-storey interior domed room ranges fronted by pointed-arch arcades, lit room doorways, entry steps and walkable decks, arcade lanterns, court well and caravan loads. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createCourtyardInn } from 'roamwright/geometry/towns/town-courtyard-inn.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const { archRing, facePut, kitPush, kitPop, kitAt } = createHouseKit({ shapes: createUnitShapes() });
const { buildCourtyardInn } = createCourtyardInn({ archRing, facePut, kitPush, kitPop, kitAt });
buildCourtyardInn(town, mulberry32(4), 0, 80, 44); // 44 m a side, about (0, 80)
```

**Gives back:** `gateway`, `noteGateway`, `courtyardInnLights`, `buildArcadedRanges`, `buildEntrySteps`, `buildCourtyardInn`.

## Benches with bins, alternating lamps, clipped hedges and a guarded gate along a street

`staggeredFittings` of `geometry/towns/way-rows.js` ([Groups and places](place.md)). Staggered lines of fittings, runs of hedge and gate furniture on measured street lines. Use furnishWays for loosely spaced street furniture that follows a flared kerb.

```js
import { staggeredFittings, hedgeRows, gateOnWay } from 'roamwright/geometry/towns/way-rows.js';
const street={line:[[0,0],[120,0]],width:7};
const seats=staggeredFittings(street,[{every:35,back:1,what:{kind:'bench'},beside:{kind:'bin'}}]);
const shrubs=hedgeRows([street],{back:2});
const gate=gateOnWay(street,{at:-15,booms:true});
```

**Gives back:** One row at a time for buildFitting, facing the road. **Shown by:** [bilkent/estates/things.js](../../examples/bilkent/estates/things.js).

## Building plots along the streets and lanes of a town

`townLots` of `geometry/towns/town-lots.js` ([Groups and places](place.md)). Walled-town building-lot subdivision: places shoulder-to-shoulder lots along arterial streets, canal quays, covered market lanes and secondary lanes, fills interior pockets with courtyard or small back lots, optionally opens the outermost ordinary lots in compact towns, and probes each lot's four neighbours for party-wall coverage. Each block (`town-blocks.js`) takes one or two alignments from its longest frontages: a row lot on a frontage within a few degrees of one is squared to it, a back lot to the row it backs onto, a block's core to its longest frontage. No lot presses into another lot, a way, a canal's reserve, a square or kept ground by more than a party wall's touch: each is checked exactly against its neighbours as well as on the occupancy grid. Worker-safe.

```js
import { townLots } from 'roamwright/geometry/towns/town-lots.js';
import { layTown } from 'roamwright/geometry/towns/town-plan.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const districts = [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }];
const plan = layTown({ half: 70, depth: 120, inland: true, town: { margin: 6, kept: [], squares: [], streets: [{ id: 'high', w: 8, pts: [[0, 6], [0, 114]] }], districts } }, mulberry32(4));
const lots = townLots(plan, mulberry32(5)); // each its place, its width and depth, and the street it faces
```

**Gives back:** Placed lots `{ u, v, w, d, du, dv, faces, district, street?, court?, older?, open?, around, frontage }`.

**Made of:**

- `geometry/towns/town-blocks.js`: A town plan's blocks: the ground its streets, squares and kept ground (canal reserves among it) enclose, its lanes running through them, each with the one or two alignments its houses take.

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

## Houses with gabled roofs that keep their look far away

`PITCHED_DEFAULTS` of `geometry/towns/town-pitched.js` ([Groups and places](place.md)). A pitched district's defaults and the far version of its houses, apart from the town's houses (town-houses.js) that read them. Worker-safe.

```js
import { PITCHED_DEFAULTS } from 'roamwright/geometry/towns/town-pitched.js';

const { hip } = PITCHED_DEFAULTS; // how often a roof is hipped, unless a district says so
```

**In `PITCHED_DEFAULTS`:** `hip`, `turn`, `dome`, `flat`, `round`, `roundDome`, `chimney`, `timber`, `rubble`, `stoneDome`, `domeOver`, `hipOver`, `pitch`, `roofs`, `rubbleWalls`.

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

## Sand blown into the streets of a town and against its walls

`sandStreets` of `geometry/towns/street-sand.js` ([Groups and places](place.md)). Blown sand over a laid-out town: a sheet of sand laid into the town ground atlas across the streets' whole width, deeper where it banks against walls, and the drifts heaped at wall feet and doorsteps as placements for one shared unit shape.

```js
import { sandStreets } from 'roamwright/geometry/towns/street-sand.js';
import { paintTown } from 'roamwright/geometry/towns/town-ground.js';
import { layTown } from 'roamwright/geometry/towns/town-plan.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const districts = [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }];
const plan = layTown({ half: 70, depth: 120, inland: true, town: { margin: 6, kept: [], squares: [], streets: [{ id: 'high', w: 8, pts: [[0, 6], [0, 114]] }], districts } }, mulberry32(4));
const { data } = paintTown(plan, null, []); // the town's ground as an image
sandStreets(plan, data);
```

**Gives back:** How many texels now carry sand.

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

## Shops with names and goods that fit, no two alike next to one another

`dealTrades` of `geometry/towns/shop-trades.js` ([Parts](part.md)). What shops sell and what they call themselves: a sign says what stands on the shelves, and no two shops close to one another sell the same. Worker-safe.

```js
import { SQUARE_TRADES, dealTrades } from 'roamwright/geometry/towns/shop-trades.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const shops = Array.from({ length: 6 }, (_, i) => ({ x: i * 7, z: 0 }));
const trades = dealTrades(shops, mulberry32(4), { trades: SQUARE_TRADES }); // what each sells, and its sign
```

**Gives back:** One for each, in their order. **Shown by:** [times-square/towers.js](../../examples/times-square/towers.js).

## Small walled fields, threshing floors and thorn pens at the edge of a dry town

`createTownFields` of `geometry/towns/town-fields.js` ([Groups and places](place.md)). Worked agricultural plots around an arid or warm-climate town or village: mud-walled irrigated beds with central water channel and fallow rows, stone-kerbed threshing floors with straw heaps and threshing board, and circular cut-thorn livestock pens (near limbs and far silhouette). Worker-safe (no DOM or WebGL).

```js
import { createKitFrame } from 'roamwright/geometry/towns/house-kit-frame.js';
import { createTownFields } from 'roamwright/geometry/towns/town-fields.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { threshingFloor } = createTownFields();
threshingFloor(createKitFrame().kitNew(), mulberry32(5), 7.5);
```

**Gives back:** `mudRun`, `fieldPlot`, `threshingFloor`, `thornPen`. **Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js).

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

## Swings, a slide, washing lines or a sandpit for a yard, a park or a school

`YARD_FITTINGS` of `geometry/towns/yard-fittings.js` ([Parts](part.md)). What stands in the yard between houses of flats: a frame of swings, a slide with its ladder, a seesaw, a duck on a spring, a sandpit within boards, posts with lines of washing, a beam to beat carpets on. `buildFitting` (street-fittings.js) makes each by its name. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { YARD_FITTINGS } from 'roamwright/geometry/towns/yard-fittings.js';

const faces = new CityFaces();
Object.keys(YARD_FITTINGS); // every kind there is
buildFitting(faces, { kind: 'swings', seats: 2, x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.3 });
buildFitting(faces, { kind: 'slide', colour: 0xc8402c, x: 6, y: 0, z: 1, ax: 0, az: 1, pick: 0.6 });
```

**In `YARD_FITTINGS`:** `swings`, `slide`, `seesaw`, `rider`, `sandpit`, `clothesLines`, `stairDoor`, `speedHump`, `nameBoard`, `carpetBeam`.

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

## The ground of a town painted: paving, bare earth and the light under its lamps

`paintTown` of `geometry/towns/town-ground.js` ([Groups and places](place.md)). Town ground-surface and lamplight atlas rasteriser: converts a laid-out town plan and its lantern coordinates into a 1-metre-per-texel RGBA map (R = softened paving, G = beaten earth, B = quadratic lantern light pools, A = walled town interior) plus a packed bitmask of paved cells for fast footstep/surface queries. Worker-safe.

```js
import { paintTown } from 'roamwright/geometry/towns/town-ground.js';
import { layTown } from 'roamwright/geometry/towns/town-plan.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const districts = [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }];
const plan = layTown({ half: 70, depth: 120, inland: true, town: { margin: 6, kept: [], squares: [], streets: [{ id: 'high', w: 8, pts: [[0, 6], [0, 114]] }], districts } }, mulberry32(4));
const { data } = paintTown(plan, null, [[4, 20], [4, 60]]); // two lamps; a texel to a metre
```

**Gives back:** `data`, `paving`, `f`, `half`, `width`, `depth`.

## The gutters, gratings, lids, plates and litter of a city's streets, laid by its kerbs and lanes

`wornStreets` of `geometry/towns/worn-streets.js` ([Wholes](whole.md)). The ground of a street as years of use leave it, in one call: the gutter along every kerb with its silt and scraps, lids and gratings and cellar doors in the pavements, plates and paint and patches on the road, and what fell from somebody's hand. Areas for `layGround` and rows for `placeThings`; each part is one of the engine's own, by itself.

```js
import { wornStreets } from 'roamwright/geometry/towns/worn-streets.js';

const square = [[0, 0], [40, 0], [40, 24], [0, 24]];
const { areas, things } = wornStreets({ pavements: [square], roads: [{ line: [[-20, -7], [60, -7]], width: 12 }], isPavement: (x, z) => x > 0 && x < 40 && z > 0 && z < 24, seed: 3 });
const quiet = wornStreets({ pavements: [square], every: { grating: 0, roadPlate: 0, sprayed: 0 }, litter: 30, gutter: { width: 0.7 } }); // a village: no railway under it
```

**Gives back:** `areas` go before the pavements, under whose edges one half of them lies, and before what is painted on the road; `kerbs` are the sides of the pavements along which a road runs. **Shown by:** [times-square/pavement.js](../../examples/times-square/pavement.js).

## The trees and shrubs of a quarter that stands in a wood, or of a park between streets

`standWoodsAmong` of `geometry/towns/wood-among-houses.js` ([Parts](part.md)). A wood among houses and ways: the stands of `standWoods` with the trees kept off walls and kerbs, and the shrubs between them closer in. Worker-safe.

```js
import { standWoodsAmong } from 'roamwright/geometry/towns/wood-among-houses.js';

const quarter = [[-10, -40], [100, -40], [100, 60], [-10, 60]]; // its outline
const { trees, shrubs } = standWoodsAmong({
  trees: [{ points: quarter, kinds: { ash: 3, blackPine: 2 }, apart: 5.3, size: [0.5, 1] }],
  shrubs: [{ points: quarter, kinds: { bush: 1 }, apart: 3, size: [0.5, 1.2], kept: 0.4 }],
  roads: [{ width: 6, line: [[0, 0], [90, 0]] }],
  houses: [[[20, 10], [34, 10], [34, 22], [20, 22]]],
  isSoft: (x, z) => Math.hypot(x - 60, z - 40) > 9, // a pond: nothing grows in it
});
```

**Gives back:** As `standWoods` gives them. **Shown by:** [bilkent/lojmans/wood.js](../../examples/bilkent/lojmans/wood.js), [bilkent/standing.js](../../examples/bilkent/standing.js).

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

## Tree stakes and drip irrigation in a garden or along a street

`stakeTree` of `geometry/towns/tree-care.js` ([Parts](part.md)). Stakes tied round a young tree and drip lines across a planting bed. Each stands on the finished ground, even on a slope. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { stakeTree, dripLines } from 'roamwright/geometry/towns/tree-care.js';

const faces = new CityFaces(), ground = (x, z) => x * 0.04;
const solid = stakeTree(faces, ground, { x: 1, z: 2 }); // three stays
stakeTree(faces, ground, { x: 3, z: 2, count: 2, spread: 0.26, high: 0.8 });
dripLines(faces, ground, { from: [[0, 1], [0, 3]], to: [[4, 1.5], [4, 2.5]] });
```

**Gives back:** Solid for the stays, for `addHouses`. **Shown by:** [bilkent/center/library-bed.js](../../examples/bilkent/center/library-bed.js).

## Trodden ground about a town that ends in tongues and not in a square

`createTownFray` of `geometry/towns/town-fray.js` ([Parts](part.md)). How the bare ground about a dry land's town ends: out from where feet and herds have trodden it, in tongues and notches, so that no edge of a field or of the scrub runs square round a town. Never nearer the walls than the mask it is given: what stands there stands on bare ground still.

```js
import { createTownFray } from 'roamwright/geometry/towns/town-fray.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const wornAbout = createTownFray({ noise: createNoise(7).vnoise });
wornAbout(0.4, 210, -80); // 0.4 or more: how far the ground is worn there
```

**Gives back:** Takes how far a place is a town's ground by its walls alone (`townMask`, 1 at them to 0) and returns it with its tongues.

## What grows up outside a town's gates: tents, shacks, fields and a garrison

`createTownOutskirts` of `geometry/towns/town-outskirts.js` ([Groups and places](place.md)). Walled-town outskirts built into a town pass: traders' tent camps and poor shacks outside gates, walled irrigated field plots and threshing floors along gate roads, a stone-walled garrison compound with barracks, stables, storehouse, training pells and supply yard, and configured outlying grounds (caravan staging with picket lines, livestock thorn pens, roadside wells, middens and burial grounds) with distant silhouettes. Worker-safe (no DOM or WebGL).

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createProps } from 'roamwright/geometry/props/props.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { createCityFortification } from 'roamwright/geometry/towns/fort-city-walls.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createTownOutskirts } from 'roamwright/geometry/towns/town-outskirts.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, wall: 0xb0a088, gates: [{ side: 'back', u: 0, outside: 'camp' }] },
  town = createCityFortification().cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
const houseKit = createHouseKit({ shapes: createUnitShapes() }),
  props = createProps({ houseKit, shapes: createUnitShapes(), vnoise: createNoise(1).vnoise, hash: createHash(1) });
const { gateCamp } = createTownOutskirts({ houseKit, props, fields: {} });
gateCamp(town, mulberry32(42), plan.gates[0]); // tents, stalls and fires along the road out
```

**Made of:**

- `geometry/towns/town-midden.js`: A town's midden: heaps of ash and tipped earth, sherds and bones strewn over them.

## White lines, crossings, parking bays and manholes on a street

`parkingBays` of `geometry/towns/street-markings.js` ([Groups and places](place.md)). What is painted on a street and let into it: the line between the two ways, lane lines, crossings with their stop lines, bays for standing cars, gullies along the kerbs and manhole covers. Thin faces for a material that lifts them off the road (`rendering/towns/city-material.js`, `decal`). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { markStreet, parkingBays } from 'roamwright/geometry/towns/street-markings.js';
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';

const { legs } = planStreets({ lines: [{ kind: 'street', points: [[-90, 0], [90, 0]] }] }),
  faces = new CityFaces();
markStreet(faces, legs[0], { heightAt: groundAt });
const bays = parkingBays(legs[0]);
```

**Gives back:** Where the first begins, metres along the street; how many there are on each side and how long each is; and how far their middle is from that of the street, metres.

## Whole houses for the plots of a town: storeys, colours, domes and roof rooms

`createTownHouses` of `geometry/towns/town-houses.js` ([Groups and places](place.md)). Planned-town house-spec synthesis and far-block assembly: turns surveyed town lots into full house specifications (storeys, render, brick, domes, wind towers, roof rooms, drying shades, sleeping galleries, frontage profiles, party-wall heights, outside stairs and foundation depths), emits matching distant instanced blocks, registers box colliders, and supports standalone placed houses. A district is a dry land's flat-roofed courtyard quarter, or, where its style names `pitched`, a wet land's quarter of gabled and hipped houses under tile or slate. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { createTownHouses } from 'roamwright/geometry/towns/town-houses.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const houses = createTownHouses({ houseKit: createHouseKit({ shapes: createUnitShapes() }) });
const spec = houses.shapeHouse({ w: 10, d: 12, faces: 'street', district: 'default' }, mulberry32(9)); // for the house kit's `genHouse`
```

**Gives back:** `shapeHouse`, `dressFrontage`, `dressRoof`, `covers`, `farHouse`, `raiseHouse`, `placeHouse`, `standingHouse`, `raiseHouses`.

## Windows of a house that are not all alike: some shuttered, some lit, some boarded up

`dressKey` of `geometry/towns/window-dress.js` ([Parts](part.md)). A house's windows chosen from its own seed, one choice to each window by where it is (face, storey, bay) and what is chosen (a salt), the same in the detailed house (JavaScript) and in its far version's painted facade (GLSL): which windows a face leaves out, their sizes, shutters, screens, bars, curtains and which burn at night. Both sides hash 32-bit integers the same way (Math.imul and >>> wrap as GLSL's uint does) and compare whole numbers, so a far house shows exactly the windows its detailed version builds, at every distance and quality. Worker-safe: no Three.js and no page.

```js
import { DRESS_SALT, dressKey, dressRoll } from 'roamwright/geometry/towns/window-dress.js';

const key = dressKey(41);
const roll = dressRoll(key, 0, 1, 2, DRESS_SALT.skip); // the front's first floor, its third window: 0 to 255
```

**Gives back:** 0..16777215.

**In `DRESS_SALT`:** `skip`, `sideSkip`, `woodSkip`, `width`, `height`, `lit`, `warm`, `screen`, `bars`, `shut`, `curtain`, `curtainWidth`, `cloth`, `inner`, `innerSide`, `litPick`, `door`, `shop`, `board`.

## Words on a sign, a fascia or a wall, in the letters of many tongues

`textWidth` of `geometry/towns/sign-letters.js` ([Matter and motion](matter.md)). Writing on signs: Latin letters, capital and small, digits and stops drawn with one pen, as wide and as fine as a sign wants them, with the marks over and under the letters that many tongues write (Ç, Ğ, İ, Ö, É, Ñ, Å ...). Worker-safe.

```js
import { writeText, textWidth, strokeEdges } from 'roamwright/geometry/towns/sign-letters.js';

const strokes = writeText('Ankara Garı'); // lines of `[x, y]` points, in heights of a letter
strokeEdges(strokes[0], 0.13); // both sides of the first stroke
textWidth('Ankara Garı'); // how broad it is, in the same measure
```

**Gives back:** In heights of a letter.

## Inner parts that several share

- `geometry/towns/square-fittings.js`: What stands in a square, a park and on a campus: globe lamps with one globe, a pair or a cluster, bowls that light the trees over them, bins on a post or between two, floodlights on the ground and on masts, bare flagpoles, a pillar pasted with posters, a glazed notice board, a stone box of clipped balls, the boom before a car park.
- `geometry/towns/town-interior.js`: Which cells of a town's plan lie inside its walls.
- `geometry/towns/underfoot-things.js`: What lies in the ground of a town of today and on it: iron lids over what runs below, gratings where the rain goes, and what people and trees let fall.
- `geometry/towns/wall-tags.js`: What is sprayed by night on the shutters and walls of a town: a name written in one breath with a single can, or swollen letters filled with a pale colour inside a dark line.
