/**
 * Pipeline warm-up: hands the card, one draw at a time and only while the page waits, every program a scene's first frame
 * draws into its target (and any full-screen post-processing passes into theirs), so the card builds its pipelines behind
 * the loading bar instead of in that frame's wait.
 *
 * On Metal (through ANGLE) and D3D12 a program is linked when `renderer.compile()` says so, but the card's driver builds the
 * pipeline of a program on the first draw that binds it to a framebuffer's formats and a vertex layout: about 40 ms a
 * pipeline on an M5 Pro, a hundred of them on a world's first frame, and that frame waits for each. Drawing them all at
 * once does not shorten the wait: every synchronous call the page makes afterwards (a program's first uniform lookup, an
 * upload that needs its buffer back) then waits for the whole queue. So this pass draws one representative object per
 * (target format, program, vertex layout) — or one full-screen quad pass per (target format, program) — into a one-pixel
 * scissor of its real target, puts a fence after it, and draws the next only once the card has passed the fence. The page's
 * own calls then wait for one pipeline at most, and the pipelines build while the page waits on workers or on the links of
 * programs still compiling. Nothing shows: one pixel of a target the first real frame draws over, and the pass is stopped
 * (`stop`) before that frame is drawn.
 *
 * @module
 */

import * as THREE from 'three';
import { RENDER_LAYERS } from './context.js';
import { describeRenderTargetFormat } from './target-format.js';
import { createNextTask } from '../runtime/next-task.js';

const FENCE_GIVE_UP_MS = 4000; // a fence not passed by then is not waited for (a page in the background, a lost context)
const FENCE_POLL_MS = 2; // milliseconds between non-blocking fence checks while a pipeline builds

// Whether the card can be handed the object at all: a mesh, points, a line or a sprite with a material to show, positions
// to draw and a range and a count that draw them.
function drawable(object) {
  if (!(object.isMesh || object.isPoints || object.isLine || object.isSprite)) return false;
  const material = object.material;
  if (!material || material.visible === false) return false;
  const geometry = object.geometry;
  if (!geometry?.attributes?.position?.count || geometry.drawRange.count === 0) return false;
  return !object.isInstancedMesh || object.count > 0;
}

// The programs a material draws with (Three keeps one per output colour space), or null while any of them is still linking:
// a draw that reached a linking program would wait for its link.
function linkedPrograms(renderer, material) {
  const list = [];
  const materials = Array.isArray(material) ? material : [material];
  for (let i = 0; i < materials.length; i++) {
    const one = materials[i];
    if (one.visible === false) continue;
    const variants = renderer.properties.get(one).programs;
    if (!variants) return null;
    for (const program of variants.values()) {
      if (!program.isReady()) return null;
      list.push(program);
    }
  }
  return list.length ? list : null;
}

// What the card's pipeline depends on in a geometry and its object: each attribute's name, size, store and normalisation,
// an index buffer, and the object's kind (instanced, skinned, batched), which change the vertex stage or its bindings.
function vertexLayout(geometry, object) {
  const attributes = geometry.attributes;
  let key = '';
  for (const name in attributes) {
    const attribute = attributes[name];
    const store = attribute.array ?? attribute.data?.array;
    key += (key ? ',' : '') + name + attribute.itemSize + (attribute.normalized ? 'n' : '') + (store?.constructor?.name ?? attribute.type);
  }
  if (geometry.index) key += '|index';
  if (object.isInstancedMesh) key += '|instanced';
  if (object.isSkinnedMesh) key += '|skinned';
  if (object.isBatchedMesh) key += '|batched';
  return key;
}

function targetFormatKey(into) {
  return into ? describeRenderTargetFormat(into).key : 'screen';
}

function programIds(programs) {
  let ids = '';
  for (let i = 0; i < programs.length; i++) ids += (i ? ',' : '') + programs[i].id;
  return ids;
}

/**
 * Create the pipeline warm-up of one scene.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer The renderer the scene is drawn with.
 * @param {THREE.Scene} options.scene The scene whose first frame is prepared.
 * @param {THREE.Camera} options.camera The camera the first frame is drawn with.
 * @param {() => THREE.WebGLRenderTarget | null} options.target Read at each enqueue and draw: the target the scene's frame
 *   is drawn into (`null`: the screen). The pipelines are built for its attachment formats, so they must be the frame's own.
 * @param {(program: object) => void} [options.useProgram] Looks a program's uniforms up before its first draw (a
 *   synchronous round trip, made while the card is idle); without it Three does it inside the draw.
 * @param {() => void} [options.place] Places the scene's world matrices before objects are picked by the view, for a scene
 *   that keeps its own matrices rather than Three's automatic ones.
 * @param {number} [options.layer=RENDER_LAYERS.warmDraw] The layer lent, for the length of one draw, to the object drawn
 *   and to the lights the view sees.
 * @returns {{
 *   enqueue: (options?: object) => number,
 *   enqueuePasses: (entries: Array<[THREE.Material, THREE.WebGLRenderTarget | null]>) => number,
 *   stop: () => void,
 *   dispose: () => void,
 *   readonly busy: boolean,
 * }}
 *   `enqueue({ view = camera, cull = true })` queues one representative of every linked (target format, program, vertex
 *   layout) the scene shows (only those the view's frustum reaches, when `cull`) and hands them over from now on; it says
 *   how many it queued.
 *   `enqueuePasses(entries)` queues one full-screen quad draw per linked (target format, program) from `[material, target]`
 *   pairs (for post-processing passes such as `postMaterials()`).
 *   `stop()` drops what is queued: nothing more is drawn once the draw in flight has been passed by the card.
 *   `dispose()` stops the pass and releases its internal full-screen quad geometry.
 *   `busy` says whether a draw is queued or in flight.
 */
export function createPipelineWarmup({ renderer, scene, camera, target, useProgram, place, layer = RENDER_LAYERS.warmDraw }) {
  const nextTask = createNextTask(); // checks a fence on the next task without a nested setTimeout floor
  const warmMask = 1 << layer;
  let gl = null; // the context, taken at the first draw: until then the renderer may still be a stand-in
  const drawn = new Set(); // the (target format, programs, layout) combinations already queued or handed over
  const queue = [];
  const lights = []; // the lights the view saw when `enqueue` last ran
  const lightMasks = [];
  const frustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  const savedViewport = new THREE.Vector4();
  const savedScissor = new THREE.Vector4();
  let quad = null; // lazy full-screen quad for `enqueuePasses`
  let quadScene = null;
  let quadCamera = null;
  let fence = null; // the fence after the last burst of draws, until the card passes it
  let running = false;
  let stopped = false;
  let burstSize = 1; // draws handed over per fence; kept at 1 unless the caller expects a longer main-thread wait

  // Resolves once the card passed the last draw's fence, asked without blocking: at once when there is none.
  function cardPassed() {
    const waiting = fence;
    fence = null;
    if (!waiting) return Promise.resolve();
    return new Promise(resolve => {
      const since = performance.now();
      const ask = () => {
        const passed = gl.clientWaitSync(waiting, 0, 0) !== gl.TIMEOUT_EXPIRED;
        if (!passed && performance.now() - since < FENCE_GIVE_UP_MS) {
          setTimeout(ask, FENCE_POLL_MS);
          return;
        }
        gl.deleteSync(waiting);
        resolve();
      };
      nextTask(ask);
    });
  }

  // The lights are collected by `enqueue`; a light shown or hidden since changes the programs Three picks, so the view's
  // lights are collected again when one of them no longer shows.
  function lightsStillShow(view) {
    for (let i = 0; i < lights.length; i++) {
      for (let object = lights[i]; object; object = object.parent) {
        if (object.visible === false) {
          collectLights(view);
          return;
        }
      }
    }
  }

  function collectLights(view) {
    lights.length = 0;
    scene.traverseVisible(object => {
      if (object.isLight && object.layers.test(view.layers)) lights.push(object);
    });
  }

  // Runs one 1x1-scissored draw into `into` (null: screen) and restores all renderer state.
  function drawIntoPixel(into, draw) {
    gl ??= renderer.getContext();
    const previous = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace();
    const mip = renderer.getActiveMipmapLevel();
    const autoClear = renderer.autoClear;
    const shadowAuto = renderer.shadowMap.autoUpdate;
    const shadowNeeds = renderer.shadowMap.needsUpdate;
    let scissorTest;
    try {
      // nothing cleared and no shadow map drawn: the first real frame does both, whole
      renderer.autoClear = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      if (into) {
        savedViewport.copy(into.viewport);
        savedScissor.copy(into.scissor);
        scissorTest = into.scissorTest;
        into.viewport.set(0, 0, 1, 1);
        into.scissor.set(0, 0, 1, 1);
        into.scissorTest = true;
        renderer.setRenderTarget(into);
      } else {
        renderer.setRenderTarget(null);
        renderer.getViewport(savedViewport);
        renderer.getScissor(savedScissor);
        scissorTest = renderer.getScissorTest();
        renderer.setViewport(0, 0, 1, 1);
        renderer.setScissor(0, 0, 1, 1);
        renderer.setScissorTest(true);
      }
      draw();
    } finally {
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = shadowAuto;
      renderer.shadowMap.needsUpdate = shadowNeeds;
      if (into) {
        into.viewport.copy(savedViewport);
        into.scissor.copy(savedScissor);
        into.scissorTest = scissorTest;
      } else {
        renderer.setViewport(savedViewport);
        renderer.setScissor(savedScissor);
        renderer.setScissorTest(scissorTest);
      }
      renderer.setRenderTarget(previous, face, mip);
    }
  }

  // Hands the card one scene object into a pixel of the target, with the view and the scene's lights lent to the warm
  // layer for the length of the draw, and everything put back after it.
  function handOverObject(item) {
    const { object, view } = item;
    if (!drawable(object)) return false;
    const into = target();
    lightsStillShow(view);
    const viewMask = view.layers.mask;
    const objectMask = object.layers.mask;
    const culled = object.frustumCulled;
    for (let i = 0; i < lights.length; i++) {
      lightMasks[i] = lights[i].layers.mask;
      lights[i].layers.mask |= warmMask;
    }
    view.layers.mask = warmMask;
    object.layers.mask |= warmMask;
    object.frustumCulled = false; // drawn wherever it stands: the card builds the pipeline before it clips anything
    try {
      drawIntoPixel(into, () => renderer.render(scene, view));
    } finally {
      view.layers.mask = viewMask;
      object.layers.mask = objectMask;
      object.frustumCulled = culled;
      for (let i = 0; i < lights.length; i++) lights[i].layers.mask = lightMasks[i];
    }
    return true;
  }

  // Hands the card one full-screen pass material into its own target.
  function handOverPass(item) {
    const { material, into } = item;
    if (!material || material.visible === false) return false;
    if (!quad) {
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
      quad.frustumCulled = false;
      quadScene = new THREE.Scene();
      quadScene.add(quad);
      quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    quad.material = material;
    try {
      drawIntoPixel(into, () => renderer.render(quadScene, quadCamera));
    } finally {
      quad.material = null;
    }
    return true;
  }

  // Hands over up to `burstSize` queued draws per fence. Uniform lookups (`useProgram`) run for the whole burst before
  // any draw is submitted so a synchronous lookup never stalls behind an earlier draw in the same burst.
  const burst = [];
  function handNext() {
    if (stopped || !queue.length) {
      running = false;
      return;
    }
    burst.length = 0;
    while (burst.length < burstSize && queue.length) {
      const item = queue.shift();
      const ready = item.kind === 'pass' ? item.material && item.material.visible !== false : drawable(item.object);
      if (ready) burst.push(item);
    }
    if (!burst.length) {
      running = false;
      return;
    }
    if (useProgram) {
      for (let i = 0; i < burst.length; i++) {
        const programs = burst[i].programs;
        for (let j = 0; j < programs.length; j++) useProgram(programs[j]);
      }
    }
    let issued = false;
    for (let i = 0; i < burst.length; i++) {
      const item = burst[i];
      if (item.kind === 'pass' ? handOverPass(item) : handOverObject(item)) issued = true;
    }
    burst.length = 0;
    if (!issued) {
      running = false;
      return;
    }
    gl ??= renderer.getContext();
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    cardPassed().then(handNext);
  }

  function startPump() {
    if (!queue.length) return;
    stopped = false;
    if (!running) {
      running = true;
      handNext();
    }
  }

  /**
   * Queue one representative of every linked (target format, program, vertex layout) the scene shows and hand them over.
   *
   * @param {object} [options]
   * @param {THREE.Camera} [options.view=camera] The view whose lights and layers the first frame is drawn with.
   * @param {boolean} [options.cull=true] Queue only what the view's frustum reaches; without it, everything the scene shows.
   * @param {number} [options.batch=1] Maximum draws submitted before waiting on a fence; higher values keep the card busy
   *   across a long main-thread task, with all uniform lookups in a burst run before any draw is submitted.
   * @returns {number} How many combinations were queued.
   */
  function enqueue({ view = camera, cull = true, batch = 1 } = {}) {
    burstSize = Math.max(1, batch | 0);
    place?.();
    const formats = targetFormatKey(target());
    if (cull) {
      view.updateMatrixWorld();
      viewProjection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProjection);
    }
    collectLights(view);
    let count = 0;
    scene.traverseVisible(object => {
      if (!drawable(object) || !object.layers.test(view.layers)) return;
      if (cull && object.frustumCulled && !frustum.intersectsObject(object)) return;
      const programs = linkedPrograms(renderer, object.material);
      if (!programs) return;
      const key = formats + '|' + programIds(programs) + '|' + vertexLayout(object.geometry, object);
      if (drawn.has(key)) return; // queued already, or handed over
      drawn.add(key);
      queue.push({ kind: 'object', object, view, programs, key });
      count++;
    });
    startPump();
    return count;
  }

  /**
   * Queue one full-screen quad draw per linked (target format, program) from `[material, target]` entries (such as
   * `postMaterials()`).
   *
   * @param {Array<[THREE.Material, THREE.WebGLRenderTarget | null]>} entries Pass materials paired with their targets.
   * @param {object} [options]
   * @param {number} [options.batch=1] Maximum draws submitted per fence.
   * @returns {number} How many pass pipelines were queued.
   */
  function enqueuePasses(entries, { batch = 1 } = {}) {
    burstSize = Math.max(1, batch | 0);
    let count = 0;
    for (let i = 0; i < entries.length; i++) {
      const [material, into = null] = entries[i];
      if (!material || material.visible === false) continue;
      const programs = linkedPrograms(renderer, material);
      if (!programs) continue;
      const key = targetFormatKey(into) + '|pass|' + programIds(programs);
      if (drawn.has(key)) continue;
      drawn.add(key);
      queue.push({ kind: 'pass', material, into, programs, key });
      count++;
    }
    startPump();
    return count;
  }

  /** Drop what is queued: nothing more is drawn once the draw in flight has been passed by the card. What was dropped can be queued again. */
  function stop() {
    stopped = true;
    for (let i = 0; i < queue.length; i++) drawn.delete(queue[i].key);
    queue.length = 0;
  }

  /** Stop the pass and release internal scratch geometry. */
  function dispose() {
    stop();
    if (quad) {
      quad.geometry.dispose();
      quad = quadScene = quadCamera = null;
    }
  }

  return {
    enqueue,
    enqueuePasses,
    stop,
    dispose,
    get busy() {
      return running;
    },
  };
}
