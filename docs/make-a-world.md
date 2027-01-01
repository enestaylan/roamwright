---
title: Make a world
---

# Make a world

From an empty folder to a small place that is walked and flown through: a green valley, a street of ten houses, twenty people about their day, a sky with day, night and weather, a map, a search and a title page. A world is a thin wrapper around the engine, which gives all the building blocks, so one command lays it as a few short files. From there you change what is yours, and need no file of the engine's source.

The files below are the ones that command lays, and every other piece of code here is run by the engine's tests, so what you read works.

## What you bring

| You say                                             | As                                                                   |
| --------------------------------------------------- | -------------------------------------------------------------------- |
| what the land is like                               | how high its hills are, or a function that gives the height anywhere |
| what stands where                                   | a list: a house is a place on the ground, and more if you like       |
| who is about                                        | how many, or each of them                                            |
| what it is called, what its places are, their texts | plain words                                                          |

Everything else has a default. One **seed** decides whatever you leave to chance: the same seed gives the same world on every visit.

Lengths are metres, angles radians. Y is up, north is `-z`. A colour is `0xrrggbb`.

## 1. Lay it

```sh
npx roamwright new my-world
cd my-world
npm install
npm start
```

Open `http://localhost:8000/`. W, A, S and D set off, the mouse looks, F changes between walking and flying; K tells the rest of the keys. `npm start -- 9050` serves on another port. It needs Python 3; any other server of plain files does as well, for nothing has to be built.

## 2. The files

`place.js` is the place, as data. This is the file to change.

```js
/** What this place is: change any of it and load the page again. Lengths are metres, north is -z. */

/** On its title page and over its map. */
export const name = 'The valley';
/** Decides all that is left to chance: another number, another valley. */
export const seed = 7;

/** The ways through it, each along the points of its line. */
export const roads = [
  {
    name: 'The street',
    line: [
      [-50, 0],
      [50, 0],
    ],
  },
];

/** Where each house stands. It may say more of itself: storeys, w, d, form, style, wall, roof ... */
export const houses = [-36, -18, 0, 18, 36].flatMap(x => [
  { x, z: -11 },
  { x, z: 11 },
]);

/** How many walk about. */
export const people = 20;

/** What else has a name, for the map and the search. */
export const places = [{ name: 'The western hill', x: -190, z: -30, kind: 'landmark', desc: 'From here the whole valley is seen.' }];

/** Where a visitor begins, and what they look at. One flies there, just over the ground; `up: 12` for higher, `fly: false` for on foot. */
export const start = { x: -58, z: 2, look: [0, 0] };
```

`world.js` makes it a world.

```js
/** Makes the place of `place.js` a world to walk and fly through. */
import { createWorld } from 'roamwright';
import * as place from './place.js';

const world = await createWorld({ ...place, sky: { hour: 9.5, dayMinutes: 33 } });

window.world = world; // to try things from the browser's console: world.sky.setHour(21)
```

`title.js` is what stands on the page while the rest is made: its words, and a picture behind them, drawn from this list. Once the world stands, a picture of itself is better: `picture: { src: './title.webp', from: { eye, look, hour } }` in the list's place, and in it `tall: { src, from }`, framed for a phone held upright, both taken by the engine's `scripts/world-pictures.mjs`.

```js
/** Its title, which stands on the page before the rest is there. @module */

/** The words, and the picture behind them. Sizes are shares of the screen. */
export const TITLE = {
  name: 'The valley',
  icon: 'houses',
  sub: 'A street of ten houses between the hills',
  backdrop: {
    layers: [
      { kind: 'sky' },
      { kind: 'clouds' },
      { kind: 'hills', height: 0.3, top: 0.44, colours: ['#9fb4b8', '#c3cfc4'] },
      { kind: 'hills', height: 0.24, top: 0.58, colours: ['#a3b48c', '#bcc79a'] },
      {
        kind: 'skyline',
        base: 0.92,
        climb: [[0, 0.09], [0.4, 0.02], [1, 0.1]], // prettier-ignore
        ground: ['#a7b27a', '#7f9058'],
        of: [
          'ground',
          { form: 'trees', count: 26, high: [0.045, 0.085] },
          {
            form: 'houses',
            from: 0.2,
            to: 0.84,
            below: 0.02,
            wide: [0.05, 0.066],
            high: [0.036, 0.046],
            roof: 'gable',
            window: [0.015, 0.018],
            full: 0.6,
          },
          { form: 'trees', count: 9, high: [0.06, 0.1], foot: 0.09 },
        ],
      },
    ],
  },
};
```

`index.html` is all the page there is. The import map tells the browser where the two packages lie.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>The valley</title>
    <meta name="description" content="A small place to walk through and fly over: a street, houses, trees and people." />
    <script type="importmap">
      {
        "imports": {
          "three": "./node_modules/three/build/three.module.js",
          "three/addons/": "./node_modules/three/examples/jsm/",
          "roamwright": "./node_modules/roamwright/index.js",
          "roamwright/": "./node_modules/roamwright/"
        }
      }
    </script>
  </head>
  <body>
    <noscript><h1>The valley</h1></noscript>
    <script type="module" data-title="./title.js">
      import { openTitle } from 'roamwright/rendering/pages/open-title.js';
      import { TITLE } from './title.js';

      openTitle(TITLE);
    </script>
    <script type="module" src="./world.js"></script>
  </body>
</html>
```

Whatever `place.js` exports goes into `createWorld` as an option. A helper for the data stays unexported, and what your own code needs besides goes into a file of its own or is taken out first: `const { myOwn, ...data } = place`.

`package.json` names the packages and the commands. `AGENTS.md` holds the rules for whoever works on the world, a person or an agent, and `CLAUDE.md` leads there: what is the engine's, what is yours, and where to look first. That is the whole of it: `createWorld` brings the land, the houses, the trees, the people, the sky, the visitor, the sound and the page, and all that keeps it fast on a desk and on a phone.

## 3. Change the place

Each part of the world is an option by its name. Leave it out and it is the engine's own; give it an object and its options change.

**The land** is a valley, level where the roads and the houses are. `hills` says how high it rises round them, `sea` puts water at a height. For a land of your own, `heightAt` gives the ground's height at any point, and everything stands on it. The haze closes over its end; with `rim: 0` it does not, for a world whose `build` lays more lands beyond: a far shore, an island.

```js
await createWorld({
  ...place,
  land: { size: 1200, sea: -2, heightAt: (x, z) => 24 * Math.exp(-(x * x + z * z) / 90000) - 6 },
  trees: { count: 900, kinds: ['olive', 'cypress', 'pine'] },
});
```

**What grows on it** is a `country`: `meadow`, `steppe`, `lawn`, `heath` or `waste`. `areas` say where it is otherwise, `dry`, `damp`, `stony` or `worn`, each from 0 to 1, and `ways` are paths that feet have trodden. The ground is drawn by these rows and its grass grows by them, so a path is bare to look at and to walk on. The fields of [an area](catalogue/lists.md#an-area-of-the-land) and [a way](catalogue/lists.md#a-trodden-way) are in the lists; `grass: false` leaves the ground without blades.

```js
await createWorld({
  ...place,
  land: {
    country: 'steppe',
    tones: { earth: 0x8a6a48 },
    areas: [
      { x: 30, z: 20, radius: 14, damp: 0.9, dry: 0.1 }, // a green hollow
      { points: [[-20, -8], [10, -8], [10, 9], [-20, 9]], worn: 0.9, soft: 5 }, // prettier-ignore
    ],
    ways: [{ line: [[-60, 30], [-10, 22], [40, 48]], width: 1.4 }], // prettier-ignore
  },
});
```

Water that mirrors its shore (`createCityWater`, `createCityRiver`) is best told what the scene is drawn into, `matchTarget: () => world.picture?.post.sceneRT ?? null`. The mirror then uses the scene’s target format. This lets the graphics card reuse the same programs for the shore and its reflection.

When a worker builds a town, [`drawAhead`](catalogue/part.md#the-first-picture-comes-sooner-for-the-card-makes-its-largest-shaders-while-the-page-is-still-building) can prepare the wall and window materials while the houses take shape. Give it disposable meshes with the same vertex attributes as the finished buildings. Keep the materials for the buildings. `createWorld` uses [`createWorldWarmup`](catalogue/part.md#no-shader-is-made-in-the-middle-of-a-worlds-first-picture) to link the scene, shadows and picture passes while it waits for workers. It waits for lamps that change the shaders before starting.

The kinds of trees, and all other options of each part, are in the [lists](catalogue/lists.md). Rivers, cliffs and coasts are cut into a height function by the modules under "ground" in the [catalogue](catalogue/place.md); [From map data to a world](map-data.md) begins with a real place's heights.

**A square, a campus, a park or a town's streets** is a land of its own kind, `createLaidLand`: areas of paving, lawn or asphalt given by their outlines or as a way with a width, each cut exactly along its edge. An area lies on the land (`rise` higher or lower) or at a height of its own (`y`); where two levels meet, `edge` makes the kerb, the rim or the wall. `flights` are steps between two levels, `basins` pools with their jets, `holes` the room for houses with cellars. A wide land is drawn in fewer calls with a larger `tile` than its 48 metres.

```js
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';

await createWorld({
  ...place,
  land: given =>
    createLaidLand({
      ...given,
      size: 192,
      heightAt: (x, z) => x * 0.02,
      grades: [{ points: [[-20, -20], [-20, 20], [20, 20], [20, -20]], y: 0, blend: 10 }], // prettier-ignore
      areas: [
        { points: [[-20, -20], [-20, 20], [20, 20], [20, -20]], y: 0, surface: 'setts', colour: 0x9a948a, edge: { width: 0.4 } }, // prettier-ignore
        { line: [[-96, 40], [96, 40]], width: 7, rise: -0.13, surface: 'asphalt', colour: 0x54545a, group: 'road', edge: { width: 0.15 } }, // prettier-ignore
      ],
      flights: [{ from: [-20, 0], to: [-23, 0], width: 5, steps: 4, cheeks: { width: 0.3, rise: 0.25 } }],
      basins: [{ points: [[-5, -4], [-5, 4], [5, 4], [5, -4]], y: 0, rise: 0.4, jets: [{ x: 0, z: 0, high: 2 }] }], // prettier-ignore
    }),
});
```

Pools reflect the open sky. For a pool enclosed by buildings or trees, give `createLaidLand` a smaller share of sky, such as `water: { skyShare: 0.3 }`. This keeps the highlights from direct sun. A row of `basins` may have `water: { color, clear }` of its own: a pond green with weed beside a clear blue pool; all of them stay one draw.

Playing courts outdoors are areas too: `playCourt` (`geometry/towns/play-court.js`) gives the level, the floors and the lines of a game by its rules' measures, `buildPlayCourt` the fence, the nets and the masts on it, and `courtOnOutline` (`geometry/towns/court-on-outline.js`) lays one where a map has only the outline of its floor.

Grass grows by itself on every area whose surface is lawn, and keeps off kerbs, paving and pools. `turf` says how worn it is, with bald earth and straw where many walk; `turf: false` leaves the ground bare of blades. Give `cover` for a particular distribution of dry grass and trodden paths in place of the default turf.

`gradeWays` works out the heights of a net of paths between counted steps, and `workedHeights` brings the land to them. Roads for vehicles go first: `gradeRoads` lays them even along their length, two carriageways of one road at one height and two roads that run close by each other near enough in height for a bank between them, and `roadHeights` gives a path that comes up to one its height there; `roadRounds` closes the wedge between the square ends of two that go on into each other in a bend. Given to `workedHeights` as `first` ways with a `bank` (2: one in two), a road is level from kerb to kerb and the land comes to it no steeper than that; past the laid land, `round: { ways }` has the roads of the country on ground as fine as the land's.

For a divided street give `roadSurface` two one-way roads and the streets that cross them. Two seven-metre carriageways with centre lines nine metres apart leave a two-metre median. Its kerb rounds off at each crossing. Use the same kerbs for `coveredBy` when placing lamps or painting the edges.

For a two-tone walk use `{ surface: 'flags', seed: 5, follows: true }` on a strip two metres wide. Four rows of half-metre squares alternate light and dark in pairs. Add `kerbColour: 0xaca497, kerbNose: 0.025` on the walk to colour and round just the part of a separate road kerb that it touches.

For six-sided setts use `{ surface: 'setts', seed: 4 }` and pass `fans: [{ pattern: 'hexagons', sett: 0.14, joint: 0.008 }]` to `createLaidLand`. The width is measured between opposite flats, including the joint. `pattern: 'interlocked', sett: 0.11` lays cast pavers that hold one another by a step in their long sides, as on pavements and traffic islands: each is twice as long as `sett`.

**Small stones laid by hand** are the surface `setts`, and an area's `seed` says how: 2 in arcs, 3 as cubes in plain rows, 4 to 9 in flat fans that lie over one another as scales. Each of these six is a pattern of your own: `fans` of `createLaidLand` takes a row for each, which changes only what it names of `SETT_FANS` (`rendering/towns/city-material.js`): the breadth of a fan (`wide`), of a stone (`sett`) and of a joint, how flat the arcs lie (`low`), how `dark` the joints are, how the stones differ (`spread`, `hues`), and smooth bands both ways round square panels (`panel`, `band`, `pale`, `rosy`).

![Three strips of small stones between pale slabs: on the left in arcs, in the middle in small flat fans, on the right in broad fans of dark stone](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/setts-fans.jpg)

```js
import { bentOutline } from 'roamwright/math/plane/curve.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';

const court = bentOutline([[-20, -12], [20, -12], [20, 8], [12, 14], [0, 17], [-12, 14], [-20, 8]]); // prettier-ignore
await createWorld({
  ...place,
  land: given =>
    createLaidLand({
      ...given,
      size: 96,
      fans: [{ panel: 2.6, rosy: 0.6 }, { wide: 1.4, sett: 0.09, joint: 0.01, dark: 0.45 }], // seeds 4 and 5
      areas: [{ points: court, y: 0, surface: 'setts', seed: 4, colour: 0x9c948b, edge: { width: 0.35 } }],
    }),
});
```

`bentOutline` makes the bends of an outline round that a map tells by a point every few metres, and leaves its corners sharp. What else lies in the ground is laid as more areas: `carPark` paints a lot's bays and says where in them a car stands. Use `carPark({ points, slant: Math.PI / 8 })` to angle them 22.5° towards the end of the aisle. The cars keep their full width between the lines. A narrow strip beside a road parks cars end to end. Give each `carPark` its own `lot` and `carsInBays(bays, { heightAt, taken: [0.25, 0.5] })` fills every one of them a quarter to a half.

`kerbIron` sets gullies along a road, `ironCover` and `slotDrain` go into paving.

**The streets of a town** need no areas of your own: `pavedWays` lays each along its line with what belongs to its make, `street`, `lane`, `alley`, `road`, `path` or `steps`: setts or slabs that follow every bend, gutters, kerbs, pavements, a stair that climbs as the hill does. `pavedSquare` rings a square's middle with bands of another stone. `round` lays the country beyond in broad squares, and `sea` draws the water at `seaLevel`. Has that country roads of its own over kilometres, give `round` a `later`: what lies farther off than so many metres shows them plainly, without kerbs, and is laid finely as the visitor comes near, or before a search sets them down there.

```js
import { pavedSquare, pavedWays } from 'roamwright/geometry/ground/paved-ways.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';

const hill = (x, z) => 24 - z * 0.08;
const { areas, flights } = pavedWays({
  heightAt: hill,
  ways: [
    { line: [[-60, -4], [-16, 0]], width: 9, make: 'street' }, // prettier-ignore
    { line: [[16, 0], [40, 8], [60, 30]], width: 3.5, make: 'lane', colour: 0x7a6f66 }, // prettier-ignore
    { line: [[0, 16], [4, 44]], width: 4, make: 'steps', rail: { at: [0.5] } }, // prettier-ignore
  ],
});
const points = [[-16, -16], [-16, 16], [16, 16], [16, -16]]; // prettier-ignore

await createWorld({
  ...place,
  land: given =>
    createLaidLand({
      ...{ ...given, flights, size: 128, heightAt: hill, seaLevel: 0, sea: {} },
      areas: [...pavedSquare({ points, rings: [5, 11], rays: 8 }), ...areas],
      round: { size: 2048 },
    }),
});
```

On such ground stands **a true square of a town of today**: `roadMarks` (`geometry/ground/road-marks.js`) paints its lines and crossings, `stepStand` (`geometry/towns/step-stand.js`) builds a flight of steps to sit on, `buildHouse` (`geometry/towns/city-building.js`) raises each house from its own plan, in one mass or in `tiers`, and `planSkyline` (`geometry/towns/skyline.js`) lays the city beyond. `createLitScreens` (`rendering/light/lit-screens.js`) hangs moving pictures on any front, and the place has its light from them by night. `footWays` (`geometry/towns/foot-ways.js`) makes the ways people walk of the map's own blocks and crossings, and `mapCrossings` tells the traffic lights of them: `createOpenWalkers` (`motion/towns/open-walkers.js`) then waits at the kerb for its light, and cars wait for who is on the road. The steps' own `seats` are where people sit, `plushCostume` (`geometry/people/costume-heads.js`) dresses who plays to the public, and `createSteam` (`rendering/effects/steam.js`) rises from manholes and food carts. A field, a tennis or a basketball court in the open is `ballCourt` (`geometry/towns/ball-court.js`): its `level` goes into the ground's `grades`, its `areas` into its areas, and `build` stands the goals, nets, fence and floodlights; `buildMembraneHall` (`geometry/towns/membrane-hall.js`) is a white tent over one. [`examples/times-square/`](https://github.com/enestaylan/roamwright/tree/main/examples/times-square) is one, small enough to read. Where the numbers are open data, `map: { credits: [{ text, url }] }` names whose they are at the foot of the open map.

On asphalt, `wear` sets how far cracks and their tar repairs have spread. Try `{ surface: 'asphalt', wear: 0.15 }` for a fresh walk and `wear: 0.8` for an old road. Both still show the aggregate and differences between batches.

On pale asphalt give the markings the road’s own sRGB colour through `roadBrightness`, for example `roadMarks([{ line: [[0, 0], [0, 20]], under: roadBrightness(0xa4a5a3), wear: 0.2 }])`. Where paint wears through, the exposed grey matches the road’s brightness. The default is dark asphalt.

Where roads meet, `junctionKerbs(roads, { x0, z0, size })` (`geometry/ground/junction-kerbs.js`) gives each corner the sweep of a kerb. `corner` is its radius on open land and `nose` the radius at the tips of islands and medians. Lay the `points` in the asphalt and `group` of the road, and paint the edge line beside the `kerb` of each. `trafficIslands` finds the land that slip lanes enclose, to be paved before the roads are laid. Pass the lines of a map through `curvedLine` (`math/plane/curve.js`) first, so that no bend has a corner: every point stays, so roads that met still do.

To drop a kerb, put `...crossingApron({ from: [2, 0], to: [4.8, 0], rise: -0.13 })` from the same module after the walk and before the road in `areas`. Here the road ends at x = 3 and its kerb trims the low end. The last `run` metres (1.5 by default) climb to the walk. Both sides flare into the slope. To continue at road height through a median, start and end inside the two lanes and use `run: 0`. Set `width` and the extra `flare` on each side in metres. Pass the walk’s finish as `paving`.

For a transverse line, import `acrossRoad` with `roadMarks`. Given `const place = nearestOnLine([[0, 0], [0, 40]], 1, 18)` from `math/plane/along-line.js`, paint a stop bar before the crossing with `roadMarks([{ line: acrossRoad(place, 6, -3), width: 0.35 }])`. The ends are three metres either side of the road centre, on a parallel three metres back.

Leave a crossing clear with `roadMarks([{ line: [[0, 0], [0, 40]], at: [-3, 0, 3], dash: [3, 5], gaps: [[15, 21]] }])`. The gaps are measured along the centre line. The stripes on both sides stop together even after a bend. Overlapping gaps join and the next dash starts where the road is clear.

To paint round an island, repeat its first point at the end of the line. `roadMarks([{ line: [...kerb, kerb[0]], at: [-0.3] }])` joins the stripe 30 cm outside the stones of an island from `roadSurface`.

Find breaks at driveways with `roadGaps` from the same module and `coveredBy` from `geometry/ground/road-surface.js`. Given the `kerbs` of `roadSurface`, use `const gaps = roadGaps(line, 3.15, coveredBy(kerbs))` to check just past the right edge of a six-metre road. Then paint `roadMarks([{ line, at: [2.7], gaps }])`. Use a negative offset for the other side.

For a speed hump, lay `roadMarks([{ line: [[0, 0], [6, 0]], colour: 0x393b3e, hump: { high: 0.055, deep: 0.46, panel: 0.44, alternate: 0x77705e } }])` last, across the lane. Use the road’s `rise` or `y`. The two ends include the round tips. Leave out `alternate` for one colour. A crown on a ground area (`[x, z, dx, dz, length, radius, height]`, unit direction along the crest) lifts its vertices and its walking height together. The hump supplies the cuts to show that curve on a coarse grid.

For a strip of tactile paving along a walk, use `roadMarks([{ line: [[0, 0], [0, 9], [2, 12]], width: 0.3, surface: 'tactile', seed: 6, colour: 0xd4b880 }])`. Each 30 cm square has six raised ribs along the way. Choose one to eight ribs with `seed`, or zero for warning studs, as on a crossing's `plates`. On a line, `follows: true` turns the surface with each bend and counts metres along the way. This is the default for tactile paving.

For lights between two carriageways, `medianFittings` in `geometry/towns/quarter-things.js` spaces posts along the first and faces each pair of arms across the gap. `from` sets the first station in metres. Use `isFree(x, z)` to leave out turns. A lamp’s `coat` paints the pole and arms in the given sRGB colour. Any fitting takes `view: { gap, rise }` for the distance and height of the opposite buildings in metres. Use `OPEN_SKY` from `geometry/builder/city-surface.js` on open roads. Pass the rows to `placeThings`, then the items to `buildFitting` and `lightStreets`. The latter casts one pool from each lens. It uses a single channel on streets lit in one colour, with the same resolution as a full colour map.

```js
import { medianFittings, placeThings } from 'roamwright/geometry/towns/quarter-things.js';

const road = { line: [[0, 0], [0, 100]], width: 7 }; // prettier-ignore
const opposite = { line: [[10, 100], [10, 0]], width: 7 }; // prettier-ignore
const rows = medianFittings(road, opposite, { from: 12, every: 36, item: { kind: 'lamp', up: 10, arm: 3, twin: true, bow: 0.6 } });
const { items } = placeThings(rows, { heightAt: () => 0, random: () => 0.6 });
```

All of that is **one call as well**: `standCitySquare` (`rendering/world/city-square.js`) takes the streets, the houses and rows of whatever else there is, and leaves out what it is not told of. At eye level a square lives by what its rows say: a `wedgeBench` (`stone-bench.js`), a `newsstand`, `paperBoxes`, a `callPillar`, a `subwayStair` over its `stairHole`, a `pavementShed`, a `steamStack`, `crowdFence` (`geometry/towns/avenue-things.js`), and `tallSigns` in glass tubes down the fronts. `frontFlags` hangs flags there that `flags` keeps moving in the wind, `kerbBags(pavements, { count: [2, 6], isFree })` lays bags around the kerbs and keeps crossings clear, and `atCart(cart, { queue: 6 })` gives a cart six metres of people who wait. `softCorners` takes the points of a map round a corner on a curve, and `edge: { nose: 0.03 }` rounds the exposed edge of a kerb towards the lower ground, whether it belongs to the road or to the raised walk. `traffic: { habits: { plates: ['??? ####'], dirt: 0.8 } }` letters the plates as New York does and leaves the cars unwashed. `wornStreets` lays plates, covers and grates and the silt along the kerbs (its `areas` go before the pavements); `quarter: { damp, polish, dazzles }` wets the ground here and there, lets it mirror the lamps, and has the shops shout, with lit pictures over their shelves and one large thing on each plinth. `dealShops` with `SQUARE_TRADES` gives them what visitors buy. `flocks` are pigeons that fly up before whoever walks through them, and `sound` lets the traffic be heard, from the cars that hoot:

```js
import { createWorld } from 'roamwright';
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { standCitySquare } from 'roamwright/rendering/world/city-square.js';

const { plan, houses } = planQuarter({ seed: 7 }); // or the streets and houses of a map
let square = null;
await createWorld({
  name: 'The square',
  build: world =>
    void (square = standCitySquare({
      ...{ world, plan, houses },
      things: [{ kind: 'newsstand', x: 4, z: 9, yaw: 1.1, name: 'NEWS' }, { kind: 'wedgeBench', x: -6, z: 2, yaw: 1.1 }], // prettier-ignore
      quarter: { damp: 0.6, polish: 0.5, dazzles: true },
      flocks: [{ x: 0, z: 6, count: 20, reach: 5 }],
      sirens: [[90, 3, -30]],
    })),
  sound: { surfaceAt: () => 'stone', also: sound => square?.sound(sound) },
  onFrame: dt => square?.update(dt),
});
```

**A house that is heard** from within is `createHouseSounds` (`runtime/sound/house-sounds.js`): its outline and floor, talk by its hours, and rows as `createSoundPlaces` takes them, those `isOutside` heard only at its tables outside. A coffee machine's milk is the voice `steam`. `examples/bilkent/coffee-house/sounds.js` has one. `practiceSounds` (`runtime/sound/practice-sounds.js`) gives such rows for a school of music or a flat: a piano, a violin or a clarinet behind a window, at scales and phrases that are begun again.

**People behind walls.** For a house whose rooms can only be seen through its doors, set `plan.peopleAtDoors = 5` on the building plan before giving it to `standWorldPremises` and `createHousePeople` or `houseMovers`. Visitors, fitted staff, separate posts and games are drawn inside and up to five metres before each entrance at doorway height. Keep the same `at` pair when dressing the plan for display. The worker still prepares the rooms on approach. A camera starting inside waits for the first rooms to be furnished before showing their occupants. Leave the option off for a glass front. For a separate mover made by hand, use `{ ...mover, ...houseVisibility(plan) }` from `motion/towns/house-people.js` to share the door test.

**Hearing the people who are there.** With `createPlaceLife`, give `createWorld` the following sound option. The conversation follows the groups outside and the occupied floor inside. A house's multiplier uses its name in `houses`. The jets use the land's `strikes`. The rumble follows the nearest loud bus, with a hiss when its doors open, and a ball is heard when it bounces. Call `life.show` after `standWorldPremises` so it knows which plan surrounds the listener (`premises.home()`, including a fixed view). A place without a page can use `createLifeSounds` directly.

```js
import { createWorldSound } from 'roamwright/runtime/sound/world-sound.js';

const heard = { strikes: [], levels: { archive: 0.04, dining: 1.5 } },
  soundOf = life => given =>
    createWorldSound({
      ...given,
      life: life.sounds(heard),
      surfaceAt: (x, z, inside) => (inside ? 'stone' : 'earth'),
    });
```

**Seen from a roof or from the air**, such a town is all towers, roofs and streets to the horizon. `towerStyle` (`geometry/towns/tower-styles.js`) picks a house its way of building by its height and age out of eleven kinds, from brick lofts and stepped cakes of 1930 to glass needles, and `planSkyline` asks it for every house of its own; `masses` in a style say how such a tower steps back, notches its corners, wears a crown and stops for a storey of machines. `fingerPiers` (`geometry/towns/finger-piers.js`) runs piers into a river, and `createCityHorizon` (`rendering/towns/city-horizon.js`) draws the rest of the city, with its cars, parks and water. The shadows of the whole town come with `standCityQuarter`: `shade: { houses }` names more houses that throw one, `shade: null` leaves only the sharp shadow round the visitor. And `air: { light: { clears: 0.9, opposite: 0.6, window: 0.7 } }` lets walls and panes that look away from a low sun stand in the blue of the sky, as towers do; in a narrow street leave them out.

**Beasts among them** are rows too: `bringHerds({ herds, strays, seed })` (`rendering/world/world-herds.js`) is the `bring` of the world's `people`, with herds that graze about a place and dogs and cats that go about among the people. Whoever is added to the crowds after they are raised is not drawn. Give the crowds `herdSkins: createHerdSkins({ run })` with the loader of `rendering/animals/creature-herd-cast.js` in your world's worker, and its workers cast the beasts while the page draws on.

**The people of a place with a day of its own**, a campus, a station, a market, are `createPlacePeople` (`motion/towns/place-people.js`): they come out of one door and go in at another, sit down on benches, steps, a low wall or the grass, read, write, eat and talk there in twos and threes, stand in a line at a kiosk, and get up and go on. How many are about, and how many of them stay, goes by the hour. Rain sends whoever sits in the open indoors. `ringOf`, `onBench`, `rowAlong`, `inRows` and `strewn` (`motion/towns/place-spots.js`) lay out where they stay; a stay with a `rite` (`motion/people/rites.js`) has all of them bow, kneel or rise together at the hours it tells, on a floor or a lawn. For a café, pass the same groups from `tableWithChairs` that furnished the terrace to [`terraceGuests`](../motion/towns/terrace-guests.js). It fits the guests to those chairs and nearby benches, and gives `createPlacePeople` the paths, doors and obstacles in map coordinates. A world takes them as `movers`:

```js
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { lessonHours } from 'roamwright/motion/towns/place-hours.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { ringOf, strewn } from 'roamwright/motion/towns/place-spots.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';

const people = {
  clothes: [0xd8d4c8, 0x23262e, 0x7d2f34, 0x2f4a6d],
  createCrowds: dressedPeople({ looks: wardrobeOf({ season: 'warm', looks: STUDENT_LOOKS, umbrellas: 0.5 }) }),
  movers: ({ groundAt, isRaining }) => [
    createPlacePeople({
      isRaining,
      ways: [{ line: [[-40, 0], [0, 0], [40, 0]], width: 5 }], // prettier-ignore
      doors: [{ x: -40, z: 0 }, { x: 40, z: 6, yaw: Math.PI, busy: 2 }], // prettier-ignore
      stays: [
        ringOf({ x: 4, z: 9, count: 3, rest: 'cross', at: { chat: 3, eat: 1 } }),
        ...strewn({ area: [[8, 6], [8, 24], [30, 24], [30, 6]], count: 12, seed: 4 }), // prettier-ignore
      ],
      heightAt: groundAt,
      day: { out: lessonHours({ first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9, noon: 4 }), stay: 0.5 },
      count: 80,
    }),
  ],
};
```

**Assigned places for a gathering.** Give `createPlacePeople` one spot per figure within its district. The same people take their places at the starting hour, keep their activity without interruption, then resume ordinary visits at the end. Heights default to the ground. A spot can name a `look` to wear all day.

For a performance, give the gathering `playing`, its strength by elapsed seconds. `createPlaceLife` uses the pose clock to quiet the audience during play. In the breaks, only occupied `listen` seats contribute handclaps, cloth rustles and low conversation. When mixing directly, pass `elapsed: () => world.people.elapsed` to `createLifeSounds`.

```js
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { ensembleStrength } from 'roamwright/motion/people/ensemble-playing.js';

const hall = createPlacePeople({
  ways: [{ line: [[-5, 0], [5, 0]] }], // prettier-ignore
  doors: [{ x: -5, z: 0 }, { x: 5, z: 0 }], // prettier-ignore
  heightAt: () => 0,
  count: 2,
  gathering: {
    hours: [18, 20],
    playing: ensembleStrength,
    roofed: true,
    spots: [
      { x: 0, z: 1, yaw: 0, at: 'listen' },
      { x: 0, z: 4, yaw: Math.PI, rest: 'wait', at: 'conduct' },
    ],
  },
});
hall.update(1 / 60, 19);
```

In rain, people leave open seats and queues. Set `roofed: true` on a stay or queue under cover to keep people there with umbrellas down. With `inRain: true` on a stay, people remain in the open with umbrellas up. The standing groups at a door with `keeps` do this. Their neighbours on exposed steps go inside.

By default `lessonHours` gives the share of people on the street. To fill a room during selected lessons, use `lessonHours({ first: 9, long: 0.75, gap: 0.25, count: 6, periods: [0, 2, 5] })`. The room fills for the first, third and sixth lessons and empties between them. Set `during` to give the share present in class (1 by default).

**On ground that is not level** they keep to it by themselves. Give `heightAt` as the ground is drawn (`layGround(...).heightAt`, `layCountry(...).heightAt`): each foot of a walker comes down on a step or along a slope, whoever sits on a lawn leans with it, and a place over an edge or inside a wall is left out (`spotsOnGround`, `motion/towns/spots-on-ground.js`). A way that goes over a brink without steps ends before it. What stands in the way goes into `blocks`: `blocksOf` (`motion/towns/foot-blocks.js`) makes them of walls, rails and benches, `blocksOfPlants` (`motion/towns/plant-blocks.js`) of hedges and shrubs, each as broad as it grows, `solidsAround` (`geometry/premises/around-house.js`) finds those round a house, and `heightOnFloors` has people stand on the landing before its door.

Give `solidsAround(plan, around, { bench: [1.8, 0.6], plantTub: row => [row.box.wide, row.box.deep] })` the width and depth of each kind in metres. A function reads each row once, so a long planter keeps the path clear right out to its ends. A third number moves the centre forward from the placement point.

**Somebody with a dog, and a bench that is theirs.** `dogs: ['dog walker']` sends one of them out with a dog on a lead, who walks alone and never sits down; the lead is in the hand of that look. For an old couple who go to their own bench and home again give a mover of their own: `roundTrips: true`, their door, and one stay whose `looks` say who the two are. Paths that a map ends at the kerb are led on to the middle of their street by `ledToStreets` (`motion/towns/foot-net.js`), or nobody would come along them.

**A wide place in several pieces.** People only go where ways lead, so a wall or a gap in the map leaves the whole crowd on the piece with most doors. Pass the options through `placesApart` (`motion/towns/places-apart.js`) first: it returns one set of them for each piece people can cross, and shares the `count` out by how long the ways of each are.

**Groups outside a door.** Give `doorGroups` the outer doors of neighbouring buildings together so that the people at one keep the next approach clear too. It returns one set of `createPlacePeople` options for each entrance with room. Use `canStay` to leave roads clear, `blocks` for pillars and trees, and `seats` for spare places on steps or low walls. The groups leave and return through their own door. For a layout of your own, use `roundTrips: true` with a single door and one to three spots per stay. As the share out rises, the stays fill in order. `layPlaces` gives the connected ways and destinations separately.

```js
import { doorGroups } from 'roamwright/motion/towns/door-groups.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';

const entrances = doorGroups({
  doors: [{ x: 0, z: 0, nx: 0, nz: 1, groups: 3 }],
  heightAt: () => 0,
  canStay: (x, z) => z < 7,
  hours: [[7, 0], [9, 1], [17, 1], [20, 0]],
});
const visitors = entrances.map(group => createPlacePeople({ ...group, hour: 10 }));
```

**What is worn where.** Looks are drawn by chance, by how often each is met. A mover may name those that are not worn there (`without: ['headscarf']`), and `createPlacePeople` those that a few of its people have (`wears: ['gown', 'gown']`, one each, in other company each), so that what is rare in a town is met a known number of times and in known places.

**Nobody before the eye as it opens.** The ground before a world's opening view is kept free of people for the first half minute: six metres about the eye, and between it and what it looks at. Whoever walks goes round it, on the side that is open, or waits before it; nobody stays, comes out or keeps a post in it. It is so in every world without a word, unless its eye stands high over people's heads. A view says what is unlike the usual by its `free`: `{ name: 'square', eye, look, free: { near: 4, wide: 6, seconds: 20 } }`, `wide` being metres across where it looks, and `{ seconds: 0 }` that nothing is kept. Movers of your own are given it as `free` (`keptBefore`, motion/towns/kept-free.js), and `createPlacePeople`, `createPosts` and the walkers of streets take it.

**Cars on the roads of a map.** `planRoads` (`geometry/maps/road-plan.js`) makes of the roads a map gives, or of your own lines, a plan that is driven on: pieces of one road are one again, two carriageways joined by a few metres of road are one junction, blind ends are left out, and where the ground ends a road leads on. `createRoadLife` (`motion/towns/road-life.js`) drives cars on it, with the buses of a line among them if you give the words of `createBusLine`: they keep to their side and lane, slow down for bends, for each other and at the places you name (`slows`: a zebra, a hump), and stop for whoever is on foot. Who is on a roundabout goes first. Where the asphalt is an outline of its own, give `isRoad`, `([x, z]) => boolean`, and every turn goes round the islands (`openWay`, `math/plane/open-way.js`). Where the lights of a junction are surveyed, give `planRoads` the `lines` painted before them, `[{ x: 734, z: -1426, light: [0, 0] }]`, and `createRoadLife` the `signals` they are numbered in (`createSignals({ nodes: [{ x, z, phases }] })`): the cars stop at the line, and `createSignalLamps({ items, signals }).update(life.seconds)` shows each frame what they go by. A road whose two halves touch keeps its lanes apart by `aside`, metres to the right; `joins` is how far a road's ends reach for the end of another, where a map leaves the halves short of the place at which they part. `createLineRoad` draws what drives (`traffic`) and what stands parked, with the plates of the country:

```js
import { planRoads } from 'roamwright/geometry/maps/road-plan.js';
import { createRoadLife } from 'roamwright/motion/towns/road-life.js';

const roads = planRoads({
    roads: [
      { line: [[-4, -300], [-4, 300]], width: 7, isOneWay: true, pace: 11, rank: 3 }, // a carriageway each way
      { line: [[4, 300], [4, -300]], width: 7, isOneWay: true, pace: 11, rank: 3 },
      { line: [[4, 0], [200, 0]], width: 6 }, // and a street off it
    ],
    within: [-250, -250, 250, 250], // the ground there is
    slows: [{ x: 60, z: 0, pace: 4 }],
  }),
  startLine = (groundAt, onFoot) => createRoadLife({ roads, count: 20, heightAt: groundAt, onFoot }); // for `createPlaceLife`
// in `build`: const { line } = life.show(world, glass);
// createLineRoad({ traffic: line.traffic, habits: { plates: ['?? ### ??'] }, heightAt, group, ... }): `?` is a letter, `#` a figure, drawn for each
```

**A car that comes home** is one of `homes` of `createRoadLife` (`motion/towns/cars-home.js`): two bays, the streets between them and the way from each to a door. Its driver walks to it, gets in, backs out, drives to the other bay, goes in and later comes home again; `createPlaceLife` has the drivers among its people. Give `carsInBays` all bays but these two.

`createRoadWatch` (`motion/towns/road-watch.js`) is how they mind each other. Whatever else drives there, a tractor of your own, gives its `vehicles` and asks it for its `room`; its `isDriven` keeps people at the kerb (`waitsFor` of `createPlacePeople`).

**Who works there, the cats and dogs, and the bus.** `createPosts` (`motion/towns/at-posts.js`) keeps a gardener on a lawn, a sweeper on a walk and cooks behind a counter, in the clothes of `STAFF_LOOKS`; they wear them because their row says `look`, and nobody else does. All who are out of doors go round each other, whichever part, post or door they belong to: `outdoors` and `posts` share one list, and `games` is given it as `traffic`, to pass to `createGuidedGroup`. `beasts` lays a cat on a wall and a dog in the sun. `createBusLine` (`motion/towns/bus-line.js`) sends buses round a road with stops; their doors are doors like any others, and whoever waits at a stop with `door` gets on when they open. `createLineBuses` (`rendering/vehicles/line-buses.js`) draws them, and `buildStop` a shelter:

```js
import { STAFF_LOOKS } from 'roamwright/geometry/people/looks-staff.js';
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { createBusLine } from 'roamwright/motion/towns/bus-line.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';

const ROAD = [[60, 20], [-60, 20], [-60, 90], [60, 90]], // the way the buses go round: their doors are on their right
  houses = [{ x: -40, z: 0, yaw: 0 }, { x: 40, z: 0, yaw: 0 }];
let shuttle; // `shuttle.update(seconds)` and `createLineBuses` in the page's `onFrame`

const people = {
  createCrowds: dressedPeople({ looks: STUDENT_LOOKS, characters: STAFF_LOOKS }),
  movers({ groundAt }) {
    shuttle = createBusLine({ line: ROAD, stops: [{ x: 0, z: 15 }], heightAt: groundAt });
    return [
      createPlacePeople({
        ways: [{ line: [[-40, 4], [0, 13], [40, 4]], width: 4 }],
        doors: [...houses, ...shuttle.doors],
        stays: [{ spots: [{ x: 3, z: 13, yaw: 0 }, { x: 4, z: 13, yaw: 0.3 }], rest: 'wait', door: 2 }], // for the front door of the bus
        heightAt: (x, z) => shuttle.floorAt(x, z) ?? groundAt(x, z),
        count: 30,
      }),
      createPosts({ posts: [{ look: 'gardener', spots: [[9, 4, 1], [11, 6, 2]], at: { rake: 1 } }], heightAt: groundAt }),
    ];
  },
  beasts: () => [{ kind: 'dog', places: [{ x: -8, z: 7, yaw: 1, rest: 'lie' }] }],
};
```

A dog stays in one of five ways: `sniff`, `sit`, `lie` upright with its head up, turning its ears to what it hears, and asleep on its `side` or in a `curl`; a cat can `sit` and `lie`. A town whose street dogs are of a build of their own, each with the plate of the town's vet in its ear, gives them a row:

```js
import { STREET_BEAST_KINDS } from 'roamwright/motion/herds/crowd-beasts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const { dog } = STREET_BEAST_KINDS;
defineKind('creature', 'harbour dog', {
  title: 'Harbour dog',
  street: { ...dog, look: { ...dog.look, girth: 1.17, depth: 1.12, fur: 0.3, earTag: 0xf2b81a } },
});
```

The bus of a line shows the `says` and the `plates` that `createLineBuses` is given: a country's plates have their own order of letters and figures (`plates: ['06 ZWK 41']`).

All of it in one, for a campus, a quarter or a harbour, is `createPlaceLife` (`rendering/world/place-life.js`): it is told who is out of doors, which houses have people in them and behind their counters, who works there, its beasts and its line of buses, each part or none, and gives the `people` of `createWorld`. `examples/bilkent/life/people.js` is made so. The rooms of its houses are read by a worker: [Whoever is in it](walk-in-buildings.md#whoever-is-in-it).

Pass the opening view from `createPlaceLife` to a tour with `games: (heightAt, hour, free, traffic) => [createGuidedGroup({ ways, stops, heightAt, hour, free, traffic })]`. The guide starts where the whole group can listen outside the view and sets out once the view is clear. If every stop is in sight, the group arrives afterwards.

`test/place-people.html` is such a square, and `test/place-people.html?poses` shows every way of resting beside every thing hands do there. No two who sit side by side sit alike: each has a way of their own out of `REST_WAYS` (`motion/people/rest-ways.js`: a leg over the other, back on the hands, the elbows on the knees), which a world adds rows to; a skirt lies on the thighs, and a laptop on the lap as it slopes. In a building's rooms the same people sit at its own desks: [Whoever is in it](walk-in-buildings.md#whoever-is-in-it).

**A quarter of a town by the light of day** is `quarterDay` (`motion/towns/quarter-day.js`): the same people, out of the doors of the houses you planned and along its lanes, with the places where they meet and the lines they stand in, each by its hours. **A harbour full of ships** is `raiseShips` (`rendering/world/world-harbour.js`): rows of those at anchor, those along a shore and those under way, with people aboard.

**The roads** are lines of two points or more, `width` metres wide, of `earth`, of `cobbles` in rows, of `fieldstones` as they were found, or of earth that carts have cut into `ruts`. One with a `riser`, `0.15` say, climbs a slope in steps about so high, each with a row of stones at its edge. **The houses** are a number, and then they stand along the roads, or a row each. A row needs `x` and `z`; what else it may say of itself, its forms and its measures, is in the [list of a house's fields](catalogue/lists.md#a-house).

```js
await createWorld({
  ...place,
  roads: [
    { name: 'High Street', width: 7, surface: 'cobbles', line: [[-60, 0], [0, 4], [60, 0]] }, // prettier-ignore
    { name: 'Mill Lane', width: 3, line: [[0, 4], [6, 70]] }, // prettier-ignore
  ],
  houses: [
    { x: -20, z: -12, storeys: 3, form: 'hip', style: 'stone' },
    { x: 24, z: -14, w: 14, d: 10, form: 'courtyard', wall: 0xe4d9c0 },
    { x: 18, z: 60, storeys: 1, roof: 0x5c686a },
  ],
  people: { count: 30, clothes: [0x8c4b3a, 0x4c6c7c, 0xa88b5a] },
});
```

**A kind of house of your own** is told once, with `defineKind`, and any row then names it as its `form`. Its own `form` is one of the engine's, or a function that builds one house: `spec` is its row with all that was left out, metres from the middle of its foot. The function may begin with one of the engine's forms and add to it. `kit` has a builder for each material (`wall`, `wood`, `stone`, `roof` ...) that takes a geometry, a color of red, green and blue from 0 to 1, and a matrix. The house then stands on the map, is solid, lights its windows like the others, and the search finds it by its `title`.

```js
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
import { ConeGeometry, Matrix4 } from 'three';

defineKind('house', 'pointed', {
  title: 'Pointed house',
  form(kit, house, spec, options, houses) {
    houses.forms.flat(kit, house, spec, options);
    const roof = new ConeGeometry(1, 1, 4).rotateY(Math.PI / 4),
      lie = new Matrix4().makeScale(spec.w * 0.78, 5, spec.d * 0.78).setPosition(0, spec.h + 2.5, 0);
    kit.roof.add(roof, [0.12, 0.42, 0.33], lie);
  },
});

await createWorld({
  ...place,
  houses: [
    { x: -20, z: -12, form: 'pointed' },
    { x: 0, z: -12 },
  ],
});
```

A house can also be put together from walls and roofs that are there, with a `recipe` in place of `form`: [Make a house of your own](make-a-house.md).

A house looks at the nearest road unless `rot` turns it. Trees keep off the roads, the houses and what a visitor sees first; a `clearAt: (x, z) => ...` of your own in `trees` adds to that. Trees that have their place, in a court or before a door, are `at: [{ x, z, size, kind }]`, beside the `count` that grows by itself, or alone with `count: 0`. For a high crown over a walk, use the street kit’s pruned plane, for example `trees: { kinds: ['plane'], count: 0, at: [{ kind: 'plane', x: 6, z: 8, size: 0.7 }] }`. The same tree grows from `growKind('plane')` in `geometry/plants/plant-trees.js`. Every name in `TREE_KINDS` works here, including `ash` for an open crown and `maple` for a close one. With a worker, it grows the tree and makes its distant picture together.

For groups of trees on a plan, `treesInPlan(rows, put)` takes each kind and its `places` in plan metres. Pass the same `put([x, y, z])` as for the house to move and turn them together. Omit it for world coordinates.

For a lighter variety in a court, set the form and colours in `growth` by registered kind. Both the wood and leaves use sRGB. The whole stand shares one `canopy`. It takes the `roughness` and `light` of `createTreeMaterial` from `rendering/plants/tree-material.js`, with the world's wind. For example, lower `through` to let less light through the leaves.

```js
import { treesInPlan } from 'roamwright/rendering/world/world-trees.js';

const trees = {
  ...treesInPlan([{ kind: 'ash', places: [[6, 8]] }]),
  growth: { ash: { form: 1, greens: [0x879745, 0x778d39], wood: 0xa39a85 } },
  canopy: { light: { through: 0.2 } },
};
```

**Machines** work by themselves: `machines: [{ kind: 'jibCrane', x: 6, z: -12 }, { kind: 'gate', x: 0, z: 40 }]` stands a crane that lifts its load and swings it round, and a gate that opens at six and shuts at eight. One walks through it only while it is open. [Make a machine](make-a-machine.md#what-turns-lifts-and-opens) has the kinds there are, how to change one, and how to make your own.

**Street lamps** come with `lamps: true`: they stand along the roads, on one side and the other, are lit at dusk, and their light falls on the ground, the houses and the people. `lamps: [{ x: 4, z: -3 }, ...]` stands them where you say; `lamps: { every: 30, color: 0xffd9a0, reach: 18 }` changes them, a `list` among it. Before there were street lamps, a lantern hung by the door: `planDoorLanterns` (`geometry/towns/before-doors.js`) says where, `standDoorLanterns` hangs them, and `lamps: { list, posts: false, reach: 8, light: 2.5 }` gives their light alone. What you add in `build` takes their light too, and `world.lamps.shineOn(mesh)` gives it to what comes later.

**Where no wall is near**, lanterns stand on poles: `planPoleLanterns` (`geometry/towns/pole-lanterns.js`) sets them along a way, at the ends of stages and wherever you say, `standPoleLanterns` stands them, and its rows go into `lamps.list`. A fire in the open lights what is about it too: `planOpenFires` and `standOpenFires` (`open-fires.js`). `raiseShips({ lanterns: {} })` hangs one in each boat.

**The people** are a number, or a row each, or both: `list` tells of those you know by name, `count` how many more walk about. A row needs `x` and `z`. `look` is what they wear and how their hair is cut ([the looks there are](catalogue/lists.md#looks-of-people)), `skin`, `hair` and `clothes` are colors, `build` is how broad and `size` how tall, 1 for most. `does` is what they do where they stand: `talk`, `sell`, `buy`, `sit`, `ground` or `kneel`. Who has a `walk` goes to its points and back; the others stand, turned by `rot`. The search finds whoever has a `name`.

```js
await createWorld({
  ...place,
  people: {
    count: 24,
    list: [
      { name: 'The smith', x: 6, z: -4, rot: 1.6, look: 'apron', skin: 0x8a5a3c, hair: 0x2a5fd0, clothes: 0x46525c, build: 1.2 },
      { name: 'The water carrier', x: -30, z: 2, look: 'basket', walk: [[10, 2], [24, 1]] }, // prettier-ignore
    ],
  },
});
```

**What the houses are built of** has its texture, its relief and its weather from the first line: cut stone, rubble, plaster, boards, tiles, sheets of metal, canvas and panes. `age` says how weathered, `looks` changes one by its name, and `world.stuffs.materials` serves what you build yourself.

```js
import * as THREE from 'three';

await createWorld({
  ...place,
  stuffs: { age: 0.9, looks: { rubble: { scale: 0.2 } } }, // an old damp town, its rubble of larger stones
  build({ stuffs, worldGroup }) {
    const well = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 1, 24), stuffs.surfaceMaterial({ kind: 'tri', tex: stuffs.texture('rubble'), scale: 0.4 }));
    worldGroup.add(well); // the same stones, on a shape without colours of its own
  },
});
```

**A people of your own** is told in the same way, and a person's `kind` names it; `kind` beside `count` makes all the others of it. Its row says what they wear, how they are built and how they walk; what a person's own row says comes before it.

```js
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

defineKind('people', 'tanners', {
  title: 'Tanners', // the search leads to each of them in turn
  looks: ['apron', 'cap', 'basket'],
  look: { hands: { skin: 0x5a3a22 } }, // brown hands, whatever each of them wears
  pace: 0.8,
});

await createWorld({
  ...place,
  people: {
    count: 24,
    list: [
      { name: 'The master tanner', kind: 'tanners', x: 6, z: -4, hair: 0x8a8f96 },
      { kind: 'tanners', x: 8, z: -3, rot: 1.6 },
    ],
  },
});
```

The other families, tools and creatures among them, are in [Make a new kind](make-a-new-kind.md). Two worlds on one page keep a list each: `createKindList()` makes one, `defineKind(..., { list })` tells it, and `createWorld` takes it as `kinds`.

**The sky** opens at an hour and lasts a day of so many minutes; `dayMinutes: 0` lets the hour stand still, `weather: false` keeps the sky clear, `sees: 4000` thins the haze where the view goes over water or down from a height, and `fill: 2` lifts what lies in shade by day, as the light of a bright open sky does; `picture: { grade: { open: 1.8 } }` opens deep shade as a camera does at noon, and leaves the night dark. **A film** is rows too: the seconds, where the camera is and what it looks at, from the film's own place.

```js
const world = await createWorld({
  ...place,
  sky: { hour: 17, dayMinutes: 0, weather: false },
  films: [
    {
      name: 'Evening in the street',
      x: 0,
      z: 0,
      camera: [
        [0, -60, 14, 20, 0, 3, 0],
        [9, 40, 6, 12, 0, 3, 0],
      ],
      lines: [[1, 8, 'The lamps are lit before the last of the light has gone.']],
    },
  ],
});
world.sky.setHour(21); // it is night, and the windows glow
```

People can act in one, and it then finds its camera by itself: [Make a film](make-a-film.md).

A name, an option or a field of a row that is not there is told in one line, with what there is instead.

**The bird one flies as.** In flight the visitor is a golden eagle and looks out of its eyes: going about in the air is as going about on foot, and of the bird itself only the small head with its bill lies at the foot of the picture. It is there to show what one is, and is not to be watched: it never moves by itself.

![The golden eagle over the campus of examples/bilkent](https://raw.githubusercontent.com/enestaylan/roamwright/main/docs/fly-as-a-bird.jpg)

```js
await createWorld({
  ...place,
  bird: {
    kind: 'gull', // or `eagle`, `bonelli`, `raven`, `hawk`: any bird `birdKind` knows, or a breed of your own
    worn: { under: 0.9, before: 1 }, // metres before and under the eyes: nearer, and so larger, than it is unless told
  },
});
```

`bird: 'raven'` is enough to change the kind alone, and `bird: false` flies as an eye without a body. The camera is the visitor's own eyes, in flight as on foot; the bird's head only lies in the view, still, whichever way one looks, and `WORN_BIRD` (`rendering/animals/visitor-bird.js`) names where. A film, a named view, a room and a walk show no bird. `createWorld` joins it to the world by `birdIn` and `flyerIn` (`rendering/world/world-flyer.js`): its call goes to the world's sound, and its people look up at it. A flock of small birds scatters before it when it is told where it is: `createBirdFlock({ …, feared: () => flyerIn(world) })`. A page with a player of its own takes the same bird by `createVisitorBird`.

**Buildings one walks and flies into.** `standWorldPremises` ([walk-in buildings](walk-in-buildings.md)) lights the doors one can go in by: a warm glow on each (of a glazed front on its doorways alone), and a pillar of light at the main door of each house, so that they are told from the houses that stay shut (`doorLights: false` for none, or a look of its own over `DOOR_LIGHTS`). With `doorLights: { close: 0.08, near: [6, 30] }` the glow on the case and ground rises from eight percent to full strength between 6 and 30 metres. The light over the leaf fades with the square of that share to leave the glass and handles visible. For a carved door try `doorLights: { near: [4, 18], fill: 0 }`. Up to four metres only the frame and paving glow. The light spreads over the leaf by eighteen metres. On foot one goes in at the door; in flight too: who flies at a door is drawn to its middle, and within the bird is smaller, slower and close to the walls (`motion/visitor/close-quarters.js`). Esc leaves the house.

## 4. Change the page

The page comes with a title over a drawn picture, which tells step by step how the world is made and goes by itself; a column of buttons at the left, the compass and the name of the place above, a small map with the quality under it, and in a corner the keys. They open a map (M), a search (`/`), settings (O) and, on a phone, a panel that tells what a finger does; N turns the day, F flies or walks, F3 shows how the page runs. What you add stands beside what is there. [Make the page round a world](make-a-page.md) tells of each part, and how the title is there with the page's first bytes.

```js
let lanterns = true;
await createWorld({
  ...place,
  title: { over: 'A walk through', sub: 'Ten houses and a hill', waits: true }, // it waits for the visitor to come in
  settings: { rows: [{ name: 'Lanterns', kind: 'switch', get: () => lanterns, set: on => (lanterns = on) }] },
  map: { key: 'Tab', mini: false },
  guide: false,
  words: { enter: 'Come in' },
});
```

The world's `places` are named over their roofs, from as far off as each is tall, and on both maps; a wall that hides a place hides its name, `h` and `far` of its row say otherwise, and `names: false` leaves them out. The small map or `M` opens the whole one, which is moved and zoomed by mouse, by touch and by the arrows, `+` and `-`; `Esc` closes it. With `views` the world opens at the first, where the camera drifts slowly until somebody drags, taps or walks. The number keys lead from view to view, and `#view=roofs` behind the address opens the page at one. Each place has an address of its own, `location/<its name>/`: opened there, the world begins before that place, just over the ground; the address bar and the tab's title follow the visitor, and Back and Forward lead from place to place. You write nothing for it: the address is made of the place's name, or of `called`, its name in another language. Use `aliases: ['Old Mill', 'Mill House']` for other names the search should find at that address. Two places that would share one address are refused when the world starts. A view with `place: 'The mill'` is how that place is met if it has no door. `addresses: { isFree: (x, z, room, gone) => … }` keeps visitors clear of things outside the solids. Leave `room` metres free at each point, `gone` metres along the view from the eye. For trees from `mapTrees`, use `isFree: treeClearance(trees, { reachOf })` from `geometry/maps/map-woods.js`. Give the radius of low branches by kind at size one. The first three metres stay clear of them and the rest clear of trunks. Setting `addresses: false` leaves the address bar alone. `addresses: { plans }` with the plans of your houses keeps people from standing right before the eyes of whoever opens the page before a door: the ground there stays free for the first seconds. With `tells: true` a thing says what it is when it is tapped or looked at for a moment: each place within its `reach`, and whatever `tells.whatAt` answers for a point. A key of the world's own is a row of `keys`, told with the others: `keys: [['R', 'rain', () => world.sky.holdRain(1)]]`.

```js
await createWorld({
  ...place,
  tells: true,
  views: [
    { name: 'street', eye: [-44, 1.7, 3], look: [0, 4, 0], hour: 18.5 }, // [x, metres over the ground, z]
    { name: 'roofs', eye: [60, 40, 70], look: [0, 4, 0], hour: 18.5, rain: 1 },
  ],
  places: [{ name: 'The well', x: 0, z: 6, reach: 4, desc: 'It has never run dry.' }],
});
```

A still picture, for a wall or a screen nobody touches, has the page hidden once the world stands:

```js
const world = await createWorld({
  ...place,
  views: [{ name: 'door', eye: [6, 1.6, 9], look: [0, 1.4, 6], hour: 7.5, drift: 0 }],
});
world.page.hide();
```

`MAP_LAND_COLOURS` and `MAP_LINE_COLOURS` (`rendering/maps/`) name every colour a map has.

**A wiki** is its kinds of articles and the articles. Its button and `P` open it, the search finds what it tells of, and an article called as a place or a person of the world leads there; the map then says "Read about it". `place` names another place, or `{ x, z }`. Nothing of it is fetched before somebody opens it. [Make a wiki](make-a-wiki.md) tells what else an article may hold.

```js
await createWorld({
  ...place,
  wiki: {
    kinds: [
      { id: 'place', name: 'Place', plural: 'Places' },
      { id: 'person', name: 'Person', plural: 'People', faces: true },
    ],
    articles: [
      { name: 'The western hill', kind: 'place', lede: 'Sheep graze here all summer.', text: '[[Ada Moss]] counts them every evening.' },
      { name: 'Ada Moss', kind: 'person', lede: 'Shepherd.', place: 'The western hill' },
    ],
  },
});
```

`rows` puts more under an article: a [family tree, a timeline, a chart](draw-a-graph.md#in-a-wiki) or a small map of where it is, on the land that the world's own map has painted.

```js
import { placeMapFigure } from 'roamwright/rendering/maps/place-map.js';

const world = await createWorld({
  ...place,
  wiki: {
    kinds: [{ id: 'place', name: 'Place', plural: 'Places' }],
    articles: [{ name: 'The western hill', kind: 'place', lede: 'Sheep graze here all summer.' }],
    rows: ({ name, place }) => [place && { name: 'Where it is', ...placeMapFigure({ land: () => world.map.state.land, chosen: name }) }],
  },
});
```

Its colours and letters are the page's to say, in CSS:

```css
:root {
  --rw-accent: #ffd577;
  --rw-paper: rgba(28, 20, 12, 0.92);
  --rw-display: 'Avenir Next', sans-serif;
}
```

[All of them](catalogue/lists.md#colors-and-letters-of-the-page), with what each is for.

**A page that is there before any script,** for a site that is built and read by search engines, is written by [`worldDocument`](../runtime/visitor/world-document.js): the title with its ways in and its credits, the compass, the small map, the buttons, a scene's screen, the bar that says it is loading, and one style for all of it. You give the words, the colours and the pictures:

```js
import { PAGE_ICONS } from 'roamwright/runtime/pages/page-buttons.js';
import { worldDocument } from 'roamwright/runtime/visitor/world-document.js';

const page = worldDocument({
  name: 'The valley',
  theme: { accent: '#ffd577' },
  look: { '--tt-ground': 'linear-gradient(#27424a, #0d181c)' },
  title: {
    sub: 'Ten houses and a hill',
    ways: [{ id: 'enter', name: 'Come in' }],
    credits: { line: 'After an old tale', open: 'Credits', paragraphs: [['Told after ', { work: 'The Valley' }, '.']] },
  },
  hud: { buttons: [{ id: 'b-map', name: 'Map', key: 'M', icon: PAGE_ICONS.map }] },
  boot: { keep: 'valley', ready: 'valley' },
});
```

**One bar for one arrival.** Leaving a land, loading the next page, raising its ground and the last journey are jobs that each count from one. The visitor is told of one row of steps, which only rises. Whoever begins an arrival says how many steps it takes in all, the bar has the page's own key, and the job that ends the arrival says so. `boot.steps` holds how many an address takes that the page is opened at:

```js
import { createPageProgress } from 'roamwright/runtime/loading/page-progress.js';

// in the page's text: boot: { keep: 'valley', ready: 'valley', steps: { place: 9 } }
const progress = createPageProgress({ element: () => document.getElementById('load'), key: 'valley:arrival', stepsTo: () => 9 });
progress.begin('Crossing the pass', 'the far valley'); // "1 of 9", before the page is left; the next page goes on from there
progress.showLast(1, 2, 'Going to the mill'); // "8 of 9"
```

A page that is lost on the way and loaded again goes on where the bar stood.

**A title with several lands,** of which a page raises one, is `createTitleLands` (`runtime/loading/title-lands.js`). Nothing is built until a land is chosen, by its button, by the address the page was opened at, by a link in a page that lies over the title, or by a journey from another land; then it is raised behind the bar, the first view settles under the title, and the visitor stands there. `openSiteLinks` (`runtime/pages/site-links.js`) opens the title's links to your site's own pages in place, and `createPageLog` (`runtime/pages/page-log.js`) keeps what went wrong for the visitor to send in.

`page` holds the text of both files, `html` and `css`. Make it the default export of a module, name that module under `page:` in `src/manifest.yaml`, and `scripts/build.py` writes `index.html` and `app/app.css` from it. `createTitleWays` then gives the title in the page its ways, and `createHudFrame`, `createCompassStrip`, `createWorldControls` and their fellows are handed the parts by their ids, which the head of `runtime/visitor/hud-markup.js` lists.

## 5. Add what is your own

`build` is called once the rest stands and before anybody sees it, `onFrame` once a frame. What you add to `worldGroup` is drawn, lit and shadowed like the rest.

```js
import * as THREE from 'three';

const stone = new THREE.MeshStandardMaterial({ color: 0x8d8a80, roughness: 0.9 }),
  iron = new THREE.MeshStandardMaterial({ color: 0x2f3336, roughness: 0.5, metalness: 0.8 }),
  vane = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 0.04), iron);

await createWorld({
  ...place,
  build({ worldGroup, ground, spaces }) {
    const well = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, 1.2, 24), stone);
    well.position.set(9, ground(9, 5) + 0.4, 5);
    vane.position.set(9, ground(9, 5) + 4, 5);
    for (const mesh of [well, vane]) mesh.castShadow = mesh.receiveShadow = true;
    worldGroup.add(well, vane);
    spaces.addCircle(spaces.worldSpace, 9, 5, 1.1); // nobody walks through it
  },
  onFrame(seconds, world) {
    vane.rotation.y += seconds * (world.sky.env.rain ? 2 : 0.4);
  },
});
```

People, animals, tools, ships, carts and houses to add are in the [catalogue](catalogue/whole.md).

A utility cabinet beside a path is a street fitting. Set its outside dimensions in metres (including the foot and lid) and the metal's `colour` in sRGB. The default is 1.24 × 0.48 × 1.33 m. Use the same rows for the mesh and for collisions.

```js
import { buildInSquares, solidsOfRows } from 'roamwright/geometry/towns/furnished-ways.js';

const rows = [{ kind: 'cabinet', x: 5, z: 10, ax: 1, az: 0, wide: 0.9, deep: 0.45, high: 1, colour: 0xdbddde }];
const ground = { heightAt: () => 0 };
const squares = buildInSquares(rows, ground);
const solids = solidsOfRows(rows, ground);
```

**Pavement markers and lights** use the same rows. A `bollard` is a thin capped `post` by default. Set `form` to `ball`, `dome` or `drum` for a broader one. `bollardSize(row)` from `geometry/towns/square-fittings.js` gives its `wide` (diameter) and `high` in metres, `surface` and sRGB `colour`. Override any of them or set `wear`. Above 20 cm across, `solidsOfRows` keeps walkers clear.

A `floodlight` looks towards the road. Its `wide` is the width of one head in metres. Set `lamps` for several on a shared foot, `apart` for the distance between pivots in metres, `lean` to tip them back and `spread` for the turn between adjacent heads, both in radians. Use zero spread to light a distant wall, positive to fan the beams out or negative to converge on a sign. The lenses use the lamp surface. The world supplies any light cast on the surroundings.

**A square people use** has more than paving. What stands in it is a row each of `buildFitting` (`globe`, `bowl`, `postBin`, `floodlight`, `floodMast`, `flagpole`, `pillar`, `board`, `planter`, `boom`, beside the `bench`, the `bicycles` and the rest of a street); what lies flush in it are areas (`slotDrain`, `ironCover`); what falls and is trodden there is `createStrewnPaving`: leaves under their trees and against kerbs, gum, cigarette ends, scraps and stains. Along whole streets it takes `weeds` (tufts in the joints of a kerb), leaves of a `plain` shape, and `square` with `seenTo`, so that only what lies near is drawn; `lit` puts it under the street's lamps. `flowerBed` fills a tree's foot. `fillGap` makes steps as broad as the place between two beds, and `leadToWays` leads a path from every door to the nearest way.

At the entrance, give `standFitting` a `boom` with its cabinet at `x, z` and its arm pointing along `ax, az`. Set `size` to the cabinet width, depth and height in metres, `long` to the arm length and `open` to its angle above horizontal in radians. A `stripe` of 0.2 gives short reflectors. Set `beacon` and `pad` to colours for a lamp and concrete foot, and `rest: true` to keep the fork when raised. Pass the returned row to `boomSolids(row)` from `geometry/towns/parking-boom.js` for the obstacles. Use the moving barrier machine on a drive where cars have to pass.

At a staffed gate, `standFitting` keeps the floor of a prefabricated `guardCabin` level while the skids meet the slope. For a masonry `guardHouse`, set `platform: { high: 0.45, steps: { side: 'front', at: 0, wide: 1.4 }, rail: {} }` for a raised landing with a centred stair. Its height is measured from the drive at the centre of the bottom riser. Choose enough height to clear the uphill ground. `guardStairFoot(house)` gives the point on the drive as `[x, z]` in metres. Pass the returned row to `guardHouseSolids` from `geometry/towns/guard-house.js`. It gives the walls, landing, treads and railing in world metres, leaving the stair opening clear. The place helper `standWithSolids` does this for each house unless its row supplies a `solid`.

A `barrierCabinet` can carry two cameras. Set `cameras: { side: -1, apart: 0.36, reach: 0.21 }` on its row for a left-facing pair, or use `side: 1` for the right. Spacing and projection are in metres. Set `colour` and `lens` inside `cameras` for the hood and glass in sRGB.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { standFitting } from 'roamwright/geometry/towns/feet-on-ground.js';
import { guardHouseSolids, guardStairFoot } from 'roamwright/geometry/towns/guard-house.js';

const faces = new CityFaces(),
  ground = { heightAt: x => 0.01 * x },
  platform = { high: 0.45, steps: { side: 'front', at: 0, wide: 1.4 }, rail: {} },
  house = standFitting(faces, { kind: 'guardHouse', x: 0, z: 0, ax: 1, az: 0, pick: 0.5, platform, doors: { front: [[0.4, 0.6]] } }, ground),
  solids = guardHouseSolids(house),
  [x, z] = guardStairFoot(house);
standFitting(faces, { kind: 'barrierCabinet', x: 4, z: 0, ax: 1, az: 0, pick: 0.5, beacon: 0xd8281c, cameras: { side: -1, apart: 0.36 } }, ground);
```

For a narrow lot, `carPark({ points, aisles, parallel: true })` parks cars in line along each aisle. The optional `bay: [5.6, 2.4]` gives metres along the aisle and out from it. The returned `way` points along the parked car.

Pass `carsInBays(bays, { heightAt })` as `standing` to `createLineRoad`. It samples the ground under the tyres once, so the car and its shadow follow the slope both along the bay (`pitch`) and across it (`look.bank`, radians uphill towards local +x).

A pitched roof can have painted eaves. Add `soffit: { surface: 'paint', colour: 0xe2e1dd }` to its roof plan to cover the edge and underside while leaving the slopes tiled.

For a broad garden conifer, use `growKind('cypress', { whorls: { reach: 3.6, pitch: [0.4, 1.05] } })` in `geometry/plants/plant-trees.js`. The longest branch reaches 3.6 metres along its length. The bottom branches rise at 0.4 radians and the top ones at 1.05. The same settings work with `grownTreeKind` on a worker.

A `nameBoard` in `buildFitting` stands on posts. For a sign over a door, set its `y` to the bottom of the sign and give it a `depth` out from the wall, as in `{ kind: 'nameBoard', depth: 0.5, wide: 2, lines: ['LIBRARY'], size: 0.18 }`. Several boards side by side can carry different colours and lettering. `layWriting` and `textWidth` in `geometry/towns/sign-letters.js` keep mixed case and accents. For example, give a board `lines: ['Café', 'Giriş']`. The size is the height of a capital. Leave space below for tails.

```js
import { createStrewnPaving } from 'roamwright/rendering/land/strewn-paving.js';

const square = [[-9, -9], [-9, 9], [9, 9], [9, -9]];
world.worldGroup.add(
  createStrewnPaving({
    groundAt: world.land.groundAt,
    leaves: [{ x: 4, z: 2, reach: 5, count: 200, colours: [0x7a3325, 0x9a5a2c] }],
    trodden: [{ points: square, gum: 0.4, ends: 0.03, stains: 0.03 }], // so many a square metre
  }).group,
);
```

**A quarter in a wood** is told by outlines. `standWoods` sets out what grows in each: the kinds and their shares, how close they stand, by chance or in the rows they were planted in, and under them the shrubs; no stem comes too near another. `standWoodsAmong` (`geometry/towns/wood-among-houses.js`) keeps them off the walls and ways of a place besides, and with `boughs` (how far the low ones of a kind reach) out of the way of cars. Give its trees to `standPlaceTrees` and its shrubs to `createPlantBeds`. The ground beneath goes over from needles to dry grass to bare earth without an edge where its area is `covered`: it then takes its colour from the land's `cover`, whose rows may bring `tones` of their own soil.

```js
import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';
import { standWoods } from 'roamwright/geometry/plants/wood-stands.js';

const hill = [[0, 0], [80, 0], [80, 50], [0, 50]],
  plants = standWoods([
    { points: hill, kinds: { blackPine: 4, ash: 1 }, apart: 5, size: [0.7, 1.1] },
    { points: hill, kinds: { bush: 1 }, apart: 2.6, size: [0.5, 1], kept: 0.4 },
  ]);
const ground = {
  areas: [{ points: hill, surface: 'grass', colour: 0x84664a, covered: true }],
  cover: createNaturalCover({ areas: [{ points: hill, soft: 4, strays: 6, dry: 0.9, tones: { straw: 0x84664a } }] }), // needles, their border in bays
};
```

**A court to play on out of doors** is one call for the land and one for what stands on it: `playCourt` gives its level, floors and lines, for as many courts side by side as there are, and `buildPlayCourt` the fence with its gate, the nets, the floodlight masts and the benches. `buildMeshFence` alone fences a yard or a playground; `createWireMesh` draws its mesh, a net or a cage as what one sees through.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { NET_WEAVE, buildPlayCourt, playCourt } from 'roamwright/geometry/towns/play-court.js';
import { createWireMesh } from 'roamwright/rendering/towns/wire-mesh.js';

const court = playCourt({ game: 'tennis', at: [40, -20], turn: 0.3, count: 2 }), // `areas` and, with a height `y`, `grade` go to the land
  faces = new CityFaces(),
  { panels, nets } = buildPlayCourt(faces, court, { y: 2 });
world.worldGroup.add(createWireMesh(panels), createWireMesh(nets, NET_WEAVE));
```

**A children's park** is one row: its floors of sand or slabs at their heights, its fence with a gate, its painted walls, and what stands in it. `playYardLand` gives the land its levels and floors, `buildPlayYard` builds the rest from `buildPlayFrame`, `buildToyHouse` and the fittings of a street.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildPlayYard, playYardLand } from 'roamwright/geometry/towns/play-yard.js';

const sand = { points: [[0, 0], [12, 0], [12, 9], [0, 9]], surface: 'unpaved', colour: 0xc3b394 },
  yard = { y: 2, floors: [sand], frames: [{ at: [4, 4] }], houses: [{ at: [10, 6] }], things: [{ kind: 'bench', at: [6, 8] }] },
  { grades, areas } = playYardLand(yard), // go to the land
  { panels, solids } = buildPlayYard(new CityFaces(), yard, { groundAt: () => 2 });
```

**A glasshouse** is told by its middle, its length and how many gables stand side by side: `buildGlasshouse` gives its frame, vents and foot to the town's faces, its panes for `createSheetGlass`; `glasshouseBeds` tells where plants grow in it. The same glass serves for a shelter or a wind screen.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { buildGlasshouse } from 'roamwright/geometry/towns/glasshouse.js';
import { createSheetGlass } from 'roamwright/rendering/towns/sheet-glass.js';

const { panes, solids, beds } = buildGlasshouse(new CityFaces(), { at: [40, -12], turn: 0.1, spans: 2, long: 28 });
world.worldGroup.add(createSheetGlass(panes));
```

**A terrace the height file has smoothed away** comes back with `holdHeights`: it takes the file's heights and what is known better, single spots or lines with their level, and gives the land that goes through all of them.

```js
import { holdHeights } from 'roamwright/geometry/maps/held-heights.js';

const heightAt = holdHeights((x, z) => 0.1 * x, [{ line: [[20, -30], [20, 30]], y: [-4, -3] }, { x: 60, z: 0, y: 6 }], { reach: 25 });
```

**A monument** is one call, `createStatue`: whom it shows in the words of a person, or any figure of yours, what it is cast in or hewn from (`bronze`, `copper`, `marble`, `limestone`, `granite`, `gilding`), how tall and how old, what is beside it, and its base (`monumentBase`: `steps`, `foot`, `shaft`, `slab`, `name`, `words`, each a part with its own measures; null leaves out one that nothing else stands on, as the slab). A dressed person takes a second or more to make: have a worker do it (`statueJobs`), and the base stands meanwhile.

```js
import * as THREE from 'three';
import { createStatue } from 'roamwright/rendering/people/statue.js';

const urn = new THREE.Mesh(new THREE.LatheGeometry([[0.12, 0], [0.3, 0.3], [0.36, 0.6], [0.2, 0.9], [0.28, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 32));
const column = createStatue({ figure: urn, stuff: 'marble', tall: 1.1, age: 0.9, base: { sides: 32, steps: { count: 2 }, shaft: { high: 2.2 }, slab: null } });
world.worldGroup.add(column.group);
```

**A town of today** stands in a world by one call from its `build`: `standCityQuarter` raises the houses, streets and trees of a quarter, keeps visitors out of its walls, and takes its light from the world's own sky: when its lamps burn, which windows are alight, how wet the streets are and what they mirror. `quarterLand` is the ground under it, with its bounds, its river and its map.

```js
import { planQuarter } from 'roamwright/geometry/towns/city-quarter.js';
import { quarterLand } from 'roamwright/geometry/towns/quarter-land.js';
import { standCityQuarter } from 'roamwright/rendering/towns/city-in-world.js';

const quarter = planQuarter({ seed: 7 });
let city = null;
await createWorld({
  name: 'The quarter',
  ...{ houses: false, people: false },
  land: () => quarterLand({ quarter, river: null }), // or how broad and how low a river is: `{ wide: 120, level: -4 }`
  build: world => void (city = standCityQuarter({ world, quarter })),
  onFrame: () => city.update(),
});
```

Its river (`createCityRiver`), its traffic (`createCityTraffic`) and its people (`createStreetLife`) join it by a call each: `examples/modern-town/world.js` has them all on one page. A quarter on the outlines of a true map (`planMappedQuarter`) is given in the same way.

Another town has other habits and other walls: `air: { awake: (hour, out) => out.fill(0.8) }` never sleeps, and `air: { light: { front: [0.82, 0.8, 0.74] }, lampsBurn: dark => (dark > 0.9 ? 1 : 0) }` is a town of white lime whose lamps wait for the night. A harbour wall or a ruin of concrete, without a quarter, takes the same light from `createCityAir`, given its `cityUniforms` alone. `city.air.isDark()` tells the traffic when to light its lamps, and a river takes the hour by `river.light(city.air.water)`.

Its evening has figures of its own. `air: { light: { lampColour: [9.5, 7, 4.5], spill: 1, gleam: 3, rooms: 2.4 } }` says how strong the street lamps are, how much of their light the street throws back at walls, trees and people, how clearly wet asphalt mirrors it, and how bright rooms are; `sky: { palette: GLOW_OVER_TOWN }` (`rendering/towns/city-air.js`) is the night sky over a lit town. In the rain drops fall through the light of each lamp (`createLampDrizzle`). `planQuarter({ stands: roundStops })` puts a stop wherever its trams and buses halt, with people waiting at it; `buildStop` makes one of glass, of boards or a post alone. `createStreetLife({ umbrellas: 0.4, getRain: () => world.sky.env.rain, away: 0.1 })` gives four in ten an umbrella, which goes up as it begins to rain (no more than have a hand free and a look with one), and lets nine in ten stay out by night.

**What a world holds in memory is what is near; you need do nothing for it.** The things of a town's streets, the bars of its closed houses, bicycles
and carts in full and the company somebody stands in are made as the visitor comes near and let go behind them, and whoever is set down somewhere finds all of it there. Whatever of your own is held only while somebody is by goes
into `world.comers` ([`createWorldComers`](../motion/visitor/world-comers.js)): a row says where it is, from how far it is seen, how it is made and how it is let go.

**Nothing is held twice in memory; you need do nothing for it.** Whatever the engine builds for a world (its land, trees, grass, houses, people and their clothes) gives its arrays back to the page once the graphics card has them. If code of your own reads the array of a mesh later, copy what you need before the first picture.

## 6. Leave a part out, or make it yourself

`false` leaves a part out. A function makes another in its stead, from what the engine's own would have been given. `WORLD_PARTS` (`rendering/world/world-parts.js`) lists every part, the options it takes and the call that makes it, so that each can be had without the whole.

```js
import { createWorldLand } from 'roamwright/rendering/world/world-land.js';

await createWorld({
  ...place,
  trees: false,
  sound: false,
  land(given) {
    const land = createWorldLand({ ...given, hills: 30 });
    land.mesh.receiveShadow = true;
    return land;
  },
});
```

`world.dispose()` ends it all and gives the memory back.

## 7. Check it

```sh
npx roamwright check
```

A world is thin: its data, a few recipes that call the engine's parts, and what hands the one to the other. This command holds it to that, before every commit. It needs no list and no settings, tells what is wrong with the file and the line, and names what the engine has in its place:

| Check      | What it refuses                                                                                                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `layers`   | modules that import one another in a circle, or from a layer above                                                                                                                |
| `levels`   | an import from the inside of one of the engine's components: what the [catalogue](catalogue/README.md) names is there to be taken                                                 |
| `code`     | code that any world could use: it names nothing of this world and takes none of its data, or it stands in several modules                                                         |
| `shape`    | a shape, mesh, material, shader or movement made by hand: take a part or a kind of the engine, or [tell a new one](make-a-new-kind.md). `check shape --table` shows it by folders |
| `page`     | a title, map, settings, keys, sound button or quality of its own: [every world has one page](make-a-page.md#one-page-for-every-world), and changes it by words, colors and data   |
| `readable` | a module that does not say what it is for, an export without a comment, a name that is no word                                                                                    |

`npx roamwright check src/mill.js` shows every place in a file. A world that was there before the check starts with `npx roamwright check --start`: what is still to mend is kept in lists, which only shrink (`--lower`).

As it grows, a world says what is not found by looking in a `roamwright.yaml` at its root, all of it optional:

```yaml
layers: # the folders of src/, the lowest first
  - data
  - places
  - page
names: # names of this world that no `name` or `title` of its data holds
  - avalon
source: '\bchapter \d' # how a comment says which passage, plan or map a thing was made after
```

## 8. Build the page to publish

```sh
npx roamwright build
npx roamwright serve site
```

It makes `site/`: every page with all it loads, minified, the shaders too, and each file with a Brotli copy beside it for a server that sends those. A page asks for its files by relative addresses, so upload the folder anywhere, as it is. Each build's files lie in a folder named by their contents, so they may be cached for good, and no visitor ever meets half of an old build and half of a new one. A page in a folder of its own is built with the rest. The build needs `esbuild`, which `package.json` names, and Python 3.10 or newer to make the shaders small.

**Which of the two makers is for what.** The command has one for each sort of world, and takes the one the folder asks for:

- **Pages as you write them** (every `.html` of the folder): each page's script is bundled with all it imports. Nothing is told beforehand and nothing but the engine is installed. This is the one for a place, a town, or a site of several pages.
- **One page put together from parts,** for a world of many lands: a `src/manifest.yaml` lists the module that writes the page, the scripts and workers, the lands, and the modules whose values are worked out beforehand. Each land, and the part of the engine that only it uses, is fetched when somebody goes there, and Three.js and the engine are files of their own that stay in a visitor's browser over your next build. It wants more: Python 3.10, `npm install --save-dev rollup @rollup/plugin-terser`, and that your modules import the engine by module (`roamwright/rendering/...`), not all of it from `roamwright`. `scripts/build.py` says how it is told.

## Where to go from here

- **What the data may hold:** [every field, option and name](catalogue/lists.md), in lists.
- **More of what is there:** the catalogue by level: [matter and motion](catalogue/matter.md), [parts](catalogue/part.md), [wholes](catalogue/whole.md), [groups and places](catalogue/place.md), [a world](catalogue/world.md), [a page](catalogue/page.md). Each line begins with what you need it for. Each need leads to its example on the page of its folder, where the parts it is made of stand under it; [all folders](catalogue/README.md#by-folder).
- **What is told of it:** [Make a wiki](make-a-wiki.md): its people, places and things as articles that link to each other and lead to their place. [Draw a graph](draw-a-graph.md): what is between them, to walk through, and family trees, timelines, charts and small maps of the same.
- **Kinds of your own:** [Make a new kind](make-a-new-kind.md), [Make a new people](make-a-new-people.md), and "Levels, and how a component is used" and "How to extend a kit" in [How Roamwright is put together](architecture.md).
- **Tests of your own page:** `fakePage` (`roamwright/tools/fake-page.mjs`) is a page that stands in for the browser's in Node: give it to a component as its `host`, press its buttons and read what stands there.
- **Your modules without a page:** `headlessModules` (`roamwright/tools/headless-modules.mjs`) imports them in Node, for a test or a tool that asks what they know.
- **Looking and measuring without your own hands:** with the world served, `npx roamwright tool` lists about eighty ready tools: stills, two builds compared, what a frame costs, films, how a page loads. `npx roamwright tool shot --help` tells the words of one, and `npx roamwright tool shot valley` runs it and saves `out/valley.jpg`. A world of `createWorld` answers those that look from where the visitor begins, hold the hour, keep the quality or time frames of the picture there; the others travel to an address or play films, and ask more of the page (`window.ROAMWRIGHT`, `roamwright/runtime/pages/page-contract.js`). They open the page in a headless Chrome, so `npm install --save-dev playwright` and `npx playwright install chromium-headless-shell` once. A world that wants other values, or serves elsewhere, says so in one file that `roamwright.yaml` names (`tools:`, `roamwright/tools/run-tool.cjs`). `roamwright/tools/README.md` lists the functions below them, and the tools that read your code (`code-audit.mjs`: what nobody uses, what grew long, what no test names): `node node_modules/roamwright/tools/code-audit.mjs long src` runs as it is.
- **A real place:** [From map data to a world](map-data.md).
- **A town of today,** with cars, trams and a river: `examples/modern-town/world.js`. **A harbour with herds and ships:** `examples/small-world.js`.

## Let its places be found

A world is one drawn page, and a search engine sees little in it. So let each place that people look for have a page of its own, there at once, with a picture, a few true words, a map and a way in at that very spot. Tell them in a `pages.js` beside the page, as `PAGES`:

```js
/** What the pages of the valley tell. @module */
export const PAGES = {
  name: 'The valley in 3D',
  index: { name: 'Places', title: 'The places of the valley', description: 'All of them.', heading: 'The valley', text: ['A street.'], picture: 'aerial' },
  places: [
    {
      ...{ slug: 'the-mill', name: 'The Mill' }, // the slug of the place's address
      ...{ title: 'The mill of the valley in 3D', description: 'A water mill at the bend of the stream.', text: ['It still grinds.'] },
    },
  ],
};
```

Every place of the world gets a page at its address, with its name and what is told of it; `PAGES` adds the longer words and the picture of those people look for most. `readWorldPlaces` reads the places from the world itself, `joinPages` adds `PAGES`, and `writePlacePages` (all in `scripts/place-pages.mjs`) writes the pages into the published folder and gives back their addresses for the sitemap. `node scripts/world-pictures.mjs <world>` takes the pictures, each from the view whose `place` it is.

A landmark beyond the border can be seen from a lookout inside it. Give the landmark the lookout's `x` and `z` for travel and the distant summit's `sight` in world metres. Its small name stands above that point when the view is clear. Both maps show its direction where the name fits. Passing the lookout leaves the visitor's address alone. Give the place a view looking at the summit so its address and picture open on the same scene. With `level: 0` both heights are absolute. Arriving by address, map or search keeps the visitor flying at the lookout with its hour and lens until they move. A narrow screen keeps the width of a long shot framed at 16:9. When `world.farLand` holds a `createFarCountry`, an opening lookout keeps the title up until the country is drawn in full, including meshes waiting for their shaders. This waits only for materials used there. Call `country.update(seconds)` in `onFrame` as usual. Other openings still start with the near ground. On a later visit the old view stays while the country fades in. A new key, map or search destination cancels the pending trip. The land worker also sends a relief for names, 128 samples to a side by default (`sightSize` in `farCountryJobs`). The fine ground inside the hole and the ridges beyond it both hide names. Check the line of sight to the lower roofs across the intervening hills as well as to the summit. Near the eye of this view, the camera keeps enough range for the sight even on a phone, up to the world's far plane. Haze and weather still apply. Where a cluster of buildings forms the skyline, give `farCountryJobs` a `houses.skyline` list such as `[{ x: 130, z: -4200, radius: 300 }]` to keep houses within those circles at every level.

```js
const ridge = { name: 'North ridge', kind: 'landmark', x: 15, z: -80, sight: [130, 210, -4200] };
const lookout = { name: 'ridge', place: ridge.name, fly: true, level: 0, eye: [ridge.x, 35, ridge.z], look: ridge.sight, hour: 10, fov: 19 };
// Add ridge to places and lookout to views.
```

## How much you write

For this small place (ten houses, a street, twenty people, day and night, and a title, a map and a search to go with it):

|                                                      | Lines you write |   Files |
| ---------------------------------------------------- | --------------: | ------: |
| This guide: the files as they are laid, data and all |             110 |       5 |
| The goal                                             |       up to 150 | up to 5 |
