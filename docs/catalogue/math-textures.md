---
title: math/textures
---

# math/textures

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `math/textures/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## Public, without an example yet

- `math/textures/building-textures.js`: The tiles of what is built, as fills by name: cut stone, rubble, plaster, planks, roof tiles, a timber's grain and woven cloth.
- `math/textures/cloth-textures.js`: Tiles for woven cloth, worked out in code: the weave itself, the long folds of a hanging garment, and the crumple of worn cloth.
- `math/textures/cloud-textures.js`: The two tiles a sky's clouds are cut from, worked out in code: a flat field of cover and a block of billows for volumetric clouds.
- `math/textures/forest-mural.js`: Procedural wall-painting pixel fill: a dark ancient forest of thick conifers painted back to front in soft brush dabs and strokes on old ochre plaster, with glowing eyes and low hulking beasts among the boles, then aged with fading, hairline cracks, ceiling soot and flaking plaster (alpha 0 where the paint has fallen away).
- `math/textures/fractured-rock.js`: The tile of a broken rock face: what a hammer or a frost leaves.
- `math/textures/frieze-figures.js`: The figures of a painted procession: soldiers, horsemen, a ruler on a throne with those who wait on one, gift bearers and galleys, all in profile facing right, and the borders that run over and under them.
- `math/textures/glazed-tiles.js`: A picture fired on square tiles: the grout between them, a glaze that thins towards each tile's edge, no two tiles quite one colour, crazing, chipped corners and lost faces that show the clay, grime low down and streaks where rain runs.
- `math/textures/letter-texels.js`: Capitals and figures as a small picture of distances, each drawn with a few strokes: for number plates, line numbers and other short lettering that a shader sets itself.
- `math/textures/outlined-painting.js`: A picture painted as outlined shapes: ellipses, limbs and polygons, each a flat colour with a dark line round it and smoothed edges, laid one over another as a tile painter or a sign painter works.
- `math/textures/particle-noise.js`: The one sheet of noise that smoke, dust and flames are cut from.
- `math/textures/surface-textures.js`: Tiles for the surfaces a world is built of, worked out in code: masonry, plaster, roof tiles, rock, planks, foliage, ground, roads, brick and ice.
  - `math/textures/cell-edge.js`: Cracked and cobbled patterns: how far a point is from the edge of its cell, in a pattern of jittered cells that tiles.

## Inner parts that several share

- `math/textures/rock-texture.js`: A tile of rock for a shader to weather a surface with: its grain, its cracks and where it has worn, one in each colour channel.
