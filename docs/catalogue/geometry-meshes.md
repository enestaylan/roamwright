---
title: geometry/meshes
---

# geometry/meshes

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/meshes/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A block of stone with broken corners, or split along a joint

`cutBody` of `geometry/meshes/convex-cut.js` ([Matter and motion](matter.md)). Convex bodies cut by planes: how a stone parts along its joints and loses its corners. Pure arithmetic, worker-safe.

```js
import { boxBody, cutBody } from 'roamwright/geometry/meshes/convex-cut.js';

const block = boxBody(0.5, 0, 0.6, 0.4);
const chipped = cutBody(block, [0.577, 0.577, 0.577], 0.6);
```

**Gives back:** The faces of what is left, the cut's own last where it met the body; the points are shared.

## A car's or a machine's body of smooth sheet metal, with doors and windows cut into it

`createCutShell` of `geometry/meshes/cut-shell.js` ([Matter and motion](matter.md)). A smooth shell that is cut along lines, as sheet metal is: a grid laid on a cube is carried by a function to the form of a thing, made finer where an outline runs and cut along it, so that every pane, lamp and gap has an edge as sharp as its outline while the light still runs over the whole as over one skin. Half of it is held; the other half is its mirror. Worker-safe.

```js
import { createCutShell } from 'roamwright/geometry/meshes/cut-shell.js';
import { VehicleMesh } from 'roamwright/geometry/vehicles/vehicle-mesh.js';

const place = ([across, up, back], out) => Object.assign(out, { x: across * 0.8, y: 0.8 + up * 0.5, s: 2 + back * 2 });
const line = [-1, -0.5, 0, 0.5, 1];
const shell = createCutShell({ place, nodes: [[0, 0.5, 1], line, line], sides: ['side', 'top', 'front', 'rear'] });
const wheel = p => Math.hypot(p.s - 1, p.y - 0.4) - 0.3; // metres from the edge of the wheel's opening
const PAINT = { face: 0 };
shell.cut(wheel, 0.05);
shell.emit(new VehicleMesh(), p => (wheel(p) < 0 ? null : PAINT), { lay: ({ x, y, s }, half) => [x * half, y, s] });
```

**Gives back:** The shell; see each function.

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

## A detailed body that casts its shadow cheaply

`shadeIndex` of `geometry/meshes/shade-index.js` ([Matter and motion](matter.md)). The mesh a detailed one casts its shade with: a coarser run of corners over the same points. A shadow map's texel is centimetres broad, so a face's folds and lashes cost it a great deal and show nowhere.

```js
import * as THREE from 'three';
import { shadeIndex } from 'roamwright/geometry/meshes/shade-index.js';

const ball = new THREE.SphereGeometry(1, 48, 32);
const coarse = shadeIndex({ position: ball.attributes.position.array, index: ball.index.array }, 0.25);
```

**Gives back:** Three to a triangle, wound as they were.

## A far version of a building that loses only what nobody would see

`clusterTriangleMesh` of `geometry/meshes/vertex-cluster.js` ([Matter and motion](matter.md)). Makes a shape coarser for the distance by drawing its points together, no farther than would be seen.

```js
import * as THREE from 'three';
import { clusterTriangleMesh } from 'roamwright/geometry/meshes/vertex-cluster.js';

const ball = new THREE.SphereGeometry(4, 40, 30);
const { parts, triangles } = clusterTriangleMesh({ position: ball.attributes.position.array, index: ball.index.array }, { errorAt: 0.3 }); // no point moves further
```

**Gives back:** Simplified arrays and their counts.

## A great mesh of which only what is in view is drawn

`tileTriangles` of `geometry/meshes/triangle-tiles.js` ([Matter and motion](matter.md)). Splits a large indexed mesh into tiles of nearby triangles, so that a renderer's frustum test can leave out the tiles a view does not take in. One wide mesh (a land carried past its edge to the horizon, a sea's sheet, a merged spread of statics) has one bound round all of it and is drawn whole from anywhere inside it; split, only the tiles in view are drawn.

```js
import * as THREE from 'three';
import { tileTriangles } from 'roamwright/geometry/meshes/triangle-tiles.js';

const ground = new THREE.PlaneGeometry(1000, 1000, 100, 100);
const { index, tiles } = tileTriangles(ground.index.array, ground.attributes.position.array, { maxTriangles: 2000 });
```

**Gives back:** `index`: the triangles of the range, reordered tile by tile (the same type as `index` when it is a typed array); each tile's `start` and `count` are index entries into it, and `min`/`max` the box round its vertices.

## A jar, a wall or a column to fall apart in slabs

`cutMesh` of `geometry/meshes/cut-mesh.js` ([Matter and motion](matter.md)). Cuts a mesh's triangles across, slab by slab, for a thing that breaks: each piece keeps every number of its corners (colour, place in a texture), and tells what box it fills and how wide the breaks at its two ends are. No Three.js.

```js
import * as THREE from 'three';
import { cutMesh } from 'roamwright/geometry/meshes/cut-mesh.js';

const position = { array: new THREE.CylinderGeometry(0.2, 0.2, 1).toNonIndexed().attributes.position.array, size: 3 };
const slabs = cutMesh({ position }, [[0, 1, 0, -0.1], [0, 1, 0, 0.2]]);
```

**Gives back:** A piece to a slab, from the lowest up, those with nothing in them left out: its corners; the box it fills; and at its two ends the box round the break there, with how much of that box the break fills (`square`: 1 to its corners, 0.71 when it is round), null where it was not cut.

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

## A mesh of far fewer triangles that keeps its shape

`thinMesh` of `geometry/meshes/mesh-thin.js` ([Matter and motion](matter.md)). Thins a mesh to a number of triangles, keeping its shape: the edge whose loss moves the surface least goes first (the sum of squared distances to the planes each point stands for, Garland and Heckbert's measure), in passes under a rising limit rather than one at a time in order, so that a skin of tens of thousands of triangles is thinned in tens of milliseconds.

```js
import * as THREE from 'three';
import { thinMesh } from 'roamwright/geometry/meshes/mesh-thin.js';
import { atOnce } from 'roamwright/runtime/frames/in-steps.js';

const ball = new THREE.IcosahedronGeometry(1, 4),
  index = Uint32Array.from({ length: ball.attributes.position.count }, (_, i) => i);
const { index: few } = atOnce(thinMesh(Float64Array.from(ball.attributes.position.array), index, 200));
```

**Gives back:** `from`: which point of the mesh each point left is, or is nearest to.

## A mesh of something that stands still, with its shadow, in one line

`stillMesh` of `geometry/meshes/still-mesh.js` ([Matter and motion](matter.md)). Helper creating a mesh with shadow defaults, optional static-caster layer marking, and configurable `matrixAutoUpdate` (enabled by default so subsequent `position`/`rotation`/`scale` edits take effect without manual `updateMatrix()` calls).

```js
import { stillMesh } from 'roamwright/geometry/meshes/still-mesh.js';

scene.add(stillMesh(geometry, material));
```

## A table of whole numbers small enough to keep in a script

`numbersAsText` of `geometry/meshes/number-text.js` ([Matter and motion](matter.md)). Whole numbers as text: each a character, those near nought the shortest ones, so that measures written as small differences can be kept in a script and squeeze well on their way to the page.

```js
import { numbersAsText, textAsNumbers } from 'roamwright/geometry/meshes/number-text.js';

const text = numbersAsText([0, -3, 12, 400]);
const numbers = textAsNumbers(text);
```

**Gives back:** The string.

## Doors and windows with sharp straight edges in a body of few triangles

`straightCuts` of `geometry/meshes/straight-cuts.js` ([Matter and motion](matter.md)). Cuts for a coarse shell (`cut-shell.js`): outlines of straight pieces as lines, each cut from corner to corner and no farther. The grid may be as coarse as the outlines are broad and still every edge is straight, for a few triangles each; what is lost is the rounding of their corners. Worker-safe.

```js
import { straightCuts } from 'roamwright/geometry/meshes/straight-cuts.js';

const cuts = straightCuts([[[0, 0.4], [1.1, 0.4], [1.1, 1.2], [0, 1.2]]], { along: node => node.z, on: node => node.x > 0 });
```

**Gives back:** The cuts, in the order they are to be made.

## Edge marks packed into the normals of a builder’s mesh

`wornParts` of `geometry/meshes/worn-parts.js` ([Matter and motion](matter.md)). Tells a builder's shapes where their edges are, for the light to wear them round (`rendering/materials/worn-edges.js`): a corner says it by the length of its normal, which every light brings back to one. No byte is added, and a material that knows nothing of it draws the shape as before.

```js
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { wornParts } from 'roamwright/geometry/meshes/worn-parts.js';

const geometry = geometryOf(wornParts(kit.wood.parts(true, true)));
```

**Gives back:** New arrays with an index.

## Glowing lines round a house or a thing

`createOutlineRecorder` of `geometry/meshes/outline-segments.js` ([Matter and motion](matter.md)). Collects the edges of buildings and props that may be drawn as glowing lines round them.

```js
import { createOutlineRecorder } from 'roamwright/geometry/meshes/outline-segments.js';

const lines = createOutlineRecorder(); // while a world is built
lines.path('gate', [[0, 0, 0], [0, 3, 0], [2, 3, 0], [2, 0, 0]]);
lines.outlines.get('gate'); // the two ends of each line, six numbers
```

**Gives back:** `path`, `ring` and `rectangle` add lines; `drain` and `merge` hand them over; `outlines` and `shines` hold them.

## More triangles only where my mesh needs them, still round

`divided` of `geometry/meshes/mesh-divide.js` ([Matter and motion](matter.md)). A net made finer where it is asked to be, and round as it was: some sides of its triangles halved, and the triangles divided to suit.

```js
import { divided } from 'roamwright/geometry/meshes/mesh-divide.js';

const flat = { at: [0, 0, 0, 1, 0, 0, 0, 0, 1], normal: [0, 1, 0, 0, 1, 0, 0, 1, 0], index: [0, 2, 1] };
const finer = divided(flat, [], () => true); // every side halved
```

**Gives back:** The points of `net` first, those between after them.

## One geometry's buffers shared by several meshes, or arrays made on a worker turned into a geometry

`geometryView` of `geometry/meshes/geometry-view.js` ([Matter and motion](matter.md)). Turn builder arrays into BufferGeometry, and share a source geometry's buffers under a view's own identity. Kept apart from the larger coloured-part builder so disposal can also find a view's source.

```js
import * as THREE from 'three';
import { geometryView } from 'roamwright/geometry/meshes/geometry-view.js';

const crate = new THREE.BoxGeometry(1, 1, 1),
  shared = geometryView(crate); // its own identity, the same buffers on the card
```

**Shown by:** [bilkent/odeon/stand.js](../../examples/bilkent/odeon/stand.js).

## Right light on a cloth or a wave whose points move each frame

`writeSmoothNormals` of `geometry/meshes/smooth-normals.js` ([Matter and motion](matter.md)). Smooth vertex normals for a mesh re-laid every frame (a wave's front, a cloth): the same sums as Three.js's `computeVertexNormals` (each triangle's unnormalised face normal added to its three corners, then each normalised), written straight into the geometry's typed arrays, with no vector objects and no per-vertex calls, several times faster.

```js
import * as THREE from 'three';
import { writeSmoothNormals } from 'roamwright/geometry/meshes/smooth-normals.js';

const cloth = new THREE.PlaneGeometry(2, 2, 12, 12);
cloth.attributes.position.setZ(40, 0.3);
writeSmoothNormals(cloth); // after each change
```

**Gives back:** `geometry`.

## Several built shapes drawn as one

`joinParts` of `geometry/meshes/part-ranges.js` ([Matter and motion](matter.md)). Joins the arrays of several shapes into one, or puts one between two others.

```js
import { joinParts } from 'roamwright/geometry/meshes/part-ranges.js';

const wall = { position: new Float32Array(27), normal: new Float32Array(27) }, // three triangles
  roof = { position: new Float32Array(18), normal: new Float32Array(18) };
const { position } = joinParts([[wall, 0, 9], [roof, 0, 6]]); // from which corner to which
```

**Gives back:** The joined arrays.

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

## The exposed edges of adjoining four-cornered faces

`wornSides` of `geometry/meshes/worn-sides.js` ([Matter and motion](matter.md)). Finds which sides of four-cornered faces are outward edges of the thing they build: the corner of a wall, the nose of a step, a kerb, the arris of a beam. The light can then wear them round (`rendering/materials/worn-edges.js`) without a single vertex more.

```js
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { wornSides } from 'roamwright/geometry/meshes/worn-sides.js';

const faces = new CityFaces();
faces.slab([0, 2], [0, 0.4], [0, 0.5]);
wornSides(faces.position, faces.faces); // of each corner: LEVEL_SIDE and UPRIGHT_SIDE, added together
```

**Gives back:** One number for each corner.

## The number of sides for a round object at a given radius and detail

`sidesFor` of `geometry/meshes/round-sides.js` ([Matter and motion](matter.md)). How many flat faces stand for a round one: a wine cask, a lamp post, a bough of a tree. All that is made round asks here, so that nothing near the eye shows corners and nothing far off costs more than is seen of it.

```js
import { sidesFor } from 'roamwright/geometry/meshes/round-sides.js';

const sides = sidesFor(0.25, 0);
```

**Gives back:** An even number, but far off.

## The outline of a window, a hatch or a badge to cut into a panel

`roundedOutline` of `geometry/meshes/panel-outlines.js` ([Matter and motion](matter.md)). Outlines to cut panels by, as distances: metres from a place to the outline, below 0 inside. Worker-safe.

```js
import { roundedOutline } from 'roamwright/geometry/meshes/panel-outlines.js';

const pane = roundedOutline([[-0.4, 0], [0.4, 0], [0.3, 0.5], [-0.3, 0.5]], 0.06);
const inside = pane(0, 0.2) < 0; // metres to its edge, below 0 within
```

**Gives back:** The distance to it.

## The streaks out of the light on a smooth body whose triangles are long and thin

`turnEdges` of `geometry/meshes/mesh-even.js` ([Matter and motion](matter.md)). Evens the triangles of a mesh lying on a smooth surface, so that light runs over it without a facet or a streak: the edge two triangles share is turned where the other way across them makes better shaped ones, and each point is drawn along the surface to the middle of those round it.

```js
import { turnEdges } from 'roamwright/geometry/meshes/mesh-even.js';

const points = new Float64Array([0, 0, 0, 4, 0, 0, 4, 0, 1, 0, 0, 1]),
  triangles = new Uint32Array([0, 1, 2, 0, 2, 3]);
turnEdges(points, triangles);
```

## To be told which shape's numbers are gone from the page, and how they are kept, instead of an error about null

`numbersOf` of `geometry/meshes/dropped-arrays.js` ([Matter and motion](matter.md)). Says in clear words that somebody reads numbers of a shape that the page has let go of: only the graphics card has them then, and what three.js itself says of it ("Cannot read properties of null") names neither the shape's part nor what to do.

```js
import { numbersOf } from 'roamwright/geometry/meshes/dropped-arrays.js';

const { array } = geometry.attributes.position;
numbersOf(geometry.attributes.position) === array; // while the page has them; afterwards it throws, and says how they are kept
```

## Walls and boxes that take a third less of the graphics card's memory

`quadIndices` of `geometry/meshes/quad-parts.js` ([Matter and motion](matter.md)). The triangles of shapes built of four-cornered faces only.

```js
import { indexQuadParts, quadIndices } from 'roamwright/geometry/meshes/quad-parts.js';

const index = quadIndices(2); // of two faces with four corners each
const shared = indexQuadParts({ position: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0) }); // one triangle
```

**Gives back:** Six indices per face, with no vertex shared between faces.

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
