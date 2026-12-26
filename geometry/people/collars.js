/**
 * What closes a garment of today at the neck, laid on it once it hangs: a rib or a rolled neck
 * (folded-collar.js has those that fold, hood-down.js a hood). Each is built from the garment's own edge, so that it goes with whoever wears
 * it and leaves no gap between cloth and neck.
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { garmentTag, KIND } from '../bodies/garment-tags.js';
import { addSheet } from './laid-sheet.js';
import { neckLine } from './neck-line.js';
import { PART } from './sewn-lines.js';

const ROUND = [40, 16]; // how many lines a collar has round the neck, near and far

const NECK_LEANS = [0.5, 0.14], // how far back the neck goes as it goes up, a share of the height: at the throat, and at the nape
  HOLLOW = 0.62, // how light the inside of a collar is
  FREE = 32000;

// Lays a collar whose section at each place of the neck's line is a list of [out, up] from the edge.
function around(
  { body, build, bones, colour, kind },
  places,
  section,
  { round, inside = 1, turned = false, cut = [0, PART.collar, 0, 0], crease = 0.2 },
) {
  // what goes up inside and falls outside shows its other face: its lines are laid the other way about
  const line = turned ? places.toReversed() : places,
    rows = line.map(place =>
      section(place).map(([out, up]) => [
        place.at[0] + place.out[0] * out,
        place.at[1] + up,
        place.at[2] + place.out[2] * out - lerp(...NECK_LEANS, 0.5 - 0.5 * Math.cos(place.angle)) * Math.max(0, up),
      ]),
    ),
    deep = rows[0].length;
  // how far each point is from the sheet's free edge, for its stitches
  const lines = (i, j) => {
    let far = 0;
    for (let k = j; k + 1 < deep; k++) far += Math.hypot(...[0, 1, 2].map(c => rows[i][k + 1][c] - rows[i][k][c]));
    const side = round ? 1 : Math.min(i, rows.length - 1 - i) * 0.012;
    return [Math.round(Math.min(far, side) * 1000), FREE, FREE, Math.round(rows[i][j][1] * 1000)];
  };
  addSheet(body, build, {
    rows,
    round,
    follows: i => bones(line[i].base, line[i].at),
    colour: (_i, j) => colour.map(c => c * (j < inside ? HOLLOW : 1)),
    tag: garmentTag(crease, KIND[kind]),
    lines,
    cut,
  });
}

/** Sections of collars: [out, up] from the garment's edge, metres, from where it is sewn on to where it ends. */
const SECTIONS = {
  // a band of ribbing that lies along the neck
  rib: () => [
    [0.004, -0.007],
    [0.0062, -0.001],
    [0.0035, 0.007],
    [-0.0025, 0.0125],
    [-0.007, 0.0115],
    [-0.008, 0.004],
  ],
  // a neck rolled over on itself
  roll: (_place, { tall = 0.052 }) => [
    [0.002, -0.008],
    [-0.006, 0.006],
    [-0.012, tall],
    [-0.008, tall + 0.008],
    [0, tall + 0.003],
    [0.004, tall * 0.6],
    [0.006, 0.006],
    [0.004, -0.002],
  ],
};

/**
 * Lays a collar on a garment.
 *
 * @param {object} on What a pattern's trims are given (person-dress.js).
 * @param {'rib'|'roll'} kind
 * @param {object} [own] The section's own numbers, `open` (radians left open to either side of the front), and `cut` (`aCut`).
 */
export function addCollar(on, kind, { open = 0, cut, ...own } = {}) {
  const { made, build, far, piece } = on,
    line = neckLine(made, piece.cut, build.fem, ROUND[far ? 1 : 0], open);
  if (!line.length) return;
  const section = place => SECTIONS[kind](place, own);
  around(on, line, far ? place => section(place).filter((_, j, all) => j % 2 === 0 || j === all.length - 1) : section, {
    round: !open,
    turned: kind !== 'rib',
    ...(cut ? { cut } : {}),
  });
}
