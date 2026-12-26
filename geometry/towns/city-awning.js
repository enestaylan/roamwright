/**
 * The awnings over the shops of a town of today: canvas over ribs and a front bar, sagging a little between them, its front edge
 * hanging in scallops, on folding arms, let down more or less far. Worker-safe.
 *
 * @level part
 * @module
 */

import { SIDE, SURFACE } from '../builder/city-surface.js';
import { LEVEL } from './city-window.js';

const PALE = [0.72, 0.69, 0.6];
const HANGS = 0.24; // metres the front edge hangs down
const SAG = 0.035; // metres the canvas sinks between two ribs

// The front edge of the canvas over one breadth, its foot a round scallop of a few straight pieces.
function scallop(walls, [left, right], top, out, pieces) {
  const at = share => [left + (right - left) * share, top - HANGS + 0.075 * (1 - Math.sin(share * Math.PI))];
  for (let i = 0; i < pieces; i++) {
    const [a, b] = [at(i / pieces), at((i + 1) / pieces)];
    const front = [
      [a[0], a[1], out],
      [b[0], b[1], out],
      [a[0], top, out],
      [b[0], top, out],
    ];
    walls.face(front);
    walls.shade = 0.6;
    walls.face([1, 0, 3, 2].map(k => [front[k][0], front[k][1], out - 0.004]));
    walls.shade = 1;
  }
}

/**
 * Builds an awning over a shop, striped or plain, let down more or less far.
 *
 * @param {import('./city-window.js').HouseWork} work What it is added to.
 * @param {number[]} across Its left and right, metres along the front.
 * @param {number} top The height it is fixed at.
 * @param {number} lowered 0 to 1: how far it is let down.
 */
export function buildAwning({ walls, dress, level }, [u0, u1], top, lowered) {
  const out = 0.55 + lowered * 1.1,
    fall = 0.24 + lowered * 0.5,
    { awning, wear, seed } = dress,
    near = level === LEVEL.near,
    striped = near && seed % 3 !== 0,
    ribs = Math.max(1, Math.round((u1 - u0) / 1.5)),
    breadths = near ? ribs * Math.max(2, Math.round((u1 - u0) / ribs / 0.3)) : 1,
    rows = near ? 3 : 1,
    // a place on the canvas: across, and from the wall to the front bar
    at = (i, k) => {
      const t = k / rows,
        between = Math.abs(Math.sin((i / breadths) * ribs * Math.PI));
      return [
        u0 + ((u1 - u0) * i) / breadths,
        top - fall * t - (near ? SAG * between * Math.sin(t * Math.PI) * 1.6 : 0),
        0.06 + (out - 0.06) * t,
      ];
    };
  for (let i = 0; i < breadths; i++) {
    walls.use(SURFACE.cloth, striped && i % 2 ? PALE : awning.colour, wear * 0.8, seed);
    for (let k = 0; k < rows; k++) {
      const corners = [at(i, k + 1), at(i + 1, k + 1), at(i, k), at(i + 1, k)],
        along = corners.map(([u, , o]) => [u, o]);
      walls.face(corners, along);
      // from below, the day comes through it
      walls.shade = 0.75;
      walls.face(
        [2, 3, 0, 1].map(n => [corners[n][0], corners[n][1] - 0.006, corners[n][2]]),
        [2, 3, 0, 1].map(n => along[n]),
      );
      walls.shade = 1;
    }
    const [left, right] = [at(i, rows)[0], at(i + 1, rows)[0]];
    if (near) scallop(walls, [left, right], top - fall, out, 4);
    else walls.panel(left, top - fall - HANGS * 0.85, right, top - fall, out);
  }
  if (level === LEVEL.far) return;
  walls.use(SURFACE.metal, [0.5, 0.5, 0.48], wear * 0.6, seed);
  // the box the canvas is rolled in, and the bar it hangs from
  walls.slab([u0 - 0.04, u1 + 0.04], [top - 0.04, top + 0.12], [0, 0.17], SIDE.noBack);
  if (!near) return;
  walls.bar([u0, top - fall - 0.012, out - 0.03], [u1, top - fall - 0.012, out - 0.03], 0.018);
  // arms with an elbow, folded as far as the canvas is not let down
  const reach = 0.95;
  for (const [u, turn] of [[u0 + 0.12, 1], [u1 - 0.12, -1], ...(ribs > 2 ? [[(u0 + u1) / 2, 1]] : [])]) {
    const half = out / 2,
      aside = Math.sqrt(Math.max(0.01, reach * reach - half * half)) * 0.75,
      elbow = [u + turn * aside, top - 0.1 - fall / 2, half + 0.05];
    walls.bar([u, top - 0.1, 0.1], elbow, 0.018);
    walls.bar(elbow, [u, top - fall - 0.02, out - 0.04], 0.015);
  }
}
