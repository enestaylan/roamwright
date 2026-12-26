/**
 * How a wing of skin lies when it is shut. It is sculpted spread, so its folded shape is a turn for every bone of it: found once, from the way each length
 * goes when spread and the way it goes shut.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { wingBones } from '../../geometry/animals/limbed-wing.js';

// The way each length of a folded wing goes, its own side to +x, and the way its upper face looks.
const FOLDED = {
  arm: [
    [0.22, 0.1, -1],
    [0.95, 0.3, 0.1],
  ],
  fore: [
    [0.08, -0.34, 1],
    [1, 0.05, -0.05],
  ],
  hand: [
    [-0.02, -0.2, -1],
    [1, 0.1, 0],
  ],
  wing1: [
    [-0.05, -0.3, -1],
    [1, 0.1, 0],
  ],
  wing2: [
    [-0.05, -0.22, -1],
    [1, 0.1, 0],
  ],
  wing3: [
    [-0.05, -0.14, -1],
    [1, 0.1, 0],
  ],
  wing4: [
    [-0.05, -0.05, -1],
    [1, 0.1, 0],
  ],
};

const FINGERS = ['wing1', 'wing2', 'wing3', 'wing4'];

// How each length lies, for a wing of any count of fingers: those between the first and the last lie between them.
function liesOf(folded, count) {
  const all = { ...FOLDED, ...folded },
    lies = { arm: all.arm, fore: all.fore, hand: all.hand };
  for (let i = 0; i < count; i++) {
    const at = (i / Math.max(1, count - 1)) * (FINGERS.length - 1),
      from = Math.min(FINGERS.length - 2, Math.floor(at)),
      share = at - from,
      [one, two] = [all[FINGERS[from]], all[FINGERS[from + 1]]];
    lies['wing' + (i + 1)] = folded?.['wing' + (i + 1)] ?? one.map((way, w) => way.map((v, c) => v + (two[w][c] - v) * share));
  }
  lies.grip = lies['wing' + count]; // the sheet to the flank goes with the last finger
  return lies;
}

// The turn that takes a length lying along `from`, its upper face to `up`, to lie along `to` with that face to `out`.
function turnOf(from, up, to, out) {
  const frame = (a, b) => {
    const x = new THREE.Vector3(...a).normalize(),
      z = new THREE.Vector3().crossVectors(x, new THREE.Vector3(...b)).normalize();
    return new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z);
  };
  return new THREE.Quaternion().setFromRotationMatrix(frame(to, out).multiply(frame(from, up).transpose()));
}

/**
 * The turns of a wing's bones, spread and shut, for motion/animals/wing-beat.js.
 *
 * @param {object} options
 * @param {Object<string, [number[], string | null]>} options.joints The skeleton: where each bone begins, in metres, by its name with `L` or `R` after it.
 * @param {number[][]} options.tips Where its fingers end on the right, [across, up, along] in hip heights.
 * @param {number} options.hip The height of the hip, metres.
 * @param {Object<string, string>} [options.named] What the bones `arm`, `fore`, `hand`, `grip` and the fingers, `wing1` and on, are called on this
 *   skeleton, without their side.
 * @param {Object<string, [number[], number[]]>} [options.folded] For any of `arm`, `fore`, `hand` and `wing1` to `wing4` that lies otherwise than a perched
 *   reptile's: the way it goes when shut and the way its upper face looks, for the right wing.
 * @param {number} [options.gather=0.16] How much of the sheet to the flank is left to see when it is shut, as `setWing` of motion/animals/wing-beat.js has it.
 * @returns {Object<string, { open: number[], closed: number[] }>} Each bone's own turn, a quaternion, by its name on the skeleton.
 */
export function wingFolds({ joints, tips, hip, named = {}, folded, gather = 0.16 }) {
  const folds = {},
    lies = liesOf(folded, tips.length),
    last = tips.length - 1;
  for (const suffix of ['L', 'R']) {
    const sign = suffix === 'L' ? -1 : 1,
      called = name => (named[name] ?? name) + suffix,
      at = name => joints[called(name)][0],
      mirror = v => [v[0] * sign, v[1], v[2]],
      tip = i => mirror(tips[i]).map(v => v * hip),
      way = (a, b) => b.map((v, i) => v - a[i]),
      open = {
        arm: way(at('arm'), at('fore')),
        fore: way(at('fore'), at('hand')),
        hand: way(at('hand'), tip(last)),
        // the sheet draws in across the body, and the line it hangs from with it: that drawn-in line is laid along the shut finger, or the sheet stands up off it as a board
        grip: way(at('hand'), tip(last)).map((v, axis) => (axis ? v : v * gather)),
        ...Object.fromEntries(tips.map((_, i) => ['wing' + (i + 1), way(at('hand'), tip(i))])),
      },
      world = {};
    for (const [name, [to, out]] of Object.entries(lies)) {
      const parent = name === 'arm' ? null : ({ fore: 'arm', hand: 'fore' }[name] ?? 'hand');
      world[name] = turnOf(open[name], [0, 1, 0], mirror(to), mirror(out));
      const own = parent ? world[parent].clone().invert().multiply(world[name]) : world[name];
      folds[called(name)] = { open: [0, 0, 0, 1], closed: own.toArray() };
    }
  }
  return folds;
}

/**
 * The turns of every wing of a limbed beast, for `bindLimbed`: without them its wings stay as they were sculpted, spread.
 *
 * @param {import('../../geometry/animals/limbed-landmarks.js').LimbedBuild} build The beast as numbers.
 * @param {Object<string, [number[], string | null]>} joints Its skeleton (`limbedJoints`).
 * @param {import('../../motion/animals/limbed-pose.js').LimbedManner} manner How it moves: `wing.gather` is read.
 * @returns {Object<string, { open: number[], closed: number[] }> | null} As `wingFolds` gives them, of all its pairs; null for a beast without wings.
 */
export function limbedFolds({ wings, hip }, joints, manner) {
  if (!wings?.length) return null;
  const gather = manner?.wing?.gather;
  return Object.assign(
    {},
    ...wings.map((wing, pair) => wingFolds({ joints, tips: wing.tips, hip, named: wingBones(wing, pair), folded: wing.folded, gather })),
  );
}
