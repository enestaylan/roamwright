---
title: geometry/maps
---

# geometry/maps

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/maps/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A real old town of stone and tiled houses, from its map

`createOldHouses` of `geometry/maps/map-old-houses.js` ([Groups and places](place.md)). The building maker for an old town: a building of a map (`planMapBuildings`) as specs of the house kit, a spec to each block of its plan, and those specs stood in a settlement, plain from afar and built in detail near by.

```js
import { planMapBuildings } from 'roamwright/geometry/maps/map-buildings.js';
import { mendMapData } from 'roamwright/geometry/maps/map-check.js';
import { createMapGround } from 'roamwright/geometry/maps/map-ground.js';
import { OLD_TOWN_LOOK, createOldHouses } from 'roamwright/geometry/maps/map-old-houses.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const heights = { values: new Float32Array(256).fill(4), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 },
  footprints = [{ outline: [[0, 0], [12, 0], [12, 9], [0, 9]], height: 8 }];
const { data } = mendMapData({ heights, footprints, streets: [{ kind: 'main', line: [[-60, -6], [60, -6]] }] });
const place = createMapGround({ data, noise: createNoise(2) });
const [house] = planMapBuildings({ footprints: data.footprints, place });
const specs = createOldHouses(OLD_TOWN_LOOK)(house, place); // for the house kit
```

**Gives back:** Gives a building's specs for the house kit (`genHouse` of `createHouseKit`): plain numbers and names, so a worker can build them. The greatest block carries the building's height, its wings stand lower; a church has a tower over its door.

**In `OLD_TOWN_LOOK`:** `walls`, `stone`, `roofs`, `hip`, `chimney`, `steep`, `house`, `hall`.

## A real place from its map: heights, shores, streets, house plans

`openMapPlace` of `geometry/maps/map-place.js` ([Groups and places](place.md)). A place made from map data, on the page: its ground, the country past it, and what stands in it, a tile at a time. Workers lay the place out and work the ground, the houses and the woods out of it (`mapPlaceJobs`), so that a district of several kilometres a side comes to stand while the page goes on drawing; the page keeps the ground's sheet and asks for the rest as it is wanted.

```js
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';

// a slope down to the sea, a height every 40 m, and one street
const heights = { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 };
const streets = [{ kind: 'main', line: [[-300, -40], [0, 20], [300, 0]] }];
const place = await openMapPlace({ data: { heights, streets }, seed: 7 }); // with `pool`, the work is done by workers
place.faults; // what in the map cannot be so, each in words
```

**Gives back:** The place, its ground baked. **Shown by:** [from-map.js](../../examples/from-map.js).

**Made of:**

- `geometry/maps/map-infill.js`: Houses where a map has streets and no plans: open map data often knows every lane of a place and half its houses.
- `geometry/maps/map-land.js`: The ground of a real place as a land that can be baked, drawn, walked on and mapped: `createMapGround` read once into a sheet of heights and colours (`createLand`).
- `geometry/maps/map-place-jobs.js`: The long work of a place made from map data, as jobs for a worker.

## A view clear of low branches when arriving in a wood

`treeStems` of `geometry/maps/map-woods.js` ([Groups and places](place.md)). Trees where a map has open ground: woods that thicken and thin out, and a tree here and there between them, never in a street, in the water or in a house. Open map data knows a wood, if at all, as an outline; where each tree stands is made up here, a square of the place at a time, so that workers can share the work and a square asked for alone is the same as in its row. Worker-safe.

```js
import { clearOfSigns, treeClearance, treeRows, treeStems } from 'roamwright/geometry/maps/map-woods.js';

treeStems([0, 2, 8, 1, 0.4], { r: 3 }); // [{ x: 0, z: 8, r: 3 }] for standWoodsAmong's things
clearOfSigns([0, 2, 8, 1, 0.4], [{ x: 2, z: 8, ax: 1, az: 0 }]); // empty: its leaves would grow through the plate
const isFree = treeClearance([0, 2, 8, 1, 0.4], { reachOf: () => 4 });
isFree(3, 8, 2.6, 0); // false: the trunk is clear but the eye is in the leaves
const line = [[0, 0], [0, -50], [20, -80]];
treeRows([{ line, aside: 6, apart: 5, kinds: ['ash', 'poplar'] }]); // on the right, round the bend
```

**Gives back:** Circles for the `things` list of `standWoodsAmong`. **Shown by:** [bilkent/center/hill-trees.js](../../examples/bilkent/center/hill-trees.js), [bilkent/center/planting.js](../../examples/bilkent/center/planting.js).

## Cars on the roads of a real map, one-way carriageways and scraps of road among them

`planRoads` of `geometry/maps/road-plan.js` ([Groups and places](place.md)). The roads of a real map as a plan that is driven on: where they meet, which carriageway goes which way, how many lanes each has, and the places at which one slows: bends, humps and crossings. `streetLanes` (motion/towns/street-lanes.js) makes the lanes of it, as of the plan of an invented town. A map breaks a road wherever anything changes and joins two carriageways by scraps of a few metres: here the pieces of a road are one again, and what lies within a few metres is one junction. Worker-safe.

```js
import { planRoads } from 'roamwright/geometry/maps/road-plan.js';
import { streetLanes } from 'roamwright/motion/towns/street-lanes.js';

const roads = [
  { line: [[0, -200], [0, 0]], width: 7, isOneWay: true, pace: 11, rank: 3 }, // the carriageway south,
  { line: [[0, 0], [0, 200]], width: 7, isOneWay: true, pace: 11, rank: 3 }, // which the map has in two
  { line: [[-150, 0], [0, 0]], width: 6 }, // a side road, both ways
];
const plan = planRoads({ roads, slows: [{ x: 0, z: 90, pace: 5 }], leadsOn: ([x, z]) => Math.abs(z) > 190 || x < -140 }),
  net = streetLanes(plan, { through: true }); // for `createStreetTraffic`
plan.nodes.length; // 4: one junction and three ends
```

**Gives back:** For `streetLanes`; each of `legs` with its `slows`, `{ from, to, pace }` in metres along it, and in `lines` the light at either end, `{ s, light }`, or null. **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js).

## Every building of a real town's map with its height, its front and the blocks it is made of

`planMapBuildings` of `geometry/maps/map-buildings.js` ([Groups and places](place.md)). The buildings of a map, made ready for whatever builds them. A map knows a building as an outline and, with luck, a height; a building maker needs to know which way it faces, what blocks it is made of, where its floor lies on a slope, and which of its walls a neighbour covers. `works that out of the plans, the streets and the ground, and makes up from a seed what the data leaves out. {@link raiseMapBuildings` hands each building to the maker the world chooses for it.

```js
import { planMapBuildings } from 'roamwright/geometry/maps/map-buildings.js';
import { mendMapData } from 'roamwright/geometry/maps/map-check.js';
import { createMapGround } from 'roamwright/geometry/maps/map-ground.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const heights = { values: new Float32Array(256).fill(4), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 },
  footprints = [{ outline: [[0, 0], [12, 0], [12, 9], [0, 9]], height: 8 }];
const { data } = mendMapData({ heights, footprints, streets: [{ kind: 'main', line: [[-60, -6], [60, -6]] }] });
const place = createMapGround({ data, noise: createNoise(2) });
const [house] = planMapBuildings({ footprints: data.footprints, place }); // its front, its storeys and its blocks
```

**Gives back:** One for each footprint, in their order.

## Smooth ground out of a coarse grid of measured heights

`createRasterGround` of `geometry/maps/map-heights.js` ([Groups and places](place.md)). The ground of a real place from a grid of measured heights: what a survey, a satellite or somebody with a pencil gives, a height every ten to a hundred metres.

```js
import { createRasterGround } from 'roamwright/geometry/maps/map-heights.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const values = Float32Array.from({ length: 16 }, (_, i) => 2 + (i % 4)); // metres over the sea, a point every 30 m
const ground = createRasterGround({ x0: 0, z0: 0, spacing: 30, columns: 4, rows: 4, values }, { noise: createNoise(3) });
```

**Gives back:** `heightAt`: metres, relief and all; `plainAt`: without the made-up relief; `roughAt`: how many metres the measured points depart from a smooth ground there. Past the grid's edge the measured ground goes on as it was at the edge, with relief still made up on it. **Shown by:** [bilkent/levels.js](../../examples/bilkent/levels.js), [galata-ground/ground.js](../../examples/galata-ground/ground.js).

## Streets, rivers and houses out of a GeoJSON file of a real place

`readMapLine` of `geometry/maps/map-features.js` ([Groups and places](place.md)). Open map data as the plain lists the makers take. Such data comes as features (GeoJSON is the usual form): a shape in degrees or metres with a few words about it. `readMapFeatures` sorts them into shores, rivers, lakes, streets, houses, trees and quays and leaves what it does not know. The world loads the file; nothing is fetched here.

```js
import { readMapFeatures, readMapLine } from 'roamwright/geometry/maps/map-features.js';

const street = { type: 'LineString', coordinates: [[0, 0], [40, 12]] };
const { data, unread } = readMapFeatures({ features: [{ geometry: street, properties: { highway: 'residential' } }] });
const river = readMapLine('0,0 30,12 80,20'); // a line written short, for a smaller file
```

**Gives back:** The points. **Shown by:** [bilkent/ankuva/park.js](../../examples/bilkent/ankuva/park.js), [bilkent/around/boulevard.js](../../examples/bilkent/around/boulevard.js).

## Terraces, banks and cuttings that a coarse height file has smoothed away

`holdHeights` of `geometry/maps/held-heights.js` ([Parts](part.md)). The land of a height file held to what is known better: levels measured at single spots or along lines, as those of a terrace, a road or a car park that a file with a height every thirty metres has smoothed away. The land goes exactly through each of them, and back to the file's own heights away from them. Worker-safe.

```js
import { holdHeights } from 'roamwright/geometry/maps/held-heights.js';

const heightAt = holdHeights((x, z) => 0.1 * x, [{ line: [[20, -30], [20, 30]], y: [-4, -3] }, { x: 60, z: 0, y: 6 }], { reach: 25 }); // prettier-ignore
console.log(heightAt(20, -30), heightAt(60, 0), heightAt(-40, 0)); // -4, 6 and the file's own -4
```

**Gives back:** The land's height, metres. **Shown by:** [bilkent/levels.js](../../examples/bilkent/levels.js).

## The faults of a real place's map data found and put right

`mendMapData` of `geometry/maps/map-check.js` ([Groups and places](place.md)). Map data looked over before anything is built of it. Every place has its faults: a river drawn uphill, a house in the water, a wall that crosses itself. `mendMapData` puts right what can be put right without guessing, leaves out what cannot, and tells both, so that the data's keeper can mend it at the source.

```js
import { mendMapData } from 'roamwright/geometry/maps/map-check.js';

const heights = { x0: 0, z0: 0, spacing: 30, columns: 4, rows: 4, values: new Float32Array(16).fill(3) },
  streets = [{ line: [[10, 10], [70, 60]], width: 6 }];
const { data, faults } = mendMapData({ heights, streets });
console.log(data.streets.length, 'streets,', faults.length, 'faults');
```

**Gives back:** The data to build from (every list there, every outline closed and free of crossings, `shores` turned into `coast`, each river with its width and its line running down to its mouth), and each fault in the order it was found. An empty list means sound data. **Shown by:** [galata-ground/ground.js](../../examples/galata-ground/ground.js).

**Made of:**

- `geometry/maps/map-outlines.js`: The lines and outlines of map data, made fit to build on.

## The ground of a real place, with its coast, rivers, streets and quays cut into it

`createMapGround` of `geometry/maps/map-ground.js` ([Groups and places](place.md)). The ground of a real place: its measured heights with its coast, rivers, lakes, streets and quays laid into them, each by the maker the engine has for it (`createCoast` for the sea's shore and the lakes', `createLandWaters` for the rivers). A raster with a point every thirty metres knows nothing of a river eight metres wide or a beach; the lines of the map do, and here the two are brought to agree.

```js
import { mendMapData } from 'roamwright/geometry/maps/map-check.js';
import { createMapGround } from 'roamwright/geometry/maps/map-ground.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';

const heights = { x0: 0, z0: 0, spacing: 30, columns: 6, rows: 6, values: new Float32Array(36).fill(4) },
  { data } = mendMapData({ heights, streets: [{ line: [[10, 20], [130, 90]], width: 6 }] });
const ground = createMapGround({ data, noise: createNoise(3) });
```

**Shown by:** [galata-ground/ground.js](../../examples/galata-ground/ground.js).

## The hills and valleys round a real place, out to the horizon, from few numbers

`nestedHeights` of `geometry/maps/nested-heights.js` ([Groups and places](place.md)). The height of a wide land from several grids of measured heights, fine in the middle and coarser round it: at the edge of each it goes over, unseen, into the next.

```js
import { nestedHeights } from 'roamwright/geometry/maps/nested-heights.js';

const square = (side, step) => ({ columns: side, rows: side, x0: (-step * (side - 1)) / 2, z0: (-step * (side - 1)) / 2, spacing: step, values: new Float32Array(side * side) });
const { heightAt } = nestedHeights([square(21, 50), square(41, 400)]);
heightAt(5200, -300);
```

**Gives back:** Metres; past the last grid the land goes on as at its edge. `reach` is how far that lies from the origin. **Shown by:** [bilkent/around/country.js](../../examples/bilkent/around/country.js).

## The stone quays of a place from its map, and the water of its rivers

`buildMapQuays` of `geometry/maps/map-works.js` ([Groups and places](place.md)). What stands and lies along the lines of a map besides its houses: the water of its rivers, and its stone quays. A lake's water is `waterShape` (rendering/water/water-shape.js) of its outline.

```js
import { buildMapQuays } from 'roamwright/geometry/maps/map-works.js';

const quays = [{ line: [[-40, 0], [40, 0]], height: 1.8 }]; // the land lies on the left along the line
const bollards = buildMapQuays(into, quays, { sea: 0 }); // into a geometry builder
bollards[0]; // where the first stands, and the turn that looks out over the water
```

**Gives back:** Where each bollard stands, and the turn that looks out over the water: for lamps, boats and cranes. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## Inner parts that several share

- `geometry/maps/map-streets.js`: The street lines of a map as streets the ground, the houses and the road makers can use: each with its width, a fine line of points, and a level of its own that runs smoothly over the ground's small bumps, as a way that carts use does.
