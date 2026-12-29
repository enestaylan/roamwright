/**
 * The way of a beast that turns as it walks: no four-legged animal spins on the spot, so its round of halts (motion/crowds/crowd-routine.js), laid
 * out as straight legs, is walked in curves. Each leg leaves its halt the way the beast stands there, bends round to the next, runs straight,
 * and bends into the way it will stand: the shortest such line of two arcs and a straight between them. Worker-safe.
 *
 * ```js
 * const curve = curveBetween(12, 4, 0, 1.2, 3); // to a place 12 m aside, there facing 1.2, no tighter than 3 m
 * const at = { x: 0, z: 0, yaw: 0 };
 * alongCurve(curve, 5, at); // five metres on
 * ```
 *
 * @level part
 * @need a horse or an ox that walks round a bend and does not spin on the spot
 * @module
 */
import { wrapRadians } from '../../math/numbers/periodic.js';
import { TAU } from '../../math/numbers/scalar.js';

const TOUCHING = 1e-6, // seconds: two legs nearer than this in time have no halt between them
  SHORT = 0.8, // the radius of a turn against the length of a leg too short for the beast's own
  ROUNDABOUT = [1.45, 0.35], // a curved leg is no longer than this against the straight one, and so many metres more:
  TIGHTER = 0.7, // else its turns are drawn tighter by this,
  TRIES = 5, // so many times
  ABOUT = 3.6, // the most it turns on one leg, radians: about, and no more
  NEAR = 0.45, // a leg this short against that radius is a step or two,
  LITTLE = 1.1, // for which it turns no more than this
  ROUND = 1, // metres a second along the tightest turn it walks: about so fast a beast comes round, a great one slowly, a dog at once
  STANDS = 1.5, // seconds a halt keeps at the least of those a longer way takes from it
  ROUNDS = 2; // times about the round: how it leaves a halt is known only once it has come there

const forward = turn => ((turn % TAU) + TAU) % TAU;

/**
 * @typedef {object} CurvedLeg
 * @property {number} from The heading it sets out in, radians (0 along +z, growing towards +x).
 * @property {number} radius Metres.
 * @property {number} first The angle of the first arc, below 0 the other way; then
 * @property {number} straight the metres straight on, and
 * @property {number} last the angle of the second arc.
 * @property {number} length Metres in all.
 * @property {number} [aside] Where it steps instead, radians, facing as it does: a leg too short to turn on.
 */

/**
 * The shortest curve that leaves one place in one heading and comes to another, in a heading of its own if one is wanted.
 * @param {number} dx Metres to the other place.
 * @param {number} dz
 * @param {number} from Radians.
 * @param {number | null} to Radians; null for whichever it comes there in.
 * @param {number} radius Metres.
 * @returns {CurvedLeg}
 */
export function curveBetween(dx, dz, from, to, radius) {
  let best = null;
  const take = (first, straight, last) => {
    const length = radius * (Math.abs(first) + Math.abs(last)) + straight;
    if (!best || length < best.length) best = { from, radius, first, straight, last, length };
  };
  for (const side of [1, -1]) {
    // the middle of the first circle, on the side it turns to
    const midX = side * radius * Math.cos(from),
      midZ = -side * radius * Math.sin(from);
    if (to === null) {
      const x = dx - midX,
        z = dz - midZ,
        far = Math.hypot(x, z);
      if (far < radius) continue;
      const straight = Math.sqrt(far * far - radius * radius),
        heading = Math.atan2(x, z) + side * Math.atan2(radius, straight);
      take(side * forward(side * (heading - from)), straight, 0);
      continue;
    }
    for (const other of [1, -1]) {
      const x = dx + other * radius * Math.cos(to) - midX, // to the middle of the last circle from that of the first
        z = dz - other * radius * Math.sin(to) - midZ,
        far = Math.hypot(x, z);
      let straight = far,
        heading = Math.atan2(x, z);
      if (side !== other) {
        if (far < 2 * radius) continue;
        straight = Math.sqrt(far * far - 4 * radius * radius);
        heading += side * Math.atan2(2 * radius, straight);
      }
      take(side * forward(side * (heading - from)), straight, other * forward(other * (to - heading)));
    }
  }
  return best;
}

/**
 * Where on a curved leg a beast is.
 * @param {CurvedLeg} curve
 * @param {number} gone Metres along it.
 * @param {{ x: number, z: number, yaw: number }} at Filled: its place from the leg's start, and its heading.
 */
export function alongCurve(curve, gone, at) {
  const { from, radius, first, straight, last } = curve,
    middle = from + first,
    way = curve.aside ?? middle,
    one = radius * Math.abs(first),
    turned = Math.min(gone, one) / radius,
    side = first < 0 ? -1 : 1,
    on = Math.min(Math.max(0, gone - one), straight),
    rest = Math.min(Math.max(0, gone - one - straight) / radius, Math.abs(last)),
    other = last < 0 ? -1 : 1,
    yaw = from + side * turned,
    end = middle + other * rest;
  at.x = side * radius * (Math.cos(from) - Math.cos(yaw)) + on * Math.sin(way);
  at.z = side * radius * (Math.sin(yaw) - Math.sin(from)) + on * Math.cos(way);
  if (rest > 0) {
    at.x += other * radius * (Math.cos(middle) - Math.cos(end));
    at.z += other * radius * (Math.sin(end) - Math.sin(middle));
  }
  at.yaw = rest > 0 ? end : yaw;
}

// The seconds a curved leg takes at the pace its straight one had, and slower in turns too tight for that.
function timeOf({ curve, len, tw }, most) {
  const pace = len / tw,
    turn = Math.max(curve.radius / pace, 1 / most); // seconds for each radian
  return turnOf(curve) * turn + curve.straight / pace;
}

// The heading at the end of a curved leg.
const endOf = curve => curve.from + curve.first + curve.last;

const turnOf = curve => Math.abs(curve.first) + Math.abs(curve.last);

function curveOf(leg, from, to, radius) {
  const most = ROUNDABOUT[0] * leg.len + ROUNDABOUT[1],
    fits = curve => curve && curve.length <= most && turnOf(curve) <= (leg.len < NEAR * radius ? LITTLE : ABOUT);
  let turn = Math.min(radius, SHORT * leg.len);
  for (let i = 0; i < TRIES; i++, turn *= TIGHTER) {
    const curve = curveBetween(leg.dx, leg.dz, from, to, turn);
    if (fits(curve)) return curve;
    // where there is no room to come round to how it should stand, it stands as it comes
    const free = curveBetween(leg.dx, leg.dz, from, null, turn);
    if (fits(free)) return free;
  }
  // and where there is none to turn at all it steps there aside or back, facing as it did
  return { from, radius: 1, first: 0, straight: leg.len, last: 0, length: leg.len, aside: leg.dir };
}

/**
 * How fast a beast turns at the most: the greater, the slower.
 * @param {number} radius Metres: the tightest its kind turns where it has room.
 * @returns {number} Radians a second.
 */
export const turnsAtMost = radius => ROUND / radius;

/**
 * Bends the legs of a beast's round into curves, once: each keeps its start and its end, takes what more time it needs from the halt after it,
 * and has its `curve`.
 * @param {{ legs?: object[], T: number, curved?: boolean }} walker Changed in place.
 * @param {number} radius Metres: the tightest its kind turns where it has room.
 */
export function curveWay(walker, radius) {
  const legs = walker.legs?.filter(leg => leg.len > 1e-3);
  if (walker.curved || !legs?.length) return;
  walker.curved = true;
  const all = walker.legs,
    after = all.map((leg, i) => (i + 1 < all.length ? all[i + 1].t0 : walker.T) - leg.t0 - leg.tw);
  let heading = legs.at(-1).yaw ?? legs.at(-1).dir;
  for (let round = 0; round < ROUNDS; round++)
    legs.forEach((leg, i) => {
      const next = legs[(i + 1) % legs.length],
        stops = after[all.indexOf(leg)] >= TOUCHING,
        // past a corner it goes on: half round to the next way as it passes
        to = stops ? (leg.yaw ?? null) : leg.dir + wrapRadians(next.dir - leg.dir) / 2;
      leg.curve = curveOf(leg, heading, to, radius);
      heading = endOf(leg.curve);
    });
  // the time the longer way takes comes from the halt at the end of a run of legs, as far as that has it; the legs before it begin the later
  for (let first = 0, i = 0; i < all.length; i++) {
    if (after[i] < TOUCHING && i < all.length - 1) continue;
    const run = all.slice(first, i + 1),
      longer = run.map(leg => (leg.curve ? Math.max(0, timeOf(leg, turnsAtMost(radius)) - leg.tw) : 0)),
      wants = longer.reduce((sum, more) => sum + more, 0),
      has = wants > 0 ? Math.min(1, Math.max(0, after[i] - STANDS) / wants) : 0;
    let late = 0;
    run.forEach((leg, j) => {
      leg.t0 += late;
      leg.tw += longer[j] * has;
      late += longer[j] * has;
      if (leg.curve) leg.len = leg.curve.length;
    });
    first = i + 1;
  }
}
