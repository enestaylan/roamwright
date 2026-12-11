/**
 * Instanced troop mounts, baggage cattle herds, lances, and ox-drawn wagons: pre-baked stride
 * moments cast on worker pools with a synchronous fallback, near/far LOD skin switching,
 * shadowed/unshadowed instance pairs, and rider seat-bounce/lean readouts.
 * @module
 */

import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS } from '../geometry/animal-options.js';
import { geometryView } from '../geometry/builder.js';
import { placeAt, placeBankedAt, placement } from '../geometry/placement.js';
import { sstep } from '../math/scalar.js';
import { troopArrays } from '../motion/animal-troop-cast.js';
import { riderLean } from '../motion/figure-mount.js';
import { poseBinder } from './crowd-herd.js';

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
    input: { beast: 'ox', paces: [[1.1, 8]] },
    upTo: [Infinity],
    still: 0.15,
  },
};

const DEFAULT_LANCE_LENGTH = 3.3; // metres
const DEFAULT_LANCE_GRIP = 1.15; // metres from butt to rider's hand
const DEFAULT_NEAR_BEAST = 45; // metres within which a beast uses its middle-detail skin
const DEFAULT_NEAR_MOST = 64; // maximum beasts drawn per stride moment in the middle-detail skin
const DEFAULT_CAST_COST = 4; // worker pool cost weight for a troop pose cast
const DEFAULT_LANCE_COLOR = new THREE.Color(0xc9b48a);
const _white = new THREE.Color(1, 1, 1);
const _place = placement();

function bindCast(arrays) {
  const bind = poseBinder(arrays);
  return {
    stand: bind(arrays.stand),
    standRise: arrays.standRise,
    fallen: arrays.fallen && bind(arrays.fallen),
    paces: arrays.paces.map(({ stride, frames, rises, pitches, phases }) => ({
      stride,
      frames: frames.map(bind),
      rises,
      pitches,
      phases,
    })),
  };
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
  mesh.userData.mirrorBounds = new THREE.Sphere(new THREE.Vector3(), -1);
  mesh.userData._box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  group.add(mesh);
  return mesh;
}

function resetMesh(mesh) {
  mesh.count = 0;
  const b = mesh.userData._box;
  b[0] = b[2] = b[4] = Infinity;
  b[1] = b[3] = b[5] = -Infinity;
}

function growBounds(mesh, x, y, z, pad, height) {
  const b = mesh.userData._box;
  if (x - pad < b[0]) b[0] = x - pad;
  if (x + pad > b[1]) b[1] = x + pad;
  if (y - 0.5 < b[2]) b[2] = y - 0.5;
  if (y + height > b[3]) b[3] = y + height;
  if (z - pad < b[4]) b[4] = z - pad;
  if (z + pad > b[5]) b[5] = z + pad;
}

function flushMesh(mesh) {
  const count = mesh.count;
  mesh.visible = count > 0;
  const bounds = mesh.userData.mirrorBounds,
    box = mesh.userData._box;
  if (!count) {
    bounds.radius = -1;
    return;
  }
  if (box[1] >= box[0]) {
    const cx = (box[0] + box[1]) * 0.5,
      cy = (box[2] + box[3]) * 0.5,
      cz = (box[4] + box[5]) * 0.5;
    bounds.center.set(cx, cy, cz);
    bounds.radius = Math.hypot(box[1] - cx, box[3] - cy, box[5] - cz);
  } else {
    bounds.radius = -1;
  }
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceColor.clearUpdateRanges();
  mesh.instanceColor.addUpdateRange(0, count * 3);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}

/**
 * Creates a page-scoped troop beast, mount, lance, and wagon instancing factory with shared worker-backed
 * pose casts and near/far LOD skin switching.
 *
 * @param {object} [options]
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options.animals] Animal kit builds and troop saddle/coat tuning.
 * @param {() => boolean} [options.pooled] Returns true when a worker pool is active.
 * @param {(job: string, input: object, transfer?: any[], signal?: any, cost?: number) => Promise<object>} [options.run] Worker pool runner.
 * @param {string} [options.job='host poses'] Worker job name used to cast troop beast pose arrays.
 * @param {{ position: { x: number, z: number } }} [options.camera] Active camera for near/far skin selection.
 * @param {(mesh: THREE.Object3D) => Promise<void>} [options.warmShaders] Async shader warmer run before exposing a skin.
 * @param {() => THREE.Material} [options.figureMaterial] Tinted material factory for horse and cattle instanced meshes.
 * @param {() => THREE.Material} [options.woodMaterial] Tinted material factory for cavalry lance instanced meshes.
 * @param {(group: THREE.Object3D, n: number, kind: string, rng: () => number) => object} [options.makeVehicles] Moving vehicle builder (`createVehicleTrains`).
 * @param {THREE.Color[]} [options.coats] Horse coat tint palette indexed by `coat % coats.length`.
 * @param {number} [options.nearDistance=45] Distance in metres within which beasts use the middle-detail skin.
 * @param {number} [options.nearLimit=64] Maximum beasts per pose moment in the middle-detail skin.
 * @param {number} [options.castCost=4] Worker-pool scheduling cost weight per beast skin cast.
 * @param {number} [options.lanceLength=3.3] Cavalry lance shaft length in metres.
 * @param {number} [options.lanceGrip=1.15] Height along the lance from butt to rider's hand in metres.
 * @param {THREE.Color} [options.lanceColor] Ash shaft instance colour.
 * @param {boolean} [options.lanceVertexColors=true] Attach white vertex colours to lance geometry before creating mesh views.
 * @param {boolean} [options.unshadowedReceivesShadow=true] Whether unshadowed (`castsShadow = false`) meshes receive shadows.
 * @returns {{ makeMounts: Function, makeHerd: Function, makeWagons: Function, orderBeasts: Function }}
 */
export function createTroopMounts({
  animals = NO_ANIMAL_OPTIONS,
  pooled = () => false,
  run = null,
  job = 'host poses',
  camera = { position: { x: 0, z: 0 } },
  warmShaders = () => Promise.resolve(),
  figureMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  woodMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  makeVehicles = null,
  coats = TROOP_HORSE_COATS,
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
  const nearDist2 = nearDistance * nearDistance;

  function castOf(kind, q, now = false) {
    const key = kind.input.beast + q;
    let cast = casts.get(key);
    if (!cast) {
      cast = { pending: pooled() && !!run, poses: null, done: null };
      casts.set(key, cast);
      cast.done = cast.pending
        ? run(job, { ...kind.input, q }, [], null, castCost)
            .then(arrays => (cast.poses ??= bindCast(arrays)))
            .catch(() => {})
            .finally(() => (cast.pending = false))
        : Promise.resolve();
    }
    if (!cast.poses && now && !cast.pending) cast.poses = bindCast(troopArrays({ ...kind.input, q }, animals));
    return cast.poses;
  }

  function orderBeasts() {
    castOf(horseKind, 1);
    castOf(oxKind, 1);
    castOf(horseKind, 0);
    castOf(oxKind, 0);
    return Promise.all([casts.get('horse0').done, casts.get('ox0').done]);
  }

  function beastsOf(kind, group, n, name) {
    const hide = figureMaterial(),
      skins = [undefined, undefined], // far (0) and middle (1): null while warming
      all = [],
      back = { rise: 0, pitch: 0, ph: 0 };
    castOf(kind, 1);
    const skin = q => {
      if (skins[q] !== undefined) return skins[q];
      const poses = castOf(kind, q, q === 0);
      if (!poses) return null;
      const cap = q ? Math.min(n, nearLimit) : n;
      const make = (geo, castsShadow) => {
        const mesh = instancedMesh(geo, hide, cap, group, castsShadow, castsShadow || unshadowedReceivesShadow);
        mesh.name = castsShadow ? name : name + '-unshadowed';
        mesh.visible = false;
        all.push(mesh);
        return mesh;
      };
      const draw = geo => [make(geo, false), make(geo, true)];
      const set = {
        stand: draw(poses.stand),
        standRise: poses.standRise,
        fallen: poses.fallen && draw(poses.fallen),
        paces: poses.paces.map(pace => ({ ...pace, moments: pace.frames.map(draw) })),
      };
      skins[q] = null;
      warmShaders(set.stand[1]).then(() => (skins[q] = set));
      return null;
    };
    const moment = (set, speed, travel, size, down) => {
      back.pitch = back.ph = 0;
      back.rise = down ? 0 : set.standRise;
      if (down) return set.fallen;
      if (speed <= kind.still) return set.stand;
      const pace = set.paces[kind.upTo.findIndex(top => speed < top)],
        strides = travel / (pace.stride * size),
        k = Math.floor((strides - Math.floor(strides)) * pace.moments.length);
      back.rise = pace.rises[k];
      back.pitch = pace.pitches[k];
      back.ph = pace.phases[k];
      return pace.moments[k];
    };
    skin(0);
    return {
      back,
      ready: () => !!skin(0),
      begin() {
        for (let i = 0; i < all.length; i++) resetMesh(all[i]);
      },
      meshFor(x, z, speed, travel, size, down, castsShadow = true) {
        const dx = x - camera.position.x,
          dz = z - camera.position.z,
          near = dx * dx + dz * dz < nearDist2 && skin(1);
        if (near) {
          const pair = moment(near, speed, travel, size, down),
            mesh = pair?.[castsShadow ? 1 : 0];
          if (mesh && mesh.count < mesh.instanceMatrix.count) return mesh;
        }
        const far = skin(0);
        return far ? moment(far, speed, travel, size, down)?.[castsShadow ? 1 : 0] : null;
      },
      end() {
        for (let i = 0; i < all.length; i++) flushMesh(all[i]);
      },
    };
  }

  function makeMounts(group, n, lances = 0) {
    const horses = beastsOf(horseKind, group, n, 'host-horses'),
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
      begin() {
        horses.begin();
        if (lance) {
          resetMesh(lance[0]);
          resetMesh(lance[1]);
        }
      },
      horse(x, y, z, yaw, speed, travel, coat, size, down, castsShadow = true) {
        const mesh = horses.meshFor(x, z, speed, travel, size, down, castsShadow);
        if (!mesh) return;
        _place.x = x;
        _place.y = y + 0.25 * Math.abs(down);
        _place.z = z;
        _place.s = size;
        _place.ry = yaw;
        _place.rx = 0;
        if (down) {
          _place.rz = 1.45 * down;
          placeBankedAt(mesh.instanceMatrix.array, mesh.count * 16, _place);
        } else {
          placeAt(mesh.instanceMatrix.array, mesh.count * 16, _place);
        }
        mesh.setColorAt(mesh.count++, coats[coat % coats.length]);
        growBounds(mesh, x, y, z, 2.2 * size, 2.6 * size);
        seat.rise = back.rise * size;
        seat.lean = speed > horseKind.still && !down ? riderLean(back.ph, back.pitch, speed) : 0;
      },
      lance(x, y, z, yaw, speed, castsShadow = true) {
        const mesh = lance[castsShadow ? 1 : 0],
          tilt = 0.1 + 1.32 * sstep(3.6, 6.2, speed),
          c = Math.cos(yaw),
          s = Math.sin(yaw);
        _place.x = x + 0.34 * c + 0.2 * s;
        _place.y = y + 0.62;
        _place.z = z - 0.34 * s + 0.2 * c;
        _place.s = 1;
        _place.ry = yaw;
        _place.rx = tilt;
        placeAt(mesh.instanceMatrix.array, mesh.count * 16, _place);
        mesh.setColorAt(mesh.count++, lanceColor);
        growBounds(mesh, _place.x, _place.y, _place.z, lanceLength, lanceLength);
      },
      end() {
        horses.end();
        if (lance) {
          flushMesh(lance[0]);
          flushMesh(lance[1]);
        }
      },
    };
  }

  function makeHerd(group, n) {
    const oxen = beastsOf(oxKind, group, n, 'host-cattle');
    return {
      begin: oxen.begin,
      beast(x, y, z, yaw, speed, travel, tint, size, castsShadow = true) {
        const mesh = oxen.meshFor(x, z, speed, travel, size, 0, castsShadow);
        if (!mesh) return;
        _place.x = x;
        _place.y = y;
        _place.z = z;
        _place.s = size;
        _place.ry = yaw;
        _place.rx = 0;
        placeAt(mesh.instanceMatrix.array, mesh.count * 16, _place);
        mesh.setColorAt(mesh.count++, tint);
        growBounds(mesh, x, y, z, 2.2 * size, 2.4 * size);
      },
      end: oxen.end,
    };
  }

  function makeWagons(group, n, rng) {
    if (!makeVehicles) throw new Error('createTroopMounts: makeVehicles is required for makeWagons');
    const wagons = makeVehicles(group, n, 'wagon', rng);
    return { begin: wagons.begin, wagon: wagons.vehicle, end: wagons.end };
  }

  return { makeHerd, makeMounts, makeWagons, orderBeasts };
}
