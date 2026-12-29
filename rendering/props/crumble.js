/**
 * A column (or any upright round shaft) that crumbles where it stands: its stone turns to chunks that let go from the top
 * down, fall under their weight, tumbling and wearing away to dust as they go, and settle in a low heap round its foot. One
 * instanced mesh, built once; the frame's update writes the chunks' matrices and allocates nothing.
 *
 * ```js
 * const column = createCrumble({ radius: 0.6, height: 7, material });
 * scene.add(column.mesh);
 * column.start();
 * column.update(dt); // each frame, until it lies there
 * ```
 *
 * @level part
 * @need a column that crumbles to rubble where it stands
 * @module
 */
import * as THREE from 'three';
import { gravelStone } from '../../geometry/stones/stones.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';

/**
 * Defaults for `createCrumble`: chunks (`pieces`) on the shaft's surface, each `size` metres across (varied by half); the
 * seconds the shaft `holds`, gone porous, before its first chunk falls, and the seconds over which the rest let go, the top
 * first (`spread`); `gravity` (m/s²); how far each chunk drifts outward as it falls (`drift`, m/s at most); the share of a
 * chunk left when it lands (`keep`: the rest is dust, and a chunk with less than `rubble` of the draw left lands as dust
 * and is gone); and how far round the foot the heap spreads (`heap`, in radii).
 */
const CRUMBLE = { pieces: 220, size: 0.26, hold: 0.25, spread: 0.9, gravity: 9.8, drift: 0.8, keep: 0.45, rubble: 0.55, heap: 2.4 };
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _axis = new THREE.Vector3();

/**
 * Creates a crumbling shaft of `radius` and `height` metres standing on y = 0 of its mesh (place and add `mesh` as any
 * other). Before `start()` and after `reset()` the chunks are hidden (the shaft itself is the caller's to hide as it goes:
 * `holding()` is true while it should still stand).
 * @param {object} options
 * @param {number} options.radius - The shaft's radius, metres.
 * @param {number} options.height - The shaft's height, metres.
 * @param {THREE.Material} options.material - What the chunks are drawn with: per-chunk colour is set as instance colour, over the
 *   chunk's own greys (so a material that reads vertex colours draws them too).
 * @param {number[]} [options.colours=[0xcfc6b5]] - Colours drawn at random for the chunks.
 * @param {number} [options.seed=1] - Seed of the chunks' sizes, places and falls.
 * @param {Partial<typeof CRUMBLE>} [options.look] - Overrides of CRUMBLE.
 * @returns {{ mesh: THREE.InstancedMesh, start: () => void, reset: () => void, update: (dt: number) => boolean,
 *   holding: () => boolean, duration: number }} The chunks; `update` returns whether anything still moves.
 */
function createCrumble({ radius, height, material, colours = [0xcfc6b5], seed = 1, look = {} }) {
  const settings = { ...CRUMBLE, ...look },
    n = settings.pieces,
    rand = mulberry32(seed),
    geometry = gravelStone('broken', { seed, family: 1 }),
    mesh = new THREE.InstancedMesh(geometry, material, n),
    // per chunk: where it stands (x, y, z), its size, when it lets go, its drift (x, z), the turn axis (x, y, z), the turn
    // rate, the share of it left when it lands, and where it lands (x, z)
    at = new Float32Array(n * 3),
    size = new Float32Array(n),
    goes = new Float32Array(n),
    drift = new Float32Array(n * 2),
    axis = new Float32Array(n * 3),
    spin = new Float32Array(n),
    left = new Float32Array(n),
    colour = new THREE.Color();
  let longest = 0;
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2,
      ring = radius * (0.72 + 0.28 * rand()),
      y = height * ((i + rand()) / n),
      out = settings.drift * (0.3 + 0.7 * rand());
    at[i * 3] = Math.cos(a) * ring;
    at[i * 3 + 1] = y;
    at[i * 3 + 2] = Math.sin(a) * ring;
    size[i] = settings.size * (0.5 + rand());
    goes[i] = settings.hold + settings.spread * (1 - y / height) * (0.7 + 0.3 * rand());
    drift[i * 2] = Math.cos(a) * out;
    drift[i * 2 + 1] = Math.sin(a) * out;
    _axis.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    axis[i * 3] = _axis.x;
    axis[i * 3 + 1] = _axis.y;
    axis[i * 3 + 2] = _axis.z;
    spin[i] = 2 + 5 * rand();
    left[i] = rand() < settings.rubble ? settings.keep * (0.5 + rand()) : 0;
    longest = Math.max(longest, goes[i] + Math.sqrt((2 * y) / settings.gravity));
    mesh.setColorAt(i, colour.setHex(colours[Math.floor(rand() * colours.length)]));
  }
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false; // the chunks fall out of the shaft's bounds
  mesh.visible = false;
  let t = -1;

  // A chunk at time `s` after the start: standing until it goes, then falling, turning and wearing away, then lying in the heap.
  function place(i, s) {
    const y0 = at[i * 3 + 1],
      since = Math.max(0, s - goes[i]),
      fallFor = Math.sqrt((2 * y0) / settings.gravity),
      falling = Math.min(since, fallFor),
      down = sstep(0, fallFor, falling),
      k = size[i] * (1 - (1 - left[i]) * down) * (since > fallFor && !left[i] ? 0 : 1);
    _p.set(at[i * 3] + drift[i * 2] * falling, y0 - 0.5 * settings.gravity * falling * falling, at[i * 3 + 2] + drift[i * 2 + 1] * falling);
    if (since >= fallFor) {
      // landed: spread out over the floor round the foot, within the heap's reach
      const reach = Math.hypot(_p.x, _p.z),
        most = radius * settings.heap;
      if (reach > most) _p.multiplyScalar(most / reach);
      _p.y = k * 0.3;
    }
    _q.setFromAxisAngle(_axis.set(axis[i * 3], axis[i * 3 + 1], axis[i * 3 + 2]), spin[i] * falling);
    _s.set(k, k * 0.8, k);
    mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
  }

  function write() {
    for (let i = 0; i < n; i++) place(i, Math.max(0, t));
    mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    mesh,
    duration: longest,
    /** Starts the crumble: the chunks stand where the shaft is, and begin to go once it has held. */
    start() {
      t = 0;
      mesh.visible = true;
      write();
    },
    /** Hides the chunks: the shaft stands whole again. */
    reset() {
      t = -1;
      mesh.visible = false;
    },
    /** Whether the shaft should still be drawn whole (the crumble has not started, or the stone is only going porous). */
    holding: () => t < settings.hold * 0.6,
    update(dt) {
      if (t < 0 || t > longest + 0.1) return false;
      t = clamp(t + dt, 0, longest + 0.2);
      write();
      return true;
    },
  };
}

export { CRUMBLE, createCrumble };
