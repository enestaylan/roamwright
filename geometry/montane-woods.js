import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, LatheGeometry, Vector2 } from 'three';
import { lerp, TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { addLeafSpray, addLimb, addShape, shapeParts } from './foliage.js';
import { addLeafCards } from './leaf-cards.js';
import { TRS } from './primitives.js';

// Joined sprays along one bough. Its overlapping, drooping fans leave small
// gaps between the tips while the rachis stays continuous right to the leader.
function needleBranch(fans) {
  const points = [];
  for (let i = 0; i < fans; i++) {
    const t = i / fans,
      end = (i + 1) / fans;
    const width = 0.21 * (1 - 0.72 * t);
    for (const side of [-1, 1]) {
      const offset = side * 0.022;
      const a = [t, 0.05 * Math.sin(t * Math.PI), 0];
      const b = [Math.min(1, end + 0.1 + offset), -width * 0.65, side * width];
      const c = [Math.min(1, t + 0.063), -width * 0.32, side * width * 0.67];
      const d = [end, 0.04 * Math.sin(end * Math.PI), 0];
      const vertices = side > 0 ? [a, c, b, a, b, d] : [a, b, c, a, d, b];
      for (const point of vertices) points.push(...point);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The buttresses rise out of the same fluted surface as the trunk. A short
// buried skirt closes the uphill and downhill sides on uneven forest ground.
function redwoodBole(height, radius, turn, segments) {
  const rings = [
    [1.55, -0.028],
    [1.4, 0.008],
    [1.08, 0.075],
    [0.91, 0.24],
    [0.69, 0.55],
    [0.38, 0.82],
    [0.035, 1],
  ];
  const bark = new LatheGeometry(
    rings.map(([r, y]) => new Vector2(r * radius, y * height)),
    segments,
  );
  const position = bark.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i),
      t = y / height;
    const a = Math.atan2(z, x) + turn;
    const flute = Math.max(0, Math.cos(a * 5 + 0.6 * Math.sin(a * 3))) ** 2;
    const scale = 1 + flute * (0.045 + 0.37 * Math.exp(-Math.max(0, t) * 19));
    position.setXYZ(i, x * scale + Math.cos(turn) * height * t * 0.018, y, z * scale + Math.sin(turn) * height * t * 0.018);
  }
  bark.computeVertexNormals();
  return bark;
}

// A birch's crown clumps as leaf cards, near and far (leaf-cards.js): small round leaves in hanging sprays; and the short
// scars of old branches on its paper bark.
const BIRCH_LEAVES = { leaf: 'round', card: 0.36, density: 0.65, droop: 0.6 },
  BIRCH_FAR = { leaf: 'round', card: 0.95, density: 0.9, droop: 0.6 },
  BARK_SCAR = new IcosahedronGeometry(0.5, 0);

/**
 * Grow a mature redwood or a silver birch rooted at the origin. Both levels share
 * the same leaning stems and living crown. Heights and distances are in metres.
 * @param {'redwood'|'birch'} species - The species to grow.
 * @param {number} variant - Independent repeatable specimen within the species.
 * @param {object} tints - Plant kit barkTint and crownTint, and the world's seed.
 * @returns {{near: object, far: object}} Parts for instancing or impostor capture.
 */
export function montaneTree(species, variant, { barkTint, crownTint, seed = 0 }) {
  const giant = species === 'redwood';
  const random = mulberry32(seed + (giant ? 1117 : 3259) + 673 * variant);
  const near = shapeParts(),
    far = shapeParts();
  const height = giant ? 39 + random() * 12 : 10 + random() * 4;
  const girth = height * (giant ? 0.04 : 0.015);
  const bark = barkTint(giant ? 0x674e40 : 0xbab9ab);
  const scar = barkTint(0x564f47);
  const leaf = crownTint(giant ? 0x3a5040 : 0x718155);
  const coarse = giant ? needleBranch(4) : null;
  const spray = giant ? needleBranch(8) : null;
  const shade = crownTint(giant ? 0x465c48 : 0x768453);
  const limb = (a, b, r, tip, sides = 5) => {
    addLimb(near, a, b, r, tip, sides, bark);
    addLimb(far, a, b, r, tip, Math.max(3, sides - 3), bark);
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
    if (giant) {
      addShape(near, redwoodBole(H, girth, turn, 32), TRS(0, 0, 0), bark, 0);
      addShape(far, redwoodBole(H, girth, turn, 12), TRS(0, 0, 0), bark, 0);
    } else {
      limb(foot, heel, radius(0) * 1.1, radius(0.06), 8);
      limb(heel, at(1), radius(0.06), radius(1), 8);
      // Short lenticels and old branch scars interrupt the paper bark.
      for (let i = 0; i < 15; i++) {
        const t = 0.07 + random() * 0.67,
          a = random() * TAU,
          p = at(t);
        const r = radius(t) * 0.96;
        addShape(
          near,
          BARK_SCAR,
          TRS(p[0] + r * Math.cos(a), p[1], p[2] + r * Math.sin(a), r * 1.05, 0.04, r * 0.36, Math.PI / 2 - a),
          scar,
          0,
        );
      }
    }
    const branches = giant ? 60 : 16;
    for (let i = 0; i < branches; i++) {
      const t = (i + random() * 0.55) / branches;
      const a = i * 2.39996 + random() * 0.55 + turn;
      const from = at(lerp(giant ? 0.34 : 0.36, 0.988, t));
      const reach = H * (giant ? 0.17 : 0.23) * (1 - t * 0.83) * (0.76 + random() * 0.34);
      const x = reach * Math.cos(a),
        z = reach * Math.sin(a);
      const tip = [from[0] + x, from[1] + reach * (giant ? 0.11 : 0.58), from[2] + z];
      const width = reach * (giant ? 1.05 : 0.94);
      limb(from, tip, reach * (giant ? 0.055 : 0.027), 0.018);
      if (giant) {
        const length = reach * 1.26;
        addShape(far, coarse, TRS(...from, length, length * 0.9, length * 1.42, -a), leaf, 1);
        for (const side of [-1, 0, 1]) {
          const f = side === 0 ? 0.12 : 0.19 + random() * 0.16;
          const L = length * (side === 0 ? 0.95 : 0.7);
          const azimuth = a + side * (0.24 + random() * 0.21);
          addShape(
            near,
            spray,
            TRS(from[0] + x * f, lerp(from[1], tip[1], f), from[2] + z * f, L, L * 1.3, L * 1.25, -azimuth, 0, (random() - 0.47) * 0.25),
            side === 0 ? shade : leaf,
            1,
          );
        }
        continue;
      }
      const place = (f, w) => TRS(from[0] + x * f, lerp(from[1], tip[1], f), from[2] + z * f, w * 1.4, w * 1.04, w, -a);
      addLeafCards(far, place(0.76, width * 1.25), leaf, { ...BIRCH_FAR, seed: 247 + variant * 31 + i });
      for (const f of [0.48, 0.79, 1])
        addLeafCards(near, place(f, width * (1.13 - f * 0.29)), f < 0.6 ? leaf : shade, {
          ...BIRCH_LEAVES,
          seed: 248 + variant * 31 + i + f,
        });
      addLeafSpray(near, { at: tip, facing: [x, -0.55, z], length: 0.21, leaves: 9, tint: leaf, random });
    }
  }
  return { near, far };
}
