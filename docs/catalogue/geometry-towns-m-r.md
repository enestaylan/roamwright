---
title: geometry/towns, m-r
---

# geometry/towns, m-r

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/towns/` whose name begins with m to r, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bridge wherever a road crosses a river

`planRoadBridges` of `geometry/towns/road-bridges.js` ([Parts](part.md)). Road-over-river bridge crossing planner: finds where road polylines cross an outflow or named stream, computes each bridge's centre, elevation, orientation, and span frame, and emits walkable deck records so roads can ride cleanly over the decks.

```js
import { planRoadBridges } from 'roamwright/geometry/towns/road-bridges.js';

const road = { w: 6, fine: [[0, -20], [0, -10], [0, 0], [0, 10], [0, 20]] }, // sampled points [x, z], in metres
  river = { w: 8, fine: [[-20, 0], [-10, 0], [0, 0], [10, 0], [20, 0]] },
  { bridge } = planRoadBridges({ roads: [road], rivers: [river], ground: () => 2, decks: [] });
if (bridge) console.log(bridge.x, bridge.z, bridge.len); // its middle and its length
```

**Gives back:** `bridge`, `bridges`.

## A broken stone wall with its fallen blocks at its foot

`buildRuinWall` of `geometry/towns/ruins-walls.js` ([Parts](part.md)). Coursed ruined stone walls laid in running bond with weathered open joints, stepped broken tops, tumbled fallen blocks at the foot, and optional surrounding rubble heaps and box colliders. Pure geometry assembly into a `GB` builder; worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildRuinWall } from 'roamwright/geometry/towns/ruins-walls.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildRuinWall(into, mulberry32(4), { ax: 6, az: -4, bx: 10, bz: 4, tall: 2.4, ground: groundAt });
```

## A car park barrier with a cabinet, reflectors and a rest, and room to pass under a raised arm

`boomSolids` of `geometry/towns/parking-boom.js` ([Parts](part.md)). A fixed car park barrier with an arm that rests across the drive or stands lifted. For a gate that moves use the barrier in machines/gate-kinds.js.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';
import { boomSolids } from 'roamwright/geometry/towns/parking-boom.js';

const faces = new CityFaces(),
  row = standFitting(faces, { kind: 'boom', x: 0, z: 0, ax: 1, az: 0, pick: 0.5, long: 4, beacon: 0xd88528, stripe: 0.25 }, { heightAt: x => 0.03 * x }),
  solids = boomSolids(row);
```

**Gives back:** Height bounds in world metres. **Shown by:** [bilkent/things.js](../../examples/bilkent/things.js).

## A chain-link fence or a mesh cage round a court, a playground, a yard or bins

`buildMeshFence` of `geometry/towns/mesh-fence.js` ([Parts](part.md)). A fence of wire mesh between steel posts, as round a playing court, a playground, a works yard or a building site: posts with their caps, a rail at the top, one half-way up where it is high, and one at the foot; gates in frames of their own, shut or standing open. It follows its line round any corner and over any slope. The posts are faces of the town; the mesh between them is told as panels, which `createWireMesh` (rendering/towns/wire-mesh.js) draws as what one sees through. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';

const faces = new CityFaces(),
  { panels, solids } = buildMeshFence(faces, {
    line: [[0, 0], [36, 0], [36, 18], [0, 18]],
    closed: true,
    gates: [{ at: 4, width: 1.1, open: 0.9 }], // metres along the line
  });
// A braced pair of leaves opening away from a drive, and a separate return beyond a path.
const drive = buildMeshFence(faces, {
  high: 2, braced: true,
  runs: [
    { line: [[40, 0], [52, 0]], gates: [{ at: 4, width: 4, pair: true, open: Math.PI / 2 }] },
    { line: [[54, 0], [60, 0]] },
  ],
});
// Bent concrete heads carry three wires above the mesh. A notice faces the same way as the bend.
const verge = buildMeshFence(faces, {
  line: [[61, 0], [69, 0]], high: 1.75, half: 0.065, postStuff: ['concrete', 0xaca698, 0.4],
  strands: { rise: 0.34, reach: 0.2, count: 3 },
  notices: [{ at: 4, foot: 1, wide: 0.45, high: 0.6, print: { words: [{ text: 'KEEP OUT', at: 0.6, high: 0.07 }] } }],
});
// On a low wall of stone up a slope.
const garden = buildMeshFence(faces, { line: [[70, 0], [90, 0]], high: 1.5, wall: { high: 0.9, thick: 0.35, stuff: ['stone', 0x9a9184, 0.6] }, heightAt: x => 0.05 * (x - 70) });
scene.add(cityMesh(faces, kit.outside), createWireMesh([...panels, ...drive.panels, ...verge.panels, ...garden.panels], { uniforms }));
```

**Gives back:** The wire and its barriers for `addHouses`. Barriers follow the slope panel by panel and join on level ground. An open gate lets one by. **Shown by:** [bilkent/lojmans/school.js](../../examples/bilkent/lojmans/school.js), [bilkent/lojmans/slope.js](../../examples/bilkent/lojmans/slope.js).

## A climbing frame, a playground's tower with its net, ladder and slide, or a toy house

`buildPlayFrame` of `geometry/towns/play-frame.js` ([Parts](part.md)). What children climb on in a playground of steel and plastic: towers with a deck between bright posts, a ladder or a ramp up to them, a net of chains, bars to swing along from one to the next and a slide down; and a toy house to sit in. Told in the frame's own metres from its middle, so that one row stands it anywhere. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildPlayFrame, buildToyHouse } from 'roamwright/geometry/towns/play-frame.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';

const faces = new CityFaces(),
  { panels, solids } = buildPlayFrame(faces, { at: [12, -4], turn: 0.4, sides: ['ladder', 'net'] });
buildToyHouse(faces, { at: [17, -2], turn: 1.2 });
scene.add(cityMesh(faces, kit.outside), createWireMesh(panels, { weave: 'square', colour: 0xf2f2ee }));
```

**Gives back:** The white mesh at the back of its decks for `createWireMesh`, and what bars the way, for `addHouses`.

## A country road or a footpath worn into the ground

`roadRibbon` of `geometry/towns/road-ribbon.js` ([Parts](part.md)). An earth road as a strip that lies on the ground.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { roadRibbon } from 'roamwright/geometry/towns/road-ribbon.js';

const ribbon = roadRibbon({ pts: [[0, 0], [40, 6], [90, 0]], w: 4 }, { ground: groundAt, soil: () => [0.2, 0.15, 0.1], verge: () => [0.12, 0.14, 0.06], wear: () => 1 });
```

**Gives back:** `position` and `normal` (up) by threes; `color` by fours (`r, g, b, coverage`); `road` by fours (`offset across in metres, metres along, half the travelled width, crown`); `verge` by threes; and the triangles' indices, wound to face up.

## A crater in the ground, or a boulder that fell and burst

`buildCraterBowl` of `geometry/towns/ruins-crater.js` ([Parts](part.md)). Impact crater bowls and shattered fallen boulders: high-resolution crater surfaces with thrown subsoil lips and rim stones blended cleanly into sloped ground, plus shattered boulder clusters with surrounding rock aprons. Pure geometry assembly into `GB` builders; worker-safe.

```js
import { buildCraterBowl } from 'roamwright/geometry/towns/ruins-crater.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildCraterBowl({ builders: { earth: into, rock: into }, random: mulberry32(4), crater: { x: 0, z: 0, r: 3.5, deep: 0.8 } });
```

## A fire under a pot by a shore or a camp, a brazier at a gate, with its flames, smoke and light

`planOpenFires` of `geometry/towns/open-fires.js` ([Groups and places](place.md)). Fires in the open: a pot of pitch or of soup over burning logs, a brazier that a watch warms its hands at. Each is stood as one of the engine's things, and gives the sites of its flames and its smoke for `createSiteEffects`; by night its light lies about it as a lamp's does. Worker-safe.

```js
import { planOpenFires, standOpenFires } from 'roamwright/geometry/towns/open-fires.js';

const fires = [{ thing: 'cookfire', x: 4, z: 9, smoke: 1.4 }, { thing: 'brazier', x: -6, z: 2 }];
const lamps = planOpenFires(fires); // rows for `createWorld({ lamps: { list } })`
// in the world's `build`: effects.sites.push(...standOpenFires(fires, siteAt, { groundAt }));
```

**Gives back:** `x`, `z`, `up`, `reach`. **Costs:** some six flames and a wisp of smoke at a time for each that is near **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## A fishing village's shore: huts, drying nets, shacks on stilts and plank ways

`createRiversideKit` of `geometry/towns/riverside-kit.js` ([Groups and places](place.md)). A fishing village's river front: fisher huts and smokeshacks of grey boards under reed thatch along the bank, frames of drying nets, shacks on stilts out on the mud of the flats joined by plank walkways and landings, lines of poles marking a channel, broad plank platforms on piles at the flats' edge, an earthen causeway faced with boards and its railed ramp, the road along the platforms with its tether rail, banks of bared mud and clumps of reeds. A plan of where each stands comes in (`RiversidePlan`), a town's kit is filled: what reads from afar in its `stone`, near detail in its `wood`, the decks one walks on in its walk floors. Worker-safe (no DOM or WebGL).

```js
import { createRiversideKit } from 'roamwright/geometry/towns/riverside-kit.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { hut, netFrame, stiltShack } = createRiversideKit();
hut(city, mulberry32(7), -10, 20, 0); // at (u, v) of the town's frame, turned by nothing
netFrame(city, mulberry32(8), -10, 32, 0.1);
stiltShack(city, mulberry32(9), 10, 18, 2.4, 0.3); // its deck at 2.4 m
```

**Gives back:** `buildRiverside(K, random, plan)` fills a town pass `K` (its ground `Y(u, v)`, its `wood` and `stone` builders, `solid(u, v, halfW, halfD, turn)` and its walk floors `sp.decks` in its frame `f.world`) from `plan`, drawing from `random` in a fixed order; the pieces are offered alone with the same arguments.

## A flat roof with a parapet, a dome on a drum or a dome of patched tiles, for a house of my own kind

`flatRoof` of `geometry/towns/roof-parts.js` ([Parts](part.md)). Roofs that are lived on or looked at: a flat one with its parapet, a room, washing and pots, a hall's dome on a drum with lights round it, and a great dome laid in tiles that have gone two colors. Parts of a house as those of house-parts.js. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { drumWall } from 'roamwright/geometry/towns/house-parts.js';
import { flatRoof } from 'roamwright/geometry/towns/roof-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const recipe = { walls: { part: drumWall, high: 6, wide: 5 }, roof: { part: flatRoof, on: 'walls.eaves', wide: 3.4, deep: 3.4, empty: true } };
defineKind('house', 'waterTower', { title: 'Water tower', recipe });
const houses = createHouseKit({ shapes: createUnitShapes() });
flatRoof(houses.site(houses.kitNew()), { wide: 6, deep: 4, parapet: 1.1 }); // or by itself, on whatever you have built
```

## A floor or a deck of planks that follows the ground under it

`buildPlankedFloor` of `geometry/towns/planked-floor.js` ([Parts](part.md)). Build continuous planked wooden floors and decks that conform to sagged, cambered, or uneven height functions without radial gaps.

```js
import { GeometryBuilder } from 'roamwright';
import { buildPlankedFloor } from 'roamwright/geometry/towns/planked-floor.js';

const wood = new GeometryBuilder();
buildPlankedFloor(wood, { xMin: -4, xMax: 4, zMin: -4, zMax: 4 }, (x, z) => -0.2 * Math.exp(-(x * x + z * z) * 0.1), {
  color: [0.35, 0.26, 0.18],
});
```

## A gate, a row of columns or another piece of building inside a room

`raiseInRoom` of `geometry/towns/room-houses.js` ([Groups and places](place.md)). Raises a kind of house, or any piece of building told as one, in a room: a gate over a throne, a row of columns with gilt feet, a shaft with its ladder. The parts are those of houses, temples and palaces (docs/make-a-house.md); what is written into the room is what `furnish` writes for a thing: its shapes, and what stops whoever walks there. Worker-safe.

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

## A glass curtain over a stage, a net of panes with a scalloped edge, a hanging screen of glass

`bowedEdge` of `geometry/towns/pane-curtain.js` ([Parts](part.md)). The sheet of a curtain of glass that hangs on cables between a line over it and a free edge under it: over a stage, before a hall, round a courtyard. Its lower edge is held at a few nodes and bows up between them, as a net under tension does. `createPaneNet` (rendering/materials/pane-net.js) draws its panes from the metres this leaves in `uv`. Worker-safe.

```js
import { bowedEdge, paneCurtain } from 'roamwright/geometry/towns/pane-curtain.js';

const foot = bowedEdge([[-9, 4, 0], [0, 4, 1], [9, 4, 0]], { bow: 1.2 });
const curtain = paneCurtain({ top: z => [z, 12 - (z * z) / 27, 0], foot, belly: [0, -0.4, 0.6] });
// curtain.position, .uv and .index for a geometry (`sheetMesh`), curtain.edge for the cable along its foot
```

**Shown by:** [bilkent/odeon/roof.js](../../examples/bilkent/odeon/roof.js).

## A great round tower with windows let deep into its wall, bands of brick and an uneven face

`piercedDrum` of `geometry/towns/pierced-drum.js` ([Parts](part.md)). The shaft of a great round tower, or any stretch of a round wall: smooth and a little uneven, drawing in as it rises, of several stones one over another, ringed by bands, and pierced by windows, slits and doors that are truly let into it, with jambs as deep as you say and a ring of stones about their heads. Several of it stand on one another: a shaft, a drum over its gallery, an attic. (`drumWall` of house-parts.js is a windmill's walls with a house's windows on them; `coursedTower` is laid block by block and far heavier.) Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { piercedDrum } from 'roamwright/geometry/towns/pierced-drum.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const shaft = piercedDrum(into, {
  wide: 12,
  high: 24,
  narrows: 0.94,
  bands: [{ up: 9, high: 0.6, stone: 0x9a5b42 }], // of brick
  openings: [
    { up: 5, count: 5, wide: 0.3, high: 1.5 }, // slits
    { up: 17, count: 8, wide: 1.1, high: 2.6, head: 'pointed', trim: 0xa8674c },
  ],
});
piercedDrum(into, { at: shaft.top.at, wide: 8, high: 4, openings: [{ up: 1, count: 12, wide: 1, high: 2.2, head: 'round' }] }); // a lantern on it
```

## A heap of fallen masonry, or rubble strewn about a ruin

`buildRubbleHeap` of `geometry/towns/ruins-rubble.js` ([Parts](part.md)). Generic fallen-masonry rubble heaps and scree scatters for ruined walls, collapsed buildings and rocky slopes. Pure geometry assembly into a `GB` builder; worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildRubbleHeap } from 'roamwright/geometry/towns/ruins-rubble.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildRubbleHeap(into, mulberry32(7), { x: 2, z: -3, radius: 4, count: 16, ground: groundAt });
```

## A heap of rubbish in an alley, behind a kitchen or under a window

`refuseHeap` of `geometry/towns/refuse-parts.js` ([Parts](part.md)). What a street throws out: a heap of household rubbish under a wall, with what is still to be known in it. Boards off broken crates, rags, pots in pieces and the peelings of a kitchen lie over one another on a bed of trodden muck. A part of a recipe, as those of rough-parts.js, where `spoil` is earth and stones dug out of the ground. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { refuseHeap } from 'roamwright/geometry/towns/refuse-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
refuseHeap(into, { ahead: 2, wide: 3.4, deep: 2, high: 0.6, rags: 9, cloths: [0x6b5a48, 0x7d4a38] });
```

## A heap of smoking rubble, or a wall that has come down in a breach

`buildBreachFan` of `geometry/towns/ruins-breach.js` ([Parts](part.md)). Siege and collapse rubble geometry: smouldering rubble mounds and wall-breach talus fans with optional cleared passageways. Pure geometry assembly into `GB` builders; worker-safe.

```js
import { buildBreachFan } from 'roamwright/geometry/towns/ruins-breach.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const builders = { rock: into, stone: into, wood: into };
buildBreachFan({ builders, random: mulberry32(4), centre: { x: 0, z: 0 }, wallRadius: 60, deg: 25, half: 8, heightMax: 4 });
```

## A hilltop with what is left of a fort: fallen blocks, a leaning tower, footings

`buildHillRuin` of `geometry/towns/ruins-hill.js` ([Groups and places](place.md)). Hilltop ruin builder: tumbled stone blocks, leaning tower remnants, wall-stump building footprints, exposed older masonry courses along slumped flanks, near-range scree, and draped standing pools and sinkhole mouths. Pure geometry assembly, worker-safe.

```js
import { buildHillRuin } from 'roamwright/geometry/towns/ruins-hill.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildHillRuin(Object.assign(city, { orders: [] }), mulberry32(23), { hill: { u: 0, v: 40, r: 30 }, shape: { tumbled: 18, rooms: 2 } });
```

## A long tent of worn cloth over bent poles or whale ribs

`buildRibbedTent` of `geometry/towns/ribbed-tent.js` ([Wholes](whole.md)). A long low tent over pairs of half-arches that stop short of meeting: bent poles, bone or whale rib, with worn cloth laid from one to the next, a peak over the gap, one end closed and the other open.

```js
import { buildRibbedTent } from 'roamwright/geometry/towns/ribbed-tent.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildRibbedTent({ wood: into, cloth: into }, mulberry32(4), { length: 12, width: 7 });
```

**Shown by:** [camps-and-villages.js](../../examples/camps-and-villages.js).

## A market pitch with cast-off goods on an old door

`trestleBoard` of `geometry/towns/market-parts.js` ([Parts](part.md)). A poor trader's pitch, as parts of a recipe: a board on trestles, and the odds and ends laid out on it. The better stalls, with their awnings, are the kind `stall` (geometry/props/street-kinds.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { oddWares, trestleBoard } from 'roamwright/geometry/towns/market-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
const { top } = trestleBoard(into, { wide: 2.6, deep: 1.1 });
oddWares(into, { at: top.at, wide: 2.4, count: 5 });
```

## A market place with stalls, sellers and buyers, or goods laid out on the ground

`planMarket` of `geometry/towns/market-rows.js` ([Groups and places](place.md)). A market place of old as rows of data: stalls under awnings of undyed and faded cloth, a few who have nothing but a cloth on the ground, what each sells, who sells and who looks at it. Give the lines they stand along; the rest comes of a seed. Worker-safe.

```js
import { planMarket } from 'roamwright/geometry/towns/market-rows.js';

const { things, sellers, buyers } = planMarket({
  lines: [{ line: [[0, 0], [30, 0]], every: 4 }, { line: [[30, 9], [0, 9]], every: 4 }],
  goods: ['fruit', 'fish', 'cloth'],
  sellers: ['greek', 'armenian'], // looks of the world's people
});
// `things` for `standOnGround`, `sellers` and `buyers` for `createWorld({ people: { list } })`
```

**Gives back:** `things`, `sellers`, `buyers`. **Costs:** some 3,000 triangles a stall with its goods **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js).

## A mound where a town lies buried, with stumps of walls and potsherds

`buildMoundRuins` of `geometry/towns/ruins-mound.js` ([Groups and places](place.md)). Buried-town mound (tell) ruins builder: weathered mud-brick wall stumps arranged on an eroded street-and-room grid with domed broken-end caps and fallen brick clods, plus curved potsherds and crumbled brick fragments strewn over the top and flanks. Pure geometry assembly, worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildMoundRuins } from 'roamwright/geometry/towns/ruins-mound.js';

const { walls, sherds } = buildMoundRuins({ x: 10, z: -8, r: 18, h: 4 }, 5101, false, groundAt); // plain arrays, for a worker too
```

**Gives back:** `walls`, `sherds`.

## A parasol over a table or a stall, or a tent on four legs at a fair

`buildParasol` of `geometry/towns/parasol.js` ([Parts](part.md)). The large parasols that stand over tables and stalls: a pole in a weighted foot, ribs, and cloth in as many breadths that sinks between them, round or square, wide or small, with a hem or none, a vent at its top or none, open or folded up. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildParasol } from 'roamwright/geometry/towns/parasol.js';

const faces = new CityFaces();
buildParasol(faces, { x: 2, y: 0, z: 1, sides: 4, reach: 1.9, pole: 'metal', poleColour: [0.9, 0.9, 0.85], ballast: 0.88 }); // square, over a table of a tea garden
buildParasol(faces, { x: 6, y: 0, z: 1, sides: 8, reach: 1.2, colours: [[0.5, 0.06, 0.05], [0.8, 0.78, 0.7]], lean: 0.2 }); // a street seller's
buildParasol(faces, { x: 12, y: 0, z: 1, sides: 4, reach: 2.1, legs: true, hem: 0.28, words: { text: 'TOMBOLA' } }); // a tent on four legs, put up for a day
buildParasol(faces, { x: 9, y: 0, z: 1, sides: 6, reach: 1.5, open: 0 }); // folded up and tied
```

## A playground or a children's park in a quarter, a park or a school's yard

`playYardLand` of `geometry/towns/play-yard.js` ([Groups and places](place.md)). A children's park: floors of slabs and of sand, each level at its own height, a path in from the street, low walls of painted plaster, a mesh fence with its gate, and in it whatever a row names: frames to climb on, toy houses, benches, a bin, a board. `says what it asks of the land, {@link buildPlayYard` builds what stands there. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildPlayYard, playYardLand } from 'roamwright/geometry/towns/play-yard.js';

const yard = {
    y: 2,
    floors: [{ points: [[0, 0], [12, 0], [12, 9], [0, 9]], surface: 'unpaved', colour: 0xc3b394 }],
    fence: { line: [[-1, -1], [13, -1], [13, 10], [-1, 10]], gates: [{ at: 4, width: 1.5, open: 1.4 }] },
    frames: [{ at: [4, 4] }],
    houses: [{ at: [10, 6], turn: 0.5 }],
    things: [{ kind: 'bench', at: [6, 8], turn: 0 }],
  },
  { grades, areas } = playYardLand(yard), // for `createLaidLand`
  { panels, solids } = buildPlayYard(new CityFaces(), yard, { groundAt: () => 2 });
```

**Gives back:** What it asks of the land and lays on it. **Shown by:** [bilkent/ground.js](../../examples/bilkent/ground.js), [bilkent/lojmans/show.js](../../examples/bilkent/lojmans/show.js).

## A poster, a banner's print, a notice or a name on a cloth, with words of my own

`layPrint` of `geometry/towns/printed-face.js` ([Parts](part.md)). A printed surface of a town's faces: a roll-up banner's sheet, a cloth hung between two poles, the front of a table's cloth, a notice on its post. It has a ground, bands of colour, simple shapes for a picture, words, and lines of small print; and it lies on any surface that is told, flat, leaning or hollowed by the wind. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { layPrint } from 'roamwright/geometry/towns/printed-face.js';

const faces = new CityFaces();
faces.place({ x: 0, y: 1, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
layPrint(faces, {
  ground: 0xf2f1ec,
  bands: [{ from: 0, to: 0.2, colour: 0x24507a }],
  shapes: [{ disc: [0.5, 0.55, 0.3], colour: 0xe0a626 }],
  words: [{ text: 'CHESS SOCIETY', at: 0.85, high: 0.07 }, { text: 'JOIN US', at: 0.08, high: 0.05, colour: 0xffffff }],
  lines: [{ from: 0.24, to: 0.34, count: 4 }],
}, { wide: 0.85, high: 2 });
```

**Shown by:** [bilkent/odeon/dressing.js](../../examples/bilkent/odeon/dressing.js), [bilkent/odeon/wings.js](../../examples/bilkent/odeon/wings.js).

## A quarter of a town of today on its real map, on a slope

`planMappedQuarter` of `geometry/towns/mapped-quarter.js` ([Groups and places](place.md)). A quarter of a town of today on its real map: every house on its own outline and its own piece of falling street. What each side of a house looks at, how the ground lies along it, what stands opposite and what its shops sell is worked out from the outlines, the streets and the ground; whatever the map tells of a house (its height, storeys, age, use, way of building) holds, the rest is drawn from a seed. The sister of `planQuarter` for a place that exists; the same view draws both. Worker-safe.

```js
import { planMappedQuarter, buildMappedQuarter } from 'roamwright/geometry/towns/mapped-quarter.js';

const quarter = planMappedQuarter({
  houses: [
    { outline: [[0, 0], [12, 0], [12, -14], [0, -14]], storeys: 5, style: 'apartment' },
    { outline: [[12, 0], [20, 0], [20, -14], [12, -14]] },
  ],
  streets: [{ line: [[-20, 5], [40, 5]], width: 8 }],
  heightAt: (x, z) => -0.06 * x,
});
quarter.houses[0].falls[0]; // how the street falls along its front, metres over its foot

// streets are known, houses are not: rows round a yard, and one hall that fills its block
planMappedQuarter({
  blocks: [
    { outline: [[0, 0], [60, 0], [60, 44], [0, 44]] },
    { outline: [[70, 0], [100, 0], [100, 44], [70, 44]], whole: true, kinds: [{ use: 'office', style: 'bank', storeys: [4, 4] }] },
  ],
  streets: [{ line: [[-10, -5], [110, -5]], width: 10 }, { line: [[65, -10], [65, 50]], width: 9 }],
});
const reply = buildMappedQuarter({ houses: [{ outline: [[0,0],[18,0],[18,10],[0,10]] }] }, { allFronts: true });
```

**Gives back:** As `planQuarter` gives it, without streets of its own: the ground is the world's. `houses`: descriptions for `buildHouse` with their middle `x`, `z`, in the order given; `houseAt` is the number of the one that stands at a place, -1 for none. **Shown by:** [istanbul-today/town.js](../../examples/istanbul-today/town.js).

## A round hall: tiers of seats about a floor, and a cone of a roof with a smoke hole

`staveCone` of `geometry/towns/round-hall-parts.js` ([Parts](part.md)). A round hall for a gathering: the cone of its roof in overlapping courses with the smoke hole left open, and the tiers people sit on round its floor. Each stands on its joint, the middle of the hall, and is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { seatTiers, staveCone } from 'roamwright/geometry/towns/round-hall-parts.js';
import { post } from 'roamwright/geometry/towns/woodwork-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 2 });
seatTiers(into, { rings: [5, 7, 9, 11], rise: 0.45 }); // three tiers round a floor 10 m across
post(into, { ring: 24, ahead: 11, high: 6, wide: 0.6, round: true });
staveCone(into, { up: 6, wide: 24, hole: 2.4, pitch: 0.6 });
```

## A row of columns before a temple or a palace

`plainColumn` of `geometry/towns/portico.js` ([Parts](part.md)). Columns and porticoes: a column as a stack of drums (a base, a shaft, a capital) and a square abacus, and a colonnade, a row of such columns along one axis of a frame with the beams it carries laid over their tops (an entablature, a cornice, the portico's roof back to its hall). The stylobate or podium under them, and the stairs up to it, stay the caller's: they differ by building. Built into any builder with `add(geometry, color, matrix)` and `box(x, y, z, w, h, d, color)` (y the bottom), in a frame of `u` across, `y` up and `v` along, placed at (u, y, -v). Worker-safe (no DOM or WebGL).

```js
import { columnStack, plainColumn } from 'roamwright/geometry/towns/portico.js';

const parts = plainColumn(0.7, 5);
columnStack(into, 0, 0, 0, { parts, color: [0.6, 0.56, 0.48] });
```

**Gives back:** The drums, from the foot up.

## A rubbish tip, a broken wheel, a path of flagstones, an old road's broken paving, a kerb round a lawn, a street's cobbles or a burial mound beside a house

`kerbStones` of `geometry/towns/rough-parts.js` ([Parts](part.md)). What lies about where nobody clears up, and what has stood too long: spoil tipped over a hollow, the wheel of a broken cart, stones laid for a path or round a lawn, a street's cobbles, a mound of clay over a grave, a dead tree's limbs. Each is a part of a recipe, and those that lie on the ground follow it. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { cartWheel, flagPath, graveMound, heavedPaving, kerbStones, spoil } from 'roamwright/geometry/towns/rough-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
spoil(into, { wide: 9, deep: 7, count: 60, onGround: true });
cartWheel(into, { aside: 2, up: 0.2, wide: 1.1, spokes: 9 });
flagPath(into, { points: [[0, 4], [1, 9], [4, 12]], wide: 1.6 });
heavedPaving(into, { ahead: 24, lanes: 4, drifts: 0.3 }); // an old road, half under sand
graveMound(into, { ahead: -6, wide: 4.6, limb: 4 });
kerbStones(into, { ahead: 20, points: [[-6, -4], [6, -4], [6, 4], [-6, 4]], gaps: [[0, -4, 2.4]] }); // round a lawn, a walk into it
```

## A spear, an axe or a staff left standing against a wall or lying about, in a house's or a yard's own recipe

`placedTool` of `geometry/towns/placed-tool.js` ([Wholes](whole.md)). Any tool or weapon by its kind's name (a spear, a broom, an axe, one of the world's own) as a part of a larger recipe: leaning on a wall, laid on a table, hung over a hearth. What is hung on the pegs of a rack is `hungTool` (geometry/props/hung-tools.js). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { placedTool } from 'roamwright/geometry/towns/placed-tool.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
placedTool(into, { kind: 'spear', tip: -0.1, row: 5, gap: 0.28 }); // five in a row, each leaning back
placedTool(into, { kind: 'knife', up: 0.8, ahead: 1, lies: true, told: { leather: 0x3a2a1c } }); // on a table
```

## A squat tower of rough slabs, a broch, a hunched or bowed wall, fossils in a stone face

`rakedWalls` of `geometry/towns/raked-parts.js` ([Parts](part.md)). Squat, misshapen towers of rough slabs: four faces that rake in from a broad foot, each bowed its own way, hunched over to one side, course on course of slabs no two of which lie true; and the shells and backbones of old seas that stand out of the stone. A broch, a hermit's tower, a worn stepped tomb. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { fossils, rakedWalls } from 'roamwright/geometry/towns/raked-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
// `spots` are places on its faces: a window left open in the front, a door at the foot of the back, a hook on the right
const walls = { wide: 10, high: 11, head: 0.35, lean: 0.9 };
const slit = { face: 'front', up: 8, wide: 1.4, high: 1.3 }, way = { face: 'back', wide: 1.2, high: 2 }, hook = { face: 'right', up: 3 };
const { spots, faces, top } = rakedWalls(into, { ...walls, spots: [slit, way, hook] });
fossils(into, { at: faces.at, fits: faces, count: 80 });
```

## A steep cut in a hillside held by weathered concrete, with a guarded upper edge

`retainingWall` of `geometry/towns/retaining-wall.js` ([Parts](part.md)). A ribbed concrete retaining wall with a rail along the drop. The bank meets the coping at both ends. Give the grade to workedHeights and build the two views in the worker that makes the street.

```js
import { retainingWall } from 'roamwright/geometry/towns/retaining-wall.js';
const bank = retainingWall({ from: [0, 0], to: [40, 0], high: 5, cell: 2, ivy: [{ start: 21, long: 5 }] });
const grades = [bank.grade], { walls, solids } = bank.build();
```

**Gives back:** A firm grade and a maker of walls and solids for buildQuarterGrounds. **Shown by:** [bilkent/around/lower-bank.js](../../examples/bilkent/around/lower-bank.js).

## A stone channel of water beside a road, with crossings

`createRoadCanal` of `geometry/towns/road-canal.js` ([Groups and places](place.md)). A canal running beside a road, set in a town frame: a stone-lined channel of standing water held up on low banks of masonry a little way off the road's line, so it reads on any ground without cutting it, stepping down the slope run by run as an irrigation leat does. Where a track crosses it, the water runs on under a flat slab, a culvert one can walk over. The lining goes into a builder of the town kit's (its grey stone by default), the water into a builder of its own handed back as a still-water order (`{ mesh, mat: 'pool' }`), so the canal adds no material or program of its own. Worker-safe.

```js
import { createRoadCanal } from 'roamwright/geometry/towns/road-canal.js';

const { roadCanal } = createRoadCanal();
const { runs, water } = roadCanal(Object.assign(city, { orders: [] }), { pts: [[0, 0], [60, 0]], offset: 7, crossings: [30] });
```

**Gives back:** The canal builder.

## A stone head that stands out from a quay, or a parapet along it

`createQuayMasonry` of `geometry/towns/quay-masonry.js` ([Groups and places](place.md)). Dressed stone quay heads and low waterfront parapets. Builders use port-local x along the quay and +z out to sea. Walkable stone surfaces use the port frame to place them in the world.

```js
import { createQuayMasonry } from 'roamwright/geometry/towns/quay-masonry.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { quayParapet } = createQuayMasonry();
const deck = quayParapet(into, mulberry32(4), { world: (u, v) => [u, -v], yaw: 0 }, { at: [0, 1.6], length: 14, width: 1.2, base: 2, height: 0.7, stone: 0xab9c85 });
```

**Gives back:** What builds the head of a quay, and its parapet.

## A stool, a bed or a jar standing in a house's own recipe

`placedThing` of `geometry/towns/placed-thing.js` ([Wholes](whole.md)). Any thing by its kind's name (a stool, a bed, a cauldron, one of the world's own) as a part of a larger recipe, so that a house or a yard names what stands in it beside its walls. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { placedThing } from 'roamwright/geometry/towns/placed-thing.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 3 });
placedThing(into, { kind: 'stool', aside: 0.8, pair: true, told: { high: 0.44, wood: 0x6b4a2c }, solid: [0.4, 0.4] });
```

## A street lamp with one or more arms, a mast on a median, a lamp for a car park or a path

`roadLampLights` of `geometry/towns/road-lamps.js` ([Parts](part.md)). The lamps of roads and car parks: a mast with arms radiating from it, straight or bent over like a neck, each with a flat head; a low post under a dish; a post with a coloured band and a lit head, as new squares have them; a louvred bollard for a garden path. Kinds of `buildFitting` (street-fittings.js). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { roadLampLights } from 'roamwright/geometry/towns/road-lamps.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  here = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...here, kind: 'roadLamp', x: 0 }); // one bent arm out over the road
buildFitting(faces, { ...here, kind: 'roadLamp', x: 10, arms: 2, up: 10, bend: 'straight' }); // on a median
buildFitting(faces, { ...here, kind: 'roadLamp', x: 14, arms: 3, bend: 'straight', concrete: true }); // on a roundabout
buildFitting(faces, { ...here, kind: 'bollardLamp', up: 0.85, colour: 0x2e3236, x: 17 });
buildFitting(faces, { ...here, kind: 'dishLamp', x: 20, twin: true, arm: 0.65 });
buildFitting(faces, { ...here, kind: 'bandLamp', x: 30, colour: 0xa8322c });
const [light] = roadLampLights({ ...here, kind: 'roadLamp', x: 0 }); // where it shines from, over the lane
```

**Gives back:** One place for each head, metres.

## A tanner's, a dyer's or a lime burner's pit, or a kerbed pool

`soakingPit` of `geometry/towns/pit-parts.js` ([Parts](part.md)). A pit let into the ground and kerbed with stones, full of water, bark liquor, lime or dye, a pole left in it: a tanner's or a dyer's yard is a few of them in a row. Built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { soakingPit } from 'roamwright/geometry/towns/pit-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
soakingPit(houses.site(houses.kitNew(), { seed: 2 }), { row: 3, gap: 5, liquor: 0x4c2e1d });
```

## A tennis court, a basketball court or a pitch out of doors, with its fence, net and floodlights

`playCourt` of `geometry/towns/play-court.js` ([Groups and places](place.md)). A court in the open, as a school, a park or a quarter has it: one or more side by side, each a floor of its own colour in a surround of another, with its game's lines, a net where the game has one, a mesh fence with its gate about them all, floodlight masts at the corners and benches along the side. `says what lies on the land, {@link buildPlayCourt` what stands on it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildPlayCourt, NET_WEAVE, playCourt } from 'roamwright/geometry/towns/play-court.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';

const faces = new CityFaces(),
  court = playCourt({ game: 'tennis', at: [144, -642], turn: 1.51, count: 2 });
// the land: grades: [court.grade], areas: [...court.areas]
const { panels, nets, solids } = buildPlayCourt(faces, court, { y: land.groundAt(...court.at) });
scene.add(createWireMesh(panels), createWireMesh(nets, NET_WEAVE));
```

**Gives back:** `points` its outline at the fence, `grade` the level it needs and `areas` its floors and lines, as `createLaidLand` takes them; `own`, what `buildPlayCourt` reads. **Shown by:** [bilkent/lojmans/courts.js](../../examples/bilkent/lojmans/courts.js), [bilkent/lojmans/show.js](../../examples/bilkent/lojmans/show.js).

**In `NET_WEAVE`:** `weave`, `cell`, `wire`, `colour`, `metalness`, `roughness`.

## A town seen from far off, from a handful of numbers

`createRoofCells` of `geometry/towns/roof-cells.js` ([Matter and motion](matter.md)). A town's outline for an onlooker far off: its roofs and walls reduced to the tallest thing in each square of a coarse grid, each in the nearest of a few colours, and its lit windows moved out onto the face of the block they would be buried in. What comes out is plain numbers, small enough to be packed with a world's data. Worker-safe.

```js
import { createRoofCells } from 'roamwright/geometry/towns/roof-cells.js';

const { sample, roofs } = createRoofCells({ origin: { x: 100, z: 200 }, colours: [[0.6, 0.55, 0.45], [0.3, 0.2, 0.12]] });
sample(103, 204, 14, 0.6, 0.55, 0.45); // each point of the town: its place, its height and its colour
roofs(); // the tallest in each square
```

**Gives back:** - `sample(x, z, y, red, green, blue)` tells of a point of the town at the height `y`, all in metres, and its linear colour. - `windowOut(x, z, height, random)` is where a window at that place, `height` metres over the town's level, is seen from outside: [x, z, height] from the town's middle on a face of its square that no neighbour covers, the first tried by a number of `random`; or null where all four are covered. Ask it once all is sampled. - `roofs()` gives the blocks, each [column, row, height in whole metres, colour's index].

## A town's or a castle's wall along a line of my own, over falling ground, with a walk and merlons

`rampart` of `geometry/towns/rampart.js` ([Parts](part.md)). A wall of old masonry along any line, over whatever ground there is: rubble with courses of brick, a little uneven, a walk along its top that climbs with the land, a parapet and merlons that step with it, whole or long fallen in. Closed, it is a square tower, a keep's bailey or a churchyard's wall. A town's whole wall with its towers and gates is `townWall` (town-wall.js), made of these. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { rampart } from 'roamwright/geometry/towns/rampart.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site({ ...houses.kitNew(), groundAt: (x, z) => -0.12 * x }, { seed: 2 });
rampart(into, { line: [[-30, 0], [0, 4], [28, -3]], high: 8, thick: 2, courses: { from: 2, every: 1.8 } }); // a hill town's
rampart(into, { line: [[-20, 20], [10, 24]], high: 2.2, thick: 0.6, parapet: 'none', ruin: 0.7 }); // an old yard's, half down
rampart(into, { line: [[20, 20], [27, 20], [27, 27], [20, 27]], closed: true, high: 12, thick: 1.2, level: 12 }); // a square tower's walls
```

## A traffic sign, a no-parking sign, a direction board, a notice with words, the sign of a car park, a street's name on a post

`signFace` of `geometry/towns/road-signs.js` ([Parts](part.md)). The signs of a road of today: round, three-sided, eight-sided and square ones on a post, each with its face; boards that say which way to go, a plank to a place; panels with lines of words on posts; the board of a car park with its name; a stone with a name in it; the plate with a street's name. Kinds of `buildFitting` (street-fittings.js). A sign looks out of its frame, towards whoever is to read it, and says what its row says, in capitals and small letters. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { signFace } from 'roamwright/geometry/towns/road-signs.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';

const faces = new CityFaces(),
  here = { y: 0, z: 0, ax: 1, az: 0, pick: 0.4 };
buildFitting(faces, { ...here, kind: 'roadSign', face: 'giveWay', x: 0 });
buildFitting(faces, { ...here, kind: 'roadSign', face: ['hump', 'keepRight'], plate: 'SLOW', x: 2 }); // one over the other
buildFitting(faces, { ...here, kind: 'roadSign', drawing: signFace('stop', { text: 'HALT' }), x: 3.5 }); // a face of the world's own
buildFitting(faces, { ...here, kind: 'roadSign', drawing: [signFace('wheelchair', { plateArrow: 'right' }), signFace('parking', { panel: { wide: 0.65, colour: 0xf2f3f4 }, plateArrow: 'left' })], x: 4.3 });
buildFitting(faces, { ...here, kind: 'wayBoard', x: 5, rows: [{ text: 'Library', arrow: 'left' }, { text: 'Garden Market', arrow: 'ahead', colour: 0x2c7a52 }] });
buildFitting(faces, { ...here, kind: 'wordPanel', x: 9, lines: [{ text: 'STOP', high: 0.2, colour: 0xb02a2a, boxed: true }, { text: 'People on foot go first.' }] });
buildFitting(faces, { ...here, kind: 'lotBoard', x: 12, name: 'B2', over: 'CAR PARK', words: ['IN AN EMERGENCY', '555 0100'] });
buildFitting(faces, { ...here, kind: 'streetPlate', x: 15, text: '14. STREET', under: 'HILLSIDE' });
buildFitting(faces, { ...here, kind: 'nameStone', x: 18, text: 'ARCHIVES', rim: 0xd6cab4 });
```

**Gives back:** For a `roadSign`'s `drawing`. **Shown by:** [bilkent/signs.js](../../examples/bilkent/signs.js).

## A trench that goes down into a tunnel, to walk or crawl through

`buildPassage` of `geometry/towns/passage-cut.js` ([Parts](part.md)). An open sap running into a roofed drift. The contact fields read these very triangles.

```js
import { buildPassage } from 'roamwright/geometry/towns/passage-cut.js';

const half = 1.3;
const cut = buildPassage({ stations: [{ x: 0, z: 0, floor: 0, tilt: 0.08, half }, { x: 0, z: 10, floor: -1.2, tilt: 0.08, half }], sills: [] });
```

## A wall of cut stone, whole or ragged, a paved floor or a broken column

`buildAshlarWall` of `geometry/towns/ruins-masonry.js` ([Parts](part.md)). Dressed masonry and architectural fittings geometry: coursed ashlar walls with optional ragged ruined tops and open doorways, square flagstone paving, fluted standing or fallen column drums built via `rockSheet`, brass oil-lamp stands, and iron bracketed wall lanterns. Worker-safe.

```js
import { buildAshlarWall, buildColumnDrum } from 'roamwright/geometry/towns/ruins-masonry.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

buildAshlarWall(into, mulberry32(4), { x0: -6, z0: -4, x1: 6, z1: -4, height: 3.4, ragged: 0.25, gap: [4.8, 7.2, 2.3] }); // with a doorway
buildColumnDrum(into, mulberry32(5), { x: 2, z: 0, radius: 0.4, length: 2.6, lying: true });
```

## A wall of dressed stone, a buttress, a round tower, an arched gateway, a long stair, a paved floor, a parapet with merlons, spikes on a wall against climbers

`courseWall` of `geometry/towns/masonry-parts.js` ([Parts](part.md)). Dressed masonry as parts: a wall laid in courses, whole or ruined and with an opening, a wall with an arched way through it, a stepped buttress, a round tower, a long flight of steps, a floor of flags, a parapet with its merlons, spikes along a wall's head. They stand among a house's own parts in one recipe, each on its joint, its front to +z, and are built into a house's site (`houseKit.site`). Where a wall is seen only from afar, `yardWall` (stonework-parts.js) is one block and far lighter. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { battlement, courseWall, flagFloor, roundTower, stairFlight } from 'roamwright/geometry/towns/masonry-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { top } = courseWall(into, { long: 14, high: 4, thick: 1, opening: [6, 8, 2.6] }); // a doorway 2 m wide in its middle
battlement(into, { at: top.at, long: 14 });
flagFloor(into, { ahead: 3, wide: 14, deep: 5, size: 1.2 });
roundTower(into, { aside: 9, pair: true, wide: 5, high: 9, loops: 6 });
stairFlight(into, { ahead: -9, long: 6, rise: 3, wide: 4, cheek: 0.5 }); // up to its back
```

## A white tent hall over courts, an ice rink or a store

`buildMembraneHall` of `geometry/towns/membrane-hall.js` ([Wholes](whole.md)). A hall of white cloth stretched over arches of steel, as a town puts up over courts for the winter: its arch, its two ends, the seams at its arches, the skirt it is held down by, and a door in an end. As a town's faces. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildMembraneHall } from 'roamwright/geometry/towns/membrane-hall.js';

const faces = new CityFaces();
const { solids } = buildMembraneHall(faces, { x: 0, z: 0, wide: 36, long: 38, high: 9 });
buildMembraneHall(faces, { x: 60, z: 0, turn: Math.PI / 2, wide: 18, long: 36, high: 8, bays: 6, cloth: 0xc9d6dc });
```

**Gives back:** What one cannot walk through. **Shown by:** [bilkent/dorms/sports-ground.js](../../examples/bilkent/dorms/sports-ground.js).

## A windmill or a watermill

`tellMills` of `geometry/towns/mill-kinds.js` ([Wholes](whole.md)). Mills: a tower whose sails the wind turns, and a house over a stream whose wheel the water does. The house kit does not know them by itself, so that a page which stands none does not load them: a world tells the ones it wants, and names them in a house's `form` from then on. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { tellMills } from 'roamwright/geometry/towns/mill-kinds.js';

tellMills(['waterMill']); // in a module that the page and its workers both import
const houses = createHouseKit({ shapes: createUnitShapes() });
const mill = { form: 'waterMill', x: 0, y: 0, z: 0, w: 7, d: 9, h: 5, rise: 3, rot: 0, seed: 2, parts: { bearing: { high: 5 } } };
const { kits } = houses.housesFromSpecs([mill]); // its wheel to its right, over the stream
```

## An obelisk, a needle of stone or a tall pyramid, whole or withered on all sides but one

`needle` of `geometry/towns/needle-parts.js` ([Parts](part.md)). A needle of one stone: an obelisk, or a pyramid drawn out tall. It may be withered by weather or fire on every side but its front, which was dressed smooth and keeps its lines for whatever is cut into it.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { needle } from 'roamwright/geometry/towns/needle-parts.js';
import { signRows } from 'roamwright/geometry/towns/wall-marks.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { face } = needle(into, { wide: 2.6, head: 0.5, high: 9.5, withered: 0.5 });
signRows(into, { at: face.at, up: 1.4, columns: 8, rows: 11, line: 0.6, narrows: 0.6 });
```

## An old paved highway with kerbs, milestones and cedars along it

`roadLine` of `geometry/towns/paved-road.js` ([Parts](part.md)). Paved stone highways: flagstone courses with raised kerbs following a terrain spline, far-distance continuous paving strips, roadside milestones, monumental spanning arches, and roadside cedar avenues (near/far tree geometry, layout and trunk radius). Pure geometry and layout builders; worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { buildRoadPaving, roadLine } from 'roamwright/geometry/towns/paved-road.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const line = roadLine(groundAt, [[0, 0], [60, 10], [120, 0]]);
buildRoadPaving(into, mulberry32(3), line, 6);
```

**Gives back:** `length`, `P`.

## An old paved road on a bank through a desert or a marsh, half its slabs heaved or gone

`causewayHeights` of `geometry/towns/paved-causeway.js` ([Parts](part.md)). An old road raised over sand or marsh on a bank of dressed stone: its paving of squared slabs, some gone, its kerbs, the courses of its banks laid back at a slope. It is built in pieces along x, each at a height of its own that follows the ground and steps little from the last.

```js
import { standing } from 'roamwright/geometry/props/craft.js';
import { causewayHeights, causewayPiece } from 'roamwright/geometry/towns/paved-causeway.js';

const ground = x => Math.sin(x * 0.05) * 2;
causewayHeights({ pieces: 4, long: 12, heightAt: ground }).forEach((y, i) => {
  const middle = (i - 1.5) * 12;
  causewayPiece(into, { at: standing(middle, y, 0), stands: y - ground(middle), seed: i + 1 });
});
```

**Gives back:** The height of each one's paving.

## An old town's houses of timber and stone, whose upper floors lean over the street

`oldTownHouse` of `geometry/towns/overhung-houses.js` ([Wholes](whole.md)). The houses of an old hill town as kinds: timber floors thrust out over a stone ground floor, a tall narrow house of rubble and brick, and a low one of a single room. A world tells them to its kit under their names, or takes one's recipe for a kind of its own; `parts` in a house's row changes any of them by its name. Worker-safe.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { OVERHUNG_HOUSES, oldTownHouse } from 'roamwright/geometry/towns/overhung-houses.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 3 });
oldTownHouse(into, { aside: -4, turn: 0.1, parts: { upper: { storeys: 2, wall: 0x8c4a36, bay: { wide: 2.6, out: 0.6 } } } });
oldTownHouse(into, { kind: 'tallStone', aside: 4, wide: 7.5, seed: 9 });
for (const [name, kind] of Object.entries(OVERHUNG_HOUSES)) defineKind('house', name, kind); // then: { form: 'overhung', x: 4, z: 9, w: 7, d: 8 }
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

**In `OVERHUNG_HOUSES`:** `overhung`, `tallStone`, `lowStone`.

## An upper floor of timber that leans out over the street on brackets or struts

`rubbleStorey` of `geometry/towns/overhung-parts.js` ([Parts](part.md)). What an old town's houses are made of where the street is narrow and the ground falls: a ground floor of rubble with courses of brick and barred windows; timber storeys thrust out over the street on brackets, each farther than the one below, boarded or plastered, with a bay, rows of tall windows, lattices and shutters; and a low roof whose broad eaves sag a little. Any of them stands by itself or in a recipe of your own; `OVERHUNG_HOUSES` puts them together as kinds. At `detail: 1` each is plain enough to stand by the hundred across a valley. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { overhungStorey, ridgedRoof, rubbleStorey } from 'roamwright/geometry/towns/overhung-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { eaves } = rubbleStorey(into, { wide: 7, deep: 8, high: 3 });
const upper = overhungStorey(into, { at: eaves.at, fits: eaves, out: 0.8, bay: { wide: 2.8, out: 0.6 }, lattice: 0.5 });
ridgedRoof(into, { at: upper.eaves.at, fits: upper.eaves, over: 0.8 });
```

**Made of:**

- `geometry/towns/ridged-cover.js`: What of a roof with a ridge stops a flyer: its slopes, its hips and the tiles that ride them, as a few shapes for `solidUnder` (motion/solids/sloped-solid.js), whether it is hipped, gabled or sags.

## Bicycles in their stands, electric scooters left on a pavement

`layBicycle` of `geometry/towns/parked-cycles.js` ([Parts](part.md)). Bicycles and kick scooters as they stand about a town, a school or a campus: locked to a hoop, leaning on their stands, one against another. Each is a form of a few numbers, built about its frame's origin with its nose along the frame. The one somebody rides is `buildVehicle`'s (`geometry/vehicles/bicycle.js`). Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { BICYCLES, PARKED_CYCLES, atCycleLock, layBicycle, layKickScooter } from 'roamwright/geometry/towns/parked-cycles.js';

const faces = new CityFaces();
faces.place({ x: 4, y: 0, z: 2, ax: 1, az: 0, nx: 0, nz: 1 });
layBicycle(faces, BICYCLES.town); // upright bars, guards, a rack
layBicycle(faces, { ...BICYCLES.trail, paint: 0x2f7d4a, lean: 0.2, steer: 0.5 });
layKickScooter(faces, { paint: 0x6fae3a });
const rack = { x: 4, z: 2, count: 3, parked: 0.4, lock: true };
PARKED_CYCLES.bicycles(faces, rack);
const spot = atCycleLock(rack); // for a stay with rest 'bend' and at { unlock: 1 }
```

**Shown by:** [bilkent/extras/index.js](../../examples/bilkent/extras/index.js).

**In `BICYCLES`:** `town`, `stepThrough`, `trail`, `race`, `small`.

**In `PARKED_CYCLES`:** `bicycles`, `bicycle`, `kickScooters`.

## Buildings of my own kinds on a stage, from a list, with what stops a visitor

`raiseHouses` of `geometry/towns/raised-houses.js` ([Groups and places](place.md)). Houses stood on a set from rows of data: each a kind told with `defineKind('house', ...)`, on the ground where its row says, with what stops a visitor, and the steps and floors that carry one, handed to the set. A set is any stage that knows its ground and holds a kit (`createSetFrame`, runtime/loading/lazy-sets.js).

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

## Fabric halls on mapped footprints and solar carports with one or two rows of bays

`hallOnOutline` of `geometry/towns/roof-plans.js` ([Groups and places](place.md)). A fabric hall from its outline, a solar roof from a parking row. The roof and the bays use the same axis even where the row runs at an angle to the street.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { hallOnOutline, carportRoof, carportBays, buildRoofs } from 'roamwright/geometry/towns/roof-plans.js';

const hall = hallOnOutline([[0, 0], [36, 0], [36, 18], [0, 18]]);
const row = { line: [[0, 30], [35, 30]], deep: 10 };
const roof = carportRoof(row), bays = carportBays(row);
const solids = buildRoofs(new CityFaces(), [hall, roof]);
```

**Gives back:** A hall for `buildRoofs`, its ridge along the longer side. **Shown by:** [bilkent/estates/club.js](../../examples/bilkent/estates/club.js), [bilkent/things.js](../../examples/bilkent/things.js).

## Gulls, pigeons or crows that stand on the roofs of a town

`perchesOnRoofs` of `geometry/towns/roof-perches.js` ([Wholes](whole.md)). Where birds stand on the roofs of a town: along the edge of a flat one, on the ridge and the chimneys of a pitched one, as places for the `perches` of `createBirdFlock` (rendering/animals/bird-flock.js). Worker-safe.

```js
import { perchesOnRoofs } from 'roamwright/geometry/towns/roof-perches.js';

const house = { footprint: [[0, 0], [12, 0], [12, -14], [0, -14]], height: 13, seed: 7, style: { like: 'apartment', roof: 'hip' } },
  places = perchesOnRoofs([house], { often: 1, together: 4 });
console.log(places.length, places.every(({ y }) => y > 13)); // 4 true: on the ridge
```

**Gives back:** Metres in the world, and the way each looks, radians from +z towards +x: most out over the street. **Shown by:** [istanbul-today/birds.js](../../examples/istanbul-today/birds.js).

## Lanterns on poles along a quay, on a landing stage or round a market place

`planPoleLanterns` of `geometry/towns/pole-lanterns.js` ([Groups and places](place.md)). Lanterns on poles, where no wall is near to hang one on: along a quay, at the end of a landing stage, round a market. They are planned as the rows that `createWorld`'s `lamps` take, and stood as the engine's `poleLantern` under each light. Worker-safe.

```js
import { planPoleLanterns, standPoleLanterns } from 'roamwright/geometry/towns/pole-lanterns.js';

const lanterns = planPoleLanterns({ line: [[0, 0], [80, 0]], every: 20, back: 2, points: [[40, 12, Math.PI]] });
// the light: createWorld({ lamps: { list: lanterns, posts: false } }); and what it hangs on, in the world's `build`:
// standPoleLanterns(lanterns, siteAt, { groundAt });
```

**Gives back:** Where each flame is, `up` over the ground, and the way its arm reaches. **Costs:** some 200 triangles a lantern **Shown by:** [istanbul-1580/plots.js](../../examples/istanbul-1580/plots.js), [istanbul-1580/quay.js](../../examples/istanbul-1580/quay.js).

## Ledges of exposed stone or a spill of scree beside a street

`buildRockOutcrop` of `geometry/towns/rock-outcrop.js` ([Parts](part.md)). Lay individual stones in an existing street mesh with `layStone`, or a seam of rock in the same distance cells as the walls of a quarter.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildRockOutcrop, layStone } from 'roamwright/geometry/towns/rock-outcrop.js';
const { walls, solids } = buildRockOutcrop({
  heightAt: x => x / 3,
  seams: [{ line: [[0, 0], [2, 5]], size: [0.3, 1.6], count: 24 }],
});
const near = new CityFaces(), far = new CityFaces();
const rock = layStone(near, { x: 3, z: 4, wide: 1.5, kind: 'field', heightAt: x => x / 3, far });
if (rock) solids.push(rock);
```

**Gives back:** Near and distant parts for buildQuarterGrounds and the stones that bar the way. **Shown by:** [bilkent/estates/work.js](../../examples/bilkent/estates/work.js), [bilkent/things.js](../../examples/bilkent/things.js).

## Old graves in the open: leaning headstones, sunken mounds, cairns

`openGraves` of `geometry/towns/open-graves.js` ([Groups and places](place.md)). A burial ground without a wall: graves scattered over a field or a slope as they were dug, near one another and none in another, all lying the same way, the old ones sunk and leaning, some without a stone any more. Its stones are told by weight, so that it is a churchyard, a field of the dead before a town of long ago, or a few cairns on a hill. `onGround` as all parts: each grave stands on the ground under it. A walled one, in rows, is `createTownCemetery`.

```js
import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
import { createHouseKit } from 'roamwright/geometry/towns/house-kit.js';
import { openGraves } from 'roamwright/geometry/towns/open-graves.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  into = houses.site(houses.kitNew(), { seed: 3 });
openGraves(into, { points: [[-20, -12], [18, -16], [24, 14], [-14, 10]], count: 60, turn: 0.6 }); // slabs at head and foot
openGraves(into, { aside: 60, count: 24, stones: { cross: 2, round: 3 }, foot: 0, mound: 0.3 }); // a churchyard
openGraves(into, { aside: -60, count: 9, stones: { none: 1 }, cairn: 1, apart: 3 }); // heaps of stones over the dead
```

**Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## Poolside loungers in pairs under parasols

`terracePlaces` of `geometry/towns/pool-terrace.js` ([Groups and places](place.md)). Loose rows of loungers in the shade of parasols, leaving the edges of a terrace and the pools in it clear.

```js
import { terracePlaces, buildPoolTerrace } from 'roamwright/geometry/towns/pool-terrace.js';

const places = terracePlaces({ yard: [[0,0], [36,0], [36,24], [0,24]], seed: 5 });
const { near, far } = buildPoolTerrace(places, { turn: 0.15 });
```

**Gives back:** Places to furnish. **Shown by:** [bilkent/estates/club.js](../../examples/bilkent/estates/club.js).

## Pots, crates, brooms and lanterns at the doors of a street's houses

`placeThings` of `geometry/towns/quarter-things.js` ([Groups and places](place.md)). What stands in the streets of a quarter whose ground is the world's own: what a world puts there row by row, and lanterns on the walls of its houses, as the fittings and pieces `createCityQuarterView` draws. The sister of `planFittings`, which furnishes a plan of streets with kerbs. Worker-safe.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { placeThings } from 'roamwright/geometry/towns/quarter-things.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { items, pieces } = placeThings([{ kind: 'crate', x: 2, z: 1 }], { heightAt: groundAt, random: mulberry32(3) });
```

**Gives back:** The things as fittings, and the squares they are drawn by. **Shown by:** [bilkent/center/roadside.js](../../examples/bilkent/center/roadside.js).

## Printed banners clamped to a lamp post or a cylindrical antenna under its arms

`hangMastBanners` of `geometry/towns/mast-fittings.js` ([Parts](part.md)). Street furniture mounted on an existing pole. Two advertising sheets stretch between steel arms, each printed on both faces. A mobile antenna sits inside a round cover below the lights. Both return the space they take up above the pavement. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { hangMastBanners, fitMastAntenna } from 'roamwright/geometry/towns/mast-fittings.js';

const faces = new CityFaces(), post = { x: 0, y: 0, z: 0, ax: 1, az: 0, up: 10 };
const fair = { words: [{ text: 'FAIR', upward: true, at: 0.5, high: 0.3 }] };
hangMastBanners(faces, post, { left: fair, right: { ground: 0x255843 } });
fitMastAntenna(faces, { ...post, x: 30 });
```

**Gives back:** The pair's solid. **Shown by:** [bilkent/around/masts.js](../../examples/bilkent/around/masts.js).

## Reed walls and thatch for a hut

`reedWall` of `geometry/towns/reed-parts.js` ([Parts](part.md)). The parts of a hut of reeds: walls of bundled reeds bound with withies on a low bank of earth, and a roof of thatch in layers. Parts of a house as those of house-parts.js. Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { reedWall, thatchRoof } from 'roamwright/geometry/towns/reed-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const kit = houses.kitNew(); // the builders of the kit: `wood`, `wall`, `stone` and the others
const into = houses.site(kit, { x: 3, z: 1, seed: 8 });
const { eaves } = reedWall(into, { wide: 4, deep: 3.4, high: 2.3 });
thatchRoof(into, { at: eaves.at, fits: eaves, rise: 1.9 });
```

## Shops along my streets of which no two neighbours sell the same, with signs in my own words

`dealShops` of `geometry/towns/quarter-houses.js` ([Parts](part.md)). What the houses of a quarter owe each other, however it was planned: no two neighbours alike, and no two shops side by side that sell the same. Worker-safe.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { dealShops } from 'roamwright/geometry/towns/quarter-houses.js';
import { SQUARE_TRADES } from 'roamwright/geometry/towns/shop-trades.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { houses } = planQuarter({ seed: 7 });
dealShops(houses, mulberry32(5), { trades: SQUARE_TRADES, places: ['TIMES', 'GRAND'], apart: 26 }); // each house now has its `trades`, for `buildHouse`
```

**Shown by:** [times-square/towers.js](../../examples/times-square/towers.js).

## Stretches of roadside garden walls, fences and gates following the slope

`roadsideFences` of `geometry/towns/roadside-fences.js` ([Groups and places](place.md)). Iron fences along one side of a street, broken at junctions, with regular openings and optional stone gateposts.

```js
import { roadsideFences } from 'roamwright/geometry/towns/roadside-fences.js';
const streets = [{way: 1, line: [[0,0],[80,0]], width: 6}];
const fences = roadsideFences({streets,rows:[{way:1,side:'r',form:'yard'}],forms:{yard:{gate:12}}});
```

**Gives back:** Near and far face groups, their centres and collision shapes. **Shown by:** [bilkent/around/dogramaci.js](../../examples/bilkent/around/dogramaci.js), [bilkent/estates/walls.js](../../examples/bilkent/estates/walls.js).

## Tables and chairs of a cafe on a pavement, a terrace or a square

`tableSeats` of `geometry/towns/pavement-tables.js` ([Parts](part.md)). Tables and chairs set out on a pavement, in a square or on a terrace: round or square tables on one leg or four, with chairs of bent wood or slats, or with low stools, as many as are told, a few pushed back as people left them, glasses and plates on some. A set knows where one sits at it. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildTableSet, tableSeats } from 'roamwright/geometry/towns/pavement-tables.js';

const faces = new CityFaces();
buildTableSet(faces, { x: 0, y: 0, z: 0 }); // a round one with two bent-wood chairs, as before a café
buildTableSet(faces, { x: 3, y: 0, z: 0, form: 'square', size: 0.9, seats: 4, chair: 'slats', colour: 0x7c2f28 });
buildTableSet(faces, { x: 6, y: 0, z: 0, size: 0.55, height: 0.46, seats: 3, chair: 'stool', laid: 1 }); // low, with stools, for tea
const seats = tableSeats({ x: 0, y: 0, z: 0 }); // [{ x, y, z, yaw }, ...]
```

**Gives back:** One a chair. At a low stool one sits as on a step (`role: 'ground'`), the feet `perch` metres lower than the stool. **Shown by:** [bilkent/green/life.js](../../examples/bilkent/green/life.js), [istanbul-today/quay.js](../../examples/istanbul-today/quay.js).

## The ground opened where a trench runs down into it

`createTrench` of `geometry/towns/passage-path.js` ([Parts](part.md)). Shared centreline for a trench and the drift at its foot. Distances follow the graded bed, before laying down loose stones and sills.

```js
import { createTrench } from 'roamwright/geometry/towns/passage-path.js';

const half = 1.3;
const lowered = createTrench({ stations: [{ x: 0, z: 0, floor: 0, tilt: 0.08, half }, { x: 0, z: 10, floor: -1.2, tilt: 0.08, half }], sills: [] });
const height = lowered(0.4, 6, 0, {}); // of ground that lay at 0
```

**Gives back:** The ground's height with the trench cut into it, from the height it had.

## The ground, the bounds and the map of a quarter of a town of today

`quarterLand` of `geometry/towns/quarter-land.js` ([Groups and places](place.md)). The land under a quarter of a town of today, for a world: how high its streets lie, the bed of its river, how far a visitor gets, and what the world's map draws of it. The streets, the river and its banks are drawn by others; this only says where they are. Worker-safe.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterLand } from 'roamwright/geometry/towns/quarter-land.js';

const quarter = planQuarter({ seed: 7 }),
  land = quarterLand({ quarter, river: { wide: 120 } }); // the `land` of `createWorld`: `land: () => land`
land.groundAt(0, 60); // under water
```

**Gives back:** What `createWorld` takes for a land that others draw: `groundAt`, `seaLevel`, `size`, `bound`, `extent`, `roads`, and `map`, the streets and houses for the world's map; also `bounds` (`quarterBounds`). **Shown by:** [modern-town/world.js](../../examples/modern-town/world.js).

## The houses of an old quarter, no two alike, without telling each

`mixedTownHouse` of `geometry/towns/old-town-mix.js` ([Parts](part.md)). Which house stands on a plot of an old hill town, by chance: how many in a hundred are of stone and how many lean out over the street, how high they are, and out of which colours each has its walls, tiles, doors and posts. It gives the words `oldTownHouse` takes. Worker-safe.

```js
import { mixedTownHouse } from 'roamwright/geometry/towns/old-town-mix.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const chance = mulberry32(7);
const words = mixedTownHouse(chance, { share: { stone: 0.9 }, colours: { tiles: [0x6a5f58] } }); // a town of stone under dark tiles
// oldTownHouse(into, { wide: 7, deep: 8, ...words });
```

**Gives back:** What `oldTownHouse` takes besides its place and size. **Shown by:** [istanbul-1580/town.js](../../examples/istanbul-1580/town.js).

## The real houses of a town round a place, by their outlines, seen from there and from the air

`buildPlainHouse` of `geometry/towns/plain-house.js` ([Parts](part.md)). A house that is only looked at, from its outline and its storeys: every wall one face, whose windows the panes' shader divides (`frontKind`) and lights by night, on a blind foot; a flat roof behind a parapet with its plant, or a hipped one with eaves; and a door that is shut, under a canopy. A few dozen faces, so that a real town of a thousand can stand by the map's outlines. Solid from its foot to its roof. Worker-safe; `closedSquares` (closed-squares.js) takes such houses among its plans.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildPlainHouse } from 'roamwright/geometry/towns/plain-house.js';

const walls = new CityFaces(),
  panes = new CityFaces();
buildPlainHouse({ walls, panes }, { points: [[0, 0], [0, 12], [20, 12], [20, 0]], y: 0, storeys: 6 });
buildPlainHouse({ walls, panes }, { points: [[40, 0], [40, 9], [60, 9], [60, 0]], y: 0, storeys: 2, roof: { form: 'hipped', colour: 0xa85f45 }, door: true });
console.log(walls.faces, panes.faces);
```

**Gives back:** The house as a solid, for `addHouses`.

## The sails of a windmill, or the wheel of a watermill

`windTurned` of `geometry/towns/mill-parts.js` ([Parts](part.md)). What the wind and the water turn: the sails of a windmill, on a shaft that stands out of a roof or a wall, and the wheel of a watermill, on one that stands out over its stream. Parts of a house as any other (house-parts.js); a kind that says in `moves` that they turn has them turned by `createHouseMovers`. `MILLS` (mill-kinds.js) has mills made with them. Worker-safe.

```js
import { HOUSES } from 'roamwright/geometry/towns/house-kinds.js';
import { millSail, windTurned } from 'roamwright/geometry/towns/mill-parts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const sails = { part: millSail, on: 'roof.axle', long: 5 };
defineKind('house', 'towerMill', { title: 'Tower mill', recipe: { ...HOUSES.round.recipe, sails }, moves: { sails: windTurned() } });
```

**Gives back:** How far it has turned. **Shown by:** [small-world-mill.js](../../examples/small-world-mill.js).

## The wall round a round court or an arena, with bays and pilasters

`roundWall` of `geometry/towns/round-wall-parts.js` ([Parts](part.md)). The wall round a round court, a ring or an arena, bent to its circle: pieces of dressed stone with a plinth, courses that stand out from its face, a cornice, a coping and pilasters between its bays. Its joint is the court's middle, the middle of its arc is to the front, and each stretch between two gates is one of it, turned. It is built into a house's site (`houseKit.site`). Worker-safe.

```js
import { createHouseKit, createUnitShapes } from 'roamwright';
import { ironRing } from 'roamwright/geometry/shapes/chain-links.js';
import { roundWall } from 'roamwright/geometry/towns/round-wall-parts.js';

const houses = createHouseKit({ shapes: createUnitShapes() });
const into = houses.site(houses.kitNew(), { seed: 4 });
const { bays } = roundWall(into, { round: 20, arc: 5.6, turn: Math.PI, high: 6 }); // open to the front
for (const { at } of bays) ironRing(into, { at, up: 1.2, ahead: 0.1 }); // on its inner face, looking to the middle
```

## To know at once whether a place lies on a road, for grass, walls and houses that keep off

`indexRoads` of `geometry/towns/road-index.js` ([Parts](part.md)). A land's roads indexed in square cells, for what must keep off them (a meadow's tufts, field walls) and what stands back from them (a village's houses): built once for a land and kept while it stands.

```js
import { indexRoads } from 'roamwright/geometry/towns/road-index.js';

const onRoad = indexRoads([{ pts: [[-50, 0], [50, 0]], w: 6 }]);
const taken = onRoad(12, 4, 2); // within two metres of the road's edge
```

**Gives back:** Whether (x, z) lies within `clear` metres (up to 64) of an active road or clearing's edge.

## Walled fields with cattle and sheep round a town

`planPaddocks` of `geometry/towns/paddock-plan.js` ([Groups and places](place.md)). The paddocks round a walled town, as plain numbers: a grid of fields square to its walls, each walled in drystone where its ground is clear (off the roads, the water, the gates' tracks and the grounds outside them), with one field gate, and those not under the plough grazed by a herd. Nothing here touches a page: a world lays the walls (wall-cells.js) and the herds.

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { planPaddocks } from 'roamwright/geometry/towns/paddock-plan.js';
import { townFrame } from 'roamwright/geometry/towns/town-frame.js';
import { createHash, mulberry32 } from 'roamwright/math/numbers/random.js';

const plan = { yaw: 0, half: 100, depth: 200, gates: [] };
const spec = { from: 20, to: 120, field: [50, 40], herds: 0.6, beasts: [{ build: 'cow', share: 1, herd: [3, 7], size: [0.9, 1.1], coats: [0x6b4a30, 0x2e2620] }] };
const { walls, herds } = planPaddocks(spec, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }), {
  ...{ clear: () => true, dry: () => true, ploughed: x => x > 150, ground: groundAt, hash: createHash(3), random: mulberry32(3) },
});
```

**Gives back:** `walls` its lengths of wall; `fields` how many fields there are; `herds` by build, each a pen for `penFlocks` (motion/herds/pen-flocks.js) (`{ x, y, z, animals }`, an animal `[x, y, z, yaw, size, coat, grazing]`), with `room` to each animal for its collider.

## Walls along both sides of a river through a town

`riverWalls` of `geometry/towns/river-walls.js` ([Parts](part.md)). Where a river's walls stand: the feet of the two walls of a river laid out by `createLandWaters`, either side of its line, for a world to stand a rock face on each where its terrain's cells are too coarse for a sheer face (a gorge).

```js
import { riverWalls } from 'roamwright/geometry/towns/river-walls.js';

const [left, right] = riverWalls({ line: [[0, -100], [10, 0], [0, 100]], mouthT: 1 }, 14);
```

**Gives back:** The two walls' feet.

## Washing, a solar water heater, a table under a cloth and pots of plants on a flat roof

`washingLine` of `geometry/towns/roof-life.js` ([Parts](part.md)). What people keep on a flat roof they live under: a line of washing between two posts, the sun's own boiler with its tank and panels, a table with chairs under a cloth, pots of plants, and the patches where its covering was mended. Each stands round the origin of a frame on the roof; `buildRoofThing` (city-roof-things.js) takes them by name, and a style's `onRoof` says how often a house has each. Worker-safe.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildHouse } from 'roamwright/geometry/towns/city-building.js';
import { LEVEL } from 'roamwright/geometry/towns/city-window.js';
import { washingLine } from 'roamwright/geometry/towns/roof-life.js';

const footprint = [[0, 0], [14, 0], [14, -16], [0, -16]],
  lived = { like: 'slab', onRoof: [['washing', 2], ['sunBoiler', 1], ['seats', 1], ['pots', 1]] },
  bare = { like: 'slab' };
const [full, empty] = [lived, bare].map(style => buildHouse({ footprint, height: 15, seed: 3, age: 50, style }));
console.log(full.walls.position.length > empty.walls.position.length); // true

// or one by itself, in a yard
const walls = new CityFaces().place({ x: 0, y: 0, z: 5, ax: 1, az: 0, nx: 0, nz: 1 });
washingLine({ walls, dress: { seed: 1 }, level: LEVEL.near }, 0.6);
```

## Worker jobs for houses, walls, garden beds and trees of a mapped quarter

`mappedQuarterJobs` of `geometry/towns/mapped-quarter-jobs.js` ([Groups and places](place.md)). Build a mapped neighbourhood in independent worker jobs. A distant view can order just the houses and trees, leaving the walls and beds until the visitor comes closer.

```js
import { mappedQuarterJobs } from 'roamwright/geometry/towns/mapped-quarter-jobs.js';
const jobs = mappedQuarterJobs({
  plan: () => ({ houses: [{ outline: [[0,0],[18,0],[18,10],[0,10]] }] }),
  grounds: () => ({ wire: [{ line: [[0,12],[18,12]] }] }),
});
const { meshes } = jobs.walls();
```

**Gives back:** Jobs for `attachWorker`, one for each supplied recipe. **Shown by:** [bilkent/estates/work.js](../../examples/bilkent/estates/work.js).

## Inner parts that several share

- `geometry/towns/roof-room.js`: Where on a flat roof something may stand: off its edges, on a roof of any outline.
