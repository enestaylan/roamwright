/**
 * Prices sub-pixel simplification and off-screen triangle submission by displayed-frame turns. An opt-in diagnostic, never a
 * camera-dependent production geometry path.
 *
 * @level page
 * @module
 */

import * as THREE from 'three';
import { releaseRetainedArrays } from '../../geometry/meshes/geometry-view.js';
import { frustumForTrial, frustumGroupsForTrial, simplifyForScreen } from './density-geometry.js';
import { copyDrawnRanges } from './drawn-mesh-merge.js';
import { createDrawWorkMeter } from './perf-probe-draws.js';
import { nearUninstancedMeshes } from './perf-probe-meshes.js';
import { measureTriangleDensity, meshCensusName, projectTriangleDensity } from './perf-probe-vertices-density.js';

const PROBE_SHADOW_MASK = 1 << 31,
  MOST_PER_KIND = 4;

function layerRoot(mesh) {
  return mesh.isPieceBatch ? mesh : mesh.parent?.isPieceBatch ? mesh.parent : mesh;
}

function makeCandidate(mesh, geometry, scene, camera, shadowCameras, after, kind, ordinal) {
  const proxy = new THREE.Mesh(geometry, mesh.material),
    root = layerRoot(mesh),
    layerObjects = [];
  proxy.name = `density ${kind}`;
  proxy.castShadow = false;
  proxy.receiveShadow = mesh.receiveShadow;
  proxy.layers.mask = mesh.layers.mask;
  proxy.renderOrder = mesh.renderOrder;
  proxy.matrixAutoUpdate = false;
  proxy.updateMatrix();
  proxy.visible = false;
  scene.add(proxy);
  proxy.updateMatrixWorld(true);
  root.traverse(object => object.isMesh && layerObjects.push(object));
  return {
    proxy,
    originalLayers: layerObjects.map(object => [object, object.layers.mask]),
    shadowCameras,
    after: projectTriangleDensity(proxy, camera, { width: after.width, height: after.height }),
    kind,
    label: meshCensusName(mesh, ordinal),
  };
}

function showCandidate(candidate, on, camera, restoredShadowLayers) {
  if (!candidate) return;
  candidate.proxy.visible = on;
  if (on) {
    for (const [object] of candidate.originalLayers)
      object.layers.mask = ((object.layers.mask & ~camera.layers.mask) | PROBE_SHADOW_MASK) >>> 0;
    for (const shadowCamera of candidate.shadowCameras) {
      if (!restoredShadowLayers.has(shadowCamera)) restoredShadowLayers.set(shadowCamera, shadowCamera.layers.mask);
      shadowCamera.layers.enable(31);
    }
  } else {
    for (const [object, mask] of candidate.originalLayers) object.layers.mask = mask;
    for (const [shadowCamera, mask] of restoredShadowLayers) shadowCamera.layers.mask = mask;
    restoredShadowLayers.clear();
  }
}

/**
 * Measures disposable one-pixel simplifications and conservative frustum-retaining subsets of the actual main-pass draw list.
 * The four richest rows of each kind are tried, with an unchanged control first. Originals keep every shadow submission while a
 * proxy changes only the main pass. Each line reports its real geometry change and post-change density before its FPS result.
 *
 * @param {{ byTurns: Function }} sampler Displayed-frame sampler.
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {THREE.Scene} options.scene Scene to inspect.
 * @param {THREE.Camera} options.camera Held main camera.
 * @param {() => number} options.getFrame Displayed-frame counter.
 * @param {number} [options.worldScale=1] World drawing scale inside the output picture.
 * @param {(text: string) => void} options.tell Diagnostic writer.
 * @param {(ms: number) => Promise<void>} options.wait Yield helper.
 * @param {string[] | null} [options.only=null] `simplify` and/or `frustum`; both when null.
 * @param {number} [options.rebuiltMs=2000] Warm-up wait for each disposable geometry.
 * @returns {Promise<string[]>} One by-turns result per control and qualifying disposable copy.
 */
export async function measureNearDensity(sampler, options) {
  try {
    return await measureDensity(sampler, options);
  } finally {
    releaseRetainedArrays();
  }
}

/**
 * Runs and reports the density mode from `runSelfProbe`'s existing options, keeping its dispatcher below 500 lines.
 *
 * @param {{ byTurns: Function }} sampler Measures two states by turns (`createSampler`).
 * @returns {Promise<string[]>} What it found, a line to each trial.
 */
export async function runNearDensityProbe(sampler, options) {
  const { renderer, scene, camera, state, post, query, noteLog, wait, rebuiltMs } = options,
    told = await measureNearDensity(sampler, {
      renderer,
      scene,
      camera,
      getFrame: options.getFrame,
      worldScale: post.scale,
      tell: part => noteLog('note', `probe at ${state.quality}: ${part}`),
      wait,
      only: query.get('cuts')?.split(',') ?? null,
      rebuiltMs,
    });
  for (const part of told) noteLog('note', `probe at ${state.quality}, by turns: ${part}`);
}

async function measureDensity(sampler, { renderer, scene, camera, getFrame, worldScale = 1, tell, wait, only = null, rebuiltMs = 2000 }) {
  const near = nearUninstancedMeshes(scene, camera),
    meter = createDrawWorkMeter({ renderer, meshes: near, getFrame }),
    size = renderer.getDrawingBufferSize(new THREE.Vector2()),
    width = Math.max(1, Math.round(size.x * worldScale)),
    height = Math.max(1, Math.round(size.y * worldScale)),
    cache = new Map(),
    relative = new THREE.Matrix4(),
    candidates = [],
    shadowCameras = [],
    restoredShadowLayers = new Map(),
    told = [];
  scene.traverse(object => object.shadow?.camera && shadowCameras.push(object.shadow.camera));
  camera.updateMatrixWorld();
  scene.updateMatrixWorld(true);
  try {
    meter.capture(camera);
    await wait(100);
    const snapshots = meter.stopCapture();
    meter.restore();
    const drawn = new Set(snapshots.keys()),
      census = await measureTriangleDensity(near, camera, width, height, { renderer, drawn }),
      include = kind => !only || only.includes(kind),
      make = (kind, rows, build) => {
        if (!include(kind)) return;
        for (const row of rows.slice(0, MOST_PER_KIND)) {
          const ordinal = near.indexOf(row.mesh),
            mesh = row.mesh,
            multiple = Array.isArray(mesh.material),
            ranges = multiple ? null : snapshots.get(mesh);
          if (!multiple && !ranges) continue;
          if (multiple && (kind !== 'frustum' || mesh.isPieceBatch || !mesh.geometry.groups.length)) {
            tell(`${meshCensusName(mesh, ordinal)} ${kind}: this multi-material submission is not supported`);
            continue;
          }
          const made = build(mesh, ranges, row);
          if (!made?.geometry) {
            tell(`${meshCensusName(mesh, ordinal)} ${kind}: no disposable copy could be made`);
            continue;
          }
          if (made.triangles >= made.sourceTriangles) {
            made.geometry.dispose();
            tell(`${meshCensusName(mesh, ordinal)} ${kind}: ${made.sourceTriangles} -> ${made.triangles} triangles, nothing removed`);
            continue;
          }
          const candidate = makeCandidate(mesh, made.geometry, scene, camera, shadowCameras, { width, height }, kind, ordinal);
          candidates.push(candidate);
          tell(
            `${candidate.label} ${kind}: ${made.sourceTriangles} -> ${made.triangles} triangles; ` +
              `${candidate.after.onScreen} on screen, ${candidate.after.subpixel} under one pixel, ${candidate.after.clipped} near-clipped`,
          );
        }
      };
    for (let at = 0; at < census.rows.length; at++) census.rows[at].mesh = near[at];
    make(
      'simplify',
      census.rows.filter(row => row.drawn && row.mesh.material?.isMaterial && row.subpixel >= 256).sort((a, b) => b.subpixel - a.subpixel),
      (mesh, ranges) => {
        const snapshot = copyDrawnRanges(renderer, mesh, { ranges, parent: scene, cache, relative });
        if (!snapshot) return null;
        const simplified = simplifyForScreen({ geometry: snapshot.geometry, scene, camera, height });
        snapshot.geometry.dispose();
        return simplified;
      },
    );
    make(
      'frustum',
      census.rows.filter(row => row.drawn && row.clipped >= 256).sort((a, b) => b.clipped - a.clipped),
      (mesh, ranges) =>
        Array.isArray(mesh.material)
          ? frustumGroupsForTrial({ renderer, mesh, scene, camera, cache, relative })
          : frustumForTrial({ renderer, mesh, ranges, scene, camera, cache, relative }),
    );
    for (const candidate of candidates) {
      showCandidate(candidate, true, camera, restoredShadowLayers);
      await wait(rebuiltMs);
      showCandidate(candidate, false, camera, restoredShadowLayers);
    }
    told.push(
      `the same meshes (control) ${await sampler.byTurns(
        () => {},
        () => {},
      )}`,
    );
    for (const candidate of candidates)
      told.push(
        `${candidate.label} ${candidate.kind} ${await sampler.byTurns(
          () => showCandidate(candidate, true, camera, restoredShadowLayers),
          () => showCandidate(candidate, false, camera, restoredShadowLayers),
        )}`,
      );
    for (const kind of ['simplify', 'frustum']) {
      const group = candidates.filter(candidate => candidate.kind === kind);
      if (group.length < 2) continue;
      told.push(
        `all ${group.length} ${kind} copies ${await sampler.byTurns(
          () => group.forEach(candidate => showCandidate(candidate, true, camera, restoredShadowLayers)),
          () => group.forEach(candidate => showCandidate(candidate, false, camera, restoredShadowLayers)),
        )}`,
      );
    }
  } finally {
    for (const candidate of candidates) showCandidate(candidate, false, camera, restoredShadowLayers);
    for (const candidate of candidates) {
      candidate.proxy.removeFromParent();
      candidate.proxy.geometry.dispose();
    }
    meter.restore();
    cache.clear();
  }
  return told;
}
