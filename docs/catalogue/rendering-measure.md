---
title: rendering/measure
---

# rendering/measure

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/measure/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A page that measures itself on a phone, or wherever no tool reaches

`runSelfProbe` of `rendering/measure/perf-probe.js` ([A page](page.md)). Lets a page measure itself, when its address asks for it, on a device no tool can be attached to; what it finds is logged.

```js
import { runSelfProbe } from 'roamwright/rendering/measure/perf-probe.js';

let shown = 0; // counted by the page's own loop
const loop = setInterval(() => shown++, 16);
await runSelfProbe({
  query: new URLSearchParams('probe=count'), // the page's address
  state: { mode: 'play', quality: 'high' },
  getFrame: () => shown,
  post: { on: true },
  noteLog: (kind, text) => console.log(text), // "probe at high, through the passes: 60 60 60 frames shown"
  ...{ holdQuality() {}, holdPace() {} }, // keep the preset and the pace while it counts
  ...{ settleMs: 0, loopMs: 40 }, // 12 seconds, and 3, unless said
});
clearInterval(loop);
```

**Made of:**

- `rendering/measure/perf-probe-modes.js`: The measurements a page can be asked for by name (`?probe=<name>`), each of one question: which part of the ground's shader costs what, what the passes of the picture cost, how many frames are shown, and so on.
- `rendering/measure/perf-probe-view.js`: What each part of a view costs, told in frames shown a second: the page's own full measurement (`?probe`).

## Figures on the screen that cost the page nothing to draw

`attachPerfBoxWorker` of `rendering/measure/perf-box-worker.js` ([A page](page.md)). Draws the performance box on a worker, so that measuring costs the page as little as it can.

```js
import { attachPerfBoxWorker } from 'roamwright/rendering/measure/perf-box-worker.js';

attachPerfBoxWorker({ port: self }); // the whole of the worker's module
```

## How many calls the things near the camera cost

`createDrawWorkMeter` of `rendering/measure/perf-probe-draws.js` ([A page](page.md)). What the near meshes' draws cost in WebGL calls (submissions, program binds, uniform uploads), and same-content trials that change only that per-draw work, for the self-measuring probe (`perf-probe.js`).

```js
import { createDrawWorkMeter } from 'roamwright/rendering/measure/perf-probe-draws.js';

const meterOf = meshes => createDrawWorkMeter({ renderer, meshes, getFrame: () => 1 }); // `capture` it, then read what they cost
```

**Gives back:** `addMeshes`, `capture`, `stopCapture`, `reset`, `setMode`, `setProgramCaching`, `read`, `restore`.

## How many draws and bytes the frames of a while took on average

`emptyTotals` of `rendering/measure/frame-totals.js` ([A page](page.md)). Running counts of what recorded frames hand the card and the page. These helpers allocate only when a phase starts or ends.

```js
import { emptyTotals } from 'roamwright/rendering/measure/frame-totals.js';

const totals = emptyTotals();
```

**Gives back:** Every field of the totals at zero.

## How many of a mesh's triangles are smaller than a pixel

`projectTriangleDensity` of `rendering/measure/perf-probe-vertices-density.js` ([A page](page.md)). Screen-space triangle density for the opt-in vertex probe. The arithmetic is kept apart from the material trials so its projected-area definition can be tested without a renderer.

```js
import * as THREE from 'three';
import { projectTriangleDensity } from 'roamwright/rendering/measure/perf-probe-vertices-density.js';

const row = projectTriangleDensity(new THREE.Mesh(geometry, material), camera, { width: 1280, height: 720 });
```

**Gives back:** `distance` is from the camera to the transformed bounding-sphere centre.

## The frame rate along a flight round the place, told in a few lines

`flyProbeRoute` of `rendering/measure/probe-route.js` ([A page](page.md)). A route flown round where the page stands, timing the gaps between frames: the self-measuring probe's `route` mode (`perf-probe.js`).

```js
import { groundAt } from 'roamwright/geometry/towns/city-footing.js';
import { flyProbeRoute } from 'roamwright/rendering/measure/probe-route.js';

const player = { y: 0, pitch: 0 };
const fly = () => flyProbeRoute({ camera, setFly() {}, placePlayer() {}, player, ground: groundAt }); // its lines, when it is over
```

## The frame rate and what it costs, in a corner of the page

`createPerfBox` of `rendering/measure/perf-box.js` ([A page](page.md)). A small box in the corner of the page with the frame rate and what it costs.

```js
import { createPerfBox } from 'roamwright/rendering/measure/perf-box.js';

const box = createPerfBox({
  canvas: () => document.createElement('canvas'),
  textElement: () => document.body.appendChild(document.createElement('pre')),
  workerUrl: () => null, // without a worker it writes the lines itself
  measureMemory: () => null,
});
console.log(typeof box);
```

**Gives back:** `show`, `dispose`. **Ends:** `dispose()`.

## To find out what a single long frame was doing

`bufferBytes` of `rendering/measure/frame-burst.js` ([A page](page.md)). Opt-in attribution for visible frame gaps. Ordinary visits never install these wrappers.

```js
import { bufferBytes } from 'roamwright/rendering/measure/frame-burst.js';

const bytes = bufferBytes(new Float32Array(100)); // what one upload gave the card
```

**Gives back:** Bytes.

## What a frame costs, by script and by card, part by part and from fixed views

`createFrameBench` of `rendering/measure/frame-bench.js` ([A world](world.md)). What a frame of a world costs, whatever the screen shows: frames handed over back to back and the graphics card waited for once at the end; then the same with one part of the picture left out at a time; then from fixed views, by which a world's speed is told from one build to the next. The three are the `bench`, `stageTimes` and `perfTest` that the tools ask a page for (`tools/README.md`).

```js
import { createFrameBench } from 'roamwright/rendering/measure/frame-bench.js';

const { bench } = createFrameBench({
  page: { measuring: false },
  step: seconds => {},
  draw: () => renderer.render(scene, camera),
  renderer,
  cardDone: async () => ({ at: performance.now() }), // createGpuTiming's
});
const { ms, calls } = await bench(20); // 16.7 ms or less: sixty frames a second are within reach
```

**Gives back:** - `bench(20)`: `ms`, what a frame costs (the script's work or the card's, whichever takes longer), `fps`, and the script's share `cpu`, split into `update` and `draw` (handing over the calls); `calls`, `tris`, and the size in pixels `px`. - `stageTimes()`: `whole` and `script`, and for each part what the frame gains without it, in milliseconds: they need not add up. - `perfTest({ w, h, pr, only })`: a row for each view whose name holds `only`, at that size of screen (1728 x 1117 at 2).

## What the crowds, the ground, the houses and the figures each cost in a frame

`meshFamilies` of `rendering/measure/perf-probe-families.js` ([A page](page.md)). The per-family cost probe (`?probe=families`): a scene's visible meshes sorted into families, and each family, the far crowd batches, the heaviest other groups, the shadow casters, the per-frame uploads and the shadow maps' redraw priced by turns. Request `only=shadow bounds` for rigid caster culling alone.

```js
import * as THREE from 'three';
import { meshFamilies } from 'roamwright/rendering/measure/perf-probe-families.js';

scene.add(new THREE.Mesh(geometry, material));
const families = Object.keys(meshFamilies(scene));
```

**Gives back:** `crowds`, `figures`, `ground`.

## What the light, the shadows or a texture of a material cost

`materialPartCuts` of `rendering/measure/perf-probe-cuts.js` ([A page](page.md)). Measures what a part of the picture costs by leaving it out by turns.

```js
import { materialPartCuts } from 'roamwright/rendering/measure/perf-probe-cuts.js';

const parts = materialPartCuts({ samplers: ['map'] }).map(([leftOut]) => leftOut);
```

## What the numbers handed from the vertex shader to the pixels cost

`vertexOutputCuts` of `rendering/measure/perf-probe-vertices.js` ([A page](page.md)). Prices the vertex-to-fragment outputs of the near meshes, and their screen-space triangle density. An opt-in measurement for the self-measuring probe (`perf-probe.js`), not a production material variant.

```js
import { vertexOutputCuts } from 'roamwright/rendering/measure/perf-probe-vertices.js';

const parts = vertexOutputCuts().map(([leftOut]) => leftOut);
```

## Whether a stutter comes from my code, the card or the page around it

`createFrameStalls` of `rendering/measure/frame-stalls.js` ([A page](page.md)). What the time between two shown frames is made of on a page that shows them. An opt-in recorder for the self-measuring probe (`perf-probe.js`): nothing here runs on an ordinary visit.

```js
import { createFrameStalls } from 'roamwright/rendering/measure/frame-stalls.js';

const stalls = createFrameStalls();
```

**Gives back:** `report` is the summary of the frames recorded.

## Whether my meshes have more triangles than the screen has pixels for

`measureNearDensity` of `rendering/measure/perf-probe-density.js` ([A page](page.md)). Prices sub-pixel simplification and off-screen triangle submission by displayed-frame turns. An opt-in diagnostic, never a camera-dependent production geometry path.

```js
import { measureNearDensity } from 'roamwright/rendering/measure/perf-probe-density.js';
import { createFrameSampler } from 'roamwright/runtime/frames/perf-probe.js';

const sampler = createFrameSampler({ getFrame: () => 1 });
const measure = () => measureNearDensity(sampler, { renderer, scene, camera, getFrame: () => 1, tell: console.log });
```

**Gives back:** One by-turns result per control and qualifying disposable copy.

**Made of:**

- `rendering/measure/density-geometry.js`: Disposable geometry copies for the density-pricing probe.

## Which meshes of a scene are the heaviest

`meshWeight` of `rendering/measure/perf-probe-meshes.js` ([A page](page.md)). What the meshes a scene shows are made of, and what its uninstanced ones cost a page that shows frames. An opt-in measurement for the self-measuring probe (`perf-probe.js`).

```js
import * as THREE from 'three';
import { meshWeight } from 'roamwright/rendering/measure/perf-probe-meshes.js';

const { triangles, vertexRuns, copies } = meshWeight(new THREE.Mesh(geometry, material));
```

**Gives back:** `triangles`, `vertexRuns`, `copies`.

## Which parts of a frame cost what

`leastFrame` of `rendering/measure/part-costs.js` ([A world](world.md)). What each part of a drawn scene costs the frame: the frame is measured whole, then again with one part hidden at a time, and each part's figure is what the frame gains without it. The parts need not add up to the whole (what one hides, another may have covered), and a gain no larger than the smallest parts read is the measurement's own noise. For finding what to make cheaper before anything is thinned: the dearest part is seldom the one that looks busiest.

```js
import * as THREE from 'three';
import { leastFrame, partCosts } from 'roamwright/rendering/measure/part-costs.js';

const hill = new THREE.Mesh(geometry, material);
hill.name = 'hill';
scene.add(hill);
const { whole, parts } = await partCosts(scene, leastFrame(async () => ({ ms: hill.visible ? 9 : 6 }))); // `ms` is a bench of the page's
console.log(whole, parts[0].name, parts[0].gain); // 9 'hill' 3: what the frame gains without it
```

**Gives back:** Milliseconds.

## Inner parts that several share

- `rendering/measure/drawn-mesh-merge.js`: One main-camera snapshot of meshes and piece batches merged by exact material, for the draw-work probe (`perf-probe-draws.js`): the same drawn triangles in fewer main-pass submissions, while the originals keep the shadow passes.
- `rendering/measure/perf-probe-passes.js`: Measures which pass of the picture (the view, its shadows, a mirror, the full-screen passes) takes the page's time.
- `rendering/measure/static-mesh-merge.js`: Static meshes merged by exact material, for the draw-work probe (`perf-probe-draws.js`) to price per-draw work by turns against the same triangles drawn as fewer submissions.
