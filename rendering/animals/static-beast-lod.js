/**
 * Three-tier static instanced beast LOD (near full-body `q=2`, middle `q=1`, optional far `q=0`) for
 * standing, picketed, harnessed or fallen beasts placed once in a set or scene: shares one nearest-K cap
 * across multiple coat groups, switches with a hysteresis band so none flickers, loads and warms the
 * near skin lazily without blocking a frame (drawing the middle skin meanwhile), and skips matrix uploads
 * on frames where the near set is unchanged.
 *
 * ```js
 * const skin = new THREE.BoxGeometry(0.5, 1.5, 2);
 * const line = createStaticBeastLod({
 *   groups: [{ matrices: [0, 2, 4].map(x => new THREE.Matrix4().setPosition(x, 0.75, 0)), material, near: async () => skin, mid: skin, far: skin }],
 *   ...{ camera, parent: scene },
 * });
 * line.update(); // each frame
 * ```
 *
 * @level place
 * @need horses at a picket line that are detailed only near the visitor
 * @module
 */

import * as THREE from 'three';
import { flushMirrorBounds, growMirrorBounds, initMirrorBounds, resetMirrorBounds } from '../mirrors/mirror-bounds.js';

const DEFAULT_FINEST_DISTANCE = 12; // metres within which nearest instances promote to the near skin
const DEFAULT_FINEST_LIMIT = 8; // maximum near-skin instances across all coat groups together
const DEFAULT_PREFETCH_PAD = 24; // metres ahead of finestDistance at which lazy near skins begin loading
const SKIN_SPARE = 0.3; // metres the near skin's hair and tack may stand out of the middle one
const KEEP2 = 1.15 * 1.15; // squared hysteresis ratio before stepping down from near to middle
const _white = new THREE.Color(1, 1, 1);
const _pos = new THREE.Vector3();
const _worldOrigin = new THREE.Vector3();

function makeStaticMesh(geometry, material, matrices, colors, casts, receives, onInstance) {
  const n = matrices.length,
    mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, n));
  mesh.castShadow = casts;
  mesh.receiveShadow = receives;
  mesh.count = n;
  for (let i = 0; i < n; i++) {
    mesh.setMatrixAt(i, matrices[i]);
    if (onInstance) onInstance(mesh, i, i);
    else mesh.setColorAt(i, colors ? colors[i] : _white);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  initMirrorBounds(mesh);
  mesh.computeBoundingSphere(); // of all the group, which stands still: out of view it is not drawn, whichever of them it holds
  mesh.visible = false;
  return mesh;
}

// `ball`: the bounds of the group's beasts in their middle skin, whichever of them come to wear this one.
function makeDynamicMesh(geometry, material, capacity, casts, receives, ball) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
  mesh.castShadow = casts;
  mesh.receiveShadow = receives;
  mesh.boundingSphere = new THREE.Sphere(ball.center.clone(), ball.radius + SKIN_SPARE);
  mesh.count = 0;
  mesh.visible = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, _white);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  initMirrorBounds(mesh);
  return mesh;
}

/**
 * Creates a static instanced beast LOD controller across one or more coat/variant groups.
 *
 * @param {object} options
 * @param {Array<{
 *   matrices: THREE.Matrix4[],
 *   colors?: THREE.Color[] | null,
 *   material: THREE.Material,
 *   near: THREE.BufferGeometry | Promise<THREE.BufferGeometry> | (() => Promise<THREE.BufferGeometry>),
 *   mid: THREE.BufferGeometry,
 *   far?: THREE.BufferGeometry | null,
 *   castShadow?: boolean,
 *   receiveShadow?: boolean,
 *   onInstance?: (mesh: THREE.InstancedMesh, slot: number, originalIndex: number) => void,
 * }>} options.groups Static instance groups sharing one near-skin budget.
 * @param {{ position: { x: number, y?: number, z: number } }} options.camera Active camera.
 * @param {THREE.Object3D} [options.parent] Optional parent group to attach the LOD group to.
 * @param {number} [options.finestDistance=12] Metres within which nearest instances use the `near` geometry.
 * @param {number | (() => number)} [options.finestLimit=8] Maximum `near` instances across all groups combined.
 * @param {number} [options.midRange=200] Metres within which `mid` (and `near`) draw.
 * @param {number} [options.farRange=900] Metres within which `far` draws (ignored if no group supplies `far`).
 * @param {boolean} [options.castShadow=true] Default shadow casting for `near` and `mid` meshes.
 * @param {boolean} [options.receiveShadow=true] Default shadow receiving for all meshes.
 * @param {(mesh: THREE.Object3D) => Promise<void>} [options.warmShaders] Async shader warmer run before showing a `near` mesh.
 * @param {boolean} [options.eagerNear=false] Start loading `near` immediately rather than waiting for approach.
 * @param {THREE.Vector3 | null} [options.origin=null] Optional world-space offset when matrices are in a parent group's local frame.
 * @returns {{ group: THREE.Group, update: () => void, dispose: () => void, nearCount: () => number }}
 */
export function createStaticBeastLod({
  groups,
  camera,
  parent = null,
  finestDistance = DEFAULT_FINEST_DISTANCE,
  finestLimit = DEFAULT_FINEST_LIMIT,
  midRange = 200,
  farRange = 900,
  castShadow = true,
  receiveShadow = true,
  warmShaders = () => Promise.resolve(),
  eagerNear = false,
  origin = null,
}) {
  const root = new THREE.Group();
  root.name = 'static-beast-lod';
  if (parent) parent.add(root);

  const resolveLimit = typeof finestLimit === 'function' ? finestLimit : () => finestLimit;
  const finestDist2 = finestDistance * finestDistance;
  const hasFar = groups.some(g => !!g.far);

  // Flatten all instances across all coat groups for shared nearest-K selection with zero per-frame allocations.
  const entries = [];
  const itemGroup = [];
  const itemIndex = [];
  const itemX = [];
  const itemY = [];
  const itemZ = [];
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;

  for (let gi = 0; gi < groups.length; gi++) {
    const group = groups[gi],
      casts = group.castShadow ?? castShadow,
      receives = group.receiveShadow ?? receiveShadow,
      matrices = group.matrices,
      colors = group.colors ?? null,
      n = matrices.length;
    if (!n) continue;
    const midMesh = makeStaticMesh(group.mid, group.material, matrices, colors, casts, receives, group.onInstance);
    root.add(midMesh);
    const farMesh = group.far ? makeStaticMesh(group.far, group.material, matrices, colors, casts, receives, group.onInstance) : null;
    if (farMesh) root.add(farMesh);

    const start = itemX.length;
    for (let i = 0; i < n; i++) {
      _pos.setFromMatrixPosition(matrices[i]);
      itemGroup.push(entries.length);
      itemIndex.push(i);
      itemX.push(_pos.x);
      itemY.push(_pos.y);
      itemZ.push(_pos.z);
      if (_pos.x < minX) minX = _pos.x;
      if (_pos.x > maxX) maxX = _pos.x;
      if (_pos.z < minZ) minZ = _pos.z;
      if (_pos.z > maxZ) maxZ = _pos.z;
    }
    entries.push({
      matrices,
      colors,
      material: group.material,
      onInstance: group.onInstance ?? null,
      nearSource: group.near ?? null,
      casts,
      receives,
      midMesh,
      farMesh,
      nearMesh: null,
      nearState: 0, // 0 idle, 1 loading/warming, 2 ready, 3 failed (the middle skin stays)
      fullMid: true, // true when midMesh currently holds all `n` static instances
      start,
      count: n,
    });
  }

  const total = itemX.length;
  const cx = total ? (minX + maxX) * 0.5 : 0;
  const cz = total ? (minZ + maxZ) * 0.5 : 0;
  const groupRadius = total ? Math.hypot((maxX - minX) * 0.5, (maxZ - minZ) * 0.5) + 2 : 0;
  const held = new Uint8Array(total);
  const next = new Uint8Array(total);
  let candIds = new Int32Array(DEFAULT_FINEST_LIMIT);
  let candScores = new Float64Array(DEFAULT_FINEST_LIMIT);
  let lastNearCount = 0;
  let lastMode = -1; // -1 uninit, 0 hidden, 1 far, 2 mid/near
  let disposed = false;

  const ensureCandidateSpace = cap => {
    if (candIds.length < cap) {
      candIds = new Int32Array(cap);
      candScores = new Float64Array(cap);
    }
  };

  function requestNear(entry) {
    if (entry.nearState !== 0 || !entry.nearSource) return;
    entry.nearState = 1;
    const resolved = typeof entry.nearSource === 'function' ? entry.nearSource() : entry.nearSource;
    Promise.resolve(resolved)
      .then(geo => {
        if (disposed || !geo) return;
        const cap = Math.min(entry.count, Math.max(DEFAULT_FINEST_LIMIT, resolveLimit() | 0));
        const mesh = makeDynamicMesh(geo, entry.material, cap, entry.casts, entry.receives, entry.midMesh.boundingSphere);
        root.add(mesh);
        entry.nearMesh = mesh;
        return warmShaders(mesh).then(() => {
          if (disposed) return;
          entry.nearState = 2;
          lastMode = -1; // trigger refresh on next update
        });
      })
      .catch(() => {
        entry.nearState = 3; // asked for once only: a skin that cannot be made would else be ordered again every frame
      });
  }

  if (eagerNear) for (let i = 0; i < entries.length; i++) requestNear(entries[i]);

  function restoreFullMid(entry) {
    if (entry.fullMid) return;
    const { midMesh, matrices, colors, onInstance, count } = entry;
    midMesh.count = count;
    for (let i = 0; i < count; i++) {
      midMesh.setMatrixAt(i, matrices[i]);
      if (onInstance) onInstance(midMesh, i, i);
      else midMesh.setColorAt(i, colors ? colors[i] : _white);
    }
    midMesh.instanceMatrix.needsUpdate = true;
    if (midMesh.instanceColor) midMesh.instanceColor.needsUpdate = true;
    entry.fullMid = true;
  }

  function update() {
    if (disposed || !total) return;
    if (origin) _worldOrigin.copy(origin);
    else _worldOrigin.set(0, 0, 0);
    const camX = camera.position.x - _worldOrigin.x,
      camZ = camera.position.z - _worldOrigin.z,
      groupDist = Math.hypot(camX - cx, camZ - cz);

    // Beyond farRange (or midRange if no far geometry): hide everything in O(1).
    const maxReach = (hasFar ? farRange : midRange) + groupRadius;
    if (groupDist > maxReach) {
      if (lastMode !== 0) {
        for (let i = 0; i < entries.length; i++) {
          entries[i].midMesh.visible = false;
          if (entries[i].farMesh) entries[i].farMesh.visible = false;
          if (entries[i].nearMesh) entries[i].nearMesh.visible = false;
        }
        held.fill(0);
        lastNearCount = 0;
        lastMode = 0;
      }
      return;
    }

    // Between midRange and farRange: show static far meshes.
    if (hasFar && groupDist > midRange + groupRadius) {
      if (lastMode !== 1) {
        for (let i = 0; i < entries.length; i++) {
          entries[i].midMesh.visible = false;
          if (entries[i].nearMesh) entries[i].nearMesh.visible = false;
          if (entries[i].farMesh) entries[i].farMesh.visible = true;
        }
        held.fill(0);
        lastNearCount = 0;
        lastMode = 1;
      }
      return;
    }

    // Within midRange: prefetch near geometries ahead of arrival.
    const prefetchReach = finestDistance + groupRadius + DEFAULT_PREFETCH_PAD;
    if (finestDistance > 0 && groupDist <= prefetchReach) {
      for (let i = 0; i < entries.length; i++) requestNear(entries[i]);
    }

    const limit = finestDistance > 0 ? Math.max(0, resolveLimit() | 0) : 0;
    let candCount = 0;
    if (limit > 0 && groupDist <= finestDistance * 1.15 + groupRadius) {
      ensureCandidateSpace(limit);
      for (let idx = 0; idx < total; idx++) {
        const entry = entries[itemGroup[idx]];
        if (entry.nearState !== 2 || !entry.nearMesh) continue;
        const dx = itemX[idx] - camX,
          dz = itemZ[idx] - camZ,
          squared = dx * dx + dz * dz,
          was = held[idx] === 1,
          reach2 = was ? finestDist2 * KEEP2 : finestDist2;
        if (squared >= reach2) continue;
        const score = was ? squared / KEEP2 : squared;
        if (candCount < limit) {
          candIds[candCount] = idx;
          candScores[candCount++] = score;
        } else {
          let worst = 0;
          for (let k = 1; k < candCount; k++) if (candScores[k] > candScores[worst]) worst = k;
          if (score < candScores[worst]) {
            candIds[worst] = idx;
            candScores[worst] = score;
          }
        }
      }
    }

    next.fill(0);
    for (let k = 0; k < candCount; k++) next[candIds[k]] = 1;

    // Check whether the near-instance assignment changed since the previous frame.
    let changed = lastMode !== 2 || candCount !== lastNearCount;
    if (!changed) {
      for (let i = 0; i < total; i++) {
        if (next[i] !== held[i]) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;

    held.set(next);
    lastNearCount = candCount;
    lastMode = 2;

    for (let gi = 0; gi < entries.length; gi++) {
      const entry = entries[gi];
      if (entry.farMesh) entry.farMesh.visible = false;
      const { nearMesh, midMesh, matrices, colors, onInstance, start, count } = entry;
      if (!nearMesh || entry.nearState !== 2 || candCount === 0) {
        if (nearMesh) {
          nearMesh.count = 0;
          nearMesh.visible = false;
        }
        restoreFullMid(entry);
        midMesh.visible = count > 0;
        continue;
      }

      // Partition this group's instances between nearMesh (held===1) and midMesh (held===0).
      let hasNear = false;
      for (let i = 0; i < count; i++) {
        if (held[start + i]) {
          hasNear = true;
          break;
        }
      }
      if (!hasNear) {
        nearMesh.count = 0;
        nearMesh.visible = false;
        restoreFullMid(entry);
        midMesh.visible = count > 0;
        continue;
      }

      // Ensure nearMesh has room if limit grew (e.g. Medium -> High switch).
      const maxNear = Math.min(count, limit);
      if (nearMesh.instanceMatrix.count < maxNear) {
        const grown = makeDynamicMesh(nearMesh.geometry, entry.material, maxNear, entry.casts, entry.receives, midMesh.boundingSphere);
        root.remove(nearMesh);
        nearMesh.dispose();
        root.add(grown);
        entry.nearMesh = grown;
      }
      const dstNear = entry.nearMesh;
      resetMirrorBounds(dstNear);
      dstNear.count = 0;
      midMesh.count = 0;
      entry.fullMid = false;

      for (let i = 0; i < count; i++) {
        const globalIdx = start + i;
        if (held[globalIdx] && dstNear.count < dstNear.instanceMatrix.count) {
          const slot = dstNear.count++;
          dstNear.setMatrixAt(slot, matrices[i]);
          if (onInstance) onInstance(dstNear, slot, i);
          else dstNear.setColorAt(slot, colors ? colors[i] : _white);
          growMirrorBounds(
            dstNear,
            itemX[globalIdx] + _worldOrigin.x,
            itemY[globalIdx] + _worldOrigin.y,
            itemZ[globalIdx] + _worldOrigin.z,
            2.5,
            2.8,
          );
        } else {
          const slot = midMesh.count++;
          midMesh.setMatrixAt(slot, matrices[i]);
          if (onInstance) onInstance(midMesh, slot, i);
          else midMesh.setColorAt(slot, colors ? colors[i] : _white);
        }
      }
      flushMirrorBounds(dstNear);
      midMesh.visible = midMesh.count > 0;
      if (midMesh.count > 0) {
        midMesh.instanceMatrix.needsUpdate = true;
        if (midMesh.instanceColor) midMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  function dispose() {
    disposed = true;
    for (let i = 0; i < entries.length; i++) {
      entries[i].midMesh.dispose();
      entries[i].farMesh?.dispose();
      entries[i].nearMesh?.dispose();
    }
    root.removeFromParent();
  }

  return { group: root, update, dispose, nearCount: () => lastNearCount };
}

/**
 * One coat's three skins for a group of `standBeastLines`: the middle and the far one asked for at once, the near one when the eye comes
 * close. Ask before the place is built, and the workers shape them meanwhile.
 * @param {(lod: number) => Promise<THREE.BufferGeometry>} skin Gives the skin of a detail: 0 far, 1 middle, 2 near.
 * @returns {{ near: () => Promise<THREE.BufferGeometry>, mid: Promise<THREE.BufferGeometry>, far: Promise<THREE.BufferGeometry> }}
 */
export const beastSkins = skin => ({ near: () => skin(2), mid: skin(1), far: skin(0) });

/**
 * Stands beasts at their lines (a camp's pickets, teams in harness) once their skins have come, each drawn in the one for where the eye is.
 *
 * ```js
 * const lines = await standBeastLines({ groups: [{ matrices, material, ...beastSkins(skinOf) }], camera, parent });
 * space.ticks.push(lines.update);
 * ```
 *
 * @param {object} options As `createStaticBeastLod` takes them, where a group's `mid` and `far` may be promises (`beastSkins`).
 * @returns {Promise<{ group: THREE.Group, update: () => void, dispose: () => void, nearCount: () => number }>} `createStaticBeastLod`'s, its
 *   skins chosen once already; call `update` each frame.
 */
export async function standBeastLines({ groups, ...options }) {
  const shaped = groups.map(async ({ mid, far, ...group }) => ({ ...group, mid: await mid, far: await far })),
    lines = createStaticBeastLod({ groups: await Promise.all(shaped), ...options });
  lines.update();
  return lines;
}
