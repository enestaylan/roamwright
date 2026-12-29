---
title: geometry/shapes
---

# geometry/shapes

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `geometry/shapes/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A bent pipe, a rope, a branch or a tentacle along a curve

`sweepTube` of `geometry/shapes/swept-tube.js` ([Matter and motion](matter.md)). Tubes along a curved path: a trunk, a tentacle, a pipe, a rope.

```js
import { sweepTube } from 'roamwright/geometry/shapes/swept-tube.js';

const points = [[0, 0, 0], [0.2, 0.6, 0], [0.7, 1, 0.2], [1.4, 1.1, 0.6]];
sweepTube(into, points, { sides: 10, radius: along => 0.12 * (1 - 0.6 * along), color: [0.28, 0.2, 0.13] });
```

## A chain from a wall to a wrist, over a well or under a lamp

`linkShape` of `geometry/shapes/chain-links.js` ([Parts](part.md)). Chains, link by link: where each link of one lies from its one end to its other, every other one turned on its side, for an instanced mesh of one link. A wall of irons, a well's chain and a drawbridge's are a few lines and one draw.

```js
import { InstancedMesh, MeshStandardMaterial } from 'three';
import { chainLinks, linkShape } from 'roamwright/geometry/shapes/chain-links.js';

const places = chainLinks([0, 2, 0], [0.3, 0.6, 0.1], { slack: 0.05 });
const chain = new InstancedMesh(linkShape(), new MeshStandardMaterial(), places.length);
places.forEach((place, i) => chain.setMatrixAt(i, place));
```

**Gives back:** A new one.

## A curved sheet from a formula: a sail, a vault, a slide

`sampleSurface` of `geometry/shapes/sampled-surface.js` ([Parts](part.md)). Tessellate a parametric sheet into triangles with smooth normals for a geometry builder.

```js
import { GeometryBuilder } from 'roamwright';
import { sampleSurface } from 'roamwright/geometry/shapes/sampled-surface.js';

const ground = new GeometryBuilder();
sampleSurface(ground, 8, 8, (u, v) => [16 * u, 2 * Math.sin(u * Math.PI), 16 * v], [0.3, 0.5, 0.2]);
const parts = ground.parts(); // 128 triangles
```

## A face of rock, ice or stiff cloth, sharp where it folds and smooth between

`sampleRockSheet` of `geometry/shapes/creased-sheet.js` ([Matter and motion](matter.md)). Rock, snow and cloth as one sheet with sharp edges where it folds and smooth light where it does not.

```js
import { sampleRockSheet } from 'roamwright/geometry/shapes/creased-sheet.js';

const face = (u, v) => [u * 12, v * 7, Math.abs(Math.sin(u * 9)) * 1.4],
  tone = (u, v) => [0.36 + 0.1 * v, 0.34 + 0.1 * v, 0.3 + 0.1 * v];
sampleRockSheet(into, 24, 14, face, tone, { crease: 0.8 });
```

## A great old stone, rounded and eaten by the weather

`weatheredBody` of `geometry/shapes/weathered-body.js` ([Matter and motion](matter.md)). A great stone long in the weather: a block whose corners have gone round and whose faces are eaten in hollows, large, middling and small. The cut bodies of stone-body.js have flat breaks, right for a stone one can lift; on one as high as a house those would be planes metres wide. Pure arithmetic but for the shape it writes, worker-safe.

```js
import { weatheredBody } from 'roamwright/geometry/shapes/weathered-body.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';

const { position, normal } = weatheredBody(mulberry32(4), { long: 3, high: 2.2, deep: 1.6 });
```

**Gives back:** Three corners to a triangle.

## A pot, a tankard or a carved cup

`revolveProfile` of `geometry/shapes/lathed-vessel.js` ([Parts](part.md)). Build revolved vessels, hooped stave tankards, curved handles, and carved tabletop pieces for a geometry builder.

```js
import { GeometryBuilder } from 'roamwright';
import { revolveProfile } from 'roamwright/geometry/shapes/lathed-vessel.js';

const pottery = new GeometryBuilder();
revolveProfile(pottery, [[0, 0], [0.08, 0], [0.12, 0.14], [0.07, 0.26], [0.09, 0.3]], {
  wallThickness: 0.012,
  color: [0.52, 0.34, 0.22],
});
```

## A rim, a band or a wire that follows any line, with rounded edges

`drawSection` of `geometry/shapes/drawn-section.js` ([Matter and motion](matter.md)). A section drawn along a path: a rim, a band, a wire, a strap, a moulding. The section may change from place to place, and has rounded edges that keep their own facing, so that a glossy thing has a clear line of light along each.

```js
import { drawSection } from 'roamwright/geometry/shapes/drawn-section.js';

const ring = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2);
drawSection(into, ring.map(a => ({ at: [Math.cos(a), Math.sin(a), 0], u: [Math.cos(a), Math.sin(a), 0], v: [0, 0, 1], wide: 0.1, high: 0.2 })), { colour: [0.4, 0.3, 0.1], closed: true });
```

## A rod, a rail or a tube bent round its corners

`bentPath` of `geometry/shapes/bent-path.js` ([Matter and motion](matter.md)). The line of a rod or a tube that is bent, not mitred: straight runs with a round bend of one radius at each corner, as a bending machine or a smith's horn leaves them.

```js
import { bentPath } from 'roamwright/geometry/shapes/bent-path.js';

const hoop = bentPath([[0, 0, 0], [0, 0.9, 0], [0.6, 0.9, 0], [0.6, 0, 0]], { radius: 0.12 }); // a handrail's end, for `bentRod`
```

**Gives back:** The points of the bent line, in the same order.

## A rod: a haft, a pipe, a stem, round or flat, thick or thin along its length

`rod` of `geometry/shapes/rod.js` ([Parts](part.md)). A rod of rings along a part's own way out: a haft, a hilt, a blade, a pipe's stem.

```js
import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
import { rod } from 'roamwright/geometry/shapes/rod.js';

const into = new GeometryBuilder();
rod(into, {}, [[0, 0.02, 0.02, [0.4, 0.3, 0.2]], [0.6, 0.012, 0.012, [0.4, 0.3, 0.2]]]);
```

**Shown by:** [scenes-movement.js](../../examples/scenes-movement.js), [scenes.js](../../examples/scenes.js).

## A rope, a cable or a hose between two things that move

`createSaggingTube` of `geometry/shapes/sagging-tube.js` ([Matter and motion](matter.md)). A rope, a cable or a hose that hangs between two points which may move.

```js
import { createSaggingTube } from 'roamwright/geometry/shapes/sagging-tube.js';

const rope = createSaggingTube({ spanSegments: 24, radialSegments: 6, radius: 0.02, slack: 1.05 });
```

## A shape that no box or tube gives: a gourd, a statue's cloak, a hide

`createSculptor` of `geometry/shapes/sculpt.js` ([Matter and motion](matter.md)). Shapes made by hand, as it were: rings lofted along a path, and a sphere pushed into any form.

```js
import { createSculptor } from 'roamwright/geometry/shapes/sculpt.js';

const { loft } = createSculptor();
```

**Gives back:** The tools; `setCoarseness` sets how coarse what is made after it is cut: 0 in full, 1 half as fine, 2 for the smallest on the screen.

## A small raised picture on a pendant, a brooch, a seal or a plaque

`drawRelief` of `geometry/shapes/drawn-relief.js` ([Matter and motion](matter.md)). A relief drawn in strokes: a small raised picture with an outline of its own, as on a pendant, a brooch, a seal, a coin or a plaque over a door. Each stroke is a line that swells and thins and stands up round over the others; one that is `cut` goes down into them. Where strokes meet the ground between them is darker, as old silver is.

```js
import { drawRelief } from 'roamwright/geometry/shapes/drawn-relief.js';

// a sprig: its stalk, two leaves beside it and a line cut into each
const leaf = side => ({ line: [[0, 0.1], [side * 0.3, 0.5], [side * 0.34, 0.8]], wide: [0.03, 0.13, 0.01], high: 0.1 });
const vein = side => ({ line: [[side * 0.08, 0.2], [side * 0.3, 0.6]], wide: [0.012, 0.004], high: 0.03, cut: true });
drawRelief(into, [{ line: [[0, 0], [0, 1]], wide: [0.03, 0.02], high: 0.12 }, leaf(-1), leaf(1), vein(-1), vein(1)], { size: 0.2, colour: [0.5, 0.36, 0.1] });
```

## A stain, a burn, a pool or a drawn shadow of any outline on the ground

`laidOutlines` of `geometry/shapes/laid-outlines.js` ([Parts](part.md)). Flat shapes from their outlines, lying on the ground or on a wall in one shape: a cast shadow drawn by hand, a stain, a burn, a pool, the dark of an opening. Each outline may bend inward, and has a height of its own, so that one lies over another.

```js
import { DoubleSide, Mesh, MeshBasicMaterial } from 'three';
import { laidOutlines, raggedRing } from 'roamwright/geometry/shapes/laid-outlines.js';

const black = new MeshBasicMaterial({ color: 0x140e10, transparent: true, opacity: 0.55, depthWrite: false });
const shadow = new Mesh(laidOutlines([[[0, 0], [0.4, -0.1], [0.5, 0.2], [0.1, 0.1]]], { up: 0.012 }), black);
const burn = new Mesh(laidOutlines([raggedRing(0.2, { seed: 4 })]), black);
```

**Gives back:** With its places and which way they look.

## Dry palm fronds lying under the palms

`fallenPalmFrond` of `geometry/shapes/fallen-frond.js` ([Parts](part.md)). A dry palm frond lying on the ground, for a builder. Worker-safe.

```js
import { fallenPalmFrond } from 'roamwright/geometry/shapes/fallen-frond.js';

fallenPalmFrond(into, 2.4, 0.4, [0.42, 0.32, 0.16]);
```

## The shape of a line drawn by hand in sand, on a wall or on a page, with what the point pushed up beside it

`drawnLine` of `geometry/shapes/drawn-line.js` ([Parts](part.md)). A line as a hand draws it: a finger in the sand, a dagger's point on a wall, chalk on a floor, a pen on a page. It is one shape whose corners follow the hand, so that the first of them are the line half drawn (`createDrawnLine`, rendering/land/laid-marks.js, shows it so).

```js
import { Mesh, MeshBasicMaterial } from 'three';
import { drawnLine } from 'roamwright/geometry/shapes/drawn-line.js';

const strokes = [[[-0.2, 0, 0], [0, 0, 0.1], [0.2, 0, 0]], [[0, 0, 0.1], [0, 0, -0.2]]]; // a hull, then its mast
const line = new Mesh(drawnLine(strokes, { thick: 0.02, color: [0.2, 0.13, 0.06] }), new MeshBasicMaterial({ vertexColors: true }));
```

**Gives back:** With places, normals and colours.
