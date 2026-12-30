---
title: From map data to a world
---

# From map data to a world

You have the numbers of a place: a grid of heights, where its shore runs, its river, its streets, the plans of its houses. This page tells how to hand them to the engine and get ground, water, streets and a town standing. [The map page](https://enestaylan.github.io/roamwright/examples/from-map.html) shows it done, with the map beside the world made of it.

The engine reads no files and fetches nothing. You bring plain numbers, from wherever you have them; it makes the place, fills in what they leave out, and tells you what is wrong with them.

## The way through

```text
your numbers -> readMapFeatures -> mendMapData -> createMapLand -> ground, shore, river, streets
 (degrees or                       (says what is      |
  metres)                           wrong with them)  +-> planMapBuildings -> raiseMapBuildings -> houses
```

Each step hands plain data to the next. Start at whichever step your data is ready for.

## What you may give

Everything is in metres, x to the east, z to the **south**, heights over the sea. Leave out what you do not have; only the heights are needed.

| Part         | What it is                                                                        | What is made up when it is missing                                                                   |
| ------------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `heights`    | `{ values, columns, rows, x0, z0, spacing, missing }`, the first row in the north | Finer relief between the points, never moving a point itself; single gaps                            |
| `coast`      | Closed outlines of land                                                           | Without a coast or shores the place has no sea                                                       |
| `shores`     | Open shore lines with the land on their left; they are joined and closed          |                                                                                                      |
| `rivers`     | `{ line, width, depth }` from the source down                                     | Width, depth, and the level of the water all along                                                   |
| `lakes`      | `{ outline, level, depth }`                                                       | The level, from the ground at the shore, the depth, and the small coves between the outline's points |
| `streets`    | `{ line, kind, width }`                                                           | The width, by the kind; a bridge where one crosses a river, high enough for its water (`mapBridges`) |
| `footprints` | `{ outline, holes, height, storeys, kind }`                                       | Height and storeys, from the size of the house and its neighbours; whole houses, if you ask          |
| `quays`      | `{ line, height }` with the land on their left                                    |                                                                                                      |
| `spots`      | `{ x, z, height, reach }`: single measured heights, as a map prints them          | Nothing; they hold a level square or the head of a stair that the grid is too wide to show           |
| `trees`      | `{ x, z, height }`                                                                | Woods, on ground that is free (`mapTrees`; `woods: null` for none)                                   |

A long line may be written short in a data file, as `'0,12 40,-3 55,-8'`: {@link geometry/maps/map-features!readMapLine readMapLine} reads it. [`examples/galata-ground/`](https://github.com/enestaylan/roamwright/tree/main/examples/galata-ground) is a real hill town so written, with its notices, for any world that stands there.

What is made up comes from a seed: the same data and the same seed make the same place.

## From places on the globe to metres

{@link math/plane/map-projection!createMapProjection createMapProjection} lays a flat map about a point you choose, and takes you back. {@link geometry/maps/map-features!readMapFeatures readMapFeatures} reads a list of features as GeoJSON writes them, in degrees, and sorts them into the parts above by the words they carry. {@link geometry/maps/map-heights!rasterFromDegrees rasterFromDegrees} turns a grid of heights in degrees into one in metres.

```js
import { createMapProjection } from 'roamwright/math/plane/map-projection.js';
import { readMapFeatures } from 'roamwright/geometry/maps/map-features.js';

const projection = createMapProjection({ longitude: -12.5, latitude: 41.2 });
const [x, z] = projection.toWorld(-12.498, 41.203); // about 168 m east and 333 m north of the middle

const street = {
  type: 'Feature',
  properties: { highway: 'residential', name: 'Rope Lane' },
  geometry: {
    type: 'LineString',
    coordinates: [
      [-12.5, 41.2],
      [-12.498, 41.203],
    ],
  },
};
const { data, unread } = readMapFeatures({ type: 'FeatureCollection', features: [street] }, { projection });
console.log(data.streets.length, unread.length, Math.round(x), Math.round(z));
```

A flat map of a round earth is always a little wrong. The comment of `math/plane/map-projection.js` has a table of how much at which distance from the middle.

## What is wrong with your data

Real data has holes in it. {@link geometry/maps/map-check!mendMapData mendMapData} looks it over and gives back data that the makers can use, with a list of faults. A fault says which part and which entry it is about, where it lies, whether it was mended, and in a sentence what was done. It mends only where one answer is safe: a missing height among measured ones is filled, a river that runs uphill is held level. A house that stands in the river, or an outline that crosses itself so that nobody can say what was meant, is left out and told. A house that stands across a street is told and kept, for some streets do run through a gate. Your own data is never changed.

Print the list while you work. An empty town is more often a fault in the data than in your page.

## A whole page

A grid of heights, one shore and two streets, and houses made up along them. `openMapPlace` does every step above and gives back a place; three functions draw it.

```js
import * as THREE from 'three';
import { createRenderContext } from 'roamwright';
import { openMapPlace } from 'roamwright/geometry/maps/map-place.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
import { drawPlaceGround } from 'roamwright/rendering/land/place-ground.js';
import { standPlaceTown } from 'roamwright/rendering/towns/place-town.js';

const { renderer, scene, worldGroup, camera } = createRenderContext(document.querySelector('canvas'));
camera.position.set(80, 60, 260);
camera.lookAt(0, 10, 40);

// Your numbers: here a slope down to the sea, a height every 40 m.
const data = {
  heights: { values: Array.from({ length: 256 }, (_, k) => 30 - 2.2 * Math.floor(k / 16)), columns: 16, rows: 16, x0: -300, z0: -300, spacing: 40 },
  shores: [
    [
      [-300, 210],
      [-120, 190],
      [90, 205],
      [300, 180],
    ],
  ],
  streets: [
    {
      kind: 'main',
      line: [
        [-300, -40],
        [0, 20],
        [300, 0],
      ],
    },
    {
      kind: 'lane',
      line: [
        [0, 20],
        [15, 150],
      ],
    },
  ],
};
const place = await openMapPlace({ data, quarters: [{ x: 0, z: 40, r: 200, houses: 40 }], seed: 7 });
for (const fault of place.faults) console.warn(fault.text);

const PieceBatch = createPieceBatch({ renderer, camera }),
  ground = drawPlaceGround(place, { parent: worldGroup, camera, PieceBatch }),
  town = standPlaceTown(place, { parent: worldGroup, camera, stream: { PieceBatch } });
scene.add(new THREE.HemisphereLight(0xe3eef8, 0x6c6750, 2));
await Promise.all([ground.ready, town.ready]);

function draw(milliseconds) {
  ground.update(milliseconds / 1000);
  town.update();
  renderer.render(scene, camera);
}
draw(0); // and from here on renderer.setAnimationLoop(draw)
```

The example page adds woods (`standPlaceTrees`), bridges, quays, boats, lamps and dusk: [`from-map.js`](https://github.com/enestaylan/roamwright/blob/main/examples/from-map.js) and [`from-map-town.js`](https://github.com/enestaylan/roamwright/blob/main/examples/from-map-town.js). To build a part your own way, take the numbers from `place` (its `streets`, `bridges`, `rivers`, `housesOf(tile)`) or call the steps one by one as the table above has them.

A wood that nobody sees from the door need not hold the door shut. Give the place a function `later` that orders its trees (five numbers each, as `treesOf` gives them): it is called when the others stand, `ready` does not wait for it, and `farther` tells when those trees stand too.

## Which maker builds which house

`makerOf` is asked for every building and answers with the name of a maker, or `null` for a place you fill by hand. A maker is any function of a building and its ground. The building tells it everything it needs: its outline, the rectangles its plan is made of, each turned to its street, which walls a neighbour covers and how high, its storeys, its floor over the slope and how deep its foundation goes. So old houses and houses of today can stand in one street, each by its own maker:

```text
makers: { old: createOldHouses(), today: myTowerMaker },
makerOf: building => (building.storeys > 6 ? 'today' : 'old'),
```

## A quarter of today, house by house

Where the houses stand wall to wall and people walk among them, `planMappedQuarter` plans each on its own outline: which sides face a street and how it falls along them, what stands against the others, on which floor each shop stands, and what the map does not tell from the ways of building you name. `createCityQuarterView` draws it, near and far, and `createLaidLand` the paving under it.

```js
import { planMappedQuarter } from 'roamwright/geometry/towns/mapped-quarter.js';
import { createCityQuarterView } from 'roamwright/rendering/towns/city-quarter-view.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';

const quarter = planMappedQuarter({
  houses: [
    { outline: [[0, 0], [12, 0], [12, -14], [0, -14]], storeys: 5, style: 'apartment' }, // prettier-ignore
    { outline: [[12, 0], [20, 0], [20, -14], [12, -14]], style: { like: 'apartment', roof: 'hip', storeys: [3, 3] } }, // prettier-ignore
    { outline: [[20, 0], [31, 0], [31, -14], [20, -14]] }, // prettier-ignore
  ],
  streets: [{ line: [[-20, 5], [50, 5]], width: 8 }], // prettier-ignore
  heightAt: (x, z) => -0.06 * x,
  things: [{ kind: 'tables', x: 6, z: 3, seats: 4 }, { kind: 'parasol', x: 6, z: 4 }, { kind: 'cart', x: 16, z: 6, form: 'rings' }], // prettier-ignore
  lanterns: { every: 12 },
  trees: [{ x: 26, z: 4 }],
  defaults: { kinds: [{ weight: 3, use: 'home', style: 'apartment', ages: [90, 140], storeys: [4, 6] }, { weight: 1, use: 'office', style: 'infill', ages: [5, 30], storeys: [5, 7] }] }, // prettier-ignore
  seed: 7,
});
const uniforms = cityUniforms();
const view = createCityQuarterView({
  Batch: createPieceBatch({ renderer, camera }),
  ...{ group: scene, quarter, uniforms, glassUniforms: cityGlassUniforms(uniforms, null) },
});
view.update(camera.position); // each frame
```

`things` are what stands in its streets, each a kind of `street-fittings.js` at a place of yours, on the ground there; `lanterns` hang on its walls, one every so many metres; `createStreetTrees` draws its `fittings.trees`, and `lightStreets` lets its lamps and windows shine on the streets by night. `trade` gives the shops their words, in any language, and the old painted signs on bare walls take them too. [`examples/istanbul-today/`](https://github.com/enestaylan/roamwright/tree/main/examples/istanbul-today) is a whole quarter made this way.

For a junction with separate carriageways, pass `createSignals` a plan of `nodes` with `x`, `z` and `phases`. Each phase gives the `ends` that move together as pairs of street number and end (0 or 1), and `green` in seconds. Use the same clock for drivers, walkers and [the signal lamps](../rendering/light/signal-lamps.js). Fit the same posts with `buildFitting`. A signal takes `coat` for the pole, `housing` for the heads, `up` for the post height and `button` for the colour of a push button. Use `figures: true` for pedestrian symbols and `only: 'walk'` or `only: 'drive'` for a post with just that head.

At the nose of an island, `kind: 'islandSign'` points right above hazard stripes. Use `fork: true` where drivers may also continue straight. A `lightMast` carries a ring of `heads` floodlights at height `up` with `reach` from the pole to each lamp, both in metres.

## Bigger places, and time

Give `openMapPlace` a pool and workers do the long work: each lays the place out once, and then they bake the ground by rows and answer for one tile of houses or trees at a time, the nearest first. The worker is one line:

```text
// worker.js
import { mapPlaceJobs } from 'roamwright/geometry/maps/map-place-jobs.js';
import { attachWorker } from 'roamwright/runtime/workers/worker.js';
attachWorker({ port: self, jobs: mapPlaceJobs() });

// your page
const pool = createPool({ createWorker: () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) });
const place = await openMapPlace({ data, seed, pool, yieldFrame: nextFrame });
```

What stands far off is drawn simply: the ground in coarser chunks, a tile of houses as one mesh, then as plain houses with painted windows, and in detail near by; trees as pictures of themselves. `PLACE_TOWN_REACH` and `PLACE_TREE_REACH` say from where. In a thick wood, where each tree hides the next, a tree is whole less far off (`most`, not on Ultra). Give `standPlaceTrees` the light, `sun: () => sky.sun`: only the trees that stand in its shadow map are then drawn into it.

A made-up place of 10 km², with a height every 30 m, a coast, two rivers, 34 streets and 4,000 houses, took this long on one core of an M1 Max that was busy with other work (the middle of 7 runs):

| Step                                                       | Time   |
| ---------------------------------------------------------- | ------ |
| Look the data over and lay out the land (once to a worker) | 0.15 s |
| Bake 410,000 points of ground, one every 5 m               | 0.37 s |
| Work out rivers, streets, bridges and the houses' fronts   | 0.09 s |
| The country past the map's edge                            | 0.07 s |
| Where every tree stands                                    | 0.16 s |

The example's district is 25 km², with 3,900 houses and 48,000 trees: [`from-map.html?place=district`](https://enestaylan.github.io/roamwright/examples/from-map.html?place=district).

One sheet of ground holds the whole place, and a pool holds one place at a time. That is enough for some tens of square kilometres. Loading ground ahead of a traveller, and letting go of what lies behind, is not there yet.

## The country round it

A place of a kilometre stands in a country that goes on. That country is seen and never walked, so it is told and built otherwise: coarse heights, outlines of what covers the land, roads as lines, and each house by its middle, its sides and its storeys. For a city of 60,000 houses out to 13 km that is 260 KB of text (`packLines`), which only the workers read.

```text
// worker.js: among its jobs
...farCountryJobs(() => ({
  hole: { x0: -640, z0: -640, x1: 640, z1: 640 }, // where your own land lies
  reach: 12800,
  heightAt: nestedHeights([fine, wide]).heightAt,
  covers: { wood, homes, farm, water }, // outlines, metres
  roads: [{ width: 22, lamps: 42, lines }],
  houses: { boxes, outlines, squares, marks }, // `marks`: the towers and great mosques of the skyline, by their own shape
  crests, // the mountains behind it all
}))

// your page
const country = createFarCountry({ parent: world.worldGroup, workers: world.workers, uniforms, renderer, camera, trees: { conifers: ['blackPine'], leafy: ['ash'] } });
world.followLevel({ houses: true }, country.setLevel); // a slow device lets go of the farthest first
```

- **It comes after the first picture**, out of the haze, so nobody waits for it.
- **Tell the sky how far one sees** (`sky: { sees: 13000 }`), let the haze close behind the last hill (`land: { rim }`) and set the lens far enough (`context: { far }`).
- **Both lands meet** where `heightAt` gives your own land's height at the hole's edge, and in `colour`, the colour your land has there.
- **Nobody runs against its border**: with `land: { bound: 470, softBorder: 45 }` whoever goes on out grows slower and stands, walking or flying. Where the place is no square, `border: borderBeside({ lines, outlines, reach: 100 })` holds them a hundred metres beside its ways and places.

The parts serve alone too: `ringLand` and `paintedLand` for a wide land in one draw, `buildFarHouses` and `createFarHouses` for quarters, `planFarWoods` with `createFarTrees` (pictures of grown trees, from a few hundred metres) and `createFarCrowns` (plain crowns, farther off) for woods, and `raiseFarBody` with `mosqueParts` and `domeOf` for a landmark.

## Whose data it is

Open map data is free to use, not free of terms. The engine cannot know where your numbers came from, so the notes are yours to keep:

- **Say where it came from, where people see it.** OpenStreetMap's data is under the Open Database License. It asks you to credit OpenStreetMap and its contributors and to make the licence clear; a link to [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright) does that. For games and simulations its [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) name the opening screen, the view, the credits or the menu as places for it. A world's map tells it at its foot: `map: { credits: [{ text: 'Map data © OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright' }] }`.
- **Mended data may have to be shared.** If you alter or add to OpenStreetMap's data and pass the _data_ on, it stays under the same licence. A page that sends the outlines to its visitors passes data on. What `mendMapData` gives back is altered data.
- **Heights have their own owners.** Each source has its own notice, often word for word. The Copernicus elevation model, for one, asks for a set sentence, and another where you changed the data: copy both from [its licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf).
- **Keep a note beside the data:** the source, the day you took it, the licence, and what you changed. Two sources mean two notes, and their terms must agree with each other.

This is a reminder and not legal advice. Read the terms of the data you use.
