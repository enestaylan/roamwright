/**
 * Has the shaders of a scene built before it is shown, so that nobody waits for them in the middle of a frame.
 *
 * ```js
 * const warmup = createShaderWarmup({ renderer, scene, camera, useProgram: program => program.getUniforms() });
 * await warmup.compiled(scene, camera, scene);
 * ```
 *
 * @level part
 * @need every shader of a group ready before the group is shown
 * @module
 */

import * as THREE from 'three';
import { nextFrame } from '../../runtime/frames/frame-yield.js';
import { setAsShadowPass, shadowDepthFor } from '../materials/shadow-depth.js';

/**
 * How an object is drawn, by name: `WebGLPrograms` chooses a program by the object and its geometry too, not by the material alone.
 *
 * @param {THREE.Object3D} object A mesh, points, a line or a sprite.
 * @returns {string} The same for two objects that one material draws with one program.
 */
export function meshKind(object) {
  const { morphAttributes: morph = {}, attributes = {} } = object.geometry ?? {};
  let key = '';
  if (object.isSkinnedMesh) key += ':skin';
  if (object.isInstancedMesh) {
    key += ':instances';
    if (object.instanceColor) key += ':instanceColor';
    if (object.morphTexture) key += ':instanceMorph';
  }
  if (object.isBatchedMesh) key += object._colorsTexture ? ':batchColor' : ':batch';
  if (object.isPoints) key += attributes.uv ? ':pointUV' : ':points';
  if (object.isLine) key += ':line';
  if (object.isSprite) key += object.center ? ':spriteCenter' : ':sprite';
  if (morph.position?.length || morph.normal?.length || morph.color?.length) {
    key += ':morph:' + (morph.position?.length ?? 0) + ':' + (morph.normal?.length ?? 0) + ':' + (morph.color?.length ?? 0);
  }
  if (attributes.uv1) key += ':uv1';
  if (attributes.uv2) key += ':uv2';
  if (attributes.uv3) key += ':uv3';
  if (attributes.tangent) key += ':tangent';
  if (!attributes.normal) key += ':flat';
  if (attributes.color?.itemSize === 4) key += ':rgba';
  return key;
}

function representatives(root) {
  const picked = new Map();
  root.traverse(object => {
    if (!(object.isMesh || object.isPoints || object.isLine || object.isSprite) || !object.material) return;
    // Empty placeholder geometries (e.g. an unpopulated PieceBatch or pending worker mesh) cannot be drawn and lack
    // vertex normals, which causes Three.js to compile an unwanted FLAT_SHADED program variant.
    if (!object.geometry?.attributes?.position) return;
    const materials = Array.isArray(object.material) ? object.material.map(material => material.uuid).join(',') : object.material.uuid;
    const key = materials + ':' + meshKind(object);
    if (!picked.has(key)) picked.set(key, object);
  });
  return [...picked.values()];
}

const shadowSide = [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide];

/**
 * Compile a group's programs in its lighting environment, including material overrides and full-screen passes, and say when
 * the card has linked them. All scratch resources and readiness polling belong to this renderer instance.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer The renderer the programs are compiled for.
 * @param {THREE.Scene} options.scene The scene whose lights and fog the programs are compiled with.
 * @param {THREE.Camera} options.camera The default view.
 * @param {() => Array<[THREE.Material, THREE.WebGLRenderTarget | null]>} [options.postMaterials] Full-screen pass materials
 *   and the targets they draw into, for `warmPostPasses`.
 * @param {(program: object) => void} [options.useProgram] Initializes one program's uniforms and attributes. Called once,
 *   only after its parallel-compile completion poll succeeds, so its synchronous queries overlap the other programs' links.
 * @param {() => boolean} [options.deferUse] When true (e.g. once live rendering has begun), skips synchronous `useProgram`
 *   calls inside the polling timer and hands ready programs to `scheduleUse` instead so one program initializes per frame.
 * @param {(program: object) => void} [options.scheduleUse] Queues one ready program for frame-paced initialization when
 *   `deferUse()` is true.
 * @param {() => void} [options.onReady] Called after a polling tick reports one or more newly linked programs ready while
 *   not deferred (e.g. behind a loading bar), so callers can stream newly ready pipelines onto the GPU immediately.
 * @param {number} [options.pollIntervalMs=10] Milliseconds between checks of the programs still linking.
 * @returns {object} The scene, shadow and post-pass warm-ups, their incremental and sliced forms, and their disposal.
 */
export function createShaderWarmup({
  renderer,
  scene,
  camera,
  postMaterials = () => [],
  useProgram,
  deferUse = () => false,
  scheduleUse,
  onReady,
  pollIntervalMs = 10,
}) {
  const target = new THREE.WebGLRenderTarget(1, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), []);
  const twins = new Map();
  const shadowWarmed = [new WeakMap(), new WeakMap()]; // caster -> the warmStamp its sun (0) or point (1) shadow was warmed under
  const pending = new Set();
  const ready = new WeakSet();
  let timer;

  function poll() {
    const live = new Set(renderer.info.programs);
    const deferred = deferUse();
    let newlyReady = false;
    for (const entry of pending) {
      for (const program of entry.programs) {
        if (!live.has(program)) entry.programs.delete(program);
        else if (ready.has(program) || program.isReady()) {
          if (!ready.has(program)) {
            ready.add(program);
            newlyReady = true;
            // Before frames are drawn, initialize behind remaining links; once live, hand off to frame-paced initialization
            // so a wave of newly linked programs never holds a frame inside the timer callback.
            if (deferred) scheduleUse?.(program);
            else useProgram?.(program);
          }
          entry.programs.delete(program);
        }
      }
      if (entry.programs.size) continue;
      pending.delete(entry);
      entry.finish();
    }
    if (newlyReady && !deferred) onReady?.();
    timer = pending.size ? setTimeout(poll, pollIntervalMs) : undefined;
  }

  function begin(traverse, root, view, lit, yieldIfReady = false, signal, onPending = null) {
    const materials = renderer.compile(
      {
        traverse,
        traverseVisible: visit => {
          if (lit !== root) root.traverseVisible(visit);
        },
      },
      view,
      lit,
    );
    const programs = new Set();
    for (const material of materials) {
      const variants = renderer.properties.get(material).programs;
      if (variants)
        for (const program of variants.values()) {
          if (!ready.has(program)) programs.add(program);
        }
    }
    if (programs.size) onPending?.();
    if (!programs.size && !yieldIfReady) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const entry = {
        programs,
        finish() {
          signal?.removeEventListener('abort', abort);
          resolve();
        },
      };
      function abort() {
        pending.delete(entry);
        if (!pending.size) {
          clearTimeout(timer);
          timer = undefined;
        }
        reject(signal.reason);
      }
      if (signal?.aborted) {
        abort();
        return;
      }
      signal?.addEventListener('abort', abort, { once: true });
      pending.add(entry);
      if (timer === undefined) timer = setTimeout(poll, 0);
    });
  }

  function withTarget(into, work) {
    const previous = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace();
    const level = renderer.getActiveMipmapLevel();
    renderer.setRenderTarget(into);
    try {
      return work();
    } finally {
      renderer.setRenderTarget(previous, face, level);
    }
  }

  function compiled(root, view = camera, lit = root) {
    const objects = representatives(root);
    return begin(visit => objects.forEach(visit), root, view, lit);
  }

  // Whether `object` still hangs under `root` (or one of `root.roots`, when disjoint subtrees share a pass): a slice
  // compiled later skips what a step built meanwhile took away.
  function under(object, root) {
    const trees = Array.isArray(root) ? root : root?.roots;
    for (let o = object; o; o = o.parent) if (trees ? trees.includes(o) : o === root) return true;
    return false;
  }

  /**
   * The same as `compiled`, handed to the driver a slice at a time: each slice prepares representatives for at most `budgetMs`
   * (into `into`, the target the programs will draw into, set again for each slice), and `pause()` gives the thread back between
   * two slices, so the whole scene's programs never hold one task (a land's took 100 ms and more behind its loading bar, which
   * stood still meanwhile). Kept once every program has linked.
   *
   * @param {THREE.Object3D} root
   * @param {THREE.Camera} [view]
   * @param {THREE.Object3D} [lit] The scene whose lights the programs are compiled with.
   * @param {THREE.WebGLRenderTarget | null} [into]
   * @param {{ budgetMs?: number, pause?: () => Promise<unknown>, now?: () => number, as?: (work: () => any) => any, signal?: AbortSignal }} [pacing] `as` does
   *   each slice's work with the scene as it is to be drawn later, and puts it back (`createLevelPrograms`);
   *   an aborted `signal` stops it, and what was promised is then refused.
   * @returns {Promise<void>}
   */
  async function compiledPaced(
    root,
    view = camera,
    lit = root,
    into = null,
    {
      budgetMs = 8,
      pause = () => new Promise(resolve => setTimeout(resolve, 0)),
      now = () => performance.now(),
      as = work => work(),
      signal,
    } = {},
  ) {
    const objects = representatives(root),
      linked = [];
    let i = 0;
    while (i < objects.length) {
      const began = now();
      linked.push(
        withTarget(into, () =>
          as(() =>
            begin(
              visit => {
                while (i < objects.length) {
                  const object = objects[i++];
                  if (under(object, root) && object.geometry?.attributes?.position) visit(object);
                  if (now() - began >= budgetMs) break;
                }
              },
              root,
              view,
              lit,
              false,
              signal,
            ),
          ),
        ),
      );
      if (signal) linked.at(-1).catch(() => {}); // refused while the rest is still being asked for: told below
      if (i < objects.length) await pause();
      signal?.throwIfAborted();
    }
    await Promise.all(linked);
  }

  async function compiledInTurn(root, view = camera, lit = scene, into = null, signal) {
    signal?.throwIfAborted();
    const list = representatives(root);
    for (let i = 0; i < list.length; i++) {
      signal?.throwIfAborted();
      const object = list[i];
      if (!under(object, root) || !object.geometry?.attributes?.position) continue;
      let compiledNew = false;
      await withTarget(into, () =>
        begin(
          visit => visit(object),
          root,
          view,
          lit,
          true,
          signal,
          () => (compiledNew = true),
        ),
      );
      // Give the display a frame between incremental compiles so one program's first-use queries
      // and the next program's compile never stack in the same frame.
      if (compiledNew && i + 1 < list.length && typeof requestAnimationFrame === 'function') await nextFrame();
    }
  }

  function warmStandIns(root, standIn, view, into = target, fog, includeMaterialArrays = false, signal) {
    const picked = new Map();
    root.traverse(object => {
      if (!(object.isMesh || object.isPoints || object.isLine) || !object.material) return;
      if (!object.geometry?.attributes?.position) return;
      if (!includeMaterialArrays && Array.isArray(object.material)) return;
      const standInMaterial = standIn(object);
      if (!standInMaterial) return;
      const key = [
        standInMaterial.uuid,
        standInMaterial.side,
        !!standInMaterial.map,
        !!standInMaterial.alphaMap,
        standInMaterial.alphaTest > 0,
        meshKind(object),
      ].join(':');
      if (!picked.has(key)) picked.set(key, object);
    });
    return withTarget(into, () => {
      const previousFog = scene.fog;
      scene.fog = fog;
      try {
        // Three gathers the target scene's lights once per compile. Submit the entire override pass
        // together, applying mutable stand-ins only while Three prepares their representative.
        return begin(
          visit => {
            for (const object of picked.values()) {
              const material = object.material;
              try {
                object.material = standIn(object);
                visit(object);
              } finally {
                object.material = material;
              }
            }
          },
          scene,
          view,
          scene,
          false,
          signal,
        );
      } finally {
        scene.fog = previousFog;
      }
    });
  }

  function shadowMaterial(object, point) {
    const material = object.material;
    const side = material.shadowSide ?? (renderer.shadowMap.type === THREE.VSMShadowMap ? material.side : shadowSide[material.side]);
    const key = [point, side, !!material.map, !!material.alphaMap, material.alphaTest > 0].join(':');
    // the material the pass will draw it with: its own, or one installShadowDepth shares (a cut-out's, whose program differs
    // from the plain twin's and would otherwise first link in the frame that first casts its shadow)
    let twin = (point ? object.customDistanceMaterial : object.customDepthMaterial) ?? shadowDepthFor(renderer, object, point);
    if (!twin) {
      twin = twins.get(key);
      if (!twin) {
        twin = point ? new THREE.MeshDistanceMaterial() : new THREE.MeshDepthMaterial();
        twins.set(key, twin);
      }
    }
    return setAsShadowPass(renderer, twin, material);
  }

  // Hands over the shadow programs of the casters under `root` not handed over before in the materials they now draw with, for
  // the sun's pass or (`point`) a point light's: a caster warmed once is passed over at no cost, so the whole of a place can be
  // warmed again when a scene is chosen there, and only what was built, given other or updated materials or another shadow map
  // type since is compiled.
  // What a caster's shadow program follows from: its material and shadow material, each with its version (a hook attached
  // or a define changed bumps it), and the shadow map's type.
  function warmStamp(object, field) {
    const material = object.material,
      shadow = object[field];
    return `${material.uuid}:${material.version}:${shadow?.uuid}:${shadow?.version}:${renderer.shadowMap.type}`;
  }

  function warmCasters(root, point, signal) {
    const warmed = shadowWarmed[point ? 1 : 0],
      field = point ? 'customDistanceMaterial' : 'customDepthMaterial',
      fresh = [];
    const done = warmStandIns(
      root,
      object => {
        if (!object.castShadow) return null;
        if (warmed.get(object) === warmStamp(object, field)) return null;
        fresh.push(object);
        return shadowMaterial(object, point);
      },
      camera,
      target,
      null,
      false,
      signal,
    );
    for (const object of fresh) warmed.set(object, warmStamp(object, field));
    if (signal) done.catch(() => fresh.forEach(object => warmed.delete(object))); // nobody waited for them to the end
    return done;
  }

  function warmShadowPass(root, { waitForPoint = true, signal } = {}) {
    if (!renderer.shadowMap.enabled) return Promise.resolve();
    const depth = warmCasters(root, false, signal);
    let point;
    scene.traverseVisible(object => {
      if (object.isPointLight && object.castShadow) point = true;
    });
    const distance = point && warmCasters(root, true, signal);
    for (const twin of twins.values()) {
      twin.map = twin.alphaMap = twin.displacementMap = twin.clippingPlanes = null;
    }
    return waitForPoint ? Promise.all([depth, distance]) : depth;
  }

  function warmPostPasses() {
    const screen = [],
      offscreen = [];
    for (const [material, into] of postMaterials()) (into === null ? screen : offscreen).push(material);
    // Three prepares each material in a material array against the same render target.
    const compilePass = (materials, into) => {
      if (!materials.length) return;
      quad.material = materials;
      return withTarget(into, () => compiled(quad, camera));
    };
    try {
      return Promise.all([compilePass(offscreen, target), compilePass(screen, null)]);
    } finally {
      quad.material = [];
    }
  }

  function dispose() {
    clearTimeout(timer);
    timer = undefined;
    for (const entry of pending) entry.finish();
    pending.clear();
    quad.geometry.dispose();
    target.dispose();
    for (const twin of twins.values()) twin.dispose();
    twins.clear();
  }
  return {
    compiled,
    compiledInTurn,
    compiledPaced,
    compilingNow: () => pending.size > 0,
    warmStandIns,
    warmShadowPass,
    warmPostPasses,
    dispose,
  };
}
