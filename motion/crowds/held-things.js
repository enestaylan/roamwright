/**
 * Things people of a crowd truly hold as they stand and walk: a cup that is drunk from, a telephone at the ear, an umbrella, a stick that goes to
 * the ground with every other step, a child's carriage pushed by its bar, a dog's lead, a tray with glasses, the strap of a pack, a
 * long-necked lute that is played, a fishing rod. The arms are brought to what they hold once for each look
 * (`holdsOf`, arm-to-place.js); each frame they are set to that (`holdThings`), and what stands on a bone of its own, on the ground or between two
 * places, is put where the hand is by then (`placeThing`).
 *
 * @level part
 * @module
 */
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { CLOAK, FOREARM, HAND_L, HAND_R, SHOULDERS, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { gripOf, handFor, reachTo } from '../people/arm-to-place.js';
import { EARED } from '../people/hand-grasp.js';

/** The bone of the crowd's rig that carries a thing with a place of its own: the cloak's, which nobody who holds such a thing wears. */
export const THING = CLOAK;

/** The sizes the things are made to (geometry/people/held-things-today.js), metres. */
export const THING_SIZES = Object.freeze({
  stick: 0.87, // from the middle of the hand to the ground
  rod: { long: 3.7, line: 7.5 }, // a fishing rod's, and what of its line is out
  bar: { high: 1.0, ahead: 0.4, half: 0.17 }, // of a child's carriage: its height, how far before the body it is pushed, and half of what lies between the hands
});

/** Half the thickness of each where the hand closes on it, metres. */
export const THING_GRIPS = Object.freeze({
  cup: 0.0345,
  umbrella: 0.013,
  'furled umbrella': 0.0085,
  stick: 0.012,
  strap: 0.011,
  lead: 0.006,
  pram: 0.014,
  tray: 0.01,
  lute: 0.017,
  'fishing rod': 0.014,
});

const RIGHT = [1, 0, 0],
  UP = [0, 1, 0],
  AHEAD = [0, 0, 1],
  SIP = { every: 17, up: 1.1, stay: 1.7 }, // seconds
  STEPS = { down: 0.42, ahead: 0.3, stride: 1.32, lift: 0.05, stands: 0.14, aside: 0.05 }, // the stick's: the share of a stride it is on the ground, how far ahead it
  //   comes down, the stride where none is told, how high it is lifted between, and where it stands at rest
  SHAFT = [-0.14, 0.99, 0.02], // the way an umbrella's shaft goes from the hand
  OPENS = 0.25, // the share of a shower over which one goes up: the hand first, and then the cloth
  LAST = 0.6, // of a shower, at which the last of them has put theirs up
  LEAN = 0.07, // radians the back is bent over a stick
  TURNS = 0.15, // the share that is left of the head's turns while a telephone is at the ear: more would draw the ear away from it
  SWING = 0.09; // radians the arm with a stick, a cup or a lead still swings

// For each thing: which arms, where from the middle of the body the hand is (`x` from the shoulder's joint outward where it is `beside`, a `share` of the shoulders' half breadth where that is told), and the row of angles the arm begins from.
const WAYS = {
  cup: { hand: 1, at: [0.14, 1.14, 0.33], along: UP, out: RIGHT, from: [0, -0.1, 0.12, -1.6, 0, 0, 0], swings: 0.4 },
  umbrella: { hand: 1, at: [0.13, 1.18, 0.27], along: [-0.14, 0.99, -0.03], out: RIGHT, from: [0, -0.2, 0.15, -1.8, 0, 0, 0], swings: 0.2 },
  stick: { hand: 1, beside: 0.055, at: [0, 0.875, 0.12], along: AHEAD, out: RIGHT, from: [0.1, 0, 0.15, -0.9, 0.4, 0, 0], swings: 1 },
  // the thumb behind the strap of a pack where it runs down before the shoulder (geometry/people/bags-today.js)
  strap: {
    hand: 1,
    share: 0.64,
    at: [0, 1.235, 0.148],
    along: [0.1, 0.97, -0.2],
    out: [0.62, 0.05, 0.78],
    from: [0.1, -0.1, 0.15, -2.2, 0, 0, 0],
    swings: 0,
  },
  lead: { hand: 0, beside: 0.03, at: [0, 0.86, 0.17], along: AHEAD, out: [-1, 0, 0], from: [0, 0, 0.12, -0.7, 0, 0, 0], swings: 0.6 },
  // on the open hand beside the shoulder
  tray: { hand: 0, beside: 0.06, at: [0, 1.24, 0.26], along: [-1, 0, 0], out: [0, -1, 0], from: [-0.4, 0, 0.2, -2, 0, 0, 0], swings: 0 },
};
// A lute across the body: where the middle of its bowl is, the way its neck goes, how far along that the left hand closes, and how far before it the
// right one plucks.
const LUTE = { at: [0.09, 1.02, 0.21], neck: [-0.917, 0.387, 0.1], stops: 0.47, before: 0.055, plucks: 0.1, beats: 2.6 },
  // a rod, held out over a rail: where its butt is, the way it points, how far up it the other hand closes, and how it is lifted now and then
  ROD = { at: [0.13, 0.99, 0.19], up: [-0.1, 0.47, 0.877], other: 0.4, lifts: 0.16, every: 7 },
  TRAY_OVER = 0.05; // metres a tray lies over the middle of the hand
const DRINKS = { along: [0, 0.8, -0.6], out: [0.92, 0, 0.39], from: [-0.9, -0.4, 0.4, -2.3, 0.3, 0, 0] },
  // a telephone at the ear: the way it looks and the way its upper end points, how far that end is over the ear, and the row the arm begins from
  LISTENS = { face: [-0.984, 0.163, 0.063], along: [0.082, 0.355, -0.931], over: 0.06, from: [-0.6, -0.3, 0.3, -2.4, 0, 0, 0] },
  // from between the eyes: the cup's middle at the mouth, and what is furthest out of the ear
  MOUTH = [0.012, -0.095, 0.075],
  EAR = [0.103, -0.002, -0.084];

const AT_EAR = 'phone at the ear',
  REACHES = { pram: 0.35, lead: 0.7, 'fishing rod': 4 }; // metres by which a thing goes beyond who holds it

/** The names of what is held so. */
export const HELD_THINGS = Object.freeze([...Object.keys(WAYS), 'pram', 'lute', 'fishing rod', AT_EAR]);

/**
 * How one of a look holds what it has.
 *
 * @param {object} look The look: what it `has`, and how tall it is (`h`).
 * @param {number} breadth Half the breadth of the shoulders, metres.
 * @param {number[]} eye Where the eye on the side x > 0 is.
 * @returns {?object} For `holdThings` and `placeThing`; null for a look whose hands are free.
 */
export function holdsOf({ has = [], h: tall = 1 }, breadth, eye) {
  const things = has.map(([name]) => name),
    name = things.find(thing => thing !== AT_EAR && HELD_THINGS.includes(thing)),
    from = [0, 1, 2].map(k => (k ? eye[k] : 0)),
    thick = THING_GRIPS[name],
    grip = gripOf(thick);
  const near = way => from.map((v, k) => v + way[k]);
  const holds = {
    name,
    reach: REACHES[name] ?? 0,
    rows: [null, null],
    swings: 0,
    mouth: null,
    ear: null,
    grips: [-1, 1].map(side => [side * (breadth - grip.in), 0, 0]),
  };
  for (const middle of holds.grips) middle[1] = SHOULDERS - UPPER_ARM - FOREARM - grip.down;
  if (things.includes(AT_EAR)) {
    const { face, along, over, from: begins } = LISTENS;
    holds.ear = reachTo({ side: 1, breadth, ...handFor(EARED, { at: near(EAR.map((v, k) => v - over * along[k])), face, along }) }, begins);
  }
  if (name === 'pram') {
    // (a carriage is as high for a small one as for a tall one)
    const { high, ahead, half } = THING_SIZES.bar,
      far = [half / tall, high / tall, ahead / tall];
    holds.rows = [-1, 1].map(side =>
      reachTo(
        { side, breadth, at: [side * far[0], far[1], far[2]], along: [-side, 0, 0], out: UP, thick },
        [-0.3, 0, 0.1, -1, 0, -0.9, -0.5],
      ),
    );
  } else if (name === 'lute') {
    const { at, neck, stops, before, plucks } = LUTE,
      [nx, ny] = neck,
      on = (far, out) => at.map((v, k) => v + neck[k] * far + (k === 2 ? out : 0));
    // the left closes about the neck from below, the right comes over the bowl to the strings
    holds.rows = [
      reachTo({ side: -1, breadth, at: on(stops, before), along: neck, out: [-ny, nx, 0], thick }, [-0.4, 0, 0.15, -1.4, 0, -0.9, 0]),
      reachTo({ side: 1, breadth, at: on(plucks, before + 0.06), along: [ny, -nx, 0], out: AHEAD }, [-0.2, -0.4, 0.3, -1.6, 0, 0, 0]),
    ];
  } else if (name === 'fishing rod') {
    const { at, up, other } = ROD,
      along = up,
      far = at.map((v, k) => v + up[k] * other);
    holds.rows = [
      reachTo({ side: -1, breadth, at: far, along, out: [-1, 0, 0], thick }, [-0.4, 0, 0.1, -1.1, 0, 0, 0]),
      reachTo({ side: 1, breadth, at, along, out: RIGHT, thick }, [0.1, 0, 0.15, -1.2, 0, 0, 0]),
    ];
  } else if (name) {
    const { hand, beside, share, at, along, out, from: begins, swings } = WAYS[name],
      side = hand ? 1 : -1;
    holds.rows[hand] = reachTo(
      {
        side,
        breadth,
        at: [share ? side * share * breadth : beside === undefined ? at[0] : side * (breadth + beside), at[1], at[2]],
        along,
        out,
        thick,
      },
      begins,
    );
    holds.swings = swings;
    if (name === 'cup') holds.mouth = reachTo({ side: 1, breadth, at: near(MOUTH), ...DRINKS, thick }, DRINKS.from);
  }
  return holds.name || holds.ear ? holds : null;
}

/**
 * How far an umbrella is up: some put theirs up at the first drops, others only when it pours.
 *
 * @param {number} rain How hard it rains, 0 to 1.
 * @param {number} own The figure's own phase.
 * @returns {number} 0, put away, to 1, open over the head.
 */
export function umbrellaAt(rain, own) {
  const from = LAST * ((Math.abs(own) * 0.731) % 1);
  return sstep(from, from + OPENS, rain);
}

function setArm(limb, row, k, swing) {
  const s = limb.side,
    arm = limb.upper.rotation,
    fore = limb.fore.rotation,
    wrist = limb.hand.rotation;
  arm.set(lerp(arm.x, row[0] + swing, k), lerp(arm.y, s * row[1], k), lerp(arm.z, s * row[2], k));
  fore.set(lerp(fore.x, row[3], k), lerp(fore.y, s * row[5], k), lerp(fore.z, 0, k));
  wrist.set(lerp(wrist.x, row[4], k), lerp(wrist.y, s * row[6], k), lerp(wrist.z, 0, k));
}

/**
 * How far the cup is on its way to the mouth.
 *
 * @param {number} t Clock seconds.
 * @param {number} own The figure's own phase, so that no two drink together.
 * @returns {number} 0 to 1.
 */
export function sipAt(t, own) {
  const every = SIP.every * (0.8 + 0.4 * ((own * 0.37) % 1)),
    at = (t + own * 7.3) % every;
  return sstep(0, SIP.up, at) * sstep(2 * SIP.up + SIP.stay, SIP.up + SIP.stay, at);
}

/**
 * Sets the arms to what they hold, over the walk or the stand they are in.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its arms are set, `left` and `right`.
 * @param {object} holds `holdsOf`'s.
 * @param {{ t: number, own: number, phase: number, walking: number, calling: number, rain?: number }} now The clock, their own phase, the share of a stride they are in,
 *   how much they walk, how far the telephone is at the ear, 0 to 1, and how hard it rains, 0 to 1 (1): an umbrella is up in the rain alone.
 */
export function holdThings(body, holds, now) {
  const { left, right } = body,
    { name, rows, swings, mouth, ear } = holds,
    { t, own, phase, walking, calling, rain = 1 } = now,
    up = name === 'umbrella' ? umbrellaAt(rain, own) : 1;
  const swing = SWING * swings * walking * Math.cos(TAU * phase);
  if (rows[0]) setArm(left, rows[0], 1, swing);
  if (rows[1]) setArm(right, rows[1], up, -swing);
  const head = body.head.rotation;
  if (name === 'lute') {
    // a run of strokes, now quicker, now slower, and a look now and then at the hand on the neck
    const tune = t * LUTE.beats + 0.8 * Math.sin(t * 0.7 + own);
    right.fore.rotation.x += LUTE.plucks * 0.8 * Math.sin(TAU * tune);
    right.hand.rotation.x += 0.16 * Math.sin(TAU * tune + 0.9);
    left.fore.rotation.x += 0.05 * Math.sin(t * 1.9 + own);
    head.x += 0.1 + 0.05 * Math.sin(t * 1.3 + own);
    head.y = lerp(head.y, 0.35, 0.5 + 0.5 * Math.sin(t * 0.37 + own));
  }
  if (name === 'fishing rod') {
    // most of the time it is held still; then it is lifted, let down, and the hands feel for what is on the line
    const at = ((t + own * 5.1) / (ROD.every * (0.7 + 0.6 * ((own * 0.61) % 1)))) % 1,
      lift = sstep(0, 0.08, at) * sstep(0.3, 0.12, at) + 0.4 * sstep(0.34, 0.38, at) * sstep(0.5, 0.4, at);
    for (const { fore, upper } of [left, right]) {
      fore.rotation.x -= ROD.lifts * lift;
      upper.rotation.x -= 0.03 * Math.sin(t * 0.8 + own);
    }
    head.x += 0.16 - 0.1 * lift; // the eyes are on the water
    head.y = lerp(head.y, 0, 0.6);
  }
  if (name === 'stick') {
    body.chest.rotation.x += LEAN;
    head.x -= LEAN * 0.6;
  }
  if (mouth) {
    const sip = sipAt(t, own);
    if (sip) {
      setArm(right, mouth, sip, 0);
      head.set(lerp(head.x, -0.06, sip), lerp(head.y, 0, sip), lerp(head.z, 0, sip));
    }
  }
  if (ear && calling > 0) {
    // the head leans to the telephone, and turns away as one does who is somewhere else
    setArm(right, ear, calling, 0);
    head.set(
      lerp(head.x, 0.05 + 0.05 * Math.sin(t * 0.9 + own), calling),
      lerp(head.y, head.y * TURNS, calling),
      lerp(head.z, -0.05, calling),
    );
  }
}

const _hand = [
    [0, 0, 0],
    [0, 0, 0],
  ],
  _tip = [0, 0, 0],
  _up = [0, 0, 0];

function gripIn(world, rig, bone, grip, out) {
  const m = bone * 12,
    bind = rig.boneInverses[bone].elements,
    x = grip[0] + bind[12],
    y = grip[1] + bind[13],
    z = grip[2] + bind[14];
  for (let k = 0; k < 3; k++) out[k] = world[m + k] * x + world[m + 3 + k] * y + world[m + 6 + k] * z + world[m + 9 + k];
}

// Puts the thing's bone so that what is modelled about the origin stands at `at`, its up along `up` and `long` times as long, looking ahead, and
// `wide` times as wide.
function put(world, rig, at, up, long, wide = 1) {
  const first = THING * 12,
    bind = rig.boneInverses[THING].elements,
    across = 1 / (Math.hypot(up[1], up[0]) || 1),
    [xx, xy] = [up[1] * across, -up[0] * across];
  world[first] = xx;
  world[first + 1] = xy;
  world[first + 2] = 0;
  for (let k = 0; k < 3; k++) world[first + 3 + k] = up[k] * long;
  world[first + 6] = xy * up[2];
  world[first + 7] = -xx * up[2];
  world[first + 8] = xx * up[1] - xy * up[0];
  if (wide !== 1)
    for (let k = 0; k < 3; k++) {
      world[first + k] *= wide;
      world[first + 6 + k] *= wide;
    }
  for (let k = 0; k < 3; k++)
    world[first + 9 + k] = at[k] - world[first + k] * bind[12] - world[first + 3 + k] * bind[13] - world[first + 6 + k] * bind[14];
}

/**
 * Puts what has a bone of its own where the hands are, after the rig is worked out.
 *
 * @param {Float64Array} world The bones' places as `walkBones` (crowd-bones.js) writes them, twelve numbers each: the thing's are written.
 * @param {object} rig The rig (rendering/people/crowd-rig.js).
 * @param {object} holds `holdsOf`'s.
 * @param {{ phase: number, walking: number, stride: number, own?: number, rain?: number }} now The share of a stride they are in, how much they walk, and how far a stride
 *   takes them, metres in the figure; `own` and `rain` as `holdThings` takes them.
 * @param {?number[]} [to] Where the far end of a lead is, in the figure as it is modelled.
 */
export function placeThing(world, rig, holds, now, to) {
  const { name, grips } = holds,
    { phase, walking, stride, own = 0, rain = 1 } = now;
  if (name === 'stick') {
    const hand = _hand[1],
      { down, ahead, lift, stands, aside } = STEPS;
    gripIn(world, rig, HAND_R, grips[1], hand);
    // it stands with the other foot, and goes forward while that one bears the weight no more
    const at = (phase + 0.03) % 1,
      goes = sstep(down, 1, at),
      z = at < down ? ahead - at * stride : lerp(ahead - down * stride, ahead, goes);
    _tip[0] = hand[0] + aside;
    _tip[1] = walking * lift * Math.sin(Math.PI * Math.max(0, (at - down) / (1 - down)));
    _tip[2] = lerp(stands + 0.02, z, walking);
    for (let k = 0; k < 3; k++) _up[k] = hand[k] - _tip[k];
    const long = Math.hypot(_up[0], _up[1], _up[2]);
    for (let k = 0; k < 3; k++) _up[k] /= long;
    put(world, rig, hand, _up, long / THING_SIZES.stick);
  } else if (name === 'pram') {
    gripIn(world, rig, HAND_L, grips[0], _hand[0]);
    gripIn(world, rig, HAND_R, grips[1], _hand[1]);
    _tip[0] = (_hand[0][0] + _hand[1][0]) / 2;
    _tip[1] = 0;
    _tip[2] = (_hand[0][2] + _hand[1][2]) / 2;
    _up[0] = _up[2] = 0;
    _up[1] = 1;
    put(world, rig, _tip, _up, 1);
  } else if (name === 'umbrella') {
    const up = umbrellaAt(rain, own);
    gripIn(world, rig, HAND_R, grips[1], _hand[1]);
    put(world, rig, _hand[1], SHAFT, sstep(0, 0.5, up), sstep(0.4, 1, up));
  } else if (name === 'lute') put(world, rig, LUTE.at, LUTE.neck, 1);
  else if (name === 'fishing rod') {
    gripIn(world, rig, HAND_L, grips[0], _hand[0]);
    gripIn(world, rig, HAND_R, grips[1], _hand[1]);
    for (let k = 0; k < 3; k++) _up[k] = _hand[0][k] - _hand[1][k];
    const apart = Math.hypot(_up[0], _up[1], _up[2]) || 1;
    for (let k = 0; k < 3; k++) _up[k] /= apart;
    put(world, rig, _hand[1], _up, 1);
  } else if (name === 'tray') {
    gripIn(world, rig, HAND_L, grips[0], _hand[0]);
    _hand[0][1] += TRAY_OVER;
    _up[0] = _up[2] = 0;
    _up[1] = 1;
    put(world, rig, _hand[0], _up, 1);
  } else if (name === 'lead') {
    const hand = _hand[0];
    gripIn(world, rig, HAND_L, grips[0], hand);
    for (let k = 0; k < 3; k++) _up[k] = to ? hand[k] - to[k] : k === 1 ? 0.3 : 0;
    const long = Math.hypot(_up[0], _up[1], _up[2]) || 1;
    for (let k = 0; k < 3; k++) _up[k] /= long;
    put(world, rig, hand, _up, long);
  }
}
