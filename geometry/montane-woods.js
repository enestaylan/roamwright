import { lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { addLeafSpray, addLimb, addShape, shapeParts } from './foliage.js';
import { TRS } from './primitives.js';

/**
 * Grow a mature redwood or a silver birch rooted at the origin. Both levels share
 * the same leaning stems and living crown. Heights and distances are in metres.
 * @param {'redwood'|'birch'} species - The species to grow.
 * @param {number} variant - Independent repeatable specimen within the species.
 * @param {object} tints - Plant kit barkTint, crownTint and crownBlob, and the world's seed.
 * @returns {{near: object, far: object}} Parts for instancing or impostor capture.
 */
export function montaneTree(species, variant, { barkTint, crownTint, crownBlob, seed = 0 }) {
  const giant = species === 'redwood';
  const random = mulberry32(seed + (giant ? 1117 : 3259) + 673 * variant);
  const near = shapeParts(),
    far = shapeParts();
  const height = giant ? 39 + random() * 12 : 10 + random() * 4;
  const girth = height * (giant ? 0.04 : 0.015);
  const bark = barkTint(giant ? 0x765144 : 0xcac8b4);
  const scar = barkTint(0x564f47);
  const leaf = crownTint(giant ? 0x37583f : 0x809454);
  const blob = crownBlob(247 + variant, 1),
    coarse = crownBlob(247 + variant, 0);
  const limb = (a, b, r, tip) => {
    addLimb(near, a, b, r, tip, giant ? 12 : 8, bark);
    addLimb(far, a, b, r, tip, giant ? 7 : 5, bark);
  };
  const stems = giant ? 1 : 2 + (variant % 2);
  for (let j = 0; j < stems; j++) {
    const H = height * (1 - j * 0.13),
      turn = TAU * (j / stems + random() * 0.16);
    const lean = giant ? 0.018 : 0.12 + random() * 0.08;
    const at = t => [Math.cos(turn) * H * t * lean, H * t, Math.sin(turn) * H * t * lean];
    const radius = t => girth * (1 - j * 0.15) * (1 - t * 0.97);
    const foot = at(0),
      heel = at(0.06);
    limb(foot, heel, radius(0) * (giant ? 1.48 : 1.1), radius(0.06));
    limb(heel, at(1), radius(0.06), radius(1));
    if (giant) {
      // The root flares die into the bole below the long, branchless lower trunk.
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9 + random() * 0.22;
        const tip = [Math.cos(a) * girth * 2.25, 0.15, Math.sin(a) * girth * 2.25];
        addLimb(near, at(0.095 + random() * 0.04), tip, girth * 0.57, 0.12, 5, bark);
      }
    } else {
      // Short lenticels and old branch scars interrupt the paper bark.
      for (let i = 0; i < 30; i++) {
        const t = 0.07 + random() * 0.67,
          a = random() * TAU,
          p = at(t);
        const r = radius(t) * 0.96;
        addShape(
          near,
          coarse,
          TRS(p[0] + r * Math.cos(a), p[1], p[2] + r * Math.sin(a), r * 1.05, 0.04, r * 0.36, Math.PI / 2 - a),
          scar,
          0,
        );
      }
    }
    const branches = giant ? 36 : 14;
    for (let i = 0; i < branches; i++) {
      const t = (i + random() * 0.55) / branches;
      const a = i * 2.39996 + random() * 0.55 + turn;
      const from = at(lerp(giant ? 0.4 : 0.36, 0.975, t));
      const reach = H * (giant ? 0.17 : 0.23) * (1 - t * 0.83) * (0.76 + random() * 0.34);
      const x = reach * Math.cos(a),
        z = reach * Math.sin(a);
      const tip = [from[0] + x, from[1] + reach * (giant ? 0.11 : 0.58), from[2] + z];
      const width = reach * (giant ? 1.05 : 0.94);
      limb(from, tip, reach * (giant ? 0.055 : 0.027), 0.018);
      const place = (f, w) => TRS(from[0] + x * f, lerp(from[1], tip[1], f), from[2] + z * f, w * 1.4, w * (giant ? 0.58 : 0.94), w, -a);
      addShape(far, coarse, place(0.76, width * 1.25), leaf, 1);
      for (const f of [0.48, 0.79, 1]) addShape(near, blob, place(f, width * (1.1 - f * 0.29)), leaf, 1);
      if (!giant) addLeafSpray(near, { at: tip, facing: [x, -0.55, z], length: 0.21, leaves: 9, tint: leaf, random });
    }
  }
  return { near, far };
}
