import { hashNumber } from '../math/random.js';
/**
 * Build animated poses of a domestic farm hen (standing, walking, pecking and settled) as static triangle geometries for instanced herds.
 * @module
 */

import * as THREE from 'three';
import { C, TRS } from './primitives.js';
import { GB, geometryOf } from './builder.js';
import { leaf, tube } from './animal-skin.js';
import { henHead, shadeHen as shade } from './animal-hen-head.js';

// ════════════════════════════════════════════════════════════════════════
//  A hen of a yard, in metres, facing +z and standing on y 0: a deep, boat-shaped feathered body carried breast-high,
//  an S-curved neck of layered hackles rising smoothly into a compact head with a two-part horn beak, a continuous red
//  serrated comb and pendant wattles; smooth folded wings with dark primary tips, an upright fanned tail, feathered
//  drumsticks, and slender tapered yellow shanks to four clawed toes that grip the ground. Cast in still poses for
//  instanced crowds (motion/animal-herd-cast.js): arithmetic only, so workers can cast it.
// ════════════════════════════════════════════════════════════════════════
const COATS = {
    // body, hackles, tail, wing tips: red-brown with golden hackles, white, black with a green sheen, grey
    brown: [0x8e4c26, 0xbc823a, 0x3b2d22, 0x5c341c],
    white: [0xe4dfd2, 0xede8da, 0xd8d3c6, 0xcac5b6],
    black: [0x3d3e44, 0x454c4a, 0x343b3e, 0x36363c],
    grey: [0x848076, 0xa29a8a, 0x45413b, 0x625e56],
  },
  CLAW = 0x564632, // dark horn toe tips
  SHANK = 0xcda438, // the bare scaly legs and toes
  BODY_Y = 0.228, // the body's middle over the ground standing, metres
  PITCH = -0.16, // the body carried breast up, radians (about x, front down positive)
  NECK_ROOT = [0, 0.042, 0.074], // where the neck emerges smoothly from the upper breast, in the body's frame
  HEAD = [0.352, 0.148], // the head's height and how far forward of the feet it is carried
  HIP = [0.042, -0.036, 0.004], // a hip in the body's frame (x to the side)
  THIGH = 0.102, // hip to hock, metres
  SHIN = 0.086, // hock to ankle
  FOOT_X = 0.044, // a foot's way out to the side
  STEP_LENGTH = 0.11, // how far a foot passes back under the body while it stands
  DUTY = 0.62, // the share of a stride a foot is on the ground
  LIFT = 0.035, // how high a foot is carried
  BOB = 0.7, // the share of a step the head is held still in the air before it is thrust on
  // pecking: the body's pitch and how far it is lowered, and the head's height, reach and bow
  STAND = { pitch: PITCH, drop: 0, head: [HEAD[0], HEAD[1], 0] },
  WATCH = { pitch: 0.04, drop: 0.004, head: [0.205, 0.19, 0.6] },
  STRIKE = { pitch: 0.36, drop: 0.012, head: [0.038, 0.215, 1.25] },
  PECK_STEPS = 8, // poses after standing in the peck's series
  SETTLE = { y: 0.118, head: [0.292, 0.12] }, // settled: body height and head drawn in
  REST_STEPS = 4, // poses after standing in each rest's series
  CHAIN = [0],
  _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _h = new THREE.Vector3(),
  _bodyM = new THREE.Matrix4(),
  _m = new THREE.Matrix4();

// The body's frame for a pose: up to its height, pitched and rolled.
const bodyFrame = pose => _bodyM.copy(TRS(0, pose.y, 0, 1, 1, 1, 0, pose.pitch, pose.roll));
const inBody = (B, x, y, z, out) => out.set(x, y, z).applyMatrix4(B);

// Continuous feathered torso, close-folded wings with dark primary tips, and an upright fanned tail, all in the body's frame.
function body(b, cols) {
  const [main, hackle, tailCol, tip] = cols;
  // Boat-shaped torso from fluffy rump under the tail through the concave back saddle to the full rounded breast
  tube(
    b,
    [
      [0.008, -0.158, 0, 0, 0, 0],
      [-0.006, -0.132, 0.062, 0.054, 0.062, 0, 2.05],
      [-0.01, -0.072, 0.08, 0.062, 0.08, 0, 2.1],
      [-0.004, 0.006, 0.082, 0.062, 0.084, 0, 2.1],
      [0.004, 0.076, 0.072, 0.058, 0.072, 0, 2.05],
      [0.008, 0.118, 0.046, 0.044, 0.044, 0, 2],
      [0.008, 0.142, 0, 0, 0, 0],
    ],
    {
      chain: CHAIN,
      sub: 2,
      around: 14,
      coat: (col, x, y, z, nx, ny, nz, a, v) => {
        // Golden/lighter hackle tint spills down the upper breast and shoulders; underbelly and rump fluff sit darker
        const cape = Math.max(0, (v - 0.56) * 2.2) * (0.45 + 0.55 * Math.max(0, ny * 0.5 + 0.5));
        const grain = 0.94 + 0.1 * hashNumber(Math.floor(v * 26) * 19 + Math.floor(a * 5));
        const bell = ny < -0.25 ? 0.84 : 1;
        shade(col, main, hackle, cape, grain * bell, 0);
      },
    },
  );
  // Folded wings: almond-shaped feathered shields curving neatly along each flank, plus tucked primary tips
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [0.006, -0.118, 0, 0, 0, 0, 2, -0.012],
        [0.01, -0.095, 0.014, 0.028, 0.026, 0, 2.1, -0.002],
        [0.014, -0.028, 0.024, 0.048, 0.052, 0, 2.15, 0.008],
        [0.016, 0.042, 0.023, 0.044, 0.048, 0, 2.1, 0.004],
        [0.018, 0.086, 0, 0, 0, 0, 2, -0.016],
      ],
      {
        x: s * 0.068,
        side: s,
        chain: CHAIN,
        sub: 2,
        around: 10,
        coat: (col, x, y, z, nx, ny, nz, a, v) => {
          const tipMix = Math.max(0, (0.34 - v) * 2.4);
          const bar = 0.93 + 0.1 * Math.sin(v * 28 + a * 2);
          shade(col, main, tip, tipMix, 0.92 * bar, 0);
        },
      },
    );
    // Primary flight-feather tips emerging cleanly from under the rear edge of the folded wing
    tube(
      b,
      [
        [0.008, -0.148, 0, 0, 0, 0, 2, -0.01],
        [0.006, -0.122, 0.011, 0.02, 0.018, 0, 2.2, -0.002],
        [0.006, -0.086, 0.014, 0.022, 0.022, 0, 2.1, 0.002],
        [0.006, -0.068, 0, 0, 0, 0, 2, -0.008],
      ],
      {
        x: s * 0.062,
        side: s,
        chain: CHAIN,
        sub: 1,
        around: 8,
        coat: col => shade(col, tip, tailCol, 0.35, 0.96, 0),
      },
    );
  }
  // Upright fanned tail: seven overlapping double-sided feathers arranged in a hen's inverted-V tent (broad in profile, V-fan from behind)
  const innerTail = tailCol.map(v => v * 0.86);
  for (let i = -3; i <= 3; i++) {
    const f = i / 3,
      af = Math.abs(f),
      len = 0.135 - af * 0.02,
      wide = 0.042 - af * 0.004,
      pitch = 0.96 - af * 0.24,
      splay = f * 0.34,
      // Feather spine rises up and back; its width runs across the side profile so the tail reads broad from the side and tapered from behind
      up = [Math.sin(splay) * 0.36, Math.sin(pitch), -Math.cos(pitch)],
      ul = Math.hypot(up[0], up[1], up[2]),
      ux = up[0] / ul,
      uy = up[1] / ul,
      uz = up[2] / ul,
      // Sideways normal tilts outward from the centreline in an inverted V
      fx = f === 0 ? 0.96 : Math.sign(f) * 0.88,
      fy = 0.28,
      fz = 0.24 + af * 0.18,
      across = [uy * fz - uz * fy, uz * fx - ux * fz, ux * fy - uy * fx],
      al = Math.hypot(across[0], across[1], across[2]) || 1,
      ax = across[0] / al,
      ay = across[1] / al,
      az = across[2] / al,
      front = [ay * uz - az * uy, az * ux - ax * uz, ax * uy - ay * ux],
      fl = Math.hypot(front[0], front[1], front[2]) || 1;
    leaf(
      b,
      [i * 0.0045, 0.022 - af * 0.01, -0.126 + af * 0.01],
      [ux, uy, uz],
      [ax, ay, az],
      [front[0] / fl, front[1] / fl, front[2] / fl],
      len,
      wide,
      0.06,
      0.88,
      af > 0.7 ? tip : tailCol,
      innerTail,
      0,
      0.12,
      true,
    );
  }
}

// Smooth S-curved neck of layered hackles bridging the upper breast seamlessly to the back of the head.
function neck(b, cols, from, to) {
  const [main, hackle] = cols,
    dy = to.y - from.y,
    dz = to.z - from.z,
    // Stand upright -> graceful S-curve (belly of neck bows slightly back then forward to skull); pecking -> extends cleanly
    sCurve = Math.max(0, Math.min(1, dy / 0.14)),
    p0y = from.y - 0.024,
    p0z = from.z - 0.018,
    p4y = to.y - 0.006,
    p4z = to.z - 0.014,
    p1y = p0y + dy * 0.26,
    p1z = p0z + dz * 0.24 - 0.004 * sCurve,
    p2y = p0y + dy * 0.6,
    p2z = p0z + dz * 0.54 - 0.014 * sCurve,
    p3y = p0y + dy * 0.86,
    p3z = p0z + dz * 0.82 - 0.006 * sCurve;
  tube(
    b,
    [
      [p0y - 0.018, p0z - 0.012, 0, 0, 0, 0],
      [p0y, p0z, 0.056, 0.056, 0.058, 0, 2.05], // broad hackle cape merging seamlessly into shoulders and breast
      [p1y, p1z, 0.044, 0.044, 0.046, 0, 2.05],
      [p2y, p2z, 0.03, 0.031, 0.031, 0, 2],
      [p3y, p3z, 0.022, 0.023, 0.022, 0, 2],
      [p4y, p4z, 0.018, 0.019, 0.018, 0, 2],
    ],
    {
      chain: CHAIN,
      sub: 2,
      around: 10,
      coat: (col, x, y, z, nx, ny, nz, a, v) => {
        // Blend smoothly from torso main plumage at the root into golden hackles up the neck
        const hackleMix = Math.min(1, 0.3 + v * 0.9);
        const grain = 0.94 + 0.1 * hashNumber(Math.floor(v * 20) * 13 + Math.floor(a * 4));
        shade(col, main, hackle, hackleMix, grain, 0);
      },
    },
  );
}

// A leg from its hip (in world space) to its foot at (x, lift, z): a smooth feathered drumstick blending from the belly
// down to the backward-bent hock, a slender tapered yellow shank, and four clawed toes gripping y = 0.
function leg(b, cols, hip, x, lift, z) {
  const s = x < 0 ? -1 : 1,
    foot = _b.set(x, lift + 0.01, z),
    dy = foot.y - hip.y,
    dz = foot.z - hip.z,
    dist = Math.hypot(dy, dz) || 1e-4,
    d = Math.min(THIGH + SHIN - 0.002, Math.max(Math.abs(THIGH - SHIN) + 0.01, dist)),
    uy = dy / dist,
    uz = dz / dist,
    along = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d),
    out = Math.sqrt(Math.max(0, THIGH * THIGH - along * along)),
    hockY = hip.y + uy * along - uz * out,
    hockZ = hip.z + uz * along + uy * out, // bent back: a bird's hock is its ankle
    ankleY = hip.y + uy * d,
    ankleZ = hip.z + uz * d,
    curl = lift > 0.004 ? 0.65 : 0.08,
    main = cols[0],
    tip = cols[3],
    yellow = C(SHANK),
    yellowDark = yellow.map(v => v * 0.84),
    clawCol = C(CLAW);
  // Feathered drumstick tapering cleanly from deep inside the lower flank down to the hock joint
  const topY = hip.y + 0.036,
    topZ = hip.z + 0.004,
    leanIn = (hip.x - x) * s;
  tube(
    b,
    [
      [topY + 0.01, topZ, 0.022, 0.024, 0.024, 0, 2, leanIn - 0.006],
      [topY - 0.006, topZ, 0.036, 0.038, 0.04, 0, 2.05, leanIn],
      [(topY + hockY) * 0.5, (topZ + hockZ) * 0.5 + 0.004, 0.028, 0.03, 0.032, 0, 2, leanIn * 0.5],
      [hockY + 0.018, hockZ + 0.004, 0.016, 0.017, 0.017, 0, 2, 0],
      [hockY - 0.004, hockZ, 0.009, 0.009, 0.009, 0, 2, 0],
    ],
    {
      x,
      side: s,
      chain: CHAIN,
      sub: 1,
      around: 10,
      coat: (col, px, py, pz, nx, ny, nz, a, v) => shade(col, main, tip, v * 0.4, 0.9, 0),
    },
  );
  // Bare scaly yellow shank from hock down to ankle
  tube(
    b,
    [
      [hockY + 0.004, hockZ, 0.0082, 0.0085, 0.0085, 0, 2],
      [(hockY + ankleY) * 0.5, (hockZ + ankleZ) * 0.5, 0.0058, 0.0062, 0.0062, 0, 2],
      [ankleY + 0.008, ankleZ, 0.0065, 0.0068, 0.0068, 0, 2],
      [ankleY - 0.004, ankleZ, 0.008, 0.008, 0.008, 0, 2],
    ],
    {
      x,
      side: s,
      chain: CHAIN,
      sub: 1,
      around: 8,
      coat: (col, px, py, pz, nx, ny, nz, a, v) => shade(col, yellowDark, yellow, 0.5 + 0.5 * v, 1, 1),
    },
  );
  // Four tapered toes with dark horn claws: three splayed ahead and one hallux behind
  for (const [turn, len] of [
    [-0.44, 0.048],
    [0, 0.056],
    [0.44, 0.048],
    [Math.PI, 0.026],
  ]) {
    const drop = Math.min(ankleY - 0.0025, len * Math.sin(curl)),
      reach = len * Math.cos(curl);
    b.M = _m.copy(TRS(x, ankleY, ankleZ, 1, 1, 1, turn));
    tube(
      b,
      [
        [0, 0, 0.0048, 0.0048, 0.0046, 0, 2],
        [-drop * 0.65, reach * 0.55, 0.0036, 0.0036, 0.0034, 0, 2],
        [-drop, reach * 0.88, 0.0024, 0.0024, 0.0022, 0, 2],
        [-drop - 0.001, reach + 0.004, 0, 0, 0, 0],
      ],
      {
        chain: CHAIN,
        sub: 1,
        around: 6,
        coat: (col, px, py, pz, nx, ny, nz, a, v) => shade(col, yellow, clawCol, v > 0.78 ? (v - 0.78) * 4.5 : 0, 1, 1),
      },
    );
  }
  b.M = null;
}

// A hen of coat c in pose p as a plain geometry: its position, normal, colour and tag arrays.
function henGeometry(c, p) {
  const b = new GB(),
    B = bodyFrame(p),
    cols = c.map(h => C(h));
  b.tg = [];
  b.tv = 0;
  b.M = B;
  body(b, cols);
  b.M = null;
  const from = inBody(B, NECK_ROOT[0], NECK_ROOT[1], NECK_ROOT[2], _h),
    to = _a.set(0, p.head[0], p.head[1]);
  neck(b, cols, from, to);
  b.M = _m.copy(TRS(0, p.head[0], p.head[1], 1, 1, 1, 0, p.head[2]));
  henHead(b, cols);
  b.M = null;
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1;
    leg(b, cols, inBody(B, s * HIP[0], HIP[1], HIP[2], _h), s * FOOT_X, p.feet[k][1], p.feet[k][0]);
  }
  const geo = geometryOf(b.parts(true));
  b.release();
  return geo;
}

// A pose: the body's height, pitch and roll; the head's height, reach and bow; each foot's [z, lift].
const standing = () => ({
  y: BODY_Y,
  pitch: PITCH,
  roll: 0,
  head: [HEAD[0], HEAD[1], 0],
  feet: [
    [0.01, 0],
    [-0.01, 0],
  ],
});

// The walk at moment `phase` (0 to 1) of its stride, which carries it STEP_LENGTH / DUTY metres.
function walking(phase) {
  const p = standing(),
    stride = STEP_LENGTH / DUTY,
    step = (phase * 2) % 1, // the head bobs once a step, two steps a stride
    hold = (BOB * stride) / 2; // how far the body passes under the held head
  p.feet = [0, 0.5].map(offset => {
    const f = (phase + offset) % 1;
    if (f < DUTY) return [STEP_LENGTH / 2 - (STEP_LENGTH * f) / DUTY, 0];
    const u = (f - DUTY) / (1 - DUTY);
    return [-STEP_LENGTH / 2 + STEP_LENGTH * u, LIFT * Math.sin(Math.PI * u)];
  });
  p.y = BODY_Y + 0.006 * Math.cos(phase * 4 * Math.PI);
  p.roll = 0.05 * Math.sin(phase * 2 * Math.PI);
  const thrust = step < BOB ? 0 : (step - BOB) / (1 - BOB),
    ease = thrust * thrust * (3 - 2 * thrust);
  p.head[1] = HEAD[1] + hold / 2 - (step < BOB ? (step / BOB) * hold : hold * (1 - ease));
  p.head[0] = HEAD[0] + 0.006 * Math.sin(step * Math.PI);
  return p;
}

// A rest at f (0 standing, 1 its full): pecking at the ground, or settled on its belly.
function resting(rest, f) {
  const p = standing(),
    e = f * f * (3 - 2 * f);
  if (rest === 'peck') {
    const [a, b, u] = f <= 0.5 ? [STAND, WATCH, f * 2] : [WATCH, STRIKE, f * 2 - 1];
    p.pitch = a.pitch + (b.pitch - a.pitch) * u;
    p.y = BODY_Y - a.drop - (b.drop - a.drop) * u;
    p.head = [0, 1, 2].map(i => a.head[i] + (b.head[i] - a.head[i]) * u);
  } else {
    p.y = BODY_Y + (SETTLE.y - BODY_Y) * e;
    p.pitch = PITCH * (1 - 0.6 * e);
    p.head = [p.head[0] + (SETTLE.head[0] - p.head[0]) * e, p.head[1] + (SETTLE.head[1] - p.head[1]) * e, 0];
    p.feet = [
      [0.01 - 0.03 * e, 0],
      [-0.01 - 0.03 * e, 0],
    ];
  }
  return p;
}

/**
 * Create a hen pose caster for an instanced herd (`motion/animal-herd-cast.js`).
 * @param {{ coat?: 'brown' | 'white' | 'black' | 'grey', moments: number, rests: string[] }} options
 * @returns {{ skins: THREE.BufferGeometry[], skin: () => THREE.BufferGeometry, frames: (cast: () => unknown) => { rests: unknown[][], walk: { frames: unknown[], stride: number } } }}
 */
function henHerd({ coat, moments, rests }) {
  const c = COATS[coat] ?? COATS.brown;
  let pose = standing();
  const now = () => henGeometry(c, pose),
    stood = now();
  return {
    skins: [stood, stood],
    skin: now,
    frames: cast => {
      const castIn = p => {
        pose = p;
        return cast();
      };
      return {
        rests: rests.map(rest => {
          const steps = rest === 'peck' ? PECK_STEPS : REST_STEPS;
          return Array.from({ length: steps + 1 }, (_, k) => castIn(resting(rest, k / steps)));
        }),
        walk: { frames: Array.from({ length: moments }, (_, k) => castIn(walking(k / moments))), stride: STEP_LENGTH / DUTY },
      };
    },
  };
}

export { henHerd };
