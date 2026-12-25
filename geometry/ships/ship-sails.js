/**
 * A vessel's canvas set to the wind: cloths sewn side by side, reefed and patched, roped round its edges, bellied to leeward and
 * creased where it is hauled out, every point of it tagged with how it moves as the wind fills or fails it (motion/weather/cloth-wind.js).
 * Used by the rig (ship-rig.js, ship-lateen.js); furled and torn canvas is ship-furled.js's. Bow to -z.
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';
import { C, stick } from '../builder/primitives.js';
import { sampleSurface as surf } from '../shapes/sampled-surface.js';
import { sweepRound } from './ship-ropes.js';

/** The colours of a ship's gear: `HEMP` her ropes' (linear), `SPAR` her masts' and yards' where her spec names no other (sRGB hex). */
const HEMP = [0.36, 0.3, 0.2],
  SPAR = 0x7d6850; // oiled fir, greyed by the weather
/** The colour of a vessel's masts and yards, linear: her spec's `spar`, or that of common fir. */
const sparOf = spec => C(spec.spar ?? SPAR);
/**
 * A mast's own sail colour where it has one (a ship refitted with canvas taken from other vessels), else the vessel's.
 * @param {object} spec - The vessel.
 * @param {object} mast - One of her masts.
 * @returns {number} sRGB hex.
 */
const sailOf = (spec, mast) => mast.sail ?? spec.sail;
/** How broad a bolt of sailcloth is, and the doubled strip where two are sewn together, in metres. */
const CLOTH = 0.66,
  SEAM = 0.035;
/** Metres: how far a square sail's head hangs before the middle of its yard, how far each cloth puffs out between its two seams, and how
 * far a clew works in the wind. */
const HANG = 0.12,
  PUFF = 0.045,
  CLEW_GIVE = 0.22;
const SAIL_ROWS = 10,
  FAR_CLOTHS = 5, // the most strips a sail seen from afar is drawn in
  FILL = 0.15, // how deep a full square sail bellies, as a share of its two halves' breadths together
  LEECH = 0.34, // how far its free edges go with it, as a share of that
  ARCH = 0.08, // how high its foot is cut up in the middle, as a share of its drop
  SCALLOP = 0.05, // and its head droops between two robands
  CREASE = 0.05, // how deep the creases run in from its corners, metres
  BOLT_ROPE = 0.02;
// The creases that run into a sail from the corners it is hauled out by, dying away toward its middle: metres out of its face at
// the shares u across and v down it, `tall` its drop over its half breadth.
const creases = (u, v, tall) => {
  const aside = Math.min(u, 1 - u) * 2,
    corner = (down, depth) => {
      const reach = Math.hypot(aside, down * tall);
      return depth * Math.sin(Math.atan2(down * tall, aside + 1e-4) * 10) * Math.sin(Math.PI * clamp(reach / 0.95, 0, 1));
    };
  return corner(1 - v, CREASE) + corner(v, CREASE * 0.5);
};

/**
 * Makes the builders of a sail set to the wind, with the seeded hash that shades and patches its cloths.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - A seeded hash to [0, 1), as `createHash(seed)` makes.
 * @returns {{ sewnSail: Function, squareSail: Function }} Both below.
 */
export function createShipSails({ hash = createHash() } = {}) {
  // A cloth's shade: sewn in vertical cloths each a little different, darker toward the foot, a patch here and there.
  const clothTone = (tone, i, j, rows, seed) =>
    dim(
      hash(i + seed * 5, j, 216) < 0.04 ? mixed(tone, [0.3, 0.26, 0.2], 0.3) : tone,
      0.93 + 0.08 * hash(i, seed, 217) - 0.05 * (j / rows),
    );

  /**
   * A sheet sewn of cloths side by side, seen from both sides: each cloth its own shade, the doubled strip of its seam dark beside it,
   * bands doubled across it for its reefs, patches where it has torn.
   * @param {object} canvasBuilder - The builder of set canvas.
   * @param {(u: number, v: number) => number[]} at - The point at u across the cloths and v down them, both 0 to 1.
   * @param {object} cut
   * @param {number} cut.cloths - How many cloths side by side.
   * @param {number} cut.seam - A seam's breadth, as a share of a cloth's.
   * @param {number} cut.rows - The rows it is drawn in.
   * @param {number[]} [cut.reefs=[]] - The v of each reef band.
   * @param {number[]} cut.tone - Linear.
   * @param {number} cut.seed - Shades and patches it.
   * @param {(u: number, v: number) => number} cut.tag - How the wind moves it there (motion/weather/cloth-wind.js).
   * @param {boolean} [cut.far] - The light sheet seen from afar.
   */
  function sewnSail(canvasBuilder, at, { cloths, seam, rows: count, reefs = [], tone, seed, tag, far }) {
    // a grid line either side of each seam and one down the middle of each cloth, where it puffs out between them
    // (from afar two or three cloths to a line, each in the shade its cloths and seams make together, and the bands of its reefs)
    const wide = clamp(Math.round(cloths / 2), 2, FAR_CLOTHS),
      lines = far ? Array.from({ length: wide + 1 }, (_, k) => k / wide) : [0],
      levels = far ? [0, ...reefs.flatMap(reef => [reef - 0.012, reef + 0.012]), 0.6, 1] : [0];
    if (!far) {
      for (let k = 1; k < cloths; k++) lines.push((k - 0.5) / cloths, (k - seam / 2) / cloths, (k + seam / 2) / cloths);
      lines.push((cloths - 0.5) / cloths, 1);
      for (let k = 1; k <= count; k++) levels.push(k / count);
      for (const reef of reefs) levels.push(reef - 0.012, reef + 0.012);
      levels.sort((a, b) => a - b);
    }
    const cols = lines.length - 1,
      rows = levels.length - 1,
      inReef = row => reefs.some(reef => levels[row] >= reef - 0.013 && levels[row + 1] <= reef + 0.013),
      shade = (col, row) => {
        if (far)
          return dim(
            tone,
            (0.93 + 0.08 * hash(col * 2 + seed * 5, seed, 217) - 0.05 * levels[row]) * (1 - 0.26 * seam) * (inReef(row) ? 0.8 : 1),
          );
        const own = clothTone(tone, Math.floor((col + 1) / 3), row >> 1, count / 2, seed);
        return col % 3 === 2 ? dim(own, 0.74) : inReef(row) ? dim(own, 0.8) : own;
      },
      placeOf = (u, v) => [lines[Math.round(u * cols)], levels[Math.round(v * rows)]];
    surf(
      canvasBuilder,
      cols,
      rows,
      (u, v) => at(...placeOf(u, v)),
      (u, v) => shade(Math.floor(u * cols), Math.floor(v * rows)),
      { back: true, tag: (u, v) => tag(...placeOf(u, v)) },
    );
  }

  /**
   * A square sail set from its yard: its cloths and reefs with the points hanging on both its faces, a bolt-rope round it, robands
   * that lash its head to the yard, and the buntlines over its face.
   * @param {object} canvasBuilder - The builder of set canvas.
   * @param {object} sail
   * @param {(across: number, y: number, ahead?: number) => number[]} sail.place - Where a point of it lies as its yard is braced (yardTrim).
   * @param {(give: number) => number} sail.tag - The tag of a point that may fall back so many metres in the wind (sailTag).
   * @param {number} sail.y - The height of its head, metres.
   * @param {number} sail.ahead - How far before the mast's middle its yard lies.
   * @param {number} sail.halfWidth - Half its breadth at its head.
   * @param {number} sail.foot - And at its foot.
   * @param {number} sail.drop - Metres from head to foot.
   * @param {number[]} sail.tone - Linear.
   * @param {number} sail.seed - Shades and patches it.
   * @param {boolean} [sail.far] - The light sheet seen from afar.
   */
  function squareSail(canvasBuilder, sail) {
    const { place, y, ahead, halfWidth, foot, drop, tone, seed, far } = sail,
      cloths = clamp(Math.round((halfWidth * 2) / CLOTH), 4, 22),
      reefs = drop > 2.2 ? [0.2, 0.36] : [],
      deep = Math.min((halfWidth + foot) * FILL, drop * 0.34),
      // how far a point bellies: deepest a little under its middle, and along its two edges as far as their bolt-ropes let them
      belly = (u, v) => {
        const edge = Math.pow(Math.abs(u * 2 - 1), 2.6);
        return deep * lerp(Math.sin(Math.PI * Math.pow(v, 0.72) * 0.84), LEECH * Math.sin(Math.PI * v), edge);
      },
      at = (u, v, off = 0) => {
        const aside = u * 2 - 1,
          half = lerp(halfWidth, foot, v) * (1 - 0.035 * Math.sin(Math.PI * v)),
          slack = far ? 0 : Math.pow(Math.sin(Math.PI * u * cloths), 2), // the middle of each cloth, between its seams
          droop = SCALLOP * slack * Math.pow(1 - v, 8), // its head hangs in scallops from roband to roband
          arch = ARCH * drop * v * v * v * (1 - aside * aside); // its foot is cut up in an arch to clear the stays
        return place(
          aside * half,
          y - v * drop + arch - droop,
          ahead + HANG + belly(u, v) + off + (far ? 0 : PUFF * slack * Math.sqrt(v) + creases(u, v, drop / halfWidth)),
        );
      },
      // its head is held by the yard; its clews give a little with the sheets that hold them
      tag = (u, v) => sail.tag(belly(u, v) + CLEW_GIVE * v * v);
    sewnSail(canvasBuilder, at, { cloths, seam: (SEAM * cloths) / (halfWidth * 2), rows: SAIL_ROWS, reefs, tone, seed, far, tag });
    if (far) return;
    const line = (count, radius, share, off = 0) => {
      const points = Array.from({ length: count + 1 }, (_, k) => share(k / count));
      sweepRound(
        canvasBuilder,
        points.map(([u, v]) => at(u, v, off)),
        radius,
        HEMP,
        { sides: 3, tag: (_, k) => tag(...points[k]) },
      );
    };
    for (const side of [0, 1]) line(8, BOLT_ROPE, v => [side, v]);
    line(12, BOLT_ROPE, u => [u, 1]);
    for (let k = 0; k <= cloths; k++) {
      const [x, headY, headZ] = at(k / cloths, 0),
        [px, py, pz] = place(((k / cloths) * 2 - 1) * halfWidth, y + 0.16, ahead - 0.02);
      stick(canvasBuilder, [x, headY - 0.03, headZ], [px, py, pz], 0.009, HEMP); // a roband round the yard
      if (k === cloths) continue;
      for (const reef of reefs)
        for (const face of k % 2 ? [1, -1] : [1]) {
          // a reef point: a short line through the band, its two ends hanging down either face
          const u = (k + 0.5) / cloths,
            [rx, ry, rz] = at(u, reef, face * 0.02),
            [ex, , ez] = at(u, reef + 0.3 / drop, face * 0.035);
          sweepRound(
            canvasBuilder,
            [
              [rx, ry, rz],
              [ex, ry - 0.3 - 0.08 * hash(k, seed, 218), ez],
            ],
            0.009,
            HEMP,
            { sides: 3, tag: () => tag(u, reef) },
          );
        }
    }
    for (const u of [0.28, 0.72]) line(8, 0.009, v => [u, v], 0.07); // the buntlines that gather it up, from its foot over its face to the yard
  }

  return { sewnSail, squareSail };
}

export { CLEW_GIVE, CLOTH, HANG, HEMP, PUFF, SEAM, sailOf, sparOf };
