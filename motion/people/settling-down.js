/**
 * Sitting down and getting up again: on a seat, on the ground or a step, back on the heels, onto the back, onto the front over hands and knees, against a wall. A body goes from how it
 * stands to how it rests (pastimes.js) and back, its feet staying where they are until its weight is off them.
 *
 * ```js
 * import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
 * import { settlePose, settlesIn, standsBefore } from 'roamwright/motion/people/settling-down.js';
 *
 * const body = bindBody(),
 *   now = { t: 12, own: 0.4, rest: 0, shift: 0 };
 * standsBefore('sit'); // 0.6: where one stands, metres before the seat
 * settlePose(body, 'sit', 0.7 / settlesIn('sit'), now); // 0.7 s into it
 * ```
 *
 * @level part
 * @need people who sit down, lie down and get up again
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { keepPose, mixFrom } from '../bodies/kept-pose.js';
import { solveBipedLeg } from '../walking/biped-leg.js';
import { restPose } from './pastimes.js';

const ON_FEET = new Set(['lean', 'bend']); // at a wall, and over a table
const STANDS = { sit: 0.6, ground: 0.62, fours: -0.5, heels: 0.03 }, // metres before the spot at which one stands who is about to sit there, or behind it who kneels down
  BOWS = { sit: 0.62, ground: 0.95, fours: 0.1, heels: 0.4 }, // radians the trunk goes forward on the way, for the weight to stay over the feet
  TOES = { sit: 0.2, ground: 0.12, fours: 0.24, heels: 0.44 }, // metres, by four, that a foot is lifted at the middle of the way, for its toes point down there
  FEET = 0.4, // the least a foot stands before the spot while one goes down
  _leg = [0, 0],
  made = new WeakMap();

/**
 * How far before the spot of a seat, a step or a lawn one stands to sit down there.
 * @param {string} rest How they come to rest.
 * @returns {number} Metres; less than 0 behind it, where one goes down on hands and knees first.
 */
export const standsBefore = rest => STANDS[firstOf(rest)] ?? 0;

const ITSELF = new Set(['sit', 'heels', ...ON_FEET]);
// By which way of resting one comes to another: onto the back from sitting, onto the front from hands and knees.
const firstOf = name => (ITSELF.has(name) ? name : name === 'prone' ? 'fours' : 'ground');

/**
 * How long it takes to come to rest so, or to get up.
 * @param {string} rest
 * @returns {number} Seconds.
 */
export const settlesIn = rest => (rest === 'sit' ? 1.5 : ON_FEET.has(rest) ? 0.9 : rest === 'ground' || rest === 'heels' ? 2.1 : 4.2);

/**
 * Rests a body that is on its way down to the spot, or up from it: the feet stay where they stand, the trunk goes forward over them and the hips down, and from the
 * ground on into how they lie. The body is posed as it stands when this is asked.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its `root`, `legs` and `chest` are turned; `rig` tells its lengths, and `size` how large it is.
 * @param {string} name How they come to rest.
 * @param {number} settled How far they are, 0 (standing before the spot) to 1.
 * @param {Parameters<typeof restPose>[2]} now As for `restPose`; `perch` metres lower stand the feet, and to a `table` one comes from beside the chair, and not from before it.
 * @returns {void}
 */
export function settlePose(body, name, settled, now) {
  if (settled >= 1) return restPose(body, name, now);
  const first = firstOf(name),
    isMore = first !== name,
    down = isMore ? Math.min(1, settled / 0.62) : settled;
  const stood = keepPose(body),
    { perch = 0, table = false } = now,
    at = table ? 0 : (STANDS[first] ?? 0), // (to a chair at a table one comes from beside it)
    end = stood.bones.length * 3;
  stood.was[end + 1] -= perch;
  stood.was[end + 2] += at;
  restPose(body, first, now);
  if (ON_FEET.has(first)) return mixFrom(stood, body, sstep(0, 1, down));
  const { root, legs, rig, size, chest } = body,
    share = sstep(0, 1, down),
    leans = root.rotation.x;
  // where each foot comes to stand; from there on the legs go on into how they rest (one over the other, tucked under), the thigh first
  const ends = endsOf(body),
    kneels = first === 'fours',
    lies = kneels ? sstep(0.55, 1, down) : sstep(0.6, 1, down),
    sinks = kneels ? lies : sstep(0.66, 1, down);
  legs.forEach(({ thigh, shin, foot }, i) => {
    const { turns } = ends[i];
    ends[i].ankle = ankleOf(body, i);
    [turns[0], turns[1], turns[2], turns[3], turns[4]] = [
      thigh.rotation.x,
      thigh.rotation.y,
      thigh.rotation.z,
      shin.rotation.x,
      foot.rotation.x,
    ];
  });
  mixFrom(stood, body, share);
  const bow = BOWS[first] * Math.sin(Math.PI * down) ** 1.3;
  // the trunk bows from the hips, which stay where they are: the root turns about the ground
  const tips = root.rotation.x,
    high = rig.hipHeight;
  root.rotation.x += bow;
  root.position.y += high * (Math.cos(tips) - Math.cos(tips + bow));
  root.position.z += high * (Math.sin(tips) - Math.sin(tips + bow));
  chest.rotation.x += bow * 0.15;
  body.head.rotation.x -= bow * 0.5;
  // the arms go forward for balance, and keep clear of the ground
  for (const { upper, fore } of body.arms) {
    upper.rotation.x -= bow * 0.75;
    fore.rotation.x -= bow * 0.45;
  }
  legs.forEach(({ side, thigh, shin, foot }, i) => {
    const lean = root.rotation.x,
      hipY = root.position.y + high * Math.cos(lean),
      hipZ = root.position.z + high * Math.sin(lean),
      { ankle, turns } = ends[i],
      footZ = lerp(at + 0.02, first === 'heels' ? ankle : Math.max(ankle, FEET), share);
    solveBipedLeg(_leg, rig, footZ - hipZ - side * 0.02 * size, rig.ankleHeight - perch - hipY);
    thigh.rotation.set(lerp(_leg[0] - lean, turns[0] + leans - lean, lies), turns[1] * lies, turns[2] * lies);
    shin.rotation.x = lerp(_leg[1], turns[3], sinks);
    foot.rotation.x = lerp(-_leg[0] - _leg[1], turns[4], sinks);
  });
  if (!isMore || settled <= 0.62) return keepAbove(body, perch, lies, TOES[first]);
  const sat = keepPose(body);
  restPose(body, name, now);
  mixFrom(sat, body, sstep(0.62, 1, settled));
  keepAbove(body, perch, 1 - sstep(0.62, 1, settled), TOES[first]);
}
// Two ways of having the legs, mixed, may take a foot through the ground: it is lifted over it, at the hip and at the knee.
function keepAbove({ root, legs, rig }, perch, lies, toes) {
  if (lies <= 0) return;
  const [cosLean, sinLean] = [Math.cos(root.rotation.x), Math.sin(root.rotation.x)],
    hipY = root.position.y + rig.hipHeight * cosLean,
    floor = rig.ankleHeight - perch + toes * lies * (1 - lies);
  for (const { thigh, shin } of legs)
    for (let round = 0; round < 3; round++) {
      const { x, y, z } = thigh.rotation,
        [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)],
        [cb, sb] = [Math.cos(shin.rotation.x), Math.sin(shin.rotation.x)],
        // the bones' own ways down, up and ahead of the trunk
        [thighY, thighZ] = [sx * sy * sz - cx * cz, -(sx * cz + cx * sy * sz)],
        [shinY, shinZ] = [cb * thighY + sb * sx * cy, cb * thighZ - sb * cx * cy],
        overThigh = rig.thigh * (thighY * sinLean + thighZ * cosLean),
        overShin = rig.shin * (shinY * sinLean + shinZ * cosLean),
        short = floor - hipY - rig.thigh * (thighY * cosLean - thighZ * sinLean) - rig.shin * (shinY * cosLean - shinZ * sinLean);
      if (short <= 0) break;
      // each joint by as much as it lifts
      const whole = overThigh + overShin,
        by = short / (whole * whole + overShin * overShin + 0.01);
      thigh.rotation.x -= by * whole;
      shin.rotation.x = Math.max(0, shin.rotation.x - by * overShin);
    }
}
// Where each leg of a body ends on its way down: its ankle before the spot, and its turns.
function endsOf(body) {
  let ends = made.get(body);
  if (!ends) made.set(body, (ends = body.legs.map(() => ({ ankle: 0, turns: [0, 0, 0, 0, 0] }))));
  return ends;
}
// how far before the spot the ankle of a leg stands in the pose the body has
function ankleOf({ root, legs, rig }, i) {
  const { thigh, shin } = legs[i],
    lean = root.rotation.x,
    a = lean + thigh.rotation.x;
  return root.position.z + rig.hipHeight * Math.sin(lean) - rig.thigh * Math.sin(a) - rig.shin * Math.sin(a + shin.rotation.x);
}
