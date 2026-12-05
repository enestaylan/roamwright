/**
 * A figure's hands: a palm that widens from the wrist to the knuckles, four fingers of three joints each and a thumb, with
 * nails. They lie open and a little curled when empty, flat under a tray, and close round whatever the hand holds. A hand is
 * built in its arm's frame: it hangs down from the wrist, the palm toward the body, the fingers side by side fore and aft.
 * Where its joints are, and how they lie open or closed, is figure-fingers.js's. The hands of the cast's people who hold
 * something by a grip, or are handed something in a scene, have fingers that bend (bendingFingers): one set, a bone to each
 * bone of each finger, which the grip closes and opens (figure-grip.js). Every other hand is built as it stays.
 * @module
 */
import * as THREE from 'three';
import { lerp, TAU } from '../math/scalar.js';
import { TRS, plainUnitShapes } from './primitives.js';
import { loft, triangle } from './figure-sculpt.js';
import { FINGERS, GRIP_RISE, GRIP_U, GRIP_V, PAD, bendingHands, handOf, jointsOf, wrap } from '../motion/figure-fingers.js';

const U = plainUnitShapes();
const FINGER_SHAPE = new THREE.CylinderGeometry(0.5, 0.4, 1, 5).translate(0, -0.5, 0);

const WRIST = -0.64,
  // a clenched fist's thumb, joint by joint: its length, how far its middle stands out from the grip (on the pole, then over the
  // fingers' backs) and where it lies across the hand (beside the first finger, then down over it); metres
  FIST_THUMB = [
    [0.034, 0.0095, 0.046],
    [0.03, 0.0095, 0.042],
    [0.024, 0.024, 0.024],
  ],
  SIDES = 6, // faces round a finger of an open or flat hand
  GRIP_SIDES = 8, // and of a closed one, which a scene's close shot may hold (six read as stacked cylinders there)
  JOINT_SHARE = 0.5, // how much of the skin at a bending finger's joint goes with the bone beyond it
  NAIL_ROOT = 0.0075, // metres: how far back from the last ring a nail's root lies,
  NAIL_FREE = 0.3, //    how far its free edge reaches over the tip, as a share of the way to the tip's point,
  NAIL_SPAN = Math.PI / 4, // how far round the finger's back it curves each way (radians),
  NAIL_LIFT = [0.00015, 0.00035, 0.0005], // and how far it stands off the faces at its root, at the last ring and at its free edge (metres)
  NAIL_BED = [0.92, 0.7, 0.66], // the colours a nail leans to: pink over its bed,
  NAIL_EDGE = [0.9, 0.85, 0.78], //  and pale at its free edge, past the finger's flesh
  NAIL_CUTICLE = 0.45, // how much nearer the last ring a nail's root lies at its sides than at its middle: the cuticle's curve
  FIST_FINGER = 0.008, // a far fist: how thick its curled fingers lie round what is held,
  FIST_ACROSS = [-0.037, 0.039], //  and from where to where across the palm (figure units, as the fingers stand)
  FORE = new THREE.Vector3(0, 0, 1); // fingers are side by side along this

const _t = new THREE.Vector3(),
  _n = new THREE.Vector3();

// A finger: a tube through the points of its joints, a little thicker at each joint than between them, with a rounded tip and a
// nail on the back of its last bone. wide: half its width at the knuckle; back: +1 or -1, the side of the hand its back is on;
// sides: the faces round it. Each point it hands to `put` carries, after its place and normal, which ring of the tube it is on
// (twice a joint's number at the joint, one more between it and the next).
function finger(put, joints, wide, back, skin, nail, sides = SIDES, band) {
  const path = [],
    rings = [],
    frames = []; // each ring's middle, the way its back faces (x, y), and its half thickness and half width
  for (let i = 0; i < joints.length; i++) {
    path.push([joints[i], 1]);
    if (i < joints.length - 1) path.push([joints[i].map((v, k) => (v + joints[i + 1][k]) / 2), sides > SIDES ? 0.86 : 0.93]); // a closed finger's joints stand out as knuckles
  }
  const last = path.length - 1;
  let turned = false;
  for (let i = 0; i <= last; i++) {
    const p = path[i][0],
      a = path[Math.max(0, i - 1)][0],
      b = path[Math.min(last, i + 1)][0],
      half = wide * lerp(1, 0.76, i / last) * path[i][1] * (i === last ? 0.86 : 1),
      thick = half * 0.88;
    _t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    _n.crossVectors(FORE, _t).normalize();
    if (i === 0) turned = _n.x * back < 0; // the first joint says which way is the back of the hand
    if (turned) _n.negate();
    const ring = [];
    for (let k = 0; k < sides; k++) {
      const c = Math.cos((k / sides) * TAU),
        s = Math.sin((k / sides) * TAU);
      ring.push([p[0] + _n.x * s * thick, p[1] + _n.y * s * thick, p[2] + c * half, _n.x * s, _n.y * s, c, i]);
    }
    rings.push(ring);
    frames.push([p, _n.x, _n.y, thick, half]);
    if (i === last) {
      // the tip, and the nail on the back of the last bone
      const tip = [p[0] + _t.x * thick, p[1] + _t.y * thick, p[2], _t.x, _t.y, _t.z, i];
      for (let k = 0; k < sides; k++) put(ring[k], ring[(k + 1) % sides], tip, skin);
      nailOn(put, frames[i - 1], frames[i], tip, sides, nail, i);
    }
  }
  for (let i = 0; i < last; i++)
    for (let k = 0; k < sides; k++) {
      const a = rings[i][k],
        b = rings[i][(k + 1) % sides],
        c = rings[i + 1][(k + 1) % sides],
        d = rings[i + 1][k];
      const colour = band && i === 1 ? band : skin;
      put(a, b, c, colour);
      put(a, c, d, colour);
    }
}

// A nail on the back of a finger's last bone, laid on the finger's own faces: from its root, part of the way back along the bone
// (between the bone's middle ring and its last, `mid` and `end`: [middle, back x, back y, half thickness, half width]), over
// the last ring, to its free edge on the rounded tip (`tip`, the tip's point), curved across the back as far as the faces are.
// It stands off them by a hair at its root and a little more at its free edge, as a nail does. colour: its two (nailOf).
function nailOn(put, mid, end, tip, sides, colour, ring) {
  const p = end[0],
    long = Math.hypot(p[0] - mid[0][0], p[1] - mid[0][1], p[2] - mid[0][2]),
    root = Math.max(0, 1 - NAIL_ROOT / long), // where the root lies between the two rings
    step = TAU / sides,
    across = [-NAIL_SPAN, NAIL_SPAN];
  for (let k = 1; k < sides; k++) {
    const off = k * step - Math.PI / 2; // a corner of the faces, from the middle of the back
    if (Math.abs(off) < NAIL_SPAN - 1e-6) across.push(off);
  }
  across.sort((a, b) => a - b);
  // a point on the faces of a ring at `off` round from the middle of its back (on the edge between two corners), with its normal
  const onRing = ([q, rx, ry, rt, rh], off) => {
    const at = off + Math.PI / 2,
      k = Math.floor(at / step),
      w = at / step - k,
      sn = lerp(Math.sin(k * step), Math.sin((k + 1) * step), w),
      cs = lerp(Math.cos(k * step), Math.cos((k + 1) * step), w);
    return [
      q[0] + rx * sn * rt,
      q[1] + ry * sn * rt,
      q[2] + cs * rh,
      rx * Math.cos(off) * rh,
      ry * Math.cos(off) * rh,
      -Math.sin(off) * rt,
    ];
  };
  const rows = across.map(off => {
    const curve = lerp(root, 1, (NAIL_CUTICLE * Math.abs(off)) / NAIL_SPAN), // the root, rounded back toward the knuckle at the middle
      a = onRing(mid, off),
      b = onRing(end, off),
      n = _n.set(b[3], b[4], b[5]).normalize(),
      lift = (q, by) => [q[0] + n.x * by, q[1] + n.y * by, q[2] + n.z * by, n.x, n.y, n.z, ring];
    return [
      lift(
        a.map((v, k) => lerp(v, b[k], curve)),
        NAIL_LIFT[0],
      ),
      lift(b, NAIL_LIFT[1]),
      lift(
        b.map((v, k) => (k < 3 ? lerp(v, tip[k], NAIL_FREE) : v)),
        NAIL_LIFT[2],
      ),
    ];
  });
  for (let c = 0; c < rows.length - 1; c++)
    for (let r = 0; r < 2; r++) {
      const a = rows[c][r],
        b = rows[c + 1][r],
        d = rows[c][r + 1],
        e = rows[c + 1][r + 1];
      put(a, e, b, r ? colour.edge : colour.bed); // facing out, the way the back is
      put(a, d, e, r ? colour.edge : colour.bed);
    }
}
// A nail's colours on a skin: the plate over its bed, pinker and paler than the skin round it, and its free edge, paler still.
const nailOf = skin => ({
  bed: NAIL_BED.map((v, k) => lerp(skin[k], v, 0.3)),
  edge: NAIL_EDGE.map((v, k) => lerp(skin[k], v, 0.55)),
});
// A ring on a finger's first bone, if the look wears one there (createFigureBuilder, fingerBand): its colour, or nothing.
const fingerBand = (fig, side, finger) => fig.kit.fingerBand?.(fig.L, side, finger);
// The fingers and thumb of one hand into a bone's frame. s: -1 the left hand, +1 the right; mode: 'open', 'flat', 'grip' or 'fist' (a grip
// whose thumb clenches over the fingers) round something of radius R.
function fingers(fig, bone, at, s, mode, R = 0) {
  const { body, skin } = fig,
    grip = mode === 'grip' || mode === 'fist',
    nail = nailOf(skin),
    { each, length, root } = handOf(fig.joints),
    uc = GRIP_U + R,
    vc = GRIP_V + GRIP_RISE * R,
    put = (p, q, r, colour) => {
      const set = v => [v[0] + at[0], v[1] + at[1], v[2] + at[2], v[3], v[4], v[5]];
      triangle(body, set(p), set(q), set(r), colour, bone);
    };
  body.tv = 1;
  for (let f = 0; f < FINGERS; f++) {
    const curl = mode === 'flat' ? [0.05, 0.17, 0.32, 0.4] : [0.14 + f * 0.05, 0.52 + f * 0.08, 0.95 + f * 0.1, 1.2 + f * 0.1],
      across = root[f][2];
    let p = [root[f][0], root[f][1]];
    const joints = [[-s * p[0], p[1], across]];
    for (let i = 0; i < each; i++) {
      const l = length[f * each + i];
      p = grip ? wrap(p, uc, vc, R + PAD, l, 1) : [p[0] + Math.sin(curl[i]) * l, p[1] - Math.cos(curl[i]) * l];
      joints.push([-s * p[0], p[1], across]);
    }
    finger(put, joints, 0.0092 - 0.0006 * Math.abs(f - 1), s, skin, nail, grip ? GRIP_SIDES : SIDES, fingerBand(fig, s, f));
  }
  let thumb;
  if (mode === 'fist') {
    // round the far side of the pole above the first finger, then down over the first two fingers' tips, as a fist is clenched
    let p = [0.004, -0.668];
    thumb = [[-s * p[0], p[1], 0.036]];
    for (let i = 0; i < FIST_THUMB.length; i++) {
      const [l, out, across] = FIST_THUMB[i];
      p = wrap(p, uc, vc, R + out, l, -1);
      thumb.push([-s * p[0], p[1], across]);
    }
  } else if (mode === 'grip') {
    let p = [0.004, -0.668];
    thumb = [[-s * p[0], p[1], 0.036]];
    for (let i = 0; i < 2; i++) {
      p = wrap(p, uc, vc, R + 0.0095, i ? 0.03 : 0.036, -1);
      thumb.push([-s * p[0], p[1], i ? 0.047 : 0.051]);
    }
  } else
    thumb =
      mode === 'flat'
        ? [
            [0, -0.665, 0.036],
            [-s * 0.003, -0.69, 0.066],
            [-s * 0.005, -0.712, 0.086],
          ]
        : [
            [0, -0.665, 0.036],
            [-s * 0.008, -0.7, 0.058],
            [-s * 0.014, -0.73, 0.064],
          ];
  finger(put, thumb, 0.0108, s, skin, nail, grip ? GRIP_SIDES : SIDES);
  body.tv = 0;
}

// The fingers and thumb of a hand whose fingers bend, in the pose they are bound in (figure-fingers.js): each bone of each is on a
// bone of its own, a hand's from `first` on in the order of its chains, and the skin at a joint is shared between the two bones
// that meet there (at a knuckle, with the hand's bone `palm`), so that it folds as the joint bends.
function bendingFingers(fig, at, s, first, palm) {
  const { body, skin } = fig,
    hand = handOf(fig.joints),
    nail = nailOf(skin);
  body.tv = 1;
  for (let c = 0; c <= FINGERS; c++) {
    const thumb = c === FINGERS,
      joints = jointsOf(hand, c).map(([u, v, z]) => [-s * u, v, z]),
      bones = joints.length - 1,
      from = first + (thumb ? hand.thumb : c * hand.each),
      put = (p, q, r, colour) => {
        // the two rings a triangle lies between are a joint and the middle of a bone on one side of it
        const ring = Math.min(p[6], q[6], r[6]),
          i = Math.min(ring >> 1, bones - 1),
          bone = from + i,
          beyond = ring & 1,
          other = beyond ? (i + 1 < bones ? bone + 1 : bone) : i ? bone - 1 : palm,
          set = v => {
            const joint = v[6] & 1 ? -1 : v[6] >> 1, // the joint the point is at, if it is at one
              share = joint < 0 || joint === bones ? 1 : joint === i ? JOINT_SHARE : 1 - JOINT_SHARE;
            return [v[0] + at[0], v[1] + at[1], v[2] + at[2], v[3], v[4], v[5], undefined, share];
          };
        triangle(body, set(p), set(q), set(r), colour, bone, other);
      };
    finger(put, joints, thumb ? 0.0108 : 0.0092 - 0.0006 * Math.abs(c - 1), thumb ? -s : s, skin, nail, GRIP_SIDES, fingerBand(fig, s, c));
  }
  body.tv = 0;
}

// The palm, from the wrist to the knuckles, fuller at the ball of the thumb.
function palm(fig, s, bone) {
  const { body, skin, sx } = fig,
    ring = (y, thick, wide, fore) => [y, thick, wide, -s * 0.002, fore, skin, bone];
  loft(
    body,
    s * sx,
    1.43,
    0,
    [
      ring(WRIST - 0.002, 0.02, 0.026, 0),
      ring(-0.661, 0.0195, 0.037, 0.004),
      ring(-0.69, 0.0165, 0.042, 0.002),
      ring(-0.714, 0.0135, 0.0425, 0.001),
      ring(-0.726, 0.0085, 0.04, 0.001),
      ring(-0.73, 0.002, 0.034, 0.001),
    ],
    10,
  );
}

// A far hand closed round what it holds, of radius R: the fingers curled about it as one short round, lying across the palm
// from the little finger to the first, where the near hand's fingers wrap (figure-fingers.js).
function farFist(fig, bone, at, s, R) {
  const round = R + PAD + FIST_FINGER;
  fig
    .view(bone, at[0], at[1], at[2])
    .add(
      U.cyl6,
      fig.skin,
      TRS(-s * (GRIP_U + R), GRIP_V + GRIP_RISE * R, FIST_ACROSS[0], 2 * round, FIST_ACROSS[1] - FIST_ACROSS[0], 2 * round, 0, Math.PI / 2),
    );
}

// Both parts of a hand. mine: what this hand holds (a row of the holds, figure-gear.js), if anything. Where the hand's fingers bend they are one
// set on bones of their own; in any other hand a weapon that can be put away has its gripping fingers on the weapon's bone, and
// a second, open set that shows while it is sheathed.
function buildHand(fig, s, mine) {
  const { body, lod, skin, sx, view } = fig,
    at = [s * sx, 1.43, 0],
    hand = s < 0 ? 13 : 14;
  palm(fig, s, hand);
  if (lod) {
    // far off, a mitten hangs open; a hand that holds something is closed round it, as the near one is (and, with a weapon it
    // puts away, open on the bone that shows while the weapon is sheathed)
    const held = mine && mine.r ? mine.r : s > 0 && fig.L.fist ? fig.L.fist : 0,
      stow = held && mine && mine.stow;
    if (held) farFist(fig, stow ? (s < 0 ? 16 : 15) : hand, at, s, held);
    if (!held || stow)
      view(stow ? (s < 0 ? 19 : 18) : hand, at[0], at[1], at[2]).add(
        FINGER_SHAPE,
        skin,
        TRS(-s * 0.004, -0.715, 0.004, 0.03, 0.085, 0.075),
      );
    return;
  }
  const bends = bendingHands(fig.L, fig.hold, fig.joints),
    first = s < 0 ? bends.left : bends.right;
  if (first >= 0) bendingFingers(fig, at, s, first, hand);
  else if (mine && mine.r) {
    fingers(fig, mine.stow ? (s < 0 ? 16 : 15) : hand, at, s, 'grip', mine.r);
    if (mine.stow) fingers(fig, s < 0 ? 19 : 18, at, s, 'open');
  } else if (s > 0 && fig.L.fist)
    fingers(fig, hand, at, s, 'fist', fig.L.fist); // a crowd's standard-bearer, closed round its pole for good
  else fingers(fig, hand, at, s, mine && mine.flat ? 'flat' : 'open');
  body.tv = 0;
}

export { buildHand };
