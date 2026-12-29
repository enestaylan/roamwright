---
title: geometry/meshes
---

# geometry/meshes

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/meshes/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A cut stone whose every face catches the light on its own

`flatNormals` of `geometry/meshes/part-ops.js` ([Matter and motion](matter.md)). Typed-array part operations shared with GeometryBuilder: four-byte GPU padding and per-triangle flat face normals.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { flatNormals } from 'roamwright/geometry/meshes/part-ops.js';

const builder = new GeometryBuilder();
builder.box(0, 0.5, 0, 1, 1, 1, [0.2, 0.2, 0.22]);
const stone = geometryOf(flatNormals(builder.parts()));
```

## A mesh made smaller by keeping each point that is used twice only once

`indexParts` of `geometry/meshes/index-parts.js` ([Matter and motion](matter.md)). Finds the vertices of a shape that are exactly alike and keeps each once.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { indexParts } from 'roamwright/geometry/meshes/index-parts.js';

const builder = new GeometryBuilder();
builder.box(0, 0.5, 0, 1, 1, 1, [0.4, 0.4, 0.38]);
const { position, index } = indexParts({ position: new Float32Array(builder.p), normal: new Float32Array(builder.n) });
```

**Gives back:** The attributes with each vertex once, and `index`.

## A mesh of something that stands still, with its shadow, in one line

`stillMesh` of `geometry/meshes/still-mesh.js` ([Matter and motion](matter.md)). Helper creating a mesh with shadow defaults, optional static-caster layer marking, and configurable `matrixAutoUpdate` (enabled by default so subsequent `position`/`rotation`/`scale` edits take effect without manual `updateMatrix()` calls).

```js
import { stillMesh } from 'roamwright/geometry/meshes/still-mesh.js';

scene.add(stillMesh(geometry, material));
```

## Glowing lines round a house or a thing

`createOutlineRecorder` of `geometry/meshes/outline-segments.js` ([Matter and motion](matter.md)). Collects the edges of buildings and props that may be drawn as glowing lines round them.

```js
import { createOutlineRecorder } from 'roamwright/geometry/meshes/outline-segments.js';

const lines = createOutlineRecorder(); // while a world is built
lines.path('gate', [[0, 0, 0], [0, 3, 0], [2, 3, 0], [2, 0, 0]]);
lines.outlines.get('gate'); // the two ends of each line, six numbers
```

**Gives back:** `path`, `ring` and `rectangle` add lines; `drain` and `merge` hand them over; `outlines` and `shines` hold them.

## One geometry's buffers shared by several meshes, or arrays made on a worker turned into a geometry

`geometryView` of `geometry/meshes/geometry-view.js` ([Matter and motion](matter.md)). Turn builder arrays into BufferGeometry, and share a source geometry's buffers under a view's own identity. Kept apart from the larger coloured-part builder so disposal can also find a view's source.

```js
import * as THREE from 'three';
import { geometryView } from 'roamwright/geometry/meshes/geometry-view.js';

const crate = new THREE.BoxGeometry(1, 1, 1),
  shared = geometryView(crate); // its own identity, the same buffers on the card
```

## Several geometries of one material as one mesh

`joinGeometries` of `geometry/meshes/joined-geometry.js` ([Parts](part.md)). Several geometries as one, so that what is always seen together is one draw: the parts of a wall that stand until it falls, the pieces of a cart.

```js
import { BoxGeometry } from 'three';
import { joinGeometries } from 'roamwright/geometry/meshes/joined-geometry.js';

const post = new BoxGeometry(0.2, 2, 0.2),
  gate = joinGeometries([post, post.clone().translate(1.6, 0, 0)]);
```

**Gives back:** A new geometry sharing no source arrays.

## Shadows that are drawn once for what never moves

`markStill` of `geometry/meshes/still-mark.js` ([Matter and motion](matter.md)). The mark of a thing that stands still: a layer of its mesh, by which the cached shadows take it once and leave it out after.

```js
import * as THREE from 'three';
import { markStill } from 'roamwright/geometry/meshes/still-mark.js';

const house = new THREE.Mesh(geometry, material);
markStill(house); // the shadows keep it until something is built or taken away
```

## Whether anything built flickers because two faces lie in one plane

`createPlaneFinder` of `geometry/meshes/one-plane.js` ([Matter and motion](matter.md)). Faces that lie over each other in one plane, or nearer to each other than the card's depth can tell from where they are seen: there each pixel is now of the one and now of the other, and the place flickers as one moves. Bodies go in as triangles, pairs of faces come out with their place and size. Worker-safe.

```js
import { createPlaneFinder } from 'roamwright/geometry/meshes/one-plane.js';

const finder = createPlaneFinder({ reach: 60 }),
  squareAt = (y, side) => [0, y, 0, 0, y, side, side, y, side, 0, y, 0, side, y, side, side, y, 0]; // two triangles, seen from above
finder.add({ name: 'table', position: squareAt(0.75, 1), look: 0x8a5a33 });
finder.add({ name: 'cloth', position: squareAt(0.75, 0.6), look: 0xffffff });
for (const { bodies, at, area, gap } of finder.find()) console.log(bodies.join(' and '), at, area, gap);
```

**Gives back:** `add` takes a body: its `name`; its `position`, three numbers a corner, and its `index`, if it has one; `matrix`, sixteen numbers that lay it, if any; `look`, the colour of its faces as one number, or `lookAt(corner)` that gives the colour at one; `stuff`, what it is of, and `light`, by what it is lit: two faces of one stuff, colour and light may lie over each other unseen; `isDouble`, seen from both sides; `lift`, how many steps of the depth buffer it is drawn nearer than it lies (a material's `polygonOffset`); `group`, bodies of one group are not held against each other. `find` gives the pairs, the largest first: `{ bodies, stuffs, lights, colours, at, from, to, wide, area, gap, normal, places }`, `at` a point of the largest shared piece, `from` and `to` the corners of the box round all of them, `gap` the least distance in metres, `area` all they share in square metres, `places` how many pieces it is in.

## Whether anything built flickers because two faces lie in one plane

`createPlaneFinder` of `geometry/meshes/zz-old-plane.js` ([Matter and motion](matter.md)). Faces that lie over each other in one plane, or nearer to each other than the card's depth can tell from where they are seen: there each pixel is now of the one and now of the other, and the place flickers as one moves. Bodies go in as triangles, pairs of faces come out with their place and size. Worker-safe.

```js
import { createPlaneFinder } from 'roamwright/geometry/meshes/zz-old-plane.js';

const finder = createPlaneFinder({ reach: 60 }),
  squareAt = (y, side) => [0, y, 0, 0, y, side, side, y, side, 0, y, 0, side, y, side, side, y, 0]; // two triangles, seen from above
finder.add({ name: 'table', position: squareAt(0.75, 1), look: 0x8a5a33 });
finder.add({ name: 'cloth', position: squareAt(0.75, 0.6), look: 0xffffff });
for (const { bodies, at, area, gap } of finder.find()) console.log(bodies.join(' and '), at, area, gap);
```

**Gives back:** `add` takes a body: its `name`; its `position`, three numbers a corner, and its `index`, if it has one; `matrix`, sixteen numbers that lay it, if any; `look`, the colour of its faces as one number, or `lookAt(corner)` that gives the colour at one; `stuff`, what it is of, and `light`, by what it is lit: two faces of one stuff, colour and light may lie over each other unseen; `isDouble`, seen from both sides; `lift`, how many steps of the depth buffer it is drawn nearer than it lies (a material's `polygonOffset`); `group`, bodies of one group are not held against each other. `find` gives the pairs, the largest first: `{ bodies, stuffs, lights, colours, at, from, to, wide, area, gap, normal, places }`, `at` a point of the largest shared piece, `from` and `to` the corners of the box round all of them, `gap` the least distance in metres, `area` all they share in square metres, `places` how many pieces it is in.

## Whether anything built flickers because two faces lie in one plane

`createPlaneFinder` of `geometry/meshes/zz-was-plane.js` ([Matter and motion](matter.md)). Faces that lie over each other in one plane, or nearer to each other than the card's depth can tell from where they are seen: there each pixel is now of the one and now of the other, and the place flickers as one moves. Bodies go in as triangles, pairs of faces come out with their place and size. Worker-safe.

```js
import { createPlaneFinder } from 'roamwright/geometry/meshes/zz-was-plane.js';

const finder = createPlaneFinder({ reach: 60 }),
  squareAt = (y, side) => [0, y, 0, 0, y, side, side, y, side, 0, y, 0, side, y, side, side, y, 0]; // two triangles, seen from above
finder.add({ name: 'table', position: squareAt(0.75, 1), look: 0x8a5a33 });
finder.add({ name: 'cloth', position: squareAt(0.75, 0.6), look: 0xffffff });
for (const { bodies, at, area, gap } of finder.find()) console.log(bodies.join(' and '), at, area, gap);
```

**Gives back:** `add` takes a body: its `name`; its `position`, three numbers a corner, and its `index`, if it has one; `matrix`, sixteen numbers that lay it, if any; `look`, the colour of its faces as one number, or `lookAt(corner)` that gives the colour at one; `stuff`, what it is of, and `light`, by what it is lit: two faces of one stuff, colour and light may lie over each other unseen; `isDouble`, seen from both sides; `lift`, how many steps of the depth buffer it is drawn nearer than it lies (a material's `polygonOffset`); `group`, bodies of one group are not held against each other. `find` gives the pairs, the largest first: `{ bodies, stuffs, lights, colours, at, from, to, wide, area, gap, normal, places }`, `at` a point of the largest shared piece, `from` and `to` the corners of the box round all of them, `gap` the least distance in metres, `area` all they share in square metres, `places` how many pieces it is in.

## Public, without an example yet

- `geometry/meshes/convex-cut.js`: Convex bodies cut by planes: how a stone parts along its joints and loses its corners.
- `geometry/meshes/cut-mesh.js`: Cuts a mesh's triangles across, slab by slab, for a thing that breaks: each piece keeps every number of its corners (colour, place in a texture), and tells what box it fills and how wide the breaks at its two ends are.
- `geometry/meshes/cut-shell.js`: A smooth shell that is cut along lines, as sheet metal is: a grid laid on a cube is carried by a function to the form of a thing, made finer where an outline runs and cut along it, so that every pane, lamp and gap has an edge as sharp as its outline while the light still runs over the whole as over one skin.
- `geometry/meshes/mesh-divide.js`: A net made finer where it is asked to be, and round as it was: some sides of its triangles halved, and the triangles divided to suit.
- `geometry/meshes/mesh-even.js`: Evens the triangles of a mesh lying on a smooth surface, so that light runs over it without a facet or a streak: the edge two triangles share is turned where the other way across them makes better shaped ones, and each point is drawn along the surface to the middle of those round it.
- `geometry/meshes/mesh-thin.js`: Thins a mesh to a number of triangles, keeping its shape: the edge whose loss moves the surface least goes first (the sum of squared distances to the planes each point stands for, Garland and Heckbert's measure), in passes under a rising limit rather than one at a time in order, so that a skin of tens of thousands of triangles is thinned in tens of milliseconds.
- `geometry/meshes/number-text.js`: Whole numbers as text: each a character, those near nought the shortest ones, so that measures written as small differences can be kept in a script and squeeze well on their way to the page.
- `geometry/meshes/panel-outlines.js`: Outlines to cut panels by, as distances: metres from a place to the outline, below 0 inside.
- `geometry/meshes/part-ranges.js`: Joins the arrays of several shapes into one, or puts one between two others.
- `geometry/meshes/quad-parts.js`: The triangles of shapes built of four-cornered faces only.
- `geometry/meshes/shade-index.js`: The mesh a detailed one casts its shade with: a coarser run of corners over the same points.
- `geometry/meshes/smooth-normals.js`: Smooth vertex normals for a mesh re-laid every frame (a wave's front, a cloth): the same sums as Three.js's `computeVertexNormals` (each triangle's unnormalised face normal added to its three corners, then each normalised), written straight into the geometry's typed arrays, with no vector objects and no per-vertex calls, several times faster.
- `geometry/meshes/straight-cuts.js`: Cuts for a coarse shell (`cut-shell.js`): outlines of straight pieces as lines, each cut from corner to corner and no farther.
- `geometry/meshes/triangle-tiles.js`: Splits a large indexed mesh into tiles of nearby triangles, so that a renderer's frustum test can leave out the tiles a view does not take in.
- `geometry/meshes/vertex-cluster.js`: Makes a shape coarser for the distance by drawing its points together, no farther than would be seen.
