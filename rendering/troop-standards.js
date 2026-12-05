/**
 * Carried troop standards: instanced pole and flag meshes built per faction/body, tracked into
 * the standard-bearer's posed right fist while standing or riding, and toppled flat onto sloped
 * terrain when the bearer falls.
 * @module
 */

import * as THREE from 'three';
import { placement } from '../geometry/placement.js';
import { C } from '../geometry/primitives.js';
import { mulberry32 } from '../math/random.js';
import { lerp } from '../math/scalar.js';
import { BEARER_POLE, crowdHold, holdAt } from '../motion/crowd-hold.js';

/** Default carried standard dimensions in metres: pole height `h`, flag length `L`, and flag depth `hh`. */
export const STANDARD_CARRIED = { h: 4.4, L: 1.7, hh: 1.0 };

/** Metres the pole extends below the standard's origin foot (`propStandard`). */
export const STANDARD_BELOW = 0.3;

/** Metres from the pole's butt up to the bearer's fist unless ground clearance intervenes. */
export const STANDARD_GRIP_UP = 1.0;

/** Minimum metres above ground for the butt of a pole held low (seated or kneeling bearer). */
export const STANDARD_CLEAR = 0.02;

/** Residual flag fold scale when a dropped standard lies flat on the ground. */
export const STANDARD_LAID_FLAT = 0.3;

const _m = new THREE.Matrix4();
const _place = placement();

function showInstanced(mesh) {
  mesh.visible = mesh.count > 0;
  if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
}

/**
 * Computes the column-major 4x4 transform matrix of an upright standard held in a bearer's fist.
 * Aligns the pole along the grip axis `(h.ax, h.ay, h.az)` through `(h.x, h.y, h.z)` with its
 * flag trailing behind the bearer's facing `yaw`.
 *
 * @param {Float32Array|number[]} e Destination 16-element column-major matrix array.
 * @param {{ x: number, y: number, z: number, ax: number, ay: number, az: number, floor: number }} h Bearer hold record.
 * @param {number} yaw Bearer facing angle in radians.
 * @param {boolean} mounted True when the bearer is mounted on a horse (no ground clamp on pole butt).
 * @param {object} [options]
 * @param {number} [options.below=0.3] Pole length below standard foot (metres).
 * @param {number} [options.gripUp=1.0] Distance from pole butt to fist (metres).
 * @param {number} [options.clear=0.02] Minimum clearance above `h.floor` when on foot (metres).
 * @returns {Float32Array|number[]} The populated `e` array.
 */
export function poleInFistMatrix(e, h, yaw, mounted, { below = STANDARD_BELOW, gripUp = STANDARD_GRIP_UP, clear = STANDARD_CLEAR } = {}) {
  const ux = h.ax,
    uy = h.ay,
    uz = h.az;
  let gripBelow = gripUp;
  if (!mounted && uy > 0.5) gripBelow = Math.min(gripBelow, Math.max(0, (h.y - h.floor - clear) / uy));
  const foot = below - gripBelow;
  // Behind the bearer, projected perpendicular to the pole axis so the flag trails rearward.
  let bx = -Math.sin(yaw),
    bz = -Math.cos(yaw);
  const along = bx * ux + bz * uz;
  let px = bx - ux * along,
    py = -uy * along,
    pz = bz - uz * along;
  const n = Math.sqrt(px * px + py * py + pz * pz) || 1;
  px /= n;
  py /= n;
  pz /= n;
  bx = py * uz - pz * uy;
  bz = px * uy - py * ux;
  const by = pz * ux - px * uz;
  e[0] = px;
  e[1] = py;
  e[2] = pz;
  e[3] = 0;
  e[4] = ux;
  e[5] = uy;
  e[6] = uz;
  e[7] = 0;
  e[8] = bx;
  e[9] = by;
  e[10] = bz;
  e[11] = 0;
  e[12] = h.x + ux * foot;
  e[13] = h.y + uy * foot;
  e[14] = h.z + uz * foot;
  e[15] = 1;
  return e;
}

/**
 * Computes the column-major 4x4 transform matrix of a standard toppling to the bearer's right and
 * settling along sloped ground as the bearer falls (`fall` in `(0, 1]`).
 *
 * @param {Float32Array|number[]} e Destination 16-element column-major matrix array.
 * @param {{ x: number, y: number, z: number }} h Upright bearer grip position (`holdAt`).
 * @param {{ dir: number, mounted?: boolean }} g Bearer crowd figure record.
 * @param {(x: number, z: number) => number} groundAt Ground height sampler in metres.
 * @param {number} fall Fall progress in `[0, 1]`.
 * @param {object} [options]
 * @param {{ h: number }} [options.carried] Carried standard dimensions (`h` pole height above foot).
 * @param {number} [options.below=0.3] Pole length below standard foot (metres).
 * @param {number} [options.gripUp=1.0] Distance from pole butt to fist while held (metres).
 * @param {number} [options.clear=0.02] Ground clearance of butt while held on foot (metres).
 * @param {number} [options.laidFlat=0.3] Residual flag fold scale once lying flat.
 * @returns {Float32Array|number[]} The populated `e` array.
 */
export function poleDroppedMatrix(
  e,
  h,
  g,
  groundAt,
  fall,
  {
    carried = STANDARD_CARRIED,
    below = STANDARD_BELOW,
    gripUp = STANDARD_GRIP_UP,
    clear = STANDARD_CLEAR,
    laidFlat = STANDARD_LAID_FLAT,
  } = {},
) {
  const c = Math.cos(g.dir),
    d = Math.sin(g.dir),
    long = carried.h + below,
    floor = groundAt(h.x, h.z),
    middle = groundAt(h.x + (c * long) / 2, h.z - (d * long) / 2),
    end = groundAt(h.x + c * long, h.z - d * long),
    over = fall * (Math.PI / 2 - Math.atan2(end - floor, long)),
    s = Math.sin(over),
    k = Math.cos(over),
    flat = lerp(1, laidFlat, fall),
    held = g.mounted ? h.y - gripUp : Math.max(floor + clear, h.y - gripUp),
    butt = lerp(held, Math.max(floor, middle - (end - floor) / 2) + BEARER_POLE, fall);
  // Kit +x points behind the bearer, +y along the pole toppling right, and +z flattens as it lands.
  e[0] = -d;
  e[1] = 0;
  e[2] = -c;
  e[3] = 0;
  e[4] = c * s;
  e[5] = k;
  e[6] = -d * s;
  e[7] = 0;
  e[8] = c * k * flat;
  e[9] = -s * flat;
  e[10] = -d * k * flat;
  e[11] = 0;
  e[12] = h.x + e[4] * below;
  e[13] = butt + e[5] * below;
  e[14] = h.z + e[6] * below;
  e[15] = 1;
  return e;
}

/**
 * Creates a carried troop-standards factory bound to a world's house kit, instanced kit meshes,
 * standard prop builder, frame counter, and faction standard colour lookup.
 *
 * @param {object} config
 * @param {() => object} config.kitNew Creates a new house-kit builder container (`createHouseKit`).
 * @param {Function} config.kitAt Places a prop builder into a house-kit container at a local transform.
 * @param {(kit: object, count: number, parent: THREE.Object3D) => THREE.InstancedMesh[]} config.kitInstanced Builds instanced meshes from a kit (`createHouseKitMeshes`).
 * @param {Function} config.propStandard Standard prop geometry builder (`createProps`).
 * @param {() => number} [config.getFrame] Returns the current render frame index for comparing against `held.frame`.
 * @param {(bodyId: string|undefined, troop: object) => [number, number]|null|undefined} [config.standardOf] Resolves `[fieldHex, edgeHex]` for a troop; defaults to `troop.spec.standard`.
 * @param {{ h: number, L: number, hh: number }} [config.carried] Carried standard pole and flag dimensions (metres).
 * @param {number} [config.below=0.3] Pole length below standard foot (metres).
 * @param {number} [config.gripUp=1.0] Distance from pole butt to fist (metres).
 * @param {number} [config.clear=0.02] Ground clearance of butt when held low (metres).
 * @param {number} [config.laidFlat=0.3] Residual flag fold scale when dropped flat.
 * @param {string} [config.meshName='host-standards'] Name assigned to generated standard meshes.
 * @returns {{ makeStandards: (group: THREE.Object3D, troops: object[]) => { draw: (spaceOrGround: object|Function) => void, bearers: object[], meshes: THREE.InstancedMesh[] } }}
 */
export function createTroopStandards({
  kitNew,
  kitAt,
  kitInstanced,
  propStandard,
  getFrame = () => 0,
  standardOf = (_bodyId, troop) => troop?.spec?.standard || null,
  carried = STANDARD_CARRIED,
  below = STANDARD_BELOW,
  gripUp = STANDARD_GRIP_UP,
  clear = STANDARD_CLEAR,
  laidFlat = STANDARD_LAID_FLAT,
  meshName = 'host-standards',
}) {
  const poleOptions = { carried, below, gripUp, clear, laidFlat };

  function makeStandards(group, troops) {
    const kinds = new Map(),
      all = [],
      bearers = [];
    for (const troop of troops) {
      const id = troop.spec.body,
        flag = standardOf(id, troop);
      if (!flag || troop.spec.beast) continue;
      const key = id ?? `${flag[0]}:${flag[1]}`;
      if (!kinds.has(key)) {
        const kit = kitNew(),
          n = id
            ? troops.filter(t => t.spec.body === id).length
            : troops.filter(t => {
                const f = standardOf(t.spec.body, t);
                return !t.spec.beast && f && (t.spec.body ?? `${f[0]}:${f[1]}`) === key;
              }).length;
        kitAt(
          kit,
          0,
          0,
          0,
          0,
          false,
          (B, R) => propStandard(B, R, carried.h, carried.L, carried.hh, C(flag[0]), C(flag[1]), 2 * BEARER_POLE),
          mulberry32(n),
        );
        const meshes = kitInstanced(kit, n, group);
        for (const mesh of meshes) mesh.name = meshName;
        kinds.set(key, meshes);
        all.push(...meshes);
      }
      const wide = troop.spec.wide || Math.ceil(Math.sqrt(troop.spec.n * 2)),
        g = troop.list[Math.min(troop.list.length - 1, (wide - 1) >> 1)];
      g.held = crowdHold();
      bearers.push({ meshes: kinds.get(key), g });
    }
    return {
      bearers,
      meshes: all,
      draw(spaceOrGround) {
        const groundAt = typeof spaceOrGround === 'function' ? spaceOrGround : spaceOrGround.ground;
        const frame = getFrame();
        for (let i = 0; i < all.length; i++) all[i].count = 0;
        for (let b = 0; b < bearers.length; b++) {
          const { meshes, g } = bearers[b],
            h = g.held;
          if (g.home === -1) continue;
          const fall = Math.abs(g.fall || 0);
          if (fall || h.frame !== frame) {
            _place.x = g.ax;
            _place.z = g.az;
            _place.y = groundAt(g.ax, g.az) + g.lift;
            _place.s = g.s;
            _place.ry = g.dir;
            _place.rx = 0;
            holdAt(g, _place, false);
          }
          if (fall) poleDroppedMatrix(_m.elements, h, g, groundAt, fall, poleOptions);
          else poleInFistMatrix(_m.elements, h, g.dir, g.mounted, poleOptions);
          for (let i = 0; i < meshes.length; i++) meshes[i].setMatrixAt(meshes[i].count++, _m);
        }
        for (let i = 0; i < all.length; i++) showInstanced(all[i]);
      },
    };
  }

  return { makeStandards };
}
