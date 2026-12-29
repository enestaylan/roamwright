---
title: runtime/maps
---

# runtime/maps

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/maps/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A map that can be dragged and zoomed no further than its edge

`clampViewCenter` of `runtime/maps/map-view.js` ([A page](page.md)). Pure map view framing, sizing, zoom bounds, marker hit-testing, marker clustering, and orthogonal rectangle-union outlining. Worker-safe: imports nothing of Three.js or the DOM.

```js
import { clampViewCenter } from 'roamwright/runtime/maps/map-view.js';

const middle = clampViewCenter(950, 200, 0, 1000); // 900: a view 200 wide stays on the sheet
```

**Gives back:** Clamped centre in sheet units.

## A map's card that says what was picked and offers the way there

`pickOfPlace` of `runtime/maps/map-picks.js` ([A page](page.md)). What a visitor picked on a map, as the map's card tells it: a place of a land, a mark of the sheet that shows the whole world, or a bare spot of ground; whether there is a way there, what its button says, and how near the sheet opens on it.

```js
import { leadsThere, pickOfMark, pickOfPlace, wayWords } from 'roamwright/runtime/maps/map-picks.js';

const mill = { name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, ax: 44, az: -12, desc: 'It grinds for the whole shore.' },
  picked = pickOfPlace(mill, 'haven', 'Landmark');
leadsThere(picked); // true: the place says where one arrives
wayWords(picked); // 'Travel here'
const isle = pickOfMark({ x: 310, y: 120, name: 'The Far Isle', kind: 'Island', go: 'farIsle' });
leadsThere(isle); // true: it leads to a place
```

## A map's place, zoom and layers as plain data

`createMapState` of `runtime/maps/map-state.js` ([A page](page.md)). The record a map panel keeps, and the rules that move it: which view is open, where each sheet is centred and how far it is zoomed, what is picked, and which layers are shown. Plain data, so a world's tests and tools can read it.

```js
import { createMapState, panMap, showMapLayers, toggleMapLayer, zoomMap } from 'roamwright/runtime/maps/map-state.js';

const map = Object.assign(createMapState({ view: 'region', land: { id: 'haven', x0: -200, z0: -200, size: 400 } }), { w: 600, h: 400 });
showMapLayers(map, ['roads', 'cities']);
zoomMap(map, 1.6);
panMap(map, 30, 0);
console.log(map.zoom, map.cx, toggleMapLayer(map, 'roads')); // the last: false, they are hidden now
```

**Gives back:** The panel's record.

## A mark on the world's map that opens a map of its own, or takes the visitor there

`linkCharts` of `runtime/maps/chart-links.js` ([Matter and motion](matter.md)). The way from a mark on a great map to the place it stands for: a mark that has a small chart of its own, of an island or a town, opens that place once there is one to go to. The marks given are left as they are, so one survey may serve several books or eras.

```js
import { linkCharts } from 'roamwright/runtime/maps/chart-links.js';

const { marks, sites } = linkCharts([{ n: 'The skerry', x: 12, y: 40, chart: { id: 'skerry' } }], {
  placeOf: ({ chart }) => ({ id: chart.id, space: 'skerryLand', off: [0, 0], fly: true }),
  isLand: space => space === 'mainland',
  standsAlone: space => space === 'skerryLand',
});
// marks[0].go is 'skerry', its chart's space 'skerryLand', and sites.skerryLand is [12, 40]
```

**Gives back:** The marks, with `go` where one leads to a place, and where on the sheet each place of its own stands.

## Coasts, ranges and woods of a drawn map as plain points, for a worker or a test

`routeLength` of `runtime/maps/map-relief.js` ([A page](page.md)). Pure cartographic relief generation and terrain-sheet pixel shading: coastline fractalisation, mountain-range peak placement, forest/dune scatter, route midpoints, and hillshaded or parchment terrain-grid colours. Worker-safe: imports nothing of Three.js or the DOM.

```js
import { buildAtlasMarks, routeLength } from 'roamwright/runtime/maps/map-relief.js';

const marks = buildAtlasMarks({
  lands: [{ poly: [[40, 40], [300, 60], [260, 240], [60, 200]] }],
  relief: [{ kind: 'range', pts: [[90, 90], [200, 120]], w: 20 }],
});
console.log(Object.keys(marks), routeLength([[0, 0], [30, 40]])); // 50
```

## What a bare spot of a map is, told by the place it lies near

`isOnLand` of `runtime/maps/map-spot.js` ([A page](page.md)). Pure map coordinate containment, atlas-to-land lookup, and nearest-place spot descriptions.

```js
import { describeMapSpot, isOnLand } from 'roamwright/runtime/maps/map-spot.js';

const haven = { id: 'haven', name: 'The Haven', x0: -200, z0: -200, size: 400 },
  spot = describeMapSpot({ land: haven, x: 60, z: 0, namedPlaces: [{ name: 'Low Haven', x: 0, z: 0 }] });
console.log(isOnLand(haven, 60, 0), spot.where); // true, and which way from Low Haven it lies
```

## What lies near a place, in words

`wayBetween` of `runtime/maps/near-places.js` ([A page](page.md)). What lies near a place, and how far and which way it is: for a small map's words, a card, or a guide's answer. Plain numbers in, words of the world's own language out.

```js
import { nearPlaces, wayBetween } from 'roamwright/runtime/maps/near-places.js';

const quay = { id: 'quay', name: 'The Quay', place: { x: 0, z: 26 } },
  square = { id: 'square', name: 'Market Square', place: { x: 0, z: -18 } };
wayBetween(quay.place, square.place); // '44 m north'
nearPlaces({ nodes: [quay, square], at: quay.place, apart: [quay] }); // [{ node: square, at: { x: 0, z: -18 }, distance: 44 }]
```

**Gives back:** Such as `44 m north-west`.

## Where the visitor is, in words

`bearingOf` of `runtime/maps/whereabouts.js` ([A page](page.md)). Pure geographic whereabouts calculation: compass bearings, human-readable distance rounding, place-of-note resolution within cities, districts, landmarks, and regions, and directional descriptions ("340 m north-east of …"). Zero per-frame allocations. Worker-safe.

```js
import { bearingOf, distanceText, inSentence, roundedDistance } from 'roamwright/runtime/maps/whereabouts.js';

console.log(bearingOf(10, 0), distanceText(roundedDistance(343)), inSentence('The Old Mill')); // 90 '340 m' 'the Old Mill'
```

**Gives back:** Bearing in degrees `[0, 360)`.
