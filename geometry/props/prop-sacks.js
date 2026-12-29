/**
 * A sack of grain: the one shape every sack and bale is drawn from. Standing, it is a metre tall (its tuft included) on a flat bottom,
 * a metre across and 0.72 deep (sized where it is put): a boxy body that bellies out low where the grain settles, shoulders drawn in
 * by the folds of the cloth to a neck tied off with a cord, and the gathered mouth flaring above the tie. Open, it ends in a rolled rim
 * with the grain standing in it. Lying, it is the same turned
 * on its side and pressed flatter by what lies on it. Worker-safe.
 *
 * ```js
 * const cloth = [0.45, 0.36, 0.22];
 * sackStanding(into, cloth, { x: 0, y: 0, z: 0, ry: 0.3, tall: 0.9, wide: 0.5 });
 * sackLying(into, cloth, { x: 0.8, y: 0, z: 0, ry: 1.2, long: 0.9, wide: 0.5, high: 0.3 });
 * ```
 *
 * @level part
 * @need sacks of grain or flour, standing or lying in a heap
 * @module
 */

import * as THREE from 'three';
import { TRS } from '../builder/primitives.js';

const AROUND = 10, // points round each ring
  DEPTH = 0.72, // its depth as a share of its width
  // the profile up its height: [height, half width, squareness of the cross-section (2 round, more boxier), folds]
  PROFILE = [
    [0, 0.36, 3, 0],
    [0.05, 0.47, 3, 0],
    [0.3, 0.5, 3, 0],
    [0.6, 0.47, 2.8, 0.01],
    [0.76, 0.38, 2.4, 0.05],
    [0.86, 0.17, 2, 0.09],
    [0.9, 0.065, 2, 0.02],
    [0.94, 0.06, 2, 0],
    [1, 0.12, 2, 0.12],
  ],
  // the same of one that stands open, its rim rolled down outwards, to inside it where its grain begins
  OPEN = [
    ...PROFILE.slice(0, 3),
    [0.62, 0.47, 2.8, 0.01],
    [0.86, 0.43, 2.6, 0.02],
    [0.84, 0.48, 2.6, 0.03],
    [0.94, 0.5, 2.6, 0.03],
    [1, 0.46, 2.6, 0.02],
    [0.97, 0.42, 2.6, 0.02],
    [0.9, 0.4, 2.6, 0.02],
  ],
  GRAIN = [
    [0.9, 0.4, 2.6, 0],
    [0.95, 0.22, 2.2, 0],
  ];

// A skin round these rings, its foot closed or not, and its mouth by a point so much over its last ring; without one it stays open.
function ringed(profile, { foot = true, mouth = null } = {}) {
  const pos = [],
    idx = [],
    rings = profile.length;
  for (const [y, r, sq, folds] of profile)
    for (let i = 0; i < AROUND; i++) {
      const a = (i / AROUND) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a),
        f = 1 + folds * Math.sin(a * 5 + y * 9), // the cloth gathered in folds toward the neck
        k = 2 / sq;
      pos.push(r * f * Math.sign(c) * Math.abs(c) ** k, y, r * f * DEPTH * Math.sign(s) * Math.abs(s) ** k);
    }
  for (let j = 0; j < rings - 1; j++)
    for (let i = 0; i < AROUND; i++) {
      const a = j * AROUND + i,
        b = j * AROUND + ((i + 1) % AROUND),
        c = a + AROUND,
        d = b + AROUND;
      idx.push(a, c, b, b, c, d);
    }
  const bottom = pos.length / 3,
    top = bottom + 1;
  pos.push(0, profile[0][0], 0, 0, profile[rings - 1][0] + (mouth ?? 0), 0); // the middles of the flat bottom and of the mouth
  for (let i = 0; i < AROUND; i++) {
    if (foot) idx.push(bottom, i, (i + 1) % AROUND);
    if (mouth !== null) idx.push(top, (rings - 1) * AROUND + ((i + 1) % AROUND), (rings - 1) * AROUND + i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
const LYING_HIGH = 0.78, // the lying shape's height, pressed down from its metre of width
  BREADTH = DEPTH, // the lying shape's breadth across, the standing one's depth
  SACK = ringed(PROFILE, { mouth: -0.03 }), // standing on its bottom
  SACK_OPEN = ringed(OPEN),
  FILLING = ringed(GRAIN, { foot: false, mouth: 0.01 }),
  SACK_LYING = SACK.clone()
    .rotateZ(-Math.PI / 2)
    .scale(1, LYING_HIGH, 1)
    .translate(-0.5, LYING_HIGH / 2, 0); // on its side, its middle at x 0, the mouth to +x

/**
 * A sack standing at (x, y, z), turned by ry: `tall` metres high and `wide` across.
 *
 * @param {import('../builder/builder.js').GB} gb The builder.
 * @param {number[]} col Linear colour.
 * @param {object} options
 * @param {number} options.x
 * @param {number} options.y
 * @param {number} options.z
 * @param {number} options.ry
 * @param {number} options.tall
 * @param {number} options.wide
 * @param {number[] | null} [options.grain=null] Linear colour of what is in it; it then stands open, its rim rolled down.
 */
function sackStanding(gb, col, { x, y, z, ry, tall, wide, grain = null }) {
  const stands = TRS(x, y, z, wide, tall, wide, ry);
  gb.add(grain ? SACK_OPEN : SACK, col, stands);
  if (grain) gb.add(FILLING, grain, stands);
}
/**
 * A sack lying at (x, y, z), turned by ry: `long` metres from its bottom to its mouth (along x), `wide` across and `high`.
 *
 * @param {import('../builder/builder.js').GB} gb The builder.
 * @param {number[]} col Linear colour.
 * @param {object} options
 * @param {number} options.x
 * @param {number} options.y
 * @param {number} options.z
 * @param {number} options.ry
 * @param {number} options.long
 * @param {number} options.wide
 * @param {number} options.high
 */
function sackLying(gb, col, { x, y, z, ry, long, wide, high }) {
  gb.add(SACK_LYING, col, TRS(x, y, z, long, high / LYING_HIGH, wide / BREADTH, ry));
}

export { sackLying, sackStanding };
