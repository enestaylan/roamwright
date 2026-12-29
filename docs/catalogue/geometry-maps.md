---
title: geometry/maps
---

# geometry/maps

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/maps/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

**Gives back:** For `streetLanes`; each of `legs` with its `slows`, `{ from, to, pace }` in metres along it. **Shown by:** [bilkent/life/roads.js](../../examples/bilkent/life/roads.js).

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

**Gives back:** The points. **Shown by:** [bilkent/bodies.js](../../examples/bilkent/bodies.js), [bilkent/country.js](../../examples/bilkent/country.js).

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

## The stone quays of a place from its map, and the water of its rivers

`buildMapQuays` of `geometry/maps/map-works.js` ([Groups and places](place.md)). What stands and lies along the lines of a map besides its houses: the water of its rivers, and its stone quays. A lake's water is `waterShape` (rendering/water/water-shape.js) of its outline.

```js
import { buildMapQuays } from 'roamwright/geometry/maps/map-works.js';

const quays = [{ line: [[-40, 0], [40, 0]], height: 1.8 }]; // the land lies on the left along the line
const bollards = buildMapQuays(into, quays, { sea: 0 }); // into a geometry builder
bollards[0]; // where the first stands, and the turn that looks out over the water
```

**Gives back:** Where each bollard stands, and the turn that looks out over the water: for lamps, boats and cranes. **Shown by:** [from-map-town.js](../../examples/from-map-town.js).

## Public, without an example yet

- `geometry/maps/map-buildings.js`: The buildings of a map, made ready for whatever builds them.
- `geometry/maps/map-old-houses.js`: The building maker for an old town: a building of a map (`planMapBuildings`) as specs of the house kit, a spec to each block of its plan, and those specs stood in a settlement, plain from afar and built in detail near by.
- `geometry/maps/map-woods.js`: Trees where a map has open ground: woods that thicken and thin out, and a tree here and there between them, never in a street, in the water or in a house.

## Inner parts that several share

- `geometry/maps/map-streets.js`: The street lines of a map as streets the ground, the houses and the road makers can use: each with its width, a fine line of points, and a level of its own that runs smoothly over the ground's small bumps, as a way that carts use does.
