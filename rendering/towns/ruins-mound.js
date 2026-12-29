/**
 * Two-LOD async mound-ruins streamer: raises near (full walls and sherds) and far (lighter walls
 * alone) ruin meshes on approach via a worker pass or synchronous builder, warms their shaders and
 * hands them to the GPU before showing them, aborting cleanly if the parent space unloads mid-build.
 *
 * ```js
 * const walls = { position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), index: new Uint16Array([0, 1, 2]) };
 * const mound = raiseMoundRuins({
 *   ...{ parent: scene, mound: { x: 0, z: 0, r: 20, h: 4 }, seed: 5, far: true, build: async () => ({ walls }) }, // on a worker: `createMoundRuins`
 *   buildWallMesh: arrays => new THREE.Mesh(geometryOf(arrays), material),
 * });
 * ```
 *
 * @level place
 * @need mounds with buried walls that are built only when the visitor comes near
 * @module
 */

import * as THREE from 'three';

/** Default LOD distances (metres beyond each mound's radius) and seed progression for {@link registerMoundRuins}. */
export const MOUND_RUINS_LOD = Object.freeze({
  nearRange: 300,
  seenRange: 1400,
  seedBase: 5101,
  seedStep: 37,
});

/**
 * Asynchronously build and attach one mound's near or far ruins group into `parent`, warming
 * shaders and handing meshes to the card before revealing them.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent - Parent group owning the streamed ruins.
 * @param {{ x: number, z: number, r: number, h: number }} options.mound - Mound descriptor in metres.
 * @param {number} options.seed - Deterministic seed for this mound.
 * @param {boolean} options.far - True for the lighter distant wall mesh alone.
 * @param {(input: { m: { x: number, z: number, r: number, h: number }, seed: number, far: boolean }) => Promise<{ walls: { index: ArrayLike<number> }, sherds?: { position: ArrayLike<number> } | null }>} options.build - Async builder returning `{ walls, sherds }` arrays.
 * @param {(walls: object, far: boolean) => THREE.Object3D} options.buildWallMesh - Converts `walls` arrays to a mesh.
 * @param {(sherds: object, holder: THREE.Group) => void} [options.buildSherdMesh] - Optional converter adding `sherds` to `holder`.
 * @param {(holder: THREE.Group) => Promise<void>} [options.warmShaders] - Optional async shader warmup hook.
 * @param {() => boolean} [options.anyFrameDrawn] - Predicate indicating whether the main loop has drawn a frame yet.
 * @param {(meshes: THREE.Object3D[]) => Promise<void>} [options.handToCard] - Optional async GPU upload handover hook.
 * @returns {THREE.Group} Static group attached to `parent` immediately; meshes appear once ready.
 */
export function raiseMoundRuins({
  parent,
  mound,
  seed,
  far,
  build,
  buildWallMesh,
  buildSherdMesh = null,
  warmShaders = null,
  anyFrameDrawn = () => false,
  handToCard = null,
}) {
  const group = new THREE.Group();
  const shape = { x: mound.x, z: mound.z, r: mound.r, h: mound.h };
  group.matrixAutoUpdate = false;
  parent.add(group);
  Promise.resolve(build({ m: shape, seed, far })).then(async ({ walls, sherds }) => {
    if (!group.parent) return;
    const holder = new THREE.Group();
    if (walls.index.length) holder.add(buildWallMesh(walls, far));
    if (sherds?.position.length && buildSherdMesh) buildSherdMesh(sherds, holder);
    const made = [...holder.children];
    if (!made.length) return;
    if (warmShaders) await warmShaders(holder);
    if (!group.parent) return;
    for (const mesh of made) {
      mesh.visible = false;
      group.add(mesh);
    }
    if (anyFrameDrawn() && handToCard) await handToCard(made);
    if (!group.parent) return;
    for (const mesh of made) mesh.visible = true;
  });
  return group;
}

/**
 * Register near and far lazy `nearGroups` entries for every mound in `mounds` so ruins stream in
 * only as the camera enters their view band.
 *
 * @param {Array<{ x: number, z: number, r: number, h: number }>} mounds - Mound descriptors.
 * @param {object} options
 * @param {Array<object>} options.nearGroups - Target `nearGroups` list read by `updateNearGroups`.
 * @param {(mound: object, seed: number, far: boolean) => THREE.Group} options.raise - Builder invoked on first approach.
 * @param {number} [options.nearRange=MOUND_RUINS_LOD.nearRange] - Metres beyond `mound.r` for full near detail.
 * @param {number} [options.seenRange=MOUND_RUINS_LOD.seenRange] - Metres beyond `mound.r` for far detail.
 * @param {number} [options.seedBase=MOUND_RUINS_LOD.seedBase] - First mound's seed.
 * @param {number} [options.seedStep=MOUND_RUINS_LOD.seedStep] - Seed increment per mound.
 */
export function registerMoundRuins(
  mounds,
  {
    nearGroups,
    raise,
    nearRange = MOUND_RUINS_LOD.nearRange,
    seenRange = MOUND_RUINS_LOD.seenRange,
    seedBase = MOUND_RUINS_LOD.seedBase,
    seedStep = MOUND_RUINS_LOD.seedStep,
  },
) {
  mounds.forEach((mound, i) => {
    const seed = seedBase + i * seedStep;
    const near = mound.r + nearRange;
    nearGroups.push(
      { group: null, raise: () => raise(mound, seed, false), x: mound.x, z: mound.z, range: near },
      { group: null, raise: () => raise(mound, seed, true), x: mound.x, z: mound.z, from: near, range: mound.r + seenRange },
    );
  });
}
