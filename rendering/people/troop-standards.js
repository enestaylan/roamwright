/**
 * Carried troop standards: instanced pole and flag meshes built per faction/body, tracked into
 * the standard-bearer's posed right fist while standing or riding, and toppled flat onto sloped
 * terrain when the bearer falls.
 *
 * ```js
 * const { kitNew, kitAt } = createHouseKit({ shapes: createUnitShapes() });
 * const standards = createTroopStandards({ kitNew, kitAt, kitInstanced: () => [], propStandard() {}, standardOf: () => [0x6e2824, 0xd4c298] });
 * ```
 *
 * @level place
 * @need flags and standards carried at the head of a marching troop
 * @module
 */

import * as THREE from 'three';
import { BEARER_POLE } from '../../geometry/bodies/figure-bones.js';
import { placement } from '../../geometry/builder/placement.js';
import { C } from '../../geometry/builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { crowdHold, holdAt } from '../../motion/crowds/crowd-hold.js';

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
 * Aligns the pole along the grip axis `(held.ax, held.ay, held.az)` through `(held.x, held.y, held.z)` with its
 * flag trailing behind the bearer's facing `yaw`.
 *
 * @param {Float32Array|number[]} elements Destination 16-element column-major matrix array.
 * @param {{ x: number, y: number, z: number, ax: number, ay: number, az: number, floor: number }} held Bearer hold record.
 * @param {number} yaw Bearer facing angle in radians.
 * @param {boolean} mounted True when the bearer is mounted on a horse (no ground clamp on pole butt).
 * @param {object} [options]
 * @param {number} [options.below=0.3] Pole length below standard foot (metres).
 * @param {number} [options.gripUp=1.0] Distance from pole butt to fist (metres).
 * @param {number} [options.clear=0.02] Minimum clearance above `held.floor` when on foot (metres).
 * @returns {Float32Array|number[]} The populated `elements` array.
 */
export function poleInFistMatrix(
  elements,
  held,
  yaw,
  mounted,
  { below = STANDARD_BELOW, gripUp = STANDARD_GRIP_UP, clear = STANDARD_CLEAR } = {},
) {
  const ux = held.ax,
    uy = held.ay,
    uz = held.az;
  let gripBelow = gripUp;
  if (!mounted && uy > 0.5) gripBelow = Math.min(gripBelow, Math.max(0, (held.y - held.floor - clear) / uy));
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
  elements[0] = px;
  elements[1] = py;
  elements[2] = pz;
  elements[3] = 0;
  elements[4] = ux;
  elements[5] = uy;
  elements[6] = uz;
  elements[7] = 0;
  elements[8] = bx;
  elements[9] = by;
  elements[10] = bz;
  elements[11] = 0;
  elements[12] = held.x + ux * foot;
  elements[13] = held.y + uy * foot;
  elements[14] = held.z + uz * foot;
  elements[15] = 1;
  return elements;
}

/**
 * Computes the column-major 4x4 transform matrix of a standard toppling to the bearer's right and
 * settling along sloped ground as the bearer falls (`fall` in `(0, 1]`).
 *
 * @param {Float32Array|number[]} elements Destination 16-element column-major matrix array.
 * @param {{ x: number, y: number, z: number }} grip Upright bearer grip position (`holdAt`).
 * @param {{ dir: number, mounted?: boolean }} bearer Bearer crowd figure record.
 * @param {(x: number, z: number) => number} groundAt Ground height sampler in metres.
 * @param {number} fall Fall progress in `[0, 1]`.
 * @param {object} [options]
 * @param {{ h: number }} [options.carried] Carried standard dimensions (`h` pole height above foot).
 * @param {number} [options.below=0.3] Pole length below standard foot (metres).
 * @param {number} [options.gripUp=1.0] Distance from pole butt to fist while held (metres).
 * @param {number} [options.clear=0.02] Ground clearance of butt while held on foot (metres).
 * @param {number} [options.laidFlat=0.3] Residual flag fold scale once lying flat.
 * @returns {Float32Array|number[]} The populated `elements` array.
 */
export function poleDroppedMatrix(
  elements,
  grip,
  bearer,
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
  const cosWay = Math.cos(bearer.dir),
    sinWay = Math.sin(bearer.dir),
    long = carried.h + below,
    floor = groundAt(grip.x, grip.z),
    middle = groundAt(grip.x + (cosWay * long) / 2, grip.z - (sinWay * long) / 2),
    end = groundAt(grip.x + cosWay * long, grip.z - sinWay * long),
    over = fall * (Math.PI / 2 - Math.atan2(end - floor, long)),
    sinOver = Math.sin(over),
    k = Math.cos(over),
    flat = lerp(1, laidFlat, fall),
    held = bearer.mounted ? grip.y - gripUp : Math.max(floor + clear, grip.y - gripUp),
    butt = lerp(held, Math.max(floor, middle - (end - floor) / 2) + BEARER_POLE, fall);
  // Kit +x points behind the bearer, +y along the pole toppling right, and +z flattens as it lands.
  elements[0] = -sinWay;
  elements[1] = 0;
  elements[2] = -cosWay;
  elements[3] = 0;
  elements[4] = cosWay * sinOver;
  elements[5] = k;
  elements[6] = -sinWay * sinOver;
  elements[7] = 0;
  elements[8] = cosWay * k * flat;
  elements[9] = -sinOver * flat;
  elements[10] = -sinWay * k * flat;
  elements[11] = 0;
  elements[12] = grip.x + elements[4] * below;
  elements[13] = butt + elements[5] * below;
  elements[14] = grip.z + elements[6] * below;
  elements[15] = 1;
  return elements;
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
 * @returns {{ makeStandards: (group: THREE.Object3D, troops: object[]) => { draw: (space: { ground: Function }) => void, bearers: object[], meshes: THREE.InstancedMesh[] } }}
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
      draw({ ground: groundAt }) {
        const frame = getFrame();
        for (let i = 0; i < all.length; i++) all[i].count = 0;
        for (let b = 0; b < bearers.length; b++) {
          const { meshes, g: bearer } = bearers[b],
            grip = bearer.held;
          if (bearer.home === -1) continue;
          const fall = Math.abs(bearer.fall || 0);
          if (fall || grip.frame !== frame) {
            _place.x = bearer.ax;
            _place.z = bearer.az;
            _place.y = groundAt(bearer.ax, bearer.az) + bearer.lift;
            _place.s = bearer.s;
            _place.ry = bearer.dir;
            _place.rx = 0;
            holdAt(bearer, _place, false);
          }
          if (fall) poleDroppedMatrix(_m.elements, grip, bearer, groundAt, fall, poleOptions);
          else poleInFistMatrix(_m.elements, grip, bearer.dir, bearer.mounted, poleOptions);
          for (let i = 0; i < meshes.length; i++) meshes[i].setMatrixAt(meshes[i].count++, _m);
        }
        for (let i = 0; i < all.length; i++) showInstanced(all[i]);
      },
    };
  }

  return { makeStandards };
}
