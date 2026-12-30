---
title: geometry/cloth
---

# geometry/cloth

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/cloth/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A canvas roof or an awning that sags between four corners

`catenaryCanvas` of `geometry/cloth/catenary-canvas.js` ([Parts](part.md)). Procedural catenary-sagged canvas sheets and grounded contact-occlusion helpers for static geometry builders. Pure typed-array math with zero Three.js dependency so Web Workers and Node tests can call it directly.

```js
import { catenaryCanvas, contactShadowPad } from 'roamwright/geometry/cloth/catenary-canvas.js';

const corners = [[-2, 2.6, -1.5], [2, 2.6, -1.5], [2, 2.1, 1.5], [-2, 2.1, 1.5]];
catenaryCanvas(into, corners, { sag: 0.2, color: [0.62, 0.55, 0.42] });
contactShadowPad(into, { width: 4, depth: 3 }); // the ground under it is darker
```

## A flag, a curtain or a tent's cloth of my own that the wind moves

`clothTag` of `geometry/cloth/cloth-tags.js` ([Matter and motion](matter.md)). What tells the wind how a piece of cloth moves: one number to a vertex, its tag, which says what the piece hangs from and how far off (motion/weather/cloth-wind.js moves it). A tag of 0 is a thing that does not move.

```js
import { CLOTH_HOLD, clothTag } from 'roamwright/geometry/cloth/cloth-tags.js';

const tag = clothTag(CLOTH_HOLD.flown, 0.8); // a corner of a flag 0.8 m from its pole
```

**In `CLOTH_HOLD`:** `hung`, `flown`, `flownBack`, `stretched`, `sail`.

## A line of banners over a street, or a banner on a lamp post

`clothBuilder` of `geometry/cloth/hung-cloth.js` ([Parts](part.md)). Cloth as cloth, for a builder that keeps tags: sheets with folds and a hem that swings, shirts and hose pegged on a line, flags on their poles and canvas stretched over a frame, each vertex tagged with how it is held (motion/weather/cloth-wind.js) so the cloth material moves it in the wind. Every sheet is drawn on both faces. Worker-safe; only a line of banners draws random numbers, from the stream it is given.

```js
import { clothBuilder, hangLampBanner, stringBanners } from 'roamwright/geometry/cloth/hung-cloth.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const cloth = clothBuilder(), // it remembers how the wind moves each point
  random = mulberry32(5);
stringBanners(cloth, [0, 6, 0], [14, 6.4, 0], random);
hangLampBanner({ iron: into, cloth }, { x: 4, y: 0, z: 3, h: 4.2 }, random);
```

**Shown by:** [bilkent/odeon/roof.js](../../examples/bilkent/odeon/roof.js), [camps-shelters.js](../../examples/camps-shelters.js).

## A stretched roof, a tent over a stand or a stage, sheets of cloth hung under a roof against sun and echo

`ribbedRoof` of `geometry/cloth/ribbed-roof.js` ([Parts](part.md)). A roof of cloth over bent ribs, as over an open-air stage or a market: a skin that dips from rib to rib and is cut in a bow at its free edge, and sheets of cloth that hang under it from lines between the ribs. Built into a builder that keeps tags (`clothBuilder`), so that the sheets stir in the wind. Worker-safe.

```js
import { clothBuilder } from 'roamwright/geometry/cloth/hung-cloth.js';
import { ribbedRoof } from 'roamwright/geometry/cloth/ribbed-roof.js';

const rib = z => Array.from({ length: 9 }, (_, i) => [i * 2, 4 + Math.sin((i / 8) * Math.PI) * 3, z]);
const cloth = clothBuilder();
ribbedRoof(cloth, { ribs: [rib(-8), rib(0), rib(8)], sheets: { rows: 5 } });
```

**Gives back:** A place of the skin: the bay, how far from its first rib to its second and how far along them, 0 to 1; and how many sheets hang. **Shown by:** [bilkent/odeon/roof.js](../../examples/bilkent/odeon/roof.js).

## Festival banners on a line across the street, or hung from a lamp post

`bannersAlong` of `geometry/cloth/banner-line.js` ([Parts](part.md)). Banners for a festival street: a line strung across a street between two walls or posts, sagging under the dyed cloths hung along it, and a banner hung from a short bracket on a lamp post. Each gives the line's points and its banners as parts (a unit box's foot, size, turn and colour), so a world sends them to its own builder. Worker-safe: no Three.js.

```js
import { bannersAlong } from 'roamwright/geometry/cloth/banner-line.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { points, banners } = bannersAlong([0, 6, 0], [12, 6.5, 0], mulberry32(4));
```

**Gives back:** The line's points and its banners.
