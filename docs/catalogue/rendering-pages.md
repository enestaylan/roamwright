---
title: rendering/pages
---

# rendering/pages

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/pages/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A far ship, a dragon or a floating mountain on the title's sky

`drawWingedBeast` of `rendering/pages/title-backdrop-figures.js` ([A page](page.md)). Far things to set in a title backdrop's picture (`createTitleBackdrop`): a column of dust climbing from a desert, a shore of dunes with glittering water beside it, a ship under sail, a mountain adrift in the air, and a winged beast that beats and glides. The first four are painted once, each on a canvas of its own; the beast is drawn anew each frame.

```js
import { drawWingedBeast } from 'roamwright/rendering/pages/title-backdrop-figures.js';

const pen = canvas.getContext('2d');
drawWingedBeast(pen, { x: 300, y: 120, span: 80, flap: 0.4, bend: 0.2 });
```

## A living sky behind the title: clouds, mountains, ships, beasts

`createTitleBackdrop` of `rendering/pages/title-backdrop.js` ([A page](page.md)). The sky behind a title, painted on a canvas and alive: clouds, ships and beasts go over it, mountains and shores stand in it. What is in it is a list of rows; without one it is a clear morning over two ranges, with clouds.

```js
import { createTitleBackdrop } from 'roamwright/rendering/pages/title-backdrop.js';

const sky = createTitleBackdrop(canvas, {
  layers: [{ kind: 'sky' }, { kind: 'range', rock: '#8a7f92' }, { kind: 'shore' }, { kind: 'ships', count: 3 }, { kind: 'clouds' }],
});
sky.stop(url => (curtain.style.backgroundImage = `url(${url})`)); // its last frame stays as a picture
```

**Gives back:** `freeze`, `stop`.

## A sail or a galley far out on a title's water

`paintBoat` of `rendering/pages/title-boats.js` ([A page](page.md)). Boats far off on a title's water (the `boats` of `TITLE_LAYERS`), each drawn once from the side on a canvas of its own: a lateen under sail, a galley with its oars, a ferry with her decks, a rowing boat.

```js
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { paintBoat } from 'roamwright/rendering/pages/title-boats.js';

const boat = paintBoat(120, mulberry32(4), { form: 'lateen', hulls: ['#4a3626', '#a03c2c'], sails: ['#f0e4cc', '#c8b48c'] });
```

**Gives back:** It floats a little over its lower edge.

## A small picture of each person's face for a page

`convertPortraitPixels` of `rendering/pages/portrait-studio.js` ([A page](page.md)). Offscreen 3D portrait studio for rendering character and creature headshots to cached image data URLs over a soft radial studio backdrop. Preserves and restores the actor's scene parent, transform, visibility, LOD flags, and renderer target/clear state cleanly.

```js
import { convertPortraitPixels } from 'roamwright/rendering/pages/portrait-studio.js';

const linear = new Uint8Array(4).fill(255);
const seen = convertPortraitPixels(linear, 1, new Uint8ClampedArray(4)); // of one read back from the card
```

**Gives back:** Number of pixels with `alpha > 8`.

## A title with a town, its hills and its water

`TITLE_CITY_LAYERS` of `rendering/pages/title-city-layers.js` ([A page](page.md)). What a title's picture of a town is made of, told as rows by their `kind` beside the land and sky of `title-layers.js`: soft hills, the air between near and far, water that glitters, a skyline with its reflection, boats, gulls, and walls of light. `TITLE_LAYERS` holds them with the others.

```js
import { TITLE_CITY_LAYERS } from 'roamwright/rendering/pages/title-city-layers.js';

const kinds = Object.keys(TITLE_CITY_LAYERS);
```

## A world's title and its drawn background, there before the world's script

`openTitle` of `rendering/pages/open-title.js` ([A page](page.md)). The title that a world's page opens on: its words, its drawn background and the bar, there before the world's own script has come. A page calls it in a script of its own, ahead of the world's, with the data of the title; a build of the site writes that script and the words into the page itself, so that they are seen with its first bytes. `createWorld` then tells its steps on that title and fades it over the finished picture.

```js
import { openTitle } from 'roamwright/rendering/pages/open-title.js';

openTitle({
  name: 'Haven',
  sub: 'A small town by the water',
  backdrop: { layers: [{ kind: 'sky' }, { kind: 'water' }, { kind: 'skyline', of: [{ form: 'houses' }, { form: 'tower', x: 0.8 }] }] },
});
```

**Gives back:** The title.

## Clouds and mountains painted for a title's picture

`createCanvasSprite` of `rendering/pages/title-backdrop-sprites.js` ([A page](page.md)). Procedural 2D Canvas sprite painters and ridge noise for parallax title backdrops: multi-octave 1D value noise, sky gradients, cumulus cloud banks, sunlit mountain ranges with snow bands, and a finishing wash/veil for legible foreground typography.

```js
import { createCanvasSprite } from 'roamwright/rendering/pages/title-backdrop-sprites.js';

const cloud = createCanvasSprite(200, 80, (pen, wide, high) => pen.fillRect(0, 0, wide, high));
```

## Portraits for lists and cards, taken only of who is on screen

`createPortraitGallery` of `rendering/pages/portrait-gallery.js` ([A page](page.md)). Portraits for the lists and cards of a page: a painted picture where there is one, else a photograph from the portrait studio, taken one at a time and only for the cards that are on screen.

```js
import { createPortraitGallery } from 'roamwright/rendering/pages/portrait-gallery.js';

const portraits = createPortraitGallery({
  renderer,
  loadFaces: async () => ({ FACES: {}, FACE_OF: {} }), // painted pictures, where there are any
  withActor: async (id, take) => take({ group: scene, height: 1.8 }), // else a figure stands for its photograph
  painted: async () => {},
});
console.log(typeof portraits);
```

**Gives back:** Whether the painted pictures are there; their fetch; the painted picture of an id as a data URL, or ''; any picture of an id, or '' when there is none or `current` says it is no longer wanted; and the watch over the elements of `body` with `data-portrait`, each replaced by its picture once seen.

## What a title's sky can hold: clouds, birds, mountains, a shore

`TITLE_LAYERS` of `rendering/pages/title-layers.js` ([A page](page.md)). What a title's sky is made of (`createTitleBackdrop`), each told as a row by its `kind`: the sky itself, ranges of mountains, a shore of dunes, clouds, ships under sail, a column of dust, a mountain adrift, winged beasts; and of a town, hills, water, its skyline, boats and gulls (`title-city-layers.js`). Each has its size, pace and colours by itself, and its place from the back to the front (`depth`); a row changes what it likes. Lengths are shares of the picture: its width for what goes across, its height for what goes down, and for the size of a thing its `unit`, the lesser of its width and 1.6 times its height.

```js
import { TITLE_LAYERS } from 'roamwright/rendering/pages/title-layers.js';

const kinds = Object.keys(TITLE_LAYERS);
```

## Which houses, towers and domes a title's skyline can have

`TITLE_BUILDINGS` of `rendering/pages/title-buildings.js` ([A page](page.md)). What a town on a title's picture is drawn of (the `skyline` of `TITLE_LAYERS`), each told as a row by its `form`: rows of houses, a tower by its profile, domes with minarets, high buildings with lit windows, long low ones, a town wall, a bridge, trees, a statue. All are drawn as shapes at the picture's own size, lit from the left, so that they are sharp on any screen.

```js
import { TITLE_BUILDINGS } from 'roamwright/rendering/pages/title-buildings.js';

const forms = Object.keys(TITLE_BUILDINGS);
```

**Made of:**

- `rendering/pages/title-shapes.js`: The few strokes that a title's town is drawn with: a shape by its corners, a box, an oval, and the light and the shade laid over one.
- `rendering/pages/title-statue.js`: A statue on a title's picture: someone in a coat on a stepped plinth, with shoulders, arms and legs in a person's proportions, and, where asked for, a pillar with books beside them under one hand.
- `rendering/pages/title-trees.js`: The trees of a title's picture, each kind a silhouette in two greens, its light from the left: `round`, `broad`, `oval`, `cypress`, `poplar` and `pine`.
