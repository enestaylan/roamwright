/**
 * What is sewn on a jacket or comes out of it: a pocket's flap, its welt, a handkerchief folded into a breast pocket. Each is a small sheet that lies where the
 * garment does, stands off it by its own thickness and goes down to it round its border.
 *
 * ```js
 * import { layPatch } from 'roamwright/geometry/people/laid-patch.js';
 *
 * // in the `trims` of a pattern of yours (wardrobe-today.js): a flap 14 cm broad at each hip
 * const trims = on => [-1, 1].forEach(side => layPatch(on, { x: side * 0.13, y: 0.93, wide: 0.14, high: 0.05, thick: 0.004 }));
 * ```
 *
 * @level part
 * @module
 */
import { dot, minus, moved } from '../../math/numbers/vectors.js';
import { garmentTag, KIND } from '../bodies/garment-tags.js';
import { C } from '../builder/primitives.js';
import { clothAbout } from './folded-collar.js';
import { addSheet } from './laid-sheet.js';

const DOWN = -0.0015, // metres its border lies in the cloth under it
  TIGHT = 0.05; // how much of its breadth and height the border takes

/**
 * Lays it.
 *
 * @param {object} on The trim receives the measurements `made`, the wearer's `build`, `bones` and `body`, and the garment `kind`. At `far` distance it adds nothing.
 * @param {object} o
 * @param {number} o.x Its middle, metres to the wearer's right. @param {number} o.y And its height.
 * @param {number} o.wide @param {number} o.high Metres.
 * @param {number} [o.tilt=0] Radians it leans, its outer end up.
 * @param {number} [o.thick=0.003] Metres it stands off the garment.
 * @param {(u: number) => number} [o.top] How much higher its upper border is at a place along it, 0 to 1, metres: the points of a folded handkerchief.
 * @param {number[]} [o.colour] Linear; the garment's own unless given.
 */
export function layPatch(on, { x, y, wide, high, tilt = 0, thick = 0.003, top = () => 0, colour = on.colour }) {
  const { made, build, bones, body, kind, far } = on;
  if (far) return;
  const cloth = clothAbout(made, build.fem, Math.min(1, y - 0.1)),
    seat = cloth([x, y, 0.12]),
    side = Math.sign(x) || 1,
    [across, up] = [Math.max(6, Math.round(wide / 0.012)), Math.max(4, Math.round(high / 0.012))],
    shares = n => [0, TIGHT, ...Array.from({ length: n - 1 }, (_, i) => (i + 1) / n), 1 - TIGHT, 1];
  const [acrossAt, upAt] = [shares(across), shares(up)],
    bases = [];
  const rows = acrossAt.map((u, i) =>
    upAt.map((v, j) => {
      const [a, b] = [(u - 0.5) * wide, (v - 0.5) * high + v * top(u)],
        px = x + a * Math.cos(tilt) - b * Math.sin(tilt) * side,
        py = y + b * Math.cos(tilt) + a * Math.sin(tilt) * side;
      // twice, for the garment's middle there is first known from a point before it
      let place = [px, py, seat.middle[2]],
        lies = cloth(place);
      place = [px, py, lies.middle[2]];
      lies = cloth(place);
      (bases[i] ??= []).push(lies.base);
      const isBorder = !i || !j || i === acrossAt.length - 1 || j === upAt.length - 1;
      return moved(place, lies.faces, (isBorder ? DOWN : thick) - dot(minus(place, lies.middle), lies.faces));
    }),
  );
  addSheet(body, build, {
    rows,
    follows: (i, j) => bones(bases[i][j], rows[i][j]),
    colour: () => colour,
    tag: garmentTag(0.16, KIND[kind]),
  });
}

const PEAKS = u => 0.02 * Math.max(0, 1 - Math.abs(u - 0.3) / 0.24) + 0.015 * Math.max(0, 1 - Math.abs(u - 0.72) / 0.22); // of a handkerchief

/**
 * A tailored jacket's hip flaps and breast pocket, made from the same patches as the rest of the suit.
 *
 * @param {object} on The garment and wearer passed to the pattern's trim.
 * @param {object} options
 * @param {boolean} [options.flaps] Sew a flap at each hip.
 * @param {number} [options.square] Colour of a folded handkerchief, sRGB. Omit to leave off the breast pocket.
 */
export function addJacketPockets(on, { flaps, square }) {
  if (flaps) for (const side of [-1, 1]) layPatch(on, { x: side * 0.12, y: 0.925, wide: 0.145, high: 0.052, tilt: 0.06, thick: 0.0042 });
  if (square === undefined) return;
  // the welt of the breast pocket, and the folded handkerchief that looks out of it
  layPatch(on, { x: -0.128, y: 1.287, wide: 0.098, high: 0.024, tilt: 0.12, thick: 0.003 });
  layPatch(on, { x: -0.128, y: 1.31, wide: 0.076, high: 0.026, tilt: 0.12, thick: 0.0045, top: PEAKS, colour: C(square) });
}
