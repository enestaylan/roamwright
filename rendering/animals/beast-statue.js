/**
 * Animals cut in stone or cast in bronze: the living kits' bodies in one still pose, without coat or colour of their own.
 *
 * ```js
 * const statue = createBeastStatue({ look: { breed: 'hound' }, bearing: 'sit', height: 3, detail: 0 });
 * scene.add(new THREE.Mesh(statue, new THREE.MeshStandardMaterial({ vertexColors: true })));
 * ```
 *
 * @level whole
 * @need a stone lion or a bronze dog on a plinth
 * @module
 */

import * as THREE from 'three';
import { EYE_TAG } from '../../geometry/animals/animal-skin.js';
import { NO_ANIMAL_OPTIONS, animalNoise } from '../../geometry/animals/animal-options.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { canineRig, canineWork } from '../../geometry/animals/canine-body.js';
import { sstep } from '../../math/numbers/scalar.js';
import { caninePose } from '../../motion/animals/animal-canine-bearing.js';
import { BONE, LEGS, bindRig } from '../../motion/animals/quadruped-rig.js';
import { visitSkinnedVertices } from '../../motion/bodies/skin-vertices.js';
import { atOnce } from '../../runtime/frames/in-steps.js';

// ════════════════════════════════════════════════════════════════════════
//  A beast carved in stone, of any size: the body of the living one (geometry/animals/canine-body.js) without its coat, sat or stood as its bearing holds
//  it, then stiffened: a paw lifted, the head bowed or turned, the jaws parted. The mason's hand is a little off everywhere, so no two are alike;
//  weather has bitten the edges, streaked the flanks and laid dust on what looks up. One plain geometry, still.
// ════════════════════════════════════════════════════════════════════════
const SETTLE = 4, // seconds the living one takes to settle into its bearing
  STEP = 1 / 30,
  TURN = 12, // steps between two yields
  NECK = [0.4, 0.34, 0.26], // how a bow or a turn of the neck is shared among its joints
  // a lifted foreleg, as its joints turn from where they stand: the upper arm forward, the forearm bent under it, the paw hanging
  LIFTED = [-0.25, -1.0, 0.8, 0.6],
  // what is too thin for the weather to bite and leave whole: ears, teeth, toes
  THIN = new Set([BONE.head, BONE.jaw, BONE.lip, BONE.earL, BONE.earR, ...LEGS.map(b => b + 3)]),
  FEEL = 0.02; // how far apart the wear is sampled to find its slope, in withers

// The living one's skin worked over where it stands, before it is bent into its bearing: the weather's bites, and the
// strayings of the hand, which carry a thin ear or a tooth along whole.
function* carve(body, fbm, { amiss, worn, seed }) {
  const { position, normal, skinIndex } = body.attributes,
    at = position.array,
    facing = normal.array,
    shift = seed * 17.3,
    bite = (x, y, z) => sstep(0.58, 0.74, fbm(x * 6 + z * 4 + shift, y * 8 - z * 3, 3, 67)),
    raised = (x, y, z) => -0.02 * worn * bite(x, y, z),
    astray = (x, y, z, c) => (fbm(x * 1.7 + shift + c * 9, y * 1.7 + z * 1.1 - shift, 2, 61 + c) - 0.5) * amiss * 9;
  for (let v = 0; v < position.count; v++) {
    if (v % 800 === 799) yield;
    const i = v * 3,
      [x, y, z] = at.subarray(i, i + 3),
      free = sstep(0, 0.2, y); // the feet stay on the ground
    if (!THIN.has(skinIndex.getX(v))) {
      const n = Array.from(facing.subarray(i, i + 3), c => c / 127),
        out = raised(x, y, z),
        slope = [raised(x + FEEL, y, z), raised(x, y + FEEL, z), raised(x, y, z + FEEL)].map(d => (d - out) / FEEL),
        along = slope[0] * n[0] + slope[1] * n[1] + slope[2] * n[2],
        turned = n.map((c, k) => c - slope[k] + along * c),
        length = Math.hypot(...turned) || 1;
      for (let c = 0; c < 3; c++) {
        at[i + c] += n[c] * out;
        facing[i + c] = Math.round((turned[c] / length) * 127);
      }
    }
    for (let c = 0; c < 3; c++) at[i + c] += astray(x, y, z, c) * free;
  }
}

/**
 * A stone beast, in steps (runtime/frames/in-steps.js), since its body is sculpted.
 * @param {object} options
 * @param {object} options.look The living one's look, as `buildCanine` takes it.
 * @param {string} [options.bearing] The pose it is carved in, one of `caninePose`'s ('sit', 'idle', 'kneel').
 * @param {number} [options.height] From the ground to its highest point, metres.
 * @param {-1|0|1} [options.lifted] The side of a forepaw it holds up, left or right, if any.
 * @param {number} [options.bow] How far the neck is bowed, radians, and `turn`, how far it is turned to its left.
 * @param {number} [options.turn]
 * @param {number} [options.gape] How far the jaws stand open, radians.
 * @param {number} [options.amiss] How far the mason's hand strays, against the beast's height.
 * @param {number} [options.worn] How much the weather has taken: 0 fresh from the chisel, 1 old.
 * @param {number[]} [options.stone] The stone's colour, linear, and `dust`, what lies on it.
 * @param {number[]} [options.dust]
 * @param {number[]} [options.eye] The eyes' colour, linear: a stone of their own set in the head. The stone's when it is left out.
 * @param {number} [options.seed]
 * @param {number} [options.detail] The body's detail: 2 to stand under, 1 across a square, 0 on the skyline.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @returns {Generator<unknown, THREE.BufferGeometry>} Its feet about the origin on y = 0, facing +z.
 */
function* beastStatueWork(
  {
    look,
    bearing = 'sit',
    height = 2,
    lifted = 0,
    bow = 0,
    turn = 0,
    gape = 0,
    amiss = 0.012,
    worn = 0.5,
    stone = [0.2, 0.19, 0.18],
    dust = [0.3, 0.28, 0.25],
    eye = stone,
    seed = 1,
    detail = 2,
  },
  options = NO_ANIMAL_OPTIONS,
) {
  const bare = { ...look, fur: Math.min(0.5, look.fur ?? 0.5), scars: 0, glow: undefined }, // fur too short for locks
    bodies = yield* canineWork(bare, detail, options),
    body = geometryOf(bodies[1]),
    { rig } = canineRig(bare, options),
    mesh = new THREE.SkinnedMesh(body),
    group = new THREE.Group(),
    { fbm } = animalNoise(options);
  bindRig(mesh, rig);
  group.add(mesh);
  const beast = { rig, pose: bearing, seed: 0.41, x: 0, y: 0, z: 0, yaw: 0, group, fixY: 0, cur: null, hs: null };
  let k = 0;
  for (let t = 0; t < SETTLE; t += STEP) {
    caninePose(beast, STEP, t, null);
    if (++k % TURN === 0) yield;
  }
  const bones = rig.bones,
    neck = [BONE.neck, BONE.neck2, BONE.neck3];
  neck.forEach((bone, i) => bones[bone].rotation.set(bones[bone].rotation.x + bow * NECK[i], turn * NECK[i], 0));
  bones[BONE.head].rotation.set(bones[BONE.head].rotation.x, turn * 0.3, 0);
  bones[BONE.jaw].rotation.x += gape;
  if (lifted) LIFTED.forEach((bend, i) => (bones[LEGS[lifted > 0 ? 1 : 0] + i].rotation.x += bend));
  group.updateMatrixWorld(true);
  yield;

  yield* carve(body, fbm, { amiss, worn, seed });
  const { count } = body.attributes.position,
    position = new Float32Array(count * 3),
    normal = new Int8Array(count * 3),
    color = new Uint8Array(count * 3),
    tag = body.attributes.aTag,
    shift = seed * 17.3;
  let top = 0;
  visitSkinnedVertices(mesh, body, (v, x, y, z, nx, ny, nz) => {
    const i = v * 3;
    position[i] = x;
    position[i + 1] = Math.max(0, y);
    position[i + 2] = z;
    normal[i] = nx * 127;
    normal[i + 1] = ny * 127;
    normal[i + 2] = nz * 127;
    if (y > top) top = y;
  });
  yield;
  const scale = height / top;
  for (let v = 0; v < count; v++) {
    if (v % 1500 === 1499) yield;
    const i = v * 3,
      [x, y, z] = position.subarray(i, i + 3),
      up = normal[i + 1] / 127,
      set = Math.abs(tag.getX(v) - EYE_TAG) < 0.2,
      // the grain of the stone, water's dark streaks down the flanks, dust and lichen on what looks up
      grain = 0.86 + 0.28 * fbm(x * 9 + shift, (y + z) * 9, 3, 71),
      streak = 1 - 0.3 * worn * sstep(0.5, 0.72, fbm((x + z) * 8 + shift, y * 0.9, 2, 73)) * (1 - Math.abs(up)),
      lain = worn * 0.75 * sstep(0.35, 0.9, up) * sstep(0.35, 0.6, fbm(x * 4 - shift, z * 4, 3, 79));
    for (let c = 0; c < 3; c++) {
      position[i + c] *= scale;
      color[i + c] = Math.min(255, 255 * (set ? eye[c] : stone[c] * grain * streak * (1 - lain) + dust[c] * lain));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
  if (body.index) geometry.setIndex(body.index);
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * `beastStatueWork` done here and now, where nothing waits for a frame.
 *
 * @param {...any} of What `beastStatueWork` takes.
 * @returns {object} The statue, as `beastStatueWork` ends with.
 */
const createBeastStatue = (...of) => atOnce(beastStatueWork(...of));

export { beastStatueWork, createBeastStatue };
