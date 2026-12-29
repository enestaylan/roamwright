/**
 * The feet of one beast of a herd, each by itself (rendering/animals/crowd-herd.js draws them): a foot on the ground stays where it was set down in the
 * world, whatever the body does over it; it is lifted in its turn by the gait, or when it is left behind, and set down where the body will next
 * need it. So a beast sets off, stops, turns and moves on over its grass by steps. Every foot is told as a place in its kind's cast stride,
 * how much of that stride's pose its leg takes, and what is left between that pose's foot and the real one. Allocates nothing; worker-safe.
 *
 * ```js
 * const feet = herdFeet(); // kept by each beast
 * ```
 *
 * @level part
 * @need a herd whose hoofs do not slide over the ground
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { footOnward } from '../bodies/foot-swing.js';
import { GRAVITY } from '../physics/free-fall.js';

const SLOWEST = 0.86, // the share of a stride a foot is down as its beast barely goes
  SHORTEST = 0.3, // of its full stride, the least by which the ground it covers is reckoned
  READY = 0.1, // how far past the middle of its way, against that way, a foot has to be to be lifted in its turn,
  LEFT = 0.06, // and how far past the end of it, in leg lengths, before its turn
  ASIDE = 0.45, // and how far off its place at all
  SETTLES = 0.05, // how far off its place a standing beast leaves a foot, in leg lengths,
  PAUSE = 0.16, // and the seconds from one such step to the next
  SWING = 1.45, // the longest a foot is carried, against the time the leg's length would swing by itself, √(h/g),
  STEP = 0.95, // and as long in a step taken while it stands
  HURRY = 9, // per second: how soon a foot that is late is where its stride wants it
  AIMS = 10, // per second: how soon a carried foot makes for another landing place
  PEELS = 0.35, // how far through its step a leg has gone over from how it stood to how it swings,
  ROLLS_ON = 0.7, // and from where on it goes over to how it will stand
  SHUFFLE = 0.3, // how much of the walk's pose a leg takes in the shortest step
  POSES = 10, // per second: how soon a leg takes more or less of the walk's pose
  TIGHTEST = 0.9, // radians its way turns, at the most, in the ground a foot's reckoning looks ahead
  MOST = 0.75; // how far a foot may be shifted from its pose, in leg lengths: further off, it is put down anew

/**
 * What a kind's cast walk tells of its feet, in the units of its skeleton (`feetOf` of motion/animals/animal-bearing.js): fore left, fore right, hind
 * left, hind right.
 * @typedef {object} HerdWalk
 * @property {number} high The leg's length.
 * @property {number[][]} home Where each foot stands under the body, `[x, z]`.
 * @property {number[]} falls When in a stride each lands, 0 to 1.
 * @property {number[]} duty The share of it a fore and a hind foot is down.
 * @property {number[][]} places How far forward each is at each cast moment.
 * @property {number[][]} spans And as it lands, in the middle of its time on the ground, and as it leaves (`spansOf`).
 */

/**
 * What a beast keeps of its feet from frame to frame. Of each: `air` 1 while it is carried and `along` how far through that step; its place in
 * the world (`x`, `z`), where it was lifted from and where it is to land; and what is drawn: `pose`, its place in the cast stride, 0 to 1,
 * `share`, how much of that pose, and `offX`, `offZ`, how far the foot is from there, in the skeleton's units.
 * @returns {object}
 */
export const herdFeet = () => ({
  legs: [0, 1, 2, 3].map(() => ({
    ...{ air: 0, fresh: false, along: 0, x: NaN, z: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0 },
    ...{ begun: 0, pose: 0, share: 0, offX: 0, offZ: 0 },
  })),
  wait: 0,
});

const _spot = { x: 0, z: 0 };

/**
 * A place against a body that is bent along its way, taken straight again: the inverse of what the card does (rendering/bodies/pose-legs.js).
 * @param {{ x: number, z: number, yaw: number, s: number, fore: number, aft: number }} body Where it stands, which way it faces, its size, and
 *   how it is bent before and behind its middle, radians for each unit of length.
 * @param {number} x The place in the world, metres.
 * @param {number} z
 * @param {{ x: number, z: number }} [out]
 * @returns {{ x: number, z: number }} In the skeleton's units.
 */
export function straightened(body, x, z, out = _spot) {
  const sin = Math.sin(body.yaw),
    cos = Math.cos(body.yaw),
    dx = (x - body.x) / body.s,
    dz = (z - body.z) / body.s,
    side = dx * cos - dz * sin,
    ahead = dx * sin + dz * cos;
  let along = ahead,
    across = side;
  for (let i = 0; i < 3; i++) {
    const bend = along > 0 ? body.fore : body.aft,
      turn = bend * along,
      // the middle line there: an arc, by the first terms of its sine and cosine
      midX = 0.5 * along * turn * (1 - (turn * turn) / 12),
      midZ = along * (1 - (turn * turn) / 6),
      sinTurn = Math.sin(turn),
      cosTurn = Math.cos(turn);
    across = (side - midX) * cosTurn - (ahead - midZ) * sinTurn;
    along += (side - midX) * sinTurn + (ahead - midZ) * cosTurn;
  }
  out.x = across;
  out.z = along;
  return out;
}

// How far forward the `k`th foot is so far through its own round, 0 as it lands: on the same curve through four cast moments as its pose goes
// (motion/bodies/pose-mix.js).
function castAt(walk, k, through) {
  const places = walk.places[k],
    count = places.length,
    pose = through + walk.falls[k],
    at = (pose - Math.floor(pose)) * count,
    moment = Math.floor(at) % count,
    u = at - Math.floor(at),
    a = places[(moment + count - 1) % count],
    b = places[moment],
    c = places[(moment + 1) % count],
    d = places[(moment + 2) % count];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}

/**
 * @param {Omit<HerdWalk, 'spans'>} walk
 * @returns {number[][]} `HerdWalk.spans`, worked out once for all beasts of a kind.
 */
export const spansOf = walk =>
  walk.home.map((_, k) => [0, walk.duty[k >> 1] / 2, walk.duty[k >> 1]].map(through => castAt(walk, k, through)));

/**
 * Sets every foot down under a beast as its stride has it: one that comes into sight.
 * @param {object} feet
 * @param {object} body As `straightened` takes it.
 * @param {HerdWalk} walk
 */
export function plantFeet(feet, body, walk) {
  const sin = Math.sin(body.yaw),
    cos = Math.cos(body.yaw);
  feet.wait = 0;
  for (let k = 0; k < 4; k++) {
    const leg = feet.legs[k],
      [x, z] = walk.home[k];
    leg.air = 0;
    leg.along = leg.share = leg.offX = leg.offZ = 0;
    leg.x = body.x + (x * cos + z * sin) * body.s;
    leg.z = body.z + (z * cos - x * sin) * body.s;
  }
}

/**
 * Brings the feet to this frame.
 * @param {object} feet What `herdFeet` gave.
 * @param {object} body As `straightened` takes it.
 * @param {{ dt: number, gone: number, share: number, phase: number, turning: number, left: number }} gait Seconds and metres since the last
 *   frame, how much of its full stride it goes in, where it is in it, radians a second it turns, and metres to its next halt.
 * @param {{ stride: number, feet: HerdWalk }} kind
 */
export function stepFeet(feet, body, gait, kind) {
  const { dt, gone, share, phase, turning, left } = gait,
    walk = kind.feet,
    { s: scale } = body,
    size = walk.high * scale,
    stride = kind.stride * Math.max(SHORTEST, share), // in the skeleton's units
    goes = gone > 1e-6 && share > 0,
    longest = SWING * Math.sqrt(size / GRAVITY),
    bend = goes ? clamp((turning * dt) / gone, -TIGHTEST / (stride * scale), TIGHTEST / (stride * scale)) : 0; // radians its way turns a metre
  let carried = 0,
    worst = -1,
    worstBy = SETTLES * size;
  for (let k = 0; k < 4; k++) carried += feet.legs[k].air;
  feet.wait -= dt;
  for (let k = 0; k < 4; k++) {
    const leg = feet.legs[k],
      { 0: homeX, 1: homeZ } = walk.home[k],
      down = walk.duty[k >> 1],
      duty = lerp(SLOWEST, down, share),
      middle = (walk.spans[k][1] - homeZ) * share, // the middle of its way over the ground, from where it stands
      way = duty * stride,
      spot = straightened(body, leg.x, leg.z),
      aside = spot.x - homeX,
      off = spot.z - homeZ,
      far = Math.sqrt(aside * aside + off * off) * scale;
    if (!leg.air) {
      const turn = phase - walk.falls[k],
        through = turn - Math.floor(turn),
        past = middle - off;
      if (goes && ((through >= duty && past > READY * way) || past > way / 2 + LEFT * walk.high || far > ASIDE * size))
        lift(leg, spot.z, walk, k);
      else if (!goes && !carried && feet.wait <= 0 && far > worstBy) {
        worst = k;
        worstBy = far;
      }
    }
    if (leg.air) {
      const rest = 1 - leg.along,
        aloft = (1 - duty) * stride * scale;
      if (goes) {
        const turn = phase - walk.falls[k],
          through = (turn - Math.floor(turn) - duty) / (1 - duty),
          on = Math.max(gone / aloft, dt / longest);
        leg.along += on + clamp((through - leg.along) * dt * HURRY, 0, 0.25 * on);
      } else leg.along += dt / (STEP * Math.sqrt(size / GRAVITY) * 1.6);
      // where the body will be when the foot is in the middle of its time on the ground, its halt before that
      const ahead = goes ? Math.min(rest * aloft + (way * scale) / 2, left) : 0,
        turned = body.yaw + bend * ahead,
        midway = body.yaw + (bend * ahead) / 2,
        sin = Math.sin(turned),
        cos = Math.cos(turned),
        placeZ = homeZ + (ahead < left ? middle : 0),
        toX = body.x + Math.sin(midway) * ahead + (homeX * cos + placeZ * sin) * scale,
        toZ = body.z + Math.cos(midway) * ahead + (placeZ * cos - homeX * sin) * scale,
        make = leg.fresh ? 1 : Math.min(1, dt * AIMS);
      leg.fresh = false;
      leg.toX += (toX - leg.toX) * make;
      leg.toZ += (toZ - leg.toZ) * make;
      const onward = footOnward(Math.min(1, leg.along));
      leg.x = lerp(leg.fromX, leg.toX, onward);
      leg.z = lerp(leg.fromZ, leg.toZ, onward);
      if (leg.along >= 1) {
        leg.air = 0;
        feet.wait = PAUSE;
      }
    }
  }
  if (worst >= 0) lift(feet.legs[worst], straightened(body, feet.legs[worst].x, feet.legs[worst].z).z, walk, worst);
  for (let k = 0; k < 4; k++)
    if (!pose(feet.legs[k], body, walk, k, dt, share)) {
      plantFeet(feet, body, walk);
      break;
    }
}

function lift(leg, from, walk, k) {
  leg.air = 1;
  leg.along = 0;
  leg.fresh = true;
  leg.fromX = leg.x;
  leg.fromZ = leg.z;
  leg.begun = standingAt(walk, k, from);
}

// How far through its round a foot on the ground is that is so far forward.
function standingAt(walk, k, forward) {
  const down = walk.duty[k >> 1],
    { 0: first, 2: last } = walk.spans[k];
  return down * clamp((first - forward) / (first - last || 1), 0, 1);
}

// Finds the pose a leg takes and how far its foot is from there; false where that is further than a leg goes.
function pose(leg, body, walk, k, dt, share) {
  const { 0: homeX, 1: homeZ } = walk.home[k],
    spot = straightened(body, leg.x, leg.z),
    spotX = spot.x,
    spotZ = spot.z,
    { 0: first, 2: last } = walk.spans[k],
    half = 0.5 * Math.abs(first - last) || 1;
  let through = 0,
    wants = Math.max(share, sstep(0, 0.5, Math.abs(spotZ - homeZ) / half));
  if (leg.air) {
    const down = walk.duty[k >> 1],
      lands = straightened(body, leg.toX, leg.toZ).z,
      // where in its swing a foot of the cast walk is as far forward, that the leg may look as it does there
      along = clamp((spotZ - last) / (first - last || 1), 0, 1),
      swings = down + (1 - down) * (0.5 - Math.sin(Math.asin(1 - 2 * along) / 3)),
      long = Math.hypot(leg.toX - leg.fromX, leg.toZ - leg.fromZ) / (2 * half * body.s);
    through = lerp(lerp(leg.begun, swings, sstep(0, PEELS, leg.along)), 1 + standingAt(walk, k, lands), sstep(ROLLS_ON, 1, leg.along));
    wants = clamp(SHUFFLE + (1 - SHUFFLE) * long, 0, 1); // a short step lifts the foot less
  } else through = standingAt(walk, k, spotZ);
  leg.pose = through + walk.falls[k];
  leg.share += clamp(wants - leg.share, -dt * POSES, dt * POSES);
  leg.offX = spotX - homeX;
  leg.offZ = spotZ - lerp(homeZ, castAt(walk, k, through), leg.share);
  return Math.abs(leg.offX) < MOST * walk.high && Math.abs(leg.offZ) < MOST * walk.high;
}
