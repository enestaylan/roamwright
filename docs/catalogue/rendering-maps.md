---
title: rendering/maps
---

# rendering/maps

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/maps/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A compass, a scale bar or a note on a drawn map

`drawMapCompass` of `rendering/maps/map-furniture.js` ([A page](page.md)). What stands at the edge of a drawn map: its compass, its scale and its notes.

```js
import { drawMapCompass } from 'roamwright/rendering/maps/map-furniture.js';

const pen = canvas.getContext('2d');
drawMapCompass(pen, 20, 20, 1);
```

## A legend beside my map whose rows switch its layers

`mapLegendRows` of `rendering/maps/map-legend.js` ([A page](page.md)). The legends beside a map's sheets: rows of a glyph and a label (each row of a land's legend a switch for the layer it names), the colours of a land's ground read off its own sheet, and the first names of its rivers or roads.

```js
import { mapLegendRows } from 'roamwright/rendering/maps/map-legend.js';

const list = document.createElement('div');
list.innerHTML = mapLegendRows([{ id: 'roads', label: 'Roads' }, { id: 'water', label: 'Water' }], 'button');
```

**Gives back:** The rows' markup.

## A list of a world's places, found by name, each with a way there

`createPlaceList` of `rendering/maps/map-list.js` ([A page](page.md)). A map's list of places: a card for each, in groups under headings, with a way there and a way to its mark on the sheet, and a field that finds them by near spelling and half-typed words. `createWorldMap` holds one; it can stand in any panel of a page's own.

```js
import { createPlaceList } from 'roamwright/rendering/maps/map-list.js';

const element = document.body.appendChild(document.createElement('div'));
const list = createPlaceList({
  element,
  groups: () => [{ title: 'By the water', places: [{ name: 'The Old Mill', kind: 'Mill', glyph: 'landmarks', go: 'Fly here' }] }],
  onGo: place => console.log('to', place.name),
});
list.render();
```

**Gives back:** `render` writes the list anew from the top, `find` hides what does not match. **Ends:** `dispose()`.

## A map in a panel, panned, pinched and tapped, with a small one beside the world

`createMapPanel` of `rendering/maps/map-panel.js` ([A page](page.md)). A map panel: a world sheet (an atlas of the known lands), the sheet of the land the visitor can fly, and a list of places, behind three tabs; a canvas that pans, pinches, zooms and is tapped; a card for what was picked; and the mini-map drawn while the panel is shut. The panel owns its record and its view and decides what each gesture does; the world paints its sheets, names its places and says what a pick is, through hooks.

```js
import { createMapPanel } from 'roamwright/rendering/maps/map-panel.js';

const map = createMapPanel({ worldSheet: { w: 2000, h: 1300 }, firstView: 'region' });
map.state.layers.roads = true; // its record: which sheet, where, how near, what is picked and what is shown
console.log(map.view, map.state.zoom);
```

**Gives back:** The panel: `state`, `view`, `attach`, `bind`, `setView`, `fit`, `predictWorldView`, `open`, `opened`, `update`, `tap`, `select`, `zoom`, `pan`, `resetView` and `dispose`; `showWorld(x, y, zoom)` opens the world's sheet about a point of it, and `showLand(land, place, zoom)` a land's about a place (`{ x, z, kind }`), as near as its kind is looked at unless `zoom` says. **Ends:** `dispose()`.

**Made of:**

- `rendering/maps/stroke-settler.js`: Has the browser draw what a hidden canvas was given.

## A map that is dragged, pinched and tapped

`bindMapInput` of `rendering/maps/map-input.js` ([A page](page.md)). Interactive map canvas sizing and pointer/pinch/wheel/tap controller.

```js
import { bindMapInput } from 'roamwright/rendering/maps/map-input.js';

const input = bindMapInput(canvas, { onPan(dx, dy) {}, onZoom(factor) {}, onTap(x, y) {} });
```

**Gives back:** `dispose`. **Ends:** `dispose()`.

## A map with search, legend, ways to every place and a small one in the corner

`createWorldMap` of `rendering/maps/world-map.js` ([A page](page.md)). A world's map, whole: the sheet of its land that is dragged, pinched and tapped, a card for whatever was picked with a way there, a legend whose rows are switches, a list of places found by name, and a small round map in the corner that turns with the visitor. A world gives it its land, its places and its visitor.

```js
import { createWorldMap } from 'roamwright/rendering/maps/world-map.js';

const map = createWorldMap({
  land: { name: 'Low Haven', ground: (x, z) => Math.sin(x / 60) * 4 + 3, waterLevel: 0, x0: -300, z0: -300, size: 600 },
  places: [{ name: 'The Old Mill', kind: 'landmark', x: 40, z: -20, desc: 'It grinds for the whole shore.' }],
  visitor: () => ({ x: 0, z: 0, yaw: 0 }),
  travel: ({ x, z }) => console.log('to', x, z),
});
map.update(seconds); // once a frame
```

**Gives back:** `show` picks a place on its sheet; `setDay` tells it how light the day is, 0 to 1; `opened` is called by a page that opens a frame of its own; `paintAhead(breathe)` paints the land's sheet a step at a time, `breathe` waited for between two; `key` works a key pressed while it is open, for a page that hears them itself. **Ends:** `dispose()`. **Costs:** One sheet of at most 512 x 512 points, painted while loading; the small map eight times a second; the open one each frame. **Shown by:** [bilkent/world.js](../../examples/bilkent/world.js), [istanbul-1580/map.js](../../examples/istanbul-1580/map.js).

**Made of:**

- `rendering/maps/map-warmer.js`: Paints a map's world sheet ahead of its first opening, while the page is idle: its relief on a worker, its letters and glyphs once, then the whole sheet into the closed canvas in small steps.
- `rendering/maps/world-map-style.js`: The style of a world's map (`rendering/maps/world-map.js`): its tabs, sheet, card, legends, list of places and mini-map, in the page's look (`runtime/pages/page-theme.js`), with a layout for a phone on its side.

## A pin on the map where I tapped, and an arrow where I stand

`paintMapPick` of `rendering/maps/map-signs.js` ([A page](page.md)). High-contrast map overlay signs drawn last over every map sheet: the picked-place pulsing pin and the visitor's breathing position beacon with directional sight cone.

```js
import { paintMapPick, paintMapVisitor } from 'roamwright/rendering/maps/map-signs.js';

const pen = canvas.getContext('2d');
paintMapPick(pen, 200, 120, 1, 'The mill');
paintMapVisitor(pen, 160, 140, 1, 0.6);
```

## A small map of a place or a journey, in an article

`createPlaceMap` of `rendering/maps/place-map.js` ([A page](page.md)). A small map in an article: the land round a place, or the way of a journey, with what lies there named and linked. It is a picture of the world's own land, painted once by the parts the large map is painted by, and the same stands under it in words.

```js
import { createPlaceMap } from 'roamwright/rendering/maps/place-map.js';

createPlaceMap({
  root: document.body,
  land: { ground: (x, z) => Math.sin(x / 60) * 4 + 3, waterLevel: 0, x0: -300, z0: -300, size: 600 },
  nodes: [
    { id: 'mill', name: 'The Old Mill', place: { x: 40, z: -20 } },
    { id: 'inn', name: 'The Inn', place: { x: -30, z: 35 } },
  ],
  chosen: 'mill', // the place it is of; `links: [{ from: 'inn', to: 'mill' }]` draws a journey
});
```

**Gives back:** `painted`: when the picture stands. **Costs:** One picture, painted when it is shown; the land's sheet of at most 512 x 512 points is made once for all of them. **Shown by:** [small-world-wiki.js](../../examples/small-world-wiki.js).

## A small round map in the corner that shows where I am and where to go

`paintMiniMap` of `rendering/maps/map-mini.js` ([A page](page.md)). The mini-map: a small round of the land about the visitor, north up, with the mark they are led to pinned to its rim when it lies further off, and the visitor's sign at its middle. Where there is no land to show (a room, a place of its own) it writes that place's name instead.

```js
import { paintMiniMap } from 'roamwright/rendering/maps/map-mini.js';

const view = { land: null, x0: 0, z0: 0, k: 1, w: 0, h: 0, u: 1, mini: true };
const rim = paintMiniMap(canvas, view, { centre: { x: 100, z: -40, yaw: 0.5 }, land: { id: 'valley' }, reach: 200, paintSheet() {}, waypoint: { x: 400, z: 0 } });
```

**Gives back:** Metres from the middle to the rim.

## Coasts, mountains and woods on the sheet of a whole world

`createAtlasRelief` of `rendering/maps/map-relief.js` ([A page](page.md)). Cached 2D cartographic atlas relief painter and baked terrain-sheet renderer. Builds vector relief once from pure data (`buildAtlasMarks`) and repaints an offscreen canvas whenever the map view changes, keeping coastlines, peaks, trees, dunes, and routes crisp at any zoom. Supports off-thread pre-rendering (`warm`) via a one-shot `OffscreenCanvas` Web Worker so the first map opening draws a ready `ImageBitmap` without stalling main-thread or GPU frames.

```js
import { createAtlasRelief } from 'roamwright/rendering/maps/map-relief.js';

const relief = createAtlasRelief({
  sheetWidth: 400,
  sheetHeight: 300,
  lands: () => [{ poly: [[40, 40], [300, 60], [260, 240], [60, 200]] }],
  relief: () => [{ kind: 'range', pts: [[90, 90], [200, 120]], w: 20 }],
});
console.log(typeof relief.warm); // paints it ahead, away from the page's own thread
```

**Gives back:** `getCanvas`, `getVoyages`, `getMarks`, `warm`, `clearCache`.

**Made of:**

- `rendering/maps/map-relief-paint.js`: Self-contained 2D cartographic atlas relief painter and one-shot `OffscreenCanvas` worker bootstrapper.

## Names on a drawn map that keep clear of one another

`spacedCaps` of `rendering/maps/map-labels.js` ([A page](page.md)). Collision-avoiding 2D map label placement. Offer names in descending priority order: each takes the first candidate spot clear of reserved marks and previously placed names, or is skipped (unless `must: true`, in which case it takes the least-overlapping in-bounds spot, over marks before over another name).

```js
import { createMapLabelSet, spacedCaps } from 'roamwright/rendering/maps/map-labels.js';

const names = createMapLabelSet(canvas.getContext('2d'), 600, 400, 1);
names.keep(120, 90, 8); // a mark that no name may cover
names.beside('Low Haven', 120, 90, 13, { must: true });
names.on(spacedCaps('The Downs'), 300, 200, 15); // "T H E  D O W N S"
names.flush(); // last, over all that was painted
```

## The houses of a town on a map

`townPlots` of `rendering/maps/map-plots.js` ([A page](page.md)). The footprints of a town's buildings for the sheet of its land (`paintLandSheet`'s `plots`), read from the parts the town was built of.

```js
import { townPlots } from 'roamwright/rendering/maps/map-plots.js';

const house = { x: 4, z: 8, sx: 9, sy: 6, sz: 7, col: [0.6, 0.5, 0.4] }; // a part of a town that createTowns built
const plots = townPlots({ items: { box: [house] } }); // for paintLandSheet
```

## The sheet of a whole world, with its places to tap and the names in their order

`atlasMark` of `rendering/maps/map-world-sheet.js` ([A page](page.md)). The sheet of a whole world: painted ground under it, the lands that can be flown framed on it as one shape, routes, places' marks with something to tap on each, the visitor, and the names, the weightiest first and each lesser kind from its own zoom. What the marks and names are is the world's own: they are given as lists.

```js
import { atlasMark } from 'roamwright/rendering/maps/map-world-sheet.js';

const row = { x: 310, y: 120, desc: 'Three days by boat.', go: 'farIsle' }, // of the world's atlas
  mark = atlasMark(row, { name: 'The Far Isle', kind: 'Island' }, { glyph: 'cities', room: 6, reach: 11 });
console.log(mark.at.go, mark.reach); // what a tap on it tells, and how near the tap must be
```

## The sheet of one land: its ground, roads, houses, places and people, at any zoom

`lineMissesView` of `rendering/maps/map-land-sheet.js` ([A page](page.md)). The sheet of a land that can be flown: painted from its baked ground, with its rivers and roads, the footprints of its buildings, what a world built on it, its places, its scene marks gathered where they crowd, the people in it, and the visitor. The mini-map is the same sheet, close in and bare.

```js
import { lineMissesView } from 'roamwright/rendering/maps/map-land-sheet.js';

const view = { x0: 0, z0: 0, k: 2, w: 600, h: 400 }; // its corner in metres, pixels to a metre, and its size
console.log(lineMissesView(view, [900, 900, 950, 990], 4)); // true: a road out there paints nothing on it
```

**Made of:**

- `rendering/maps/map-floor.js`: The floor of a house on a sheet: its rooms, its walls and its stairs, for whoever stands in it.

## The signs and letters of a drawn map

`drawPeak` of `rendering/maps/map-glyphs.js` ([A page](page.md)). Cartographic 2D canvas glyphs and lettering shared by world sheets, land sheets, mini-maps, legends, and gazetteers. The compass, the scale and the notes are in map-furniture.js.

```js
import { drawMapGlyph, drawMapLabel, drawPeak } from 'roamwright/rendering/maps/map-glyphs.js';

const pen = canvas.getContext('2d');
drawPeak(pen, 80, 60, 14);
drawMapGlyph(pen, 'cities', 120, 90, 1.2);
drawMapLabel(pen, 'Low Haven', 120, 108, 13, { italic: true });
```

## Walls, quays, bridges and streets on a land's sheet

`roadHeadingNear` of `rendering/maps/map-works.js` ([A page](page.md)). What was built on a land, drawn on its sheet: walls and towers, gates, quays, piers and moles, bridges and fords, the stepped walls of a city's tiers, streets, and an arc of storm walling a land in. A world gathers these from what its builders made (so the map and the world agree) and hands them in as a record.

```js
import { roadHeadingNear } from 'roamwright/rendering/maps/map-works.js';

const roads = [{ fine: [[0, 0], [10, 0], [20, 0], [30, 5]] }];
console.log(roadHeadingNear(roads, 10, 2)); // the way the road runs there, for a ford or a bridge drawn over it
```

**Gives back:** `dx`.

## What I may tell of a place so that the map shows it

`PLACE_KINDS` of `rendering/maps/place-kinds.js` ([Matter and motion](matter.md)). The kinds of place a map shows, and what the row of a place holds.

```js
import { PLACE_KINDS } from 'roamwright/rendering/maps/place-kinds.js';

const kinds = Object.keys(PLACE_KINDS);
```

**In `PLACE_KINDS`:** `city`, `landmark`, `district`, `region`.

## Inner parts that several share

- `rendering/maps/map-land.js`: Makes the land a map draws (`rendering/maps/world-map.js`) from what a world has: a height function, the level of its water, its roads, rivers, houses and places.
