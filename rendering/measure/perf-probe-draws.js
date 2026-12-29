/**
 * What the near meshes' draws cost in WebGL calls (submissions, program binds, uniform uploads), and same-content trials that change
 * only that per-draw work, for the self-measuring probe (`perf-probe.js`).
 *
 * ```js
 * const meterOf = meshes => createDrawWorkMeter({ renderer, meshes, getFrame: () => 1 }); // `capture` it, then read what they cost
 * ```
 *
 * @level page
 * @need how many calls the things near the camera cost
 * @module
 */

import { releaseRetainedArrays } from '../../geometry/meshes/geometry-view.js';
import { mergeDrawnMeshes } from './drawn-mesh-merge.js';
import { meshWeight, nearSingleMeshes } from './perf-probe-meshes.js';
import { mergeStaticMeshes, staticMeshMergeEligible } from './static-mesh-merge.js';

const UNIFORM_METHODS = [
  'uniform1f',
  'uniform2f',
  'uniform3f',
  'uniform4f',
  'uniform1i',
  'uniform2i',
  'uniform3i',
  'uniform4i',
  'uniform1ui',
  'uniform2ui',
  'uniform3ui',
  'uniform4ui',
  'uniform1fv',
  'uniform2fv',
  'uniform3fv',
  'uniform4fv',
  'uniform1iv',
  'uniform2iv',
  'uniform3iv',
  'uniform4iv',
  'uniform1uiv',
  'uniform2uiv',
  'uniform3uiv',
  'uniform4uiv',
  'uniformMatrix2fv',
  'uniformMatrix3fv',
  'uniformMatrix4fv',
  'uniformMatrix2x3fv',
  'uniformMatrix3x2fv',
  'uniformMatrix2x4fv',
  'uniformMatrix4x2fv',
  'uniformMatrix3x4fv',
  'uniformMatrix4x3fv',
];
const DRAW_METHODS = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements'];
const MODES = ['changed', 'original'],
  PROBE_SHADOW_MASK = 1 << 31;

function emptyWork() {
  return { frames: 0, submissions: 0, draws: 0, triangles: 0, programs: 0, uniforms: 0, suppressed: 0 };
}

function drawSnapshot(object, geometry) {
  const ranges = [[geometry.drawRange.start, geometry.drawRange.count]],
    batch = object.isPieceBatch ? object : object.parent?.isPieceBatch ? object.parent : null;
  if (batch)
    for (let at = 0; at < batch.rest; at++) ranges.push([geometry.index ? batch.starts[at] / 4 : batch.starts[at], batch.counts[at]]);
  return ranges;
}

/**
 * Count the WebGL submissions and state work of a chosen set of meshes. The `renderBufferDirect` scope includes Three's
 * `setProgram`, so an empty draw's program and uniform work is counted even when no `draw*` call follows. This is an opt-in
 * diagnostic: wrappers are restored by `restore`, and production rendering should not install it.
 *
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer Active renderer.
 * @param {import('three').Mesh[]} options.meshes Meshes whose work is counted.
 * @param {() => number} options.getFrame Monotonically increasing displayed-frame counter.
 * @returns {{ addMeshes: Function, capture: Function, stopCapture: Function, reset: Function, setMode: Function,
 *   setProgramCaching: Function, read: Function, restore: Function }}
 */
export function createDrawWorkMeter({ renderer, meshes, getFrame }) {
  const near = new Set(meshes),
    gl = renderer.getContext(),
    work = { changed: emptyWork(), original: emptyWork() },
    restored = [],
    snapshots = new Map();
  let mode = 'original',
    lastFrame = getFrame(),
    active = false,
    currentCamera = null,
    captureCamera = null,
    cachePrograms = false,
    seenPrograms = new Map();

  function replace(object, name, wrap) {
    const original = object[name];
    if (typeof original !== 'function') return;
    object[name] = wrap(original);
    restored.push(() => (object[name] = original));
  }
  function currentWork() {
    return work[mode];
  }
  function addPrograms(camera, target, program) {
    let targets = seenPrograms.get(camera);
    if (!targets) seenPrograms.set(camera, (targets = new Map()));
    let programs = targets.get(target);
    if (!programs) targets.set(target, (programs = new Set()));
    const repeated = programs.has(program);
    programs.add(program);
    return repeated;
  }

  replace(
    renderer,
    'render',
    original =>
      function (...args) {
        // A nested render gets its own camera/pass scope; the outer scope resumes with its earlier contents intact.
        const previous = seenPrograms,
          previousActive = active;
        seenPrograms = new Map();
        try {
          return original.apply(this, args);
        } finally {
          seenPrograms = previous;
          active = previousActive;
        }
      },
  );
  replace(
    renderer,
    'renderBufferDirect',
    original =>
      function (camera, scene, geometry, material, object, group) {
        active = near.has(object);
        currentCamera = camera;
        if (active) {
          currentWork().submissions++;
          if (camera === captureCamera && !snapshots.has(object)) snapshots.set(object, drawSnapshot(object, geometry));
        }
        // Leave the scope active through onAfterRender: a PieceBatch hands its remaining pieces to WEBGL_multi_draw there.
        return original.call(this, camera, scene, geometry, material, object, group);
      },
  );
  replace(
    renderer.state,
    'useProgram',
    original =>
      function (program) {
        const changed = original.call(this, program);
        if (active && cachePrograms) {
          const repeated = addPrograms(currentCamera, renderer.getRenderTarget(), program);
          if (changed && repeated) {
            currentWork().suppressed++;
            // The program already has this camera pass's projection, view and light values. Three still changes its current-program
            // state, but need not walk and refresh those values a second time.
            return false;
          }
        }
        return changed;
      },
  );
  replace(
    gl,
    'useProgram',
    original =>
      function (program) {
        if (active) currentWork().programs++;
        return original.call(this, program);
      },
  );
  for (const name of UNIFORM_METHODS)
    replace(
      gl,
      name,
      original =>
        function (...args) {
          if (active) currentWork().uniforms++;
          return original.apply(this, args);
        },
    );
  for (const name of DRAW_METHODS)
    replace(
      gl,
      name,
      original =>
        function (...args) {
          if (active) {
            const work = currentWork();
            work.draws++;
            if (args[0] === gl.TRIANGLES) {
              const instances = name.endsWith('Instanced') ? args[name === 'drawArraysInstanced' ? 3 : 4] : 1,
                corners =
                  name === 'drawArrays' || name === 'drawArraysInstanced' ? args[2] : name === 'drawRangeElements' ? args[3] : args[1];
              work.triangles += (corners / 3) * instances;
            }
          }
          return original.apply(this, args);
        },
    );
  const multi = renderer.extensions.has('WEBGL_multi_draw') ? renderer.extensions.get('WEBGL_multi_draw') : null;
  if (multi) {
    replace(
      multi,
      'multiDrawElementsWEBGL',
      original =>
        function (modeValue, counts, countsOffset, type, starts, startsOffset, drawCount) {
          if (active) {
            const work = currentWork();
            work.draws++;
            if (modeValue === gl.TRIANGLES) for (let at = 0; at < drawCount; at++) work.triangles += counts[countsOffset + at] / 3;
          }
          return original.call(this, modeValue, counts, countsOffset, type, starts, startsOffset, drawCount);
        },
    );
    if (multi.multiDrawElementsInstancedWEBGL)
      replace(
        multi,
        'multiDrawElementsInstancedWEBGL',
        original =>
          function (modeValue, counts, countsOffset, type, starts, startsOffset, instances, instancesOffset, drawCount) {
            if (active) {
              const work = currentWork();
              work.draws++;
              if (modeValue === gl.TRIANGLES)
                for (let at = 0; at < drawCount; at++) work.triangles += (counts[countsOffset + at] / 3) * instances[instancesOffset + at];
            }
            return original.call(this, modeValue, counts, countsOffset, type, starts, startsOffset, instances, instancesOffset, drawCount);
          },
      );
    replace(
      multi,
      'multiDrawArraysWEBGL',
      original =>
        function (modeValue, firsts, firstsOffset, counts, countsOffset, drawCount) {
          if (active) {
            const work = currentWork();
            work.draws++;
            if (modeValue === gl.TRIANGLES) for (let at = 0; at < drawCount; at++) work.triangles += counts[countsOffset + at] / 3;
          }
          return original.call(this, modeValue, firsts, firstsOffset, counts, countsOffset, drawCount);
        },
    );
  }

  return {
    addMeshes(added) {
      for (const mesh of added) near.add(mesh);
    },
    capture(camera) {
      snapshots.clear();
      captureCamera = camera;
    },
    stopCapture() {
      captureCamera = null;
      return snapshots;
    },
    reset() {
      for (const name of MODES) Object.assign(work[name], emptyWork());
      mode = 'original';
      lastFrame = getFrame();
      cachePrograms = false;
      seenPrograms.clear();
    },
    setMode(next) {
      if (next === mode) return;
      const now = getFrame();
      work[mode].frames += now - lastFrame;
      lastFrame = now;
      mode = next;
    },
    setProgramCaching(on) {
      cachePrograms = on;
      seenPrograms.clear();
    },
    read() {
      const now = getFrame();
      return {
        changed: averages(work.changed, now, lastFrame, mode === 'changed'),
        original: averages(work.original, now, lastFrame, mode === 'original'),
      };
    },
    restore() {
      for (let at = restored.length - 1; at >= 0; at--) restored[at]();
      near.clear();
    },
  };
}

function averages(row, now, lastFrame, current) {
  const frames = row.frames + (current ? now - lastFrame : 0),
    each = value => (frames ? value / frames : 0);
  return {
    frames,
    submissions: each(row.submissions),
    draws: each(row.draws),
    triangles: each(row.triangles),
    programs: each(row.programs),
    uniforms: each(row.uniforms),
    suppressed: each(row.suppressed),
  };
}

function formatWork(row) {
  return (
    `${row.draws.toFixed(1)} draws, ${Math.round(row.triangles)} triangles, ${row.programs.toFixed(1)} program binds, ` +
    `${row.uniforms.toFixed(1)} uniform calls, ${row.submissions.toFixed(1)} submissions, ${row.suppressed.toFixed(1)} refreshes skipped over ${row.frames} frames`
  );
}

/**
 * Measure near-mesh draw work and three same-content trials by turns: static meshes merged only with exact material/state peers,
 * a main-camera snapshot merged while originals keep the shadow passes, and redundant repeated program refreshes suppressed
 * within one camera pass. The control repeats the unchanged scene so the
 * recorder's own noise is visible. Every original mesh, renderer method and geometry is restored or disposed before return.
 *
 * @param {{ byTurns: Function }} sampler Frame sampler from `createFrameSampler`.
 * @param {object} options
 * @param {import('three').WebGLRenderer} options.renderer Active renderer.
 * @param {import('three').Scene} options.scene Scene to inspect.
 * @param {import('three').Camera} options.camera Camera used to select near meshes.
 * @param {() => number} options.getFrame Displayed-frame counter.
 * @param {(text: string) => void} options.tell Census writer.
 * @param {(ms: number) => Promise<void>} options.wait Async wait.
 * @param {string[]|null} [options.only=null] Optional `static`, `snapshot` and `cache` trials; all when null, control always runs.
 * @param {number} [options.rebuiltMs=2000] Initial merged-geometry warm-up wait.
 * @returns {Promise<string[]>} FPS and per-frame work for the control and each trial.
 */
export async function measureNearDraws(sampler, options) {
  try {
    return await measureDraws(sampler, options);
  } finally {
    releaseRetainedArrays();
  }
}

async function measureDraws(sampler, { renderer, scene, camera, getFrame, tell, wait, only = null, rebuiltMs = 2000 }) {
  const include = key => !only || only.includes(key),
    near = nearSingleMeshes(scene, camera),
    groups = mergeStaticMeshes(near, { parent: scene }),
    eligible = near.filter(staticMeshMergeEligible).length,
    materials = new Set(near.map(mesh => mesh.material)),
    triangles = near.reduce((sum, mesh) => sum + meshWeight(mesh).triangles, 0),
    mergedSources = groups.reduce((sum, group) => sum + group.sources.length, 0),
    mergedTriangles = groups.reduce((sum, group) => sum + group.mergedTriangles, 0),
    sourceTriangles = groups.reduce((sum, group) => sum + group.sourceTriangles, 0);
  tell(
    `${near.length} near meshes, ${materials.size} exact materials, ${Math.round(triangles)} triangles, ${eligible} with complete static geometry; ` +
      `${mergedSources} mergeable meshes become ${groups.length} draws, ${Math.round(sourceTriangles)} triangles before and ` +
      `${Math.round(mergedTriangles)} after`,
  );
  const meter = createDrawWorkMeter({ renderer, meshes: near, getFrame }),
    visible = new Map(),
    originalLayers = new Map(),
    shadowLayers = new Map(),
    layerObjects = new Set(),
    shadowCameras = [],
    told = [];
  let drawnGroups = [],
    drawnSources = 0,
    drawnSourceTriangles = 0,
    drawnMergedTriangles = 0;
  scene.traverse(object => {
    if (object.shadow?.camera) shadowCameras.push(object.shadow.camera);
  });
  for (const group of groups) {
    group.mesh.visible = false;
    scene.add(group.mesh);
    for (const source of group.sources) visible.set(source, source.visible);
  }
  meter.addMeshes(groups.map(group => group.mesh));
  function showMerged(on) {
    for (const group of groups) {
      group.mesh.visible = on;
      for (const source of group.sources) source.visible = !on && visible.get(source);
    }
  }
  function showDrawn(on) {
    for (const group of drawnGroups) group.mesh.visible = on;
    if (on) {
      for (const object of layerObjects) {
        if (!originalLayers.has(object)) originalLayers.set(object, object.layers.mask);
        object.layers.mask = ((object.layers.mask & ~camera.layers.mask) | PROBE_SHADOW_MASK) >>> 0;
      }
      for (const shadowCamera of shadowCameras) {
        if (!shadowLayers.has(shadowCamera)) shadowLayers.set(shadowCamera, shadowCamera.layers.mask);
        shadowCamera.layers.enable(31);
      }
    } else {
      for (const [object, mask] of originalLayers) object.layers.mask = mask;
      for (const [shadowCamera, mask] of shadowLayers) shadowCamera.layers.mask = mask;
    }
  }
  async function trial(label, change, back) {
    meter.reset();
    const fps = await sampler.byTurns(
      () => {
        change();
        meter.setMode('changed');
      },
      () => {
        back();
        meter.setMode('original');
      },
    );
    const work = meter.read();
    told.push(`${label}: changed ${formatWork(work.changed)}; original ${formatWork(work.original)}; ${fps}`);
  }
  try {
    if (include('snapshot')) {
      meter.capture(camera);
      await wait(100);
      const snapshots = meter.stopCapture();
      drawnGroups = mergeDrawnMeshes({ renderer, meshes: near, snapshots, parent: scene });
      drawnSources = drawnGroups.reduce((sum, group) => sum + group.sources.length, 0);
      drawnSourceTriangles = drawnGroups.reduce((sum, group) => sum + group.sourceTriangles, 0);
      drawnMergedTriangles = drawnGroups.reduce((sum, group) => sum + group.mergedTriangles, 0);
      for (const group of drawnGroups) {
        group.mesh.visible = false;
        scene.add(group.mesh);
        for (const source of group.sources) {
          const root = source.isPieceBatch ? source : source.parent?.isPieceBatch ? source.parent : null;
          if (root) root.traverse(object => object.isMesh && layerObjects.add(object));
          else layerObjects.add(source);
        }
      }
      meter.addMeshes(drawnGroups.map(group => group.mesh));
      tell(
        `${drawnSources} drawn snapshot meshes become ${drawnGroups.length} main-pass draws, ` +
          `${Math.round(drawnSourceTriangles)} triangles before and ${Math.round(drawnMergedTriangles)} after; originals keep every shadow pass`,
      );
    }
    if (include('static')) {
      showMerged(true);
      await wait(rebuiltMs);
      showMerged(false);
    }
    if (include('snapshot')) {
      showDrawn(true);
      await wait(rebuiltMs);
      showDrawn(false);
    }
    await trial(
      'the same meshes (control)',
      () => {},
      () => {},
    );
    if (include('static') && groups.length)
      await trial(
        `${mergedSources} static meshes in ${groups.length} exact-material draws`,
        () => showMerged(true),
        () => showMerged(false),
      );
    if (include('snapshot') && drawnGroups.length)
      await trial(
        `${drawnSources} snapshot meshes in ${drawnGroups.length} exact-material main-pass draws`,
        () => showDrawn(true),
        () => showDrawn(false),
      );
    if (include('cache'))
      await trial(
        'repeated program refreshes skipped within each camera pass',
        () => meter.setProgramCaching(true),
        () => meter.setProgramCaching(false),
      );
  } finally {
    meter.setProgramCaching(false);
    showMerged(false);
    showDrawn(false);
    for (const [source, wasVisible] of visible) source.visible = wasVisible;
    for (const group of [...groups, ...drawnGroups]) {
      group.mesh.removeFromParent();
      group.mesh.geometry.dispose();
    }
    meter.restore();
  }
  return told;
}
