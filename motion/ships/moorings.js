/**
 * The vessels moored by a world's builders, waiting to be raised as one fleet (rendering/ships/moored-fleet.js). It needs no page, so
 * a worker's pass can note its berths and the page moor them after: a ship goes from one to the other by the name of her kind.
 *
 * ```js
 * const { moor, moored } = createMoorings();
 * moor(SHIP_PRESETS.cog, 4, 0, -2, 0, 14, mulberry32(5)); // fourteen metres long, her bow to +z
 * moored; // for `createMooredFleet`, which raises them all
 * ```
 *
 * @level place
 * @need ships at their berths, told by a world's builders one by one
 * @module
 */
import { shipKinds, shipNumbers } from '../../geometry/ships/ship-kinds.js';
import { TAU } from '../../math/numbers/scalar.js';
import { hullDimensions } from './hull-hydrostatics.js';

/**
 * Makes a register of moorings.
 *
 * @param {object} [options]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] - The world's own list of kinds, where a page has more than one world.
 * @returns {{ moor: Function, noteMoorings: Function, moorAll: Function, moored: Map<object | string, { spec: object | string, berths: object[] }> }}
 *   moor(ship, x, y, z, ry, len, R, out) moors a vessel at (x, y, z), `ship` the name of her kind or her row (`Ship`, geometry/ships/ship-kinds.js; those of
 *   one name, or of one row, are drawn together, and `moored` has them under the name wherever the row is a kind's), her bow to `ry` as a prop's front (+z turned
 *   by ry), `len` metres long; a fishing boat is given `out`, the way from her berth to open water ([x, z], a metre long), to
 *   put out by day. It gives back her berth, which carries scaled hull dimensions (`len`, `beam`, `draught`, `weight`, `freeboard`, `underway`)
 *   so the fleet's motion rule scales naturally by hull size without reading mesh shape. noteMoorings() notes the vessels moored from then on, in place of
 *   mooring them, until the function it gives back is called: that returns the list, which can be sent to a page for its moorAll(list).
 */
export function createMoorings({ kinds } = {}) {
  const moored = new Map(); // the ship's name, or her row -> the berths waiting to be raised: { spec, berths }
  let noted = null; // while a pass notes its moorings: [ship, berth] of each, in the order they were made

  // A row that is a kind's own goes by its name: one fleet whichever way she was told, and a worker or a page is sent the name.
  const nameOf = ship =>
    typeof ship === 'string' ? ship : (Object.entries(shipKinds(kinds)).find(([, row]) => row === ship)?.[0] ?? ship);
  const berthOf = (spec, berth) => {
    let kind = moored.get(spec);
    if (!kind) moored.set(spec, (kind = { spec, berths: [] }));
    kind.berths.push(berth);
  };
  function moor(ship, x, y, z, ry, len, random, out = null) {
    const spec = nameOf(ship),
      numbers = shipNumbers(spec, kinds),
      k = len / numbers.len;
    const dims = hullDimensions(numbers, k);
    const berth = {
      x,
      y,
      z,
      ry: ry + Math.PI,
      k,
      len: dims.length,
      beam: dims.beam,
      draught: dims.draught,
      weight: dims.weight,
      freeboard: dims.freeboard,
      underway: !!numbers.underway,
      ph: random() * TAU,
      tone: 0.9 + random() * 0.2,
      out,
    };
    if (noted) noted.push([spec, berth]);
    else berthOf(spec, berth);
    return berth;
  }
  function noteMoorings() {
    noted = [];
    return () => {
      const list = noted;
      noted = null;
      return list;
    };
  }
  function moorAll(list) {
    for (const [spec, berth] of list) berthOf(spec, berth);
  }

  return { moor, noteMoorings, moorAll, moored };
}
