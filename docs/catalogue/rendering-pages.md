---
title: rendering/pages
---

# rendering/pages

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/pages/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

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

## Public, without an example yet

- `rendering/pages/portrait-studio.js`: Offscreen 3D portrait studio for rendering character and creature headshots to cached image data URLs over a soft radial studio backdrop.
- `rendering/pages/title-backdrop-figures.js`: Far things to set in a title backdrop's picture (`createTitleBackdrop`): a column of dust climbing from a desert, a shore of dunes with glittering water beside it, a ship under sail, a mountain adrift in the air, and a winged beast that beats and glides.
- `rendering/pages/title-backdrop-sprites.js`: Procedural 2D Canvas sprite painters and ridge noise for parallax title backdrops: multi-octave 1D value noise, sky gradients, cumulus cloud banks, sunlit mountain ranges with snow bands, and a finishing wash/veil for legible foreground typography.
- `rendering/pages/title-boats.js`: Boats far off on a title's water (the `boats` of `TITLE_LAYERS`), each drawn once from the side on a canvas of its own: a lateen under sail, a galley with its oars, a ferry with her decks, a rowing boat.
- `rendering/pages/title-buildings.js`: What a town on a title's picture is drawn of (the `skyline` of `TITLE_LAYERS`), each told as a row by its `form`: rows of houses, a tower by its profile, domes with minarets, high buildings with lit windows, long low ones, a town wall, a bridge, trees, a statue.
  - `rendering/pages/title-shapes.js`: The few strokes that a title's town is drawn with: a shape by its corners, a box, an oval, and the light and the shade laid over one.
  - `rendering/pages/title-statue.js`: A statue on a title's picture: someone in a coat on a stepped plinth, with shoulders, arms and legs in a person's proportions, and, where asked for, a pillar with books beside them under one hand.
  - `rendering/pages/title-trees.js`: The trees of a title's picture, each kind a silhouette in two greens, its light from the left: `round`, `broad`, `oval`, `cypress`, `poplar` and `pine`.
- `rendering/pages/title-city-layers.js`: What a title's picture of a town is made of, told as rows by their `kind` beside the land and sky of `title-layers.js`: soft hills, the air between near and far, water that glitters, a skyline with its reflection, boats, gulls, and walls of light.
- `rendering/pages/title-layers.js`: What a title's sky is made of (`createTitleBackdrop`), each told as a row by its `kind`: the sky itself, ranges of mountains, a shore of dunes, clouds, ships under sail, a column of dust, a mountain adrift, winged beasts; and of a town, hills, water, its skyline, boats and gulls (`title-city-layers.js`).
