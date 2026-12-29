---
title: rendering/gpu
---

# rendering/gpu

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/gpu/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A picture that fits its page and no more pixels than the device can draw

`createViewportSizer` of `rendering/gpu/viewport.js` ([Parts](part.md)). The size the picture is drawn at: the page's own, at the screen's density, and never more than the limit of the device (`runtime/device/picture-limits.js`).

```js
import { createViewportSizer } from 'roamwright/rendering/gpu/viewport.js';

const viewport = createViewportSizer({ renderer, width: () => innerWidth, height: () => innerHeight });
viewport.resize();
viewport.setShare(0.75); // from the next sizing on, a level of quality that draws less
```

**Gives back:** `setShare`: the share of each side of the limit that is drawn from the next sizing on; a screen under that keeps its own pixels. `drawnSize`: the picture's size, pixels.

## A renderer, a scene and a camera to begin a world with

`createRenderContext` of `rendering/gpu/context.js` ([Parts](part.md)). Create the Three.js renderer, scenes and camera used by a Roamwright world, and define the default Three.js visibility layer numbers shared across rendering passes.

```js
import { createRenderContext } from 'roamwright/rendering/gpu/context.js';

const { renderer, scene, camera } = createRenderContext(document.querySelector('canvas'));
```

**Gives back:** The renderer, main scene, camera, world group and a separate scene for effects. **Shown by:** [istanbul-today/world.js](../../examples/istanbul-today/world.js), [stage.js](../../examples/stage.js).

## A texture from a few lines of arithmetic

`pixelTexture` of `rendering/gpu/textures.js` ([Matter and motion](matter.md)). Textures from pixels a function works out or a canvas draws, and how they reach the graphics card without holding a frame.

```js
import { pixelTexture } from 'roamwright/rendering/gpu/textures.js';

const checks = pixelTexture(64, (u, v, out) => out.fill((Math.floor(u * 8) + Math.floor(v * 8)) % 2 ? 230 : 60));
```

**Gives back:** The texture.

## Textures painted on workers while the page starts

`createTextureFills` of `rendering/gpu/texture-fills.js` ([Matter and motion](matter.md)). Makes textures on workers while the page starts: each is empty until its pixels come, and the first frame waits for those asked for by then.

```js
import { createTextureFills } from 'roamwright/rendering/gpu/texture-fills.js';

const fills = createTextureFills({
    definitions: { stone: { size: 256 } },
    fillPixels: () => new Uint8Array(256 * 256 * 4).fill(128),
  }),
  stone = fills.filledTexture('stone');
```

**Gives back:** `filledTexture(name, options)`; `fillTextures()`, which sends the requests off; `texturesFilled()`, a promise for the first frame to wait for; and `filledLater(name, options)` for one that is needed only later.

## To free the memory of a place that the visitor has left

`markSharedGeometry` of `rendering/gpu/dispose-meshes.js` ([Matter and motion](matter.md)). Frees what a place held on the graphics card when it is left, and leaves alone what other places share.

```js
import * as THREE from 'three';
import { disposeMeshRoots, markSharedGeometry } from 'roamwright/rendering/gpu/dispose-meshes.js';

const crate = new THREE.Mesh(markSharedGeometry(geometry), material); // other places draw with this shape too: it stays
worldGroup.add(crate);
disposeMeshRoots([worldGroup]);
```

## What a page holds in memory, on a phone that nothing can be attached to

`estimateMemory` of `rendering/gpu/memory-estimate.js` ([A world](world.md)). Reckons what a page holds in memory, on the page and on the graphics card, for a report from a phone that cannot be looked into.

```js
import { estimateMemory } from 'roamwright/rendering/gpu/memory-estimate.js';

const { meshes, textures } = estimateMemory(scene); // bytes; a walk through the whole scene, so never inside a frame
console.log(`${Math.round((meshes + textures) / 1e6)} MB on the card`);
```

**Gives back:** `script`, `meshes`, `textures`, `targets`.

## Public, without an example yet

- `rendering/gpu/alpha-mips.js`: Coverage-preserving alpha mipmap generation and transparent-border colour dilation for foliage and cutout atlases.
- `rendering/gpu/buffer-read-back.js`: Reads numbers back from the graphics card without holding a frame up.
- `rendering/gpu/glsl-literal.js`: Numbers written into GLSL source from a caller's options.
- `rendering/gpu/gpu-fence.js`: Non-blocking WebGL2 GPU command fence tracker: lets paced uploaders detect when the GPU is still draining a prior shader compile or heavy buffer upload without stalling the CPU.
- `rendering/gpu/index-buffer.js`: Moves triangles' vertex numbers from one place on the graphics card to another without bringing them back to the page.
- `rendering/gpu/pixel-draw.js`: Shared 1x1 scissored offscreen/screen draw and vertex-layout key helpers used by pipeline warm-up and pre-show GPU upload passes.
- `rendering/gpu/quad-index.js`: One list of triangles shared by everything built of four-cornered faces, which then need none of their own.
- `rendering/gpu/stands.js`: Whether an object of a scene is there now: what is hidden or taken down is not in anybody's way either.
- `rendering/gpu/target-format.js`: Render-target format inspection and matching helpers.
- `rendering/gpu/upload-ranges.js`: Puts a geometry too big for one frame's upload budget on the card by ranges, over several frames.
