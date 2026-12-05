/**
 * A vessel's canvas: square sails set (bellied by a following wind, cloths sewn side by side, patched, reefed) and furled
 * on their yards, a sail's cloth shaded cell by cell, and the rags left of a sail that has rotted on its yard. Used by the
 * rig (ship-rig.js). Bow to -z.
 * @module
 */
import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { lerp } from '../math/scalar.js';
import { catenaryCanvas } from './catenary-canvas.js';
import { createUnitShapes, stick } from './primitives.js';
import { sampleSurface as surf } from './sampled-surface.js';

const HEMP = [0.36, 0.3, 0.2],
  SPAR = 0x7d6850; // oiled fir, greyed by the weather
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/**
 * Makes the sail builders, with the seeded hash that shades and patches the cloths and the unit shapes of a furled sail.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A seeded hash to [0, 1), as `createHash(seed)` makes.
 * @param {ReturnType<typeof createUnitShapes>} [options.shapes] - Unit shapes, as `createUnitShapes` makes.
 * @returns {{ canvas: Function, clothTone: Function, squareSail: Function, furledSquare: Function, rags: Function }} canvas(gb,
 *   cols, rows, at(i, j), colour(i, j)) a sheet seen from both sides; clothTone(tone, i, j, rows, seed) a cloth's shade;
 *   squareSail(gb, rig, z, y, halfWidth, drop, tone, seed, far) a square sail set from its yard; furledSquare(parts, z, y,
 *   halfWidth, tone, far) one furled on top of it; rags(gb, from, to, longest, tone, seed, strips) strips of a rotted sail.
 */
export function createShipSails({ hash = createHash(), shapes = createUnitShapes() } = {}) {
  // A sail's cloth: the sheet at(i, j) on a grid of cols x rows, smoothly shaded and seen from both sides, each cell coloured.
  function canvas(gb, cols, rows, at, colour) {
    surf(
      gb,
      cols,
      rows,
      (u, v) => at(Math.round(u * cols), Math.round(v * rows)),
      (u, v) => colour(Math.floor(u * cols), Math.floor(v * rows)),
      {
        back: true,
      },
    );
  }
  // A cloth's shade: sewn in vertical cloths each a little different, darker toward the foot, a patch here and there.
  const clothTone = (tone, i, j, rows, seed) =>
    dim(hash(i + seed * 5, j, 216) < 0.04 ? mix(tone, [0.3, 0.26, 0.2], 0.3) : tone, 0.93 + 0.08 * hash(i, seed, 217) - 0.05 * (j / rows));

  // A square sail set from a yard at height y on a mast at z: catenary-bellied by a following wind, leeches scalloped,
  // vertical cloths stitched with seam darkening, reef bands sewn, and head robands lashed to the yard.
  function squareSail(gb, rig, z, y, halfWidth, drop, tone, seed, far) {
    const cols = far ? 2 : 12,
      rows = far ? 2 : 8,
      footHalfWidth = halfWidth * 0.96,
      sailZ = z - 0.25,
      corners = [
        [-halfWidth, y, sailZ],
        [halfWidth, y, sailZ],
        [footHalfWidth, y - drop, sailZ],
        [-footHalfWidth, y - drop, sailZ],
      ];
    catenaryCanvas(gb, corners, {
      columns: cols,
      rows,
      sag: far ? 0 : 0.02 * drop,
      edgeSagU: 0.15,
      edgeSagV: 0.05,
      belly: drop * 0.27,
      bellyDir: [0, 0, -1],
      scallopU: far ? 0 : halfWidth * 0.085,
      scallopV: far ? 0 : drop * 0.065,
      panelsU: far ? 1 : 6,
      seamDarken: far ? 0 : 0.15,
      panelVariation: far ? 0 : 0.055,
      hemDarken: 0.09,
      reefBands: !far && drop > 2.2 ? [0.25, 0.5] : null,
      reefDarken: 0.13,
      seed,
      color: tone,
      back: true,
    });
    if (far || !rig) return;
    const edgePoint = (u, v) => {
      const hw = lerp(halfWidth, footHalfWidth, v);
      const pullU = halfWidth * 0.085 * Math.abs(Math.sin(v * Math.PI));
      const pullV = drop * 0.065 * Math.abs(Math.sin(u * Math.PI)) * v;
      const puff = drop * 0.27 * Math.sin(u * Math.PI) * Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.78);
      const x = lerp(-hw, hw, u) + pullU * (1 - 2 * u);
      const py = y - v * drop + pullV - 0.02 * drop * Math.sin(u * Math.PI) * (Math.sin(v * Math.PI) + 0.15 * (1 - Math.sin(v * Math.PI)));
      return [x, py, sailZ - puff];
    };
    // Bolt-rope hems down both curved leeches and along the arched foot roach.
    for (let j = 0; j < rows; j++) {
      const v0 = j / rows,
        v1 = (j + 1) / rows;
      stick(gb, edgePoint(0, v0), edgePoint(0, v1), 0.016, HEMP);
      stick(gb, edgePoint(1, v0), edgePoint(1, v1), 0.016, HEMP);
    }
    for (let i = 0; i < cols; i++) {
      stick(gb, edgePoint(i / cols, 1), edgePoint((i + 1) / cols, 1), 0.015, HEMP);
    }
    // Rope robands lashing the head of the sail up to the yard spar.
    const lashingCount = Math.max(4, Math.min(10, Math.round(halfWidth * 1.4)));
    for (let i = 0; i <= lashingCount; i++) {
      const u = i / lashingCount,
        lx = lerp(-halfWidth * 0.96, halfWidth * 0.96, u);
      stick(rig, [lx, y + 0.02, sailZ], [lx, y + 0.14, z], 0.011, HEMP);
    }
    if (drop > 2.2) {
      for (let i = 1; i < cols; i += 2) {
        const p = edgePoint(i / cols, 0.25);
        stick(gb, p, [p[0], p[1] - 0.28, p[2] - 0.06], 0.009, HEMP);
      }
    }
  }
  // The same sail gathered up on top of its yard, tied with gaskets.
  function furledSquare(parts, z, y, halfWidth, tone, far) {
    stick(parts.furl, [-halfWidth, y + 0.05, z], [halfWidth, y + 0.05, z], far ? 0.4 : 0.36, tone, far ? shapes.cyl6 : shapes.cyl);
    if (far) return;
    for (let x = -halfWidth + 0.5; x < halfWidth; x += 1.0) stick(parts.rig, [x, y - 0.14, z], [x, y + 0.28, z], 0.4, HEMP, shapes.cyl6);
  }

  // What is left of a sail that has rotted on its yard: strips of cloth from `from` to `to` (two points along the yard), each
  // hanging its own length and stirring a little, into the furled canvas (a ship in rags has no other).
  function rags(gb, from, to, longest, tone, seed, strips) {
    for (let k = 0; k < strips; k++) {
      const t0 = (k + 0.1) / strips,
        t1 = (k + 0.9) / strips,
        hang = longest * (0.25 + 0.75 * hash(k, seed, 985)),
        cut = 0.35 * hash(k, seed + 3, 987), // how much narrower its torn foot is
        grey = dim(tone, 0.7 + 0.5 * hash(k, seed, 986)),
        along = t => [lerp(from[0], to[0], t), lerp(from[1], to[1], t) - 0.1, lerp(from[2], to[2], t)];
      surf(
        gb,
        2,
        6,
        (u, v) => {
          const [x, y, z] = along(lerp(t0, t1, 0.5 + (u - 0.5) * (1 - cut * v)));
          return [x + Math.sin(v * 3 + k) * 0.15 * v, y - v * hang, z + Math.sin(v * 3 + k) * 0.18 * v + 0.4 * v * v];
        },
        grey,
        { back: dim(grey, 0.75) },
      );
    }
  }

  return { canvas, clothTone, squareSail, furledSquare, rags };
}

export { HEMP, SPAR };
