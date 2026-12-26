/**
 * What the plans of the clawed beasts share (feline-anatomy.js, ursine-anatomy.js, murine-anatomy.js): their paws, the line of a tail, the
 * places a crowd of joints hangs from, and how fine the net over a body must be where its eyes, its nose and its toes are.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE, QUADRUPED_BONES } from '../../motion/animals/quadruped-rig.js';
import { beastHeadFrame, hung } from './beast-skull.js';
import { mirrorBone } from './quadruped-bones.js';

/**
 * The line of a tail: [height, place along the body, radius] at each of nine points, the first within the croup.
 *
 * @param {number[]} dock Where it leaves the croup.
 * @param {object} o
 * @param {number} o.long Its length.
 * @param {number[]} o.slopes How steeply it runs from its root to its tip, radians up from straight back, evenly spaced.
 * @param {number[]} o.round Its radius from its root to its tip, evenly spaced.
 * @returns {number[][]} The nine points.
 */
function tailCurve([y0, z0], { long, slopes, round }) {
  const ROWS = 9,
    of = (list, u) => {
      const at = u * (list.length - 1),
        i = Math.min(list.length - 2, Math.floor(at));
      return lerp(list[i], list[i + 1], at - i);
    },
    rows = [];
  let y = y0,
    z = z0 + 0.05;
  for (let i = 0; i < ROWS; i++) {
    const u = Math.max(0, i - 1) / (ROWS - 2),
      slope = of(slopes, u),
      step = i ? long / (ROWS - 2) : 0.05;
    rows.push([y, z, of(round, u)]);
    y += Math.sin(slope) * step;
    z -= Math.cos(slope) * step;
  }
  return rows;
}

/**
 * The tail as a part of the field, a joint to every quarter of it.
 *
 * @param {number[][]} rows The tail's line ({@link tailCurve}).
 * @param {number} [k=0.03] How softly it runs into the croup.
 * @returns {object} The part.
 */
function tailPart(rows, k = 0.03) {
  const chain = [BONE.tail, BONE.tail + 1, BONE.tail + 2, BONE.tail4];
  return {
    muscle: rows.map(([y, z, r]) => [0, y, z, r]),
    k,
    bone: rows.map((_, i) => (i ? chain[Math.min(3, Math.floor(((i - 1) / (rows.length - 1)) * 4))] : BONE.hips)),
  };
}

/**
 * A round paw on its pads.
 *
 * @param {number} x Its place across.
 * @param {number} z The joint above the toes, along the body.
 * @param {number} bone
 * @param {object} o
 * @param {number} o.half Half the paw's width.
 * @param {number} o.long How far ahead of the joint the toes reach.
 * @param {number} o.high How high it stands over the ground at the knuckles.
 * @param {number[][]} o.toes Each toe's [across, reach], as shares of `half` and `long`, and its size.
 * @param {number} [o.back] How far behind the joint the pads reach, as a share of `long`.
 * @returns {object[]} The parts, for the body's field.
 */
function roundPaw(x, z, bone, { half, long, high, toes, back = 0.3 }) {
  return [
    { ball: [x, 0.62 * high, z + 0.22 * long], r: [0.86 * half, 0.6 * high, (0.55 + back * 0.4) * long], tilt: 0.16, k: 0.3 * half, bone },
    { ball: [x, 0.24 * high, z + 0.12 * long], r: [0.72 * half, 0.26 * high, 0.42 * long], k: 0.2 * half, bone },
    ...toes.map(([across, reach, size]) => ({
      muscle: [
        [x + across * half * 0.72, 0.66 * high, z + (reach - 0.52) * long, 0.3 * half * size],
        [x + across * half * 0.95, 0.6 * high, z + (reach - 0.26) * long, 0.31 * half * size],
        [x + across * half, 0.34 * high, z + (reach - 0.27 * size * (half / long)) * long, 0.27 * half * size],
      ],
      flat: 0.88,
      k: 0.09 * half,
      paired: true,
      bone,
    })),
  ];
}

/**
 * The joints of a head of table `T` on the landmarks `A`, for a skeleton.
 *
 * @returns {object} The joints by name, in withers heights.
 */
function headMarks(A, T) {
  const h = beastHeadFrame(A, T);
  return {
    hinge: h(...T.hinge),
    ear: side => h(side * T.ear.at[0], T.ear.at[1], T.ear.at[2]),
    lip: h(0, 0, T.lipFrom),
  };
}

/**
 * The plan of a clawed beast from its parts (geometry/animals/creature-skin.js).
 *
 * @param {object} field
 * @param {object} landmarks Its landmarks.
 * @param {import('./beast-skull.js').BeastHead} headTable Its head.
 * @param {object} o
 * @param {number} o.grain How wide the net is over the body, and the `fine` it is in the face and the paws, in withers heights.
 * @param {number} o.fine
 * @param {number} [o.nose] How much finer still the net is at the nose, as a share of `fine`.
 * @param {number} [o.marked] How much more the face's net keeps, for the lines of a marked coat to be drawn on it: 1 as it is.
 * @param {number} o.paws Up to what height the paws are.
 * @param {(x: number, y: number, z: number) => number} o.supple
 * @returns {object} The plan, for `skinNet`.
 */
function beastPlan(field, landmarks, headTable, { grain, fine, nose: snout = 1, marked = 1, paws, supple }) {
  const onHead = beastHeadFrame(landmarks, headTable),
    k = headTable.long,
    eye = onHead(...headTable.eye.at),
    nose = onHead(...headTable.nose.at),
    wing = onHead(...headTable.nose.nostril),
    lip = onHead(...headTable.lip[1].slice(0, 3)),
    chin = headTable.jaw ? onHead(...hung(headTable, 0.03, headTable.jaw.at(-2)[2], headTable.jaw.at(-2)[0])) : lip,
    corner = onHead(...headTable.lip.at(-1).slice(0, 3)),
    from = onHead(0, 0.1, 0.3)[2],
    low = Math.min(chin[1], corner[1], onHead(0, -0.25, 0.4)[1]) - 0.06 * k,
    high = onHead(0, 0.42, 0.3)[1],
    near = (at, x, y, z) => Math.hypot(x - at[0], y - at[1], z - at[2]),
    beside = (z, at, reach) => sstep(reach, 0.7 * reach, Math.abs(z - at)),
    inFace = (y, z) => z > from && y > low,
    toes = [landmarks.pad[1], landmarks.hindPad[1]],
    // the lines of the lattice that pass the nose stand closer
    closer = (at, middle, reach) => (snout < 1 && Math.abs(at - middle) < reach * k ? snout : 1);
  return {
    field,
    landmarks,
    bones: QUADRUPED_BONES,
    mirror: mirrorBone,
    spacing: {
      x: x => (x < 0.42 * k ? 1.05 * fine * closer(x, 0, 0.08) : lerp(1.1 * fine, 0.9 * grain, sstep(0.42 * k, 0.6 * k, x))),
      y: y =>
        closer(y, nose[1], 0.09) *
        Math.min(
          lerp(1.05 * fine, grain, sstep(paws, 1.4 * paws, y)),
          lerp(grain, fine, sstep(low - 0.04, low, y) * sstep(high + 0.05, high, y)),
        ),
      z: z =>
        z > from - 0.03
          ? fine * closer(z, nose[2], 0.1)
          : lerp(1.1 * grain, 1.1 * fine, Math.max(beside(z, toes[0], 0.13), beside(z, toes[1], 0.13))),
    },
    supple: (x, y, z) => (inFace(y, z) ? 0.02 * k : supple(x, y, z)),
    fine: (x, y, z) => (inFace(y, z) ? 0.0034 * k : y < paws ? 0.22 * fine : 0.4 * grain),
    care: (x, y, z) => {
      const face = inFace(y, z);
      return Math.max(
        face ? 22 * marked : y < paws ? 7 : clamp(3 - y / landmarks.elbow[0], 1, 3),
        face ? 150 * sstep(2.4 * headTable.eye.r * k, 1.3 * headTable.eye.r * k, near(eye, x, y, z)) : 0,
        face ? 190 * sstep(0.14 * k, 0.07 * k, Math.min(near(nose, x, y, z), near(wing, x, y, z))) : 0,
        face ? 40 * sstep(0.2 * k, 0.1 * k, Math.min(near(lip, x, y, z), near(chin, x, y, z), near(corner, x, y, z))) : 0,
      );
    },
  };
}

export { beastPlan, headMarks, roundPaw, tailCurve, tailPart };
