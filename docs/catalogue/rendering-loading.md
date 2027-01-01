---
title: rendering/loading
---

# rendering/loading

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/loading/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A first frame that does not wait for the card to build what draws it

`createPipelineWarmup` of `rendering/loading/warm-pipelines.js` ([Parts](part.md)). Pipeline warm-up: hands the card, one draw at a time and only while the page waits, every program a scene's first frame draws into its target (and any full-screen post-processing passes into theirs), so the card builds its pipelines behind the loading bar instead of in that frame's wait.

```js
import { createPipelineWarmup } from 'roamwright/rendering/loading/warm-pipelines.js';

const pipelines = createPipelineWarmup({
  renderer,
  scene,
  camera,
  target: () => null,
  useProgram: program => program.getUniforms(),
});
pipelines.enqueue();
await pipelines.flush();
```

**Made of:**

- `rendering/loading/warm-pipeline-parts.js`: The parts of the pipeline warm-up (`warm-pipelines.js`) that need none of its state: which objects can be drawn and with which linked programs, the keys a warm draw is known by, and what `drawNow` needs to draw hidden objects and their shadows (showing a hidden path for one draw, one-pixel targets in each shadow map's formats, the shadow pass's material).

## A first frame that waits for no shader and no pipeline

`createSceneWarmup` of `rendering/loading/scene-warmup.js` ([Parts](part.md)). All that a graphics card has to make for a scene before its first frame, in one: the programs of what stands in it, compiled again as more is built, and the pipelines each draw of them needs, handed to the card one by one behind the loading bar.

```js
import { createSceneWarmup } from 'roamwright/rendering/loading/scene-warmup.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';
import { createFirstUse } from 'roamwright/runtime/loading/first-use.js';

const { putToUse, useProgram } = createFirstUse({ renderer }),
  shaders = createShaderWarmup({ renderer, scene, camera, useProgram, onReady: () => warm.onLinked() }),
  warm = createSceneWarmup({ renderer, scene, camera, shaders, putToUse, useProgram });
warm.beginWarm(); // as the first parts of the land stand
warm.warmPipelines({ cull: false });
await warm.finishPipelineWarmup(); // now the first frame waits for none of them
```

**Gives back:** `warmShaders(roots, { blocking })` compiles what was built and promises when it is in use; `beginWarm()` begins with the whole scene, and again every 150 ms until the end of the warm-up, so that what a long step has built so far links while it builds the rest. `warmPipelines(options)` queues what the scene is drawn with, as `enqueue` of `createPipelineWarmup` takes them, and `warmPostPipelines()` the passes'; both give how many. `onLinked()` hands over what has just linked. `finishPipelineWarmup()` promises when all of the queue is on the card, `stopPipelineWarmup()` leaves the rest, for the first frame is about to be drawn; `pipelinesBusy()` whether any waits. `drawPipelinesNow(roots)` draws things and their shadows into a pixel now, hidden as they may be, and promises when the card has.

## A first visit's compiling measured again on a browser that knows the page

`renewShaders` of `rendering/loading/shader-renewal.js` ([Parts](part.md)). A first visit's shaders, on a browser that has compiled this build before: its shader cache would serve them, and the page would load as a later visit does. Installed before the world loads, this renames main in every shader with the salt (the same work, other text), so that no cache can serve it, and with `parallel` asks the driver for parallel shader compilation. The function must stand on its own with nothing from this module: Playwright tools also inject its source into a page.

```js
import { renewShaders } from 'roamwright/rendering/loading/shader-renewal.js';

renewShaders({ salt: Date.now() % 1e6 }); // before the world loads
```

## A house raised while somebody walks by, with no frame lost to it

`createPreShow` of `rendering/loading/pre-show.js` ([Parts](part.md)). Paced GPU pre-upload and shadow-reveal helpers for hidden or newly arriving subtrees.

```js
import { createPreShow } from 'roamwright/rendering/loading/pre-show.js';

const preShow = createPreShow({ renderer, scene, camera });
```

**Gives back:** `prepare` (its promise is kept when all is on the card), `reveal`, `warm`, `markUploaded`, `isUploaded` and `dispose`. **Ends:** `dispose()`.

## A thing that must not make the picture stutter the first time it is seen

`createUnseenDraws` of `rendering/loading/unseen-draws.js` ([Parts](part.md)). What is about to be shown is drawn a few frames with no size, in every pass. A program that is built and linked is not all a card needs: it also fits it to what it draws into, and does so as it first draws, which holds that frame up for some tenths of a second.

```js
import * as THREE from 'three';
import { createUnseenDraws } from 'roamwright/rendering/loading/unseen-draws.js';

const unseen = createUnseenDraws(scene);
const ready = unseen.draw(new THREE.InstancedMesh(geometry, material, 4)); // done after a few frames
unseen.step(); // each frame, before it is drawn
```

**Gives back:** `draw` has a mesh drawn, which itself need not be in the scene, and says when that is done (`tinted`: its copies have a colour each, which is another program). `step` is called once a frame before the scene is drawn; true while any are drawn in it, for which shadows must be drawn anew too.

## A town that appears and does not throw all its shadows in one frame

`createShadowReveal` of `rendering/loading/shadow-reveal.js` ([Parts](part.md)). Staggered shadow-caster reveal for newly shown subtrees.

```js
import { createShadowReveal } from 'roamwright/rendering/loading/shadow-reveal.js';

const shadows = createShadowReveal();
```

**Gives back:** `reveal`, `finishAll`.

## All the textures and shapes a part of the scene will send to the card

`collectSubtreeTextures` of `rendering/loading/pre-show-collect.js` ([Parts](part.md)). Pure sizing, texture discovery, and subtree inspection helpers for `pre-show.js`.

```js
import * as THREE from 'three';
import { collectSubtreeTextures } from 'roamwright/rendering/loading/pre-show-collect.js';

const things = new THREE.Group().add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture })));
const textures = collectSubtreeTextures(things);
```

**Gives back:** Deduplicated textures in discovery order.

## Blocks of a town that appear without a hitch, their shaders built behind the loading screen

`createPackedMaterialWarmer` of `rendering/loading/settlement-quarter-warm.js` ([Groups and places](place.md)). The programs a quarter's blocks are drawn with, built behind a loading screen: one triangle with no area, laid out as a block is, in each material the blocks are drawn in, as they stand and dissolving in and out. Its programs are compiled with the rest at start-up, and it is drawn (nothing shows) in every pass of the frames behind the loading screen: compiled and never drawn, a program had the driver build its pipeline for each target at the first block's draw, after entry, about 70 ms a program and a target on a first visit. Drawn here, those are built behind the screen. A second into play the triangles are hidden: a quarter raised later has its pipelines built already, or built as its first block is.

```js
import { createPackedMaterialWarmer } from 'roamwright/rendering/loading/settlement-quarter-warm.js';

const warm = createPackedMaterialWarmer({ loading: () => true });
warm(worldGroup, material); // a triangle nobody sees, in the material the town's houses are drawn with
```

## Every shader of a group ready before the group is shown

`createShaderWarmup` of `rendering/loading/shader-warmup.js` ([Parts](part.md)). Has the shaders of a scene built before it is shown, so that nobody waits for them in the middle of a frame.

```js
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';

const warmup = createShaderWarmup({ renderer, scene, camera, useProgram: program => program.getUniforms() });
await warmup.compiled(scene, camera, scene);
```

**Gives back:** The scene, shadow and post-pass warm-ups, their incremental and sliced forms, and their disposal.

## Every shader of a picture made of several scenes and passes, compiled before the first frame

`createSceneCompiles` of `rendering/loading/scene-compiles.js` ([Parts](part.md)). Everything a page's picture is drawn with, handed to the card's driver to compile in one go: the scene, what is laid over it, the depths and passes round it. What a compilation schedule calls to begin.

```js
import { createCompilationSchedule } from 'roamwright/rendering/loading/compilation-schedule.js';
import { createSceneCompiles } from 'roamwright/rendering/loading/scene-compiles.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';

const warmup = createShaderWarmup({ renderer, scene, camera, postMaterials, useProgram }),
  beginCompiles = createSceneCompiles({ renderer, scene, camera, warmup, onScreen: () => [names] }),
  schedule = createCompilationSchedule({ renderer, scene, beginCompiles, putToUse, useProgram });
await schedule.warmShaders(scene, { blocking: true });
```

**Gives back:** As `createCompilationSchedule` calls it. Once the land is `warmed`, what is built while the world is drawn is compiled a program at a time, unless it is `blocking`; `paced` is a slice of a few milliseconds at a time, so a loading bar can be drawn between.

## Names over people and places that cost no frame when the first is seen

`namesToWarm` of `rendering/loading/name-warmup.js` ([A page](page.md)). A hidden name of each kind (one that shrinks with distance, as over a person, and one that does not, as over a place), so that both of their programs and pipelines are made with the rest while a page starts, and not on the frame the first name is seen.

```js
import { namesToWarm } from 'roamwright/rendering/loading/name-warmup.js';

for (const name of namesToWarm()) scene.add(name);
```

**Gives back:** To be put where the names are drawn: never seen, marked `userData.warmWhenEmpty` for the warm-up.

## No hitch when something is shown for the first time: its shader is built before

`standInGeometry` of `rendering/loading/stand-ins.js` ([Groups and places](place.md)). The graphics pipelines of what a world shows later, built behind its loading bar. A set raised as the visitor nears it draws some materials in vertex layouts, blends or passes that nothing drew before, and the driver builds each such pipeline at its first draw, 50 to 130 ms on a first visit, in the frame the set appears. Here each is drawn once beforehand, by a triangle with no area laid out as the set's builder lays out its parts.

```js
import * as THREE from 'three';
import { standInGeometry, standInMaterial } from 'roamwright/rendering/loading/stand-ins.js';

const early = new THREE.Mesh(standInGeometry('kit'), standInMaterial({ vc: true })); // the layout of a house's walls, and what draws them
```

## No jolt when one turns round or flies on, and no second copy of what the card has

`createSentAhead` of `rendering/loading/sent-ahead.js` ([Parts](part.md)). Sends the card what a world holds and nobody has looked at yet, a little in each frame and the nearest first. The renderer sends a mesh in the frame that first shows it: whoever turns round, or flies over a hill, then waits for all that comes into view at once, and until then the page holds every array of it. Sent ahead, it is there when it is seen, and its arrays are let go.

```js
import { createSentAhead } from 'roamwright/rendering/loading/sent-ahead.js';

const ahead = createSentAhead({ renderer, scene, camera, root: scene });
ahead.start(); // once the first picture stands; what joins the scene later is found by itself
ahead.dispose(); // when the scene is let go: until then it looks for new meshes every little while
```

**Gives back:** `left`: how many meshes it still found to send when it last looked; `send` sends these before all others, one call after another: whoever has just made them shows them once it is kept, so that no frame has them to send whole. **Ends:** `dispose()`.

## Shader programs for a new quality level

`createLevelPrograms` of `rendering/loading/level-programs.js` ([Parts](part.md)). The programs of a scene for a level of quality it is not drawn at yet, linked while the picture goes on at the level it has.

```js
import { createLevelPrograms } from 'roamwright/rendering/loading/level-programs.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';

const warmup = createShaderWarmup({ renderer, scene, camera });
const linkLevel = createLevelPrograms({ warmup, scene, camera, sun });
await linkLevel({ post: false, shadow: 0 }); // straight to the canvas
await linkLevel({ post: true, shadow: 0 }); // post-processing without shadows
await linkLevel({ post: true, shadow: 1024 }); // a shadowed scene
warmup.dispose(); // when the scene is done
```

**Gives back:** Kept once every program of the scene for such a level has linked; an aborted `signal` stops the asking for more.

## Shaders all built behind the loading bar, and a few at a time after it

`createCompilationSchedule` of `rendering/loading/compilation-schedule.js` ([Parts](part.md)). Decides when shaders are compiled: all at once behind a loading screen, and a few at a time once somebody walks about.

```js
import { createCompilationSchedule } from 'roamwright/rendering/loading/compilation-schedule.js';

const beginCompiles = root => renderer.compileAsync(root, camera, scene),
  schedule = createCompilationSchedule({ renderer, scene, beginCompiles, putToUse: async () => {}, useProgram: () => {} });
await schedule.warmShaders(scene, { blocking: true });
```

## The first picture comes sooner, for the card makes its largest shaders while the page is still building

`drawAhead` of `rendering/loading/draw-ahead.js` ([Parts](part.md)). What a first picture will be drawn with, made by the card while the page still builds what is drawn. A card links a program in some tenths of a second and then, as it first draws with it, fits it to what it draws into, which for a large shader takes as long again. Both go on beside the page's own work. So a material that is known before its things are is best sent ahead on a stand-in: one triangle with the same kinds of corners.

```js
import * as THREE from 'three';
import { drawAhead } from 'roamwright/rendering/loading/draw-ahead.js';

const slab = material => new THREE.Mesh(new THREE.PlaneGeometry(), material);
const wall = new THREE.MeshStandardMaterial();
const glass = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.7 });
const lacquer = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
// A plain wall, a shop window in the same target as its street, or a vehicle that might already be in view.
await drawAhead({ renderer, scene, camera, things: [slab(wall)] });
await drawAhead({ renderer, scene, camera, things: [slab(glass)], into: renderer.getRenderTarget() });
const before = renderer.info.render.frame;
await drawAhead({ renderer, scene, camera, things: [slab(lacquer)], isLate: () => renderer.info.render.frame !== before });
```

**Gives back:** How many draws the card was given, once it has done them; 0 where it was too late.

## What I add to a running world does not make it stutter

`createNewcomers` of `rendering/loading/newcomers.js` ([Parts](part.md)). Whatever joins a scene that is drawn already waits, unseen, until the card has linked what it is drawn with. A mesh with a new material that is drawn at once has its program linked in the middle of that frame, in the first picture that shows it, a mirror's too: some tenths of a second, for a large shader a whole one, in which the page stands still. Here it joins a few frames later instead, and no frame waits.

```js
import * as THREE from 'three';
import { createNewcomers } from 'roamwright/rendering/loading/newcomers.js';
import { createShaderWarmup } from 'roamwright/rendering/loading/shader-warmup.js';

const warmup = createShaderWarmup({ renderer, scene, camera }),
  newcomers = createNewcomers({
    root: scene,
    link: async those => {
      await Promise.all([warmup.compiledPaced(those, camera, scene), warmup.warmShadowPass(those)]);
    },
  });
scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())); // from now on at any time
const ready = newcomers.whenLinked(scene); // a promise for what has joined so far, or null
newcomers.step(); // each frame, before anything is drawn
```

**Gives back:** `step`, once a frame before the first picture is drawn: sends for what has joined since and lets in what is ready. `whenLinked(part)` waits for the meshes already under that part to be admitted, null if none wait. Keep stepping while waiting. `waiting`: how many meshes are not seen yet. **Ends:** `dispose()`.
