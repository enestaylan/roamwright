/**
 * Scene binding for paved stone highways and roadside cedar avenues: distance-dissolved near/far
 * flagstone paving, stone milestones and arches, and stretched instanced tree avenues with per-tree
 * LOD dissolve handover.
 *
 * ```js
 * layPavedRoad({ road: { pts: [[-4, 24], [-4, -24]], w: 6 }, ground: groundAt, parent: scene, random: mulberry32(8), stoneMaterial: material });
 * ```
 *
 * @level place
 * @need a paved highway with its milestones and an avenue of trees
 * @module
 */

import * as THREE from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import {
  AVENUE_CEDAR,
  PAVED_ROAD,
  buildAvenueCedar,
  buildFarRoadPaving,
  buildRoadArch,
  buildRoadMilestones,
  buildRoadPaving,
  planRoadAvenue,
  roadLine,
} from '../../geometry/towns/paved-road.js';
import { TRS } from '../../geometry/builder/primitives.js';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { detailLens } from '../../runtime/frames/detail-range.js';
import { handOverOf, handOverShadow, reachOf, twinMaterial } from '../materials/material-lod.js';
import { createShotCuts } from '../picture/shot-cuts.js';

const _tone = new THREE.Color();
const _drift = [1, 1, 1];
const farPavingMaterials = new WeakMap();

/**
 * Return a cached far-road paving material derived from `baseMaterial` via `reachOf(..., beyond = true)`
 * with negative polygon offset so the distant strip never z-fights the underlying terrain.
 *
 * @param {import('three').Material} baseMaterial - Base stone material.
 * @param {{ value: number }} reach - Distance uniform in metres at which near paving yields to the far strip.
 * @param {number} [band=30] - Dissolve band depth in metres around `reach`.
 * @returns {import('three').Material}
 */
export function farRoadPavingMaterial(baseMaterial, reach, band = 30) {
  let byReach = farPavingMaterials.get(baseMaterial);
  if (!byReach) farPavingMaterials.set(baseMaterial, (byReach = new Map()));
  let byBand = byReach.get(reach);
  if (!byBand) byReach.set(reach, (byBand = new Map()));
  let mat = byBand.get(band);
  if (!mat) {
    mat = reachOf(baseMaterial, reach, true, band);
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = mat.polygonOffsetUnits = -2;
    byBand.set(band, mat);
  }
  return mat;
}

/**
 * Create a zero-allocation per-frame updater that dissolves each tree in a roadside avenue smoothly
 * between its near-detail stretch mesh and its single far instanced mesh, snapping immediately on
 * camera cuts and holding steady during scenes.
 *
 * @param {object} options
 * @param {Array<{ x: number, y: number, z: number, jitter: number, closeShot?: boolean }>} options.trees - Avenue tree records.
 * @param {Float32Array} options.shares - Shared per-tree near blend weights (`0` far to `1` near).
 * @param {import('three').InstancedMesh} options.far - Single instanced mesh carrying every far tree.
 * @param {import('three').InstancedMesh[]} options.nearMeshes - Stretches of near instanced meshes reading subarrays of `shares`.
 * @param {import('three').PerspectiveCamera} options.camera - Active scene camera.
 * @param {ReturnType<typeof createShotCuts>} [options.cuts] - Shot-cut detector (created automatically if omitted).
 * @param {() => number} [options.getReach] - Returns the base near-tree distance in metres (default `() => 240`).
 * @param {() => boolean} [options.isPreparing] - Returns true while preparing a view so LODs snap immediately.
 * @param {number} [options.stretch] - Trees per near stretch (defaults to `AVENUE_CEDAR.stretch`).
 * @param {number} [options.hold] - Hysteresis distance in metres (defaults to `AVENUE_CEDAR.hold`).
 * @param {number} [options.handover] - Dissolve duration in seconds (defaults to `AVENUE_CEDAR.handover`).
 * @param {number} [options.closeMinReach=12] - Minimum near reach in metres for trees marked `closeShot`.
 * @param {number} [options.detailFov=68] - Reference vertical FOV in degrees for telephoto reach scaling.
 * @returns {(dt: number) => void} Per-frame update callback.
 */
export function createAvenueHandover({
  trees,
  shares,
  far,
  nearMeshes,
  camera,
  cuts,
  getReach = () => 240,
  isPreparing = () => false,
  stretch = AVENUE_CEDAR.stretch,
  hold = AVENUE_CEDAR.hold,
  handover = AVENUE_CEDAR.handover,
  closeMinReach = 12,
  detailFov = 68,
}) {
  const wanted = new Uint8Array(trees.length);
  const eye = camera.position;
  const shotCuts =
    cuts ??
    createShotCuts({
      camera,
      jumpMetres: AVENUE_CEDAR.cut,
      jumpMetresInScene: 4,
      turnInSceneOnly: true,
      lensInSceneOnly: true,
    });
  return dt => {
    const lens = detailLens(camera, detailFov);
    const reach = getReach() * lens;
    const cut = shotCuts.poll() || isPreparing();
    const frozen = shotCuts.inScene && !cut;
    const step = dt / handover;
    let any = false;
    for (let k = 0; k < nearMeshes.length; k++) {
      const first = k * stretch;
      const end = Math.min(trees.length, first + stretch);
      let moved = false;
      let shown = false;
      for (let i = first; i < end; i++) {
        if (!frozen) {
          const t = trees[i];
          const d = Math.hypot(eye.x - t.x, eye.y - t.y, eye.z - t.z);
          const treeReach = (t.closeShot ? Math.max(closeMinReach, reach) : reach) * t.jitter;
          wanted[i] = d < treeReach + (wanted[i] ? hold : -hold) ? 1 : 0;
        }
        const was = shares[i];
        const now = cut ? wanted[i] : wanted[i] ? Math.min(1, was + step) : Math.max(0, was - step);
        if (now !== was) {
          shares[i] = now;
          moved = true;
        }
        if (now > 0) shown = true;
      }
      const mesh = nearMeshes[k];
      mesh.visible = shown;
      if (moved) {
        mesh.geometry.attributes.aNear.needsUpdate = true;
        any = true;
      }
    }
    if (any) far.geometry.attributes.aNear.needsUpdate = true;
  };
}

/**
 * Lay a roadside avenue of instanced cedars along both sides of a paved road line: one far instanced
 * mesh plus range-culled near stretches sharing per-tree `aNear` blend weights, wired to
 * {@link createAvenueHandover}.
 *
 * @param {object} options
 * @param {ReturnType<typeof roadLine>} options.line - Sampled road line.
 * @param {(x: number, z: number) => number} options.ground - Terrain height sampler `(x, z) => y` in metres.
 * @param {import('three').Object3D} options.parent - Group receiving the avenue meshes.
 * @param {() => number} [options.random=Math.random] - Repeatable RNG for per-tree scale, yaw and tint.
 * @param {number} options.offset - Lateral distance in metres from road centre to each tree row.
 * @param {number} options.treeSpacing - Longitudinal spacing in metres between trees on one side.
 * @param {import('three').Material} [options.foliageMaterial] - Base vertex-coloured foliage material.
 * @param {number} [options.cedarSeed=319] - Seed for the shared near and far cedar geometry pair.
 * @param {(x: number, z: number, salt: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {(x: number, z: number, bright: number, out: number[]) => void} [options.standColourDrift] - Optional colour drift hook mutating `out`.
 * @param {(x: number, z: number, hx: number, hz: number) => void} [options.addCollider] - Optional trunk collider callback.
 * @param {import('three').PerspectiveCamera} [options.camera] - Active camera (when omitted, all trees stay on far LOD until updated).
 * @param {ReturnType<typeof createShotCuts>} [options.cuts] - Optional shot-cut detector.
 * @param {() => number} [options.getReach] - Base near-tree reach in metres.
 * @param {() => boolean} [options.isPreparing] - Returns true while preparing a scene or view.
 * @param {Partial<typeof PAVED_ROAD>} [options.shape] - Overrides to `PAVED_ROAD`.
 * @param {Partial<typeof AVENUE_CEDAR>} [options.cedarShape] - Overrides to `AVENUE_CEDAR`.
 * @returns {{ trees: Array<object>, hand: (dt: number) => void, far: import('three').InstancedMesh, nearMeshes: import('three').InstancedMesh[] }}
 */
export function layRoadAvenue({
  line,
  ground,
  parent,
  random = Math.random,
  offset,
  treeSpacing,
  foliageMaterial,
  cedarSeed = 319,
  hash = createHash(cedarSeed),
  standColourDrift,
  addCollider = () => {},
  camera,
  cuts,
  getReach,
  isPreparing,
  shape,
  cedarShape,
}) {
  const roadCfg = shape ? { ...PAVED_ROAD, ...shape } : PAVED_ROAD;
  const cedarCfg = cedarShape ? { ...AVENUE_CEDAR, ...cedarShape } : AVENUE_CEDAR;
  const trees = planRoadAvenue(line, ground, offset, treeSpacing, { endMargin: roadCfg.archBack + 12 });
  const baseFoliage =
    foliageMaterial ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });
  const near = buildAvenueCedar(mulberry32(cedarSeed), false, { shape: cedarCfg });
  const material = twinMaterial(baseFoliage, 'tinted');
  const shares = new Float32Array(trees.length);
  const farGeometry = geometryView(buildAvenueCedar(mulberry32(cedarSeed), true, { shape: cedarCfg }));
  const far = new THREE.InstancedMesh(farGeometry, handOverOf(material, true), trees.length);
  const nearMaterial = handOverOf(material);
  const nearShadow = handOverShadow();
  const nearMeshes = [];
  farGeometry.setAttribute('aNear', new THREE.InstancedBufferAttribute(shares, 1).setUsage(THREE.DynamicDrawUsage));
  trees.forEach((t, i) => {
    const k = 0.92 + random() * 0.2;
    const sx = k * (0.94 + random() * 0.12);
    const sz = k * (0.94 + random() * 0.12);
    const yaw = random() * TAU;
    const coolNeedle = random() >= 0.5;
    const brightDraw = random();
    t.tall = k;
    t.girth = (sx + sz) / 2;
    t.jitter = 0.8 + 0.4 * hash(Math.round(t.x * 9), Math.round(t.z * 9), 457);
    if (standColourDrift) standColourDrift(t.x, t.z, brightDraw, _drift);
    else {
      _drift[0] = _drift[1] = _drift[2] = 1;
    }
    _tone.setHex(coolNeedle ? 0xe0ecd8 : 0xffffff);
    _tone.r *= _drift[0];
    _tone.g *= _drift[1];
    _tone.b *= _drift[2];
    far.setMatrixAt(i, TRS(t.x, t.y - cedarCfg.sink, t.z, sx, k, sz, yaw));
    far.setColorAt(i, _tone);
    addCollider(t.x, t.z, 0.5, 0.5);
  });
  far.customDepthMaterial = handOverShadow(true);
  far.castShadow = far.receiveShadow = true;
  far.computeBoundingSphere();
  if (far.geometry.boundingBox || far.geometry.attributes?.position?.array) far.computeBoundingBox();
  parent.add(far);
  for (let first = 0; first < trees.length; first += cedarCfg.stretch) {
    const stretchTrees = trees.slice(first, first + cedarCfg.stretch);
    const nearGeometry = geometryView(near);
    const nearMesh = new THREE.InstancedMesh(nearGeometry, nearMaterial, stretchTrees.length);
    nearGeometry.setAttribute(
      'aNear',
      new THREE.InstancedBufferAttribute(shares.subarray(first, first + stretchTrees.length), 1).setUsage(THREE.DynamicDrawUsage),
    );
    stretchTrees.forEach((_, i) => {
      for (let e = 0; e < 16; e++) nearMesh.instanceMatrix.array[i * 16 + e] = far.instanceMatrix.array[(first + i) * 16 + e];
      far.getColorAt(first + i, _tone);
      nearMesh.setColorAt(i, _tone);
    });
    nearMesh.customDepthMaterial = nearShadow;
    nearMesh.castShadow = nearMesh.receiveShadow = true;
    nearMesh.computeBoundingSphere();
    if (nearMesh.geometry.boundingBox || nearMesh.geometry.attributes?.position?.array) nearMesh.computeBoundingBox();
    nearMesh.visible = false;
    parent.add(nearMesh);
    nearMeshes.push(nearMesh);
  }
  const hand = camera
    ? createAvenueHandover({
        trees,
        shares,
        far,
        nearMeshes,
        camera,
        cuts,
        getReach,
        isPreparing,
        stretch: cedarCfg.stretch,
        hold: cedarCfg.hold,
        handover: cedarCfg.handover,
      })
    : () => {};
  return { trees, hand, far, nearMeshes };
}

/**
 * Lay a complete paved stone road over a terrain: near flagstone courses and raised kerbs handing
 * over by distance to a far paving strip, milestones, an optional spanning stone arch, and an
 * optional roadside avenue of cedars.
 *
 * @param {object} options
 * @param {{ pts: number[][], w: number, trees?: number }} options.road - Road spline points `[[x, z], ...]`, width `w` in metres and optional `trees` spacing in metres.
 * @param {(x: number, z: number) => number} options.ground - Terrain height sampler `(x, z) => y` in metres.
 * @param {import('three').Object3D} options.parent - Group receiving the road meshes.
 * @param {() => number} [options.random=Math.random] - Repeatable RNG for stones, milestones, arch and avenue trees.
 * @param {import('three').Material} [options.stoneMaterial] - Base stone material for paving, milestones and arch.
 * @param {import('three').Material} [options.foliageMaterial] - Base foliage material for avenue cedars.
 * @param {{ value: number }} [options.pavingReach] - Uniform `{ value: metres }` where near flags hand over to the far strip (default `{ value: 220 }`).
 * @param {number} [options.pavingBand=30] - Dissolve band depth in metres around `pavingReach`.
 * @param {boolean} [options.arch=false] - Whether to erect a monumental spanning arch near the road's end.
 * @param {number} [options.avenueOffset] - Lateral offset in metres to each tree row (defaults to `road.w / 2 + kerb + treeOff`).
 * @param {number} [options.cedarSeed=319] - Seed for the avenue cedar geometry pair.
 * @param {(x: number, z: number, salt: number) => number} [options.hash] - Deterministic 2D hash for tree LOD jitter.
 * @param {(x: number, z: number, bright: number, out: number[]) => void} [options.standColourDrift] - Optional colour drift hook for avenue trees.
 * @param {(x: number, z: number, hx: number, hz: number, rot?: number) => void} [options.addCollider] - Optional collider callback for arch piers and tree trunks.
 * @param {import('three').PerspectiveCamera} [options.camera] - Active camera for avenue LOD handover.
 * @param {ReturnType<typeof createShotCuts>} [options.cuts] - Optional shot-cut detector for avenue handover.
 * @param {() => number} [options.getReach] - Base near-tree reach in metres.
 * @param {() => boolean} [options.isPreparing] - Returns true while preparing a scene or view.
 * @param {typeof import('../../geometry/builder/builder.js').GB} [options.Builder] - Geometry builder class.
 * @param {Partial<typeof PAVED_ROAD>} [options.shape] - Overrides to `PAVED_ROAD`.
 * @param {Partial<typeof AVENUE_CEDAR>} [options.cedarShape] - Overrides to `AVENUE_CEDAR`.
 * @returns {{ line: ReturnType<typeof roadLine>, avenueOffset: number, trees: Array<object> | null, hand: ((dt: number) => void) | null }}
 */
export function layPavedRoad({
  road,
  ground,
  parent,
  random = Math.random,
  stoneMaterial,
  foliageMaterial,
  pavingReach = { value: 220 },
  pavingBand = 30,
  arch = false,
  avenueOffset,
  cedarSeed = 319,
  hash,
  standColourDrift,
  addCollider = () => {},
  camera,
  cuts,
  getReach,
  isPreparing,
  Builder,
  shape,
  cedarShape,
}) {
  const cfg = shape ? { ...PAVED_ROAD, ...shape } : PAVED_ROAD;
  const BuilderClass = Builder ?? GB;
  const stone = stoneMaterial ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const line = roadLine(ground, road.pts, cfg.spacing);
  const paving = new BuilderClass();
  const works = new BuilderClass();
  buildRoadPaving(paving, random, line, road.w, { shape: cfg });
  buildRoadMilestones(works, random, line, road.w, { shape: cfg });
  if (arch) buildRoadArch(works, random, line, road.w, { addCollider, shape: cfg });
  paving.mesh(reachOf(stone, pavingReach, false, pavingBand), parent);
  buildFarRoadPaving(line, road.w, { Builder: BuilderClass, shape: cfg }).mesh(
    farRoadPavingMaterial(stone, pavingReach, pavingBand),
    parent,
    false,
  );
  works.mesh(stone, parent);
  const offset = avenueOffset ?? road.w / 2 + cfg.kerb + cfg.treeOff;
  if (!road.trees) return { line, avenueOffset: offset, trees: null, hand: null };
  const { trees, hand } = layRoadAvenue({
    line,
    ground,
    parent,
    random,
    offset,
    treeSpacing: road.trees,
    foliageMaterial,
    cedarSeed,
    hash,
    standColourDrift,
    addCollider,
    camera,
    cuts,
    getReach,
    isPreparing,
    shape: cfg,
    cedarShape,
  });
  return { line, avenueOffset: offset, trees, hand };
}
