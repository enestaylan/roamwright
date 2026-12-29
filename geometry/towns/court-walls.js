/**
 * A length of the wall round a court: a stepped plinth, masonry laid in lifts with the holes of its scaffold, a walk behind merlons, and
 * piers on the inside.
 *
 * @level part
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { CITY_WALL, COURSE_LAP, LAP, SUNK } from './fort-parts.js';

/** How thick a court's wall and its parapet are, metres. */
export const { courtThickness: COURT_T, parapetThickness: PARAPET_T } = CITY_WALL;

/**
 * The measures of a court's wall, metres: how wide its merlons and the gaps between them (`CRENEL`) are, how far under the parapet's top a gap's
 * sill lies, how high the thicker plinth at its foot is, and the side of a `PUTLOG` hole, where the builders' scaffold stood in it.
 */
export const COURT_BAY = 7, // spacing between interior counterforts in metres
  COURT_WALK = 1.7, // walk depth below parapet top in metres
  MERLON = 1.3,
  CRENEL = 0.8,
  CRENEL_SILL = 0.9,
  PLINTH = 1.1,
  PUTLOG = 0.16;

const LIFTS = [0, 0.38, 0.72], // masonry lift boundaries as shares of height between plinth and walk
  SOOT = [0.05, 0.045, 0.04];

/**
 * A length of a court's wall.
 *
 * @param {object} kit The builders of the town (`createHouseKit().kitNew`).
 * @param {object} run
 * @param {number[]} run.a The wall's end the lengths are counted from, [across, back] in the town's frame. @param {number[]} run.b Its other end.
 * @param {number} run.top How high the wall stands, metres. @param {number} run.foot How low it goes.
 * @param {number[]} run.col The colour of its stone, linear.
 * @param {number} run.from Where the length begins, metres from `a`. @param {number} run.to And where it ends.
 * @param {number} run.seed Which of its stones are lighter.
 */
export function courtRun(kit, { a, b, top, foot, col, from, to, seed }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const n = [d[1], -d[0]];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const at = (s, o) => [a[0] + d[0] * s + n[0] * o, a[1] + d[1] * s + n[1] * o];
  const box = (s, o, y, sx, sy, sz, c) => {
    const [u, v] = at(s, o);
    kit.stone.box(u, y, -v, sx, sy, sz, c, ang);
  };
  const walk = top - COURT_WALK;
  const face = COURT_T / 2;
  const edge = face - PARAPET_T / 2;
  const bays = Math.max(1, Math.round((to - from) / COURT_BAY));
  const step = (to - from) / bays;
  const merlons = Math.max(1, Math.round(step / (MERLON + CRENEL)));
  for (let i = 0; i < bays; i++) {
    const pieceStart = from + i * step;
    const pieceMiddle = pieceStart + step / 2;
    const pieceLength = step + LAP,
      courseLength = step + COURSE_LAP;
    const k = (i * 7 + seed * 3) % 5;
    const tone = dim(col, 0.9 + 0.035 * k);
    const sampleGround = o => Math.min(Math.max(kit.Y(...at(pieceMiddle, o)), foot), walk - 3);
    const gOut = sampleGround(face + 1.2);
    const gIn = sampleGround(-face - 1.2);
    const base = Math.max(gOut, gIn) + PLINTH;
    // Stepped plinth following ground height on each face
    for (const [o, g] of [
      [face, gOut],
      [-face, gIn],
    ]) {
      box(pieceMiddle, o, foot, courseLength, g + PLINTH - foot, 0.8, dim(col, 0.8));
      box(pieceMiddle, o, g + PLINTH, courseLength, 0.22, 0.42, dim(col, 0.86));
    }
    // Wall built in masonry lifts with putlog scaffolding holes along each lift seam
    LIFTS.forEach((share, j) => {
      const y0 = j ? base + (walk - base) * share : foot;
      const y1 = j + 1 < LIFTS.length ? base + (walk - base) * LIFTS[j + 1] : walk - SUNK;
      if (y1 <= y0) return;
      box(pieceMiddle, 0, y0, pieceLength, y1 - y0, COURT_T, dim(tone, 0.93 + 0.07 * ((k + j * 3) % 3)));
      if (j)
        for (const p of [-0.26, 0.26]) for (const o of [-face, face]) box(pieceMiddle + p * step, o, y0 + 0.35, PUTLOG, PUTLOG, 0.04, SOOT);
    });
    box(pieceMiddle, 0, walk - 0.26, courseLength, 0.26, COURT_T + 0.24, dim(col, 1.05)); // string course under wall-walk
    box(pieceMiddle, edge, walk, pieceLength, COURT_WALK - CRENEL_SILL, PARAPET_T, tone);
    box(pieceMiddle, edge, top - CRENEL_SILL, courseLength, 0.08, PARAPET_T + 0.08, dim(col, 1.08));
    for (let q = 0; q < merlons; q++) {
      const sm = pieceStart + ((q + 0.5) * step) / merlons;
      box(sm, edge, top - CRENEL_SILL + SUNK, MERLON, CRENEL_SILL - 0.1 - SUNK, PARAPET_T, tone); // from within the sill
      box(sm, edge, top - 0.1, MERLON + 0.1, 0.12, PARAPET_T + 0.1, dim(col, 1.08));
    }
    if (i + 1 < bays) {
      box(pieceStart + step, -face - 0.45, foot, 1.1, walk - 0.3 - foot, 0.9, dim(tone, 0.95));
      box(pieceStart + step, -face - 0.45, walk - 0.3, 1.25, 0.3, 1.05, dim(col, 1.04));
    }
  }
}
