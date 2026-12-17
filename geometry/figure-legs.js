/**
 * A person's legs: each one surface lofted from the hip down, bending smoothly at the knee, and the boots.
 * @module
 */
import { lerp, sstep } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { C } from './primitives.js';
import { loft } from './figure-sculpt.js';
import { SMOOTH, creases, falls, folded, pouch, refined } from './cloth-folds.js';
import { BOOT_HEEL, BOOT_TOE, HIPS, LEG_L, LEG_R, SHIN_L, SHIN_R } from '../motion/figure-bones.js';
import { HORIZ } from './figure-gear.js';
import { along, edged, legGirth } from './figure-limbs.js';

// A person's legs (figure-body.js): each one surface lofted from the hip down, bending smoothly at the knee, its
// rings following the muscles under the trouser leg, which on a near body hangs as cloth does; and the boots.

const FINE = true;
// The leg from the hip's joint down to where the boot begins, for a girth of 1: height below the joint, half-width, half-depth,
// how far out from the bone's line its middle lies and how far forward, and how much of the ring the shin carries. The thigh's
// top takes its width from the hips (legs), and comes down to these by THIGH_OWN below the joint.
const KNEE = -0.46,
  THIGH_OWN = -0.2,
  THIGH_DEEP = 1.2, //   the thigh's top is deeper than it is wide: its front carries on the belly's, the seat stands a little over its back
  THIGH_BACK = -0.008, // and its middle lies a little behind the joint
  LEG = [
    [-0.06, 0.084, 0.09, 0, 0.003, 0, FINE],
    [-0.13, 0.081, 0.09, 0.002, 0.01, 0], //   the thigh's muscles, forward of the bone
    [-0.22, 0.073, 0.083, 0.003, 0.012, 0, FINE],
    [-0.31, 0.063, 0.071, 0.002, 0.009, 0],
    [-0.385, 0.056, 0.061, 0, 0.003, 0.15],
    [-0.435, 0.054, 0.058, 0, 0.009, 0.4, FINE], // the kneecap
    [KNEE - 0.015, 0.0535, 0.055, 0, 0.004, 0.55],
    [-0.52, 0.051, 0.054, 0.001, -0.003, 0.85],
  ],
  // the shin in a trouser leg down to the boot's top, and the boot from its top to the ankle
  BOOT_TOP = -0.548,
  TUCK = [-0.545, 0.0515, 0.056, 0.001, -0.006],
  BOOT = [
    [BOOT_TOP, 0.058, 0.064, 0.001, -0.007],
    [-0.6, 0.057, 0.068, 0.002, -0.016], // the calf's belly, behind the bone
    [-0.67, 0.051, 0.06, 0.001, -0.013, FINE],
    [-0.75, 0.045, 0.051, 0, -0.005, FINE],
    [-0.82, 0.042, 0.048, 0, -0.002], //    the ankle
    [-0.868, 0.042, 0.052, 0, 0.004],
  ],
  // Bare calf, Achilles tendon and ankle. It grows directly from the knee, with no tucked trouser or boot rim.
  CALF = [
    [-0.55, 0.053, 0.06, 0.002, -0.007],
    [-0.61, 0.055, 0.066, 0.003, -0.016],
    [-0.68, 0.049, 0.055, 0.002, -0.014],
    [-0.76, 0.033, 0.042, 0.001, -0.008],
    [-0.83, 0.032, 0.036, 0.002, -0.003],
    [-0.868, 0.033, 0.042, 0.002, 0.004],
  ],
  // The boot's foot, heel to toe: how far before the leg's line, half-width, and how high its top stands off the ground.
  GROUND = -0.934, // the ground under the hip's joint
  SOLE = 0.02, //     how thick the sole is,
  WELT = 0.004, //    and how far it stands out round the foot
  FOOT = [
    [-0.066, 0.016, 0.03],
    [-0.058, 0.031, 0.07, FINE],
    [-0.03, 0.038, 0.1],
    [0.02, 0.04, 0.104], // the instep
    [0.07, 0.045, 0.08, FINE],
    [0.12, 0.049, 0.062], // the ball of the foot
    [0.165, 0.045, 0.052, FINE],
    [0.19, 0.034, 0.044],
    [0.2, 0.016, 0.018],
  ],
  FOOT_FLAT = 2.4, //  how soon a ring of the foot's upper reaches the floor as it goes round under
  FOOT_MID = (BOOT_TOE - BOOT_HEEL) / 2, // the middle of the sole, before the leg's line, and half its length
  FOOT_HALF = (BOOT_TOE + BOOT_HEEL) / 2 - WELT;

// A thigh's top takes half the hips' width, so that the trouser legs come out of the hips' own line and meet at the fork,
// THIGH_GAP apart; its middle is then not quite under the joint.
const FORK_SQUARE = 3.6, // the power of a trouser leg's section at its top, on the side toward the other leg (2 is round)
  THIGH_GAP = 0.003,
  THIGH_OUT = 0.004; // how far the thigh stands out past the hip beside it

// How a near body's trouser leg hangs (the far bodies' keep the leg's own line): how far it stands off the leg at heights below
// the hip's joint (metres), its creases behind and under the knee and from the fork across the thigh, its long folds down
// the thigh, how it pouches over the boot's top it is tucked into, and the bands of closer rings these need. And its boot: a top
// turned down ([how tall, how far it stands off the leg of the boot]), and the creases where it bends over the ankle.
const TROUSERS = {
    slack: [
      [-0.02, 0],
      [-0.13, 0.004],
      [-0.3, 0.008],
      [KNEE, 0.008],
      [-0.52, 0.011],
    ],
    knee: { at: KNEE - 0.012, span: [0.065, 0.07], wave: 0.045, deep: 0.008, side: -Math.PI / 2, round: 0.5 },
    fork: { at: -0.085, span: [0.11, 0.06], wave: 0.075, deep: 0.006, round: 0.05, lean: 0.9 },
    falls: { from: -0.1, to: -0.4, n: 2, deep: 0.004, full: 0.5 },
    over: { tall: 0.07, out: 0.009 },
    bands: [
      [-0.03, -0.18, 0.038],
      [-0.4, -0.535, 0.015],
    ],
  },
  BOOT_NEAR = {
    cuff: [0.032, 0.0028],
    lip: 0.004,
    ankle: { at: -0.8, span: [0.045, 0.05], wave: 0.04, deep: 0.005, side: Math.PI / 2, round: 0.55, lean: 0.25 },
    bands: [[-0.752, -0.85, 0.0135]],
  },
  LEG_SEED = 0x1e65eed;
// What a near body's trouser leg and boot stand out of the leg's own line by (the relief its loft is given), for the leg on
// the side s.
function legCloth(s, rand) {
  const cloth = folded(
      [
        creases(TROUSERS.knee, rand),
        creases({ ...TROUSERS.fork, side: s < 0 ? Math.PI / 4 : (3 * Math.PI) / 4 }, rand), // toward the other leg, and forward
        falls(TROUSERS.falls, rand),
        pouch({ at: BOOT_TOP, ...TROUSERS.over }, rand),
      ],
      -0.02,
      0.04,
    ),
    ankle = creases(BOOT_NEAR.ankle, rand),
    shaft = BOOT_TOP - BOOT_NEAR.cuff[0] - 0.004;
  return {
    relief: (y, a) => (y > BOOT_TOP ? cloth.relief(y, a) : y < shaft ? ankle.relief(y, a) : 0),
    crease: (y, a) => (y > BOOT_TOP ? cloth.tight(y, a) : 0),
  };
}
// Legs: thigh to ankle in one surface, bending at the knee, the trouser leg tucked into a boot with a foot and a sole.
function legs(fig) {
  const { body, w, fem, lx, boot, lod } = fig,
    bare = fig.L.barefoot,
    c2 = bare && fig.L.legs === 'bare' ? fig.skin : fig.c2,
    sole = C(0x09090b),
    girth = legGirth(w, fem, fig.gaunt),
    top = (fig.trunk.hipX + THIGH_OUT - THIGH_GAP) / 2,
    topX = THIGH_GAP + top - lx, // where the thigh's top has its middle, from the joint (inward is less)
    near = !lod,
    legRows = near && !bare ? refined(LEG, TROUSERS.bands) : LEG,
    bootRows = bare ? CALF : near ? refined(BOOT, BOOT_NEAR.bands) : BOOT,
    rand = mulberry32(fig.seed ^ LEG_SEED);
  for (const [s, upper] of [
    [-1, LEG_L],
    [1, LEG_R],
  ]) {
    const lower = upper === LEG_L ? SHIN_L : SHIN_R,
      bones = low => [low < 0.5 ? upper : lower, low < 0.5 ? lower : upper, low < 0.5 ? 1 - low : low],
      rings = [
        [0.03, top * 0.92, top * THIGH_DEEP * 0.92, s * topX, THIGH_BACK, c2, 0, upper, 0.55],
        [-0.01, top, top * THIGH_DEEP, s * topX, THIGH_BACK, c2, upper],
      ];
    for (const [y, rx, rz, out, fwd, low, fine] of legRows) {
      if (fig.L.legEnd === 'knee' && y < KNEE - 0.015) break;
      const own = sstep(-0.02, THIGH_OWN, y), // the thigh comes down from the hips' width and depth to its own
        slack = near && !bare ? along(TROUSERS.slack, y) : 0,
        ring = [
          y,
          lerp(top, rx * girth, own) + slack,
          lerp(top * THIGH_DEEP, rz * girth, own) + slack,
          s * lerp(topX, out * girth, own),
          lerp(THIGH_BACK, fwd * girth, own),
          c2,
          ...bones(low),
        ];
      if (fine) ring.fine = true;
      rings.push(ring);
    }
    if (fig.L.legEnd === 'knee') {
      rings.push(
        [KNEE - 0.029, 0.046 * girth, 0.047 * girth, 0, 0.002, fig.skin, lower],
        [KNEE - 0.036, 0.001, 0.001, 0, 0, fig.skinD, lower],
      );
      loft(body, s * lx, HIPS, 0, rings, 12, { joined: true });
      continue;
    }
    if (!bare) {
      rings.push([TUCK[0], TUCK[1] * girth, TUCK[2] * girth, s * TUCK[3], TUCK[4] * girth, c2, lower]);
      rings[rings.length - 1].fine = true;
    }
    for (const [y, rx, rz, out, fwd, fine] of bootRows) {
      const ring = [y, rx * girth, rz * girth, s * out, fwd * girth, bare ? fig.skin : boot, lower];
      if (fine) ring.fine = true;
      if (!bare && near && y === BOOT_TOP) {
        // the boot's top: its leather's thickness, and the top turned down over the leg of the boot
        const [tall, off] = BOOT_NEAR.cuff;
        rings.push(
          edged(ring, y + 0.001, -BOOT_NEAR.lip, boot),
          edged(ring, y, off, boot),
          edged(ring, y - tall, off, boot),
          edged(ring, y - tall - 0.002, 0, boot),
        );
        continue;
      }
      rings.push(ring);
    }
    const cloth = near && !bare ? legCloth(s, rand) : null;
    loft(body, s * lx, HIPS, 0, rings, 12, {
      joined: true,
      relief: cloth?.relief,
      crease: cloth?.crease ?? SMOOTH,
      // the trouser legs' tops are fuller toward each other than a thigh's round, as cloth lies across the fork
      lay: (p, a, ring) => {
        const c = Math.cos(a),
          power = lerp(FORK_SQUARE, 2, sstep(0, THIGH_OWN, ring[0]));
        if (power > 2.001 && c * s < 0)
          for (const i of [0, 2]) {
            const mid = ring[i ? 4 : 3];
            p[i] = mid + (p[i] - mid) * Math.pow(Math.pow(Math.abs(c), power) + Math.pow(Math.abs(Math.sin(a)), power), -1 / power);
          }
      },
    });
    if (fig.L.legEnd !== 'ankle') foot(body, s * lx, lower, girth, bare ? fig.skin : boot, sole, bare);
  }
}
// A boot's foot under the leg at x, on its shin's bone: the upper lofted from heel to toe, flat on a sole that stands a
// welt's width out round it.
function foot(body, x, bone, girth, boot, sole, bare) {
  const floor = GROUND + (bare ? 0.001 : SOLE),
    wide = 0.4 + 0.6 * girth; // a heavy leg stands on a broader foot, though not as much broader
  body.M = HORIZ; // the upper's rings stand along z: their depth is the foot's height, and falls as y rises
  loft(
    body,
    x,
    0,
    -HIPS,
    FOOT.map(([z, half, high, fine]) => {
      const ring = [bare && z > 0.12 ? 0.12 + (z - 0.12) * 0.54 : z, half * wide, high / 2, 0, -(floor + high / 2), boot, bone];
      if (fine) ring.fine = true;
      return ring;
    }),
    10,
    {
      joined: true,
      // flat on the sole: the lower half of each ring comes down to the floor at once, a little rounded at the welt
      lay: (p, a, ring) => {
        const down = Math.sin(a);
        if (down > 0) p[2] = ring[4] + ring[2] * Math.min(1, down * FOOT_FLAT);
      },
    },
  );
  if (bare) {
    // Five toes grow from the ball. The great toe is on the inside of each foot.
    for (let i = 0; i < 5; i++) {
      const across = Math.sign(x) * (i * 0.017 - 0.03) * wide;
      const radius = (0.012 - 0.001 * i) * wide;
      loft(
        body,
        x + across,
        0,
        -HIPS,
        [0, 0.3, 0.75, 1].map((t, j) => {
          const r = radius * [0.72, 1, 0.88, 0.2][j];
          return [0.128 + t * (0.07 - i * 0.007), r, r, 0, -floor - radius, boot, bone];
        }),
        8,
        { joined: true },
      );
    }
  }
  body.M = null;
  if (bare) return;
  const half = FOOT[5][1] * wide + WELT,
    edge = (y, k) => [y, half * k, (FOOT_HALF + WELT) * k, 0, FOOT_MID, sole, bone],
    welt = edge(GROUND + SOLE - 0.004, 1);
  welt.fine = true;
  loft(body, x, HIPS, 0, [edge(GROUND + SOLE, 0.96), welt, edge(GROUND, 1), edge(GROUND, 0.02)], 12, {
    joined: true,
    lay: (p, a) => {
      p[0] *= lerp(0.74, 1, sstep(-1, 0.35, Math.sin(a))); // narrower at the heel than at the ball
    },
  });
}

export { legs };
