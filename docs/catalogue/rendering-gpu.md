---
title: rendering/gpu
---

# rendering/gpu

<!-- Made from the comments of the modules by scripts/catalogue.mjs (`make docs`): change it there. -->

Every module of `rendering/gpu/`, each once: what a world can take, with its smallest example and the parts that only it is made of; then the others. [All needs](README.md).

## A material made ready before it is first seen, by a draw of one pixel

`createPixelDrawer` of `rendering/gpu/pixel-draw.js` ([Matter and motion](matter.md)). Shared 1x1 scissored offscreen/screen draw and vertex-layout key helpers used by pipeline warm-up and pre-show GPU upload passes.

```js
import { createPixelDrawer } from 'roamwright/rendering/gpu/pixel-draw.js';

const drawPixel = createPixelDrawer(renderer);
```

## A mesh of a million points sent to the card over several frames

`uploadSources` of `rendering/gpu/upload-ranges.js` ([Matter and motion](matter.md)). Puts a geometry too big for one frame's upload budget on the card by ranges, over several frames.

```js
import { createUploadRanges, uploadSources } from 'roamwright/rendering/gpu/upload-ranges.js';

const { available } = createUploadRanges(null); // false: this page's card cannot
const sources = uploadSources(geometry); // what would be sent
```

## A number or a colour of mine written into a shader's text

`glslFloat` of `rendering/gpu/glsl-literal.js` ([Matter and motion](matter.md)). Numbers written into GLSL source from a caller's options.

```js
import { glslFloat, glslVec3 } from 'roamwright/rendering/gpu/glsl-literal.js';

const glsl = `color *= ${glslFloat(2)} * ${glslVec3([1, 0.9, 0.8])};`;
```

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

## A second picture to draw into that has the same format as the first

`createMatchingRenderTarget` of `rendering/gpu/target-format.js` ([Matter and motion](matter.md)). Render-target format inspection and matching helpers. Lets secondary passes (planar reflections, offscreen probes, warm-up targets) share the exact colour internal format and depth attachment kind of a primary scene render target so graphics drivers such as ANGLE/Metal reuse one compiled pipeline state across both passes.

```js
import * as THREE from 'three';
import { createMatchingRenderTarget } from 'roamwright/rendering/gpu/target-format.js';

const target = createMatchingRenderTarget(512, 256, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
```

**Gives back:** Newly allocated render target matching the described format.

## A texture from a few lines of arithmetic

`pixelTexture` of `rendering/gpu/textures.js` ([Matter and motion](matter.md)). Textures from pixels a function works out or a canvas draws, and how they reach the graphics card without holding a frame.

```js
import { pixelTexture } from 'roamwright/rendering/gpu/textures.js';

const checks = pixelTexture(64, (u, v, out) => out.fill((Math.floor(u * 8) + Math.floor(v * 8)) % 2 ? 230 : 60));
```

**Gives back:** The texture.

## Leaves and grass that do not grow thin far away

`buildCoveragePreservingMipmaps` of `rendering/gpu/alpha-mips.js` ([Matter and motion](matter.md)). Coverage-preserving alpha mipmap generation and transparent-border colour dilation for foliage and cutout atlases.

```js
import { buildCoveragePreservingMipmaps } from 'roamwright/rendering/gpu/alpha-mips.js';

const leaf = new Uint8Array(4 * 4 * 4).fill(255);
const sizes = buildCoveragePreservingMipmaps(leaf, 4, 4); // 4, 2 and 1 texels wide
```

**Gives back:** Full mip chain ready for `DataTexture.mipmaps`.

## Numbers fetched back from the graphics card without a stutter

`readBack` of `rendering/gpu/buffer-read-back.js` ([Matter and motion](matter.md)). Reads numbers back from the graphics card without holding a frame up. To read a buffer at once is to wait until the card has done all it was given before, up to twenty milliseconds in a frame that is seen. So the part asked for is copied on the card into a buffer of its own, and read some frames later, when the card says that the copy is made.

```js
import { readBack } from 'roamwright/rendering/gpu/buffer-read-back.js';

const reading = readBack(null, null, { bytes: 16, Typed: Float32Array }); // step it once a frame until it is done
```

**Gives back:** The numbers, or null where there are none.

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

## To know when the card has done what I gave it, and not wait for it

`createGpuFence` of `rendering/gpu/gpu-fence.js` ([Matter and motion](matter.md)). Non-blocking WebGL2 GPU command fence tracker: lets paced uploaders detect when the GPU is still draining a prior shader compile or heavy buffer upload without stalling the CPU.

```js
import { createGpuFence } from 'roamwright/rendering/gpu/gpu-fence.js';

const fence = createGpuFence(renderer);
fence.mark(); // after a heavy frame; `fence.busy()` until the card is through
```

**Gives back:** `mark`, `busy`, `drop`.

## Triangles moved about within the card's memory

`createIndexOffsetter` of `rendering/gpu/index-buffer.js` ([Matter and motion](matter.md)). Moves triangles' vertex numbers from one place on the graphics card to another without bringing them back to the page.

```js
import { createIndexOffsetter } from 'roamwright/rendering/gpu/index-buffer.js';

const moveIndices = createIndexOffsetter(renderer); // (source, target, from, to, count, vertexOffset)
```

**Gives back:** Copy `count` indices from `sourceStart` to `targetStart`, in elements. Copy bindings are left empty.

## Walls and signs of four corners that share one list of triangles

`checkQuadGeometry` of `rendering/gpu/quad-index.js` ([Matter and motion](matter.md)). One list of triangles shared by everything built of four-cornered faces, which then need none of their own.

```js
import * as THREE from 'three';
import { checkQuadGeometry } from 'roamwright/rendering/gpu/quad-index.js';

const corners = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
checkQuadGeometry(corners, 0, 4); // throws where they are not whole faces
```

## What a page holds in memory, on a phone that nothing can be attached to

`estimateMemory` of `rendering/gpu/memory-estimate.js` ([A world](world.md)). Reckons what a page holds in memory, on the page and on the graphics card, for a report from a phone that cannot be looked into.

```js
import { estimateMemory } from 'roamwright/rendering/gpu/memory-estimate.js';

const { meshes, textures } = estimateMemory(scene); // bytes; a walk through the whole scene, so never inside a frame
console.log(`${Math.round((meshes + textures) / 1e6)} MB on the card`);
```

**Gives back:** `script`, `meshes`, `textures`, `targets`.

## Whether a thing in the scene is to be seen at all, with all it hangs under

`standsInScene` of `rendering/gpu/stands.js` ([Matter and motion](matter.md)). Whether an object of a scene is there now: what is hidden or taken down is not in anybody's way either.

```js
import * as THREE from 'three';
import { standsInScene } from 'roamwright/rendering/gpu/stands.js';

const isThere = standsInScene(scene.add(new THREE.Mesh(geometry)).children[0]);
```

**Gives back:** Whether it and all it hangs under are shown, up to a scene. Distance and the camera do not count.
