/**
 * A horse's bridle, laid on the skin of its head: one strap from the bit's ring up the cheek, over the poll behind the ears and down
 * the other cheek to the other ring; a browband across the forehead in front of the ears; a noseband round the face below the
 * cheekbones; and the bit's two rings at the corners of the mouth, where the reins are buckled. Places are in the head's own lengths,
 * along it and out from it.
 *
 * @level part
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { facet } from './animal-skin.js';
import { onSkin, strap, taut } from './creature-drape.js';
import { wayOut } from './creature-hair.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';

const LEATHER = [0.16, 0.09, 0.05],
  STEEL = [0.34, 0.33, 0.32],
  POLISHED = 0.9, // tags (as a figure material reads them): oiled leather, and metal
  METAL = 1.6,
  HALF = 0.0068, // half a strap's width
  NOSE_HALF = 0.01, // and the noseband's
  THICK = 0.0032, // a strap's thickness
  CROWN = [-0.022, -0.03], // the middle of the head under the headpiece, just behind the ears
  CROWN_FROM = 0.2, // the angle on the side of the head where the headpiece turns down into a cheekpiece
  CORNER = [0.322, -0.036], // the corner of the mouth
  NOSE = 0.232, // the noseband
  RING = 0.018, // a ring of the bit, and the round of its iron
  WIRE = 0.0028,
  // the cheekpiece below the headpiece: down behind the eye, then forward along the cheek to the ring
  CHEEK = [
    [0.012, -0.03],
    [0.05, -0.037],
    [0.1, -0.044],
    [0.16, -0.044],
    [0.22, -0.041],
    [0.28, -0.037],
  ];

// Each level of detail (0 far, 1 between, 2 near): points to a span of a strap, whether its edges are drawn, the points round a
// ring and round its iron
const SPANS = [1, 2, 3],
  EDGES = [false, false, true],
  CLEAR = [0.007, 0.0035, 0], // lift off lighter head skins whose flats can stand proud of the exact field
  ROUND = [6, 10, 16],
  IRON = [3, 4, 4];

const onHead = () => [BONE.head, BONE.head, 1];

// A ring of iron round `at`, in the plane across `axis`, `up` one of its directions
function ring(builder, at, axis, up, k, detail) {
  const side = cross(axis, up),
    M = ROUND[detail],
    N = IRON[detail],
    point = (i, j) => {
      const f = (i / M) * Math.PI * 2,
        g = (j / N) * Math.PI * 2,
        u = [0, 1, 2].map(c => up[c] * Math.cos(f) + side[c] * Math.sin(f)),
        d = [0, 1, 2].map(c => u[c] * Math.cos(g) + axis[c] * Math.sin(g));
      return [0, 1, 2].map(c => at[c] + (u[c] * RING + d[c] * WIRE) * k).concat(d, STEEL);
    };
  for (let i = 0; i < M; i++)
    for (let j = 0; j < N; j++) facet(builder, point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), BONE.head);
}

/**
 * Bridles the horse being built.
 * @param {import('../builder/builder.js').GB} builder
 * @param {object} field The horse's own field.
 * @param {(across: number, up: number, along: number) => number[]} head The head's frame.
 * @param {number} k The head's size.
 * @param {number} detail The detail.
 * @returns {Object<number, number[]>} Where each rein is buckled to its ring, by the side it is on (1 or -1).
 */
function bridle(builder, field, head, k, detail) {
  const spans = SPANS[detail],
    turned = (from, x, up, along) => {
      const o = head(0, from[1], from[0]);
      return unit(head(x, from[1] + up, from[0] + along).map((v, c) => v - o[c]));
    },
    // the skin at the end of a ray from a place inside the head, with the way out there
    skinAt = (from, way, lift) => {
      const p = onSkin(field, head(0, from[1], from[0]), way, (lift + CLEAR[detail]) * k),
        n = [0, 0, 0];
      wayOut(field, ...p, n);
      return [...p, ...n];
    },
    round = (from, a, lift = 0) => skinAt(from, turned(from, Math.cos(a), Math.sin(a), 0), lift),
    beside = (along, up, s, lift = 0) => skinAt([along, up], turned([along, up], s, 0, 0), lift),
    fill = marks => {
      const line = [];
      for (let i = 0; i < marks.length - 1; i++)
        for (let j = 0; j < spans; j++) line.push(marks[i].map((v, c) => v + ((marks[i + 1][c] - v) * j) / spans));
      line.push(marks.at(-1));
      return line;
    },
    bits = {},
    ends = {},
    leather = { thick: THICK * k, colour: LEATHER, edges: EDGES[detail], bind: onHead };
  for (const s of [1, -1]) {
    const corner = beside(CORNER[0], CORNER[1], s),
      axis = corner.slice(3),
      up = unit(cross(axis, cross([0, 1, 0], axis))),
      back = unit(turned(CORNER, 0, 0, -1)),
      at = [0, 1, 2].map(c => corner[c] + axis[c] * (WIRE + 0.003) * k);
    builder.tv = METAL;
    ring(builder, at, axis, up, k, detail);
    bits[s] = [0, 1, 2].map(c => at[c] + back[c] * RING * 0.9 * k);
    ends[s] = [0, 1, 2].map(c => at[c] + up[c] * RING * k).concat(axis);
  }
  builder.tv = POLISHED;
  const cheek = s =>
      fill(CHEEK.map(([z, y]) => [z, y])).map(([z, y]) => beside(z, y, s, THICK * sstep(0.022, 0.008, Math.abs(z - NOSE - 0.004)))),
    crown = [];
  for (let i = 0; i <= 8; i++) crown.push(round(CROWN, CROWN_FROM + ((Math.PI - 2 * CROWN_FROM) * i) / 8));
  taut(crown, head(0, CROWN[1], CROWN[0]));
  strap(builder, [ends[1], ...cheek(1).reverse(), ...crown, ...cheek(-1), ends[-1]], { ...leather, half: HALF * k });
  // the browband, from where each cheekpiece leaves the headpiece forward over the forehead in front of the ears
  const brow = [],
    B = 4 + 2 * spans;
  for (let i = 0; i <= B; i++) {
    const a = CROWN_FROM * 0.6 + ((Math.PI - 1.2 * CROWN_FROM) * i) / B;
    brow.push(round([0.004 + 0.05 * Math.sin(a) ** 1.3, -0.03], a, THICK * (1 - Math.sin(a))));
  }
  taut(brow, head(0, -0.03, 0.02));
  strap(builder, brow, { ...leather, half: HALF * k });
  // the noseband, all the way round
  const nose = [];
  const M = 12 + 6 * detail;
  for (let i = 0; i < M; i++) {
    const a = (i / M) * Math.PI * 2;
    nose.push(round([NOSE + 0.006 * (1 - Math.sin(a)), -0.02], a));
  }
  taut(nose, head(0, -0.02, NOSE), true);
  strap(builder, nose, { ...leather, half: NOSE_HALF * k, ring: true });
  return bits;
}

export { bridle };
