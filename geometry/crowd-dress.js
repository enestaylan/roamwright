/**
 * Procedural over-clothes and carried gear for instanced crowd figures (aprons, baskets,
 * sacks, caps, fur mantles, armour straps, satchels, swords, shields, and firewood billets),
 * output as worker-safe `GB.parts(true)` typed arrays ready for `crowdArrays`.
 * @module
 */

import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { lerp, sstep, TAU } from '../math/scalar.js';
import { CLOAK, SHOULDERS } from '../motion/figure-bones.js';
import { GRIP_RISE, GRIP_U, GRIP_V } from '../motion/figure-fingers.js';
import { GB } from './builder.js';
import { capFn, loft, sculptMesh } from './figure-sculpt.js';
import { HANGS, KIND, garmentTag } from './garment-tags.js';
import { C, plainUnitShapes, stick, TRS } from './primitives.js';
import { CROWD_DYE } from './crowd-weld.js';

const BEARER = ' bearer';
const SATCHEL = { x: 0.215, z: 0.035 }; // metres right and forward of pelvis centre
const defaultHash = createHash(42);

/** Dimensions of a split firewood billet carried by fire-tending camp roles (radius and half-length, metres). */
export const FIREWOOD = { r: 0.019, half: 0.21 };

/**
 * Returns whether a crowd look kind carries a firewood billet on its cloak bone for kneeling fire-tending poses.
 * @param {string} kind Crowd look kind name.
 * @returns {boolean}
 */
export function carriesFirewood(kind) {
  return kind === 'sapper';
}

/**
 * Builds the procedural accessories worn or carried by a crowd figure kind (`apron`, `basket`, `sack`,
 * `cap`, `fur`, `soldier`, `trooper`, `raider`, `sapper`, or `<kind> bearer`) as `GB.parts(true)` arrays,
 * or `null` when the kind carries nothing over its base garment.
 *
 * @param {string} look Crowd look kind name (with optional `' bearer'` suffix to omit right-hand weapon).
 * @param {number} sx Half-breadth of the figure's shoulders in metres.
 * @param {number|boolean} [low=0] Non-zero for simplified medium/light detail meshes.
 * @param {object} [options]
 * @param {(x: number, y: number, salt?: number) => number} [options.hash] Seeded 2D hash returning `[0, 1)` for fur lock placement.
 * @param {number} [options.dyeColor=CROWD_DYE] Marker hex colour replaced by the crowd's tunic tint slot.
 * @param {(kind: string) => boolean} [options.hasFirewood=carriesFirewood] Predicate for whether a kind carries firewood.
 * @returns {object|null} Typed-array part set from `GB.parts(true)`, or `null` if empty.
 */
export function crowdAccessoryParts(look, sx, low = 0, { hash = defaultHash, dyeColor = CROWD_DYE, hasFirewood = carriesFirewood } = {}) {
  const U = plainUnitShapes();
  const bearer = look.endsWith(BEARER),
    kind = bearer ? look.slice(0, -BEARER.length) : look;
  const g = new GB();
  g.sk = [];
  g.sk2 = [];
  g.skw = [];
  const belt = C(0x574034),
    iron = C(0x767777),
    flax = C(0xb29e7b),
    leatherTag = low ? 0 : garmentTag(0.3, KIND.leather),
    linenTag = low ? 0 : garmentTag(HANGS, KIND.linen),
    plateTag = low ? 0 : garmentTag(0, KIND.plate);
  if (!low) {
    g.tg = [];
    g.tags = new Map([
      [belt, leatherTag],
      [iron, plateTag],
      [flax, linenTag],
    ]);
  }
  const ring = (y, rx, rz, cx, cz, shade, bone = 0) => [y, rx, rz, cx, cz, shade, bone];
  if (kind === 'apron') {
    g.tv = linenTag;
    const rings = [
      ring(1.35, 0.067, 0.025, 0, 0.146, flax),
      ring(1.22, 0.088, 0.043, 0, 0.12, flax),
      ring(1.04, 0.126, 0.063, 0, 0.087, flax),
      ring(0.96, 0.155, 0.08, 0, 0.088, flax),
      ring(0.78, 0.171, 0.092, 0, 0.092, C(0xa48d6d)),
      ring(0.57, 0.179, 0.121, 0, 0.09, C(0x918063)),
    ];
    loft(g, 0, 0, 0, rings, low ? 8 : 14, {
      a0: 0.37,
      a1: Math.PI - 0.37,
      fold: (v, a) => 1 + v * 0.038 * Math.cos(a * 11),
      sk: (y, a) => [0, Math.cos(a) < 0 ? 6 : 8, 1 - 0.38 * sstep(0.98, 0.57, y)],
    });
    for (const s of [-1, 1]) {
      stick(g, [s * 0.063, 1.338, 0.159], [s * 0.074, 1.486, 0.048], 0.018, flax);
      stick(g, [s * 0.074, 1.486, 0.048], [s * 0.095, 1.4, -0.096], 0.018, flax);
    }
    g.add(U.cyl16, flax, TRS(0, 0.99, 0.006, 0.35, 0.025, 0.262));
  }
  if (kind === 'basket' || kind === 'sack') {
    g.bone = 13;
    const x = -sx - 0.048,
      y = 0.71,
      h = 0.016;
    if (kind === 'sack') {
      g.tv = linenTag;
      loft(
        g,
        x,
        y,
        0,
        [
          ring(0.004, 0.021, 0.019, 0.045, 0.015, flax, 13),
          ring(-0.035, 0.014, 0.018, 0.052, 0.018, belt, 13),
          ring(-0.075, 0.065, 0.055, 0.039, 0.018, flax, 13),
          ring(-0.155, 0.117, 0.094, 0.008, 0.02, flax, 13),
          ring(-0.255, 0.101, 0.081, 0.005, 0.023, flax, 13),
          ring(-0.293, 0.003, 0.003, 0.018, 0.024, belt, 13),
        ],
        low ? 8 : 14,
        { fold: (v, a) => 1 + (1 - 0.4 * v) * 0.1 * (Math.cos(a * 7 + v) + 0.25 * Math.sin(a * 11)) },
      );
    } else {
      const wicker = C(0x9e7848),
        pale = C(0xc3a476),
        inside = C(0x4c3824),
        N = low ? 12 : 22;
      const bowl = [
        ring(-0.275, 0.09, 0.068, 0, h, belt, 13),
        ring(-0.256, 0.105, 0.083, 0, h, wicker, 13),
        ring(-0.199, 0.126, 0.099, 0, h, wicker, 13),
        ring(-0.119, 0.14, 0.109, 0, h, pale, 13),
        ring(-0.115, 0.133, 0.104, 0, h, pale, 13),
        ring(-0.13, 0.122, 0.095, 0, h, inside, 13),
      ];
      loft(g, x, y, 0, bowl, N, { fold: (v, a) => 1 + 0.024 * Math.cos(a * 11 + v * 1.1) });
      g.add(U.cyl, inside, TRS(x, y - 0.25, h, 0.19, 0.012, 0.152));
      if (!low)
        for (let i = 0; i < 7; i++) {
          const v = i / 7,
            ry = -0.252 + v * 0.127,
            rx = 0.106 + v * 0.035,
            rz = 0.083 + v * 0.026,
            col = i % 2 ? wicker : pale;
          loft(
            g,
            x,
            y,
            0,
            [
              ring(ry, rx, rz, 0, h, col, 13),
              ring(ry + 0.004, rx + 0.005, rz + 0.005, 0, h, col, 13),
              ring(ry + 0.009, rx + 0.002, rz + 0.002, 0, h, col, 13),
            ],
            N,
          );
        }
      const handle = a => [x + 0.046 * Math.sin(a), y - 0.128 + 0.132 * Math.cos(a), h + 0.103 * Math.sin(a)];
      const steps = low ? 7 : 12;
      for (let i = 0; i < steps; i++)
        stick(g, handle(-Math.PI / 2 + (Math.PI * i) / steps), handle(-Math.PI / 2 + (Math.PI * (i + 1)) / steps), 0.017, pale);
    }
  }
  g.tv = 0;
  if (kind === 'soldier' || kind === 'trooper') {
    const plate = C(0x64595a);
    g.tv = plateTag;
    for (const s of [-1, 1]) {
      const b = s < 0 ? 3 : 5;
      loft(
        g,
        s * sx,
        1.43,
        0,
        [ring(-0.43, 0.042, 0.044, 0, 0, plate, b), ring(-0.49, 0.038, 0.04, 0, 0, belt, b), ring(-0.576, 0.034, 0.035, 0, 0, plate, b)],
        low ? 7 : 10,
      );
      stick(g, [s * 0.13, 1.443, 0.122], [s * 0.09, 1.25, 0.146], 0.025, belt);
    }
  }
  g.tv = 0;
  if (kind === 'soldier' || kind === 'trooper' || kind === 'sapper') {
    // Baldric over the left shoulder to the right hip, sword belt, and sheathed sword at the left hip.
    stick(g, [-0.14, 1.44, 0.122], [-0.05, 1.29, 0.149], 0.031, belt);
    stick(g, [-0.05, 1.29, 0.149], [0.162, 1.014, 0.098], 0.031, belt);
    stick(g, [-0.16, 0.997, 0.046], [-0.25, 0.517, -0.21], 0.055, belt);
    stick(g, [-0.16, 1.095, 0.101], [-0.16, 0.985, 0.038], 0.033, iron);
    g.add(U.box, iron, TRS(-0.16, 0.98, 0.055, 0.105, 0.016, 0.028, 0.35, -0.3));
  }
  if (kind === 'sapper') {
    // Field satchel at the right hip where the baldric ends: a flat hide bag, fuller below, with a top flap.
    const hide = C(0x5e4a36);
    g.tv = leatherTag;
    loft(
      g,
      SATCHEL.x,
      0,
      SATCHEL.z,
      [
        ring(1.005, 0.028, 0.07, 0, 0, belt),
        ring(0.99, 0.04, 0.092, 0, 0, belt),
        ring(0.955, 0.046, 0.098, 0, 0, hide),
        ring(0.87, 0.05, 0.102, 0, 0, hide),
        ring(0.835, 0.036, 0.084, 0, 0, hide),
        ring(0.826, 0.004, 0.004, 0, 0, hide),
      ],
      low ? 6 : 10,
    );
    g.tv = 0;
  }
  if (kind === 'fur') {
    const base = C(0x615346),
      light = C(0x7f705f),
      lining = C(0x524336);
    const a0 = Math.PI - 1.08,
      a1 = TAU + 1.08,
      N = low ? 16 : 29;
    const mantle = [
      ring(1.55, 0.091, 0.089, 0, -0.017, base),
      ring(1.49, 0.204, 0.143, 0, -0.015, light),
      ring(1.415, 0.28, 0.19, 0, -0.02, light),
      ring(1.32, 0.277, 0.182, 0, -0.029, base),
      ring(1.232, 0.247, 0.18, 0, -0.034, lining),
    ];
    loft(g, 0, 0, 0, mantle, N, {
      a0,
      a1,
      fold: (v, a) => 1 + v * (0.054 * Math.cos(a * 13 + 0.6) + 0.036 * Math.sin(a * 23)),
    });
    // Overlapping locks break up the outline and give the fleece a direction.
    for (let i = 0; i < N; i++) {
      const a = lerp(a0, a1, (i + 0.5) / N),
        x = Math.cos(a),
        z = Math.sin(a);
      const q = hash(i, 1, 37),
        tone = lerp(0.76, 1.2, q);
      g.add(
        U.sph,
        dim(q < 0.37 ? base : light, tone),
        TRS(
          x * 0.249,
          1.245 + (q - 0.5) * 0.063,
          z * 0.179 - 0.036,
          0.035 + q * 0.025,
          0.083 + q * 0.069,
          0.035,
          Math.PI / 2 - a,
          -0.14,
          0.15 * Math.sin(a * 4),
        ),
      );
    }
    stick(g, [-0.081, 1.449, 0.099], [0.079, 1.423, 0.102], 0.015, belt);
    g.add(U.sph, C(0xa48d6d), TRS(0.02, 1.436, 0.104, 0.053, 0.023, 0.021, 0, 0, -0.13));
  }
  if (hasFirewood(kind)) {
    // Firewood billet held across the right fist, skinned to the cloak bone so crowd posing shows it when kneeling at a fire.
    const x = sx - GRIP_U - FIREWOOD.r,
      y = SHOULDERS + GRIP_V + GRIP_RISE * FIREWOOD.r,
      bark = C(0x5b4733);
    g.bone = CLOAK;
    stick(g, [x, y, -FIREWOOD.half], [x, y, FIREWOOD.half], 2 * FIREWOOD.r, bark);
    if (!low) g.add(U.cyl6, C(0x9c8462), TRS(x, y, FIREWOOD.half, 2 * FIREWOOD.r * 0.86, 0.004, 2 * FIREWOOD.r * 0.86, 0, Math.PI / 2));
    g.bone = 0;
  }
  if ((kind === 'trooper' || kind === 'raider') && !bearer) {
    // Right-hand weapon: a straight shortsword for troopers, or a curved sabre for raiders.
    const x = sx + 0.048,
      steel = C(0x9fa2a6);
    g.tags?.set(steel, plateTag);
    g.bone = 14;
    stick(g, [x, 0.71, -0.07], [x, 0.71, 0.08], 0.017, belt);
    g.add(U.box, iron, TRS(x, 0.71, 0.09, 0.1, 0.022, 0.022));
    if (kind === 'trooper') {
      g.add(U.box, steel, TRS(x, 0.71, 0.4, 0.011, 0.046, 0.6));
      g.add(U.box, steel, TRS(x, 0.71, 0.72, 0.009, 0.03, 0.06, 0, Math.PI / 4));
    } else {
      g.add(U.box, steel, TRS(x, 0.716, 0.3, 0.01, 0.04, 0.4, 0, -0.06));
      g.add(U.box, steel, TRS(x, 0.755, 0.62, 0.01, 0.055, 0.3, 0, -0.26));
      g.add(U.box, steel, TRS(x, 0.815, 0.8, 0.009, 0.04, 0.12, 0, -0.5));
    }
  }
  if (kind === 'trooper' || kind === 'raider') {
    // Round shield strapped to the left forearm, painted in the unit's tint colour with an iron rim and boss.
    const sy = 0.86,
      shieldX = -sx - 0.1,
      wide = kind === 'trooper' ? 0.62 : 0.5;
    g.bone = 3;
    g.tv = kind === 'raider' ? leatherTag : 0;
    g.add(U.cyl16, C(dyeColor), TRS(shieldX, sy, 0.02, wide, 0.022, wide, 0, 0, Math.PI / 2));
    g.tv = 0;
    g.add(U.cyl16, iron, TRS(shieldX + 0.004, sy, 0.02, wide + 0.03, 0.012, wide + 0.03, 0, 0, Math.PI / 2));
    g.add(U.sph, iron, TRS(shieldX - 0.02, sy, 0.02, 0.05, 0.1, 0.1));
  }
  if (kind === 'cap') {
    g.bone = 1;
    const shade = C(0xb400b4);
    if (!low) g.tv = garmentTag(0, KIND.wool);
    g.oy = 1.676;
    g.sculpt(
      sculptMesh(
        'crowd:cap:' + low,
        low ? 4 : 8,
        capFn(0.101, 0.127, 0.115, 0.023, -0.005, 0, null, { k: (x, y) => 1 + 0.055 * Math.cos(x * 8) * Math.max(0, y) }),
      ),
      shade,
      shade,
      (x, y, z) => y < 0.18 - 0.16 * Math.max(0, -z),
    );
    g.oy = 0;
    loft(
      g,
      0,
      0,
      -0.004,
      [ring(1.694, 0.1, 0.111, 0, 0, shade, 1), ring(1.707, 0.101, 0.113, 0, 0, shade, 1), ring(1.723, 0.101, 0.114, 0, 0, shade, 1)],
      low ? 12 : 20,
    );
  }
  return g.p.length ? g.parts(true) : null;
}
