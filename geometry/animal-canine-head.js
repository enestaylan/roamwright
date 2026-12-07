import { lerp, sstep } from '../math/scalar.js';
import { C, TRS } from './primitives.js';
import { SHAPES } from './animal-shapes.js';
import { EYE_TAG, leaf, tube } from './animal-skin.js';
import { earShell } from './animal-ear.js';
import { HEAD, resolveEar } from './animal-canine-breeds.js';
import { BONE } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  The head of a beast on the canine's skeleton (animal-canine-body.js builds the rest): a dog's, or a cat's of its own shape; skull and face,
//  jaw, nose, eyes, ears, whisker pads, teeth and tongue, laid out along the head's own length from the poll and set on the head's bone.
// ════════════════════════════════════════════════════════════════════════
const TOOTH = [0.86, 0.82, 0.68],
  GUM = [0.16, 0.05, 0.06],
  BLACK = [0.02, 0.018, 0.018],
  SMOOTH = 1, // tags: bare skin,
  WET = 1.8, // a nose
  NEAR = 2, // the detail (0 far, 1 middle, 2 near) from which the head has its ruff's locks and its teeth
  // the head's skin and the jaw at each detail, far to near: [points round a ring, rings to a span between stations]
  RINGS = {
    skull: [
      [8, 2],
      [14, 2],
      [16, 3],
    ],
    jaw: [
      [6, 2],
      [8, 2],
      [10, 3],
    ],
  };

// The head's own measures, along its length from the back of the skull (z 0 is the poll), and its shape by its face: a canine's
// long muzzle, or a cat's round skull and short flat face (a breed's `face`). Both are built by one head (below), from the plan's
// stations and the places it gives for eyes, ears, nose, jaw and lips.
function headPlan(p) {
  const size = p.head,
    skull = 0.18 * size, // from the poll to the stop
    muzzle = 0.145 * size * p.muzzle,
    H = { size, stop: skull, nose: skull + muzzle, muzzle, wide: size * p.skull, snout: size * lerp(1, p.skull, 0.45), droop: 0.3 };
  return p.face === 'cat' ? catFace(H) : muzzledFace(H, p);
}

// A canine's face: skull, brow, stop and a long muzzle; its eyes set to the sides under the brow.
function muzzledFace(H, p) {
  const { size: k, stop, nose, muzzle, wide, snout } = H,
    deep = 1 + 0.3 * p.jowl, // a heavy head's muzzle is deep as well as broad
    brow = 0.056 - 0.02 * p.stop;
  H.skull = [
    [0, -0.035 * k, 0, 0, 0, 0],
    [0.004 * k, -0.02 * k, 0.06 * wide, 0.058 * k, 0.055 * k, 0],
    [0.01 * k, 0.03 * k, 0.095 * wide, 0.078 * k, 0.066 * k, 0],
    [0.01 * k, 0.085 * k, 0.118 * wide, 0.08 * k, 0.06 * k, 0],
    [0.006 * k, stop - 0.05 * k, 0.098 * wide, 0.074 * k, 0.05 * k, 0, 2.2],
    [-0.004 * k, stop, 0.064 * snout, brow * k * deep, 0.042 * k, 0, 2.6],
    [-0.01 * k, stop + 0.5 * muzzle, 0.053 * snout, 0.04 * k * deep, 0.036 * k, 0, 3.4],
    [-0.012 * k, stop + 0.9 * muzzle, 0.046 * snout, 0.036 * k * deep, 0.032 * k, 0, 3.4],
    [-0.012 * k, nose, 0.036 * snout, 0.029 * k * deep, 0.024 * k, 0, 2.6],
    [-0.012 * k, nose + 0.012 * k, 0, 0, 0, 0],
  ];
  H.jaw = [
    [-0.036 * k, 0.075 * k, 0, 0, 0, 0],
    [-0.042 * k, 0.105 * k, 0.072 * wide, 0.022 * k, 0.034 * k, 0.25],
    [-0.041 * k, stop - 0.02 * k, 0.045 * snout, 0.018 * k, 0.03 * k * deep, 1],
    [-0.036 * k, stop + 0.5 * muzzle, 0.037 * snout, 0.016 * k, 0.024 * k * deep, 1],
    [-0.033 * k, stop + 0.86 * muzzle, 0.03 * snout, 0.013 * k, 0.018 * k * deep, 1],
    [-0.031 * k, stop + 0.94 * muzzle, 0, 0, 0, 1],
  ];
  H.eye = [0.089 * wide, 0.03 * k, stop - 0.052 * k]; // the middle of its socket (x to the right)
  H.ball = {
    x: H.eye[0] - 0.006 * k,
    size: [0.02 * k, 0.024 * k, 0.03 * k],
    turn: 0.5,
    pupil: [0.012 * k, 0.014 * k, 0.014 * k],
    pupilAt: [0.0052 * k, 0.0035 * k],
  };
  H.socket = { axis: 0, size: k, depth: 1, brow: 1 }; // the socket sinks towards the middle of the head, by measures of this size; depth and brow: how deep it is and how high its ridge
  H.rim = [0.03 * k, 0.017 * k]; // the dark rim round an eye: from where it begins to where it is full
  H.noseTip = [0, -0.006 * k, nose + 0.003 * k, 0.058 * snout, 0.044 * k, 0.034 * k];
  H.noseColour = BLACK;
  H.pads = null;
  H.iris = p.darkEye ? 0x161210 : 0x8a5e1e;
  H.mouth = [-0.028 * k, -0.036 * k]; // the height of the upper teeth and the lower
  const earRow = resolveEar(p.ear);
  // Canid ears sit where each kind's ears really grow (high and wide on wolves/jackals, lower on dogs);
  // non-canid round ears (rat, bear) keep their original root placement.
  H.ear = earRow ? [earRow.at[0] * wide, earRow.at[1] * k, earRow.at[2] * k] : [0.08 * wide, 0.052 * k, 0.035 * k];
  H.hinge = [0, -0.032 * k, 0.1 * k]; // the jaw's
  H.lip = [0, 0, stop + 0.4 * muzzle]; // the lips' bone
  return H;
}

// A cat's face: a domed, rounded skull broadest across the cheeks, a short flat face, large eyes set forward in it over a small
// nose, whisker pads each side of the nose, and a small chin. In withers heights, at the breed's head size and breadth.
function catFace(H) {
  const k = H.size,
    w = H.wide;
  H.stop = 0.2 * k; // the brow's foot, where the short nose begins
  H.muzzle = 0.05 * k;
  H.nose = H.stop + H.muzzle;
  H.snout = 0.6 * w;
  H.droop = 0.38; // the face carried nearer upright than a dog's
  H.skull = [
    [0.004 * k, -0.03 * k, 0, 0, 0, 0],
    [0.008 * k, -0.016 * k, 0.07 * w, 0.06 * k, 0.055 * k, 0],
    [0.014 * k, 0.03 * k, 0.125 * w, 0.1 * k, 0.08 * k, 0],
    [0.01 * k, 0.09 * k, 0.15 * w, 0.104 * k, 0.088 * k, 0],
    [0.004 * k, 0.15 * k, 0.142 * w, 0.094 * k, 0.084 * k, 0, 2.2],
    [-0.006 * k, 0.192 * k, 0.118 * w, 0.078 * k, 0.078 * k, 0, 2.5],
    [-0.022 * k, 0.222 * k, 0.074 * w, 0.046 * k, 0.06 * k, 0, 2.6],
    [-0.03 * k, 0.248 * k, 0.044 * w, 0.026 * k, 0.042 * k, 0, 2.4],
    [-0.034 * k, 0.26 * k, 0, 0, 0, 0],
  ];
  H.jaw = [
    [-0.05 * k, 0.08 * k, 0, 0, 0, 0],
    [-0.06 * k, 0.1 * k, 0.085 * w, 0.018 * k, 0.035 * k, 0.25],
    [-0.062 * k, 0.17 * k, 0.06 * w, 0.016 * k, 0.03 * k, 1],
    [-0.058 * k, 0.215 * k, 0.04 * w, 0.014 * k, 0.024 * k, 1],
    [-0.055 * k, 0.238 * k, 0.025 * w, 0.012 * k, 0.018 * k, 1],
    [-0.053 * k, 0.246 * k, 0, 0, 0, 1],
  ];
  H.eye = [0.056 * w, 0.034 * k, 0.216 * k];
  H.ball = {
    x: H.eye[0],
    size: [0.03 * k, 0.029 * k, 0.024 * k],
    turn: 0.28,
    pupil: [0.006 * k, 0.022 * k, 0.012 * k],
    pupilAt: [0.0046 * k, 0.016 * k],
  }; // a slit
  H.socket = { axis: 2, size: 1.1 * k, depth: 1.8, brow: 0.4 }; // the socket sinks deep back into the flat face, under a low brow, and the large eye fills it
  H.rim = [0.042 * k, 0.03 * k];
  H.noseTip = [0, -0.014 * k, 0.252 * k, 0.018 * k, 0.012 * k, 0.01 * k];
  H.noseColour = [0.42, 0.24, 0.22];
  H.pads = [0.024 * w, -0.04 * k, 0.236 * k, 0.028 * w, 0.022 * k, 0.024 * k]; // the right pad's middle and half-sizes
  H.iris = 0xd2c64a;
  H.mouth = [-0.05 * k, -0.056 * k];
  H.ear = [0.085 * w, 0.078 * k, 0.06 * k];
  H.hinge = [0, -0.05 * k, 0.1 * k];
  H.lip = [0, -0.03 * k, 0.235 * k];
  return H;
}

/**
 * Whether one side of a canine's face has a closed, sightless eye socket. `blind` is a side sign (-1 left, +1 right), or an
 * array of side signs; no eyes are lost when it is absent.
 * @param {object} look The canine's look.
 * @param {-1|1} side The side of its face.
 * @returns {boolean}
 */
export function canineEyeLost(look, side) {
  return look.blind === side || (Array.isArray(look.blind) && look.blind.includes(side));
}

// The head: skull, brow and face as one skin, with sockets for the eyes; the lower jaw on its hinge; nose, eyes, whisker pads,
// ears, teeth and tongue. Built along its own length and set on the poll.
function head(b, H, p, L, coat, detail) {
  const { size: k, stop, nose, muzzle, snout, eye, socket } = H,
    skin = coat(HEAD),
    lips = (col, x, y, z, nx, ny, nz, a, v) => {
      skin(col, x, y, z, nx, ny, nz, a, v);
      // black lips along the mouth, a dark rim round each eye
      const lip = sstep(stop - 0.02 * k, stop + 0.03 * k, z) * sstep(-0.5, -0.8, ny),
        rim = sstep(H.rim[0], H.rim[1], Math.hypot(Math.abs(x) - eye[0], y - eye[1], z - eye[2])),
        m = Math.max(lip, rim);
      for (let i = 0; i < 3; i++) col[i] += (BLACK[i] - col[i]) * m;
      col[3] = lerp(col[3], SMOOTH, m);
    };
  tube(b, H.skull, {
    chain: [BONE.head, BONE.lip],
    around: RINGS.skull[detail][0],
    sub: RINGS.skull[detail][1],
    coat: lips,
    // a socket for each eye under its brow, and the hanging lips of a heavy head
    warp: (Q, q) => {
      const s = socket.size,
        dx = Math.abs(Q[q]) - eye[0],
        dz = Q[q + 2] - eye[2],
        sink = sstep(0.04 * s, 0.012 * s, Math.hypot(dx, Q[q + 1] - eye[1], dz)) * 0.012 * s * socket.depth,
        ridge = sstep(0.045 * s, 0.01 * s, Math.hypot(dx, Q[q + 1] - eye[1] - 0.028 * s, dz - 0.01 * s)) * 0.011 * s * socket.brow,
        flew = p.jowl * sstep(stop, stop + 0.4 * muzzle, Q[q + 2]) * sstep(nose, nose - 0.25 * muzzle, Q[q + 2]);
      if (socket.axis) Q[q + 2] -= sink - ridge;
      else Q[q] -= Math.sign(Q[q]) * (sink - ridge);
      Q[q + 1] += ridge;
      if (Q[q + 1] < -0.02 * k && Math.abs(Q[q]) > 0.02 * snout) Q[q + 1] -= flew * 0.018 * k;
    },
    // the upper lips, each side of the muzzle, lift on the lip's bone
    bind: (bw, x, y, z) => {
      const lip =
        sstep(stop + 0.05 * muzzle, stop + 0.3 * muzzle, z) *
        sstep(-0.004 * k, -0.026 * k, y) *
        sstep(0.012 * snout, 0.03 * snout, Math.abs(x));
      bw[0] = BONE.head;
      bw[1] = BONE.lip;
      bw[2] = 1 - 0.85 * lip;
    },
    fur:
      detail === NEAR &&
      ((out, x, y, z, nx, ny) => {
        // Soft cheek ruff behind and below the jaw hinge, capped so shaggy breeds never shoot long spikes off the face.
        const len = Math.min(0.05, p.fur * p.ruff * 0.052) * sstep(0.15 * k, 0.06 * k, z) * sstep(0.45, -0.1, ny);
        if (len < 0.02) return false;
        out[0] = len;
        out[1] = 0.35;
        out[2] = len * 0.3;
        out[3] = 2;
        return true;
      }),
  });
  // the lower jaw, from its hinge under the cheek to the chin
  tube(b, H.jaw, {
    chain: [BONE.head, BONE.jaw],
    around: RINGS.jaw[detail][0],
    sub: RINGS.jaw[detail][1],
    coat: (col, x, y, z, nx, ny, nz, a, v) => {
      skin(col, x, y, z, nx, ny, nz, a, v);
      const inside = sstep(0.75, 0.95, ny) * sstep(stop, stop + 0.03 * k, z); // the gums, seen when the mouth opens
      for (let i = 0; i < 3; i++) col[i] += (GUM[i] - col[i]) * inside;
      col[3] = lerp(col[3], SMOOTH, inside);
    },
  });
  // nose, eyes, whisker pads, ears; a blind side keeps its closed socket rather than an eyeball
  b.bone = BONE.head;
  b.tv = WET;
  b.add(SHAPES.sph, H.noseColour, TRS(...H.noseTip));
  const iris = [L.eye ?? H.iris].flat(),
    { ball } = H;
  [-1, 1].forEach((s, i) => {
    const x = s * ball.x,
      [rx, ry, rz] = ball.size,
      [px, py, pz] = ball.pupil;
    b.bone = BONE.head;
    if (canineEyeLost(L, s)) {
      b.tv = 0;
      b.add(SHAPES.sph, C(L.blindColour ?? 0x342a25), TRS(x, eye[1], eye[2], rx * 0.92, ry * 0.18, rz * 0.92, s * ball.turn));
    } else {
      b.tv = EYE_TAG;
      b.add(SHAPES.sph, C(iris[i % iris.length]), TRS(x, eye[1], eye[2], rx, ry, rz, s * ball.turn));
      if (L.pupil !== false)
        b.add(SHAPES.sph, BLACK, TRS(x + s * ball.pupilAt[0], eye[1], eye[2] + ball.pupilAt[1], px, py, pz, s * ball.turn));
    }
    if (H.pads) pad(b, H, skin, s);
    ear(b, H, p, L, coat, s, detail);
  });
  if (detail === NEAR) teeth(b, H, p, L);
}

// A cat's whisker pad, on the side s of its nose: a soft swelling of the upper lip, paler than the face, on the lips' bone.
function pad(b, H, skin, s) {
  const [x, y, z, rx, ry, rz] = H.pads,
    col = [0, 0, 0, 0];
  skin(col, s * x, y, z, s * 0.6, -0.3, 0.75);
  b.bone = BONE.lip;
  b.tv = col[3];
  b.add(
    SHAPES.sph,
    col.slice(0, 3).map(v => v * 0.6 + 0.36),
    TRS(s * x, y, z, rx, ry, rz, s * 0.3),
  );
}

const unit3 = v => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// An ear by its kind: canids wear the cupped shell of `geometry/animal-ear.js` shaped by their row in `CANINE_EARS`
// (upright, semi-erect, folded forward, or hanging); non-canid round ears (rat, bear) keep the round leaf unchanged.
function ear(b, H, p, L, coat, s, detail) {
  const k = H.size,
    base = [s * H.ear[0], H.ear[1], H.ear[2]],
    row = resolveEar(p.ear);
  if (row) {
    // Build a strictly orthonormal right-handed frame (up, across = front × up, front = up × across) so inner and outer
    // ear faces stay mirror-symmetric across x = 0 and never invert winding on either side.
    const u = unit3([s * row.up[0], row.up[1], row.up[2]]),
      rawFront = [s * row.front[0], row.front[1], row.front[2]],
      ac = unit3(cross3(rawFront, u)),
      fr = cross3(u, ac),
      col = [0, 0, 0, 0];
    coat(HEAD)(col, base[0], base[1] + 0.04 * k, base[2], s * 0.3, 0.9, 0.2);
    const outer = col.slice(0, 3),
      baseCoat = C(L.c1 ?? 0x4a4038),
      dusky = [outer[0] * 0.52 + 0.05, outer[1] * 0.45 + 0.035, outer[2] * 0.43 + 0.035],
      // Derive pale inner guard fur from the primary coat colour (not the dark crown saddle) so furred ears read pale inside.
      pale = L.c3 !== undefined ? C(L.c3) : [baseCoat[0] * 0.45 + 0.42, baseCoat[1] * 0.45 + 0.39, baseCoat[2] * 0.45 + 0.34],
      furred = [pale[0] * 0.92, pale[1] * 0.9, pale[2] * 0.86],
      inner = [lerp(dusky[0], furred[0], row.fur), lerp(dusky[1], furred[1], row.fur), lerp(dusky[2], furred[2], row.fur)],
      // Match the cat's ear LOD budget; folded ears take one extra row so the forward crease curves smoothly.
      rows = (row.fold < 1 ? [4, 5, 7] : [3, 4, 6])[detail],
      cols = [2, 3, 4][detail];
    earShell(b, {
      base,
      up: u,
      across: ac,
      front: fr,
      height: row.height * k,
      width: row.width * k,
      cup: row.cup,
      point: row.point ?? 1,
      tip: row.tip,
      fold: row.fold,
      bend: row.bend,
      lean: row.lean,
      tilt: -s * row.tilt,
      slope: s * row.slope,
      thick: row.thick * k,
      fur: row.fur,
      inner,
      outer,
      tag: col[3],
      bone: s < 0 ? BONE.earL : BONE.earR,
      rows,
      cols,
    });
    return;
  }
  const [kind, size] = p.ear,
    hang = kind === 'drop',
    cat = kind === 'cat',
    round = kind === 'round',
    up = hang ? [s * 0.65, -0.72, 0.12] : cat ? [s * 0.34, 0.93, -0.12] : round ? [s * 0.42, 0.88, 0.12] : [s * 0.28, 0.93, -0.15],
    front = hang ? [s * 0.6, 0.55, 0.58] : cat ? [s * 0.3, 0.02, 0.95] : [s * 0.38, 0.12, 0.91],
    across = [up[1] * front[2] - up[2] * front[1], up[2] * front[0] - up[0] * front[2], up[0] * front[1] - up[1] * front[0]],
    len = (round ? 0.09 : hang ? 0.165 : cat ? 0.18 : kind === 'fold' ? 0.148 : 0.124) * k * size,
    wide = (round ? 0.108 : cat ? 0.16 : kind === 'fold' ? 0.108 : 0.095) * k * size,
    fold = kind === 'half' ? 0.62 : kind === 'fold' ? 0.48 : 1,
    col = [0, 0, 0, 0];
  coat(HEAD)(col, base[0], base[1] + 0.04, base[2], 0, 1, 0);
  b.tv = col[3];
  leaf(
    b,
    base,
    up,
    across,
    front,
    len,
    wide,
    round ? 0.55 : cat ? 0.22 : 0.34,
    fold,
    col,
    [col[0] * 0.55 + 0.06, col[1] * 0.48 + 0.04, col[2] * 0.46 + 0.04],
    s < 0 ? BONE.earL : BONE.earR,
    cat ? 1 : 0,
    true, // always draw both ear faces so figures on single-sided materials never lose their ears from the front
  );
}

// Canines, incisors and the shearing teeth behind them, on the skull and on the jaw; and the tongue.
function teeth(b, H, p, L) {
  const { size: k, stop, muzzle, snout } = H,
    f = p.fang,
    [top, low] = H.mouth;
  b.tv = SMOOTH + 0.3;
  for (const s of [-1, 1]) {
    b.bone = BONE.head;
    b.add(
      SHAPES.cone6,
      TOOTH,
      TRS(s * 0.027 * snout, top, stop + 0.8 * muzzle, 0.012 * k, Math.min(0.034 * f, 0.042) * k, 0.012 * k, 0, Math.PI - 0.12),
    );
    for (let i = 0; i < 4; i++)
      b.add(
        SHAPES.cone6,
        TOOTH,
        TRS(
          s * (0.033 - 0.002 * i) * snout,
          top,
          stop + (0.1 + 0.15 * i) * muzzle,
          0.01 * k,
          (0.02 - 0.002 * i) * k,
          0.016 * k,
          0,
          Math.PI,
        ),
      );
    for (let i = 0; i < 3; i++)
      b.add(
        SHAPES.cone6,
        TOOTH,
        TRS(s * (0.005 + 0.007 * i) * snout, top, stop + (0.96 - 0.02 * i) * muzzle, 0.006 * k, 0.012 * k, 0.006 * k, 0, Math.PI),
      );
    b.bone = BONE.jaw;
    b.add(
      SHAPES.cone6,
      TOOTH,
      TRS(s * 0.021 * snout, low, stop + 0.72 * muzzle, 0.011 * k, Math.min(0.03 * f, 0.038) * k, 0.011 * k, 0, 0.1),
    );
    for (let i = 0; i < 4; i++)
      b.add(
        SHAPES.cone6,
        TOOTH,
        TRS(s * (0.03 - 0.002 * i) * snout, low, stop + (0.05 + 0.15 * i) * muzzle, 0.009 * k, (0.016 - 0.002 * i) * k, 0.015 * k),
      );
    for (let i = 0; i < 3; i++)
      b.add(
        SHAPES.cone6,
        TOOTH,
        TRS(s * (0.004 + 0.006 * i) * snout, low, stop + (0.9 - 0.02 * i) * muzzle, 0.005 * k, 0.01 * k, 0.005 * k),
      );
  }
  b.bone = BONE.jaw;
  b.tv = SMOOTH;
  b.add(
    SHAPES.sph,
    C(L.tongue ?? 0x7a2a30),
    TRS(0, low + 0.006 * k, stop + 0.34 * muzzle, 0.036 * snout, 0.01 * k, 0.72 * muzzle + 0.03 * k),
  );
}

export { BLACK, SMOOTH, head, headPlan };
