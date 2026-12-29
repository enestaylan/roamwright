/**
 * A hand closed on something, as a hand closes: the thing lies against the palm, each finger bends joint by joint until its flesh meets it,
 * and the thumb goes round the other way until it meets the thing or the fingers that have come round to it. So nothing of the hand is
 * in what it holds, however thick that is or whatever its form.
 *
 * Lengths and the frame are hand-bones.js's.
 *
 * ```js
 * const [x, y, z] = heldAt(0.2, 1, 0.016); // where the middle of a rod 32 mm thick lies in a left hand that hangs
 * ```
 *
 * @level part
 * @need fingers that close round a cup, a sword hilt or a book
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { SHOULDERS } from '../../geometry/bodies/figure-bones.js';
import { THUMB, THUMB_AT, fleshAt, newPose, setCurl, setFold, setWay } from '../../geometry/people/hand-bones.js';

const BENDS = [1.62, 1.95, 1.3], // the furthest each joint of a finger bends (radians)
  STRAIGHTENS = [0.15, 0.05, 0.2], // and the furthest it goes back from the bone before it
  GIVES = 0.0008, // how far the flesh of a finger is pressed in where it bears on something
  PLACES = [0.02, 0.12, 0.3, 0.5, 0.7, 0.88, 1], // along a bone, where its flesh is tried
  STEP = 0.06, // radians between two tries before a bone meets something
  PALM_LIES = 0.0135, // how far to the palm's side of the knuckles the skin of the palm is, where fingertips come down on it,
  PALM_ENDS = -0.728, //  and how far down the arm it ends
  _from = [0, 0, 0];

// How much room there is about a bone that runs from `p` at `angle` in the plane the fingers curl in, dz of it across: the least over its
// flesh. `room(u, v, z)`: how far from everything a place is.
function roomAlong(p, angle, long, dz, flesh, room) {
  const flat = Math.sqrt(Math.max(1e-10, long * long - dz * dz)),
    [du, dv] = [Math.sin(angle) * flat, -Math.cos(angle) * flat];
  let least = Infinity;
  for (let n = 0; n < PLACES.length; n++) {
    const t = PLACES[n];
    least = Math.min(least, room(p[0] + du * t, p[1] + dv * t, p[2] + dz * t) - flesh(t));
  }
  return least + GIVES;
}

// Turns a bone from one angle toward another until its flesh meets something, and moves `end`, where it begins, to its end.
function closeBone(end, from, to, long, dz, flesh, room) {
  const way = Math.sign(to - from),
    steps = Math.max(1, Math.ceil(Math.abs(to - from) / STEP));
  let angle = from;
  for (let n = 1; n <= steps; n++) {
    const next = lerp(from, to, n / steps);
    if (roomAlong(end, next, long, dz, flesh, room) < 0) {
      let [free, met] = [angle, next];
      for (let half = 0; half < 9; half++) {
        const middle = (free + met) / 2;
        if (roomAlong(end, middle, long, dz, flesh, room) < 0) met = middle;
        else free = middle;
      }
      angle = free;
      break;
    }
    angle = next;
  }
  const flat = Math.sqrt(Math.max(1e-10, long * long - dz * dz));
  end[0] += Math.sin(angle) * flat;
  end[1] -= Math.cos(angle) * flat;
  end[2] += dz;
  return way ? angle : from;
}

// Closes finger f on what `room` tells of. The last two bones come down on the palm, too, where nothing is between.
function closeFinger(pose, hand, f, room) {
  const joint = _from,
    onPalm = (u, v, z) => Math.min(room(u, v, z), v > PALM_ENDS ? u - PALM_LIES : Infinity);
  [joint[0], joint[1], joint[2]] = hand.root[f];
  let before = 0;
  for (let i = 0; i < hand.each; i++) {
    const k = f * hand.each + i,
      at = Math.min(i, BENDS.length - 1),
      place = share => fleshAt(hand, f, ((i + share) * 3) / hand.each, 3);
    before = closeBone(joint, before - STRAIGHTENS[at], before + BENDS[at], hand.length[k], 0, place, i ? onPalm : room);
    setCurl(pose, k, before);
  }
}

const DRAPES = { least: 0.3, most: 0.8, steps: 12, last: 0.6, back: -0.2, on: 0.9 }, // the middle joint's bend, tried in so many steps; the last's share of it; the knuckle's
  EASY = 0.004; // how much closer (metres) a finger must lie to make up for a radian of bend more or less than its neighbour's

// Lays a finger along something flat as a finger at its ease lies: every joint bent a little, the last with the middle one, never one by itself.
// `like`: the bend of the finger before it. Returns its own.
function drapeFinger(pose, hand, finger, room, like) {
  const joint = _from,
    place = i => share => fleshAt(hand, finger, ((i + share) * 3) / hand.each, 3),
    lies = (knuckle, bend) => {
      [joint[0], joint[1], joint[2]] = hand.root[finger];
      let [angle, least, off] = [knuckle, Infinity, 0];
      for (let i = 0; i < hand.each; i++) {
        if (i) angle += i === 1 ? bend : bend * DRAPES.last;
        const long = hand.length[finger * hand.each + i];
        least = Math.min(least, roomAlong(joint, angle, long, 0, place(i), room));
        joint[0] += Math.sin(angle) * long;
        joint[1] -= Math.cos(angle) * long;
        off += Math.max(0, room(...joint) - place(i)(1));
      }
      return { least, off };
    };
  let best = null;
  for (let n = 0; n <= DRAPES.steps; n++) {
    const bend = lerp(DRAPES.least, DRAPES.most, n / DRAPES.steps);
    if (lies(DRAPES.back, bend).least < 0) continue;
    let [free, met] = [DRAPES.back, DRAPES.back];
    while (met < DRAPES.on && lies(met, bend).least >= 0) [free, met] = [met, met + STEP];
    for (let half = 0; half < 9; half++) {
      const middle = (free + met) / 2;
      if (lies(middle, bend).least < 0) met = middle;
      else free = middle;
    }
    const cost = lies(free, bend).off + EASY * Math.abs(bend - like);
    if (!best || cost < best.cost) best = { cost, knuckle: free, bend };
  }
  if (!best) {
    closeFinger(pose, hand, finger, room);
    return like;
  }
  for (let i = 0, curl = best.knuckle; i < hand.each; i++) {
    if (i) curl += i === 1 ? best.bend : best.bend * DRAPES.last;
    setCurl(pose, finger * hand.each + i, curl);
  }
  return best.bend;
}

const BALL = 0.0175, // from the bone in the ball of the thumb to the ball's skin
  OUT = 1.95, // radians: the ball of the thumb held out from the palm as far as it goes,
  IN = 0.74, //   and turned in before it as far as it does in a fist
  THUMB_GOES = [
    [0.35, -1.15],
    [0.1, -1.35],
  ], // how far each of its other two bones turns from the one before it: back, and in,
  AT_EASE = [THUMB_GOES[0], [0.1, -0.55]], //   and when it lies on something flat: its last joint is not doubled up
  // across the hand: how far the bone in its ball goes, and where the other two end, over the fingers and on something thick
  THUMB_ACROSS = { fist: [0.032, 0.041, 0.017], thick: [0.036, 0.05, 0.042] },
  FOLD = { thick: 0.0065, back: 2.6 }, // the fold of skin beside it: half its thickness, and how far it can be pushed back (radians)
  WEBBED = 0.0052, // how much thicker the thumb is where the fold of skin begins, drawn tight about something thick
  JOINT = { out: 0.0045, over: 0.35 }, // how much further the belly of the thumb's bent last joint stands out, and over how much of a bone
  FINGERS_REACH = [0.016, 0.026]; // radii between which the fingers stop reaching round to under the thumb, which then lies on the thing itself

// What is in the thumb's way: the thing, and the fingers that lie about it.
function pastFingers(pose, hand, room) {
  const bones = [];
  for (let f = 0; f < hand.fingers; f++) {
    let from = hand.root[f];
    for (let i = 0; i < hand.each; i++) {
      const k = f * hand.each + i,
        way = [0, 1, 2].map(x => pose.way[k * 3 + x]),
        long = hand.length[k];
      if (i) bones.push({ from, way, long, thick: fleshAt(hand, f, ((i + 0.5) * 3) / hand.each, 2) });
      from = from.map((v, x) => v + way[x] * long);
    }
  }
  return (u, v, z) => {
    let least = room(u, v, z);
    for (const { from, way, long, thick } of bones) {
      const [du, dv, dz] = [u - from[0], v - from[1], z - from[2]],
        on = clamp(du * way[0] + dv * way[1] + dz * way[2], 0, long);
      least = Math.min(least, Math.hypot(du - way[0] * on, dv - way[1] * on, dz - way[2] * on) - thick);
    }
    return least;
  };
}

// Closes the thumb over what `room` tells of. `across`: THUMB_ACROSS's; `tight`: how tight the skin beside it is drawn, 0 to 1;
// `ball`: how far in its ball goes at most (radians, OUT to IN); `goes`: THUMB_GOES's.
function closeThumb(pose, hand, room, { across: lies, tight, ball: inmost = IN, goes = THUMB_GOES }) {
  const joint = _from,
    ball = () => BALL;
  const wider = hand.root[hand.fingers][2] - THUMB_AT[2], // a broader palm has its thumb further out
    across = lies.map(z => z + wider);
  [joint[0], joint[1], joint[2]] = hand.root[hand.fingers];
  let before = closeBone(joint, OUT, inmost, THUMB[0], across[0], ball, room);
  setThumbBone(pose, hand, 0, before, across[0]);
  const all = pastFingers(pose, hand, room);
  for (let i = 1; i < THUMB.length; i++) {
    const dz = clamp(across[i] - joint[2], -0.92 * THUMB[i], 0.92 * THUMB[i]),
      [back, on] = goes[i - 1],
      flesh = share =>
        fleshAt(hand, hand.fingers, i + share, 3) +
        (i === 1 ? WEBBED * tight : 0) +
        JOINT.out * Math.max(0, 1 - Math.abs(i + share - 2) / JOINT.over);
    before = closeBone(joint, before + back, before + on, THUMB[i], dz, flesh, all);
    setThumbBone(pose, hand, i, before, dz);
  }
  closeFold(pose, hand, room);
}
// The fold of skin beside the thumb goes no further in than what is held lets it.
function closeFold(pose, hand, room) {
  setFold(pose, hand);
  const k = hand.fold * 3,
    long = hand.length[hand.fold],
    [du, dv, dz] = [pose.way[k], pose.way[k + 1], pose.way[k + 2]],
    p = [...hand.root[hand.fingers + 1]],
    back = closeBone(p, FOLD.back, Math.atan2(du, -dv), long, dz * long, () => FOLD.thick, room),
    flat = Math.hypot(du, dv);
  setWay(pose, hand.fold, Math.sin(back) * flat, -Math.cos(back) * flat, dz);
}
function setThumbBone(pose, hand, i, angle, dz) {
  const flat = Math.sqrt(THUMB[i] * THUMB[i] - dz * dz);
  setWay(pose, hand.thumb + i, Math.sin(angle) * flat, -Math.cos(angle) * flat, dz);
}

// Where the middle of something of radius r lies in a hand `girth` times a man's (the hand's bone is scaled, what it holds is
// not: figure-skeleton.js), in the arm's frame at the hand's own scale: against the palm, across the roots of the fingers. A thing on the
// bone of what a hand holds (figure-gear.js) lies there.
const LIES = { out: 0.0178, across: 0.004 }, // off the knuckles, and toward the first finger
  LIES_DOWN = [-0.7005, -0.712], // down the arm: something thin across the palm, something thick on the roots of the fingers, clear of the
  THICK = [0.012, 0.04]; //           ball of the thumb; and between which radii it goes from the one place to the other
/**
 * Where the middle of a held thing lies in the hand's own frame.
 *
 * @param {number} r The thing's radius, metres in the figure's own size; 0 for an empty hand.
 * @param {number} girth Times larger than a man's the hand is.
 * @param {number[]} out Written to.
 * @returns {number[]} `out`: u, v, z.
 */
function gripMiddle(r, girth, out) {
  const R = r / girth;
  out[0] = LIES.out + R;
  out[1] = lerp(...LIES_DOWN, clamp((R - THICK[0]) / (THICK[1] - THICK[0]), 0, 1));
  out[2] = LIES.across;
  return out;
}

/**
 * The middle of something of radius r in the hand of a figure as it is modelled, its arms hanging: x, y, z.
 * @param {number} sx - How far out the arms hang.
 * @param {-1 | 1} side - The left hand or the right.
 * @param {number} r
 * @returns {[number, number, number]}
 */
function heldAt(sx, side, r) {
  const [u, v, z] = gripMiddle(r, 1, []);
  return [side * (sx - u), SHOULDERS + v, z];
}

const _middle = [0, 0, 0];
/**
 * The hand closed round something of radius r (figure units, as the thing is built) for a hand `girth` times a man's, into `pose`.
 *
 * @returns {object} `pose`.
 */
function shutPose(hand, r, girth, pose = newPose(hand)) {
  const [uc, vc] = gripMiddle(r, girth, _middle),
    R = r / girth,
    room = (u, v) => Math.hypot(u - uc, v - vc) - R;
  pose.splay.fill(0);
  for (let f = 0; f < hand.fingers; f++) closeFinger(pose, hand, f, room);
  const thick = sstep(FINGERS_REACH[0], FINGERS_REACH[1], R);
  closeThumb(pose, hand, room, { across: THUMB_ACROSS.fist.map((v, i) => lerp(v, THUMB_ACROSS.thick[i], thick)), tight: thick });
  return pose;
}

const PHONE = [0.0085, 0.068, 0.142]; // a telephone: thick, wide and long, metres
/**
 * A telephone in the hand of one who looks at it: it lies on the fingers with its long side across the palm, the fingers' ends
 * round its far edge, and the thumb comes round the near one and lies over its face. `at`: its middle in the arm's frame (u, v, z);
 * `lean`: how far its near edge stands out further from the palm than its far one (radians); `turn`: how far its long side is turned in the
 * palm from across it toward the fingers (radians); `size`: thick, wide and long; `thumb`: how the thumb closes on it (closeThumb): where
 * across the hand its bones end over it, and how far in its ball goes; `clear`: how far over its face the fingers may come (metres);
 * `drapes`: the fingers lie along it at their ease and do not close on it.
 */
const CRADLED = Object.freeze({
    at: [0.0219, -0.7195, 0.026],
    lean: 0.1,
    turn: 0,
    size: PHONE,
    thumb: { across: [0.03, 0.056, 0.062], ball: 0.95, goes: AT_EASE },
    clear: 1,
  }),
  /** And in the hand of one who speaks into it: aslant in the palm, the fingers along its back, their ends over its edge, its face to the ear. */
  EARED = Object.freeze({
    at: [0.0245, -0.75, 0.006],
    lean: 0.1,
    turn: 1.3,
    size: PHONE,
    thumb: { across: [0.033, 0.049, 0.042], ball: 0.568, goes: AT_EASE },
    clear: 0.006,
    drapes: true,
    stiff: 0.0012,
  }),
  /** A book in the hand that hangs at the side: its upper edge in the palm, the fingers down along one cover, the thumb over the edge on the other. */
  BOOKED = Object.freeze({
    at: [0.0275, -0.8, 0.012],
    lean: 0.04,
    turn: 0,
    size: [0.021, 0.215, 0.148],
    thumb: { across: [0.03, 0.05, 0.05], ball: 1.3, goes: THUMB_GOES },
    clear: 1,
    drapes: true,
  }),
  STIFF = 0.0029; // how much nearer than its own surface nothing of the hand comes to a thing whose every edge is seen

/**
 * The ways a flat thing's own sides run in the arm's frame: through it, across it and along it.
 * @param {{ lean: number, turn: number }} lies
 * @returns {number[][]}
 */
function sidesOf({ lean, turn }) {
  const [c, s, ct, st] = [Math.cos(lean), Math.sin(lean), Math.cos(turn), Math.sin(turn)];
  return [
    [c, -s, 0],
    [s * ct, c * ct, st],
    [-s * st, -c * st, ct],
  ];
}

/**
 * How far a place is from a flat thing, below 0 within it.
 *
 * @param {object} lies How it lies in the hand.
 * @param {number} [skin=0] Metres its surface is taken to stand out further than it does.
 * @returns {(u: number, v: number, z: number) => number}
 */
function roomAbout(lies, skin = 0) {
  const { at, size } = lies,
    sides = sidesOf(lies);
  return (u, v, z) => {
    let [out, most] = [0, -Infinity];
    for (let k = 0; k < 3; k++) {
      const [x, y, w] = sides[k],
        past = Math.abs((u - at[0]) * x + (v - at[1]) * y + (z - at[2]) * w) - size[k] / 2 - skin;
      most = Math.max(most, past);
      if (past > 0) out += past * past;
    }
    return most < 0 ? most : Math.sqrt(out);
  };
}

/**
 * The hand with a flat thing lying in it, into `pose`.
 *
 * @param {object} hand The hand's chains (`handOf`).
 * @param {object} [lies] How it lies: `CRADLED`, `EARED` or `BOOKED`.
 * @param {object} [pose] Written to.
 * @returns {object} `pose`.
 */
function cradlePose(hand, lies = CRADLED, pose = newPose(hand)) {
  const room = roomAbout(lies, lies.stiff ?? STIFF),
    { at, size, clear } = lies,
    [through] = sidesOf(lies),
    before = (u, v, z) => size[0] / 2 + clear - (u - at[0]) * through[0] - (v - at[1]) * through[1] - (z - at[2]) * through[2];
  pose.splay.fill(0);
  const about = (u, v, z) => Math.min(room(u, v, z), before(u, v, z));
  for (let f = 0, bend = DRAPES.least * 2; f < hand.fingers; f++)
    if (lies.drapes) bend = drapeFinger(pose, hand, f, about, bend);
    else closeFinger(pose, hand, f, about);
  closeThumb(pose, hand, room, { ...lies.thumb, tight: 1 });
  return pose;
}

export { BOOKED, CRADLED, EARED, cradlePose, gripMiddle, heldAt, roomAbout, shutPose, sidesOf };
