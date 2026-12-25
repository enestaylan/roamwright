/**
 * A hand of any skeleton brought to a place (geometry/bodies/skeleton.js): the elbow falls out and down as an arm's does, the palm comes to the place
 * and not the wrist, and a place too far or too low has the back and the knees go with it. Numbers only, and nothing new made in a frame. A near
 * figure's hand, on bones of three.js in the world, is `createArmReach` (figure-reach.js).
 *
 * ```js
 * import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
 * import { leanFor, reachTo } from 'roamwright/motion/walking/body-reach.js';
 *
 * const body = bindBody(skeletonOf({ high: 1.9 })),
 *   cup = [0.25, 0.9, 0.5]; // metres from where it stands
 * body.chest.rotation.x += leanFor(body, body.right, cup);
 * reachTo(body, body.right, cup);
 * ```
 *
 * @level part
 * @need to bring the hand of my own skeleton to a place
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const STRAIGHTEST = 0.985, // the share of its length an arm goes to: an elbow is never quite straight
  ELBOW = [0.45, -1, -0.55], // where an elbow falls to: outward, down and back
  LEANS = 0.62, // radians the back goes with a hand, at most
  LOW = [0.95, 0.35]; // shares of the hips' height: a place lower than the first has the knees bend, and at the second they bend all they do

const _to = [0, 0, 0],
  _ahead = [0, 0, 0],
  _along = [0, 0, 0],
  _out = [0, 0, 0],
  _x = [0, 0, 0],
  _y = [0, 0, 0],
  _z = [0, 0, 0];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function scaled(v, k) {
  v[0] *= k;
  v[1] *= k;
  v[2] *= k;
}
// v without its part along the unit vector `n`, one long.
function square(v, n) {
  const along = dot(v, n);
  for (let i = 0; i < 3; i++) v[i] -= along * n[i];
  scaled(v, 1 / Math.max(1e-6, Math.sqrt(dot(v, v))));
}
// A place told on a bone's parent told on the bone itself, whose turns are x, then y, then z.
function onto(v, { x, y, z }) {
  const sx = Math.sin(x),
    cx = Math.cos(x),
    sy = Math.sin(y),
    cy = Math.cos(y),
    sz = Math.sin(z),
    cz = Math.cos(z),
    b = cx * v[1] + sx * v[2],
    c = cx * v[2] - sx * v[1],
    a = cy * v[0] - sy * c;
  v[2] = sy * v[0] + cy * c;
  v[0] = cz * a + sz * b;
  v[1] = cz * b - sz * a;
}

/**
 * How far the knees bend for a hand to come to a height.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Only the height of its hips is read (`rig`).
 * @param {number[]} to The place, as {@link reachTo} takes it.
 * @returns {number} Metres the hips go down.
 */
export const stoopFor = ({ rig: { hipHeight } }, to) => 0.42 * hipHeight * sstep(LOW[0], LOW[1], to[1] / hipHeight);

/**
 * How far the back goes with a hand, for a place out of its reach or low down.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {import('../../geometry/bodies/skeleton.js').BodyArm} arm Where it hangs (`at`) and how long it is (`long`).
 * @param {number[]} to
 * @returns {number} Radians forward.
 */
export function leanFor(body, { at, long }, to) {
  const x = to[0] - at[0],
    y = to[1] + stoopFor(body, to) - at[1],
    far = Math.sqrt(x * x + y * y + to[2] * to[2]) / (long[0] + long[1] + long[2]);
  return to[2] <= 0 ? 0 : LEANS * clamp((far - 0.8) * 1.3, 0, 1) * sstep(0, 0.2 * body.size, to[2]);
}

/**
 * Brings one hand to a place, laid over the pose the body is in.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Posed: its root and chest stand as they will. Read are `root`, `chest` and `chestAt`.
 * @param {import('../../geometry/bodies/skeleton.js').BodyArm} arm One of its arms: `upper`, `fore` and `hand` are turned, by its `side`, its lengths (`long`) and where it hangs (`at`).
 * @param {number[]} to Where the middle of the palm comes to, [x, y, z] metres from where the figure stands on the ground, as it faces.
 * @param {number} [share=1] How far it has come there from where the pose has it.
 */
export function reachTo({ root, chest, chestAt }, { side, upper, fore, hand, long, at }, to, share = 1) {
  if (share <= 0) return;
  // the place as the shoulder has it
  _to[0] = to[0] - root.position.x;
  _to[1] = to[1] - root.position.y;
  _to[2] = to[2] - root.position.z;
  onto(_to, root.rotation);
  _to[1] -= chestAt;
  onto(_to, chest.rotation);
  _to[0] -= at[0];
  _to[1] -= at[1] - chestAt;
  _to[2] -= at[2];
  const above = long[0],
    below = long[1] + long[2], // the hand lies straight on from the forearm
    straight = Math.max(1e-6, Math.sqrt(dot(_to, _to))),
    reach = clamp(straight, 0.32 * (above + below), STRAIGHTEST * (above + below));
  for (let i = 0; i < 3; i++) _ahead[i] = _to[i] / straight;
  // the elbow stands off the straight line, on the side it falls to
  for (let i = 0; i < 3; i++) _out[i] = ELBOW[i] * (i ? 1 : side);
  square(_out, _ahead);
  const near = (above * above + reach * reach - below * below) / (2 * reach),
    off = Math.sqrt(Math.max(0, above * above - near * near));
  for (let i = 0; i < 3; i++) {
    _along[i] = (_ahead[i] * near + _out[i] * off) / above; // the upper arm's way
    _z[i] = (_ahead[i] * (reach - near) - _out[i] * off) / below; // the forearm's, which bends forward in the upper arm's own frame
    _y[i] = -_along[i];
  }
  const bend = Math.acos(clamp(dot(_z, _along), -1, 1));
  square(_z, _y);
  _x[0] = _y[1] * _z[2] - _y[2] * _z[1];
  _x[1] = _y[2] * _z[0] - _y[0] * _z[2];
  _x[2] = _y[0] * _z[1] - _y[1] * _z[0];
  const turn = upper.rotation;
  turn.set(
    lerp(turn.x, nearest(Math.atan2(-_z[1], _z[2]), turn.x), share),
    lerp(turn.y, Math.asin(clamp(_z[0], -1, 1)), share),
    lerp(turn.z, nearest(Math.atan2(-_y[0], _x[0]), turn.z), share),
  );
  fore.rotation.set(lerp(fore.rotation.x, -bend, share), lerp(fore.rotation.y, 0, share), 0);
  hand.rotation.set(lerp(hand.rotation.x, 0, share), lerp(hand.rotation.y, 0, share), lerp(hand.rotation.z, 0, share));
}
const nearest = (angle, to) => angle - 2 * Math.PI * Math.round((angle - to) / (2 * Math.PI));
