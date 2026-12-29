/**
 * Instanced troop mounts, baggage cattle herds, lances, and ox-drawn wagons: poses cast on worker pools
 * or over the page's frames, drawn by rendering/animals/pose-beasts.js, and rider seat-bounce/lean readouts.
 *
 * ```js
 * const mounts = createTroopMounts(); // its beasts are cast at the first `orderBeasts()`, or as a troop asks for them
 * ```
 *
 * @level place
 * @need horses under a troop of riders, and the ox carts behind them
 * @module
 */

import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { placeAt, placement } from '../../geometry/builder/placement.js';
import { sstep } from '../../math/numbers/scalar.js';
import { troopWork } from '../animals/animal-troop-cast.js';
import { riderLean } from '../../motion/people/figure-mount.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { poseBinder } from '../animals/crowd-herd.js';
import { flushMirrorBounds, growMirrorBounds, initMirrorBounds, resetMirrorBounds } from '../mirrors/mirror-bounds.js';
import { bindPoseTable } from '../bodies/pose-table.js';
import { createPoseBeasts } from '../animals/pose-beasts.js';

/**
 * Default horse pace tiers: `[maxSpeed, posedSpeed, moments]` in metres per second and frames per stride
 * (walk, trot, and canter).
 */
export const TROOP_HORSE_PACES = [
  [2.4, 1.6, 8],
  [5.2, 3.6, 8],
  [Infinity, 7, 8],
];

/** Default horse coat tint palette (scaled by 1.5 over the pale base coat). */
export const TROOP_HORSE_COATS = [0x6a4630, 0x2e2622, 0xa8937a, 0x7a4e2c, 0xc8c2b6, 0x4a3424, 0x8a6a48].map(hex =>
  new THREE.Color(hex).multiplyScalar(1.5),
);

/** Default troop mount and draft beast casting specifications. */
export const TROOP_MOUNT_KINDS = {
  horse: {
    input: { beast: 'horse', paces: TROOP_HORSE_PACES.map(([, speed, moments]) => [speed, moments]) },
    upTo: TROOP_HORSE_PACES.map(p => p[0]),
    still: 0.3,
  },
  ox: {
    input: { beast: 'ox', paces: [[1.1, 8]], pull: 0.8 },
    upTo: [Infinity],
    still: 0.15,
  },
};

const DEFAULT_LANCE_LENGTH = 3.3; // metres
const DEFAULT_LANCE_GRIP = 1.15; // metres from butt to rider's hand
const DEFAULT_FINEST_BEAST = 12; // metres within which the nearest beasts use their full-body (q=2) skin
const DEFAULT_FINEST_MOST = 8; // default maximum beasts drawn in the full-body (q=2) skin
const DEFAULT_NEAR_BEAST = 45; // metres within which a beast uses its middle-detail (q=1) skin
const DEFAULT_NEAR_MOST = 128; // maximum beasts drawn in the middle-detail skin
const DEFAULT_CAST_COST = 4; // worker pool cost weight for a troop pose cast
const DEFAULT_LANCE_COLOR = new THREE.Color(0xc9b48a);
const _white = new THREE.Color(1, 1, 1);
const _place = placement();

function bindCast({ stand, table, paces, fallen, rises, pitches, ...skin }, initTexture) {
  const bound = bindPoseTable(table);
  initTexture?.(bound.texture);
  return { stand: poseBinder(skin)(stand), table: bound, paces, fallen, rises, pitches, materials: null };
}

function instancedMesh(geo, mat, n, group, casts = true, receivesShadow = true) {
  const mesh = new THREE.InstancedMesh(geometryView(geo), mat, n);
  mesh.frustumCulled = false;
  mesh.castShadow = casts;
  mesh.receiveShadow = receivesShadow;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, _white);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  initMirrorBounds(mesh);
  group.add(mesh);
  return mesh;
}

function resetMesh(mesh) {
  mesh.count = 0;
  resetMirrorBounds(mesh);
}

/**
 * Creates a page-scoped troop beast, mount, lance, and wagon instancing factory with shared worker-backed
 * pose casts, three-tier LOD skin switching (full near `q=2` within `finestDistance`, middle `q=1` within
 * `nearDistance`, far `q=0` beyond) with hysteresis, and rider seat-bounce/lean readouts. A frame's draws begin with its clock
 * (`begin(seconds)`), by which each beast's step goes on.
 *
 * @param {object} [options]
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.animals] Animal kit builds and troop saddle/coat tuning.
 * @param {(job: string, input: object, transfer?: any[], signal?: any, cost?: number) => Promise<object>} [options.run] Worker pool runner, which answers wherever the job is done; without one the page casts the beasts over its frames.
 * @param {string} [options.job='host poses'] Worker job name used to cast troop beast pose arrays.
 * @param {{ position: { x: number, z: number } }} [options.camera] Active camera for LOD skin selection.
 * @param {(mesh: THREE.Object3D) => Promise<void>} [options.warmShaders] Async shader warmer run before exposing a skin.
 * @param {(texture: THREE.DataTexture) => void} [options.initTexture] Optional GPU texture uploader called with each skin's table of poses.
 * @param {() => THREE.Material} [options.figureMaterial] Tinted material factory for horse and cattle instanced meshes.
 * @param {() => THREE.Material} [options.woodMaterial] Tinted material factory for cavalry lance instanced meshes.
 * @param {(group: THREE.Object3D, n: number, kind: string, rng: () => number) => object} [options.makeVehicles] Moving vehicle builder (`createVehicleTrains`).
 * @param {THREE.Color[]} [options.coats] The horses' coats, picked by `coat % coats.length`: tints over the troop's own coat, or, where
 *   `animals.troop.coat` is `'shared'`, packed coats (`coatPalette` of geometry/animals/coat-breeds.js), each with its markings and mane.
 * @param {number} [options.finestDistance=12] Distance in metres within which the nearest beasts use the full-body (`q=2`) skin.
 * @param {number | (() => number)} [options.finestLimit=8] Maximum beasts per host drawn in the full-body (`q=2`) skin.
 * @param {number} [options.nearDistance=45] Distance in metres within which beasts use the middle-detail (`q=1`) skin.
 * @param {number} [options.nearLimit=128] Maximum beasts in the middle-detail skin.
 * @param {number} [options.castCost=4] Worker-pool scheduling cost weight per beast skin cast.
 * @param {number} [options.lanceLength=3.3] Cavalry lance shaft length in metres.
 * @param {number} [options.lanceGrip=1.15] Height along the lance from butt to rider's hand in metres.
 * @param {THREE.Color} [options.lanceColor] Ash shaft instance colour.
 * @param {boolean} [options.lanceVertexColors=true] Attach white vertex colours to lance geometry before creating mesh views.
 * @param {boolean} [options.unshadowedReceivesShadow=true] Whether the lances that throw no shadow (`castsShadow = false`) take one.
 * @returns {{ makeMounts: Function, makeHerd: Function, makeWagons: Function, orderBeasts: Function }}
 */
export function createTroopMounts({
  animals = NO_ANIMAL_OPTIONS,
  run = (_job, input) => overFrames(troopWork(input, animals)),
  job = 'host poses',
  camera = { position: { x: 0, z: 0 } },
  warmShaders = () => Promise.resolve(),
  initTexture = null,
  figureMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  woodMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  makeVehicles = null,
  coats = TROOP_HORSE_COATS,
  finestDistance = DEFAULT_FINEST_BEAST,
  finestLimit = DEFAULT_FINEST_MOST,
  nearDistance = DEFAULT_NEAR_BEAST,
  nearLimit = DEFAULT_NEAR_MOST,
  castCost = DEFAULT_CAST_COST,
  lanceLength = DEFAULT_LANCE_LENGTH,
  lanceGrip = DEFAULT_LANCE_GRIP,
  lanceColor = DEFAULT_LANCE_COLOR,
  lanceVertexColors = true,
  unshadowedReceivesShadow = true,
} = {}) {
  const horseKind = TROOP_MOUNT_KINDS.horse;
  const oxKind = TROOP_MOUNT_KINDS.ox;
  const casts = new Map();
  const resolveFinestLimit = typeof finestLimit === 'function' ? finestLimit : () => finestLimit;

  function castOf(kind, quality) {
    const key = kind.input.beast + quality;
    let cast = casts.get(key);
    if (!cast) {
      cast = { poses: null, done: null };
      casts.set(key, cast);
      cast.done = run(job, { ...kind.input, q: quality }, [], null, quality >= 2 ? castCost * 2 : castCost)
        .then(arrays => (cast.poses = bindCast(arrays, initTexture)))
        .catch(() => {});
    }
    return cast.poses;
  }

  function orderBeasts() {
    for (const q of finestDistance > 0 ? [0, 1, 2] : [0, 1]) {
      castOf(horseKind, q);
      castOf(oxKind, q);
    }
    return Promise.all([casts.get('horse0').done, casts.get('ox0').done]);
  }

  const finestNow = () => Math.max(0, resolveFinestLimit() | 0);
  function beastsOf(kind, group, room, name, bound) {
    const level = (detail, from, limits) => ({ cast: () => castOf(kind, detail), from, material: figureMaterial, ...limits }),
      levels = [level(1, 0, { most: nearLimit, room: nearLimit }), level(0, nearDistance)];
    if (finestDistance > 0) {
      levels[0].from = finestDistance;
      levels.unshift(level(2, 0, { most: finestNow, room: Math.max(DEFAULT_FINEST_MOST, finestNow()) }));
    }
    return createPoseBeasts({ group, room, name, levels, upTo: kind.upTo, still: kind.still, bound, camera, warmShaders });
  }

  function makeMounts(group, n, lances = 0) {
    const horses = beastsOf(horseKind, group, n, 'host-horses', [2.2, 2.6]),
      shaft = new THREE.CylinderGeometry(0.014, 0.02, lanceLength, 5).translate(0, lanceLength / 2 - lanceGrip, 0),
      white = new Float32Array(shaft.attributes.position.count * 3).fill(1);
    if (lanceVertexColors) shaft.setAttribute('color', new THREE.BufferAttribute(white, 3));
    const lanceMat = woodMaterial(),
      lance = lances
        ? [
            instancedMesh(shaft, lanceMat, lances, group, false, unshadowedReceivesShadow),
            instancedMesh(shaft, lanceMat, lances, group, true, true),
          ]
        : null;
    if (!lanceVertexColors) shaft.setAttribute('color', new THREE.BufferAttribute(white, 3));
    const seat = { rise: 0, lean: 0 },
      back = horses.back;
    return {
      seat,
      ready: horses.ready,
      begin(now) {
        horses.begin(now);
        if (lance) {
          resetMesh(lance[0]);
          resetMesh(lance[1]);
        }
      },
      horse(x, y, z, yaw, speed, travel, coat, size, down, castsShadow = true, id = -1) {
        if (!horses.place(x, y, z, yaw, speed, travel, coats[coat % coats.length], size, down, castsShadow, id)) return;
        seat.rise = back.rise * size;
        seat.lean = speed > horseKind.still && !down ? riderLean(back.phase, back.pitch, speed) : 0;
      },
      lance(x, y, z, yaw, speed, castsShadow = true) {
        const mesh = lance[castsShadow ? 1 : 0],
          tilt = 0.1 + 1.32 * sstep(3.6, 6.2, speed),
          cosYaw = Math.cos(yaw),
          sinYaw = Math.sin(yaw);
        _place.x = x + 0.34 * cosYaw + 0.2 * sinYaw;
        _place.y = y + 0.62;
        _place.z = z - 0.34 * sinYaw + 0.2 * cosYaw;
        _place.s = 1;
        _place.ry = yaw;
        _place.rx = tilt;
        placeAt(mesh.instanceMatrix.array, mesh.count * 16, _place);
        mesh.setColorAt(mesh.count++, lanceColor);
        growMirrorBounds(mesh, _place.x, _place.y, _place.z, lanceLength, lanceLength);
      },
      end() {
        horses.end();
        if (lance) {
          flushMirrorBounds(lance[0]);
          flushMirrorBounds(lance[1]);
        }
      },
    };
  }

  function makeHerd(group, n) {
    const oxen = beastsOf(oxKind, group, n, 'host-cattle', [2.2, 2.4]);
    return {
      begin: oxen.begin,
      beast(x, y, z, yaw, speed, travel, tint, size, castsShadow = true, id = -1) {
        oxen.place(x, y, z, yaw, speed, travel, tint, size, 0, castsShadow, id);
      },
      end: oxen.end,
    };
  }

  function makeWagons(group, n, rng) {
    if (!makeVehicles) throw new Error('createTroopMounts: makeVehicles is required for makeWagons');
    return makeVehicles(group, n, 'oxWagon', rng);
  }

  return { makeHerd, makeMounts, makeWagons, orderBeasts };
}
