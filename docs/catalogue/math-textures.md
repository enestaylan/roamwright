---
title: math/textures
---

# math/textures

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/textures/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A frieze of soldiers, horsemen and a king on his throne for a palace wall

`createFriezeFigures` of `math/textures/frieze-figures.js` ([Matter and motion](matter.md)). The figures of a painted procession: soldiers, horsemen, a ruler on a throne with those who wait on one, gift bearers and galleys, all in profile facing right, and the borders that run over and under them. Each is laid on a sheet opened with `createOutlinedPainting`, on the line it stands on. Worker-safe.

```js
import { createFriezeFigures } from 'roamwright/math/textures/frieze-figures.js';
import { createOutlinedPainting } from 'roamwright/math/textures/outlined-painting.js';

const sheet = createOutlinedPainting({ width: 320, height: 256 });
const { soldier, rider } = createFriezeFigures(sheet, {});
soldier(60, 230); // where he stands, pixels
rider(190, 230);
```

**Gives back:** `soldier`, `horse`, `rider`, `bearer`, `ruler`, `attendant`, `galley`, `rosettes`, `chevrons`.

## A picture on a wall of glazed tiles, crazed and chipped with age

`glazedTiles` of `math/textures/glazed-tiles.js` ([Matter and motion](matter.md)). A picture fired on square tiles: the grout between them, a glaze that thins towards each tile's edge, no two tiles quite one colour, crazing, chipped corners and lost faces that show the clay, grime low down and streaks where rain runs. Worker-safe.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { glazedTiles } from 'roamwright/math/textures/glazed-tiles.js';
import { createOutlinedPainting } from 'roamwright/math/textures/outlined-painting.js';

const picture = createOutlinedPainting({ width: 128, height: 128 });
picture.ellipse(64, 64, 40, 30, { colour: [40, 90, 160] });
const tiles = glazedTiles(picture, { noise: createNoise(3), hash: createHash(3), tile: 32 });
```

**Gives back:** The sheet at `u` across and `v` down, 0 to 1, into `out`, sRGB 0 to 255.

## An old wall painting of a dark forest, its plaster flaking

`createForestMural` of `math/textures/forest-mural.js` ([Matter and motion](matter.md)). Procedural wall-painting pixel fill: a dark ancient forest of thick conifers painted back to front in soft brush dabs and strokes on old ochre plaster, with glowing eyes and low hulking beasts among the boles, then aged with fading, hairline cracks, ceiling soot and flaking plaster (alpha 0 where the paint has fallen away). Tiles seamlessly left to right. Worker-safe.

```js
import { createForestMural } from 'roamwright/math/textures/forest-mural.js';

const paint = createForestMural({ size: 64, seed: 5 });
const pixel = [0, 0, 0, 0];
paint(0.3, 0.6, pixel);
```

## Freshly broken rock, with flat faces, ledges and cracks

`fracturedRock` of `math/textures/fractured-rock.js` ([Matter and motion](matter.md)). The tile of a broken rock face: what a hammer or a frost leaves. Flat facets of many sizes meet in creases, ledges run a little way along the bed and die out, and the odd crease between two facets stands open; nowhere is there a net of lines drawn over something smooth. It holds how the face slopes rather than how high it stands, so that a surface can be lit by it at any distance: far off, the card's own smaller copies of the tile average the slopes away instead of turning them into a stipple.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { fracturedRock } from 'roamwright/math/textures/fractured-rock.js';
import { fillPixels } from 'roamwright/math/textures/surface-textures.js';

const pixels = fillPixels({ size: 64, make: fracturedRock({ noise: createNoise(7), hash2: createHash(7) }) });
```

**Gives back:** For the place (u, v) it writes the slope along u and along v (128 is level, 0 and 255 are `STEEPEST`) and the stone's own tone, 128 on the average and darker in its cracks.

## Grain, cracks and worn edges for a stone shader, in one small texture

`createRockTexture` of `math/textures/rock-texture.js` ([Matter and motion](matter.md)). A tile of rock for a shader to weather a surface with: its grain, its cracks and where it has worn, one in each colour channel.

```js
import { createRockTexture } from 'roamwright/math/textures/rock-texture.js';

const fill = createRockTexture(71);
const pixel = [0, 0, 0];
fill(0.25, 0.75, pixel); // grain, cracks, wear
```

**Gives back:** A fill for a texture maker: writes bytes for R, G and B at (u, v).

## Masonry, roof tiles, planks, brick and earth to cover walls and ground, made in code

`createSurfaceTextures` of `math/textures/surface-textures.js` ([Matter and motion](matter.md)). Tiles for the surfaces a world is built of, worked out in code: masonry, plaster, roof tiles, rock, planks, foliage, ground, roads, brick and ice.

```js
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createSurfaceTextures, fillPixels } from 'roamwright/math/textures/surface-textures.js';

const { ashlar, roofTiles } = createSurfaceTextures({ noise: createNoise(7), hash2: createHash(7) });
const pixels = fillPixels({ size: 64, make: ashlar });
```

## Number plates, house numbers and line numbers without a font

`letterTexels` of `math/textures/letter-texels.js` ([Matter and motion](matter.md)). Capitals and figures as a small picture of distances, each drawn with a few strokes: for number plates, line numbers and other short lettering that a shader sets itself. Worker-safe.

```js
import { LETTERS, letterTexels } from 'roamwright/math/textures/letter-texels.js';

const { data, width, height } = letterTexels(); // one byte a texel: over 128 is on a stroke
LETTERS.indexOf('7'); // the cell of that figure, counted along the rows from the lowest
```

**Gives back:** One byte a texel, the lowest row first: 128 on a stroke's edge, more on it.

## Stone, plaster, planks and tiles for buildings, painted off the page

`buildingTextureFills` of `math/textures/building-textures.js` ([Matter and motion](matter.md)). The tiles of what is built, as fills by name: cut stone, rubble, plaster, planks, roof tiles, a timber's grain and woven cloth. A worker paints them (`fillPixels`), or the page itself where there is none.

```js
import { buildingTextureFills } from 'roamwright/math/textures/building-textures.js';
import { fillPixels } from 'roamwright/math/textures/surface-textures.js';

const fills = buildingTextureFills({ seed: 4 }),
  pixels = fillPixels(fills.rubble); // four bytes a texel, 512 a side
```

**Gives back:** Each with its `size` in texels, what `make`s it, and its `cost` beside an ordinary job's, as `createTextureFills` takes them.

## The noise my sky's clouds are made of

`createCloudTextures` of `math/textures/cloud-textures.js` ([Matter and motion](matter.md)). The two tiles a sky's clouds are cut from, worked out in code: a flat field of cover and a block of billows for volumetric clouds.

```js
import { createCloudTextures } from 'roamwright/math/textures/cloud-textures.js';

const { field } = createCloudTextures({ seed: 42 });
const cover = [0, 0, 0, 0];
field()(0.25, 0.5, cover); // at a quarter across and half way down the tile
```

**Gives back:** `field` fills the flat tile and `volume` the block, for a texture maker; `coverage(u, v)` gives how much cloud the field holds at one place, for what has to know it off the screen. The fills are slow to work out (every texel sums several octaves), so make them in a worker or behind a loading screen.

## The shapes of smoke, dust and flames without an image file

`particleNoise` of `math/textures/particle-noise.js` ([Matter and motion](matter.md)). The one sheet of noise that smoke, dust and flames are cut from.

```js
import { particleNoise } from 'roamwright/math/textures/particle-noise.js';

const smoke = particleNoise({ size: 64 });
const pixel = [0, 0, 0, 0];
smoke(0.5, 0.5, pixel);
```

**Gives back:** A fill for a texture maker: writes the four bytes at (u, v) into `out`.

## To paint simple figures with a dark outline into a texture, off the page

`createOutlinedPainting` of `math/textures/outlined-painting.js` ([Matter and motion](matter.md)). A picture painted as outlined shapes: ellipses, limbs and polygons, each a flat colour with a dark line round it and smoothed edges, laid one over another as a tile painter or a sign painter works. Worker-safe: numbers in, bytes out.

```js
import { createOutlinedPainting } from 'roamwright/math/textures/outlined-painting.js';

const sheet = createOutlinedPainting({ width: 64, height: 64 });
sheet.ellipse(32, 32, 12, 8, { colour: [180, 60, 40] });
const { pixels } = sheet;
```

**Gives back:** `pixels` holds the sheet, three bytes a pixel, row by row from the top. `band(top, height, ground)`: goes on painting in a band of the sheet, first filled with `ground(x, y)`, a colour for each pixel of it, if given. Nothing painted after leaves the band. It begins as the whole sheet. `ellipse(cx, cy, rx, ry, { colour, line })`: a disc of two radii. `limb([ax, ay, ra], [bx, by, rb], { colour, line })`: a rounded bar from a to b, its half-width going from `ra` to `rb`. `polygon(corners, { colour, line })`: a convex shape, its corners `[x, y, x, y, ...]` in either winding. A `line` of 0 leaves a shape without its outline.

## Woven cloth with threads, folds and creases, with no image file

`createClothTextures` of `math/textures/cloth-textures.js` ([Matter and motion](matter.md)). Tiles for woven cloth, worked out in code: the weave itself, the long folds of a hanging garment, and the crumple of worn cloth.

```js
import { createClothTextures } from 'roamwright/math/textures/cloth-textures.js';
import { fillPixels } from 'roamwright/math/textures/surface-textures.js';

const { weave, folds } = createClothTextures({ seed: 3 });
const pixels = fillPixels({ size: 64, make: weave });
```

**Gives back:** Each fill is called as `fill(u, v, out)` and writes bytes from 0 to 255.

## Inner parts that several share

- `math/textures/cell-edge.js`: Cracked and cobbled patterns: how far a point is from the edge of its cell, in a pattern of jittered cells that tiles.
