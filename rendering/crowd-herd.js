/**
 * Instanced herd skin casting, worker-backed pose caching, and LOD-switched instanced herd
 * mesh management for grazing livestock, camels, dogs, cats, and poultry.
 * @module
 */

import * as THREE from 'three';
import { geometryOf, releaseArray } from '../geometry/builder.js';
import { placeAt } from '../geometry/placement.js';
import { herdArrays } from '../motion/animal-herd-cast.js';
import { HERD_WALK_SPEED } from '../motion/crowd-herd.js';
import { updateInstanceMirrorBox } from './planar-water-fit.js';

/** Default herd walking speed (m/s). */
export const WALK = HERD_WALK_SPEED;

const MOMENTS = 8;
const NEAR_ONLY = [{ skin: 0, cell: 0, from: 0 }];
const MOVING = 0.15; // m/s threshold above which a beast draws from its walk frames
const KEEP2 = 1.15 * 1.15; // squared hysteresis ratio before stepping down a skin tier

/**
 * Returns a pose-geometry binder sharing static `color`, `aTag`, and optional `index` GPU buffers
 * across every pre-baked pose frame of one animal skin tier.
 *
 * @param {{ color: Uint8Array, aTag: Uint8Array, index?: Uint16Array|Uint32Array }} arrays Shared skin arrays.
 * @returns {(pose: object) => THREE.BufferGeometry}
 */
export function poseBinder(arrays) {
  const color = new THREE.BufferAttribute(arrays.color, 3, true).onUpload(releaseArray),
    tag = new THREE.BufferAttribute(arrays.aTag, 1).onUpload(releaseArray),
    index = arrays.index && new THREE.BufferAttribute(arrays.index, 1).onUpload(releaseArray);
  return pose => {
    const geo = geometryOf(pose, pose.sphere).setAttribute('color', color).setAttribute('aTag', tag);
    if (index) geo.setIndex(index);
    return geo;
  };
}

const bindHerd = arrays =>
  arrays.levels.map(level => {
    const bind = poseBinder(level);
    return {
      rests: level.rests.map(series => series.map(bind)),
      walk: { frames: level.walk.frames.map(bind), stride: level.walk.stride },
      from: level.from,
      most: level.most,
    };
  });

/**
 * Creates a page-scoped registry of herd beast looks, ordering their posed geometries from a
 * worker pool on approach with synchronous fallback via `herdArrays`.
 *
 * @param {object} [options]
 * @param {object} [options.animals] Optional animal kit extensions passed to `herdArrays`.
 * @param {() => boolean} [options.pooled] Returns true when a worker pool is available.
 * @param {(job: string, input: object) => Promise<object>} [options.run] Worker pool job runner.
 * @param {string} [options.job='herd poses'] Worker job name.
 */
export function createHerdSkins({ animals, pooled = () => false, run = null, job = 'herd poses' } = {}) {
  const looks = new Map();
  const casting = new Set();

  function herdLook(build, coat = null, kind = {}) {
    const key = build + ':' + coat;
    if (!looks.has(key)) {
      const { levels = NEAR_ONLY, speed = WALK, moments = MOMENTS, rests = null, look = null, size = 1 } = kind,
        input = { build, coat, speed, moments, levels, rests, look, size };
      looks.set(key, { input, reach: kind.reach ?? Infinity, peck: !!kind.peck, ordered: false, pending: false, poses: null });
    }
    return looks.get(key);
  }

  function orderHerd(look) {
    if (look.ordered || !pooled() || !run) return;
    look.ordered = look.pending = true;
    const cast = run(job, look.input)
      .then(arrays => {
        look.poses = bindHerd(arrays);
      })
      .catch(() => {})
      .finally(() => {
        look.pending = false;
        casting.delete(cast);
      });
    casting.add(cast);
  }

  const herdsCast = () => Promise.all([...casting]);

  function herdPoses(look) {
    if (look.pending) return null;
    return (look.poses ??= bindHerd(herdArrays(look.input, animals)));
  }

  return { WALK, herdLook, herdPoses, herdsCast, orderHerd, poseBinder };
}

/**
 * Creates a herd instanced-mesh renderer bound to a scene, tinted material factory, shader warmer,
 * and `herdPoses` resolver.
 *
 * @param {object} config
 * @param {THREE.Object3D} config.scene Scene or group receiving herd instanced meshes.
 * @param {() => THREE.Material} config.material Returns the tinted material for herd instanced meshes.
 * @param {(mesh: THREE.Object3D) => Promise<void>} [config.warmShaders] Optional async shader warmer before adding meshes to `scene`.
 * @param {(look: object) => object[]|null} config.herdPoses Resolves baked pose levels for a herd look.
 */
export function createHerdRenderer({ scene, material, warmShaders = () => Promise.resolve(), herdPoses }) {
  const raising = new Set();

  function raiseHerd(c) {
    const levels = herdPoses(c.beasts);
    if (!levels) return null;
    const n = c.list.length,
      mat = material(),
      all = [],
      many = (geo, casts) => {
        const mesh = new THREE.InstancedMesh(geo, mat, n);
        mesh.frustumCulled = false;
        mesh.castShadow = casts;
        mesh.receiveShadow = true;
        mesh.count = 0;
        mesh.visible = false;
        mesh.setColorAt(0, new THREE.Color(1, 1, 1));
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        mesh.name = casts ? 'herd' : 'herd-unshadowed';
        all.push(mesh);
        return mesh;
      },
      pair = geo => [many(geo, false), many(geo, true)];
    const herd = {
      levels: levels.map(({ rests, walk, from, most }) => ({
        rests: rests.map(series => series.map(pair)),
        moments: walk.frames.map(pair),
        stride: walk.stride,
        from2: from * from,
        most,
        drawn: 0,
      })),
      reach2: c.beasts.reach * c.beasts.reach,
      peck: c.beasts.peck,
      all,
      released: false,
    };
    const raised = warmShaders(all[1])
      .then(() => {
        if (!herd.released) scene.add(...all);
      })
      .finally(() => raising.delete(raised));
    raising.add(raised);
    return herd;
  }

  const herdsRaised = () => Promise.all([...raising]);

  function herdBegin(h) {
    for (const mesh of h.all) mesh.count = 0;
    for (let k = 0; k < h.levels.length; k++) h.levels[k].drawn = 0;
  }

  function herdBeast(h, p, gait, tint, was, casts = true) {
    if (gait.seen > h.reach2) return -1;
    const levels = h.levels,
      last = levels.length - 1;
    let k = last;
    while (k > 0 && gait.seen < levels[k].from2 * (was >= 0 && was < k ? KEEP2 : 1)) k--;
    while (k < last && levels[k].drawn >= levels[k].most) k++;
    const L = levels[k];
    L.drawn++;
    let pair;
    if (gait.speed > MOVING && L.moments.length) {
      const strides = gait.travel / (L.stride * p.s);
      pair = L.moments[Math.floor((strides - Math.floor(strides)) * L.moments.length)];
    } else {
      const series = L.rests[gait.rest] || L.rests[0];
      pair = series[Math.round(gait.head * (series.length - 1))];
    }
    const mesh = pair[casts ? 1 : 0];
    placeAt(mesh.instanceMatrix.array, mesh.count * 16, p);
    mesh.setColorAt(mesh.count++, tint);
    return k;
  }

  function herdEnd(h) {
    for (const mesh of h.all) {
      const count = mesh.count;
      mesh.visible = count > 0;
      if (!count) continue;
      updateInstanceMirrorBox(mesh, count, 4);
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceColor.clearUpdateRanges();
      mesh.instanceColor.addUpdateRange(0, count * 3);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  // Instance buffers belong to this herd; pose geometry and materials are shared with the others.
  function releaseHerd(h) {
    if (!h || h.released) return;
    h.released = true;
    for (const mesh of h.all) {
      mesh.removeFromParent();
      mesh.dispose();
    }
  }

  return { raiseHerd, herdsRaised, herdBegin, herdBeast, herdEnd, releaseHerd };
}
