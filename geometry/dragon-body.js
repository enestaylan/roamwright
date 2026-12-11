/**
 * A dragon's body (`dragon-form.js` holds its proportions, `dragon-wing.js` its wings): its skinned trunk, neck and tail, its
 * head with its horns and eyes, the plates along its back, and its four jointed legs, each ending in claws. Plain arithmetic
 * into builders, so a worker can build them ahead of need and hand the arrays to the page.
 * @module
 */
import { dim } from '../math/color.js';
import { lerp } from '../math/scalar.js';
import { GB } from './builder.js';
import { HORIZ } from './figure-gear.js';
import { loft, sculptMesh, snoutFn } from './figure-sculpt.js';
import { C, TRS, defaultUnitShapes, stick } from './primitives.js';
import { DRAGON, dragonMeasures, dragonWeight } from './dragon-form.js';
import { dragonWingParts } from './dragon-wing.js';

const U = defaultUnitShapes();

/**
 * One leg of a dragon, hanging straight down from its hip as it is built: the thigh, the shin and the foot as one skin over
 * three bones, and on a fourth the toes, each ending in a claw, with a dewclaw behind. Written into `b`.
 * @param {import('./builder.js').GB} b - Its builder, its skin and its bone numbering already begun.
 * @param {number[]} hip - [to the side, how high, along the body, hind], in metres and 1 for a hind leg.
 * @param {number} bone - The bone of its hip; the knee's, the ankle's and the toes' follow it.
 * @param {number[]} hide - The dragon's colour, linear RGB.
 * @param {number[]} accent - Its second colour (the claws), linear RGB.
 * @param {number} hindSize - The hind legs' size beside the forelegs'.
 * @param {number[]} lengths - The thigh's, the shin's and the foot's lengths, in metres.
 * @param {number} sole - From the toes' joint down to the sole, in metres.
 */
function dragonLeg(b, [x, y, z, hind], bone, hide, accent, hindSize, lengths, sole) {
  const k = hind ? hindSize : 1,
    knee = -lengths[0] * k,
    ankle = knee - lengths[1] * k,
    toes = ankle - lengths[2] * k,
    pale = dim(hide, 0.82),
    ring = (at, rx, rz, cz, col, b1, b2 = b1, w = 1) => [at, rx * k, rz * k, 0, cz * k, col, b1, b2, w];
  loft(
    b,
    x,
    y,
    z,
    [
      ring(0.45 * k, 0.46, 0.66, 0, hide, bone),
      ring(0, 0.48, 0.7, -0.02, hide, bone),
      ring(knee * 0.35, 0.42, 0.6, -0.06, hide, bone),
      ring(knee * 0.7, 0.33, 0.45, -0.04, hide, bone),
      ring(knee * 0.9, 0.27, 0.35, 0, hide, bone),
      ring(knee, 0.25, 0.31, 0.01, hide, bone, bone + 1, 0.5),
      ring(lerp(knee, ankle, 0.14), 0.24, 0.33, -0.04, hide, bone + 1),
      ring(lerp(knee, ankle, 0.42), 0.2, 0.27, -0.04, hide, bone + 1),
      ring(lerp(knee, ankle, 0.78), 0.15, 0.18, 0, hide, bone + 1),
      ring(ankle, 0.14, 0.17, 0, pale, bone + 1, bone + 2, 0.5),
      ring(lerp(ankle, toes, 0.3), 0.125, 0.15, 0.01, pale, bone + 2),
      ring(lerp(ankle, toes, 0.75), 0.135, 0.17, 0.03, pale, bone + 2),
      ring(toes, 0.2, 0.25, 0.05, pale, bone + 2, bone + 3, 0.5),
      ring(toes - sole * k, 0.1, 0.14, 0.06, pale, bone + 3),
    ],
    8,
  );
  b.bone = bone + 3;
  const ty = y + toes - 0.02 * k,
    tz = z + 0.08 * k;
  for (const fan of [-0.5, 0, 0.5]) {
    const sx = Math.sin(fan),
      cz = Math.cos(fan),
      reach = (fan ? 0.5 : 0.6) * k,
      tip = [x + sx * reach, ty - 0.06 * k, tz + cz * reach];
    stick(b, [x, ty, tz], tip, 0.2 * k, pale, U.taper);
    stick(b, tip, [tip[0] + sx * 0.26 * k, tip[1] - 0.2 * k, tip[2] + cz * 0.26 * k], 0.15 * k, accent, U.cone6);
  }
  stick(b, [x, ty, tz - 0.1 * k], [x, ty - 0.2 * k, tz - 0.42 * k], 0.13 * k, accent, U.cone6);
  b.bone = 0;
}

/**
 * The arrays of a dragon: its body (with its legs and the plates along its back) and its two wings, left then right. Skinned:
 * every vertex carries the bones it follows. Bone numbers are as `createDragonFigure` builds them: 0 the root, then the
 * neck's, then the tail's, then four to a leg (a hip, a knee, an ankle, toes); a wing's own are 0 its shoulder, 1 its elbow,
 * 2 its wrist and 3 upwards a finger each.
 * @param {{ c1?: number, c2?: number }} look - Its colours, sRGB hex: `c1` its hide, `c2` its horns, claws and the ridges of its back.
 * @param {typeof DRAGON} [form=DRAGON] - Its proportions.
 * @returns {[object, object, object]} The parts of its body, of its left wing and of its right wing, for `geometryOf`.
 */
export function dragonParts(look, form = DRAGON) {
  const m = dragonMeasures(form),
    b = new GB(),
    hide = C(look.c1),
    accent = C(look.c2),
    spine = m.body;
  b.sk = [];
  b.sk2 = [];
  b.skw = [];
  const M0 = b.M;
  b.M = HORIZ;
  loft(
    b,
    0,
    0,
    0,
    spine.map(r => {
      const w = dragonWeight(r[0], m.chain);
      return [r[0], r[1], r[2], 0, -r[3], hide, w[0], w[1], w[2]];
    }),
    16,
  );
  b.M = M0;
  b.bone = m.headBone;
  b.oy = m.head.at[1];
  b.oz = m.head.at[2];
  b.sculpt(sculptMesh('dragon:' + m.head.snout.join(','), 7, snoutFn(...m.head.snout)), hide, accent, null, 1);
  b.oy = b.oz = 0;
  for (const s of [-1, 1]) {
    b.bone = m.headBone;
    if (m.head.horns !== false)
      b.add(U.cone6, accent, TRS(s * 0.4, m.head.at[1] + 0.45, m.head.at[2] - 0.4, 0.26, 1.5, 0.26, 0, -1.1, -s * 0.2));
    b.add(
      U.sph,
      [1, 0.8, 0.3],
      TRS(s * (m.head.snout[0] / 0.75) * 0.42, m.head.at[1] + 0.25, 9.45 + (m.head.at[2] - 8.9), 0.16, 0.13, 0.16),
    );
  }
  if (m.head.fangedJaw) {
    const [, y, z] = m.head.at,
      [width, depth, length, muzzle] = m.head.snout;
    const reach = length * (1 + muzzle);
    b.bone = m.legBone + 4 * m.hips.length;
    b.add(U.sph, hide, TRS(0, y - depth * 0.73, z + reach * 0.38, width * 1.34, depth * 0.64, reach * 1.22));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const u = i / 8,
          x = side * width * (0.53 - 0.34 * u);
        const along = z + reach * (0.03 + u * 0.91);
        b.bone = m.headBone;
        b.add(U.cone6, C(0xc8b998), TRS(x, y - depth * (0.61 - 0.15 * u), along, 0.055, i % 3 === 0 ? 0.31 : 0.18, 0.06, 0, Math.PI));
        b.bone = m.legBone + 4 * m.hips.length;
        b.add(U.cone6, C(0xb7ac92), TRS(x * 0.96, y - depth * 0.52, along - reach * 0.034, 0.045, 0.16, 0.05));
      }
    }
  }
  b.bone = 0;
  m.hips.forEach((hip, i) => dragonLeg(b, hip, m.legBone + i * 4, hide, accent, m.hindSize, m.legLengths, m.sole));
  if (form.backPlates !== false)
    for (let i = 1; i < spine.length - 1; i++)
      for (let k = 0; k < 2; k++) {
        // the plates along the back, each on the bone under it
        const a = spine[i],
          n = spine[i + 1],
          t = k / 2,
          z = lerp(a[0], n[0], t),
          sz = lerp(a[1], n[1], t),
          w = dragonWeight(z, m.chain);
        b.bone = w[2] >= 0.5 ? w[0] : w[1];
        b.add(U.pyr, accent, TRS(0, lerp(a[3] + a[2], n[3] + n[2], t) - 0.1, z, 0.18 + sz * 0.1, 0.25 + sz * 0.3, 0.6));
      }
  b.bone = 0;
  return [b.parts(true), dragonWingParts(-1, hide, accent, form.wings), dragonWingParts(1, hide, accent, form.wings)];
}
