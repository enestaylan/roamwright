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
 * What is hidden is passed over, but for `drawNow`: objects about to be shown (a scene's cast, raised hidden behind its
 * curtain) are drawn into the pixel hidden as they are, and their shadows into a one-pixel target of each shadow map's
 * formats, so the frame that first shows them builds none of their pipelines.
 *
 * @module
 */

import * as THREE from 'three';
import { RENDER_LAYERS } from './context.js';
import { createPixelDrawer, vertexLayoutKey as vertexLayout } from './pixel-draw.js';
import { setAsShadowPass, shadowDepthFor } from './shadow-depth.js';
import { createMatchingRenderTarget, describeRenderTargetFormat } from './target-format.js';
import { createNextTask } from '../runtime/next-task.js';

const FENCE_GIVE_UP_MS = 4000; // a fence not passed by then is not waited for (a page in the background, a lost context)
const FENCE_POLL_MS = 2; // milliseconds between non-blocking fence checks while a pipeline builds

// Returns the fallback draw range when a geometry's range was temporarily zeroed (e.g. during a zero-range buffer upload
// staged by `handToCard`), `null` when its own draw range is already positive, or `false` when it has nothing to draw.
function warmDrawRange(geometry) {
  if (!geometry?.attributes?.position?.count) return false;
  if (geometry.drawRange.count > 0) return null;
  const saved = geometry.userData?.warmDrawRange;
  return saved && saved.count > 0 ? saved : false;
}

// Whether the card can be handed the object at all: a mesh, points, a line or a sprite with a material to show, positions
// to draw and a range and a count that draw them. An `InstancedMesh` flagged `warmWhenEmpty` (e.g. a range-windowed mesh
// from `createInstanceWindow` whose count is temporarily 0 at arrival) is also warmable while its parent subtree is visible.
function warmable(object) {
  if (!(object.isMesh || object.isPoints || object.isLine || object.isSprite)) return false;
  const material = object.material;
  if (!material || material.visible === false) return false;
  if (warmDrawRange(object.geometry) === false) return false;
  if (object.geometry?.isInstancedBufferGeometry) {
    if (object.geometry.instanceCount > 0) return true;
    return !!object.userData?.warmWhenEmpty;
  }
  if (!object.isInstancedMesh) return true;
  if (object.count > 0) return true;
  return !!object.userData?.warmWhenEmpty && (object.instanceMatrix?.count ?? 0) > 0;
}

// Traverses visible subtrees, additionally visiting direct `warmWhenEmpty` leaf meshes (such as range-windowed
// `InstancedMesh`es currently at `count = 0, visible = false`) without descending into hidden groups or spaces.
function traverseWarmable(object, visit) {
  if (object.visible === false) {
    if (object.userData?.warmWhenEmpty) visit(object);
    return;
  }
  visit(object);
  const children = object.children;
  for (let i = 0; i < children.length; i++) traverseWarmable(children[i], visit);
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

function targetFormatKey(into) {
  return into ? describeRenderTargetFormat(into).key : 'screen';
}

function programIds(programs) {
  let ids = '';
  for (let i = 0; i < programs.length; i++) ids += (i ? ',' : '') + programs[i].id;
  return ids;
}

/**
 * Create the pipeline warm-up of one scene: queues one representative per linked (target format,
 * program, vertex layout) or full-screen pass, warms them into a 1x1 scissor of the live target
 * (either fence-paced or immediately when `immediate: true`), and flushes remaining pipelines on demand.
 *
 * @param {object} options Renderer, scene, extraScenes, camera, target getter, optional `useProgram`, `place`, and `layer`.
 */
export function createPipelineWarmup({
  renderer,
  scene,
  extraScenes = [],
  camera,
  target,
  useProgram,
  place,
  layer = RENDER_LAYERS.warmDraw,
}) {
  const nextTask = createNextTask(); // checks a fence on the next task without a nested setTimeout floor
  const warmMask = 1 << layer;
  let gl = null; // the context, taken at the first draw: until then the renderer may still be a stand-in
  const drawn = new Set(); // the (target format, programs, layout) combinations already queued or handed over
  const queue = [];
  const lights = []; // the lights the view saw when `enqueue` last ran
  const lightMasks = [];
  const frustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  const runIntoPixel = createPixelDrawer(renderer);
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
    return passedFence(waiting);
  }

  // Resolves once the card passed `waiting`, asked without blocking: at once when there is none.
  function passedFence(waiting) {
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

  // Shows `object` and each hidden ancestor below `top` (kept in `shownOnPath`, to be hidden again), and says how many.
  const shownOnPath = [];
  function showPath(object, top) {
    let count = 0;
    for (let o = object; o && o !== top; o = o.parent) {
      if (o.visible !== false) continue;
      o.visible = true;
      shownOnPath[count++] = o;
    }
    return count;
  }

  // The scene (or extra scene) `object` hangs under, or null when it is in neither.
  function sceneOf(object) {
    let top = object;
    while (top.parent) top = top.parent;
    return top === scene || extraScenes.includes(top) ? top : null;
  }

  // One 1x1 target in the attachment formats of each kind of shadow map the scene's casting lights draw into (a point light's
  // cube faces have the formats of a plane), made on first need: a shadow drawn into it builds the pipeline the light's shadow
  // pass will use, and nothing of a live map is written. Lights whose map is not made yet are passed over.
  const shadowTargets = new Map();
  function shadowPasses() {
    const passes = [];
    if (!renderer.shadowMap?.enabled) return passes;
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      const map = light.castShadow ? light.shadow?.map : null;
      if (!map) continue;
      const format = describeRenderTargetFormat(map);
      const point = !!light.isPointLight;
      const key = 'shadow:' + format.key + (point ? ':point' : '');
      if (passes.some(pass => pass.key === key)) continue;
      let into = shadowTargets.get(format.key);
      if (!into) {
        into = createMatchingRenderTarget(1, 1, format);
        shadowTargets.set(format.key, into);
      }
      passes.push({ key, into, point });
    }
    return passes;
  }

  // The material the shadow pass draws `object` with, set as that pass sets it, or null where the pass would take Three's own
  // shared one (out of reach here; plain casters draw with it every shadow pass, so its pipelines are built early anyway).
  function shadowMaterialOf(object, point) {
    const own = object.material;
    if (Array.isArray(own)) return null;
    const shadow = (point ? object.customDistanceMaterial : object.customDepthMaterial) ?? shadowDepthFor(renderer, object, point);
    return shadow ? setAsShadowPass(renderer, shadow, own) : null;
  }

  // Runs one 1x1-scissored draw into `into` (null: screen) and restores all renderer state.
  function drawIntoPixel(into, draw) {
    gl ??= renderer.getContext();
    runIntoPixel(into, draw);
  }

  // Hands the card one scene object into a pixel of the target, with the view and the scene's lights lent to the warm
  // layer for the length of the draw, and everything put back after it. An item of `drawNow` may also be hidden (it and its
  // hidden ancestors are shown for the draw), be drawn in another material (its shadow's) and into another target.
  function handOverObject(item) {
    const { object, view, rootScene = scene, hidden = false, material = null } = item;
    if (!warmable(object)) return false;
    const into = item.into ?? target();
    if (rootScene === scene) lightsStillShow(view);
    const viewMask = view.layers.mask;
    const objectMask = object.layers.mask;
    const culled = object.frustumCulled;
    const wasVisible = object.visible;
    const wasCount = object.isInstancedMesh ? object.count : 0;
    const geometry = object.geometry;
    const wasInstanceCount = geometry.isInstancedBufferGeometry ? geometry.instanceCount : 0;
    const warmRange = warmDrawRange(geometry);
    const prevStart = geometry.drawRange.start;
    const prevCount = geometry.drawRange.count;
    if (rootScene === scene) {
      for (let i = 0; i < lights.length; i++) {
        lightMasks[i] = lights[i].layers.mask;
        lights[i].layers.mask |= warmMask;
      }
    }
    view.layers.mask = warmMask;
    object.layers.mask |= warmMask;
    object.frustumCulled = false; // drawn wherever it stands: the card builds the pipeline before it clips anything
    if (object.userData?.warmWhenEmpty) {
      object.visible = true;
      if (object.isInstancedMesh && object.count === 0) object.count = 1;
      if (geometry.isInstancedBufferGeometry && geometry.instanceCount === 0) geometry.instanceCount = 1;
    }
    if (warmRange) geometry.setDrawRange(warmRange.start, warmRange.count);
    const shown = hidden ? showPath(object, rootScene) : 0;
    const ownMaterial = object.material;
    const fog = rootScene.fog;
    if (material) {
      // a shadow material, drawn as Three's shadow pass draws it: with no scene, so with no fog (its program differs by fog)
      object.material = material;
      rootScene.fog = null;
    }
    try {
      drawIntoPixel(into, () => renderer.render(rootScene, view));
    } finally {
      object.material = ownMaterial;
      rootScene.fog = fog;
      for (let i = 0; i < shown; i++) shownOnPath[i].visible = false;
      if (warmRange) geometry.setDrawRange(prevStart, prevCount);
      view.layers.mask = viewMask;
      object.layers.mask = objectMask;
      object.frustumCulled = culled;
      object.visible = wasVisible;
      if (object.isInstancedMesh) object.count = wasCount;
      if (geometry.isInstancedBufferGeometry) geometry.instanceCount = wasInstanceCount;
      if (rootScene === scene) for (let i = 0; i < lights.length; i++) lights[i].layers.mask = lightMasks[i];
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
      const ready = item.kind === 'pass' ? item.material && item.material.visible !== false : warmable(item.object);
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

  // Drains every currently queued item in one burst without waiting on an earlier fence (used behind a loading bar).
  function drainNow() {
    while (queue.length) {
      burst.length = 0;
      while (burst.length < burstSize && queue.length) {
        const item = queue.shift();
        const ready = item.kind === 'pass' ? item.material && item.material.visible !== false : warmable(item.object);
        if (ready) burst.push(item);
      }
      if (!burst.length) break;
      if (useProgram) {
        for (let i = 0; i < burst.length; i++) {
          const programs = burst[i].programs;
          for (let j = 0; j < programs.length; j++) useProgram(programs[j]);
        }
      }
      for (let i = 0; i < burst.length; i++) {
        const item = burst[i];
        if (item.kind === 'pass') handOverPass(item);
        else handOverObject(item);
      }
      burst.length = 0;
    }
    gl ??= renderer.getContext();
    gl.flush();
  }

  function startPump(immediate = false) {
    if (!queue.length) return;
    stopped = false;
    if (immediate) {
      drainNow();
      return;
    }
    if (!running) {
      running = true;
      handNext();
    }
  }

  /** Queue one representative of every linked (target format, program, vertex layout) the scene shows. */
  function enqueue({ view = camera, cull = true, batch = 1, immediate = false } = {}) {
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
    const roots = extraScenes.length ? [scene, ...extraScenes] : [scene];
    for (let s = 0; s < roots.length; s++) {
      const rootScene = roots[s];
      if (!rootScene) continue;
      traverseWarmable(rootScene, object => {
        if (!warmable(object) || !object.layers.test(view.layers)) return;
        if (cull && object.frustumCulled && !frustum.intersectsObject(object)) return;
        const programs = linkedPrograms(renderer, object.material);
        if (!programs) return;
        const key = formats + '|' + programIds(programs) + '|' + vertexLayout(object.geometry, object);
        if (drawn.has(key)) return; // queued already, or handed over
        drawn.add(key);
        queue.push({ kind: 'object', object, view, rootScene, programs, key });
        count++;
      });
    }
    startPump(immediate);
    return count;
  }

  /** Queue one full-screen quad draw per linked (target format, program) from `[material, target]` entries. */
  function enqueuePasses(entries, { batch = 1, immediate = false } = {}) {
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
    startPump(immediate);
    return count;
  }

  /**
   * Stop the asynchronous queue and synchronously submit 1x1 draws for queued pass pipelines and any remaining linked
   * scene pipelines that the next real render of `view` would not draw on its own (out-of-frustum visible meshes,
   * `warmWhenEmpty` meshes, or geometries with a zeroed `drawRange` carrying `userData.warmDrawRange`).
   *
   * @param {object} [options]
   * @param {THREE.Camera} [options.view=camera] The camera for the upcoming render.
   * @param {boolean} [options.includeInFrustum=false] Also submit pipelines that are visible inside `view`'s frustum.
   * @returns {number} How many 1x1 warm draws were submitted.
   */
  function flush({ view = camera, includeInFrustum = false } = {}) {
    gl ??= renderer.getContext();
    if (gl?.isContextLost?.()) {
      stop();
      return 0;
    }
    const queuedPasses = [];
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (item.kind === 'pass') queuedPasses.push(item);
      else drawn.delete(item.key);
    }
    queue.length = 0;
    stopped = true;
    place?.();
    const formats = targetFormatKey(target());
    if (!includeInFrustum) {
      view.updateMatrixWorld();
      viewProjection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProjection);
    }
    collectLights(view);
    const inFrameKeys = new Set();
    const pending = new Map();
    const roots = extraScenes.length ? [scene, ...extraScenes] : [scene];
    for (let s = 0; s < roots.length; s++) {
      const rootScene = roots[s];
      if (!rootScene) continue;
      traverseWarmable(rootScene, object => {
        if (!warmable(object) || !object.layers.test(view.layers)) return;
        const programs = linkedPrograms(renderer, object.material);
        if (!programs) return;
        const key = formats + '|' + programIds(programs) + '|' + vertexLayout(object.geometry, object);
        if (drawn.has(key)) return;
        const drawnByFirstFrame =
          object.visible !== false &&
          (!object.isInstancedMesh || object.count > 0) &&
          (!object.geometry.isInstancedBufferGeometry || object.geometry.instanceCount > 0) &&
          object.geometry.drawRange.count > 0 &&
          (!object.frustumCulled || frustum.intersectsObject(object));
        if (!includeInFrustum && drawnByFirstFrame) {
          inFrameKeys.add(key);
          pending.delete(key);
          return;
        }
        if (!inFrameKeys.has(key) && !pending.has(key)) pending.set(key, { kind: 'object', object, view, rootScene, programs, key });
      });
    }
    const toDraw = queuedPasses;
    for (const item of pending.values()) {
      drawn.add(item.key);
      toDraw.push(item);
    }
    if (!toDraw.length) return 0;
    if (useProgram) {
      for (let i = 0; i < toDraw.length; i++) {
        const programs = toDraw[i].programs;
        for (let j = 0; j < programs.length; j++) useProgram(programs[j]);
      }
    }
    let count = 0;
    for (let i = 0; i < toDraw.length; i++) {
      const item = toDraw[i];
      if (item.kind === 'pass' ? handOverPass(item) : handOverObject(item)) count++;
    }
    return count;
  }

  /**
   * Draw every drawable under `roots` once now, hidden or not, into a pixel of the target (one per target format, programs and
   * vertex layout not drawn before), with the scene's lights; and each one that casts a shadow, in the material the shadow
   * pass draws it with, into a one-pixel target of each casting light's shadow map formats. For objects about to be shown (a
   * cast raised hidden behind a curtain): the frame that first shows them then builds none of their pipelines. Only programs
   * already linked are drawn (as a warm-up's `compiled` and `warmShadowPass` leave them), and objects in neither the scene nor
   * an extra scene are passed over. The draws are handed over at once; the queue is left as it is.
   *
   * @param {Iterable<THREE.Object3D>} roots The objects (and all below them) to draw.
   * @param {object} [options]
   * @param {THREE.Camera} [options.view=camera] The view they are drawn from.
   * @param {boolean} [options.shadows=true] Also draw the shadows of those that cast one.
   * @returns {Promise<number>} Kept once the card has passed the draws: how many were handed over.
   */
  function drawNow(roots, { view = camera, shadows = true } = {}) {
    gl ??= renderer.getContext();
    if (gl?.isContextLost?.()) return Promise.resolve(0);
    place?.();
    collectLights(view);
    const formats = targetFormatKey(target());
    const passes = shadows ? shadowPasses() : [];
    const items = [];
    const offer = (key, item) => {
      if (drawn.has(key)) return;
      drawn.add(key);
      items.push(item);
    };
    for (const root of roots) {
      const rootScene = sceneOf(root);
      if (!rootScene) continue;
      root.traverse(object => {
        if (!warmable(object) || !object.layers.test(view.layers)) return;
        const programs = linkedPrograms(renderer, object.material);
        if (!programs) return;
        const layout = vertexLayout(object.geometry, object);
        offer(formats + '|' + programIds(programs) + '|' + layout, { object, view, rootScene, programs, hidden: true });
        if (!object.castShadow) return;
        for (let i = 0; i < passes.length; i++) {
          const material = shadowMaterialOf(object, passes[i].point);
          const shadowPrograms = material && linkedPrograms(renderer, material);
          if (!shadowPrograms) continue;
          // the side the pass sets picks the program among the shared material's variants, so it is part of the key
          offer(passes[i].key + '|' + programIds(shadowPrograms) + '|' + layout + '|' + material.side, {
            object,
            view,
            rootScene,
            programs: shadowPrograms,
            hidden: true,
            material,
            into: passes[i].into,
          });
        }
      });
    }
    if (!items.length) return Promise.resolve(0);
    if (useProgram) for (let i = 0; i < items.length; i++) for (const program of items[i].programs) useProgram(program);
    let count = 0;
    for (let i = 0; i < items.length; i++) if (handOverObject(items[i])) count++;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return passedFence(sync).then(() => count);
  }

  /** Drop what is queued: nothing more is drawn once the draw in flight has been passed by the card. What was dropped can be queued again. */
  function stop() {
    stopped = true;
    for (let i = 0; i < queue.length; i++) drawn.delete(queue[i].key);
    queue.length = 0;
  }

  /** Stop the pass and release internal scratch geometry and targets. */
  function dispose() {
    stop();
    for (const into of shadowTargets.values()) into.dispose();
    shadowTargets.clear();
    if (quad) {
      quad.geometry.dispose();
      quad = quadScene = quadCamera = null;
    }
  }

  return {
    enqueue,
    enqueuePasses,
    drawNow,
    flush,
    stop,
    dispose,
    get busy() {
      return running;
    },
  };
}
