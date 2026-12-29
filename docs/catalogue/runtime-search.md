---
title: runtime/search
---

# runtime/search

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `runtime/search/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A clear place to stand before what was looked for

`createSpotPicker` of `runtime/search/world-search-spot.js` ([A page](page.md)). Non-repeating random spot picker and clear-ground stand-off viewpoint solver for world search.

```js
import { createSpotPicker, findStandSpot } from 'roamwright/runtime/search/world-search-spot.js';

const wall = (x, z, r) => Math.abs(z - 3) < r + 0.5,
  spot = findStandSpot({ target: { x: 0, z: 0 }, ground: () => 0, minDist: 4, maxDist: 8, blocked: wall });
console.log(spot.x, spot.z, spot.yaw); // dry, open, and turned to it
const picker = createSpotPicker();
console.log(picker.pick('boatman', 3).total); // 3: each once before one comes again
```

**Gives back:** `pick`, `exportState`, `importState`, `reset`.

## A large search index, small on its way to the visitor

`packSearchIndex` of `runtime/search/search-index-pack.js` ([A page](page.md)). The index of a world's search, packed small for the way to the visitor: gathered while the world's page is built, sent as plain numbers and words, and unpacked when the search first opens. What is said often (a space, the name of a place, a sort) stands once in a table, a spot by its distance from its space's middle.

```js
import { packSearchIndex, unpackSearchIndex } from 'roamwright/runtime/search/search-index-pack.js';

const mill = { name: 'The Mill', kind: 'building', spots: [{ space: 'vale', place: 'Millbrook', x: 112, z: 40, target: 'place' }] };
const packed = packSearchIndex([mill], { originOf: () => [100, 0] }); // as the page is built; it can be written as JSON
const entries = unpackSearchIndex(packed); // on the page: what createWorldSearch takes
```

**Gives back:** Tables of the spaces (`s`), their middles (`o`), places (`p`), kinds (`k`), targets (`t`) and references (`r`), the spots (`u`) and the entries (`e`): plain data.

## A search box over my world that leads to a place by its name

`createWorldSearchBox` of `runtime/search/world-search-box.js` ([A page](page.md)). Generic in-place floating world search combobox, scrollable 8-row listbox, nearest-name fallback, WAI-ARIA roles, keyboard navigation, and compact arrival banner with an "Another" action.

```js
import { createWorldSearchBox } from 'roamwright/runtime/search/world-search-box.js';

const places = [{ name: 'Harbour' }];
const box = createWorldSearchBox({ mount: document.body, search: text => places.filter(({ name }) => name.includes(text)), onPick() {} });
```

**Gives back:** `box`, `input`, `list`, `banner`, `open`, `close`, `toggle`, `isOpen`, `setQuery`, `showBanner`, `hideBanner`, `dispose`. **Ends:** `dispose()`.

## A search index gathered from the world's data, each name and each spot once

`createSearchGatherer` of `runtime/search/search-index-gather.js` ([A page](page.md)). Gathers the entries of a world's search from the world's own data: one entry for a name however often it is met, and one spot for whoever stands together. For the build of a page, whose index `packSearchIndex` (`runtime/search/search-index-pack.js`) then packs.

```js
import { createSearchGatherer } from 'roamwright/runtime/search/search-index-gather.js';

const { entry, addSpot, entries } = createSearchGatherer({ placeOf: () => 'Millbrook' });
addSpot(entry('mill', 'The Mill', 'building'), { space: 'vale', x: 12, z: 40 });
addSpot(entry('ann', 'Ann', 'person', { aliases: ['the miller'] }), { space: 'vale', x: 14, z: 41, target: 'person', ref: 'ann' });
entries(); // what packSearchIndex takes
```

**Gives back:** - `entry(key, name, kind, { aliases, large, fly })`: the entry of a key, made if it is not there yet; what is said of it again is added. - `addSpot(entry, { space, x, z, place, target, ref, book, chapter }, { standing, apart })`: a spot of it. `standing` (true): it is there whenever one comes, not only in a scene; an entry's `standing` counts them. - `entries()`: what `packSearchIndex` takes. Who stands in the world is looked for where they stand; the spots of scenes are only those of a name found nowhere else.

## A search that finds a name in the world and takes the visitor there

`createWorldSearch` of `runtime/search/world-search-page.js` ([A page](page.md)). A world's search, whole: a magnifying glass and a key that open a box over the world, names found by near spelling and half-typed words, the way to whatever was picked, and a line at the page's lower edge that says where one is, with "Another" for a name that stands in more places than one. A world gives it its names and its visitor.

```js
import { createWorldSearch } from 'roamwright/runtime/search/world-search-page.js';

const search = createWorldSearch({
  entries: [
    { name: 'The Old Mill', kind: 'Mill', x: 60, z: -40 },
    { name: 'Bram the ferryman', kind: 'Person', aliases: ['boatman'], spots: [{ x: 4, z: 9, place: 'The quay' }, { x: 50, z: -38, place: 'The mill' }] },
  ],
  travel: to => console.log(to.name, to.x, to.z),
});
search.open('mill');
```

**Gives back:** `box` is what `createWorldSearchBox` gave; `go` leads to an entry as if picked, or to one spot of it; `arrived` shows the line. **Ends:** `dispose()`. **Costs:** Nothing per frame; the names are put in order when it is made.

## A search that forgives a slip of the finger

`fuzzyScore` of `runtime/search/search.js` ([A page](page.md)). Search by near spelling: a word with a letter wrong, missing or swapped still finds its text.

```js
import { fuzzyScore, searchWords } from 'roamwright/runtime/search/search.js';

const query = searchWords('harbor');
fuzzyScore(query, searchWords('The Old Harbour'), searchWords('Where the ships lie')); // above 0: it matches
```

**Gives back:** 0 for no match; the larger, the better.

## A search that is fetched when it is first opened, and loses no letter typed meanwhile

`createSearchDoor` of `runtime/search/search-door.js` ([A page](page.md)). The way to a search that is not there yet. The page starts with this alone; the search itself, with its index, is fetched when the visitor first asks for it. What they type meanwhile is kept for it, and kept from the world's own keys.

```js
import { createSearchDoor } from 'roamwright/runtime/search/search-door.js';

const door = createSearchDoor({
  fetch: () => import('./my-search.js').then(({ makeSearch }) => makeSearch()), // gives what createWorldSearch gives
  button: document.querySelector('#search'),
});
door.open();
```

**Gives back:** `close` and `hideBanner` say whether there was anything to put away, `clear` does both. `get` fetches the search with nobody waiting for it; `search` is it once it is here.

## Meeting the one who was looked for: from how far, past whom, on a roof or in the air

`standRange` of `runtime/search/search-arrival.js` ([A page](page.md)). What a visitor needs at the end of a search, when the one they looked for may have moved, stands among others, sits on a roof or flies: which of several is nearest, from how far each sort of thing is seen well, who stands in the way, and where one meets a flyer. The spot itself is found by `findStandSpot`.

```js
import { othersAbout, standRange } from 'roamwright/runtime/search/search-arrival.js';
import { findStandSpot } from 'roamwright/runtime/search/world-search-spot.js';

const people = [{ x: 4, z: 9 }, { x: 5, z: 11 }];
const { minDist, maxDist, targetHeight } = standRange('ship'); // from 7 to 14 metres off, looking 3.2 metres up it
const others = othersAbout(people, people[0], 12);
findStandSpot({ target: people[0], ground: () => 0, minDist, maxDist, targetHeight, sightBlocked: others.between });
```

**Gives back:** For `findStandSpot`.

## Names found though they are misspelt or half typed

`createWorldSearchIndex` of `runtime/search/world-search.js` ([A page](page.md)). Generic world search index and fuzzy matcher with typo, accent, and apostrophe tolerance.

```js
import { createWorldSearchIndex } from 'roamwright/runtime/search/world-search.js';

const index = createWorldSearchIndex([
  { id: 'mill', name: 'The Old Mill', kind: 'Mill', aliases: [], spots: [{ x: 40, z: -20 }] },
  { id: 'inn', name: 'The Grey Goose', kind: 'Inn', aliases: ['tavern'], spots: [{ x: 4, z: 9 }] },
]);
console.log(index.search('tavrn').matches.length + index.search('mil').matches.length);
```

**Gives back:** `entries`, `byId`, `search`.

## The look of the search box over a world

`addWorldSearchStyle` of `runtime/search/world-search-style.js` ([A page](page.md)). Lazy-injected scoped stylesheet for the floating world search box and arrival banner. Uses no backdrop blur or blend modes over the 3D scene; it has the page's look (`runtime/pages/page-theme.js`), or one of its own by `--ws-*` custom properties.

```js
import { addWorldSearchStyle } from 'roamwright/runtime/search/world-search-style.js';

addWorldSearchStyle(document);
```
