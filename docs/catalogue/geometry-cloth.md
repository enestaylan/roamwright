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

**Shown by:** [camps-shelters.js](../../examples/camps-shelters.js).

## Public, without an example yet

- `geometry/cloth/banner-line.js`: Banners for a festival street: a line strung across a street between two walls or posts, sagging under the dyed cloths hung along it, and a banner hung from a short bracket on a lamp post.
- `geometry/cloth/cloth-tags.js`: What tells the wind how a piece of cloth moves: one number to a vertex, its tag, which says what the piece hangs from and how far off (motion/weather/cloth-wind.js moves it).
